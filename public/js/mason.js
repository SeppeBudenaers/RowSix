// Building in the level editor: drawing walls, rooms, floors and stairs, putting doors and windows in walls, pulling walls
// to another place and painting rooms. The sums are in plan.js; editor.js has the rest of the editor.
import * as THREE from 'three';
import { WALL, PLATE, STAIRS, KINDS, SLAB, holes, spell, fitting, line, between, corners, top, plate, flight, onto, touching, rooms, widen, within, area, setOf } from './plan.js';

const V = (...p) => new THREE.Vector3(...p), RAD = Math.PI / 180, neat = (v, k = 1000) => Math.round(v * k) / k + 0, copy = v => JSON.parse(JSON.stringify(v)), STEP = .25;
export const BUILD = [['room', 'Room', 'Drag from corner to corner'], ['wall', 'Wall', 'Drag from one end to the other. Walls that close become a room'], ['level', 'Extra floor', 'Drag a floor above this one'], ['stairs', 'Stairs', 'Press where they start, drag to where they go'], ['door', 'Door', 'Click on a wall you drew'], ['window', 'Window', 'Click on a wall you drew'], ['opening', 'Opening', 'Click on a wall you drew']];
const NAMES = { room: 'Drew a room', wall: 'Drew a wall', level: 'Added a floor', stairs: 'Added stairs', door: 'Added a door', window: 'Added a window', opening: 'Added an opening' };
const DRAWN = new Set([WALL, PLATE]);

export class Mason {
  constructor(editor) { this.e = editor; this.kind = null; this.h = 3; this.d = .16; this.look = { stuff: 'plaster', color: 'd8d2c6', floor: 'wood', plank: 'a8794d' }; this.roofs = true; this.w = 1.2; this.ghosts = 0; this.post = editor.frame(0x59ffb0, .95); }
  get level() { return this.e.level; }
  drawn(id) { return DRAWN.has(this.level.items.get(id)?.model); }
  lines(but) { return [...this.level.items.values()].filter(i => i.model === WALL && i.zone === this.e.zone && !i.gone && !i.id.startsWith('ghost-') && !but?.has(i.id)).map(line); }
  plates(but) { return [...this.level.items.values()].filter(i => i.model === PLATE && i.zone === this.e.zone && !i.gone && !i.id.startsWith('ghost-') && !but?.has(i.id)); }

  /* ------------------------------------------------------------ The tool in your hand */
  take(kind) { const e = this.e; this.drop(); e.cancel(); e.pick([]); this.kind = this.kind === kind ? null : kind; e.view.style.cursor = this.kind ? 'crosshair' : ''; e.mark(); e.moved = true; e.hint(); e.shelf(); }
  /** Puts away what is half drawn. */
  drop() { this.from = null; this.show([]); this.post.visible = false; this.hole = null; this.e.guides(); }
  stop() { this.drop(); if (!this.kind) return; this.kind = null; this.e.view.style.cursor = ''; this.e.mark(); this.e.hint(); this.e.shelf(); }
  hint() { return `${BUILD.find(b => b[0] === this.kind)[2]}. Hold Ctrl to leave the grid of 25 cm. Esc stops.`; }
  show(items) { items.forEach((i, n) => this.level.put({ ...copy(i), id: 'ghost-' + n }, true)); for (let n = items.length; n < this.ghosts; n++) this.level.remove('ghost-' + n, true); this.ghosts = items.length; }

