// The cars at the drive-in. Every body is one closed skin that follows a few curves, with real holes for the wheels and the
// cockpit, so nothing has to be pushed through anything else. All parts of a model become one piece, drawn in one go.
import * as THREE from 'three';
import { clamp } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), mix = (a, b, k) => a + (b - a) * k, soft = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** What a part is made of: colour, how rough, how much metal, light of its own, how much of the car's own colour, brushed or not, lacquer. */
export const FINISH = {
  paint: [0xffffff, .3, .3, 0, 1, 0, 1], steel: [0xf2f4f6, .34, .82, 0, 1, 1, .25], chrome: [0xeef1f5, .07, 1, 0], dark: [0x0b0b0d, .72, 0, 0], seam: [0x050506, .8, 0, 0], tyre: [0x101012, .86, 0, 0], white: [0xe9e4d6, .6, 0, 0], cloth: [0xcdbf9f, .62, 0, 0, 0, 0, .15], red: [0x7c1f1c, .55, 0, 0, 0, 0, .2], tan: [0x8a5a34, .6, 0, 0, 0, 0, .15], black: [0x1a1a1d, .5, 0, 0, 0, 0, .3], cream: [0xf1e8d2, .4, 0, .12, 0, 0, .6],
  wood: [0x7a4a24, .45, 0, 0, 0, 2, .7], ash: [0xc79a5e, .45, 0, 0, 0, 2, .7], canvas: [0x4b4a3c, .95, 0, 0], lens: [0xffecc8, .08, .1, .95, 0, 0, 1], amber: [0xff9a2a, .2, .1, 1, 0, 0, 1], tail: [0xff1a0a, .2, 0, 2.6, 0, 0, 1], dial: [0xffe2a8, .4, 0, .7], glassy: [0x0c1216, .05, .4, 0, 0, 0, 1], plum: [0x4b2470, .28, .3, 0, 0, 0, 1], hide: [0x4a2766, .55, 0, 0, 0, 0, .2], brass: [0xd9a24a, .2, 1, 0], copper: [0xc8713f, .24, 1, 0], ember: [0xffa93d, .4, 0, 3], bar: [0xfff1d6, .4, 0, 3.6], mint: [0x35ffb0, .25, 0, 1.0, 0, 0, 1], core: [0x6dffc8, .4, 0, 2.6],
};
/** One material for a whole car; which part is made of what is written into the shape. */
export function carMaterial(options = {}) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: .05, vertexColors: false, ...options }), before = m.onBeforeCompile;
  m.onBeforeCompile = function (s, r) {
    before.call(this, s, r);
    s.vertexShader = 'attribute vec3 tone; attribute vec4 stuff; attribute float coat; varying vec3 vTone; varying vec4 vStuff; varying float vCoat; varying vec3 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vTone = tone; vStuff = stuff; vCoat = coat; vAt = position;');
    s.fragmentShader = `varying vec3 vTone; varying vec4 vStuff; varying float vCoat; varying vec3 vAt; float cH(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); } float cN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(cH(i),cH(i+vec2(1,0)),f.x),mix(cH(i+vec2(0,1)),cH(i+vec2(1,1)),f.x),f.y); }\n` + s.fragmentShader
      .replace('#include <color_fragment>', `vec3 own = vec3(1.);\n#ifdef USE_COLOR\n own = vColor.rgb;\n#endif\n float kind = floor(vStuff.w+.5), grain = floor(kind/2.+.01), paintK = step(.5,kind-grain*2.); float streak = grain < .5 ? 0. : grain < 1.5 ? (cN(vec2(vAt.z*2.2,(vAt.x+vAt.y*1.7)*190.))-.5)*(1.-smoothstep(.25,.9,fwidth((vAt.x+vAt.y*1.7)*190.))) : cN(vec2(vAt.z*1.3+4.*cN(vec2(vAt.z*.8,(vAt.y+vAt.x)*7.)),(vAt.y+vAt.x)*70.))*.7+cN(vec2(vAt.z*3.,(vAt.y+vAt.x)*260.))*.3-.5;
        diffuseColor.rgb = vTone*mix(vec3(1.),own,paintK)*(1.+streak*(grain > 1.5 ? .9 : .34));`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vStuff.x+streak*.22,.04,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStuff.y;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vTone*vStuff.z;')
      .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\n material.clearcoat = vCoat;');
  };
  m.customProgramCacheKey = () => 'car'; return m;
}

