// The sums behind building: walls, floors and stairs you draw in the level editor, all in metres of the room and without
// three.js. How they are written in level.json: public/library/README.md. The tools themselves are in mason.js.
export const WALL = 'drawn-wall', PLATE = 'drawn-floor', STAIRS = 'stairs';
const RAD = Math.PI / 180, tidy = (v, k = 1000) => Math.round(v * k) / k + 0, dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const KINDS = { door: { w: .95, h: 2.1, y: 0 }, opening: { w: 1.4, h: 2.3, y: 0 }, window: { w: 1.4, h: 1.2, y: .9 } };

/* ------------------------------------------------------------ Openings in a wall: "door:1.5:.95:2.1 window:4:1.4:1.2:.9" */
export function holes(text) {
  return String(text || '').split(/\s+/).filter(Boolean).map(s => { const [kind, ...n] = s.split(':'), [x, w = KINDS[kind]?.w, h = KINDS[kind]?.h, y = KINDS[kind]?.y] = n.map(Number); if (!KINDS[kind] || ![x, w, h, y].every(Number.isFinite)) throw new Error(`"${s}" should be door, opening or window with numbers, like door:1.5:.95:2.1`); return { kind, x, w, h, y }; });
}
export const spell = list => list.map(o => [o.kind, ...[o.x, o.w, o.h, o.y].map(v => tidy(v, 100))].join(':')).join(' ');
/** The ones that fit: inside the wall, from left to right, and never over each other. */
export function fitting(list, l, h) { let x = 0; const out = []; for (const o of [...list].sort((a, b) => a.x - b.x)) { if (o.w < .2 || o.h < .2 || o.y < 0 || o.x - o.w / 2 < x - 1e-6 || o.x + o.w / 2 > l + 1e-6 || o.y + o.h > h - .03) continue; out.push(o); x = o.x + o.w / 2; } return out; }

/* ------------------------------------------------------------ Outlines: "-2:-1.5,2:-1.5,2:1.5,-2:1.5", x and z around the middle */
export function outline(text, w, d) {
  if (!text) return [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]];
  const p = String(text).split(',').map(s => s.split(':').map(Number)); if (p.length < 3 || !p.every(q => q.length === 2 && q.every(Number.isFinite))) throw new Error(`"${text}" should be corners like -2:-1,2:-1,2:1`); return p;
}
export const cuts = text => text ? String(text).split('|').map(s => outline(s)) : [];
export const sketch = p => p.map(q => q.map(v => tidy(v, 100)).join(':')).join(',');
export const area = p => p.reduce((s, [x, z], i) => { const [u, v] = p[(i + 1) % p.length]; return s + (x * v - u * z) / 2; }, 0);
export const within = (p, x, z) => { let on = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [a, b] = p[i], [c, d] = p[j]; if ((b > z) !== (d > z) && x < (c - a) * (z - b) / (d - b) + a) on = !on; } return on; };
/** The part of a cut that lies inside a rectangle. */
export function clip(p, x0, x1, z0, z1) {
  for (const [k, v, s] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) { const out = []; p.forEach((q, i) => { const r = p[(i + 1) % p.length], a = (q[k] - v) * s, b = (r[k] - v) * s; if (a >= 0) out.push(q); if ((a >= 0) !== (b >= 0)) { const t = a / (a - b); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } }); p = out; if (p.length < 3) return []; } return p;
}

/* ------------------------------------------------------------ Things in the room */
const turned = (i, x, z) => { const a = i.turn[1] * RAD, c = Math.cos(a), s = Math.sin(a); return [i.at[0] + x * c + z * s, i.at[2] - x * s + z * c]; };
const back = (i, x, z) => { const a = i.turn[1] * RAD, c = Math.cos(a), s = Math.sin(a), u = x - i.at[0], v = z - i.at[2]; return [u * c - v * s, u * s + v * c]; };
export const setOf = (i, k, d) => i.set?.[k] ?? d;
export const LONG = 3, HIGH = 3, THICK = .16, SLAB = .2;
/** A drawn wall as a line from a to b, with its height and thickness. */
export function line(i) { const l = +setOf(i, 'l', LONG) * (i.size?.[0] || 1); return { id: i.id, item: i, a: turned(i, -l / 2, 0), b: turned(i, l / 2, 0), l, y: i.at[1], h: +setOf(i, 'h', HIGH), d: +setOf(i, 'd', THICK) }; }
/** The same wall between two other points; what is in it keeps its place, measured from the end that stayed. */
export function between(i, a, b, held = 'a') {
  const l = tidy(dist(a, b)), was = +setOf(i, 'l', LONG), { size, ...o } = JSON.parse(JSON.stringify(i)); o.at = [tidy((a[0] + b[0]) / 2), i.at[1], tidy((a[1] + b[1]) / 2)]; o.turn = [0, tidy(Math.atan2(-(b[1] - a[1]), b[0] - a[0]) / RAD, 100), 0]; o.set = { ...o.set, l };
  if (held === 'b' && o.set.holes) o.set.holes = spell(holes(o.set.holes).map(q => ({ ...q, x: q.x + l - was }))); return o;
}
export const corners = i => outline(setOf(i, 'shape', ''), +setOf(i, 'w', 4), +setOf(i, 'd', 4)).map(([x, z]) => turned(i, x * (i.size?.[0] || 1), z * (i.size?.[2] || 1)));
export const top = i => i.at[1] + +setOf(i, 'h', SLAB);
/** A floor with these corners. */
export function plate(i, p) { const mid = [0, 1].map(k => tidy((Math.min(...p.map(q => q[k])) + Math.max(...p.map(q => q[k]))) / 2)), o = JSON.parse(JSON.stringify(i)); o.at = [mid[0], i.at[1], mid[1]]; o.turn = [0, 0, 0]; delete o.size; o.set = { ...o.set }; for (const k of ['w', 'd', 'shape']) delete o.set[k];
  const [w, d] = [0, 1].map(k => tidy(Math.max(...p.map(q => q[k])) - Math.min(...p.map(q => q[k])))); if (p.length === 4 && p.every(q => Math.abs(Math.abs(q[0] - mid[0]) - w / 2) < .003 && Math.abs(Math.abs(q[1] - mid[1]) - d / 2) < .003)) Object.assign(o.set, { w, d }); else o.set.shape = sketch(p.map(q => [q[0] - mid[0], q[1] - mid[1]])); return o; }
