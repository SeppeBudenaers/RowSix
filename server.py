"""RowSix server: serves the site and keeps every visitor in the same showing.

Standard library only.   python server.py            this computer only
                         python server.py --lan      friends on your network too
                         python server.py --online   friends anywhere, through a tunnel
"""
import argparse
import asyncio
import base64
import hashlib
import json
import math
import mimetypes
import re
import shutil
import socket
import struct
import time
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

PUBLIC = (Path(__file__).parent / "public").resolve()
WS_GUID = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_FRAME = 64 * 1024
MAX_PER_PARTY = 24
MAX_PARTIES = 200
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
ITEMS = {"popcorn", "soda", "shake", "nachos", "sweets"}
SEAT_ID = re.compile(r"^(palace|imax|starship|drivein):\d{1,3}$")
LEAD_IN = 6.0      # seconds of film-leader countdown before a programme
GAP = 3.0          # seconds between two films

mimetypes.add_type("text/javascript", ".js")

PROGRAMMES = {
    "palace": ["3c_d6FbuHtg", "lrsvUK19X_U", "FC6jFoYm3xs"],
    "imax": ["WhWc3b3KhnY", "eRsGyueVLvQ", "_cMxraX_5RE", "aqz-KE-bpKQ"],
    "starship": ["R6MlUcmOul8", "UXqq0ZvbOnk", "Y-rmzh0PI3c", "TLkA0RELQ1g"],
    "drivein": ["uWiZxmClhdk", "mN0zPOpADL4", "PVGeM40dABA", "u9lj-c29dxI"],
}


def number(value, low, high, default=0.0):
    if isinstance(value, bool) or not isinstance(value, (int, float)) or not math.isfinite(value):
        return default
    return max(low, min(high, value))


class Show:
    """What one screen is playing. Position = t + (now - stamp) while playing;
    a negative position is the countdown before the film."""

    def __init__(self, ids):
        self.ids, self.index = list(ids), 0
        self.t, self.stamp = 0.0, time.time()
        self.playing, self.started, self.held = False, False, False
        self.rev = 0

    def position(self):
        return self.t + (time.time() - self.stamp if self.playing else 0)

    def set(self, t=None, playing=None):
        self.t = self.position() if t is None else t
        self.stamp = time.time()
        if playing is not None:
            self.playing = playing
        self.rev += 1

    def goto(self, index, lead):
        self.index = index % len(self.ids)
        self.started = True
        self.held = False
        self.set(-lead, True)

    def state(self):
        return {"ids": self.ids, "index": self.index, "t": self.t, "stamp": self.stamp,
                "playing": self.playing, "started": self.started, "rev": self.rev}


class Party:
    def __init__(self):
        self.members = {}
        self.shows = {name: Show(ids) for name, ids in PROGRAMMES.items()}
        self.moved = set()

    def send(self, message, skip=None):
        data = frame(json.dumps(message, separators=(",", ":")).encode())
        for m in list(self.members.values()):
            if m is not skip:
                m.write(data)

    def send_show(self, room):
        self.send({"type": "show", "room": room, "state": self.shows[room].state()})

    def update_audience(self):
        """Hold the film while a room is empty, resume when somebody walks in."""
        for name, show in self.shows.items():
            occupied = any(m.zone == name for m in self.members.values())
            if not occupied and show.playing:
                show.set(playing=False)
                show.held = True
                self.send_show(name)
            elif occupied and show.held:
                show.held = False
                show.set(playing=True)
                self.send_show(name)


parties = {}
next_id = 0


def frame(payload, opcode=1):
    n = len(payload)
    if n < 126:
        head = struct.pack("!BB", 0x80 | opcode, n)
    elif n < 65536:
        head = struct.pack("!BBH", 0x80 | opcode, 126, n)
    else:
        head = struct.pack("!BBQ", 0x80 | opcode, 127, n)
    return head + payload