/** Collects shapes, each with its finish, and makes one shape of them. */
export class Kit {
  constructor() { this.list = []; }
  add(finish, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) {
    g = g.index ? g.toNonIndexed() : g.clone(); if (s) g.scale(...s); if (rx || ry || rz) g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ'))); g.translate(x, y, z); this.list.push([finish, g]); return this;
  }
  /** On both sides of the car. The shape is made for the right side, x above 0. */
  both(finish, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) {
    const k = new Kit(); k.add(finish, g, x, y, z, rx, ry, rz, s); const a = k.list[0][1], m = a.clone(), p = m.attributes.position, n = m.attributes.normal;
    for (const q of [p, n]) for (let i = 0; i < q.count; i += 3) { const v = [0, 2, 1].map(j => [-q.getX(i + j), q.getY(i + j), q.getZ(i + j)]); v.forEach((w, j) => q.setXYZ(i + j, ...w)); } this.list.push([finish, a], [finish, m]); return this;
  }
  bake() {
    let n = 0; for (const [, g] of this.list) n += g.attributes.position.count; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), tone = new Float32Array(n * 3), stuff = new Float32Array(n * 4), coat = new Float32Array(n), c = new THREE.Color(); let o = 0;
    for (const [f, g] of this.list) { const [hex, rough, metal, glow, paint = 0, grain = 0, lacquer = 0] = FINISH[f], m = g.attributes.position.count; c.setHex(hex); pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3); for (let i = o; i < o + m; i++) { tone[i * 3] = c.r; tone[i * 3 + 1] = c.g; tone[i * 3 + 2] = c.b; stuff[i * 4] = rough; stuff[i * 4 + 1] = metal; stuff[i * 4 + 2] = glow; stuff[i * 4 + 3] = paint + grain * 2; coat[i] = lacquer; } o += m; g.dispose(); }
    const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', pos, 3], ['normal', nor, 3], ['tone', tone, 3], ['stuff', stuff, 4], ['coat', coat, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, s)); return g;
  }
}

