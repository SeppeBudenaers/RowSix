// Lets your own Easter eggs happen (rulebook.js says how they read). Whoever sets one off tells the others, who then see the
// same; words in the chat and the clock reach everybody by themselves. Everything goes back by itself, so that somebody who
// comes in later sees the same room as the rest.
import * as THREE from 'three';
import { WHAT, read, said } from './rulebook.js';
import { luck } from './kit.js';

const V = (...p) => new THREE.Vector3(...p), ease = t => t * t * (3 - 2 * t), secs = () => performance.now() / 1000, hash = s => { let h = 7; for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 99991; return h; };
/** 0, up to 1, and back to 0 at the end. */
const hold = (t, long, up) => { const u = Math.min(up, long / 3); return ease(Math.min(1, t / u, Math.max(0, (long - t) / u))); };

/** `w`: level, me, sfx, note, now, near, toss, tell, go, walking, editing. */
export function rules(w) {
  const { level, me } = w, live = new Map(), rest = new Map(), inside = new Map(), boxes = new Map(), slots = new Map(), moved = new Set(), R = { dim: 1 }; let seat = null, last = secs(), drops = 0;
  const seen = id => { const t = level.things.get(id); return !!t?.group.visible; }, free = r => !r.off && !live.has(r.id) && (rest.get(r.id) || 0) <= secs();
  /** The box around a thing in the world: { at, half }. */
  function box(id) {
    const t = level.things.get(id); if (!t) return null; const g = t.group, key = [...g.position, ...g.quaternion, ...g.scale, t.key, g.children.length].join(), was = boxes.get(id); if (was?.key === key) return was;
    g.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(g), out = b.isEmpty() ? { key, at: g.getWorldPosition(V()), half: V(.1, .1, .1) } : { key, at: b.getCenter(V()), half: b.getSize(V()).multiplyScalar(.5) }; boxes.set(id, out); return out;
  }
  function begin(r, mine, chain = [], trial) { live.set(r.id, { r, mine, trial, from: secs(), done: new Set(), chain: [...chain, r.id] }); }
  /** Somebody here sets it off. */
  function fire(r) { if (!free(r)) return; begin(r, true); w.tell('rule:' + r.id); }
  /** Somebody else did. Their clock is never quite the same, so the last moment of the previous time does not count. */
  R.heard = id => { const r = level.rules.get(id), l = live.get(id); if (!r || r.off || l && l.from + r.long - secs() > 1.5) return; begin(r, false); };
  R.chat = (text, zone, id, mine) => { for (const r of level.rules.values()) if (r.when === 'say' && r.zone === zone && free(r) && said(r.word, text)) begin(r, mine); };
  /** For the editor: shows it once, only to you. */
  R.trial = id => { const r = level.rules.get(id); if (r) begin(r, true, [], true); };
  R.stop = id => { live.delete(id); };
  /** What F would set off, for the room you are in. */
  R.presses = () => { const out = []; if (level.rules.size) for (const r of level.rules.values()) if (r.when === 'press' && r.zone === me.zone && free(r) && seen(r.on)) { const b = box(r.on); if (b) out.push({ key: r, ...b, label: r.label, act: () => fire(r) }); } return out; };

  function triggers() {
    const s = me.seat?.id || null, sat = s && s !== seat ? s : null; seat = s;
    for (const r of level.rules.values()) {
      if (r.off) continue;
      if (r.when === 'time') { const T = w.now(), long = r.every * 60, n = Math.floor(T / long), t = T - n * long - luck(n, hash(r.id)) * long / 2, was = slots.get(r.id); if (t >= 0 && was !== n) { slots.set(r.id, n); if (t < 3 && free(r)) begin(r, false); } continue; }
      if (r.zone !== me.zone || !w.walking()) { inside.delete(r.id); continue; }
      if (r.when === 'near') { const b = seen(r.on) && box(r.on); if (!b) continue; const d = Math.hypot(Math.max(0, Math.abs(me.pos.x - b.at.x) - b.half.x), Math.max(0, Math.abs(me.pos.z - b.at.z) - b.half.z)), near = d < r.reach && Math.abs(me.pos.y + 1 - b.at.y) < b.half.y + 1.6, was = inside.get(r.id); if (near && !was) fire(r); inside.set(r.id, near || was && d < r.reach + .4); }
      if (r.when === 'sit' && sat) { const t = level.things.get(r.on); if (t && (t.fixed ? t.seats.some(k => k.id === sat) : new RegExp(`^${r.zone}:${r.on}-\\d+$`).test(sat))) fire(r); }
    }
  }
  /** One time only: the moment a step begins. */
  function once(l, s) {
    const here = l.r.zone === me.zone; if (s.what === 'go') { if (l.trial) w.note('This is where you would go to another room.'); else if (l.mine && here && s.pick !== me.zone) w.go(s.pick); return; } if (!here) return;
    if (s.what === 'say') w.note(s.text); if (s.what === 'sound') { const b = l.r.on && box(l.r.on); w.sfx.play(s.pick, b && !l.trial ? Math.max(.3, w.near(b.at)) : .9); }
  }
  R.update = () => {
    const now = secs(), dt = Math.min(.1, now - last), edit = w.editing(); last = now; R.dim = 1; if (!level.rules.size && !live.size && !moved.size && !level.veil.size) return; if (!edit) triggers();
    const poses = new Map(), hidden = new Set(), shown = new Set(), pose = id => { if (!poses.has(id)) poses.set(id, { d: [0, 0, 0], turn: 0, size: 1, far: [0, 0, 0], round: 0, large: 1 }); return poses.get(id); };
    for (const l of [...live.values()]) {
      const { r } = l, T = now - l.from; if (level.rules.get(r.id) !== r) { live.delete(r.id); continue; }
      for (const s of r.steps) if (T >= s.at) {
        if (!l.done.has(s)) { l.done.add(s); if (T - s.at < 4) once(l, s); } const t = T - s.at, [n, up, z, turn] = s.n || []; if (t >= s.long) continue;
        if (s.what === 'show') shown.add(s.thing); else if (s.what === 'hide') hidden.add(s.thing);
        else if (s.what === 'hop') { const hops = Math.max(1, Math.round(s.long / .55)); pose(s.thing).d[1] += n * 4 * (q => q * (1 - q))(t / s.long * hops % 1); }
        else if (s.what === 'spin') pose(s.thing).turn += 360 * n * ease(t / s.long);
        else if (s.what === 'shake') { const k = n / 100 * hold(t, s.long, .3), p = pose(s.thing); p.d[0] += Math.sin(t * 47) * k; p.d[2] += Math.sin(t * 39 + 1) * k; }
        else if (s.what === 'move') { const far = Math.hypot(n, up, z), k = hold(t, s.long, Math.max(.6, Math.min(3, far / 1.5))), p = pose(s.thing); [n, up, z].forEach((v, a) => { p.d[a] += v * k; if (k === 1) p.far[a] += v; }); p.turn += turn * k; if (k === 1) p.round += turn; }
        else if (s.what === 'size') { const k = hold(t, s.long, 1), by = 1 + (n - 1) * k; pose(s.thing).size *= by; if (k === 1) pose(s.thing).large *= n; }
        else if (s.what === 'dark' && r.zone === me.zone) R.dim *= 1 + (n / 100 - 1) * hold(t, s.long, .8);
        else if (s.what === 'corn' && r.zone === me.zone) for (drops = Math.min(6, drops + dt * 45); drops > 1; drops--) w.toss().bit('corn', V(me.pos.x + (Math.random() - .5) * 9, me.pos.y + 3 + Math.random() * .3, me.pos.z + (Math.random() - .5) * 9), V((Math.random() - .5) * .6, -.5, (Math.random() - .5) * .6));
      }
      if (T >= r.long) { live.delete(r.id); if (l.trial) continue; rest.set(r.id, now + r.rest); for (const q of level.rules.values()) if (q.when === 'after' && q.after === r.id && q.zone === r.zone && !l.chain.includes(q.id) && !live.has(q.id) && !q.off) begin(q, l.mine, l.chain); }
    }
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