class Member:
    def __init__(self, writer):
        global next_id
        next_id += 1
        self.id, self.writer = next_id, writer
        self.name, self.color = "Guest", "#e8b04a"
        self.p, self.r, self.zone, self.seat = [0, 0, 6], 0.0, "lobby", None
        self.budget, self.budget_at = 60.0, time.time()

    def write(self, data):
        if self.writer.is_closing():
            return
        # Someone on a stalled connection must not fill the server's memory.
        if self.writer.transport.get_write_buffer_size() > 1_000_000:
            self.writer.close()
            return
        self.writer.write(data)

    def send(self, message):
        self.write(frame(json.dumps(message, separators=(",", ":")).encode()))

    def allowed(self):
        now = time.time()
        self.budget = min(60.0, self.budget + (now - self.budget_at) * 40)
        self.budget_at = now
        if self.budget < 1:
            return False
        self.budget -= 1
        return True

    def info(self):
        return {"id": self.id, "name": self.name, "color": self.color, "p": self.p,
                "r": self.r, "zone": self.zone, "seat": self.seat}


async def read_frame(reader):
    """Returns (opcode, payload) with fragments joined."""
    whole, kind = b"", None
    while True:
        b1, b2 = await reader.readexactly(2)
        opcode, size = b1 & 15, b2 & 127
        if not b2 & 128:
            raise ValueError("client frames must be masked")
        if size == 126:
            size = struct.unpack("!H", await reader.readexactly(2))[0]
        elif size == 127:
            size = struct.unpack("!Q", await reader.readexactly(8))[0]
        if size + len(whole) > MAX_FRAME:
            raise ValueError("message too large")
        mask = await reader.readexactly(4)
        data = await reader.readexactly(size)
        data = bytes(c ^ mask[i & 3] for i, c in enumerate(data))
        if opcode >= 8:
            return opcode, data
        kind = kind or opcode
        whole += data
        if b1 & 128:
            return kind, whole


def control(party, member, msg):
    room, op = msg.get("room"), msg.get("op")
    # You can only work the projector of the room you are in.
    if not isinstance(room, str) or room not in PROGRAMMES or member.zone != room:
        return
    show = party.shows[room]
    if op == "load":
        ids = msg.get("ids")
        if not isinstance(ids, list):
            return
        ids = [v for v in ids[:200] if isinstance(v, str) and VIDEO_ID.match(v)]
        if not ids:
            return
        show.ids = ids
        show.goto(int(number(msg.get("index"), 0, len(ids) - 1)), LEAD_IN)
        party.send({"type": "note", "text": f"{member.name} put on a new programme", "room": room})
    elif op == "play" and not show.playing:
        if show.started:
            show.held = False
            show.set(playing=True)
        else:
            show.goto(show.index, LEAD_IN)
    elif op == "pause" and show.playing:
        show.set(playing=False)
    elif op == "seek":
        show.set(number(msg.get("t"), 0, 86400))
    elif op == "jump":
        show.goto(int(number(msg.get("index"), 0, len(show.ids) - 1)), GAP)
    elif op == "ended":
        # Every viewer reports the end of a film; only the first one counts.
        if msg.get("rev") != show.rev or not show.playing:
            return
        show.goto(show.index + 1, GAP)
    else:
        return
    party.send_show(room)