/** A net of points, rows by columns, with smooth normals. `flip` turns it inside out; `hole(i, j)` leaves a square out. */
export function net(rows, { flip = false, hole = null } = {}) {
  const R = rows.length, C = rows[0].length, pos = [], idx = []; for (const r of rows) for (const p of r) pos.push(p.x, p.y, p.z);
  for (let i = 0; i < R - 1; i++) for (let j = 0; j < C - 1; j++) { if (hole?.(i, j)) continue; const a = i * C + j, b = a + 1, c = a + C, d = c + 1; if (flip) idx.push(a, b, d, a, d, c); else idx.push(a, d, b, a, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  // A net that closes on itself has no seam.
  const n = g.attributes.normal, same = (a, b) => rows.every(r => r[a].distanceToSquared(r[b]) < 1e-10); if (C > 3 && same(0, C - 1)) for (let i = 0; i < R; i++) { const a = V().fromBufferAttribute(n, i * C), b = V().fromBufferAttribute(n, i * C + C - 1); a.add(b).normalize(); n.setXYZ(i * C, a.x, a.y, a.z); n.setXYZ(i * C + C - 1, a.x, a.y, a.z); }
  const flat = g.toNonIndexed(), q = flat.attributes.position, m = flat.attributes.normal, keepP = [], keepN = [], a = V(), b = V(), c = V(); // without the triangles that have no size
  for (let i = 0; i < q.count; i += 3) { a.fromBufferAttribute(q, i); b.fromBufferAttribute(q, i + 1); c.fromBufferAttribute(q, i + 2); if (b.clone().sub(a).cross(c.clone().sub(a)).lengthSq() < 1e-14) continue; for (let j = i; j < i + 3; j++) { keepP.push(q.getX(j), q.getY(j), q.getZ(j)); keepN.push(m.getX(j), m.getY(j), m.getZ(j)); } }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(keepP, 3)); out.setAttribute('normal', new THREE.Float32BufferAttribute(keepN, 3)); return out;
}
/** A strip that lies on a surface: path of { p, n }, how wide, how high in the middle. For seams, trim and mouldings. */
export function strip(path, wide, high, segs = 4) {
  const rows = path.map(({ p, n }, i) => { const t = path[Math.min(i + 1, path.length - 1)].p.clone().sub(path[Math.max(i - 1, 0)].p).normalize(), s = n.clone().cross(t).normalize(), k = i === 0 || i === path.length - 1 ? .35 : 1; return Array.from({ length: segs + 1 }, (_, j) => { const a = j / segs * Math.PI; return p.clone().addScaledVector(s, -Math.cos(a) * wide / 2 * mix(k, 1, .5)).addScaledVector(n, Math.sin(a) * high * k - (j % segs ? 0 : .003)); }); });
  return net(rows);
}
/** A rod with an oval or flat section along a path; `w` across `up`, `h` along it. Closed ends, or closed in a ring. */
export function rod(points, w, h = w, { segs = 8, ring = false, up = V(0, 1, 0), power = 1 } = {}) {
  const P = ring ? [...points, points[0]] : points, N = P.length, e = v => Math.sign(v) * Math.abs(v) ** power;
  const rows = P.map((p, i) => { const a = ring ? points[(i - 1 + points.length) % points.length] : P[Math.max(0, i - 1)], b = ring ? points[(i + 1) % points.length] : P[Math.min(N - 1, i + 1)], t = b.clone().sub(a).normalize(), s = t.clone().cross(up); if (s.lengthSq() < 1e-4) s.set(1, 0, 0); s.normalize(); const u = s.clone().cross(t); return Array.from({ length: segs + 1 }, (_, j) => { const q = j % segs / segs * Math.PI * 2; return p.clone().addScaledVector(s, e(Math.cos(q)) * w / 2).addScaledVector(u, e(Math.sin(q)) * h / 2); }); });
  if (!ring) { const lid = (r, p, d, f) => { const back = r.map(q => q.clone().sub(p).multiplyScalar(.6).add(p).addScaledVector(d, Math.min(w, h) * .3)), tip = r.map(() => p.clone().addScaledVector(d, Math.min(w, h) * .42)); return f ? [tip, back] : [back, tip]; }; const d0 = P[0].clone().sub(P[1]).normalize(), d1 = P[N - 1].clone().sub(P[N - 2]).normalize(); rows.unshift(...lid(rows[0], P[0], d0, true)); rows.push(...lid(rows[rows.length - 1], P[N - 1], d1, false)); }
  return net(rows);
}
export const curve = (points, n = 16) => new THREE.CatmullRomCurve3(points.map(p => p.isVector3 ? p : V(...p)), false, 'centripetal').getPoints(n);
/** Turned on a lathe, around the x axis, pointing to +x. Points are [radius, x]. */
export const turned = (points, segs = 32) => new THREE.LatheGeometry(points.map(p => new THREE.Vector2(...p)), segs).rotateZ(-Math.PI / 2);
export const bolt = (a, b, r, r2 = r, segs = 8) => { const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r2, r, d.length(), segs); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())); const m = a.clone().add(b).multiplyScalar(.5); return g.translate(m.x, m.y, m.z); };
/** A box with soft corners and few triangles. */
export function block(w, h, d, r = .02, n = 2) {
  r = Math.min(r, w * .499, h * .499, d * .499); const g = new THREE.BoxGeometry(w, h, d, n + 1, n + 1, n + 1), p = g.attributes.position, m = g.attributes.normal, H = [w / 2, h / 2, d / 2], a = [0, 0, 0], q = V(), c = V();
  for (let i = 0; i < p.count; i++) { [p.getX(i), p.getY(i), p.getZ(i)].forEach((v, k) => { const j = Math.round((v / H[k] / 2 + .5) * (n + 1)); a[k] = j === 0 ? -H[k] : j === n + 1 ? H[k] : mix(-H[k] + r, H[k] - r, (j - 1) / Math.max(1, n - 1)); }); q.set(...a); c.set(...a.map((v, k) => clamp(v, -H[k] + r, H[k] - r))); const d2 = q.sub(c); if (d2.lengthSq() > 1e-12) { d2.normalize(); m.setXYZ(i, d2.x, d2.y, d2.z); c.addScaledVector(d2, r); } p.setXYZ(i, c.x, c.y, c.z); } return g;
}

/** The skin. `s` has curves of z: wide (half the width), sill, side (height of the shoulder), deck (height in the middle), and
 *  tuck, lean, ridge, round, z0, z1, axles [[z, radius]], wells [{ z0, z1, x }] for the holes, bump(x, z, y) for what is added on top. */
