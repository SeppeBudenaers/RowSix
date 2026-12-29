"""Films from a magnet link, for the RowSix server.

Needs libtorrent, in tools/torrent next to this file ("Add magnet links.bat" puts it there).
It fetches only the video file, first the parts that somebody is about to watch. It uses the trackers
of the link itself and the public peer network, opens no ports in the router, sends little back, and
never contacts addresses on the home network, whatever a link says.
"""
import asyncio
import collections
import re
import sys
import urllib.parse
from pathlib import Path

HOME = Path(__file__).resolve().parent / "tools" / "torrent"
KINDS = {"mp4": "video/mp4", "m4v": "video/mp4", "mov": "video/mp4", "webm": "video/webm",
         "mkv": "video/x-matroska", "ogv": "video/ogg"}
UPLOAD = 60_000                 # bytes a second to strangers, for all films together
CACHE = 48 * 1024 * 1024        # finished pieces kept in memory, for all viewers of a film


# This computer, the home network and other addresses that are not on the internet.
INSIDE = [("0.0.0.0", "0.255.255.255"), ("10.0.0.0", "10.255.255.255"), ("100.64.0.0", "100.127.255.255"), ("127.0.0.0", "127.255.255.255"),
          ("169.254.0.0", "169.254.255.255"), ("172.16.0.0", "172.31.255.255"), ("192.0.0.0", "192.0.0.255"), ("192.168.0.0", "192.168.255.255"),
          ("198.18.0.0", "198.19.255.255"), ("224.0.0.0", "255.255.255.255"), ("::", "::ffff:ffff:ffff"), ("64:ff9b::", "64:ff9b:1:ffff:ffff:ffff:ffff:ffff"),
          ("fc00::", "fdff:ffff:ffff:ffff:ffff:ffff:ffff:ffff"), ("fe80::", "ffff:ffff:ffff:ffff:ffff:ffff:ffff:ffff")]


class Trouble(Exception):
    """Something to tell the person who pasted the link."""


def clean(link):
    """The magnet link with only what we use: which torrent, its name and its own trackers."""
    if not isinstance(link, str) or len(link) > 20_000 or not link.strip().lower().startswith("magnet:?"):
        return None
    asked = urllib.parse.parse_qs(link.strip()[8:])
    topics = [t for t in asked.get("xt", []) if re.fullmatch(r"urn:btih:([0-9a-fA-F]{40}|[A-Za-z2-7]{32})|urn:btmh:1220[0-9a-fA-F]{64}", t)]
    if not topics:
        return None
    trackers = [t for t in asked.get("tr", []) if re.match(r"(udp|https?)://[^/\s]", t)][:30]
    return "magnet:?" + "&".join([f"xt={t}" for t in topics[:2]] + [f"dn={urllib.parse.quote(n[:200])}" for n in asked.get("dn", [])[:1]]
                                 + [f"tr={urllib.parse.quote(t, safe='')}" for t in trackers])


def choose(entries):
    """The film among (index, path, size): the biggest file that browsers may play."""
    films = [(size, i, path) for i, path, size in entries if path.rsplit(".", 1)[-1].lower() in KINDS]
    if films:
        size, i, path = max(films)
        return i, path, size
    kinds = sorted({path.rsplit(".", 1)[-1].lower()[:8] for _, path, _ in entries if "." in path})[:4]
    raise Trouble("There is no film in it that browsers can play" + (f", only {', '.join('.' + k for k in kinds)}." if kinds else "."))


