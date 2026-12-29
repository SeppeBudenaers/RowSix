"""Bugs and ideas from the tablet, which become issues on GitHub. Whoever sends one needs no account there."""
import asyncio
import json
import re
import textwrap
import time
import urllib.error
import urllib.request
from pathlib import Path

import lobbies

KINDS = {"bug": "bug", "idea": "enhancement"}       # and the label each gets on GitHub
MINE, MINE_IN = 3, 10 * 60      # reports from one person, in this many seconds
ALL, ALL_IN = 40, 24 * 3600     # and from everybody together: the link is public
REST = 5 * 60                   # after GitHub refused or did not answer


def tidy(text, most):
    """What somebody typed, without control characters, bad words and links: anybody can read it on GitHub."""
    text = re.sub(r"[^\S\n]+", " ", re.sub(r"[\x00-\x08\x0b-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]", "", str(text)))
    return lobbies.Words.clean(re.sub(r"\n{3,}", "\n\n", text)[:most].strip())[:most]


def block(text):
    """As plain text, so that nobody can call people with @name, show pictures or point at other projects."""
    text = "\n".join(textwrap.fill(line, 100) for line in text.split("\n"))
    fence = "`" * max(3, 1 + max(map(len, re.findall(r"`+", text)), default=0))
    return f"{fence}text\n{text}\n{fence}"


class Reports:
    URL = "https://api.github.com/repos/SeppeBudenaers/RowSix/issues"
    KEY = Path(__file__).resolve().parent / "github-key.txt"    # read on every use, so no restart is needed
    path, waiting, tasks = None, [], set()      # waiting: what GitHub does not have yet, also kept on disk
    sent, rest, tried = [], 0.0, None           # sent: when, and by whom
    lock = asyncio.Lock()

    @classmethod
    def key(cls):
        try:
            return re.sub(r"[^\x21-\x7e]", "", cls.KEY.read_text("utf-8-sig"))
        except (OSError, ValueError):
            return ""

    @classmethod
    def load(cls, path):
        cls.path = path
        try:
            old = json.loads(path.read_text("utf-8"))
            cls.waiting = [r for r in old if isinstance(r, dict) and isinstance(r.get("title"), str) and isinstance(r.get("body"), str)]
        except (OSError, ValueError, TypeError):
            pass

    @classmethod
    def save(cls):
        try:
            fresh = cls.path.with_suffix(".new")
            fresh.write_text(json.dumps(cls.waiting), "utf-8")
            fresh.replace(cls.path)
            return True
        except OSError as e:
            print("Reports could not be kept:", e, flush=True)
            return False

    @classmethod
    def refuse(cls, who):
        """Why somebody cannot send another one now, if so. `who` is their browser and their address."""
        now = time.time()
        cls.sent = [s for s in cls.sent if s[0] > now - ALL_IN]
        if sum(at > now - MINE_IN and bool(who & by) for at, by in cls.sent) >= MINE:
            return "That is a lot of reports. Wait ten minutes."
        if len(cls.sent) >= ALL or len(cls.waiting) >= 100:
            return "There are too many reports today. Try again tomorrow."
        cls.sent.append((now, who))

    @classmethod
    def take(cls, member, msg, browser=""):
        """A report from the tablet. It is safe on disk before the answer goes out."""
        ref, kind = msg.get("ref"), msg.get("kind")
        title, text = tidy(msg.get("title", ""), 100).replace("\n", " "), tidy(msg.get("text", ""), 3000)
        if not isinstance(ref, int) or not isinstance(kind, str) or kind not in KINDS or not title:
            return
        if why := cls.refuse({member.token, member.address} - {None}):
            return member.send({"type": "report", "ref": ref, "error": why})
        about = [f"From: {tidy(member.known, 20)}"] if msg.get("named") is True else []
        if kind == "bug":
            about += [f"Room: {member.zone}", f"Browser: {tidy(browser, 200)}", f"Graphics: {tidy(msg.get('card', ''), 80)}{', lighter' if msg.get('low') is True else ''}"]
        body = "\n\n".join([block(text)] * bool(text) + [block("\n".join(about))] * bool(about) + ["Sent from the tablet in RowSix."])
        report = {"title": title, "body": body, "labels": [KINDS[kind]]}
        cls.waiting.append(report)
        if not cls.save():
            cls.waiting.remove(report)
            return member.send({"type": "report", "ref": ref, "error": "RowSix could not keep your report. Try again later."})
        member.send({"type": "report", "ref": ref, "kept": True})
        task = asyncio.create_task(cls.deliver(report, lambda n: member.send({"type": "report", "ref": ref, "number": n})))
        cls.tasks.add(task)
        task.add_done_callback(cls.tasks.discard)

    @classmethod
    def post(cls, key, report):
        request = urllib.request.Request(cls.URL, json.dumps(report).encode(), {
            "Authorization": f"Bearer {key}", "Accept": "application/vnd.github+json", "Content-Type": "application/json",
            "User-Agent": "RowSix", "X-GitHub-Api-Version": "2026-03-10"})
        with urllib.request.urlopen(request, timeout=15) as reply:
            return int(json.loads(reply.read(2_000_000))["number"])

    @classmethod
    async def deliver(cls, mine=None, tell=None):
        """Brings everything that waits to GitHub, oldest first."""
        async with cls.lock:
            while cls.waiting and (key := cls.key()) and (time.time() > cls.rest or key != cls.tried):
                report, cls.tried = cls.waiting[0], key
                try:
                    number = await asyncio.to_thread(cls.post, key, report)
                except urllib.error.HTTPError as e:
                    if e.code != 422:
                        cls.rest = time.time() + REST
                        print(f"GitHub did not take a report ({e.code})." + (" Run “Add GitHub key.bat” again." if e.code in (401, 403, 404) else ""), "It is kept and tried again.", flush=True)
                        return
                    print("GitHub will never take this report:", report["title"], flush=True)
                    number = None
                except (OSError, ValueError, KeyError, TypeError) as e:
                    cls.rest = time.time() + REST
                    print("GitHub did not answer, the report is kept:", type(e).__name__, flush=True)
                    return
                cls.waiting.pop(0)
                cls.save()
                if number and report is mine:
                    tell(number)
                await asyncio.sleep(1)      # GitHub wants a second between two

    @classmethod
    async def run(cls):
        """For what came in without a key, or while GitHub was away."""
        while True:
            await cls.deliver()
            await asyncio.sleep(30)