export function body(kit, s) {
  const { z0, z1, axles, wells = [], round = .07, tuck = .05, lean = .05, finish = 'paint', hub = .33, corner = 7 } = s, ridge = s.ridge || (() => 2), bump = s.bump || (() => 0), fin = s.fin || (() => 0);
  const half = z => s.wide(z), foot = z => s.sill(z), sh = z => s.side(z);
  /** How far out the side is at a height. */
  const out = (z, y) => { const a = foot(z), b = sh(z), v = clamp((y - a) / Math.max(.02, b - a)), lo = Math.max(0, 1 - v / .34), hi = Math.max(0, (v - .42) / .58); return half(z) - tuck * lo * lo * half(z) - lean * hi * hi + (s.press ? s.press(z, y, v) : 0); };
  const rim = z => Math.min(round, half(z) * .4), edge = z => out(z, sh(z) - rim(z)) - rim(z); // where the shoulder ends and the deck begins
  const top = (z, x) => { const e = edge(z), k = clamp(Math.abs(x) / e); return mix(s.deck(z), sh(z), k ** ridge(z)) + bump(Math.abs(x), z); };
  const hole = z => { for (const w of wells) if (z > w.z0 && z < w.z1) { const m = (w.z0 + w.z1) / 2, L = (w.z1 - w.z0) / 2; return w.x * Math.max(0, 1 - Math.abs((z - m) / L) ** corner) ** (1 / corner); } return 0; };
  // Where the ribs are: close together where something happens.
  const zs = []; for (let i = 0; i <= 10; i++) { const k = 1 - Math.cos(i / 10 * Math.PI / 2); zs.push([z0 + .34 * k], [z1 - .34 * k]); } for (let z = z0 + .42; z < z1 - .36; z += .13) if (!axles.some(([a, r]) => Math.abs(z - a) < r + .05)) zs.push([z]);
  for (const [a, r] of axles) { for (let i = 0; i <= 18; i++) { const q = i / 18 * Math.PI; zs.push([a - Math.cos(q) * r, a, r]); } zs.push([a - r - 1e-5], [a + r + 1e-5]); }
  for (const w of wells) { const m = (w.z0 + w.z1) / 2, L = (w.z1 - w.z0) / 2; for (let i = 0; i <= 10; i++) { const q = Math.sin(i / 10 * Math.PI / 2) ** (2 / corner); for (const k of [-1, 1]) zs.push([m + k * L * q]); } } for (const z of s.ribs || []) zs.push([z]);
  zs.sort((a, b) => a[0] - b[0]); const ribs = zs.filter((q, i) => !i || q[0] - zs[i - 1][0] > 2e-6);
  const arch = z => { for (const [a, r] of axles) if (Math.abs(z - a) <= r) return hub + Math.sqrt(Math.max(0, r * r - (z - a) ** 2)); return 0; };
  const N = 9, M = 5, K = 12, line = z => {
    const a = Math.max(foot(z), arch(z)), r = rim(z), b = sh(z) - r, pts = []; for (let i = 0; i <= N; i++) { const y = mix(Math.min(a, b), b, i / N); pts.push(V(out(z, y), y, z)); }
    const e = edge(z), x0 = pts[N].x, y1 = top(z, e); for (let i = 1; i <= M; i++) { const q = i / M * Math.PI / 2; pts.push(V(e + (x0 - e) * Math.cos(q), b + (y1 - b) * Math.sin(q), z)); }
    const h = hole(z); for (let i = 1; i <= K; i++) { const k = (i / K) ** (1.2 + ridge(z) * .07), x = mix(e, h, k); pts.push(V(x, top(z, x), z)); } return pts;
  };
  const rows = ribs.map(([z]) => line(z)); kit.both(finish, net(rows, { flip: true, hole: i => ribs[i + 1][0] - ribs[i][0] < 3e-5 }));
  // Front and back are closed with a face of their own.
  for (const [r, f] of [[rows[0], false], [rows[rows.length - 1], true]]) kit.both(s.face || finish, net([r, r.map(p => V(0, Math.min(p.y, r[r.length - 1].y), p.z))], { flip: f }));
  // Inside the arches: a dark tub, just wide enough for the wheel.
  for (const [a, r] of axles) { const E = []; for (let i = 0; i <= 18; i++) { const q = i / 18 * Math.PI, z = a - Math.cos(q) * r, y = Math.max(foot(z), hub + Math.sin(q) * r); E.push([V(out(z, y) - .004, y, z), V(half(a) - .36, y, z)]); } E.unshift(E[0].map(p => V(p.x, foot(a), p.z))); E.push(E[E.length - 1].map(p => V(p.x, foot(a), p.z))); kit.both('dark', net(E)); const w = half(a) - .36; kit.both('dark', net(E.map(([, q]) => [q, V(w, foot(a), q.z)]))); }
  // The bottom, in pieces between the wheels.
  { const cuts = [z0 + .1, ...axles.flatMap(([a, r]) => [a - r, a + r]), z1 - .1]; for (let i = 0; i < cuts.length; i += 2) { const a = cuts[i], b = cuts[i + 1], w = Math.min(half(a), half(b), half((a + b) / 2)) * (1 - tuck) - .012; kit.add('dark', new THREE.BoxGeometry(w * 2, .02, b - a), 0, Math.max(foot(a), foot(b)) + .014, (a + b) / 2); } const w = Math.min(...axles.map(([a]) => half(a))) - .37; kit.add('dark', new THREE.BoxGeometry(w * 2, .03, axles[axles.length - 1][0] - axles[0][0] + .9), 0, foot(axles[0][0]) + .03, (axles[0][0] + axles[axles.length - 1][0]) / 2); }
  // The holes: a wall all around, a floor, and a padded edge that covers where they meet.
  for (const w of wells) {
    const m = (w.z0 + w.z1) / 2, L = (w.z1 - w.z0) / 2, pts = [], n = 14; for (const [sx, sz, back] of [[1, -1, 1], [1, 1, 0], [-1, 1, 1], [-1, -1, 0]]) for (let i = 0; i < n; i++) { const q = (back ? n - i : i) / n * Math.PI / 2 * 1, c = Math.cos(q) ** (2 / corner), d = Math.sin(q) ** (2 / corner), x = sx * w.x * c, z = m + sz * L * d; pts.push(V(x, top(z, x), z)); }
    // pts runs around; start at the front in the middle, over the right side to the back, and home over the left.
    const wall = [], lvl = [0, .06, .5, 1]; for (const k of lvl) wall.push([...pts, pts[0]].map(p => V(p.x, mix(p.y, w.floor, k), p.z))); kit.add(w.wall || 'cloth', net(wall)); const f = [...pts, pts[0]].map(p => V(p.x, w.floor, p.z)); kit.add(w.mat || 'dark', net([f, f.map(p => V(0, w.floor, m))]));
    if (w.lip !== null) kit.add(w.lip || 'cloth', rod(pts.map(p => p.clone().add(V(0, .004, 0))), w.pad || .05, w.pad ? w.pad * .8 : .036, { ring: true, segs: 8 }));
  }
  const S = { out, top, edge, arch, half, foot, sh, rim, hole };
  /** A point on the side, a little above the surface, with the way out. */
  S.side = (z, y, off = 0) => { const d = .004, p = V(out(z, y), y, z), n = V(1, -(out(z, y + d) - out(z, y - d)) / (2 * d), -(out(z + d, y) - out(z - d, y)) / (2 * d)).normalize(); return { p: p.addScaledVector(n, off), n }; };
  S.on = (z, x, off = 0) => { const d = .004, p = V(x, top(z, x), z), n = V(-(top(z, x + d) - top(z, x - d)) / (2 * d), 1, -(top(z + d, x) - top(z - d, x)) / (2 * d)).normalize(); return { p: p.addScaledVector(n, off), n }; };
  /** Along the side from one place to another, [z, y] each. */
  S.along = (a, b, n = 24, off = 0) => Array.from({ length: n + 1 }, (_, i) => S.side(mix(a[0], b[0], i / n), typeof a[1] === 'function' ? a[1](mix(a[0], b[0], i / n)) : mix(a[1], b[1], i / n), off));
  /** Up the side, over the shoulder, to the edge of the hole: where a door is cut out. */
  S.over = (z, y0) => { const r = rim(z), b = sh(z) - r, e = edge(z), list = []; for (let i = 0; i <= 8; i++) list.push(S.side(z, mix(y0, b, i / 8))); const x0 = out(z, b), y1 = top(z, e); for (let i = 1; i <= 5; i++) { const q = i / 5 * Math.PI / 2, n = V(Math.cos(q), Math.sin(q), 0).normalize(); list.push({ p: V(e + (x0 - e) * Math.cos(q), b + (y1 - b) * Math.sin(q), z), n }); } const h = hole(z); if (h) list.push(S.on(z, mix(e, h, .5)), S.on(z, h + .02)); return list; };
  /** The pieces of a line that have car under them: it stops at a wheel, and goes on behind it. */
  const clear = (path, wide) => { const runs = [[]]; for (const q of path) { if (axles.some(([z, r]) => Math.hypot(q.p.z - z, Math.max(0, q.p.y - hub)) < r + wide / 2 + .012)) runs.push([]); else runs[runs.length - 1].push(q); } return runs.filter(l => l.length > 1 && (l.length === path.length || l[0].p.distanceTo(l[l.length - 1].p) > .12)); };
  /** A door, a lid: a dark line around it. */
  S.door = (a, b, low, r = .09) => { const seam = p => { for (const run of clear(p, .02)) kit.both('seam', strip(run, .011, .0022, 2)); }; seam(S.over(a, low + r)); seam(S.over(b, low + r)); const c = []; for (let i = 0; i <= 6; i++) { const q = i / 6 * Math.PI / 2; c.push([a + r - Math.cos(q) * r, low + r - Math.sin(q) * r]); } for (let i = 1; i < 40; i++) c.push([mix(a + r, b - r, i / 40), low]); for (let i = 0; i <= 6; i++) { const q = i / 6 * Math.PI / 2; c.push([b - r + Math.sin(q) * r, low + r - Math.cos(q) * r]); } seam(c.map(([z, y]) => S.side(z, y))); };
  S.lid = (list, n = 40) => { const c = new THREE.CatmullRomCurve3(list.map(([z, x]) => V(x, 0, z)), false, 'centripetal').getPoints(n); kit.both('seam', strip(c.map(p => S.on(p.z, p.x)), .011, .0022, 2)); };
  /** A moulding along the side. */
  S.trim = (a, b, wide = .03, high = .009, f = 'chrome', n = 30) => { for (const run of clear(S.along(a, b, Math.max(n, Math.ceil(Math.abs(b[0] - a[0]) / .025))), wide)) kit.both(f, strip(run, wide, high)); };
  S.lips = (f = 'chrome', wide = .02) => { for (const [a, r] of axles) { const p = []; for (let i = 0; i <= 26; i++) { const q = i / 26 * Math.PI, z = a - Math.cos(q) * (r + wide * .35), y = Math.max(foot(z) + .01, hub + Math.sin(q) * (r + wide * .35)); p.push(S.side(z, y)); } kit.both(f, strip(p, wide, .011)); } };
  /** A panel that lies on the side, for wood or a second colour. */
  S.panel = (a, b, low, high, f, off = .004) => { const cols = [], n = Math.ceil((b - a) / .012); for (let i = 0; i <= n; i++) { const z = mix(a, b, i / n), lo = Math.max(low(z), arch(z) ? arch(z) + .03 : 0), hi = high(z); cols.push(Array.from({ length: 6 }, (_, j) => S.side(z, mix(Math.min(lo, hi), hi, j / 5), off).p)); } kit.both(f, net(cols, { flip: true })); };
  return S;
}