def pieces_of(part, part_size, size, offset, piece_size):
    """The torrent's pieces that cover one part of the film."""
    first = offset + part * part_size
    last = offset + min(size, (part + 1) * part_size) - 1
    return range(first // piece_size, last // piece_size + 1)


class Engine:
    """The one libtorrent session, with a task that hears what happened."""
    lt = session = task = None
    downloads = {}              # info hash: Download

    @classmethod
    def ready(cls):
        """Whether libtorrent is there. Looked up again each time, so installing it needs no restart."""
        if cls.lt is None and HOME.is_dir():
            if str(HOME) not in sys.path:
                sys.path.append(str(HOME))
            try:
                import libtorrent
                cls.lt = libtorrent
            except ImportError:
                pass
        return cls.lt is not None

    @classmethod
    def start(cls):
        if cls.session:
            return
        lt = cls.lt
        cls.session = lt.session({
            "listen_interfaces": "0.0.0.0:0,[::]:0", "enable_upnp": False, "enable_natpmp": False, "enable_lsd": False, "enable_dht": True,
            "apply_ip_filter_to_trackers": True, "ssrf_mitigation": True, "allow_idna": False,
            "upload_rate_limit": UPLOAD, "connections_limit": 120, "alert_queue_size": 20000,
            "alert_mask": lt.alert.category_t.status_notification | lt.alert.category_t.error_notification
            | lt.alert.category_t.storage_notification | lt.alert.category_t.piece_progress_notification})
        # Holds for people as well as for trackers.
        walls = lt.ip_filter()
        for first, last in INSIDE:
            walls.add_rule(first, last, 1)
        cls.session.set_ip_filter(walls)
        cls.task = asyncio.create_task(cls.listen())

    @classmethod
    def busy(cls):
        return sum(not d.done for d in cls.downloads.values())

    @classmethod
    async def listen(cls):
        while True:
            await asyncio.sleep(.1)
            try:
                for a in cls.session.pop_alerts():
                    handle = getattr(a, "handle", None)
                    d = cls.downloads.get(str(handle.info_hash())) if handle is not None and handle.is_valid() else None
                    if d:
                        d.hear(type(a).__name__, a)
            except Exception as e:      # one odd message must not stop all films
                print("Torrent:", e, flush=True)

    @classmethod
    def stop(cls):
        for d in list(cls.downloads.values()):
            d.remove()
        if cls.task:
            cls.task.cancel()
        cls.session = cls.task = None


class Download:
    """One torrent. `begin` finds out what is in it, `take` starts fetching the film."""

    def __init__(self, link, folder):
        self.link, self.folder = link, folder
        self.known, self.error = asyncio.Event(), None
        self.have, self.cache, self.reading = set(), collections.OrderedDict(), {}
        self.arrived = lambda: None
        self.asked, self.gone, self.done, self.handle = [], False, False, None

    def begin(self):
        lt = Engine.lt
        Engine.start()
        p = lt.parse_magnet_uri(self.link)
        p.save_path = str(self.folder)
        # Nothing but the list of files comes in until we have looked at it.
        p.flags = (p.flags | lt.torrent_flags.default_dont_download | lt.torrent_flags.sequential_download) & ~(lt.torrent_flags.auto_managed | lt.torrent_flags.paused)
        self.hash = str(p.info_hashes.get_best())
        if self.hash in Engine.downloads:
            raise Trouble("That film is already in RowSix.")
        self.handle = Engine.session.add_torrent(p)
        self.hash = str(self.handle.info_hash())
        Engine.downloads[self.hash] = self

    async def contents(self, tell, seconds=120):
        """Waits for the list of files, and gives (index, path, size) of the film."""
        for _ in range(seconds):
            if self.error:
                raise Trouble(self.error)
            if self.known.is_set() and self.handle.torrent_file():
                info = self.handle.torrent_file()
                f = info.files()
                self.index, self.path, self.size = choose([(i, f.file_path(i), f.file_size(i)) for i in range(f.num_files())])
                self.offset, self.piece = f.file_offset(self.index), info.piece_length()
                return self.index, self.path, self.size
            tell(self.handle.status().num_peers)
            await asyncio.sleep(1)
        raise Trouble("Nobody who has this film answered for two minutes. Try again later, or another link.")

    def take(self):
        files = self.handle.torrent_file().num_files()
        self.handle.prioritize_files([4 if i == self.index else 0 for i in range(files)])

    def hear(self, kind, a):
        if kind == "metadata_received_alert":
            self.known.set()
        elif kind == "piece_finished_alert":
            self.have.add(a.piece_index)
            self.arrived()
        elif kind == "read_piece_alert":
            data = None if a.error.value() else bytes(a.buffer)
            wait = self.reading.pop(a.piece, None)
            if data:
                self.cache[a.piece] = data
                while len(self.cache) > 1 and sum(map(len, self.cache.values())) > CACHE:
                    self.cache.popitem(last=False)
            if wait and not wait.done():
                wait.set_result(data)
        elif kind in ("torrent_error_alert", "file_error_alert", "metadata_failed_alert"):
            self.error = f"The download stopped: {a.message()[:160]}"

    def pieces(self, part, part_size):
        return pieces_of(part, part_size, self.size, self.offset, self.piece)

    def hurry(self, parts, part_size):
        """Asks for these parts first, in this order."""
        pieces = list(dict.fromkeys(p for part in parts for p in self.pieces(part, part_size) if p not in self.have))[:64]
        if pieces == self.asked:
            return
        self.asked = pieces
        self.handle.clear_piece_deadlines()
        for k, p in enumerate(pieces):
            self.handle.set_piece_deadline(p, 200 + k * 250)

    async def read(self, start, length):
        """Bytes of the film, out of pieces that are all in."""
        out, at, end = [], self.offset + start, self.offset + start + length
        while at < end:
            p = at // self.piece
            data = self.cache.get(p)
            if data:
                self.cache.move_to_end(p)
            else:
                if p not in self.reading:
                    self.reading[p] = asyncio.get_running_loop().create_future()
                    self.handle.read_piece(p)
                data = await asyncio.wait_for(asyncio.shield(self.reading[p]), 30)
                if not data:
                    raise OSError("piece")
            chunk = data[at - p * self.piece:end - p * self.piece]
            out.append(chunk)
            at += len(chunk)
        return b"".join(out)

    def came(self):
        """Bytes of film received so far, finished pieces or not."""
        return self.handle.status().total_payload_download

    def rest(self):
        """The film is in: nothing goes to strangers from here on."""
        self.done = True
        self.handle.set_upload_mode(True) if hasattr(self.handle, "set_upload_mode") else None
        self.handle.set_max_uploads(0)
        self.handle.pause()

    def remove(self):
        if self.gone:
            return
        self.gone = True
        for wait in self.reading.values():
            if not wait.done():
                wait.set_result(None)
        if self.handle is not None:
            Engine.downloads.pop(self.hash, None)
            if Engine.session:
                Engine.session.remove_torrent(self.handle, Engine.lt.session.delete_files)
