"""RowSix server: serves the site and keeps every visitor in the same showing.

Standard library only.   python server.py            this computer only
                         python server.py --lan      friends on your network too
                         python server.py --online   friends anywhere, through a tunnel
"""
import argparse
import asyncio
import collections
import difflib
import base64
import gzip
import hashlib
import json
import math
import mimetypes
import re
import secrets
import shutil
import socket
import struct
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import webbrowser
from pathlib import Path

import chains
import lobbies
import torrents
from reports import Reports

PUBLIC = (Path(__file__).parent / "public").resolve()
WS_GUID = b"258EAFA5-E914-47DA-95CA-C5AB0DC85B11"
MAX_FRAME = 64 * 1024
MAX_PER_PARTY = 24
MAX_PARTIES = 200
MAX_KEPT = 1000     # lobbies remembered while nobody is in them
MAX_FILMS = 200
VIDEO_ID = re.compile(r"^[A-Za-z0-9_-]{11}$")
ITEMS = {"popcorn", "worm", "soda", "shake", "nachos", "sweets"}
LOOK_PARTS = ("outfit", "skin", "hair", "tint", "beard", "hat", "glasses")
SEAT_ID = re.compile(r"^(lobby|palace|imax|starship|drivein|studio|surface):(\d{1,3}|[a-z0-9-]{1,40}-\d{1,3})$")
PART = 1024 * 1024                # shared films travel in pieces of this size
MAX_FILE = 20 * 1024 ** 3
MAX_FILES = 8                     # per party
MAX_MAGNETS = 3                   # films coming in from magnet links at one time, for all parties together
MAGNETS = True
KEEP_FREE = 5 * 1024 ** 3         # disk space that sharing never touches
FILM_TYPES = {"video/mp4", "video/webm", "video/x-matroska", "video/ogg"}
RICK = 64           # seconds that the poster in the entrance takes from YouTube videos in the rooms
DANCE_REST = 290    # and how long it stays quiet afterwards; the page itself says five minutes
LEAD_IN = 6.0      # seconds of film-leader countdown before a programme
GAP = 3.0          # seconds between two films
MAX_BREAK = 24 * 3600
MAX_SUBS = 2 * 1024 * 1024        # characters in one subtitle file
KEEP_DAYS = 60     # how long an unused party keeps its queues

mimetypes.add_type("text/javascript", ".js")