/** Four wheels. `style`: white (whitewall and a chrome cap), work (painted steel, small cap), turbine (blades). */
export function wheels(kit, axles, x, { R = .33, wide = .2, style = 'white', blade = 'chrome', back = 'dark' } = {}) {
  const w = wide / 2, r = R * .66, tyre = [[r, -w * .7], [r + .02, -w * .95], [R - .045, -w], [R - .012, -w * .82], [R, -w * .55]]; for (const q of [-.3, .05, .4]) tyre.push([R, (q - .07) * w], [R - .01, (q - .05) * w], [R - .01, (q + .05) * w], [R, (q + .07) * w]); tyre.push([R, w * .6], [R - .012, w * .84], [R - .045, w], [r + .02, w * .95], [r, w * .7]);
  const at = (f, g) => { for (const [z] of axles) kit.both(f, g, x, R, z); };
  at('tyre', turned(tyre, 36)); at(back, turned([[0, -w * .5], [r + .004, -w * .5], [r + .004, w * .45], [r * .93, w * .5], [r * .9, w * .22], [0, w * .22]], 32));
  if (style === 'white') { at('white', turned([[r + .02, w * .953], [r + .034, w * 1.035], [R - .062, w * 1.055], [R - .047, w * 1.0]], 40)); at('chrome', turned([[r * 1.0, w * .72], [r * .985, w * .92], [r * .9, w * .86], [r * .8, w * .7], [r * .74, w * .78], [r * .5, w * .98], [r * .42, w * .94], [r * .34, w * 1.12], [r * .18, w * 1.26], [0, w * 1.3]], 36)); for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; at('seam', block(.012, r * .2, .012, .003, 1).translate(w * .84, r * .64, 0).rotateX(a)); } }
  else if (style === 'work') { at('paint', turned([[r, w * .7], [r * .97, w * .86], [r * .88, w * .5], [r * .8, w * .42], [r * .55, w * .72], [r * .42, w * .74]], 32)); at('chrome', turned([[r * .44, w * .7], [r * .42, w * .95], [r * .3, w * 1.12], [0, w * 1.18]], 28)); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; at('seam', new THREE.CylinderGeometry(.016, .016, .006, 10).rotateZ(Math.PI / 2).translate(w * .6, r * .68, 0).rotateX(a)); } at('chrome', turned([[r * 1.0, w * .7], [r * 1.0, w * .93], [r * .94, w * .9], [r * .93, w * .7]], 36)); }
  else { at(blade, turned([[r, w * .66], [r * 1.0, w * .95], [r * .93, w * .97], [r * .9, w * .7]], 40)); const n = 18; for (let i = 0; i < n; i++) at(blade, block(.012, r * .74, .03, .004, 1).rotateY(.75).translate(w * .66, r * .53, 0).rotateX(i / n * Math.PI * 2)); at(blade, turned([[r * .2, w * .5], [r * .2, w * .95], [r * .12, w * 1.08], [0, w * 1.1]], 20)); }
}

