// Lets your own Easter eggs happen (rulebook.js says how they read). What you do goes to the server, which keeps count of the
// inputs (chains.py) and tells everybody when it is time; the clock reaches everybody by itself. Everything goes back by itself, so that somebody who
// comes in later sees the same room as the rest.
import * as THREE from 'three';
import { STAR, said } from './rulebook.js';
import { connect } from './dial.js';
import { luck } from './kit.js';

const V = (...p) => new THREE.Vector3(...p), ease = t => t * t * (3 - 2 * t), secs = () => performance.now() / 1000, hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
/** 0, up to 1, and back to 0 at the end. */
const hold = (t, long, up) => { const u = Math.min(up, long / 3); return ease(Math.min(1, t / u, Math.max(0, (long - t) / u))); };

/** `w`: level, me, sfx, note, now, near, toss, send, go, rooms, walking, present, editing. */
export function rules(w) {
  const { level, me } = w, live = new Map(), rest = new Map(), boxes = new Map(), slots = new Map(), moved = new Set(), R = { dim: 1 }; let sent = new Map(), flash = null, last = secs(), drops = 0, warned = false;
  const seen = id => { const t = level.things.get(id); return !!t?.group.visible; }, free = r => !r.off && !live.has(r.id) && (rest.get(r.id) || 0) <= secs();
  /** The box around a thing in the world: { at, half }. */
  function box(id) {
    const t = level.things.get(id); if (!t) return null; const g = t.group, key = [...g.position, ...g.quaternion, ...g.scale, t.key, g.children.length].join(), was = boxes.get(id); if (was?.key === key) return was;
    g.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(g), out = b.isEmpty() ? { key, at: g.getWorldPosition(V()), half: V(.1, .1, .1) } : { key, at: b.getCenter(V()), half: b.getSize(V()).multiplyScalar(.5) }; boxes.set(id, out); return out;
  }
  function begin(r, mine, chain = [], trial) { live.set(r.id, { r, mine, trial, from: secs(), done: new Set(), chain: [...chain, r.id] }); }
  /** You did something that belongs to an egg: `links` are the numbers of its inputs. */
  function tell(r, links, more = {}) {
    if (level.lib.chains) return w.send({ type: 'egg', egg: r.id, links, at: w.now(), ...more });
    // The server is older than this page: a single input still works.
    if (r.ins.length === 1 && r.ins[0].people === 1 && more.ok !== false && more.on !== false) { if (free(r)) { begin(r, true); w.send({ type: 'prop', name: 'rule:' + r.id }); } } else if (!warned) { warned = true; w.note('Restart RowSix once: Easter eggs with more inputs need the newest server.'); }
  }
  const all = (r, f) => r.ins.flatMap((k, n) => f(k) ? [n] : []), mine = () => [...level.rules.values()].filter(r => !r.off && r.zone === me.zone);
  /** The server, or an older one through another visitor: it happens now. */
  R.heard = id => { const r = level.rules.get(id), l = live.get(id); if (!r || r.off || l && l.from + r.long - secs() > 1.5) return; begin(r, false); };
  R.told = m => {
    const r = level.rules.get(m.id); if (!r) return; if (m.event === 'done') return begin(r, m.by === w.id()); if (r.zone !== me.zone) return; const a = m.event === 'good' ? r.good : r.wrong;
    if (a.sound) w.sfx.play(a.sound, .9); if (a.light) flash = { from: secs(), good: m.event === 'good' }; if (a.text) w.note(a.text);
  };
  /** After connecting again the server has forgotten what you were doing. */
  R.fresh = () => { sent = new Map(); };
  R.chat = (text, zone, mineToo) => { if (mineToo) for (const r of mine()) { const l = all(r, k => k.what === 'say' && said(k.word, text)); if (l.length) tell(r, l); } };
  /* Codes: right as soon as the numbers are, wrong when you typed as many as the longest one here. */
  const coded = id => mine().map(r => [r, all(r, k => k.what === 'code' && k.thing === id)]).filter(q => q[1].length);
  R.enter = (id, digits, sure) => { let ok = false; const list = coded(id); for (const [r, l] of list) { const hit = l.filter(n => r.ins[n].code === digits); if (hit.length) { ok = true; tell(r, hit); } } if (ok) return 'ok'; if (!list.length || !sure && digits.length < Math.max(...list.flatMap(([r, l]) => l.map(n => r.ins[n].code.length)))) return null; for (const [r, l] of list) tell(r, l, { ok: false }); return 'no'; };
  connect({ codes: id => coded(id).length > 0, enter: R.enter, sound: (n, k) => w.sfx.play(n, .7, k) });
  /** Once the rooms are there: the star phone knows your codes as well. */
  R.star = () => { w.rooms.starship.enter = (digits, byMe) => { const known = coded(STAR).some(([r, l]) => l.some(n => r.ins[n].code === digits)); if (byMe && (known || digits !== w.rooms.starship.code)) R.enter(STAR, digits, true); return known; }; };
  /* Keys: one after the other, or held down together ("g+h"). */
  const down = new Set(), typed = []; const nameOf = e => e.key === ' ' ? 'space' : e.key.toLowerCase();
  const fits = keys => { const want = keys.trim().split(/ +/); let n = typed.length; for (const k of want.reverse()) { const parts = k.split('+'), got = typed.slice(Math.max(0, n - parts.length), n).map(q => q.k); if (got.length < parts.length || !parts.every(q => got.includes(q)) || parts.length > 1 && typed[n - 1].held < parts.length) return false; n -= parts.length; } return true; };
  addEventListener('keydown', e => {
    if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !w.walking() || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || !level.rules.size) return; const now = secs(), k = nameOf(e); if (typed.length && now - typed.at(-1).t > 3) typed.length = 0; down.add(k); typed.push({ k, t: now, held: down.size }); if (typed.length > 40) typed.shift();
    for (const r of mine()) { const l = all(r, q => q.what === 'keys' && q.keys && (q.keys.includes('+') || q.keys.split(' ').at(-1) === k) && fits(q.keys) && (!q.thing || close(q.thing, 3))); if (l.length) { typed.length = 0; tell(r, l); } }
  });
  addEventListener('keyup', e => down.delete(nameOf(e))); addEventListener('blur', () => down.clear());
  /** For the editor: shows it once, only to you. */
  R.trial = id => { const r = level.rules.get(id); if (r) begin(r, true, [], true); };
  R.stop = id => { live.delete(id); };
  /** What F would do, for the room you are in. One press counts for every egg that waits for this thing. */
  R.presses = () => {
    const things = new Map(); if (level.rules.size) for (const r of mine()) if (free(r)) for (const [n, k] of r.ins.entries()) if (k.what === 'press' && seen(k.thing)) { if (!things.has(k.thing)) things.set(k.thing, { label: k.label, eggs: new Map() }); const e = things.get(k.thing).eggs; e.set(r, [...e.get(r) || [], n]); }
    return [...things].map(([id, { label, eggs }]) => ({ key: level.things.get(id), ...box(id), label, act: () => { if ([...eggs.keys()].some(r => r.ins.length > 1)) w.sfx.play('pop', .6); for (const [r, l] of eggs) tell(r, l); } }));
  };
  function close(id, reach) { const b = seen(id) && box(id); return !!b && Math.hypot(Math.max(0, Math.abs(me.pos.x - b.at.x) - b.half.x), Math.max(0, Math.abs(me.pos.z - b.at.z) - b.half.z)) < reach && Math.abs(me.pos.y + 1 - b.at.y) < b.half.y + 1.6; }
  const sits = (r, id) => { const s = me.seat?.id, t = s && level.things.get(id); return !!t && (t.fixed ? t.seats.some(k => k.id === s) : new RegExp(`^${r.zone}:${id}-\\d+$`).test(s)); };

  function triggers() {
    for (const r of level.rules.values()) {
      if (r.off) continue; const first = r.ins[0];
      if (first.what === 'time') { const T = w.now(), long = first.every * 60, n = Math.floor(T / long), t = T - n * long - luck(n, hash(r.id)) * long / 2, was = slots.get(r.id); if (t >= 0 && was !== n) { slots.set(r.id, n); if (t < 3 && free(r)) begin(r, false); } continue; }
    }
    // What lasts for a while: the server hears when it begins and when it is over.
    const still = new Map(); if (w.present()) for (const r of mine()) r.ins.forEach((k, n) => { const id = r.id + ' ' + n, was = sent.get(id)?.r === r; if (k.what === 'sit' ? sits(r, k.thing) : k.what === 'hold' ? me.held === k.pick : k.what === 'near' && close(k.thing, k.reach + (was ? .4 : 0))) still.set(id, { r, n }); });
    for (const [id, q] of sent) if (still.get(id)?.r !== q.r) { sent.delete(id); if (level.lib.chains) tell(q.r, [q.n], { on: false }); } for (const [id, q] of still) if (!sent.has(id)) { sent.set(id, q); tell(q.r, [q.n], { on: true }); }
  }
  /** One time only: the moment a step begins. */
  function once(l, s) {
    const here = l.r.zone === me.zone; if (s.what === 'go') { if (l.trial) w.note('This is where you would go to another room.'); else if (l.mine && here && s.pick !== me.zone) w.go(s.pick); return; }
    // The ship flies for everybody, wherever they are; each of us tells the server where it went, for whoever comes in later.
    if (s.what === 'fly') { const S = w.rooms.starship; if (l.trial) return w.note(`This is where the ship would fly to ${S.called(/^\d$/.test(s.dest) ? +s.dest : s.dest)}.`); if (S.bound() === s.dest) return; w.ship(s.dest); return; } if (!here) return;
    if (s.what === 'say') w.note(s.text); if (s.what === 'sound') { const b = l.r.on && box(l.r.on); w.sfx.play(s.pick, b && !l.trial ? Math.max(.3, w.near(b.at)) : .9); }
  }
  R.update = () => {
    const now = secs(), dt = Math.min(.1, now - last), edit = w.editing(); last = now; R.dim = 1; if (!level.rules.size && !live.size && !moved.size && !level.veil.size && !sent.size && !flash) return; triggers();
    const poses = new Map(), hidden = new Set(), shown = new Set(), pose = id => { if (!poses.has(id)) poses.set(id, { d: [0, 0, 0], turn: 0, size: 1, far: [0, 0, 0], round: 0, large: 1 }); return poses.get(id); };
    for (const l of [...live.values()]) {
      const { r } = l, T = now - l.from; if (level.rules.get(r.id) !== r) { live.delete(r.id); continue; }
      for (const s of r.steps) if (T >= s.at) {
        if (!l.done.has(s)) { l.done.add(s); if (T - s.at < 4 || s.what === 'fly') once(l, s); } const t = T - s.at, [n, up, z, turn] = s.n || []; if (t >= s.long) continue;
        if (s.what === 'show') shown.add(s.thing); else if (s.what === 'hide') hidden.add(s.thing);
        else if (s.what === 'hop') { const hops = Math.max(1, Math.round(s.long / .55)); pose(s.thing).d[1] += n * 4 * (q => q * (1 - q))(t / s.long * hops % 1); }
        else if (s.what === 'spin') pose(s.thing).turn += 360 * n * ease(t / s.long);
        else if (s.what === 'shake') { const k = n / 100 * hold(t, s.long, .3), p = pose(s.thing); p.d[0] += Math.sin(t * 47) * k; p.d[2] += Math.sin(t * 39 + 1) * k; }
        else if (s.what === 'move') { const far = Math.hypot(n, up, z), k = hold(t, s.long, Math.max(.6, Math.min(3, far / 1.5))), p = pose(s.thing); [n, up, z].forEach((v, a) => { p.d[a] += v * k; if (k === 1) p.far[a] += v; }); p.turn += turn * k; if (k === 1) p.round += turn; }
        else if (s.what === 'size') { const k = hold(t, s.long, 1), by = 1 + (n - 1) * k; pose(s.thing).size *= by; if (k === 1) pose(s.thing).large *= n; }
        else if (s.what === 'dark' && r.zone === me.zone) R.dim *= 1 + (n / 100 - 1) * hold(t, s.long, .8);
        else if (s.what === 'corn' && r.zone === me.zone) for (drops = Math.min(6, drops + dt * 45); drops > 1; drops--) w.toss().bit('corn', V(me.pos.x + (Math.random() - .5) * 9, me.pos.y + 3 + Math.random() * .3, me.pos.z + (Math.random() - .5) * 9), V((Math.random() - .5) * .6, -.5, (Math.random() - .5) * .6));
      }
      if (T >= r.long) { live.delete(r.id); if (l.trial) continue; rest.set(r.id, now + r.rest); for (const q of level.rules.values()) if (q.ins[0].what === 'after' && q.ins[0].after === r.id && q.zone === r.zone && !l.chain.includes(q.id) && !live.has(q.id) && !q.off) begin(q, l.mine, l.chain); }
    }
    if (flash) { const t = now - flash.from; if (t > .7) flash = null; else R.dim *= 1 + (flash.good ? .5 : -.6) * Math.sin(t / .7 * Math.PI); }
    // What an egg brings out stays away until then. Whoever edits always sees it, except while trying that egg.
    for (const r of level.rules.values()) if (!r.off && (!edit || live.has(r.id))) for (const s of r.steps) if (s.what === 'show' && !shown.has(s.thing)) hidden.add(s.thing);
    const again = new Set(); for (const id of new Set([...hidden, ...level.veil])) { const on = !hidden.has(id); if (on) level.veil.delete(id); else level.veil.add(id); const t = level.things.get(id); if (!t) continue; const v = level.visible(id); if (t.group.visible !== v) { t.group.visible = v; again.add(t.zone); } }
    for (const id of new Set([...poses.keys(), ...moved])) {
      const t = level.things.get(id), p = poses.get(id), i = t && level.place(id); if (!p || !i) { moved.delete(id); if (i) level.move(t, i); if (level.shifts.delete(id) && t) again.add(t.zone); continue; }
      const like = (d, turn, size) => ({ ...i, at: i.at.map((v, a) => v + d[a]), turn: [i.turn[0], i.turn[1] + turn, i.turn[2]], size: (i.size || [1, 1, 1]).map(v => v * size) }); moved.add(id); level.move(t, like(p.d, p.turn, p.size));
      // Seats, lamps and what you bump into come along once it has arrived, and go back as soon as it leaves.
      const key = [...p.far, p.round, p.large].join(), old = level.shifts.get(id); if (key === '0,0,0,0,1') { if (level.shifts.delete(id)) again.add(t.zone); } else if (old?.key !== key) { level.shifts.set(id, { key, item: like(p.far, p.round, p.large) }); again.add(t.zone); }
    }
    for (const z of again) level.settle(z);
  };
  return R;
}