def handle(party, member, msg):
    kind = msg.get("type")
    if kind == "move":
        p = msg.get("p")
        if not isinstance(p, list) or len(p) != 3:
            return
        member.p = [round(number(v, -300, 300), 2) for v in p]
        member.r = round(number(msg.get("r"), -1000, 1000), 2)
        zone = msg.get("zone")
        zone = zone if isinstance(zone, str) and zone in PROGRAMMES else "lobby"
        party.moved.add(member.id)
        if zone != member.zone:
            member.zone = zone
            party.update_audience()
    elif kind == "sit":
        seat = msg.get("seat")
        if not isinstance(seat, str) or not SEAT_ID.match(seat):
            return
        if any(m.seat == seat for m in party.members.values() if m is not member):
            member.send({"type": "seat", "id": member.id, "seat": None, "refused": True})
            return
        member.seat = seat
        party.send({"type": "seat", "id": member.id, "seat": seat})
        room = seat.split(":")[0]
        if member.zone != room:
            member.zone = room
            party.update_audience()
        if not party.shows[room].started:
            party.shows[room].goto(party.shows[room].index, LEAD_IN)
            party.send_show(room)
    elif kind == "stand":
        member.seat = None
        party.send({"type": "seat", "id": member.id, "seat": None})
    elif kind == "ctl":
        control(party, member, msg)
    elif kind == "chat":
        text = str(msg.get("text", "")).strip()[:200]
        if text:
            party.send({"type": "chat", "id": member.id, "name": member.name, "text": text})
    elif kind == "emote":
        party.send({"type": "emote", "id": member.id, "n": int(number(msg.get("n"), 0, 5))}, skip=member)
    elif kind == "throw":
        p, v = msg.get("p"), msg.get("v")
        if isinstance(p, list) and isinstance(v, list) and len(p) == len(v) == 3:
            item = msg.get("item")
            spin = msg.get("w") if isinstance(msg.get("w"), list) and len(msg["w"]) == 3 else [0, 0, 0]
            party.send({"type": "throw", "id": member.id, "n": int(number(msg.get("n"), 0, 10 ** 6)),
                        "item": item if isinstance(item, str) and item in ITEMS else "handful",
                        "w": [number(x, -40, 40) for x in spin],
                        "p": [number(x, -300, 300) for x in p],
                        "v": [number(x, -20, 20) for x in v]}, skip=member)
    elif kind == "prop":
        # Doors, horns, the red button, picking things up: everyone sees it happen.
        name = str(msg.get("name", ""))[:32]
        party.send({"type": "prop", "name": name}, skip=member)


async def websocket(reader, writer, headers, query):
    key = headers.get("sec-websocket-key", "")
    origin = urllib.parse.urlsplit(headers.get("origin", "")).netloc
    if not key or origin.lower() != headers.get("host", "").lower():
        return respond(writer, 403, b"Forbidden")
    accept = base64.b64encode(hashlib.sha1(key.encode() + WS_GUID).digest()).decode()
    writer.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n"
                  f"Connection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n").encode())

    code = re.sub(r"[^a-z0-9-]", "", query.get("party", ["main"])[0].lower())[:24] or "main"
    member, party = Member(writer), None
    try:
        while True:
            opcode, data = await asyncio.wait_for(read_frame(reader), 60)
            if opcode == 8:
                break
            if opcode == 9:
                member.write(frame(data, 10))
            if opcode != 1 or not member.allowed():
                continue
            try:
                msg = json.loads(data)
            except ValueError:
                continue
            if not isinstance(msg, dict):
                continue
            if msg.get("type") == "ping":
                member.send({"type": "pong", "c": msg.get("c"), "now": time.time()})
            elif party:
                handle(party, member, msg)
            elif msg.get("type") == "hello":
                full = code not in parties and len(parties) >= MAX_PARTIES
                if full or (code in parties and len(parties[code].members) >= MAX_PER_PARTY):
                    member.send({"type": "full"})
                    break
                party = parties.setdefault(code, Party())
                member.name = str(msg.get("name", "")).strip()[:20] or "Guest"
                if re.match(r"^#[0-9a-f]{6}$", str(msg.get("color"))):
                    member.color = msg["color"]
                party.members[member.id] = member
                member.send({"type": "welcome", "id": member.id, "now": time.time(), "lan": ONLINE_URL or LAN_URL, "online": ONLINE,
                             "players": [m.info() for m in party.members.values() if m is not member],
                             "shows": {k: s.state() for k, s in party.shows.items()}})
                party.send({"type": "join", "player": member.info()}, skip=member)
    except (asyncio.IncompleteReadError, asyncio.TimeoutError, ConnectionError, ValueError):
        pass
    finally:
        if party:
            party.members.pop(member.id, None)
            party.moved.discard(member.id)
            party.send({"type": "leave", "id": member.id})
            party.update_audience()
            if not party.members and parties.get(code) is party:
                del parties[code]


async def broadcast_moves():
    while True:
        await asyncio.sleep(1 / 12)
        for party in list(parties.values()):
            if party.moved:
                moves = [[m.id, m.p, m.r, m.zone] for i in party.moved if (m := party.members.get(i))]
                party.moved.clear()
                party.send({"type": "moves", "m": moves})


LIST_ID = re.compile(r"^[A-Za-z0-9_-]{2,64}$")
lists = {}
LOOKUPS = asyncio.Semaphore(4)


