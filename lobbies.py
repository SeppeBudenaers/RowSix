"""Who gets in where, and who decides: lobby codes, the open lobbies, votes and the word filter."""
import math
import re
import secrets
import time
import unicodedata
from pathlib import Path

# Anyone can walk into these. They start afresh when the last person leaves.
OPEN = {"matinee": "Matinee", "lateshow": "Late Show"}
LETTERS = "BCDFGHJKMNPQRSTVWXYZ23456789"    # nothing that looks alike, and no vowels, so no words by accident
CODE = re.compile(f"^[{LETTERS}]{{6}}$")
RULES = ("all", "vote", "host")
TOKEN = re.compile(r"^[A-Za-z0-9-]{16,64}$")

VOTE = 20           # seconds to answer
AGAIN = 45          # after a vote that failed, before the same person can start another
WAITING = 3         # films that one person can have waiting in a room of an open lobby
BANNED = 15 * 60    # how long somebody stays out of an open lobby
FREE = {"loaded", "ended", "subfind", "subget", "subsync"}  # nobody has to agree with these


def new_code():
    return "".join(secrets.choice(LETTERS) for _ in range(6))


def clean_code(text):
    """A code however somebody typed it, or the name of an open lobby; None when it cannot be either."""
    text = re.sub(r"[\s-]", "", str(text))[:24]
    return text.lower() if text.lower() in OPEN else text.upper() if CODE.match(text.upper()) else None


class Vote:
    """One question to the people in a room, or to the whole lobby about one person."""

    def __init__(self, member, ask, act, voters, still=lambda: True):
        self.by, self.ask, self.act, self.voters, self.still = member, ask, act, voters, still
        self.yes, self.no, self.until = {member.token}, set(), time.time() + VOTE
        self.least = 2 if ask["op"] == "kick" else 1

    def count(self):
        there = {m.token for m in self.voters()}
        return len(self.yes & there), len(self.no & there), len(there)

    def answer(self, member, yes):
        (self.yes if yes else self.no).add(member.token)
        (self.no if yes else self.yes).discard(member.token)

    def verdict(self):
        """True or False once it is decided, None while it is open. Whoever stays silent does not stop the others."""
        yes, no, all_ = self.count()
        if yes * 2 > all_ and yes >= self.least:
            return True
        if no * 2 >= all_:
            return False
        if time.time() >= self.until:
            return yes > no and yes >= max(2, math.ceil(all_ / 3))
        return None

    def state(self, key):
        yes, no, all_ = self.count()
        return {"type": "vote", "key": key, "by": self.by.name, "ask": self.ask, "yes": yes, "no": no, "all": all_, "until": self.until}


class Words:
    """The words in blocked-words.txt become stars in open lobbies. The file is read again when it changes."""
    path, stamp, words = Path(__file__).resolve().parent / "blocked-words.txt", None, set()
    SWAP = str.maketrans("013457@$!", "oieastasi")

    @classmethod
    def plain(cls, word):
        word = unicodedata.normalize("NFKD", word.lower().strip(".,;:!?\"'()"))
        word = "".join(c for c in word if not unicodedata.combining(c)).translate(cls.SWAP)
        return re.sub(r"[^a-z]", "", word)

    @classmethod
    def load(cls):
        try:
            stamp = cls.path.stat().st_mtime_ns
            if stamp != cls.stamp:
                lines = cls.path.read_text("utf-8-sig").splitlines()
                cls.words = {w for line in lines if not line.startswith("#") and (w := cls.plain(line))}
                cls.stamp = stamp
        except (OSError, ValueError):
            pass    # without the file nothing is blocked

    @classmethod
    def bad(cls, word):
        w = cls.plain(word)
        # A letter held down counts once or twice.
        forms = {re.sub(r"(.)\1{2,}", r"\1" * n, w) for n in (1, 2)}
        return any(f in cls.words or f.endswith("s") and f[:-1] in cls.words or f.endswith("en") and f[:-2] in cls.words for f in forms)

    @classmethod
    def clean(cls, text):
        cls.load()
        text = re.sub(r"(?i)\b(?:https?://|www\.)\S+", "[link]", text)
        return re.sub(r"\S+", lambda m: "*" * len(m[0]) if cls.bad(m[0]) else m[0], text)