  /* ------------------------------------------------------------ Where the pointer is */
  /** The floor under the pointer: { p: [x, z], y } in the room, on the grid or on what you drew before. */
  spot() {
    const e = this.e, g = e.room.group;
    if (this.from) { const p = V(); if (!e.aim(e.x, e.y).ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -g.localToWorld(V(0, this.from.y, 0)).y), p)) return null; g.worldToLocal(p); if (Math.hypot(p.x - this.from.p[0], p.z - this.from.p[1]) > 60) return null; return { p: this.neatly([p.x, p.z], this.from.y, this.from.p), y: this.from.y }; }
    const hit = e.touch(e.x, e.y); if (!hit) return null; const p = g.worldToLocal(hit.p.clone()); let y = p.y;
    // On a wall you drew, you mean its foot: the corner you point at, or else the one behind it that you would see through it.
    const l = this.lines().find(m => onto([p.x, p.z], m).far < m.d / 2 + .02 && p.y > m.y + .1 && p.y < m.y + m.h + .02); if (l) { const q = V(), free = e.aim(e.x, e.y).ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -g.localToWorld(V(0, l.y, 0)).y), q) && g.worldToLocal(q), corner = c => this.lines().some(m => Math.abs(m.y - l.y) < .1 && [m.a, m.b].some(k => Math.hypot(k[0] - c.x, k[1] - c.z) < .3)), c = free && !corner(p) && corner(q) ? q : p; return { p: this.neatly([c.x, c.z], l.y), y: l.y }; }
    if (hit.n.y < .6) { const n = hit.n.clone().applyQuaternion(g.quaternion.clone().invert()); p.addScaledVector(n, .1); y = this.level.floor(e.room, p.x, p.z, e.room.floor(p.x, p.z), p.y - .3); }
    // A floor of two centimetres on top of the building's own does not lift what you build on it.
    for (const i of this.plates()) if (setOf(i, 'h', SLAB) < .05 && Math.abs(top(i) - y) < .03) y = i.at[1]; y = neat(y, 100); return { p: this.neatly([p.x, p.z], y), y };
  }
  neatly(p, y, from, but) {
    const e = this.e; if (e.free) return p.map(v => neat(v)); const lines = this.lines(but).filter(l => Math.abs(l.y - y) < .1 || Math.abs(l.y + l.h + SLAB - y) < .1), ends = lines.flatMap(l => [l.a, l.b]);
    const near = ends.map(q => [Math.hypot(q[0] - p[0], q[1] - p[1]), q]).sort((a, b) => a[0] - b[0])[0]; if (near?.[0] < .3) return [...near[1]];
    // Straight, square or at 45 degrees, unless it clearly goes another way. The end lines up with corners elsewhere.
    let q = p.map(v => Math.round(v / STEP) * STEP);
    if (from && this.kind === 'wall') { const dx = p[0] - from[0], dz = p[1] - from[1], a = Math.atan2(dz, dx) / RAD, s = Math.round(a / 45) * 45; if (Math.abs(a - s) < 9) { const u = [Math.cos(s * RAD), Math.sin(s * RAD)], long = dx * u[0] + dz * u[1], l = s % 90 ? Math.round(long / STEP) * STEP : null; if (l !== null) q = [from[0] + u[0] * l, from[1] + u[1] * l]; else { const k = s % 180 ? 1 : 0; q = [...from]; q[k] = Math.round(p[k] / STEP) * STEP; } } }
    for (const k of [0, 1]) { const same = ends.filter(c => Math.abs(c[k] - p[k]) < .14).sort((a, b) => Math.abs(a[k] - p[k]) - Math.abs(b[k] - p[k]))[0]; if (same && !(from && this.kind === 'wall' && Math.abs(q[k] - from[k]) < 1e-6) && (!from || this.kind !== 'wall' || Math.abs(q[1 - k] - from[1 - k]) < 1e-6)) q[k] = same[k]; }
    for (const l of lines) if (onto(q, l).far < .16 || !from && onto(p, l).far < .3) { q = onto(q, l).p; break; } return q.map(v => neat(v));
  }
  /** The drawn wall under the pointer, and how far along it. */
  wall() { const e = this.e, hit = e.touch(e.x, e.y); if (!hit) return null; const p = e.room.group.worldToLocal(hit.p.clone()); for (const l of this.lines()) { const o = onto([p.x, p.z], l); if (o.far < l.d / 2 + .08 && p.y > l.y - .05 && p.y < l.y + l.h + .02) return { l, x: o.t * l.l }; } return null; }

  /* ------------------------------------------------------------ Press, drag, let go */
  press() {
    if (KINDS[this.kind]) return this.pierce(); const s = this.spot(); if (!s) return; this.from = s; this.move();
  }
  move() {
    const e = this.e; if (KINDS[this.kind]) return this.aim(); const s = this.spot(); if (!s) { if (!this.from) this.post.visible = false; return; }
    this.post.visible = !this.from; if (!this.from) { const m = new THREE.Matrix4().makeTranslation(s.p[0], s.y + .5, s.p[1]).scale(V(.12, 1, .12)); this.post.matrix.multiplyMatrices(e.room.group.matrixWorld, m); this.post.matrixWorldNeedsUpdate = true; return; }
    const list = this.plan(this.from.p, s.p, this.from.y), key = JSON.stringify(list); if (key !== this.last) { this.last = key; this.show(list); }
    const say = Math.hypot(s.p[0] - this.from.p[0], s.p[1] - this.from.p[1]); e.state.textContent = this.kind === 'wall' ? `${say.toFixed(2)} m` : this.kind === 'stairs' ? '' : `${Math.abs(s.p[0] - this.from.p[0]).toFixed(2)} by ${Math.abs(s.p[1] - this.from.p[1]).toFixed(2)} m`;
  }
  let() {
    if (!this.from || KINDS[this.kind]) return; const e = this.e, s = this.spot(), from = this.from; this.last = null; this.show([]); this.from = null; e.state.textContent = ''; if (!s) return;
    const fresh = this.plan(from.p, s.p, from.y).map(i => ({ ...i, id: e.newId() })); if (!fresh.length) return this.kind === 'room' || this.kind === 'level' ? e.note('Hold the mouse button and drag to the other corner.') : this.kind === 'wall' ? e.note('Hold the mouse button and drag to the other end.') : 0;
    if (this.kind === 'room' || this.kind === 'wall') fresh.push(...this.close(fresh)); const name = fresh.some(i => i.model === PLATE) && this.kind === 'wall' ? 'Closed a room' : NAMES[this.kind];
    // Looking in from above, you keep looking in: the new ceiling is there, but not in the way.
    if (e.upto !== null) { const roof = fresh.find(i => i.model === PLATE && setOf(i, 'h', SLAB) >= .1); if (roof) e.upto = this.kind === 'level' ? 99 : roof.at[1]; }
    e.commit(fresh.map(after => ({ before: null, after })), null, false, name); if (this.kind === 'stairs' && !fresh[0].set.guard) e.note('There is no floor above these stairs yet. Draw one with Extra floor, or move the stairs under one.');
  }
  item(model, set, y) { return { id: 'ghost', model, zone: this.e.zone, at: [0, neat(y), 0], turn: [0, 0, 0], set }; }
  /** What you would get when you let go here. */
  plan(a, b, y) {
    const { stuff, color, floor, plank } = this.look, coat = { h: this.h, d: this.d, stuff, color, stuff2: stuff, color2: color }, wide = Math.abs(a[0] - b[0]), deep = Math.abs(a[1] - b[1]);
    if (this.kind === 'stairs') return [this.stairs(a, b, y)];
    if (this.kind === 'wall') return Math.hypot(wide, deep) < .2 ? [] : this.bare(a, b, y).map(([p, q]) => between(this.item(WALL, { ...coat }, y), p, q));
    if (wide < .5 || deep < .5) return []; const [x0, x1] = [a[0], b[0]].sort((p, q) => p - q), [z0, z1] = [a[1], b[1]].sort((p, q) => p - q), c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    if (this.kind === 'level') return [plate(this.item(PLATE, { h: SLAB, stuff: floor, color: plank }, y + this.h), c)];
    return c.flatMap((p, i) => this.bare(p, c[(i + 1) % 4], y)).map(([p, q]) => between(this.item(WALL, { ...coat }, y), p, q));
  }
  /** The stretches from a to b where no wall stands yet. */
  bare(a, b, y) {
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long], me = { a, b }; let open = [[0, long]];
    for (const l of this.lines()) { if (Math.abs(l.y - y) > .1) continue; const s = [l.a, l.b].map(p => (p[0] - a[0]) * u[0] + (p[1] - a[1]) * u[1]), off = [l.a, l.b].map(p => Math.abs((p[0] - a[0]) * u[1] - (p[1] - a[1]) * u[0])); if (Math.max(...off) > .05) continue; const lo = Math.min(...s), hi = Math.max(...s); open = open.flatMap(([p, q]) => [[p, Math.min(q, lo)], [Math.max(p, hi), q]]).filter(([p, q]) => q - p > .1); }
    return open.map(o => o.map(t => [a[0] + u[0] * t, a[1] + u[1] * t]));
  }
  /** Floors and ceilings for the rooms that new walls close. */
  close(fresh) {
    const lines = [...this.lines(), ...fresh.map(line)], ids = fresh.map(i => i.id), y = fresh[0].at[1], out = [], floors = this.plates(), has = (p, at) => { const c = middle(p); return [...floors, ...out].some(i => Math.abs(i.at[1] - at) < .1 && within(corners(i), ...c)); }, { floor, plank } = this.look;
    for (const p of rooms(lines.filter(l => Math.abs(l.y - y) < .1), ids)) {
      const add = (at, set, q) => { const i = { ...plate(this.item(PLATE, set, at), q), id: this.e.newId() }; if ((i.set.shape || '').length > 195) return this.e.note('This room has too many corners for one floor. Divide it with a wall.'); out.push(i); };
      if (!has(p, y)) add(y, { h: .02, stuff: floor, color: plank }, p);
      const up = neat(y + this.h); if (this.roofs && !has(p, up)) { const d = this.d / 2, others = [...floors, ...out].filter(i => Math.abs(i.at[1] - up) < .1).map(corners), over = (x, z) => others.some(o => within(o, x, z)); add(up, { h: SLAB, stuff: floor, color: plank }, widen(p, (a, b, n) => { const m = [0, 1].map(k => (a[k] + b[k]) / 2), at = k => over(m[0] + n[0] * k, m[1] + n[1] * k); return at(-d / 2) ? -d : at(d / 2) ? 0 : d; })); }
    }
    return out;
  }
  stairs(a, b, y) {
    const e = this.e, dx = b[0] - a[0], dz = b[1] - a[1], pulled = Math.hypot(dx, dz) > .3, want = (pulled ? Math.atan2(-dx, -dz) : e.yaw - e.room.group.rotation.y) / RAD, by = e.free ? 5 : pulled ? 45 : 90, turn = neat(Math.round(want / by) * by), go = [-Math.sin(turn * RAD), -Math.cos(turn * RAD)];
    const up = this.plates().filter(i => setOf(i, 'h', SLAB) >= .1 && top(i) > y + 1).sort((p, q) => top(p) - top(q)).find(i => { const f = flight({ h: top(i) - y }), c = corners(i); return [f.long + .3, f.long - .1].some(k => within(c, a[0] + go[0] * k, a[1] + go[1] * k)); });
    return { ...this.item(STAIRS, { h: neat(up ? top(up) - y : this.h + SLAB, 100), w: this.w, guard: !!up }, y), at: [a[0], y, a[1]], turn: [0, turn, 0] };
  }

  /* ------------------------------------------------------------ Doors, windows and openings */
  aim() {
    const w = this.wall(), box = this.post, k = KINDS[this.kind]; this.hole = null; box.visible = !!w; if (!w) return; const { l } = w, was = holes(setOf(l.item, 'holes', '')), h = Math.min(k.h, neat(l.h - k.y - .1)); let x = this.e.free ? w.x : Math.round(w.x / .05) * .05; if (!this.e.free && Math.abs(x - l.l / 2) < .15) x = l.l / 2;
    const o = { kind: this.kind, ...k, h, x: neat(Math.min(l.l - k.w / 2 - .1, Math.max(k.w / 2 + .1, x)), 100) }, ok = fitting([...was, o], l.l, l.h).length === was.length + 1 && spell([...was, o]).length < 200; box.material.color.setHex(ok ? 0x59ffb0 : 0xff5a4a).multiplyScalar(1.6); if (ok) this.hole = { i: l.item, o, was };
    const m = new THREE.Matrix4().makeRotationY(l.item.turn[1] * RAD).setPosition(...l.item.at).multiply(new THREE.Matrix4().makeTranslation(o.x - l.l / 2, o.y + h / 2, 0)).scale(V(o.w, h, l.d + .06)); box.matrix.multiplyMatrices(this.e.room.group.matrixWorld, m); box.matrixWorldNeedsUpdate = true;
  }
  pierce() { this.aim(); const c = this.hole; if (!c) return this.e.note(this.post.visible ? 'There is no room for it here.' : 'Doors and windows go in walls you drew yourself.'); const before = copy(c.i), after = copy(before); after.set = { ...after.set, holes: spell([...c.was, c.o]) }; this.e.commit([{ before, after }], null, false, NAMES[this.kind]); this.e.moved = true; }

  /* ------------------------------------------------------------ Pulling a wall or a corner */
  /** Everything that is attached comes along: walls that end there, floors, ceilings and what hangs on it. */
  pull(id, x, y) {
    const e = this.e, hit = e.touch(x, y), g = e.room.group; if (!hit) return false; const p = g.worldToLocal(hit.p.clone()), l = line(e.item(id)), o = onto([p.x, p.z], l), at = o.t * l.l, end = l.l > 1 && at < .35 ? 'a' : l.l > 1 && at > l.l - .35 ? 'b' : null, moved = end ? [l[end]] : [l.a, l.b], same = q => moved.some(m => Math.hypot(m[0] - q[0], m[1] - q[1]) < .06), slides = q => same(q) || !end && onto(q, l).far < .06;
    const walls = this.lines().filter(m => Math.abs(m.y - l.y) < .1).map(m => ({ m, a: m.id === id ? !end || end === 'a' : slides(m.a), b: m.id === id ? !end || end === 'b' : slides(m.b) })).filter(w => w.a || w.b);
    const floors = this.plates().filter(i => i.at[1] > l.y - .1 && i.at[1] < l.y + l.h + .1).map(i => ({ i, c: corners(i) })).map(f => ({ ...f, go: f.c.map(q => moved.some(m => Math.hypot(m[0] - q[0], m[1] - q[1]) < l.d + .06) || !end && onto(q, l).far < l.d / 2 + .06) })).filter(f => f.go.some(Boolean));
    const hung = end ? [] : [...this.level.items.values()].filter(i => i.zone === e.zone && !this.drawn(i.id) && e.way(i.id, i.model).on === 'wall' && i.at[1] > l.y - .5 && i.at[1] < l.y + l.h && onto([i.at[0], i.at[2]], l).far < l.d / 2 + .1);
    this.tow = { l, end, walls, floors, hung, start: [p.x, p.z], plane: new THREE.Plane(V(0, 1, 0), -hit.p.y), n: [-(l.b[1] - l.a[1]) / l.l, (l.b[0] - l.a[0]) / l.l], but: new Set(walls.map(w => w.m.id)) }; e.before = new Map([...walls.map(w => w.m.item), ...floors.map(f => f.i), ...hung].map(i => [i.id, copy(i)])); e.now = new Map(e.before); return true;
  }
  tug() {
    const e = this.e, t = this.tow, q = V(); if (!e.aim(e.x, e.y).ray.intersectPlane(t.plane, q)) return; e.room.group.worldToLocal(q); const raw = [q.x - t.start[0], q.z - t.start[1]]; let by;
    if (t.end) { const c = t.l[t.end], to = this.neatly([c[0] + raw[0], c[1] + raw[1]], t.l.y, null, t.but); by = [to[0] - c[0], to[1] - c[1]]; }
    else { const k = raw[0] * t.n[0] + raw[1] * t.n[1], was = t.l.a[0] * t.n[0] + t.l.a[1] * t.n[1]; let to = was + k; if (!e.free) { const others = this.lines(t.but).filter(l => Math.abs(l.y - t.l.y) < .1).flatMap(l => [l.a, l.b]).map(p => p[0] * t.n[0] + p[1] * t.n[1]), near = others.filter(v => Math.abs(v - to) < .14).sort((a, b) => Math.abs(a - to) - Math.abs(b - to))[0]; to = near ?? Math.round(to / STEP) * STEP; } by = t.n.map(v => v * (to - was)); }
    if (Math.hypot(...by) > 60) return; const go = p => [p[0] + by[0], p[1] + by[1]], next = [];
    for (const w of t.walls) { const a = w.a ? go(w.m.a) : w.m.a, b = w.b ? go(w.m.b) : w.m.b; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .2) return; next.push(between(e.before.get(w.m.id), a, b, w.a && !w.b ? 'b' : 'a')); }
    for (const f of t.floors) { const c = f.c.map((p, i) => f.go[i] ? go(p) : p); if (Math.abs(area(c)) < .2) return; next.push(plate(e.before.get(f.i.id), c)); }
    for (const i of t.hung) { const o = copy(e.before.get(i.id)); o.at = [neat(o.at[0] + by[0]), o.at[1], neat(o.at[2] + by[1])]; next.push(o); }
    const key = JSON.stringify(by); if (key === t.key) return; t.key = key; for (const i of next) { e.now.set(i.id, i); this.level.put(copy(i), true); } for (const l of [...e.boxes, e.hover]) l.box = null; const one = line(e.now.get(t.l.id)); e.state.textContent = `${one.l.toFixed(2)} m`;
  }

  /* ------------------------------------------------------------ Whole rooms */
  /** Everything you drew that hangs together with this wall or floor. */
  house(id) {
    const lines = this.lines(), floors = this.plates().map(i => ({ i, c: corners(i) })), joins = (l, f) => f.i.at[1] > l.y - .1 && f.i.at[1] < l.y + l.h + .1 && f.c.some(q => onto(q, l).far < .3), got = new Set([id]), todo = [id];
    while (todo.length) { const k = todo.pop(), l = lines.find(m => m.id === k), f = floors.find(m => m.i.id === k), more = [...(l ? lines.filter(m => touching(l, m)) : f ? lines.filter(m => joins(m, f)) : []).map(m => m.id), ...(l ? floors.filter(m => joins(l, m)) : []).map(m => m.i.id)]; for (const m of more) if (!got.has(m)) { got.add(m); todo.push(m); } } return [...got];
  }
  /** Paints one side of the walls you picked, or their floors. */
  paint(where, change) {
    const e = this.e, items = e.picked.map(id => e.item(id)), floors = items.filter(i => i.model === PLATE).map(corners), inside = (l, s) => { const d = l.l || 1, n = [-(l.b[1] - l.a[1]) / d, (l.b[0] - l.a[0]) / d], m = [(l.a[0] + l.b[0]) / 2 + n[0] * .3 * s, (l.a[1] + l.b[1]) / 2 + n[1] * .3 * s]; return floors.some(c => within(c, ...m)); };
    const list = []; for (const before of items) { const after = copy(before), put = (k, v) => { after.set = { ...after.set, [k]: v }; }; if (before.model === WALL && where !== 'floor') { const l = line(before); for (const [s, tail] of [[1, ''], [-1, '2']]) if (!floors.length || inside(l, s) === (where === 'inside')) for (const [k, v] of Object.entries(change)) put(k + tail, v); } else if (before.model === PLATE && where === 'floor' && setOf(before, 'h', SLAB) < .1) for (const [k, v] of Object.entries(change)) put(k, v); if (JSON.stringify(after) !== JSON.stringify(before)) list.push({ before: copy(before), after }); }
    if (list.length) e.commit(list, null, false, where === 'floor' ? 'Changed the floor' : 'Painted walls');
  }

  /* ------------------------------------------------------------ Panels */
  materials(label, model, key, now, done) { const o = this.level.lib.models[model].options[key], s = this.e.make('select', { onchange: () => done({ stuff: s.value }) }, ...o.pick.map((v, n) => this.e.make('option', { value: v, textContent: o.names[n], selected: v === now.stuff }))), c = this.e.make('input', { type: 'color', value: '#' + now.color, onchange: () => done({ color: c.value.slice(1) }) }); s.ariaLabel = label + ': material'; c.ariaLabel = label + ': colour'; return this.e.make('div', { className: 'opt two' }, this.e.make('span', { textContent: label }), s, c); }
  /** The Build tab on the left. */
  shelf() {
    const { make } = this.e, k = this.look, num = (label, key, min, max, step) => this.e.option(label, this[key], { is: this[key], min, max, step }, v => { this[key] = v; }), roofs = make('input', { type: 'checkbox', checked: this.roofs, onchange: () => { this.roofs = roofs.checked; } });
    return [make('div', { className: 'tools' }, ...BUILD.map(([id, name, title]) => { const b = make('button', { type: 'button', title, onclick: () => { this.take(id); b.blur(); } }, make('b', { textContent: name }), make('small', { textContent: title })); b.setAttribute('aria-pressed', this.kind === id); return b; })),
      make('h3', { textContent: 'What you draw next' }), num('Wall height (m)', 'h', 2.2, 6, .1), num('Thickness (m)', 'd', .1, .5, .02), this.materials('Walls', WALL, 'stuff', k, v => { if (v.stuff) k.stuff = v.stuff; if (v.color) k.color = v.color; }), this.materials('Floor', PLATE, 'stuff', { stuff: k.floor, color: k.plank }, v => { if (v.stuff) k.floor = v.stuff; if (v.color) k.plank = v.color; }), num('Stairs width (m)', 'w', .8, 4, .1), make('label', { className: 'tick' }, roofs, 'Rooms get a ceiling, which is the floor of the next level'),
      make('p', { className: 'quiet', textContent: 'Pick a wall and drag it to make a room larger; drag it near its end to move that corner. Double-click picks everything that hangs together.' })];
  }
  /** On the right, when walls or floors are picked. */
  panel(P) {
    const e = this.e, { make } = e, items = e.picked.map(id => e.item(id)), walls = items.filter(i => i.model === WALL), floors = items.filter(i => i.model === PLATE), one = items.length === 1 && walls[0]; if (!walls.length && !floors.length) return;
    if (items.length > 1) {
      if (walls.length) { const s = walls[0].set || {}, now = { stuff: s.stuff || 'plaster', color: s.color || 'd8d2c6' }; for (const [w, label] of floors.length ? [['inside', 'Inside walls'], ['outside', 'Outside walls']] : [['inside', 'Walls']]) P.append(this.materials(label, WALL, 'stuff', now, v => this.paint(w, v))); }
      const low = floors.find(i => setOf(i, 'h', SLAB) < .1); if (low) P.append(this.materials('Floor', PLATE, 'stuff', { stuff: setOf(low, 'stuff', 'wood'), color: setOf(low, 'color', 'a8794d') }, v => this.paint('floor', v)));
    }
    if (!one) { if (items.length === 1) P.append(make('button', { type: 'button', textContent: 'Pick the whole room', onclick: () => e.pick(this.house(items[0].id)) })); return; }
    const l = line(one), list = holes(setOf(one, 'holes', '')), keep = (next, name) => { if (fitting(next, l.l, l.h).length < next.length || spell(next).length > 199) { e.note('That does not fit in this wall.'); return e.inspect(); } const after = copy(one); after.set = { ...after.set, holes: spell(next) }; if (!next.length) delete after.set.holes; e.commit([{ before: copy(one), after }], null, false, name); };
    P.append(make('div', { className: 'row' }, make('button', { type: 'button', textContent: 'Pick the whole room', onclick: () => e.pick(this.house(one.id)) }), ...['door', 'window', 'opening'].map(k => make('button', { type: 'button', textContent: `Add ${k === 'opening' ? 'an' : 'a'} ${k}`, onclick: () => this.take(k) }))));
    list.forEach((o, n) => { const f = [['x', 'From the end'], ['w', 'Width'], ['h', 'Height'], ['y', 'Above the floor']].map(([k, t]) => { const i = make('input', { type: 'number', step: .05, value: o[k], title: `${t} (m)`, onchange: () => { const v = parseFloat(i.value); if (!Number.isFinite(v)) return e.inspect(); keep(list.map((q, m) => m === n ? { ...q, [k]: v } : q), `Changed the ${o.kind}`); } }); i.ariaLabel = `${o.kind} ${n + 1}: ${t}`; return make('label', {}, make('small', { textContent: t }), i); }); P.append(make('div', { className: 'hole' }, make('b', { textContent: o.kind[0].toUpperCase() + o.kind.slice(1) }), make('button', { type: 'button', textContent: 'Remove', onclick: () => keep(list.filter((_, m) => m !== n), `Removed the ${o.kind}`) }), ...f)); });
  }
}
/** A point that is surely inside an outline. */
function middle(p) { const c = [0, 1].map(k => p.reduce((s, q) => s + q[k], 0) / p.length); if (within(p, ...c)) return c; for (let i = 0; i < p.length; i++) for (let j = i + 2; j < p.length; j++) { const m = [0, 1].map(k => (p[i][k] + p[j][k]) / 2 + .001); if (within(p, ...m)) return m; } return c; }
