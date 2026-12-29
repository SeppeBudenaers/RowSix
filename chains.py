"""Easter eggs with more than one input: a code on the telephone, and then two people who press a button together.

The server keeps count, so that everybody is at the same step and a slow connection does not spoil it. How an egg reads is in
public/library/README.md and public/js/rulebook.js; here only the links between the inputs matter."""
import math
import time

ONCE = ("press", "code", "keys", "say")     # over at once; sitting, being close and holding something last until they stop
SLOW = 1.0      # seconds a message may have been on its way


def number(value, default, low, high):
    try:
        v = float(value)
    except (TypeError, ValueError):
        return default
    return min(high, max(low, v)) if math.isfinite(v) else default


class Link:
    """kind:how it joins the one before:seconds since the last step:people:leeway:the rest"""
    def __init__(self, text):
        p = (str(text).split(":") + [""] * 5)[:5]
        self.kind, self.join = p[0], p[1] if p[1] in ("with", "also") else "then"
        self.limit, self.people, self.leeway = number(p[2], 0, 0, 86400), int(number(p[3], 1, 1, 20)), number(p[4], 1.5, .1, 60)


class Run:
    """How far a chain is, for everybody or for one person."""
    def __init__(self):
        self.done, self.hits, self.timer = set(), {}, None


class Egg:
    def __init__(self, given):
        self.given = given
        keys = sorted((k for k in given if k[:2] == "in" and k[2:].isdigit()), key=lambda k: int(k[2:]))
        self.links = [Link(given[k]) for k in keys] or [Link(given.get("when", "press"))]    # one `when` is from before there were chains
        self.groups = []
        for n, link in enumerate(self.links):
            if n and link.join != "then":
                self.groups[-1].append(n)
            else:
                self.groups.append([n])
        order, who, miss = (str(given.get("chain", "")).split(":") + [""] * 3)[:3]
        self.any, self.one, self.stay = order == "any", who == "one", miss == "stay"
        long = .1
        for k, v in given.items():
            if k[:2] == "do" and k[2:].isdigit():
                p = str(v).split(":") + ["", ""]
                long = max(long, number(p[1], 0, 0, 600) + number(p[2], 15, 0, 600))
        self.rest = long + number(given.get("rest"), 5, 0, 86400)
        self.busy, self.runs, self.held = 0.0, {}, set()

    def stop(self):
        for run in self.runs.values():
            if run.timer:
                run.timer.cancel()
        self.runs = {}

    def ahead(self, run):
        left = [g for g in range(len(self.groups)) if g not in run.done]
        return left if self.any else left[:1]

    def complete(self, run, group, who):
        """Whether enough people did every part of a step close enough together. What goes `with` another needs somebody else."""
        links, leeway = self.groups[group], self.links[self.groups[group][0]].leeway
        times = [t for (n, _), t in run.hits.items() if n in links]
        since = max(times) - leeway if times else 0
        did = {n: {m for (k, m), t in run.hits.items() if k == n and t >= since} | {m for k, m in self.held if k == n and who in (0, m)} for n in links}
        slots = [n for n in links if self.links[n].join != "also" for _ in range(self.links[n].people)]
        if any(len(did[n]) < self.links[n].people for n in links):
            return False
        taken = {}

        def seat(slot, seen):
            for m in did[slots[slot]] - seen:
                seen.add(m)
                if m not in taken or seat(taken[m], seen):
                    taken[m] = slot
                    return True
            return False
        return all(seat(s, set()) for s in range(len(slots)))


class Chains:
    """`items()` gives the things in the level, `send(message, to)` tells everybody or one person, `later(seconds, f)` waits."""
    def __init__(self, items, send, later):
        self.items, self.send, self.later, self.eggs = items, send, later, {}

    def egg(self, name):
        item, old = self.items().get(name), self.eggs.get(name)
        given = (item.get("set") or {}) if item and item.get("model") == "rule" else {}
        if old and old.given != given:
            old.stop()
            del self.eggs[name]
            old = None
        if not given or given.get("off") is True:
            return None
        if not old:
            old = self.eggs[name] = Egg(given)
        return old

    def feed(self, who, msg):
        """Somebody did something that belongs to an egg."""
        name, links, now = msg.get("egg"), msg.get("links"), time.time()
        egg = self.egg(name) if isinstance(name, str) else None
        if not egg or not isinstance(links, list):
            return
        links = [n for n in links[:20] if type(n) is int and 0 <= n < len(egg.links)]
        lasting = [n for n in links if egg.links[n].kind not in ONCE]
        links = [n for n in links if n not in lasting]
        new = False
        for n in lasting:
            if msg.get("on") is False:
                egg.held.discard((n, who))
            elif (n, who) not in egg.held:
                egg.held.add((n, who))
                new = True
        if not links and not new or now < egg.busy:
            return
        key = who if egg.one else 0
        run = egg.runs.setdefault(key, Run())
        ahead = [n for g in egg.ahead(run) for n in egg.groups[g]]
        if links and msg.get("ok") is False:
            if any(n in ahead for n in links):
                self.wrong(name, egg, key, who)
            return
        if links and not any(n in ahead for n in links):
            # Too early: a button or a code of a later step. Doing an old step again does not matter.
            if egg.links[links[0]].kind in ("press", "code") and any(n in egg.groups[g] for n in links for g in range(len(egg.groups)) if g not in run.done):
                self.wrong(name, egg, key, who)
            return
        at = number(msg.get("at"), now, now - SLOW, now)
        for n in links:
            if n in ahead:
                run.hits[(n, who)] = at
        self.advance(name, egg, key, who)

    def advance(self, name, egg, key, who):
        run, before = egg.runs[key], len(egg.runs[key].done)
        while (g := next((g for g in egg.ahead(run) if egg.complete(run, g, key)), None)) is not None:
            run.done.add(g)
            run.hits = {}
        if len(run.done) == before:
            return
        if run.timer:
            run.timer.cancel()
            run.timer = None
        if len(run.done) == len(egg.groups):
            egg.stop()
            egg.busy = time.time() + egg.rest
            return self.send({"type": "egg", "id": name, "event": "done", "by": who}, None)
        self.send({"type": "egg", "id": name, "event": "good", "by": who, "step": len(run.done), "of": len(egg.groups)}, who if egg.one else None)
        if limit := max(egg.links[egg.groups[g][0]].limit for g in egg.ahead(run)):
            run.timer = self.later(limit, lambda: self.late(name, egg, key, run))

    def late(self, name, egg, key, run):
        if self.eggs.get(name) is egg and egg.runs.get(key) is run:
            del egg.runs[key]
            self.send({"type": "egg", "id": name, "event": "late"}, key or None)

    def wrong(self, name, egg, key, who):
        run = egg.runs[key]
        back = bool(run.done) and not egg.stay
        if back:
            if run.timer:
                run.timer.cancel()
            del egg.runs[key]
        self.send({"type": "egg", "id": name, "event": "wrong", "by": who, "back": back}, who if egg.one else None)

    def gone(self, who):
        """Somebody left the lobby."""
        for egg in self.eggs.values():
            egg.held = {(n, m) for n, m in egg.held if m != who}
            run = egg.runs.pop(who, None)
            if run and run.timer:
                run.timer.cancel()