def read_list(list_id, video):
    """Video ids of a playlist or mix, read from YouTube's own page.
    The embedded player cannot open mixes, so this is the way in for those."""
    query = {"v": video, "list": list_id} if video else {"list": list_id}
    page = "watch" if video else "playlist"
    request = urllib.request.Request(
        f"https://www.youtube.com/{page}?{urllib.parse.urlencode(query)}",
        # The cookie answers the consent page with "reject all".
        headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "en", "Cookie": "SOCS=CAI"})
    with urllib.request.urlopen(request, timeout=12) as reply:
        html = reply.read(6_000_000).decode("utf-8", "replace")
    # Start at the queue itself: the "next" button above it would come out first.
    html = html[max(0, html.find('"playlistPanelVideoRenderer":{')):]
    found = re.findall(r'"watchEndpoint":\{"videoId":"([\w-]{11})","playlistId":"' + re.escape(list_id) + '"', html)
    return list(dict.fromkeys(found))[:200]


async def playlist(query):
    list_id, video = query.get("list", [""])[0], query.get("v", [""])[0]
    if not LIST_ID.match(list_id) or (video and not VIDEO_ID.match(video)):
        return []
    key = (list_id, video)
    if key not in lists or time.time() - lists[key][0] > 600:
        try:
            async with LOOKUPS:
                ids = await asyncio.to_thread(read_list, list_id, video)
        except OSError:
            return []
        if len(lists) > 200:
            lists.clear()
        lists[key] = (time.time(), ids)
    return lists[key][1]


def respond(writer, status, body, kind="text/plain; charset=utf-8"):
    reason = {200: "OK", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed"}[status]
    writer.write((f"HTTP/1.1 {status} {reason}\r\nContent-Type: {kind}\r\nContent-Length: {len(body)}\r\n"
                  "Cache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\n"
                  # YouTube refuses to play in pages that hide where they are.
                  "Referrer-Policy: strict-origin-when-cross-origin\r\nConnection: close\r\n\r\n").encode() + body)


async def client(reader, writer):
    try:
        head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 15)
        lines = head.decode("latin-1").split("\r\n")
        method, target, _ = lines[0].split(" ", 2)
        headers = {k.strip().lower(): v.strip() for k, _, v in (line.partition(":") for line in lines[1:]) if k}
        url = urllib.parse.urlsplit(target)
        if url.path == "/ws":
            await websocket(reader, writer, headers, urllib.parse.parse_qs(url.query))
        elif url.path == "/api/playlist" and method == "GET":
            ids = await playlist(urllib.parse.parse_qs(url.query))
            respond(writer, 200, json.dumps(ids).encode(), "application/json")
        elif method != "GET":
            respond(writer, 405, b"Method not allowed")
        else:
            path = (PUBLIC / urllib.parse.unquote(url.path).lstrip("/")).resolve()
            if path == PUBLIC:
                path = PUBLIC / "index.html"
            if path.is_relative_to(PUBLIC) and path.is_file():
                kind = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
                respond(writer, 200, path.read_bytes(), kind)
            else:
                respond(writer, 404, b"Not found")
        await writer.drain()
    except (ValueError, OSError, asyncio.IncompleteReadError, asyncio.LimitOverrunError, asyncio.TimeoutError):
        pass
    finally:
        writer.close()


def lan_address():
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as s:
        try:
            s.connect(("192.0.2.1", 9))   # nothing is sent; this only picks the network card
            return s.getsockname()[0]
        except OSError:
            return None


LAN_URL = None
ONLINE = False       # a public link was asked for
ONLINE_URL = None    # the link, while the tunnel is up


def tunnel_command(port):
    """cloudflared if it is installed, otherwise the SSH client that comes with Windows.
    The SSH way (localhost.run) is slow: enough to test with, not to watch a film together."""
    if exe := shutil.which("cloudflared") or shutil.which(Path(__file__).resolve().parent / "tools" / "cloudflared.exe"):
        return [exe, "tunnel", "--no-autoupdate", "--url", f"http://127.0.0.1:{port}"]
    if exe := shutil.which("ssh"):
        # Nothing personal goes along: no settings, no keys, no user name.
        return [exe, "-F", "none", "-T", "-o", "StrictHostKeyChecking=accept-new",
                "-o", "UserKnownHostsFile=.tunnel_hosts", "-o", "PubkeyAuthentication=no",
                "-o", "IdentityAgent=none", "-o", "ServerAliveInterval=30", "-o", "ServerAliveCountMax=3",
                "-o", "ExitOnForwardFailure=yes", "-o", "ConnectTimeout=15",
                "-R", f"80:127.0.0.1:{port}", "nokey@localhost.run"]
    return None