/** How a flight of stairs is divided. The model stairs.json counts in the same way. */
export function flight(set = {}) { const h = +(set.h ?? 3.2), w = +(set.w ?? 1.2), run = +(set.run ?? .28), n = Math.floor(h / .19 + .99), free = Math.max(0, Math.floor((h - 2.35) / (h / n))); return { h, w, run, n, long: n * run, free: free * run }; }
/** The openings that stairs make in a floor they come up through. */
export function openings(i, stairs) {
  const up = top(i), p = corners(i).map(q => back(i, ...q)), xs = p.map(q => q[0]), zs = p.map(q => q[1]), e = .05, box = [Math.min(...xs) + e, Math.max(...xs) - e, Math.min(...zs) + e, Math.max(...zs) - e], out = [];
  for (const s of stairs) { const f = flight(s.set); if (Math.abs(s.at[1] + f.h - up) > .08) continue; const k = f.w / 2 + .02, c = clip([[-k, -f.long], [k, -f.long], [k, -f.free], [-k, -f.free]].map(q => back(i, ...turned(s, ...q))), ...box); if (c.length > 2 && c.every(([x, z]) => within(p, x * .999, z * .999))) out.push(sketch(c)); }
  return out.join('|');
}

/* ------------------------------------------------------------ Which walls close a room */
const NEAR = .05;
export function onto([x, z], { a, b }) { const dx = b[0] - a[0], dz = b[1] - a[1], q = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / q)), p = [a[0] + dx * t, a[1] + dz * t]; return { t, p, far: dist(p, [x, z]) }; }
export const touching = (l, m) => Math.abs(l.y - m.y) < .1 && (onto(l.a, m).far < NEAR || onto(l.b, m).far < NEAR || onto(m.a, l).far < NEAR || onto(m.b, l).far < NEAR);
/** The rooms that have one of the walls `fresh` in their edge: a list of outlines. */
export function rooms(lines, fresh) {
  const spots = [], spot = p => { let n = spots.findIndex(q => dist(p, q) < NEAR); if (n < 0) n = spots.push(p) - 1; return n; }, links = new Map(), start = []; for (const l of lines) { spot(l.a); spot(l.b); }
  for (const l of lines) { const on = spots.map((p, n) => ({ n, ...onto(p, l) })).filter(o => o.far < NEAR).sort((a, b) => a.t - b.t); for (let i = 1; i < on.length; i++) { const [u, v] = [on[i - 1].n, on[i].n]; for (const [p, q] of [[u, v], [v, u]]) { if (!links.has(p)) links.set(p, new Set()); links.get(p).add(q); if (fresh.includes(l.id)) start.push([p, q]); } } }
  const seen = new Set(), found = [], way = (p, q) => Math.atan2(spots[q][1] - spots[p][1], spots[q][0] - spots[p][0]);
  for (const [u, v] of start) {
    if (seen.has(u + ' ' + v)) continue; let p = u, q = v, path = [], n = 0;
    do { seen.add(p + ' ' + q); path.push(p); const from = way(q, p); let best = p, least = 9; for (const k of links.get(q)) { if (k === p) continue; const a = (way(q, k) - from + Math.PI * 4) % (Math.PI * 2); if (a < least) { least = a; best = k; } } [p, q] = [q, best]; } while ((p !== u || q !== v) && ++n < 500);
    // A wall that ends in the middle of a room is walked past on both sides; it is not part of the edge.
    for (let i = 0; i < path.length && path.length > 2;) { const m = path.length, a = path[(i + m - 1) % m], b = path[(i + 1) % m]; if (a === b) { path = path.filter((_, k) => k !== i && k !== (i + 1) % m); i = 0; } else i++; }
    if (path.length < 3 || new Set(path).size < path.length) continue; let c = path.map(k => spots[k]); c = c.filter((s, i) => { const a = c[(i + c.length - 1) % c.length], b = c[(i + 1) % c.length]; return Math.abs((s[0] - a[0]) * (b[1] - s[1]) - (s[1] - a[1]) * (b[0] - s[0])) > .001 * dist(a, b); }); if (c.length > 2 && area(c) < -.8) found.push(c);
  }
  return found;
}
/** Moves every side of an outline outwards by its own amount. `by(a, b, out)` gives it, with `out` the direction. */
export function widen(p, by) {
  const s = Math.sign(area(p)) || 1, sides = p.map((a, i) => { const b = p[(i + 1) % p.length], l = dist(a, b) || 1, out = [(b[1] - a[1]) / l * s, -(b[0] - a[0]) / l * s], k = by(a, b, out); return { a: [a[0] + out[0] * k, a[1] + out[1] * k], v: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; });
  return sides.map((m, i) => { const l = sides[(i + p.length - 1) % p.length], x = l.v[0] * m.v[1] - l.v[1] * m.v[0]; if (Math.abs(x) < 1e-4) return m.a; const t = ((m.a[0] - l.a[0]) * m.v[1] - (m.a[1] - l.a[1]) * m.v[0]) / x; return [l.a[0] + l.v[0] * t, l.a[1] + l.v[1] * t]; });
}