PROGRAMMES = {
    "palace": ["3c_d6FbuHtg", "lrsvUK19X_U", "FC6jFoYm3xs"],
    "imax": ["WhWc3b3KhnY", "eRsGyueVLvQ", "_cMxraX_5RE", "aqz-KE-bpKQ"],
    "starship": ["R6MlUcmOul8", "UXqq0ZvbOnk", "Y-rmzh0PI3c", "TLkA0RELQ1g"],
    "drivein": ["uWiZxmClhdk", "mN0zPOpADL4", "PVGeM40dABA", "u9lj-c29dxI"],
    "studio": ["aqz-KE-bpKQ", "R6MlUcmOul8", "WhWc3b3KhnY"],
    "surface": ["Y-rmzh0PI3c", "UXqq0ZvbOnk", "aqz-KE-bpKQ"],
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
        self.by = [None] * len(self.ids)    # who queued each film; None is the programme itself
        self.t, self.stamp = 0.0, time.time()
        self.playing, self.started, self.held = False, False, False
        self.waiting = False    # for a shared film that is still coming in
        self.until = None       # when a break ends and the film goes on by itself
        self.loaded, self.since = set(), None   # who has the picture ready, and since when it could go on
        self.rev, self.told = 0, 0
        self.rick = 0.0         # when somebody pressed the poster in the entrance

    def position(self):
        return self.t + (time.time() - self.stamp if self.playing else 0)

    def interrupt(self):
        """The poster: a YouTube video steps aside for RICK seconds and then goes on where it was. Shared films never do."""
        if not self.playing or self.position() < 0 or self.ids[self.index] in files or self.ids[self.index][0] == "~":
            return False
        self.rick = time.time()
        self.stamp += RICK
        return True

    def away(self):
        """How many seconds the poster still takes."""
        return max(0, self.rick + RICK - time.time()) if self.playing else 0

    def go_on(self):
        """Somebody touched the projector: no more of that, and the video is back where it was."""
        self.stamp -= self.away()
        self.rick = 0.0

    def set(self, t=None, playing=None):
        self.go_on()
        self.t = self.position() if t is None else t
        self.stamp = time.time()
        if playing is not None:
            self.playing = playing
        self.rev += 1

    def wait(self, t=None):
        """Stop until everybody has a shared film loaded from here."""
        self.set(t, False)
        self.waiting, self.loaded, self.since = True, set(), None

    def resume(self):
        self.until = None
        if self.ids[self.index] in files:
            self.wait()
        else:
            self.set(playing=True)

    def goto(self, index, lead):
        self.index = index % len(self.ids)
        self.started = True
        self.held = self.waiting = False
        self.until = None
        self.set(-lead, True)

    def rest(self, seconds):
        """A break, or a start at a set time: the film goes on by itself afterwards."""
        self.go_on()
        t = max(self.position(), -LEAD_IN) if self.started else -LEAD_IN
        self.started, self.held, self.waiting = True, False, False
        self.until = time.time() + seconds
        self.set(t, False)

    def reset(self, name):
        """Back to the programme of the house, waiting for somebody to sit down."""
        rev = self.rev
        self.__init__(PROGRAMMES[name])
        self.rev = rev + 1

    def saved(self):
        """What to remember, or None when nobody changed anything. Shared films are gone by then."""
        kept = [i for i, v in enumerate(self.ids) if v[0] != "~" and (i >= self.index or not self.by[i])]
        if not self.started and not any(self.by) or not kept:
            return None
        index = next((k for k, i in enumerate(kept) if i >= self.index), 0)
        same = kept[index] == self.index
        return {"ids": [self.ids[i] for i in kept], "by": [self.by[i] for i in kept], "index": index,
                "t": round(max(0, self.position() + self.away()), 1) if same else 0, "started": self.started, "until": self.until,
                "held": bool(self.playing or self.waiting or self.held)}

    def restore(self, old):
        ids, by = old["ids"], old["by"]
        if not ids or len(ids) != len(by) or len(ids) > MAX_FILMS or not all(isinstance(v, str) and VIDEO_ID.match(v) for v in ids):
            return
        self.ids, self.by = ids, [str(b)[:20] if b else None for b in by]
        self.index, self.t = int(number(old["index"], 0, len(ids) - 1)), number(old["t"], 0, 86400)
        self.started, self.held = old["started"] is True, old["held"] is True
        until = number(old["until"], 0, time.time() + MAX_BREAK)
        if until > time.time():
            self.until = until
        elif until:
            self.held = True

    def add(self, ids, name, first=False):
        """Queued films play after the current one and earlier requests, before the programme."""
        ids = ids[:MAX_FILMS - len(self.ids)]
        at = self.index + 1
        while not first and at < len(self.ids) and self.by[at]:
            at += 1
        self.ids[at:at] = ids
        self.by[at:at] = [name] * len(ids)
        return ids

    def take(self, index, video):
        """Removes one film. The id guards against a list that changed in the meantime."""
        if index == self.index or not 0 <= index < len(self.ids) or self.ids[index] != video:
            return None
        self.ids.pop(index)
        if index < self.index:
            self.index -= 1
        return self.by.pop(index) or ""

    def state(self):
        return {"ids": self.ids, "by": self.by, "index": self.index, "t": self.t, "stamp": self.stamp,
                "playing": self.playing, "started": self.started, "waiting": self.waiting, "until": self.until, "rev": self.rev, "rick": self.rick,
                "subs": {i: [name for name, _ in files[i].subs] for i in self.ids if i in files and files[i].subs},
                "finds": {i: files[i].finds() for i in self.ids if i in files},
                "syncs": {i: files[i].sync for i in self.ids if i in files and files[i].sync},
                "names": {i: files[i].name for i in self.ids if i in files}}


def lot_day():
    """The cars at Starlite change once a day, in the morning when nobody watches a film."""
    return int((time.time() - 5 * 3600) // 86400)


class Party:
    """One lobby: its people, its four screens, and who decides about them."""

    def __init__(self, code, owner=None):
        old = Memory.parties.get(code, {})
        self.code, self.open = code, code in lobbies.OPEN
        self.owner = owner or str(old.get("owner", ""))     # the browser that made this lobby
        self.rule = "vote" if self.open else old.get("rule") if old.get("rule") in lobbies.RULES else "all"
        self.host = None    # the member who is host now: whoever made it, or else whoever is here longest
        self.votes = {}     # room, or "*" for the whole lobby: the vote that runs there
        self.ends = {}      # room: (revision, who saw the film end, since when)
        self.banned = {}    # browser or address: until when
        self.members = {}
        self.shows = {name: Show(ids) for name, ids in PROGRAMMES.items()}
        self.moved = set()
        self.said = []      # the last messages, for whoever comes in later; gone when everybody has left
        self.danced = 0.0   # when somebody last pressed the poster
        self.day = lot_day()    # which day the cars at Starlite are of
        self.chains = chains.Chains(lambda: Library.items, self.tell_egg, lambda s, f: asyncio.get_running_loop().call_later(s, f))
        self.place = 0      # where Deck Nine is, for whoever comes in later
        for name, old in old.get("shows", {}).items():
            try:
                self.shows[name].restore(old)
            except (KeyError, TypeError, AttributeError):
                pass    # a damaged entry: that room opens with the programme of the house

    def info(self):
        return {"code": self.code, "open": self.open, "title": lobbies.OPEN.get(self.code), "rule": self.rule, "host": self.host and self.host.id}

    def choose_host(self):
        """True when somebody else is host now. Open lobbies have none."""
        old, there = self.host, list(self.members.values())
        self.host = None if self.open else next((m for m in there if m.token == self.owner), there[0] if there else None)
        return self.host is not old

    def fly(self, to):
        """Where Deck Nine goes: a number of its own list, or the id of a planet from the level editor."""
        if re.fullmatch(r"\d", to):
            self.place = int(to)
        elif re.fullmatch(r"[a-z0-9-]{1,25}", to):
            self.place = to

    def tell_egg(self, message, to):
        if to is None:
            self.send(message)
        elif to in self.members:
            self.members[to].send(message)

    def tell(self):
        self.send({"type": "lobby", **self.info()})

    def voters(self, key, but=None):
        return [m for m in self.members.values() if (key == "*" or m.zone == key) and m.token != but]

    def start_vote(self, key, member, ask, act, still=lambda: True, but=None):
        """Asks the others, or does it at once when there is nobody to ask."""
        if key in self.votes:
            return member.say("There is a vote going on already.")
        if (left := member.vote_at - time.time()) > 0:
            return member.say(f"Your last vote did not pass. You can start another in {math.ceil(left)} seconds.")
        vote = lobbies.Vote(member, ask, act, lambda: self.voters(key, but), still)
        self.votes[key] = vote
        if not self.count_vote(key):
            self.show_vote(key, vote.state(key), but)

    def show_vote(self, key, message, but=None):
        for m in self.voters(key, but):
            m.send(message)

    def count_vote(self, key):
        """Carries out a vote that is decided. True when it is over."""
        vote = self.votes[key]
        passed = vote.verdict() if vote.still() else False
        if passed is None:
            return False
        del self.votes[key]
        if vote.still() and not passed:
            vote.by.vote_at = time.time() + lobbies.AGAIN
        for m in vote.voters():
            m.send({"type": "vote", "key": key, "done": passed if vote.still() else None, "ask": vote.ask})
        if passed:
            vote.act()
        return True

    def remove(self, member):
        """Out, and not back in for a while. In a private lobby only that browser: friends can share an address."""
        until = time.time() + (lobbies.BANNED if self.open else 86400)
        self.banned[member.token] = until
        if self.open and member.address:
            self.banned[member.address] = until
        for m in [m for m in self.members.values() if m.token == member.token]:
            m.send({"type": "refused", "why": "removed"})
            m.writer.close()

    def keeps_out(self, member):
        now = time.time()
        return any(self.banned.get(k, 0) > now for k in (member.token, member.address) if k)

    def occupied(self, room):
        return any(m.zone == room for m in self.members.values())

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
            occupied = self.occupied(name)
            if not occupied and (show.playing or show.waiting):
                show.set(playing=False)
                show.held, show.waiting = True, False
                self.send_show(name)
            elif occupied and show.held:
                show.held = False
                show.resume()
                self.send_show(name)


class Memory:
    """Remembers what every party queued and where the film was, so that closing RowSix loses nothing."""
    path, parties, wrote, at = None, {}, "", 0.0
    found, best = {}, {}    # achievements by name, and the arcade record by party: a new link starts with an empty browser

    @classmethod
    def load(cls, path):
        cls.path = path
        try:
            found = json.loads(path.read_text("utf-8"))
            extra = found.pop("*", {})
            cls.found = {str(n)[:20]: cls.secrets(l) for n, l in extra.get("found", {}).items()}
            cls.best = {str(c): [int(number(b[0], 0, 9999)), str(b[1])[:20]] for c, b in extra.get("best", {}).items()}
            cls.parties = {k: v for k, v in found.items() if isinstance(v, dict) and time.time() - number(v.get("at"), 0, 1e12) < KEEP_DAYS * 86400}
            # From before there were lobbies: the cinema everybody shared becomes a private one with a code.
            if "main" in cls.parties:
                code = lobbies.new_code()
                cls.parties[code] = cls.parties.pop("main")
                if "main" in cls.best:
                    cls.best[code] = cls.best.pop("main")
                print(f"The queues from before are in private lobby {code}", flush=True)
        except (OSError, ValueError, AttributeError, TypeError, IndexError):
            cls.parties = {}

    @staticmethod
    def secrets(ids):
        """Only short names, and not many: what they mean is up to the page."""
        return sorted({v for v in ids[:64] if isinstance(v, str) and re.fullmatch(r"[a-z]{1,12}", v)})[:40] if isinstance(ids, list) else []

    @classmethod
    def remember(cls, name, ids):
        """Adds what somebody found to what that name found before. Guests share a name, so they are not kept."""
        key = name.lower()
        if key == "guest":
            return cls.secrets(ids)
        cls.found[key] = cls.secrets(cls.secrets(ids) + cls.found.pop(key, []))
        while len(cls.found) > 500:
            cls.found.pop(next(iter(cls.found)))
        return cls.found[key]

    @classmethod
    def keep(cls, code, party):
        cls.parties.pop(code, None)
        if party.open:
            return
        # Also without films: the code has to go on working.
        shows = {name: old for name, show in party.shows.items() if (old := show.saved())}
        cls.parties[code] = {"at": int(time.time()), "owner": party.owner, "rule": party.rule, "shows": shows}
        while len(cls.parties) > MAX_KEPT:
            # Lobbies where nothing was ever queued go first.
            idle = [c for c in cls.parties if c not in parties]
            cls.parties.pop(next((c for c in idle if not cls.parties[c].get("shows")), idle[0] if idle else next(iter(cls.parties))))

    @classmethod
    def save(cls):
        for code, party in parties.items():
            cls.keep(code, party)
        cls.at = time.time()
        text = json.dumps({**cls.parties, "*": {"found": {n: l for n, l in cls.found.items() if l}, "best": cls.best}}, separators=(",", ":"))
        if not cls.path or text == cls.wrote:
            return
        try:
            temp = cls.path.with_suffix(".tmp")
            temp.write_text(text, "utf-8")
            temp.replace(cls.path)
            cls.wrote = text
        except OSError as e:
            print("Could not save the queues:", e, flush=True)


class Library:
    """The level and everything that can stand in it: plain files in public/library, so that a designer, git and the editor
    can all change them. A change made outside the editor shows up in every open cinema within two seconds."""
    folder = PUBLIC / "library"
    items, room, rev, told, stamp, late = {}, {}, "", "", None, None
    KINDS = {".svg": "pictures", ".png": "pictures", ".jpg": "pictures", ".webp": "pictures", ".glb": "models"}
    ZONES = ("lobby", *PROGRAMMES)

    @staticmethod
    def local(headers):
        """Only the browser on this computer may change the level: not a friend, and not another website that is open here."""
        host = headers.get("host", "").lower()
        origin = headers.get("origin")
        return (re.fullmatch(r"(localhost|127\.0\.0\.1|\[::1\])(:\d+)?", host) is not None
                and not any(h in headers for h in ("cf-connecting-ip", "cf-ray", "x-forwarded-for", "x-forwarded-host", "forwarded"))
                and (origin is None or urllib.parse.urlsplit(origin).netloc.lower() == host))

    @classmethod
    def tidy(cls, item):
        """One thing in the level, with nothing in it that does not belong there. None if it makes no sense."""
        if not isinstance(item, dict) or not re.fullmatch(r"[a-z0-9-]{1,40}", str(item.get("id"))) or item.get("zone") not in cls.ZONES:
            return None
        def three(key, low, high, default):
            v = item.get(key)
            return [round(number(x, low, high, default), 3) for x in v] if isinstance(v, list) and len(v) == 3 else [default] * 3
        kept = {"id": item["id"], "model": re.sub(r"[^a-z0-9-]", "", str(item.get("model", "")))[:40], "zone": item["zone"],
                "at": three("at", -100, 100, 0), "turn": three("turn", -360, 360, 0)}
        if (size := three("size", .02, 50, 1)) != [1, 1, 1]:
            kept["size"] = size
        if isinstance(item.get("set"), dict):
            kept["set"] = {k: v[:200] if isinstance(v, str) else v for k, v in list(item["set"].items())[:20]
                           if re.fullmatch(r"\w{1,20}", str(k)) and (isinstance(v, (str, bool)) or isinstance(v, (int, float)) and math.isfinite(v))}
        if re.fullmatch(r"[a-z0-9-]{1,40}|\*", str(item.get("where", ""))):
            kept["where"] = item["where"]
        if item.get("name"):
            kept["name"] = str(item["name"])[:40]
        for flag in ("lock", "gone"):
            if item.get(flag) is True:
                kept[flag] = True
        return kept

    @classmethod
    def shape(cls, room):
        return {k: v[:40] if isinstance(v, str) else number(v, 0, 60) for k, v in list(room.items())[:20]
                if re.fullmatch(r"\w{1,20}", str(k)) and isinstance(v, (str, int, float)) and not isinstance(v, bool)} if isinstance(room, dict) else {}

    @classmethod
    def look(cls):
        """What is in the folder now. Reads the level again if somebody else wrote it."""
        level, seen = cls.folder / "level.json", []
        for f in sorted([level, *(cls.folder / "models").glob("*"), *(cls.folder / "pictures").glob("*"), *(cls.folder / "designs").glob("*")]):
            try:
                seen.append((f.name, f.stat().st_mtime_ns))
            except OSError:
                pass
        stamp = dict(seen).get("level.json")
        if stamp != cls.stamp and not cls.late:
            try:
                found = json.loads(level.read_text("utf-8"))
                cls.items = {i["id"]: i for i in map(cls.tidy, found["items"]) if i}
                if lost := [str(i)[:90] for i in found["items"] if not cls.tidy(i)]:
                    print("Skipped in level.json, because the id or the room is not right:", *lost, sep="\n  ", flush=True)
                cls.room, cls.stamp = cls.shape(found.get("room")), stamp
            except (OSError, ValueError, KeyError, TypeError) as e:
                print("Could not read the level, so it stays as it was:", e, flush=True)
                cls.stamp = stamp
        cls.rev = hashlib.sha256(repr([x for x in seen if x[0] != "level.json"]).encode() + str(cls.stamp).encode()).hexdigest()[:12]
        return cls.rev

    @classmethod
    def everything(cls):
        cls.look()
        models, problems = {}, []
        for f in sorted((cls.folder / "models").glob("*")):
            if f.suffix == ".json":
                try:
                    models[f.stem] = json.loads(f.read_text("utf-8"))
                except (OSError, ValueError) as e:
                    problems.append(f"{f.name}: {e}")
            elif f.suffix == ".glb":
                models.setdefault(f.stem, {"file": f.name})
        names = lambda d, kinds: sorted(f.name for f in (cls.folder / d).glob("*") if f.suffix in kinds)
        when = {f.name: f.stat().st_mtime_ns // 10 ** 6 for d in ("pictures", "models") for f in (cls.folder / d).glob("*")}
        return {"rev": cls.rev, "models": models, "problems": problems, "pictures": names("pictures", (".svg", ".png", ".jpg", ".webp")),
                "designs": [f[:-5] for f in names("designs", (".json",))], "when": when, "items": list(cls.items.values()), "room": cls.room}

    @classmethod
    def edit(cls, member, msg):
        """Somebody moved, added or removed things. Everybody sees it, and the file follows a moment later."""
        put = [i for i in map(cls.tidy, msg["put"][:400]) if i] if isinstance(msg.get("put"), list) else []
        gone = [i for i in msg["del"][:2000] if isinstance(i, str) and cls.items.pop(i, None)] if isinstance(msg.get("del"), list) else []
        put = [i for i in put if i["id"] in cls.items or len(cls.items) < 3000]
        cls.items.update((i["id"], i) for i in put)
        news = {"type": "edit", "put": put, "del": gone}
        if isinstance(msg.get("room"), dict):
            cls.room = news["room"] = cls.shape(msg["room"])
        for party in parties.values():
            party.send(news, skip=member)
        if not cls.late:
            cls.late = asyncio.get_running_loop().call_later(.8, cls.save)

    @classmethod
    def save(cls):
        """One thing per line, so that git can show and merge what changed."""
        if cls.late:
            cls.late.cancel()
        cls.late, path = None, cls.folder / "level.json"
        line = lambda v: json.dumps(v, ensure_ascii=False, separators=(", ", ": "))
        text = '{\n"room": ' + line(cls.room) + ',\n"items": [\n' + ",\n".join(map(line, cls.items.values())) + "\n]\n}\n"
        try:
            temp = path.with_suffix(".tmp")
            temp.write_text(text, "utf-8", newline="\n")
            temp.replace(path)
            cls.stamp = path.stat().st_mtime_ns
            cls.told = cls.look()
        except OSError as e:
            print("Could not save the level:", e, flush=True)

    @classmethod
    async def watch(cls):
        cls.told = cls.look()
        while True:
            await asyncio.sleep(2)
            if cls.late is None and cls.look() != cls.told:
                cls.told = cls.rev
                for party in parties.values():
                    party.send({"type": "library", "rev": cls.rev})

    @classmethod
    async def receive(cls, reader, writer, headers, path):
        """A picture or a model from the editor. The name on disk is made from the name of the file."""
        name = urllib.parse.unquote(path.rsplit("/", 1)[-1])
        stem, suffix = Path(name).stem, Path(name).suffix.lower().replace(".jpeg", ".jpg")
        stem = re.sub(r"[^a-z0-9]+", "-", stem.lower()).strip("-")[:36] or "file"
        size = int(headers.get("content-length", "0") or 0)
        if not cls.local(headers):
            return respond(writer, 403, b"Only on the computer that runs RowSix")
        if suffix not in cls.KINDS or not 0 < size <= (60 if suffix == ".glb" else 20) * 1024 ** 2:
            return respond(writer, 400, b"Use SVG, PNG, JPG or WebP up to 20 MB, or GLB up to 60 MB")
        body = await asyncio.wait_for(reader.readexactly(size), 180)
        good = {".svg": b"<svg" in body.lower(), ".png": body[:8] == b"\x89PNG\r\n\x1a\n", ".jpg": body[:2] == b"\xff\xd8",
                ".webp": body[:4] == b"RIFF" and body[8:12] == b"WEBP", ".glb": body[:4] == b"glTF"}[suffix]
        if not good:
            return respond(writer, 400, f"This is not a real {suffix[1:].upper()} file".encode())
        folder = cls.folder / cls.KINDS[suffix]
        folder.mkdir(parents=True, exist_ok=True)
        (folder / (stem + suffix)).write_bytes(body)
        respond(writer, 200, json.dumps({"name": stem + suffix}).encode(), "application/json")


parties = {}
next_id = 0


class Film:
    """A film from somebody's own computer. It arrives in parts, so that watching can
    start long before the last one is here."""
    folder = None

    def __init__(self, party, member, name, size, kind, duration, table=None):
        self.id, self.key = "~" + secrets.token_hex(12), secrets.token_urlsafe(24)
        self.party, self.owner = party, member.name
        self.code = next((c for c, p in parties.items() if p is party), None)
        self.name, self.size, self.kind, self.duration = name, size, kind, duration
        self.count = (size + PART - 1) // PART
        self.parts, self.wanted = set(), {}
        # Where the film keeps its table of contents; nothing plays before that is in.
        first, last = table or (size - 1 - min(2 * 1024 * 1024, size // 50), size - 1)
        self.table = {0, self.count - 1, *range(first // PART, last // PART + 1)}
        self.began, self.lately = time.time(), collections.deque()
        self.arrived, self.gone = asyncio.Event(), False
        self.touched = self.used = time.time()
        self.told = 0
        self.subs = []      # (label, text) of each subtitle file
        self.find = {"status": "", "title": "", "langs": {}}    # what OpenSubtitles has for it
        self.taken, self.fetching = {}, set()       # which of those each language uses now
        self.online = set()     # labels of the subtitles that came from there
        self.sync, self.texts = {}, 0       # label: [number of the text, rate, shift, moment it was set at, by whom]
        self.path = Film.folder / self.id[1:]
        self.path.mkdir(parents=True)

    @property
    def complete(self):
        return len(self.parts) == self.count

    def length(self, part):
        return min(PART, self.size - part * PART)

    def add(self, part, data):
        temp = self.path / f"{part}-{secrets.token_hex(4)}.tmp"
        temp.write_bytes(data)
        temp.replace(self.path / str(part))
        self.parts.add(part)
        self.touched = time.time()
        self.lately.append((self.touched, len(data)))
        self.wake()

    def put_subs(self, label, text):
        """Adds subtitles, or replaces those with the same name; those start out not lined up."""
        self.subs = [s for s in self.subs if s[0] != label][:11] + [(label, text)]
        self.texts += 1
        self.sync = {s[0]: self.sync.get(s[0]) for s in self.subs}
        self.sync[label] = [self.texts, 1, 0, None, ""]

    def finds(self):
        """Per language: how many there are, whether the best was made for this very file, which one is in use."""
        return {"status": self.find["status"], "title": self.find["title"],
                "langs": {lang: [len(c), c[0][1], self.taken.get(lang)] for lang, c in self.find["langs"].items()}}

    def wake(self):
        self.arrived.set()
        self.arrived = asyncio.Event()

    def pace(self):
        """How many times faster than it plays the film has been coming in, these last seconds."""
        now = time.time()
        while self.lately and self.lately[0][0] < now - 12:
            self.lately.popleft()
        span = max(1, min(12, now - self.began))
        return sum(n for _, n in self.lately) / span / (self.size / self.duration)

    def needs(self, position, ahead):
        """The parts still missing to play on from here."""
        rate = self.size / self.duration / PART
        first = max(0, int((position - 5) * rate) - 1)
        last = min(self.count - 1, int((max(0, position) + ahead) * rate) + 2)
        return (self.table | set(range(first, last + 1))) - self.parts

    def ahead(self):
        """Seconds to have in hand before starting: few when it comes in quicker than it plays."""
        pace = self.pace()
        return 8 if pace > 1.3 else 15 if pace > 1 else 25

    def ready(self, position, ahead):
        return self.complete or not self.needs(position, ahead)

    def want(self, most=24):
        """What the sender should send next: what players wait for, then on from where the screens are."""
        order = dict.fromkeys(sorted(self.table - self.parts))
        rate = self.size / self.duration / PART
        screens = [show for show in self.party.shows.values() if show.ids[show.index] == self.id]
        for show in screens:
            if show.waiting:
                order.update(dict.fromkeys(sorted(self.needs(show.position(), self.ahead()))))
        starts = [(p, 1) for p in sorted(self.wanted)]
        starts += [(max(0, int((show.position() - 5) * rate) - 1), most) for show in screens]
        for part, few in starts:
            while part < self.count and few:
                if part not in self.parts and part not in order:
                    order[part] = None
                    few -= 1
                part += 1
        return list(order)[:most]

    async def load(self, part, offset, length):
        with open(self.path / str(part), "rb") as f:
            f.seek(offset)
            return f.read(length)

    async def read(self, start, end, alive=lambda: True):
        """Bytes start..end, waiting for parts that are still on their way."""
        while start <= end:
            part = start // PART
            while part not in self.parts:
                if self.gone or not alive():
                    return
                self.wanted[part] = self.wanted.get(part, 0) + 1
                try:
                    await asyncio.wait_for(self.arrived.wait(), 2)
                except asyncio.TimeoutError:
                    pass        # look whether the viewer is still there
                finally:
                    self.wanted[part] -= 1
                    if not self.wanted[part]:
                        del self.wanted[part]
            if self.gone:
                return
            offset = start % PART
            data = await self.load(part, offset, min(256 * 1024, end - start + 1, PART - offset))
            if not data:
                return
            start += len(data)
            yield data

    def remove(self):
        self.gone = True
        files.pop(self.id, None)
        self.wake()
        shutil.rmtree(self.path, ignore_errors=True)


class MagnetFilm(Film):
    """A film that the server fetches itself, from a magnet link."""

    def __init__(self, party, member, download):
        name = re.sub(r"[\x00-\x1f]", "", Path(download.path).stem).strip()[:120] or "A film"
        # Until the browser has looked at the film, guess that it takes 5 Mbit a second.
        super().__init__(party, member, name, download.size, torrents.KINDS[download.path.rsplit(".", 1)[-1].lower()], download.size / 625_000)
        self.owner, self.download, self.hold, self.came, self.asked = f"the magnet link of {member.name}", download, time.time() + 300, 0, 0
        download.arrived = self.look
        self.look()

    def look(self):
        """Which parts are in now."""
        for part in range(self.count):
            if part not in self.parts and all(p in self.download.have for p in self.download.pieces(part, PART)):
                self.parts.add(part)
        if self.complete:
            self.download.rest()
        self.wake()

    def steer(self):
        """Has the parts that viewers wait for come in first; `touched` tells whether anything comes in at all."""
        now = time.time()
        if now < self.hold:
            self.used = now
        if self.complete or now - self.asked < .5:
            return
        self.asked = now
        want = self.want()
        self.download.hurry(want, PART, len(want) == 24)
        if (came := self.download.came()) != self.came:
            self.lately.append((now, came - self.came))     # finished or not, so the pace is right from the start
            self.came, self.touched = came, now

    async def load(self, part, offset, length):
        try:
            return await self.download.read(part * PART + offset, length)
        except (OSError, asyncio.TimeoutError):
            return b""

    def remove(self):
        self.download.remove()
        super().remove()


async def magnet(party, member, msg):
    """Somebody pasted a magnet link."""
    ref = msg.get("ref")
    download = film = None
    try:
        if not MAGNETS:
            raise torrents.Trouble("Magnet links are switched off here.")
        if not (link := torrents.clean(msg.get("link"))):
            raise torrents.Trouble("That is not a magnet link. It starts with magnet:?xt=")
        if not torrents.Engine.ready():
            raise torrents.Trouble("Magnet links need one extra library. Whoever runs RowSix can add it with “Add magnet links.bat”.")
        if torrents.Engine.busy() >= MAX_MAGNETS:
            raise torrents.Trouble(f"{MAX_MAGNETS} films are coming in already. Wait until one is in, or take one out of the queue.")
        if why := no_room(party, 1):
            raise torrents.Trouble(why)
        download = torrents.Download(link, Film.folder / f"magnet-{secrets.token_hex(6)}")
        download.begin()
        _, _, size = await download.contents(lambda peers: member.send({"type": "magnet", "ref": ref, "peers": peers}))
        if why := no_room(party, size):
            raise torrents.Trouble(why)
        if member.id not in party.members:
            raise torrents.Trouble("gone")
        film = MagnetFilm(party, member, download)
        files[film.id] = film
        film.steer()
        member.send({"type": "magnet", "ref": ref, "id": film.id, "key": film.key, "name": film.name, "size": film.size, "kind": film.kind})
        Finder.start(Finder.find(film))
    except torrents.Trouble as e:
        member.send({"type": "magnet", "ref": ref, "error": str(e)})
    except Exception as e:
        print("Magnet link:", repr(e), flush=True)
        member.send({"type": "magnet", "ref": ref, "error": "That link did not work."})
    finally:
        if download and not film:
            download.remove()


def looked(party, member, msg):
    """The browser has seen whether it can play the film, and how long it takes."""
    film = files.get(msg.get("id")) if isinstance(msg.get("id"), str) else None
    if not isinstance(film, MagnetFilm) or film.party is not party or not secrets.compare_digest(str(msg.get("key", "")).encode(), film.key.encode()):
        return
    if msg.get("drop") is True:
        if not any(film.id in show.ids for show in party.shows.values()):
            film.remove()
        return
    film.duration = number(msg.get("duration"), 1, 86400, film.duration)
    table = msg.get("table")
    if isinstance(table, list) and len(table) == 2 and all(type(n) is int for n in table) and 0 <= table[0] <= table[1] < film.size and table[1] - table[0] < 64 * 1024 * 1024:
        film.table = {0, film.count - 1, *range(table[0] // PART, table[1] // PART + 1)}
    film.hold = time.time() + 30


files = {}


def no_room(party, size):
    """Why a film of this size cannot come in, if so."""
    if party.open:
        return "Open lobbies play YouTube only. Make a private lobby to share your own films."
    if size > MAX_FILE:
        return "This file is too big. The limit is 20 GB."
    if sum(f.party is party for f in files.values()) >= MAX_FILES:
        return f"There are already {MAX_FILES} shared films. Remove one from the queue first."
    coming = sum(f.size - len(f.parts) * PART for f in files.values() if not f.complete)
    if shutil.disk_usage(Film.folder).free - coming - size < KEEP_FREE:
        return "The computer that runs RowSix has too little free disk space for this film."


def share(party, member, msg):
    """Somebody wants to show a film from their own computer."""
    name = re.sub(r"[\x00-\x1f]", "", str(msg.get("name", ""))).strip()[:120] or "A film"
    size, kind = msg.get("size"), msg.get("kind")
    duration = number(msg.get("duration"), 0, 86400)
    error = None
    if isinstance(size, bool) or not isinstance(size, int) or size < 1 or kind not in FILM_TYPES or duration <= 0:
        error = "This file cannot be shared."
    else:
        error = no_room(party, size)
    if error:
        member.send({"type": "share", "ref": msg.get("ref"), "error": error})
        return
    table = msg.get("table")
    if not (isinstance(table, list) and len(table) == 2 and all(type(n) is int for n in table)
            and 0 <= table[0] <= table[1] < size and table[1] - table[0] < 64 * 1024 * 1024):
        table = None
    film = Film(party, member, name, size, kind, duration, table)
    files[film.id] = film
    member.send({"type": "share", "ref": msg.get("ref"), "id": film.id, "key": film.key, "part": PART})
    Finder.start(Finder.find(film))


def withdraw(film, why):
    """Takes a film out of every queue and off the disk."""
    party = film.party
    for name, show in party.shows.items():
        if film.id not in show.ids:
            continue
        current = show.ids[show.index] == film.id
        while film.id in show.ids:
            i = show.ids.index(film.id)
            show.ids.pop(i)
            show.by.pop(i)
            if i < show.index:
                show.index -= 1
        if not show.ids:
            show.ids, show.by = list(PROGRAMMES[name]), [None] * len(PROGRAMMES[name])
        if current:
            playing = show.playing or show.waiting
            show.goto(show.index, GAP)
            show.set(playing=playing)
        show.index %= len(show.ids)
        party.send({"type": "note", "text": why, "room": name})
        party.send_show(name)
    film.remove()


def settled(party, name, show, film):
    """Can everybody in the room go on together? One slow viewer holds up the rest for ten seconds at most."""
    show.since = show.since or time.time()
    there = {m.id for m in party.members.values() if m.zone == name}
    return not film or there <= show.loaded or time.time() - show.since > 10


async def projectionist():
    """Pauses for films that have not arrived far enough, and clears away old ones."""
    while True:
        await asyncio.sleep(.25)
        now = time.time()
        if now - Memory.at > 10:
            Memory.save()
        for party in list(parties.values()):
            for key in list(party.votes):
                party.count_vote(key)
            if party.day != lot_day() and not any((m.seat or "").startswith("drivein:") for m in party.members.values()):
                party.day = lot_day()
                party.send({"type": "day", "n": party.day})
            for name, show in party.shows.items():
                if half_saw_it(party, name, show):
                    show.goto(show.index + 1, GAP)
                    party.send_show(name)
                if show.until and now >= show.until:
                    if party.occupied(name):
                        show.resume()
                    else:
                        show.until, show.held = None, True      # goes on when somebody walks in
                    party.send_show(name)
                film = files.get(show.ids[show.index])
                position = show.position()
                if film and show.playing and position > -1.5 and not film.ready(position, 6):
                    show.wait()
                    party.send_show(name)
                elif show.waiting and (not film or film.ready(position, film.ahead())):
                    if settled(party, name, show, film):
                        show.waiting = False
                        show.set(playing=True)
                        party.send_show(name)
                elif show.waiting and now - show.told >= 1:
                    show.told = now
                    pace = film.pace()
                    left = len(film.needs(position, film.ahead())) * PART
                    party.send({"type": "sharing", "id": film.id, "done": int(len(film.parts) / film.count * 100), "slow": 0 < pace < 1 and time.time() - film.began > 8,
                                "eta": round(left / (pace * film.size / film.duration)) if pace > 0 else None})
        for film in list(files.values()):
            if isinstance(film, MagnetFilm):
                film.steer()
            if any(film.id in show.ids for show in film.party.shows.values()) and parties.get(film.code) is film.party:
                film.used = now
            if not film.complete and now - film.touched > (900 if isinstance(film, MagnetFilm) else 150):
                withdraw(film, f"{film.name} stopped coming in from {film.owner}, so it was taken off.")
            elif now - film.used > (600 if film.complete else 20):
                film.remove()
            else:
                share_now = int(len(film.parts) / film.count * 100)
                if share_now >= film.told + 5 or (film.complete and film.told < 100):
                    film.told = share_now
                    film.party.send({"type": "sharing", "id": film.id, "done": share_now})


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
        self.item, self.flavor = None, 0
        self.look = {}
        self.budget, self.budget_at = 60.0, time.time()
        self.searches = {}  # magnet links that are still being looked up, by the number the browser gave them
        self.langs = []     # languages of the browser, to find subtitles in
        self.local = False  # on this computer, so allowed to change the level
        self.token, self.address = secrets.token_hex(16), None      # the browser, and where it comes from
        self.known = "Guest"    # the name as typed; in the lobby it may have a number behind it
        self.vote_at, self.talked = 0.0, collections.deque()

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

    def say(self, text):
        self.send({"type": "note", "text": text, "room": self.zone})

    def chatty(self):
        """More than five messages in eight seconds."""
        now = time.time()
        while self.talked and self.talked[0] < now - 8:
            self.talked.popleft()
        self.talked.append(now)
        return len(self.talked) > 5

    def allowed(self):
        now = time.time()
        self.budget = min(60.0, self.budget + (now - self.budget_at) * 40)
        self.budget_at = now
        if self.budget < 1:
            return False
        self.budget -= 1
        return True

    def dress(self, msg):
        """Clothes, hair and hat go to the others as short names; each browser knows what they look like."""
        if re.fullmatch(r"#[0-9a-f]{6}", str(msg.get("color"))):
            self.color = msg["color"]
        look = msg.get("look")
        if isinstance(look, dict):
            self.look = {k: v for k in LOOK_PARTS if isinstance(v := look.get(k), str) and re.fullmatch(r"[a-z0-9]{1,16}", v)}

    def info(self):
        return {"id": self.id, "name": self.name, "color": self.color, "p": self.p,
                "r": self.r, "zone": self.zone, "seat": self.seat, "item": self.item, "flavor": self.flavor, "look": self.look}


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


def permitted(party, member, room, msg):
    """Whether somebody may do this at once. If the others have to agree, it asks them and does it afterwards."""
    show, op = party.shows[room], msg.get("op")
    if op in lobbies.FREE or party.rule == "all" or member is party.host:
        return True
    index = int(number(msg.get("index"), 0, MAX_FILMS, -1))
    film = show.ids[index] if 0 <= index < len(show.ids) else None
    if op == "add" and msg.get("when") not in ("now", "next"):
        return True
    if op == "remove" and film and show.by[index] == member.name:
        return True
    if op == "play" and not show.until:     # going on bothers nobody
        return True
    if party.rule == "host":
        member.say(f"Only {party.host.name if party.host else 'the host'} works the screen in this lobby. You can add films to the end of the queue.")
        return False
    if op not in ("add", "load", "pause", "seek", "jump", "next", "remove", "reset", "rest", "play"):
        return False
    ask = {"op": op}
    if op in ("add", "load"):
        ids = msg.get("ids")
        if not isinstance(ids, list) or not ids or not isinstance(ids[0], str) or not VIDEO_ID.match(ids[0]):
            return False
        ask |= {"id": ids[0], "when": "next" if msg.get("when") == "next" else "now", "count": min(len(ids), MAX_FILMS)}
    elif op in ("jump", "next", "remove"):
        if not film:
            return False
        ask |= {"id": film, "skip": op == "jump" and index == (show.index + 1) % len(show.ids)}
    elif op == "seek":
        ask["t"] = number(msg.get("t"), 0, 86400)
    elif op == "rest":
        ask["seconds"] = number(msg.get("seconds"), 0, MAX_BREAK)
    now_on, rev, asked = show.ids[show.index], show.rev, time.time()

    def still():
        """A vote about a film that is over, or gone from the queue, is about nothing."""
        if op in ("pause", "seek") or ask.get("skip"):
            return show.ids[show.index] == now_on
        return op not in ("jump", "next", "remove") or film in show.ids

    def act():
        done = dict(msg)
        if op in ("jump", "next", "remove") and (index >= len(show.ids) or show.ids[index] != film):
            done["index"] = show.ids.index(film)
        if op == "seek" and show.playing and show.rev == rev:
            done["t"] = ask["t"] + time.time() - asked      # the film ran on during the vote
        control(party, member, done, True)

    party.start_vote(room, member, ask, act, still)
    return False


def seen_out(party, room, show, member):
    """In an open lobby one browser cannot say that a film is over: it takes more than half the room."""
    if not party.open:
        return True
    rev, who, since = party.ends.get(room, (None, set(), 0))
    if rev != show.rev:
        rev, who, since = show.rev, set(), time.time()
    who.add(member.token)
    party.ends[room] = (rev, who, since)
    there = {m.token for m in party.voters(room)}
    return len(who & there) * 2 > len(there)


def half_saw_it(party, room, show):
    """The other half of the room may have a film that will not play, so after a while the film moves on."""
    rev, who, since = party.ends.get(room, (None, set(), 0))
    there = {m.token for m in party.voters(room)}
    return bool(there) and rev == show.rev and show.playing and time.time() - since > 15 and len(who & there) * 2 == len(there)


def control(party, member, msg, agreed=False):
    room, op = msg.get("room"), msg.get("op")
    # You can only work the projector of the room you are in.
    if not isinstance(room, str) or room not in PROGRAMMES or member.zone != room and not agreed:
        return
    if not agreed and not permitted(party, member, room, msg):
        return
    show = party.shows[room]
    if op in ("load", "add"):
        ids = msg.get("ids")
        if not isinstance(ids, list):
            return
        ids = [v for v in ids[:MAX_FILMS] if isinstance(v, str) and (VIDEO_ID.match(v) or (v in files and files[v].party is party))]
        if not ids:
            return
    if op == "add":
        if party.open and not agreed:
            waiting = show.by[show.index + 1:].count(member.name)
            if waiting >= lobbies.WAITING:
                return member.say(f"You have {waiting} videos waiting here. Give the others a turn, or remove one of yours.")
            if len(ids) > lobbies.WAITING - waiting:
                ids = ids[:lobbies.WAITING - waiting]
                member.say(f"In an open lobby you can have {lobbies.WAITING} videos waiting, so only the first {len(ids)} went in.")
        now = msg.get("when") == "now"
        ids = show.add(ids, member.name, now or msg.get("when") == "next")
        if not ids:
            member.send({"type": "note", "text": f"The queue is full at {MAX_FILMS} videos. Remove some first.", "room": room})
            return
        if now:
            show.goto(show.index + 1, GAP)
            if at := number(msg.get("t"), 0, 86400):
                show.set(at)
        party.send({"type": "queued", "now": now, "room": room, "name": member.name, "id": ids[0], "count": len(ids),
                    "title": files[ids[0]].name if ids[0] in files else None})
    elif op in ("remove", "next"):
        index = int(number(msg.get("index"), 0, MAX_FILMS, -1))
        by = show.take(index, msg.get("id"))
        if by is None:
            return
        if op == "next":
            show.ids.insert(show.index + 1, msg["id"])
            show.by.insert(show.index + 1, by or member.name)
    elif op == "load":
        show.ids, show.by = ids, [None] * len(ids)
        show.goto(int(number(msg.get("index"), 0, len(ids) - 1)), LEAD_IN)
        party.send({"type": "note", "text": f"{member.name} put on a new programme", "room": room})
    elif op == "play" and not show.playing:
        if show.started:
            show.held = show.waiting = False
            show.resume()
        else:
            show.goto(show.index, LEAD_IN)
    elif op == "pause" and (show.playing or show.waiting):
        show.waiting = False
        show.set(playing=False)
    elif op == "seek":
        t = number(msg.get("t"), 0, 86400)
        # Whoever shares the film has it on disk; the others need a moment to load the new place.
        if show.ids[show.index] in files and (show.playing or show.waiting):
            show.wait(t)
        else:
            show.set(t)
    elif op == "loaded":
        if show.waiting and msg.get("rev") == show.rev:
            show.loaded.add(member.id)
        return
    elif op == "jump":
        show.goto(int(number(msg.get("index"), 0, len(show.ids) - 1)), GAP)
    elif op == "rest":
        seconds = number(msg.get("seconds"), 0, MAX_BREAK)
        if seconds < 5:
            if not show.until:
                return
            show.until = None
        else:
            show.rest(seconds)
            party.send({"type": "rest", "room": room, "name": member.name, "until": show.until})
    elif op in ("subfind", "subget", "subsync"):
        film = files.get(msg.get("id")) if isinstance(msg.get("id"), str) else None
        if not film or film.party is not party:
            return
        if op == "subsync":
            label = msg.get("label")
            sync = film.sync.get(label) if isinstance(label, str) else None
            auto = msg.get("auto") is True
            # Listening never undoes what somebody set by hand, and never counts for other subtitles.
            if sync and sync[0] == msg.get("text") and not (auto and sync[4] not in ("", "auto")):
                if "by" in msg:     # a little earlier or later: added up here, so quick clicks all count
                    rate, anchor = sync[1], sync[3]
                    shift = number(sync[2] + number(msg["by"], -60, 60), -36000, 36000)
                else:
                    rate, shift = number(msg.get("rate"), .9, 1.1, 1), number(msg.get("shift"), -36000, 36000)
                    anchor = None if msg.get("anchor") is None else number(msg["anchor"], 0, 86400)
                plain = rate == 1 and not shift and anchor is None and not auto
                film.sync[label] = [sync[0], rate, round(shift, 3), anchor, "" if plain else "auto" if auto else member.name]
                Finder.tell(film)
        elif op == "subfind":
            typed = re.sub(r"[\x00-\x1f]", "", str(msg.get("q", ""))).strip()[:120]
            Finder.start(Finder.find(film, typed or None))
        else:
            label = re.sub(r"[\x00-\x1f]", "", str(msg.get("label", ""))).strip()[:40]
            if label and isinstance(msg.get("lang"), str):
                Finder.start(Finder.fetch(film, member, msg["lang"], label, msg.get("another") is True))
        return
    elif op == "reset":
        show.reset(room)
        party.send({"type": "note", "text": f"{member.name} put the programme of the house back on", "room": room})
    elif op == "ended":
        # Every viewer reports the end of a film; only the first one counts.
        if msg.get("rev") != show.rev or not show.playing or not seen_out(party, room, show, member):
            return
        show.goto(show.index + 1, GAP)
    else:
        return
    party.send_show(room)


def handle(party, member, msg, browser=""):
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
        if room in party.shows and not party.shows[room].started:
            party.shows[room].goto(party.shows[room].index, LEAD_IN)
            party.send_show(room)
    elif kind == "egg":
        party.chains.feed(member.id, msg)
    elif kind == "edit":
        if member.local:
            Library.edit(member, msg)
    elif kind == "stand":
        member.seat = None
        party.send({"type": "seat", "id": member.id, "seat": None})
    elif kind == "ctl":
        control(party, member, msg)
    elif kind == "chat":
        text = str(msg.get("text", "")).strip()[:200]
        if text and party.open:
            text = lobbies.Words.clean(text)[:200]
            if member.chatty():
                return member.say("That is a lot of messages. Wait a moment.")
        if text:
            line = {"type": "chat", "id": member.id, "name": member.name, "color": member.color, "text": text, "zone": member.zone, "at": round(time.time(), 3)}
            if msg.get("room") is True:     # only for the people in the same room, and not kept
                for m in list(party.members.values()):
                    if m.zone == member.zone:
                        m.send({**line, "room": True})
            else:
                party.said = (party.said + [line])[-50:]
                party.send(line)
    elif kind == "emote":
        party.send({"type": "emote", "id": member.id, "n": int(number(msg.get("n"), 0, 5))}, skip=member)
    elif kind == "throw":
        p, v = msg.get("p"), msg.get("v")
        if isinstance(p, list) and isinstance(v, list) and len(p) == len(v) == 3:
            item = msg.get("item")
            spin = msg.get("w") if isinstance(msg.get("w"), list) and len(msg["w"]) == 3 else [0, 0, 0]
            party.send({"type": "throw", "id": member.id, "n": int(number(msg.get("n"), 0, 10 ** 6)),
                        "item": item if isinstance(item, str) and item in ITEMS else "handful",
                        "flavor": int(number(msg.get("flavor"), 0, 3)),
                        "load": round(number(msg.get("load"), 0, 1, 1.0), 2),
                        "w": [number(x, -40, 40) for x in spin],
                        "p": [number(x, -300, 300) for x in p],
                        "v": [number(x, -20, 20) for x in v]}, skip=member)
    elif kind == "hold":
        item = msg.get("item")
        member.item = item if isinstance(item, str) and item in ITEMS else None
        member.flavor = int(number(msg.get("flavor"), 0, 3))
        party.send({"type": "hold", "id": member.id, "item": member.item, "flavor": member.flavor}, skip=member)
    elif kind == "eat":
        party.send({"type": "eat", "id": member.id}, skip=member)
    elif kind == "magnet":
        if "id" in msg:
            looked(party, member, msg)
        elif isinstance(ref := msg.get("ref"), int):
            if msg.get("cancel") is True:
                if ref in member.searches:
                    member.searches.pop(ref).cancel()
            elif ref not in member.searches:
                member.searches[ref] = task = Finder.start(magnet(party, member, msg))
                task.add_done_callback(lambda _: member.searches.pop(ref, None))
    elif kind == "share":
        share(party, member, msg)
    elif kind == "look":
        member.dress(msg)
        party.send({"type": "look", "id": member.id, "color": member.color, "look": member.look}, skip=member)
    elif kind == "prop":
        # Doors, horns, the red button, picking things up: everyone sees it happen.
        name = str(msg.get("name", ""))[:32]
        if name.startswith("jump:"):
            party.fly(name[5:])
        if name == "dance":
            if time.time() < party.danced + DANCE_REST:
                return
            party.danced = time.time()
            for room, show in party.shows.items():
                # Among strangers it dances in the entrance only and leaves the films alone.
                if not party.open and show.interrupt():
                    party.send_show(room)
        party.send({"type": "prop", "name": name}, skip=member)
    elif kind == "ship":
        # An Easter egg flew it: everybody saw that by themselves.
        party.fly(str(msg.get("place", "")))
    elif kind == "ballot":
        vote = party.votes.get(msg.get("key")) if isinstance(msg.get("key"), str) else None
        if vote and member in vote.voters() and isinstance(msg.get("yes"), bool):
            vote.answer(member, msg["yes"])
            if not party.count_vote(msg["key"]):
                for m in vote.voters():
                    m.send(vote.state(msg["key"]))
    elif kind == "kick":
        other = party.members.get(msg.get("id")) if isinstance(msg.get("id"), int) else None
        if not other or other.token == member.token:
            return
        if member is party.host:
            party.remove(other)
        elif party.rule != "vote" or other is party.host:
            member.say("Only the host can remove people from this lobby.")
        elif len({m.token for m in party.voters("*", other.token)}) < 2:
            member.say("A vote needs somebody else besides you two. You can mute them, or go to another lobby.")
        else:
            party.start_vote("*", member, {"op": "kick", "name": other.name, "who": other.id}, lambda: party.remove(other), lambda: other.id in party.members, other.token)
    elif kind == "rule":
        if member is party.host and msg.get("rule") in lobbies.RULES:
            party.rule = msg["rule"]
            for key in list(party.votes):
                del party.votes[key]
                party.send({"type": "vote", "key": key, "done": None})
            party.tell()
    elif kind == "report":
        Reports.take(member, msg, browser)
    elif kind == "secrets":
        Memory.remember(member.known, msg.get("ids"))
    elif kind == "score":
        # The record of the secret level in the arcade, for the whole party.
        score = int(number(msg.get("n"), 0, 9999))
        if score > Memory.best.get(party.code, [0])[0]:
            Memory.best[party.code] = [score, member.name]
            while len(Memory.best) > 200:
                Memory.best.pop(next(iter(Memory.best)))
            party.send({"type": "score", "n": score, "name": member.name, "fresh": True})


making, making_at = 20.0, time.time()


def find_lobby(wish, member):
    """The code of the lobby somebody wants to go into, and why they cannot, if so."""
    global making, making_at
    if wish == "new":
        # A public link must not fill the memory with lobbies.
        now = time.time()
        making, making_at = min(20.0, making + (now - making_at) * .5), now
        if making < 1 or len(parties) >= MAX_PARTIES:
            return None, "busy"
        making -= 1
        while (code := lobbies.new_code()) in parties or code in Memory.parties:
            pass
        return code, None
    code = lobbies.clean_code(wish)
    if not code or code not in lobbies.OPEN and code not in parties and code not in Memory.parties:
        return None, "missing"
    if party := parties.get(code):
        if party.keeps_out(member):
            return None, "removed"
        if len(party.members) >= MAX_PER_PARTY:
            return None, "full"
    elif len(parties) >= MAX_PARTIES + len(lobbies.OPEN):
        return None, "busy"
    return code, None


def free_name(party, member):
    """Two people with one name cannot be told apart, so the second gets a number. The same browser keeps its name."""
    name = lobbies.Words.clean(member.known)[:20] if party.open else member.known
    taken, n = {m.name.lower() for m in party.members.values() if m.token != member.token}, 2
    free = name
    while free.lower() in taken:
        free, n = f"{name[:17]} {n}", n + 1
    return free


async def websocket(reader, writer, headers, query):
    key = headers.get("sec-websocket-key", "")
    origin = urllib.parse.urlsplit(headers.get("origin", "")).netloc
    if not key or origin.lower() != headers.get("host", "").lower():
        return respond(writer, 403, b"Forbidden")
    accept = base64.b64encode(hashlib.sha1(key.encode() + WS_GUID).digest()).decode()
    writer.write(("HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\n"
                  f"Connection: Upgrade\r\nSec-WebSocket-Accept: {accept}\r\n\r\n").encode())

    wish = query.get("lobby", [""])[0]
    code, member, party = None, Member(writer), None
    member.address = headers.get("cf-connecting-ip")    # behind a tunnel everybody seems to come from this computer
    member.local = Library.local(headers)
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
                handle(party, member, msg, headers.get("user-agent", ""))
            elif msg.get("type") == "hello":
                if isinstance(msg.get("token"), str) and lobbies.TOKEN.match(msg["token"]):
                    member.token = msg["token"]
                if "party" in query and not wish:
                    # A page from before there were lobbies, still open somewhere: it only knows how to show a note.
                    for room in ("lobby", *PROGRAMMES):
                        member.send({"type": "note", "room": room, "text": "RowSix has been renewed. Reload this page to come back in."})
                    await asyncio.sleep(45)
                    break
                code, why = find_lobby(wish, member)
                if why:
                    if why == "missing":
                        await asyncio.sleep(.5)     # guessing codes takes time
                    member.send({"type": "refused", "why": why})
                    break
                party = parties.get(code) or parties.setdefault(code, Party(code, member.token if wish == "new" else None))
                member.known = str(msg.get("name", "")).strip()[:20] or "Guest"
                member.name = free_name(party, member)
                member.dress(msg)
                langs = msg.get("langs")
                member.langs = [l for l in langs[:4] if isinstance(l, str) and re.match(r"^[a-z]{2}$", l)] if isinstance(langs, list) else []
                party.members[member.id] = member
                new_host = party.choose_host()
                member.send({"type": "welcome", "id": member.id, "name": member.name, "lobby": party.info(), "place": party.place, "magnets": MAGNETS, "library": Library.look(), "day": party.day, "now": time.time(), "lan": ONLINE_URL or LAN_URL, "online": ONLINE,
                             "players": [m.info() for m in party.members.values() if m is not member],
                             "secrets": Memory.found.get(member.known.lower(), []), "best": Memory.best.get(code), "said": party.said,
                             "shows": {k: s.state() for k, s in party.shows.items()}})
                party.send({"type": "join", "player": member.info()}, skip=member)
                if new_host:
                    party.tell()
    except (asyncio.IncompleteReadError, asyncio.TimeoutError, ConnectionError, ValueError):
        pass
    finally:
        if party:
            party.members.pop(member.id, None)
            for search in list(member.searches.values()):
                search.cancel()
            party.moved.discard(member.id)
            party.chains.gone(member.id)
            party.send({"type": "leave", "id": member.id})
            if party.choose_host():
                party.tell()
            party.update_audience()
            if not party.members and parties.get(code) is party:
                Memory.keep(code, party)
                del parties[code]


async def broadcast_moves():
    while True:
        await asyncio.sleep(1 / 12)
        for party in list(parties.values()):
            if party.moved:
                moves = [[m.id, m.p, m.r, m.zone] for i in party.moved if (m := party.members.get(i))]
                party.moved.clear()
                party.send({"type": "moves", "m": moves})


class Finder:
    """Subtitles from OpenSubtitles.com for films that people share. Searching is free; downloading is
    limited per day, so a language is only fetched once somebody chooses it."""
    API = "https://api.opensubtitles.com/api/v1"
    KEY = Path(__file__).resolve().parent / "opensubtitles-key.txt"     # read on every use, so no restart is needed
    LANGS = ("en", "nl", "fr", "de")        # besides those of the people present
    CODES = {"pt": "pt-pt", "zh": "zh-cn", "nb": "no", "nn": "no"}
    JUNK = re.compile(r"\b(?:\d{3,4}[pi]|[48]k|uhd|hdr\w*|blu-?ray|b[rd]rip|web-?(?:rip|dl)|hdtv|hdrip|dvd\w*|x26[45]|h\.?26[45]|hevc|avc|remux|extended|unrated|remastered|proper|repack|aac\d*|ac3|dts|multi|imax)\b.*", re.I)
    tasks = set()

    @classmethod
    def key(cls):
        try:
            return re.sub(r"[^\x21-\x7e]", "", cls.KEY.read_text("utf-8-sig"))
        except (OSError, ValueError):
            return ""

    @classmethod
    def start(cls, job):
        task = asyncio.create_task(job)
        cls.tasks.add(task)
        task.add_done_callback(cls.tasks.discard)
        return task

    @classmethod
    def call(cls, path, params=None, body=None):
        url = f"{cls.API}/{path}" + ("?" + urllib.parse.urlencode(sorted(params.items())) if params else "")
        request = urllib.request.Request(url, json.dumps(body).encode() if body else None,
                                         {"Api-Key": cls.key(), "User-Agent": "RowSix v1.0", "Accept": "application/json", "Content-Type": "application/json"})
        with urllib.request.urlopen(request, timeout=15) as reply:
            return json.loads(reply.read(8_000_000))

    @classmethod
    async def ask(cls, *args, **more):
        async with LOOKUPS:
            found = await asyncio.to_thread(cls.call, *args, **more)
            await asyncio.sleep(.25)        # they allow five questions a second
        return found if isinstance(found, dict) else {}

    @classmethod
    def words(cls, name):
        """What to search for: title, year, and season and episode, out of a file name."""
        text = re.sub(r"[._]+", " ", re.sub(r"\[[^\]]*\]", " ", name))
        part = re.search(r"\bs(\d{1,2}) ?e(\d{1,3})\b|\b(\d{1,2})x(\d{2})\b", text, re.I)
        if part:
            text = text[:part.start()] or text
        years = [m for m in re.finditer(r"\b(?:19|20)\d\d\b", text) if m.start() > 0]
        year = int(years[-1][0]) if years else None
        if years:
            text = text[:years[-1].start()]
        text = " ".join(re.sub(r"[^\w']+", " ", (cls.JUNK.sub("", text).strip() or text)).lower().split())
        return text, year, (int(part[1] or part[3]), int(part[2] or part[4])) if part else None

    @staticmethod
    async def fingerprint(film):
        """The size plus the first and last 64 KB, added up: the same file always gives the same number."""
        if film.size < 131072:
            return None
        total = film.size
        for start in (0, film.size - 65536):
            data = b"".join([d async for d in film.read(start, start + 65535)])
            if len(data) != 65536:
                return None
            total += sum(struct.unpack("<8192Q", data))
        return f"{total & 0xffffffffffffffff:016x}"

    @staticmethod
    def rows(page):
        for row in page.get("data") or []:
            a = row.get("attributes") if isinstance(row, dict) else None
            if isinstance(a, dict) and isinstance(a.get("feature_details"), dict) and len(a.get("files") or []) == 1:
                yield a

    @classmethod
    def pick(cls, page, title, year):
        """The film meant by a title, or None when nothing looks enough like it."""
        best, score = None, .62
        for a in cls.rows(page):
            f = a["feature_details"]
            names = [str(f.get(k) or "").lower() for k in ("title", "parent_title")]
            like = max(difflib.SequenceMatcher(None, title, " ".join(re.sub(r"[^\w']+", " ", n).split())).ratio() for n in names)
            if year and f.get("year"):
                like += .1 if abs(f["year"] - year) <= 1 else -.25
            if like > score:
                best, score = f, like
        return best

    @classmethod
    async def search(cls, film, typed=None):
        name = typed or film.name
        title, year, episode = cls.words(name)
        mark, feature, exact = None, None, {}
        if not typed:
            mark = await cls.fingerprint(film)
            if mark:
                page = await cls.ask("subtitles", {"moviehash": mark, "moviehash_match": "only"})
                same = [a for a in cls.rows(page) if a.get("moviehash_match") is True]
                feature = same[0]["feature_details"] if same else None
        if not feature and title:
            params = {"query": title}
            if episode:
                params |= {"season_number": episode[0], "episode_number": episode[1]}
            elif year:
                params["year"] = year
            page = await cls.ask("subtitles", params)
            feature = cls.pick(page, title, year)
            if not feature and year and not episode:
                feature = cls.pick(await cls.ask("subtitles", {"query": title}), title, year)
        if not feature or not isinstance(feature.get("feature_id"), int):
            return None, {}
        spoken = [cls.CODES.get(l, l) for m in film.party.members.values() for l in m.langs]
        found, like = {}, set(re.findall(r"\w+", film.name.lower()))
        for lang in list(dict.fromkeys([*cls.LANGS, *spoken]))[:10]:
            page = await cls.ask("subtitles", {"id": feature["feature_id"], "languages": lang, **({"moviehash": mark} if mark else {})})
            def rank(a):
                words = set(re.findall(r"\w+", str(a.get("release") or "").lower()))
                return (a.get("moviehash_match") is True, not a.get("foreign_parts_only"), not (a.get("ai_translated") or a.get("machine_translated")),
                        round(len(words & like) / (len(words | like) or 1), 1), not a.get("hearing_impaired"), number(a.get("download_count"), 0, 1e12))
            rows = sorted((a for a in cls.rows(page) if a.get("language", "").lower() == lang and isinstance(a["files"][0].get("file_id"), int)), key=rank, reverse=True)[:6]
            if rows:
                found[lang] = [(a["files"][0]["file_id"], a.get("moviehash_match") is True) for a in rows]
        title = str(feature.get("parent_title") or feature.get("title") or "")[:80]
        if feature.get("parent_title") and feature.get("season_number"):
            title += f" {feature['season_number']}x{number(feature.get('episode_number'), 0, 999):02.0f}"
        elif feature.get("year"):
            title += f" ({feature['year']})"
        return title, found

    @staticmethod
    def tell(film):
        for name, show in film.party.shows.items():
            if film.id in show.ids:
                film.party.send_show(name)

    @classmethod
    async def find(cls, film, typed=None):
        if film.find["status"] == "busy":
            return
        film.find = {"status": "busy", "title": "", "langs": {}}
        cls.tell(film)
        status, title, langs = "none", "", {}
        try:
            if not cls.key():
                status = "nokey"
            else:
                title, langs = await asyncio.wait_for(cls.search(film, typed), 180)
                status = "found" if langs else "none"
        except urllib.error.HTTPError as e:
            status = "badkey" if e.code in (401, 403) else "failed"
        except (OSError, ValueError, AttributeError, TypeError, KeyError, asyncio.TimeoutError):
            status = "failed"
        film.find = {"status": status, "title": title or "", "langs": langs}
        # Another title was meant: what came with the wrong one goes.
        film.subs = [s for s in film.subs if s[0] not in film.online]
        film.sync = {k: v for k, v in film.sync.items() if k not in film.online}
        film.taken, film.online = {}, set()
        cls.tell(film)

    @classmethod
    async def fetch(cls, film, member, lang, label, another):
        """Downloads the best subtitles in one language, or the next best, for everybody watching."""
        choices, had = film.find["langs"].get(lang), film.taken.get(lang)
        if not choices or lang in film.fetching or (had is not None and not another):
            return
        index = 0 if had is None else (had + 1) % len(choices)
        film.fetching.add(lang)
        try:
            text = cls.cache.get(choices[index][0])
            if text is None:
                got = await cls.ask("download", body={"file_id": choices[index][0]})
                link = str(got.get("link"))
                if not re.match(r"^https://([\w-]+\.)*opensubtitles\.com/", link):
                    raise ValueError(link)
                text = await asyncio.to_thread(cls.get, link)
                if len(cls.cache) > 40:
                    cls.cache.clear()
                cls.cache[choices[index][0]] = text
            if film.gone or film.find["langs"].get(lang) is not choices:
                return
            film.put_subs(label, text)
            film.taken[lang] = index
            film.online.add(label)
            cls.tell(film)
        except urllib.error.HTTPError as e:
            why = {406: "The free subtitles for today are used up. There are new ones after midnight UTC.", 401: "OpenSubtitles does not accept the key.",
                   403: "OpenSubtitles does not accept the key.", 429: "OpenSubtitles is busy. Try again in a moment."}
            member.send({"type": "subs", "id": film.id, "label": label, "error": why.get(e.code, "OpenSubtitles did not answer. Try again in a moment.")})
        except (OSError, ValueError, TypeError):
            member.send({"type": "subs", "id": film.id, "label": label, "error": "The subtitles could not be fetched. Try again in a moment."})
        finally:
            film.fetching.discard(lang)

    cache = {}

    @staticmethod
    def get(link):
        with urllib.request.urlopen(urllib.request.Request(link, headers={"User-Agent": "RowSix v1.0"}), timeout=20) as reply:
            text = reply.read(MAX_SUBS + 1)
        if not text or len(text) > MAX_SUBS or b"-->" not in text:
            raise ValueError("no subtitles")
        return text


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


class YouTube:
    """What the YouTube app on the tablet scrolls through. It asks the same address as
    YouTube's own page, so it needs no account; if YouTube changes it, look here first."""
    TOKEN = re.compile(r"^[A-Za-z0-9_%=-]{16,6000}$")
    # Videos only, by length.
    FILTERS = {"": "EgIQAQ==", "short": "EgQQARgB", "medium": "EgQQARgD", "long": "EgQQARgC"}
    cache = {}
    budget, budget_at = 30.0, time.time()

    @staticmethod
    def find(node, name):
        if isinstance(node, dict):
            for key, value in node.items():
                if key == name:
                    yield value
                else:
                    yield from YouTube.find(value, name)
        elif isinstance(node, list):
            for value in node:
                yield from YouTube.find(value, name)

    @staticmethod
    def text(node):
        if not isinstance(node, dict):
            return ""
        return node.get("simpleText") or node.get("content") or "".join(r.get("text", "") for r in node.get("runs", []))

    @classmethod
    def call(cls, endpoint, body):
        body = {"context": {"client": {"clientName": "WEB", "clientVersion": "2.20261222.00.00", "hl": "en"}}, **body}
        request = urllib.request.Request(
            f"https://www.youtube.com/youtubei/v1/{endpoint}?prettyPrint=false", json.dumps(body).encode(),
            {"User-Agent": "Mozilla/5.0", "Content-Type": "application/json", "Accept-Language": "en", "Cookie": "SOCS=CAI"})
        with urllib.request.urlopen(request, timeout=12) as reply:
            return cls.read(json.loads(reply.read(8_000_000)))

    @classmethod
    def frames(cls, video):
        """The little pictures YouTube shows along its own timeline: sheets of several each."""
        request = urllib.request.Request("https://www.youtube.com/watch?v=" + video,
                                         headers={"User-Agent": "Mozilla/5.0", "Accept-Language": "en", "Cookie": "SOCS=CAI"})
        with urllib.request.urlopen(request, timeout=15) as reply:
            page = reply.read(8_000_000).decode("utf-8", "replace")
        start = page.index("ytInitialPlayerResponse = ") + 26
        spec = next(cls.find(json.JSONDecoder().raw_decode(page[start:])[0].get("storyboards"), "spec"), "")
        base, *levels = spec.split("|")
        for level in reversed(range(len(levels))):
            part = levels[level].split("#")
            if len(part) != 8 or not base.startswith("https://i.ytimg.com/sb/"):
                continue
            w, h, count, cols, rows, every = map(int, part[:6])
            if min(w, h, count, cols, rows, every) > 0:
                url = base.replace("$L", str(level)).replace("$N", part[6]) + "&sigh=" + part[7]
                return {"w": w, "h": h, "count": count, "cols": cols, "rows": rows, "every": every / 1000, "url": url}
        return {"count": 0}

    @classmethod
    def read(cls, page):
        videos, text = {}, cls.text
        for v in cls.find(page, "videoRenderer"):
            length = text(v.get("lengthText"))
            if length:      # live streams have none, and cannot be kept in step
                videos[v.get("videoId")] = {"title": text(v.get("title")), "length": length, "channel": text(v.get("ownerText")),
                                            "views": text(v.get("shortViewCountText")), "age": text(v.get("publishedTimeText"))}
        for v in cls.find(page, "lockupViewModel"):
            length = next((b.get("text", "") for b in cls.find(v, "thumbnailBadgeViewModel") if re.match(r"^[\d:]+$", b.get("text", ""))), "")
            meta = v.get("metadata", {}).get("lockupMetadataViewModel", {})
            rows = [[text(p.get("text")) for p in row.get("metadataParts", [])] for found in cls.find(meta, "metadataRows") for row in found]
            facts = rows[1] if len(rows) > 1 else []
            if length:
                videos[v.get("contentId")] = {"title": text(meta.get("title")), "length": length, "channel": rows[0][0] if rows and rows[0] else "",
                                              "views": facts[0] if facts else "", "age": facts[1] if len(facts) > 1 else ""}
        # Beside a video the comments have a "more" of their own; only the videos count.
        side = next(cls.find(page, "secondaryResults"), page)
        more = [c.get("token", "") for item in cls.find(side, "continuationItemRenderer") for c in cls.find(item, "continuationCommand")]
        return {"videos": [{"id": k, **v} for k, v in videos.items() if isinstance(k, str) and VIDEO_ID.match(k)],
                "more": next((t for t in reversed(more) if cls.TOKEN.match(t)), None)}

    @classmethod
    async def answer(cls, query):
        q, like, more, length, frames = (query.get(k, [""])[0] for k in ("q", "like", "more", "length", "frames"))
        q = q.strip()[:120]
        if VIDEO_ID.match(frames):
            ask = ("frames", frames)
        elif more and cls.TOKEN.match(more):
            ask = ("next" if like else "search", {"continuation": more})
        elif VIDEO_ID.match(like):
            ask = ("next", {"videoId": like})
        elif q:
            ask = ("search", {"query": q, "params": cls.FILTERS.get(length, cls.FILTERS[""])})
        else:
            return None
        key = json.dumps(ask)
        if key in cls.cache and time.time() - cls.cache[key][0] < 900:
            return cls.cache[key][1]
        # A public link must not turn this computer into a machine that floods YouTube.
        now = time.time()
        cls.budget, cls.budget_at = min(30.0, cls.budget + (now - cls.budget_at) * 2), now
        if cls.budget < 1:
            return None
        cls.budget -= 1
        try:
            async with LOOKUPS:
                found = await (asyncio.to_thread(cls.frames, frames) if ask[0] == "frames" else asyncio.to_thread(cls.call, *ask))
        except (OSError, ValueError, AttributeError, TypeError):
            return None
        if len(cls.cache) > 200:
            cls.cache.clear()
        cls.cache[key] = (time.time(), found)
        return found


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


pages = {}    # path -> (when it changed, its tag, as it is, squeezed)


def page(path):
    """A file of the site, squeezed for the trip and with a tag, so that a browser only fetches again what changed."""
    info = path.stat()
    stamp = (info.st_mtime_ns, info.st_size)
    if path not in pages or pages[path][0] != stamp:
        body = path.read_bytes()
        pages[path] = (stamp, f'"{hashlib.sha256(body).hexdigest()[:20]}"', body, gzip.compress(body, 6))
    return pages[path][1:]


def respond(writer, status, body, kind="text/plain; charset=utf-8", more=""):
    reason = {200: "OK", 304: "Not Modified", 400: "Bad Request", 403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 503: "Service Unavailable"}[status]
    writer.write((f"HTTP/1.1 {status} {reason}\r\nContent-Type: {kind}\r\nContent-Length: {len(body)}\r\n"
                  "Cache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\n" + more +
                  # YouTube refuses to play in pages that hide where they are.
                  "Referrer-Policy: strict-origin-when-cross-origin\r\nConnection: close\r\n\r\n").encode() + body)


async def receive_part(reader, writer, headers, path, query):
    """One piece of a shared film. The key is only known to whoever shares it."""
    film = files.get(path.rsplit("/", 1)[-1])
    if not film or isinstance(film, MagnetFilm) or not secrets.compare_digest(headers.get("x-key", ""), film.key):
        return respond(writer, 404, b"Not found")
    try:
        part, size = int(query.get("part", [""])[0]), int(headers.get("content-length", ""))
    except ValueError:
        return respond(writer, 400, b"Bad request")
    if not 0 <= part < film.count or size != film.length(part):
        return respond(writer, 400, b"Bad request")
    data = await asyncio.wait_for(reader.readexactly(size), 180)
    if film.gone:
        return respond(writer, 404, b"Not found")
    if part not in film.parts:
        film.add(part, data)
    # Tells the sender which parts somebody is waiting for right now.
    respond(writer, 200, json.dumps({"want": film.want()}).encode(), "application/json")


async def receive_subs(reader, writer, headers, path, query):
    """Subtitles for a shared film, from whoever shares it."""
    film = files.get(path.rsplit("/", 1)[-1])
    if not film or not secrets.compare_digest(headers.get("x-key", ""), film.key):
        return respond(writer, 404, b"Not found")
    try:
        size = int(headers.get("content-length", ""))
    except ValueError:
        size = 0
    if not 0 < size <= MAX_SUBS:
        return respond(writer, 400, b"Bad request")
    text = await asyncio.wait_for(reader.readexactly(size), 60)
    label = re.sub(r"[\x00-\x1f]", "", query.get("label", [""])[0]).strip()[:40] or "Subtitles"
    kept = [s for s in film.subs if s[0] != label]
    if len(kept) >= 8:
        return respond(writer, 400, b"Bad request")
    film.put_subs(label, text)
    film.online.discard(label)
    respond(writer, 200, b"{}", "application/json")
    for name, show in film.party.shows.items():
        if film.id in show.ids:
            film.party.send_show(name)


def send_subs(writer, path, query):
    film = files.get(path.rsplit("/", 1)[-1])
    text = next((t for label, t in film.subs if label == query.get("label", [""])[0]), None) if film else None
    respond(writer, 404 if text is None else 200, text or b"Not found")


async def send_film(reader, writer, headers, path):
    film = files.get(path.rsplit("/", 1)[-1])
    if not film:
        return respond(writer, 404, b"Not found")
    start, end, status = 0, film.size - 1, "200 OK"
    if m := re.match(r"^bytes=(\d*)-(\d*)$", headers.get("range", "")):
        if m[1]:
            start, end = int(m[1]), min(end, int(m[2] or end))
        elif m[2]:
            start = max(0, film.size - int(m[2]))
        if start > end:
            writer.write(f"HTTP/1.1 416 Range Not Satisfiable\r\nContent-Range: bytes */{film.size}\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".encode())
            return
        status = "206 Partial Content"
    writer.write((f"HTTP/1.1 {status}\r\nContent-Type: {film.kind}\r\nContent-Length: {end - start + 1}\r\nAccept-Ranges: bytes\r\n"
                  + (f"Content-Range: bytes {start}-{end}/{film.size}\r\n" if status[2] == "6" else "")
                  # Somebody else's file: never let it act as a page of this site.
                  + "Cache-Control: private, no-store\r\nX-Content-Type-Options: nosniff\r\nContent-Security-Policy: sandbox\r\n"
                  "Connection: close\r\n\r\n").encode())
    await writer.drain()
    async for data in film.read(start, end, lambda: not reader.at_eof() and not writer.is_closing()):
        writer.write(data)
        await writer.drain()


async def client(reader, writer):
    try:
        head = await asyncio.wait_for(reader.readuntil(b"\r\n\r\n"), 15)
        lines = head.decode("latin-1").split("\r\n")
        method, target, _ = lines[0].split(" ", 2)
        headers = {k.strip().lower(): v.strip() for k, _, v in (line.partition(":") for line in lines[1:]) if k}
        url = urllib.parse.urlsplit(target)
        if url.path == "/ws":
            await websocket(reader, writer, headers, urllib.parse.parse_qs(url.query))
        elif url.path == "/api/lobbies" and method == "GET":
            there = [{"code": c, "title": t, "people": len(parties[c].members) if c in parties else 0} for c, t in lobbies.OPEN.items()]
            respond(writer, 200, json.dumps({"open": there, "most": MAX_PER_PARTY}).encode(), "application/json")
        elif url.path == "/api/playlist" and method == "GET":
            ids = await playlist(urllib.parse.parse_qs(url.query))
            respond(writer, 200, json.dumps(ids).encode(), "application/json")
        elif url.path == "/api/youtube" and method == "GET":
            found = await YouTube.answer(urllib.parse.parse_qs(url.query))
            respond(writer, 200 if found else 503, json.dumps(found or {}).encode(), "application/json")
        elif url.path.startswith("/subs/") and method == "PUT":
            await receive_subs(reader, writer, headers, url.path, urllib.parse.parse_qs(url.query))
        elif url.path.startswith("/subs/") and method == "GET":
            send_subs(writer, url.path, urllib.parse.parse_qs(url.query))
        elif url.path.startswith("/media/") and method == "PUT":
            await receive_part(reader, writer, headers, url.path, urllib.parse.parse_qs(url.query))
        elif url.path.startswith("/media/") and method == "GET":
            await send_film(reader, writer, headers, url.path)
        elif url.path == "/api/library" and method == "GET":
            body = json.dumps({**Library.everything(), "edit": Library.local(headers), "chains": True}).encode()
            squeeze = "gzip" in headers.get("accept-encoding", "")
            respond(writer, 200, gzip.compress(body, 5) if squeeze else body, "application/json", "Content-Encoding: gzip\r\n" if squeeze else "")
        elif url.path.startswith("/api/library/") and method == "PUT":
            await Library.receive(reader, writer, headers, url.path)
        elif method != "GET":
            respond(writer, 405, b"Method not allowed")
        else:
            path = (PUBLIC / urllib.parse.unquote(url.path).lstrip("/")).resolve()
            if path == PUBLIC:
                path = PUBLIC / "index.html"
            if path.is_relative_to(PUBLIC) and path.is_file():
                kind = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
                tag, body, small = page(path)
                more = f"ETag: {tag}\r\nVary: Accept-Encoding\r\n"
                if path.suffix == ".svg":   # opened on its own, a drawing may not act as a page of this site
                    more += "Content-Security-Policy: sandbox; default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:\r\n"
                # Cloudflare marks a tag as weak when it squeezes a page itself.
                if tag in headers.get("if-none-match", ""):
                    respond(writer, 304, b"", kind, more)
                elif "gzip" in headers.get("accept-encoding", "") and len(small) < len(body):
                    respond(writer, 200, small, kind, more + "Content-Encoding: gzip\r\n")
                else:
                    respond(writer, 200, body, kind, more)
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
    global LAN_URL, ONLINE, MAGNETS
    ap = argparse.ArgumentParser(description="RowSix, a walk-in cinema for you and your friends")
    ap.add_argument("--port", type=int, default=6066)
    ap.add_argument("--lan", action="store_true", help="let people on your network join")
    ap.add_argument("--online", action="store_true", help="make a public link, so friends anywhere can join")
    ap.add_argument("--link", help="show this public link, from a tunnel that is already running")
    ap.add_argument("--no-magnets", action="store_true", help="nobody can add films from magnet links")
    ap.add_argument("--open", action="store_true", help="open the browser")
    ap.add_argument("--edit", action="store_true", help="open the browser in the level editor")
    args = ap.parse_args()
    ONLINE, MAGNETS = args.online or bool(args.link), not args.no_magnets
    if args.link:
        set_link(args.link.rstrip("/"))
    if args.lan and (ip := lan_address()):
        LAN_URL = f"http://{ip}:{args.port}"
    try:
        server = await asyncio.start_server(client, "0.0.0.0" if args.lan else "127.0.0.1", args.port)
    except OSError:
        print(f"Port {args.port} is in use, probably by a RowSix that is already open: http://localhost:{args.port}")
        print("Close that one first to switch between just you and friends, or pick another --port.")
        if args.open or args.edit:
            webbrowser.open(f"http://localhost:{args.port}{'/?edit' if args.edit else ''}")
        return
    Memory.load(Path(__file__).resolve().parent / f".queues-{args.port}.json")
    Reports.load(Path(__file__).resolve().parent / f".reports-{args.port}.json")
    # Whatever an earlier run left behind is of no use: its queues are gone.
    Film.folder = Path(tempfile.gettempdir()) / f"rowsix-films-{args.port}"
    shutil.rmtree(Film.folder, ignore_errors=True)
    Film.folder.mkdir(parents=True, exist_ok=True)
    print(f"RowSix is open:  http://localhost:{args.port}", flush=True)
    if LAN_URL:
        print(f"For friends on your network:  {LAN_URL}", flush=True)
    print("Close this window or press Ctrl+C to stop.", flush=True)
    if args.open or args.edit:
        webbrowser.open(f"http://localhost:{args.port}{'/?edit' if args.edit else ''}")
    mover, films = asyncio.create_task(broadcast_moves()), asyncio.create_task(projectionist())
    library = asyncio.create_task(Library.watch())
    reports = asyncio.create_task(Reports.run())
    link = asyncio.create_task(tunnel(args.port)) if args.online and not args.link else None
    async with server:
        try:
            await server.serve_forever()
        finally:
            Memory.save()
            if Library.late:
                Library.save()
            library.cancel()
            mover.cancel()
            films.cancel()
            reports.cancel()
            torrents.Engine.stop()
            shutil.rmtree(Film.folder, ignore_errors=True)
            if link:
                link.cancel()


if __name__ == "__main__":
    try:
        asyncio.run(main())
    except KeyboardInterrupt:
        pass