/** Glass in a frame, bent like the car is wide. `foot(x)` gives [y, z] where it stands. */
export function screen(kit, { foot, x, high, rake, bow = .1, frame = 'chrome', thick = .03, post = false }) {
  const at = (u, v) => { const X = u * x * (1 - v * .06), [y, z] = foot(X); return V(X, y + v * high * Math.cos(rake), z + v * high * Math.sin(rake)); }, n = 14, edge = v => Array.from({ length: n + 1 }, (_, i) => at(-1 + i / n * 2, v)); const loop = [...edge(0), ...edge(1).reverse()], up = V(0, Math.sin(rake), -Math.cos(rake)).normalize();
  kit.add(frame, rod(loop, thick, thick * .8, { ring: true, segs: 8, up })); if (post) kit.add(frame, bolt(at(0, .02), at(0, .98), .011));
  const glass = net(Array.from({ length: 5 }, (_, j) => Array.from({ length: n + 1 }, (_, i) => at((-1 + i / n * 2) * .985, .02 + j / 4 * .96)))); return { glass, at };
}
/** The dashboard, hung in the front of the hole, with everything on it. */
export function dash(kit, { x, y, z, f = 'paint', trim = 'chrome', wheel = -.38, rim = 'cream' }) {
  kit.add(f, block(x * 2, .19, .16, .05, 3), 0, y, z).add(trim, block(x * 1.9, .012, .01, .004, 1), 0, y - .045, z + .081);
  for (const [dx, r] of [[wheel - .1, .058], [wheel + .1, .058], [wheel + .26, .032]]) { kit.add(trim, turned([[r + .012, 0], [r + .01, .016], [r, .018], [r - .002, .006]], 24).rotateY(-Math.PI / 2), dx, y + .022, z + .078).add('dial', new THREE.CircleGeometry(r, 20), dx, y + .022, z + .0855); kit.add('seam', block(.005, r * .85, .003, .001, 1).translate(0, r * .36, 0).rotateZ(dx * 9), dx, y + .022, z + .088); }
  kit.add('black', block(.24, .09, .02, .01, 1), .1, y + .022, z + .08).add('dial', new THREE.PlaneGeometry(.13, .03), .1, y + .035, z + .0905); for (const s of [-1, 1]) kit.add(trim, turned([[.016, 0], [.015, .018], [0, .02]], 14).rotateY(-Math.PI / 2), .1 + s * .092, y + .02, z + .09); for (let i = 0; i < 5; i++) kit.add(trim, block(.016, .014, .012, .003, 1), .05 + i * .025, y + .0, z + .092);
  kit.add('seam', block(.3, .1, .003, .001, 1), x - .24, y + .018, z + .0795).add(f, block(.29, .09, .006, .002, 1), x - .24, y + .018, z + .0795).add(trim, block(.05, .012, .012, .004, 1), x - .24, y + .045, z + .086);
  // The steering wheel, on a column that comes out of the dashboard.
  const c = V(wheel, y + .075, z + .27), n = V(0, .42, .9).normalize(), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), n), ring = new THREE.TorusGeometry(.168, .013, 9, 40).applyQuaternion(q); kit.add(rim, ring, c.x, c.y, c.z).add(trim, new THREE.TorusGeometry(.1, .005, 6, 28, 2.6).rotateZ(Math.PI + .27).applyQuaternion(q), c.x, c.y, c.z); for (const a of [.12, Math.PI - .12, -Math.PI / 2]) { const e = V(Math.cos(a) * .162, Math.sin(a) * .162, 0).applyQuaternion(q).add(c); kit.add(trim, bolt(c.clone().addScaledVector(n, -.02), e, .008, .006)); }
  kit.add(rim, new THREE.SphereGeometry(.034, 16, 10).scale(1, 1, .5).applyQuaternion(q), c.x, c.y, c.z).add('dark', bolt(V(wheel, y - .02, z + .07), c.clone().addScaledVector(n, -.015), .022, .018, 12)); kit.add(trim, bolt(V(wheel - .02, y + .02, z + .17), V(wheel - .15, y + .055, z + .19), .005)).add(rim, new THREE.SphereGeometry(.012, 10, 8), wheel - .155, y + .056, z + .19);
}
/** A bench or a single seat with upholstered pipes. Its cushion has its top at y; it stands on `floor`. */
export function bench(kit, { x = 0, w, y, z, floor, f = 'cloth', pipe = 'white', tall = .46, deep = .48, base = 'dark', tilt = .2, head = 0 }) {
  const n = Math.max(3, Math.round(w / .17)), p = (w - .1) / n; kit.add(base, block(w - .08, y - .13 - floor, deep - .1, .02, 1), x, (floor + y - .13) / 2, z).add(f, block(w, .1, deep, .045, 3), x, y - .085, z);
  for (let i = 0; i < n; i++) kit.add(f, block(p * .985, .06, deep - .09, .029, 3), x - w / 2 + .05 + p * (i + .5), y - .03, z - .01);
  const back = new Kit(); back.add(f, block(w, tall, .1, .045, 3), 0, tall / 2, .035); for (let i = 0; i < n; i++) back.add(f, block(p * .985, tall - .11, .05, .024, 3), -w / 2 + .05 + p * (i + .5), tall / 2 - .01, -.012); if (pipe) back.add(pipe, rod(Array.from({ length: 11 }, (_, i) => { const k = -1 + i / 5; return V(k * (w / 2 - .035), tall - .035 - Math.abs(k) ** 8 * .025, -.018); }), .012)); if (head) back.add(f, block(Math.min(w, .3), .15, .08, .035, 3), 0, tall + .06, .035);
  for (const [k, g] of back.list) { g.rotateX(tilt).translate(x, y - .05, z + deep / 2 - .06); kit.list.push([k, g]); }
}
/** A round lamp that looks along -z, or to the back with `back`. */
export function lampAt(kit, x, y, z, r, { f = 'lens', rim = 'chrome', back = false, ry = 0, rx = 0, hood = 0 } = {}) {
  const t = g => g.rotateY(Math.PI / 2).rotateX(rx).rotateY(ry + (back ? Math.PI : 0)); // turned() points to +x; this makes it -z
  kit.both(rim, t(turned([[r * .9, -.02], [r * 1.2, -.02], [r * 1.22, .016], [r * 1.1, .034 + hood], [r * 1.0, .03 + hood], [r * .96, .006]], 28)), x, y, z).both(f, t(turned([[r * .98, .006], [r * .8, .024], [r * .45, .036], [0, .04]], 24)), x, y, z); if (f === 'lens') { kit.both('chrome', t(turned([[r * .3, .034], [r * .22, .042], [0, .044]], 14)), x, y, z); }
}
/** A bumper around the front or the back: follows the car at a little distance. */
export function bumper(kit, S, { z, y, gap = .07, h = .1, d = .045, wrap = .34, dir = -1, f = 'chrome', guards = .42, tall = .2 }) {
  const w = S.half(z - dir * wrap) + .035, pts = []; for (let i = 0; i <= 28; i++) { const a = -1 + i / 14, k = Math.abs(a); pts.push(V(Math.sign(a) * w * (k < .72 ? k / .72 * .86 : mix(.86, 1, Math.sin((k - .72) / .28 * Math.PI / 2))), y, z + dir * gap - dir * (k < .72 ? k ** 3 * .1 : .0373 + (1 - Math.cos((k - .72) / .28 * Math.PI / 2)) * wrap))); }
  kit.add(f, rod(pts, d, h, { segs: 10, power: .8 })); for (const s of [-1, 1]) { if (guards) kit.add(f, new THREE.CapsuleGeometry(.032, tall - .06, 5, 12).scale(1, 1, 1.15), s * guards, y + .02, z + dir * (gap + .012)); kit.add('dark', block(.05, .05, gap + .06, .008, 1), s * .34, y, z + dir * (gap - .06) / 2); }
}
export function mirror(kit, p, f = 'chrome') { kit.both(f, bolt(p, p.clone().add(V(.055, .11, .005)), .009, .007)).both(f, turned([[0, -.045], [.03, -.04], [.054, -.014], [.06, .012], [.055, .016], [0, .012]], 20).rotateY(-Math.PI / 2 - .12), p.x + .06, p.y + .135, p.z).both('glassy', new THREE.CircleGeometry(.052, 20), p.x + .06, p.y + .135, p.z + .019); }
export const handle = (kit, S, z, y, f = 'chrome') => { const a = S.side(z, y), b = S.side(z + .15, y); kit.both(f, rod(curve([a.p.clone().addScaledVector(a.n, .004), a.p.clone().lerp(b.p, .12).addScaledVector(a.n, .03), b.p.clone().lerp(a.p, .12).addScaledVector(b.n, .03), b.p.clone().addScaledVector(b.n, .004)], 10), .014, .02)); kit.both('seam', new THREE.CylinderGeometry(.009, .009, .004, 10).rotateZ(Math.PI / 2), S.side(z + .19, y).p.x + .002, y, z + .19); };
/** Bars across a dark recess, in a frame. */
export function grille(kit, { x, y, z, h, bars = 5, up = 0, f = 'chrome', r = .05, dir = -1 }) {
  kit.add('seam', block(x * 2, h, .012, .005, 1), 0, y, z + dir * .002); const c = []; for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) for (let i = 0; i <= 5; i++) { const q = ([[1, 1], [-1, 1], [-1, -1], [1, -1]].findIndex(([a, b]) => a === sx && b === sy) + i / 5) * Math.PI / 2; c.push(V(sx * (x - r) + Math.cos(q) * r, y + sy * (h / 2 - r) + Math.sin(q) * r, z + dir * .012)); }
  kit.add(f, rod(c, .024, .026, { ring: true, segs: 8, up: V(0, 0, 1) })); for (let i = 1; i <= bars; i++) kit.add(f, block(x * 2 - .03, h / (bars + 1) * .42, .02, .006, 1), 0, y - h / 2 + h * i / (bars + 1), z + dir * .014); for (let i = 1; i <= up; i++) kit.add(f, block(.012, h - .02, .016, .004, 1), -x + x * 2 * i / (up + 1), y, z + dir * .012);
}
export { V, mix, soft };