def set_link(url):
    global ONLINE_URL
    ONLINE_URL = url
    for party in parties.values():
        party.send({"type": "link", "url": url or LAN_URL, "online": ONLINE})


def name_is_known(host):
    """Asks a public name server directly. Opening the link too early makes routers remember
    for minutes that it does not exist."""
    request = urllib.request.Request(f"https://cloudflare-dns.com/dns-query?name={host}&type=A",
                                     headers={"Accept": "application/dns-json"})
    try:
        with urllib.request.urlopen(request, timeout=6) as reply:
            return bool(json.load(reply).get("Answer"))
    except (OSError, ValueError):
        return False


async def announce(url):
    for _ in range(20):
        await asyncio.sleep(3)
        if await asyncio.to_thread(name_is_known, url.split("//")[1]):
            break
    set_link(url)
    print(f"\nSend this link to your friends:  {url}\n", flush=True)


async def tunnel(port):
    """Keeps a public address open; the address can change when the connection drops."""
    command = tunnel_command(port)
    if not command:
        print("No tunnel program found. Install cloudflared or the Windows OpenSSH client.", flush=True)
        return
    while True:
        said, url, waiting = [], None, None
        process = await asyncio.create_subprocess_exec(
            *command, cwd=Path(__file__).resolve().parent, stdin=asyncio.subprocess.PIPE, stdout=asyncio.subprocess.PIPE, stderr=asyncio.subprocess.STDOUT)
        try:
            while line := (await process.stdout.readline()).decode("utf-8", "replace"):
                said = (said + [line.strip()])[-4:]
                found = re.search(r"https://[a-z0-9-]+\.(?:(?:app\.)?lhr\.(?:life|rocks)|trycloudflare\.com)", line)
                if found and found[0] not in (url, "https://api.trycloudflare.com"):
                    url = found[0]
                    if waiting:
                        waiting.cancel()
                    waiting = asyncio.create_task(announce(url))
        finally:
            if waiting:
                waiting.cancel()
            if process.returncode is None:
                process.kill()
        set_link(None)
        print("The public link dropped, trying again.", *said, sep="\n  ", flush=True)
        await asyncio.sleep(6)



async def main():
    global LAN_URL, ONLINE
    ap = argparse.ArgumentParser(description="RowSix, a walk-in cinema for you and your friends")
    ap.add_argument("--port", type=int, default=6066)
    ap.add_argument("--lan", action="store_true", help="let people on your network join")
    ap.add_argument("--online", action="store_true", help="make a public link, so friends anywhere can join")
    ap.add_argument("--open", action="store_true", help="open the browser")
    args = ap.parse_args()
    ONLINE = args.online
    if args.lan and (ip := lan_address()):
        LAN_URL = f"http://{ip}:{args.port}"
    try:
        server = await asyncio.start_server(client, "0.0.0.0" if args.lan else "127.0.0.1", args.port)
    except OSError:
        print(f"Port {args.port} is in use, probably by a RowSix that is already open: http://localhost:{args.port}")
        print("Close that one first to switch between just you and friends, or pick another --port.")
        if args.open:
            webbrowser.open(f"http://localhost:{args.port}")
        return
    print(f"RowSix is open:  http://localhost:{args.port}", flush=True)
    if LAN_URL:
        print(f"For friends on your network:  {LAN_URL}", flush=True)
    print("Close this window or press Ctrl+C to stop.", flush=True)
    if args.open:
        webbrowser.open(f"http://localhost:{args.port}")
    mover = asyncio.create_task(broadcast_moves())
    link = asyncio.create_task(tunnel(args.port)) if args.online else None
    async with server:
        try:
            await server.serve_forever()
        finally:
            mover.cancel()
            if link:
                link.cancel()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
