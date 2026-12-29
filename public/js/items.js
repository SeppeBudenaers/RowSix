// Things you can hold, and what happens when you throw them: small rigid bodies
// that tumble, bounce off seats, walls and people, and spill what is inside.
import * as THREE from 'three';
import { mat, canvasTex, instanced, Builder, cushion, rand, clamp, weld } from './kit.js';

/** One popped kernel: petals of foam curling away from a golden hull. */
export function popGeo(detail = 1) {
  const b = new Builder(new THREE.Group()), m = new THREE.MeshBasicMaterial();
  for (const [x, y, z, r] of [[.001, .002, 0, .0085], [.0145, .007, .004, .0095], [-.0115, .01, .007, .0115], [.002, .005, -.0145, .0085], [.005, .0165, .002, .0068], [-.0085, .001, -.0095, .0062], [.0065, 0, .0135, .0078], [-.004, .017, -.006, .005], [0, -.009, 0, .006]]) b.geo(m, new THREE.IcosahedronGeometry(r, detail), x, y, z, x * 90, z * 90, 0, [1.12, .68, 1]);
  b.flush(); const g = b.group.children[0].geometry, p = g.attributes.position, n = g.attributes.normal, c = new Float32Array(p.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const q = Math.sin(v.x * 900 + 1) * Math.sin(v.y * 1000) * Math.sin(v.z * 950 + 2); v.addScaledVector(new THREE.Vector3().fromBufferAttribute(n, i), q * .0036); p.setXYZ(i, v.x, v.y, v.z);
    const k = clamp((Math.hypot(v.x, v.y - .003, v.z) - .0065) / .0115), hull = v.y < -.007 ? 1 : 0; c[i * 3] = hull ? .5 : .8 + k * .2; c[i * 3 + 1] = hull ? .22 : .5 + k * .46; c[i * 3 + 2] = hull ? .05 : .16 + k * .66;
  }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g;
}
export const corn = mat(0xfff0cf, .9, 0, { vertexColors: true });
const mesh = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; return k; };
const lathe = (pts, n = 36) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const V = (x, y, z) => new THREE.Vector3(x, y, z), WHITE = mat(0xf4f3ee, .4), CREAM = mat(0xfff6e6, .55), CHIP = mat(0xe5a63f, .7), CHEESE = mat(0xf7a81b, .18), SWEETS = [0xd81e3a, 0xf6b400, 0x2fa84f, 0x2c6fd6, 0xe85f9c, 0xf07a1c].map(c => mat(c, .22));
const paper = (w, h, draw) => new THREE.MeshStandardMaterial({ roughness: .6, side: THREE.DoubleSide, map: canvasTex(w, h, draw) });
const logo = (g, x, y, s, c = '#0d1b4c') => { g.fillStyle = c; g.font = `900 ${s}px Urbanist`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RowSix', x, y); };
/** A straw with stripes and a bend near the top. */
const straw = (color, r, x, y, z, lean) => {
  const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(0, .1, 0), V(0, .15, 0), V(.012, .172, 0), V(.045, .186, 0)]), 30, r, 10);
  const k = mesh(g, new THREE.MeshStandardMaterial({ roughness: .35, map: canvasTex(64, 64, c => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.lineTo(32, 0); c.lineTo(64, 64); c.lineTo(32, 64); c.fill(); }, [9, 1]) }), x, y, z); k.rotation.set(0, .6, lean); return k;
};
/** Triangular corn chip with a gentle curl. */
const chipGeo = () => { const g = new THREE.CylinderGeometry(.037, .037, .0035, 3, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) ** 2 * 7); g.computeVertexNormals(); return g; };
let popG, popLow;
const kernels = low => low ? popLow ??= popGeo(0) : popG ??= popGeo(1);

/** Drinks come in colours: name, cup from top to bottom, and what spills out. */
export const FLAVORS = {
  soda: [['a red drink', '#e8303f', '#7d0a18', 0xd0101f], ['an orange drink', '#ff9328', '#b34700', 0xff7a0a], ['a green drink', '#3fbf5c', '#0b5a28', 0x25b045], ['a blue drink', '#3b86f0', '#0c2f86', 0x1f6bea]],
  shake: [['a strawberry shake', '#ffdbe4', '#ec8fae', 0xf0a3bb], ['a vanilla shake', '#fffaf0', '#f0dcae', 0xf6e8c6], ['a chocolate shake', '#b98a6c', '#6e402a', 0x7d4c33], ['a mint shake', '#dcf7e4', '#86d6a6', 0x9fe0b8]],
};
export const nameOf = (kind, flavor = 0) => FLAVORS[kind]?.[flavor][0] ?? ITEMS[kind].name;

/** Every maker returns a group, and where it can run low also [parts, how to show 0..1 of it]. */
const make = {
  popcorn(low) {
    const g = new THREE.Group(), side = new THREE.CylinderGeometry(.098, .066, .2, 84, 4, true), p = side.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > .09) p.setY(i, .092 + Math.abs(Math.sin(Math.atan2(p.getZ(i), p.getX(i)) * 7)) * .012);
    side.computeVertexNormals(); const card = paper(1792, 512, (c, w, h) => {
      for (let i = 0; i < 28; i++) { const l = c.createLinearGradient(i * 64, 0, i * 64 + 64, 0), a = i % 2 ? ['#a50f20', '#dc2434', '#b01425'] : ['#e4dccb', '#fffaf0', '#e9e1d0']; a.forEach((q, k) => l.addColorStop(k / 2, q)); c.fillStyle = l; c.fillRect(i * 64, 0, 65, h); }
      for (const x of [w * .25, w * .75]) { c.fillStyle = '#ffb52a'; c.beginPath(); c.ellipse(x, h * .56, 226, 142, 0, 0, 7); c.fill(); c.fillStyle = '#fffaf0'; c.beginPath(); c.ellipse(x, h * .56, 208, 125, 0, 0, 7); c.fill(); logo(c, x, h * .55, 118, '#b01425'); c.font = '800 38px Urbanist'; c.fillText('popcorn', x, h * .7); }
    });
    g.add(mesh(side, card), mesh(new THREE.CircleGeometry(.066, 40).rotateX(Math.PI / 2), card, 0, -.099));
    const n = low ? 110 : 230, heap = []; for (let i = 0; i < n; i++) { const a = i * 2.39996, q = Math.sqrt(i / n), r = q * .088; heap.push({ x: Math.cos(a) * r, y: .082 + (1 - q * q) * .062 + rand() * .014, z: Math.sin(a) * r, rx: rand() * 6, ry: a, rz: rand() * 6, s: (low ? 1.05 : .72) + rand() * .22 }); }
    const top = instanced(kernels(low), corn, heap, false), bed = mesh(new THREE.SphereGeometry(.088, 24, 10, 0, 6.3, 0, 1.57).scale(1, .55, 1), mat(0xd9a94e, .95), 0, .07); g.add(top, bed);
    return [g, [top, bed], ([top, bed], k) => { const d = (1 - k) * .13, w = 1 - d * 1.25; top.position.y = -d; bed.position.y = .07 - d; top.scale.set(w, 1, w); bed.scale.copy(top.scale); top.visible = bed.visible = k > .01; }];
  },
  /** The bucket. Ribbed like a sandworm, with a mouth full of bristles you have to reach through. */
  worm(low) {
    const g = new THREE.Group(), pts = []; for (let k = 0; k <= 40; k++) { const t = k / 40; pts.push(V(.066 + t * .03 + Math.abs(Math.sin(t * Math.PI * 6)) * .0055, -.1 + t * .15, 0)); }
    const hide = new THREE.MeshStandardMaterial({ roughness: .62, map: canvasTex(512, 256, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, '#b07c50'); l.addColorStop(1, '#5a3520'); c.fillStyle = l; c.fillRect(0, 0, w, h); for (let k = 0; k < 900; k++) { c.fillStyle = rand() > .5 ? '#2e180c30' : '#e0b28828'; c.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 6 + rand() * 26); } }) }), n = low ? 36 : 64;
    const body = new THREE.LatheGeometry([new THREE.Vector2(0, -.1), ...pts.map(p => new THREE.Vector2(p.x, p.y))], n), lip = lathe([[.097, .05], [.107, .058], [.109, .07], [.1, .084], [.08, .092], [.062, .088], [.054, .076], [.056, .062]], n), p = lip.attributes.position;
    for (let k = 0; k < p.count; k++) { const a = Math.atan2(p.getZ(k), p.getX(k)), f = 1 + Math.cos(a * 3) * .035; p.setX(k, p.getX(k) * f); p.setZ(k, p.getZ(k) * f); p.setY(k, p.getY(k) + Math.cos(a * 3) * .004); } lip.computeVertexNormals();
    const b = new Builder(new THREE.Group()), m = new THREE.MeshBasicMaterial(); for (let ring = 0; ring < 3; ring++) { const count = low ? 18 : 34; for (let k = 0; k < count; k++) { const a = (k + ring * .33) / count * 6.283, l = .05 - ring * .008, r0 = .062 - ring * .001; b.geo(m, new THREE.ConeGeometry(.0021, l, 5).translate(0, l / 2, 0), Math.cos(a) * r0, .083 - ring * .007, Math.sin(a) * r0, 0, -a + Math.PI / 2, 0); } } b.flush();
    // Every bristle leans in towards the middle.
    const teeth = b.group.children[0].geometry, q = teeth.attributes.position, v = V(0, 0, 0); for (let k = 0; k < q.count; k++) { v.fromBufferAttribute(q, k); const r = Math.hypot(v.x, v.z), up = Math.max(0, v.y - .069), s = (r - up * .82) / r; q.setXYZ(k, v.x * s, .07 + (v.y - .07) * .42, v.z * s); } teeth.computeVertexNormals();
    const heap = Array.from({ length: low ? 26 : 60 }, (_, k) => { const a = k * 2.4, r = Math.sqrt(k / (low ? 26 : 60)) * .05; return { x: Math.cos(a) * r, y: .05 + rand() * .012, z: Math.sin(a) * r, rx: rand() * 6, ry: a, s: .8 }; }), top = instanced(kernels(low), corn, heap, false);
    g.add(mesh(body, hide), mesh(lip, hide), mesh(teeth, mat(0xfbeed2, .4)), mesh(new THREE.CircleGeometry(.09, 32).rotateX(-Math.PI / 2), mat(0x1c0d07, 1), 0, -.09), top); return [g, [top], ([top], k) => { top.position.y = -(1 - k) * .1; top.visible = k > .01; }];
  },
  soda(low, f) {
    const [, light, deep] = FLAVORS.soda[f];
    const g = new THREE.Group(), cup = paper(1024, 512, (c, w, h) => {
      const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, light); l.addColorStop(1, deep); c.fillStyle = l; c.fillRect(0, 0, w, h); c.fillStyle = '#ffffff24'; for (let i = 0; i < 90; i++) { c.beginPath(); c.arc(rand() * w, h - rand() ** 2 * h, 3 + rand() * 13, 0, 7); c.fill(); }
      for (const [col, o] of [['#ffffff', 0], ['#ffffff88', 34]]) { c.fillStyle = col; c.beginPath(); c.moveTo(0, 390 + o); for (let x = 0; x <= w; x += 16) c.lineTo(x, 390 + o + Math.sin(x / w * 12.566) * 34); c.lineTo(w, 416 + o); for (let x = w; x >= 0; x -= 16) c.lineTo(x, 416 + o + Math.sin(x / w * 12.566) * 34); c.fill(); } for (const x of [w * .25, w * .75]) logo(c, x, 210, 124, '#fff');
    });
    const lid = mat(0xf7f8fa, .25); g.add(mesh(lathe([[.036, -.092], [.05, .088]], 48), cup), mesh(new THREE.CylinderGeometry(.036, .034, .006, 36), mat(deep, .6), 0, -.095), mesh(lathe([[.05, .078], [.055, .08], [.055, .09], [.05, .094], [.046, .106], [.04, .11], [.038, .104], [0, .104]]), lid), mesh(new THREE.TorusGeometry(.012, .002, 6, 20).rotateX(Math.PI / 2), lid, 0, .105), straw(light, .0043, 0, .04, 0, -.08)); return g;
  },
  shake(low, f) {
    const [, light, deep] = FLAVORS.shake[f];
    const g = new THREE.Group(), side = lathe([[.026, -.045], [.034, -.02], [.043, .03], [.05, .08], [.053, .084], [.05, .087], [0, .083]], 60), p = side.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = p.getY(i) < .075 ? 1 + Math.cos(a * 12) * .028 : 1; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } side.computeVertexNormals();
    const milk = new THREE.MeshStandardMaterial({ roughness: .1, map: canvasTex(512, 256, (c, w, h) => { const l = c.createLinearGradient(0, 0, 0, h); l.addColorStop(0, light); l.addColorStop(1, deep); c.fillStyle = l; c.fillRect(0, 0, w, h); c.fillStyle = '#4a1c12'; for (let i = 0; i < 9; i++) { c.beginPath(); c.ellipse(i * 57 + 28, 60, 9 + rand() * 6, 40 + rand() * 70, 0, 0, 7); c.fill(); } }) });
    g.add(mesh(side, milk), mesh(lathe([[0, -.1], [.04, -.1], [.042, -.093], [.014, -.082], [.012, -.062], [.026, -.045]]), mat(0xe9eef2, .06, .2)));
    const turns = 3.6, pts = Array.from({ length: 70 }, (_, i) => { const t = i / 69, a = t * turns * 6.283, r = .037 * (1 - t) + .001; return V(Math.cos(a) * r, .088 + t * .056, Math.sin(a) * r); }); g.add(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 150, .0135, 10), CREAM), mesh(new THREE.SphereGeometry(.032, 20, 12).scale(1, .8, 1), CREAM, 0, .096));
    for (let i = 0; i < 26; i++) { const a = i * 2.4, t = rand() * .8, r = .05 - t * .034, k = mesh(new THREE.CapsuleGeometry(.0013, .005, 2, 5), SWEETS[i % 6], Math.cos(a) * r, .098 + t * .05, Math.sin(a) * r); k.rotation.set(rand() * 3, rand() * 3, rand() * 3); g.add(k); }
    g.add(mesh(new THREE.SphereGeometry(.013, 20, 14), mat(0xc20d1d, .08), 0, .158), mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, .167, 0), V(.003, .182, 0), V(.013, .196, 0)]), 8, .001, 5), mat(0x3d5a22, .7)), straw(deep, .0047, .026, .05, .012, -.2)); return g;
  },
  nachos(low) {
    const g = new THREE.Group(), boat = paper(512, 128, (c, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { c.fillStyle = (x + y) % 2 ? '#c81e2c' : '#fbf4e4'; c.fillRect(x * 32, y * 32, 32, 32); } }), inner = mat(0xf0e6d0, .8);
    const wall = (w, x, z, r) => { const m = mesh(new THREE.PlaneGeometry(w, .062), boat, x, -.004, z); m.rotation.set(0, r, 0, 'YXZ'); m.rotateX(.32); g.add(m); }; wall(.225, 0, .082, 0); wall(.225, 0, -.082, Math.PI); wall(.165, .112, 0, Math.PI / 2); wall(.165, -.112, 0, -Math.PI / 2); g.add(mesh(new THREE.BoxGeometry(.206, .004, .146), inner, 0, -.034));
    const cg = chipGeo(), chips = [], n = low ? 22 : 40; for (let i = 0; i < n; i++) { const l = i / n, c = mesh(cg, CHIP, -.025 + (rand() - .5) * .14 * (1.15 - l * .6), -.024 + l * .062, (rand() - .5) * .12 * (1.1 - l * .5)); c.rotation.set((rand() - .5) * 1.1, rand() * 6, (rand() - .5) * 1.1); if (i > n - 9) c.rotation.x += .5; chips.push(c); g.add(c); }
    const drip = new THREE.Group(); for (let i = 0; i < 11; i++) { const a = i * 2.4, r = Math.sqrt(i / 11) * .05, b = mesh(new THREE.SphereGeometry(.012 + rand() * .008, 14, 10).scale(1.3, .42, 1), CHEESE, -.028 + Math.cos(a) * r, .043 - r * .42, Math.sin(a) * r); b.rotation.y = a; drip.add(b); if (i % 2) { const j = mesh(new THREE.TorusGeometry(.0085, .0032, 7, 16).rotateX(1.3), mat(0x5f9e3a, .4), b.position.x, b.position.y + .008, b.position.z); drip.add(j); } } g.add(drip);
    g.add(mesh(lathe([[0, -.03], [.022, -.03], [.03, .012], [.027, .012], [.025, .004], [0, .004]], 28), mat(0x18181b, .4), .072, .002, .03), mesh(new THREE.SphereGeometry(.026, 20, 10).scale(1, .3, 1), CHEESE, .072, .008, .03));
    return [g, [drip, ...chips], ([drip, ...chips], k) => { chips.forEach((c, i) => { c.visible = i < n * k; }); drip.visible = k > .72; }];
  },
  sweets(low) {
    const g = new THREE.Group(), bag = paper(1024, 512, (c, w, h) => { for (let i = 0; i < 32; i++) { c.fillStyle = i % 2 ? '#ffd3e2' : '#fffafc'; c.fillRect(i * 32, 0, 33, h); } for (const x of [w * .25, w * .75]) { c.fillStyle = '#e4316f'; c.beginPath(); c.arc(x, h * .55, 120, 0, 7); c.fill(); logo(c, x, h * .52, 66, '#fff'); c.font = '800 38px Urbanist'; c.fillText('sweets', x, h * .64); } });
    const q = new THREE.CylinderGeometry(.068, .056, .19, 64, 10, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = clamp((y + .095) / .19); p.setZ(i, p.getZ(i) * (.66 + k * .12)); if (y > .09) p.setY(i, y + (Math.floor((a + 7) * 7) % 2) * .008); p.setX(i, p.getX(i) + Math.sin(y * 70 + a * 3) * .0012); } q.computeVertexNormals();
    g.add(mesh(q, bag), mesh(new THREE.CircleGeometry(.056, 32).rotateX(Math.PI / 2).scale(1, 1, .66), bag, 0, -.095)); const load = new THREE.Group(), shapes = [new THREE.SphereGeometry(.0135, 14, 10), new THREE.CapsuleGeometry(.008, .016, 5, 10), cushion(.026, .014, .019, .005, .001, 7), new THREE.TorusGeometry(.0095, .0052, 9, 18)], n = low ? 18 : 34;
    for (let i = 0; i < n; i++) { const a = i * 2.4, r = Math.sqrt(i / n), k = mesh(shapes[i % 4], SWEETS[(i * 5 + (i >> 2)) % 6], Math.cos(a) * r * .052, .075 + (1 - r * r) * .032 + rand() * .006, Math.sin(a) * r * .036); k.rotation.set(rand() * 6, rand() * 6, 0); load.add(k); } g.add(load, mesh(new THREE.CircleGeometry(.058, 28).rotateX(-Math.PI / 2).scale(1, 1, .72), mat(0xb0305c, .8), 0, .06)); const base = g.children.at(-1);
    return [g, [load, base], ([load, base], k) => { const d = (1 - k) * .12; load.position.y = -d; base.position.y = .06 - d; load.visible = k > .01; }];
  },
};
export const ITEMS = {
  popcorn: { r: .088, h: .1, mass: .2, eat: 'crunch', get: 'popcorn', name: 'popcorn', spill: 'corn', count: 320, bites: 14, sign: 'popcorn' },
  worm: { r: .1, h: .09, mass: .3, eat: 'crunch', get: 'popcorn', name: 'the sandworm bucket', spill: 'corn', count: 320, bites: 16, sign: 'that bucket' },
  soda: { r: .05, h: .1, mass: .5, eat: 'sip', get: 'pour', name: 'a drink', spill: 'soda', count: 90, bites: 10, sign: 'drinks' },
  shake: { r: .05, h: .1, mass: .5, eat: 'sip', get: 'pour', name: 'a milkshake', spill: 'shake', count: 90, bites: 10, sign: 'milkshakes' },
  nachos: { r: .11, h: .035, mass: .25, eat: 'crunch', get: 'popcorn', name: 'nachos', spill: 'chip', count: 40, bites: 12, sign: 'nachos' },
  sweets: { r: .06, h: .1, mass: .3, eat: 'chew', get: 'rustle', name: 'a bag of sweets', spill: 'sweet', count: 90, bites: 14, sign: 'sweets' },
};
/** Copies share their shapes; `low` is for shelves, other visitors and things in the air, `full` for what never runs low. */
const molds = new Map();
export function makeItem(kind, low = false, flavor = 0, full = false) {
  const key = kind + low + flavor + full;
  if (!molds.has(key)) {
    const made = make[kind](low, flavor), [g, parts = [], pour] = Array.isArray(made) && !full ? made : [Array.isArray(made) ? made[0] : made], all = []; weld(g, parts); g.traverse(o => all.push(o));
    molds.set(key, { g, at: parts.map(p => all.indexOf(p)), pour });
  }
  const m = molds.get(key), copy = m.g.clone(true); if (m.pour) { const all = []; copy.traverse(o => all.push(o)); const parts = m.at.map(i => all[i]); copy.userData.fill = k => m.pour(parts, k); }
  return copy;
}
/** What travels from the snack to your mouth. */
export function morsel(kind) {
  const g = new THREE.Group(); if (kind === 'popcorn' || kind === 'worm') for (const [x, y, z] of [[0, 0, 0], [.018, .006, .006], [-.012, .011, -.01]]) { const k = mesh(kernels(false), corn, x, y, z); k.scale.setScalar(.85); k.rotation.set(x * 90, y * 200, 1); g.add(k); }
  if (kind === 'nachos') { const c = mesh(chipGeo(), CHIP); c.rotation.x = .9; g.add(c, mesh(new THREE.SphereGeometry(.013, 14, 10).scale(1.2, .6, .7), CHEESE, 0, .02, .01)); } if (kind === 'sweets') g.add(mesh(new THREE.SphereGeometry(.0135, 16, 12), SWEETS[0])); return g;
}

/** A self-service spot: filled snacks on a lit tray that rise to meet you, and a sign.
 *  `box` is the whole area that counts as looking at it. */
export function station(room, group, kind, x, y, z, { row = 3, gap = .24, turn = 0, box = [1.2, 1.1, .8], reach = 3.2, sign = .62 } = {}) {
  const d = ITEMS[kind], root = new THREE.Group(); root.position.set(x, y, z); root.rotation.y = turn; group.add(root); const items = [], base = kind === 'nachos' ? .037 : .1, big = 1.25;
  const wide = row * gap + .14, tray = mesh(new THREE.BoxGeometry(wide, .012, .3), mat(0x15171c, .25, .4), 0, .006); tray.receiveShadow = true; const glow = new THREE.MeshBasicMaterial({ color: 0xffb52a }), rim = new THREE.Mesh(new THREE.BoxGeometry(wide, .006, .008), glow); rim.position.set(0, .012, .152); root.add(tray, rim);
  for (let i = 0; i < row; i++) { const g = makeItem(kind, true, FLAVORS[kind] ? i % 4 : 0, true); g.scale.setScalar(big); g.position.set((i - (row - 1) / 2) * gap, .012 + base * big, 0); g.rotation.y = i * .7 + .4; g.userData.y = g.position.y; g.traverse(o => { o.castShadow = false; }); root.add(g); items.push(g); }
  const text = canvasTex(1024, 256, (c, w, h) => { c.fillStyle = '#0d1b4c'; c.beginPath(); c.roundRect(6, 6, w - 12, h - 12, 46); c.fill(); c.fillStyle = '#fff'; c.font = '900 150px Urbanist'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(d.sign, w / 2, h * .53, 900); }), board = new THREE.MeshBasicMaterial({ map: text, transparent: true, side: THREE.DoubleSide }), plate = new THREE.Mesh(new THREE.PlaneGeometry(.72, .18), board); plate.position.set(0, sign, -.06); root.add(plate);
  for (const s of [-1, 1]) root.add(mesh(new THREE.CylinderGeometry(.006, .006, sign - .06, 8), mat(0xb9bcc2, .3, 1), s * .3, (sign - .06) / 2, -.065));
  // Every item rises, turns and lights its own spot when it is the one you point at.
  items.forEach((g, i) => { const c = FLAVORS[kind]?.[i % 4][3] ?? 0xffb52a, m = new THREE.Mesh(new THREE.RingGeometry(.085, .1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0, depthWrite: false })); m.material.color.multiplyScalar(4); m.scale.setScalar(kind === 'nachos' ? 1.5 : kind === 'popcorn' ? 1.05 : .8); m.position.set(g.position.x, .0145, 0); root.add(m); });
  const st = counter(kind, root, row); (room.stations ??= []).push(st); room.interact.push(offer(st, { x, y: y + .3, z, box, reach })); return st;
}
/** What F does at a counter. */
export const offer = (st, place) => ({ ...place, station: st, act: c => c.give(st.kind, st),
  label: me => { const { kind } = st, name = nameOf(kind, st.flavor); return me.held === kind && (me.flavor || 0) === st.flavor ? me.load < .98 ? 'Fill it up again' : null : `${me.held ? 'Swap for' : 'Take'} ${name}`; } });
/** The working part of a counter: which item you point at, and what that looks like. `root` holds the shapes in the order in which
 *  station() makes them, so that a copy of the shapes can work by itself: `st.twin(copy)`. */
function counter(kind, root, row) {
  const all = root.children, items = all.slice(2, 2 + row), plate = all[2 + row], glow = all[1].material, board = plate.material, spots = all.slice(5 + row, 5 + row * 2).map(m => ({ m, hot: 0, gone: 0 })), big = 1.25, at = new THREE.Vector3(), off = new THREE.Vector3();
  const st = { kind, root, items, item: 0, hot: 0,
    twin(copy) { copy.children.forEach((o, i) => { if (i === 1 || i === 2 + row || i >= 5 + row) o.material = o.material.clone(); }); return counter(kind, copy, row); },
    /** Which item lies closest to the line of sight. */
    point(eye, dir) { let best = 9; items.forEach((g, i) => { if (spots[i].gone > .5) return; g.getWorldPosition(at); off.copy(at).sub(eye); const d = off.addScaledVector(dir, -off.dot(dir)).length() - (i === st.item ? .02 : 0); if (d < best) { best = d; st.item = i; } }); return st.item; },
    get flavor() { return FLAVORS[kind] ? st.item % 4 : 0; },
    update(dt, t, hot) {
      st.hot += ((hot ? 1 : 0) - st.hot) * (1 - Math.exp(-9 * dt)); glow.color.setHex(0xffb52a).multiplyScalar(.5 + st.hot * 6); board.color.setScalar(1 + st.hot * .9); plate.scale.setScalar(1 + st.hot * .08);
      items.forEach((g, i) => { const s = spots[i], on = hot && i === st.item; s.hot += ((on ? 1 : 0) - s.hot) * (1 - Math.exp(-(on ? 13 : 8) * dt)); s.gone = Math.max(0, s.gone - dt); const k = s.hot, back = clamp(1 - s.gone / .5); g.visible = back > 0; g.position.y = g.userData.y + k * (.07 + Math.sin(t * 3) * .008); g.position.z = k * .05; g.scale.setScalar(big * (back * (2 - back)) * (1 + k * .16) || .001); if (k > .01) g.rotation.y += dt * k * 1.8; s.m.material.opacity = k; });
    },
    take() { spots[st.item].gone = 1.1; return items[st.item].getWorldPosition(new THREE.Vector3()); } };
  return st;
}

const BITS = { corn: { n: 1800, g: () => kernels(true), m: () => [corn] }, chip: { n: 200, g: chipGeo, c: [0xe2a13c] }, sweet: { n: 360, g: () => new THREE.SphereGeometry(.012, 12, 8), c: [0xd81e3a, 0xf6b400, 0x2fa84f, 0x2c6fd6, 0xe85f9c, 0xf07a1c] }, soda: { n: 400, g: () => new THREE.SphereGeometry(.009, 8, 6), c: [0x3a1408], wet: true }, shake: { n: 400, g: () => new THREE.SphereGeometry(.011, 8, 6), c: [0xe9b7c6], wet: true } };
const tint = new THREE.Color(), STEP = 1 / 90, G = 9.81, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), Q = new THREE.Quaternion(), O = new THREE.Object3D();

const STORM = 7000;
export class Toss {
  constructor(scene, world) {
    this.scene = scene; this.w = world; this.bodies = []; this.left = 0; this.pools = {}; this.clock = 0;
    for (const [k, d] of Object.entries(BITS)) {
      const mm = d.m ? corn : mat(0xffffff, d.wet ? .12 : .35), mesh = instanced(d.g(), mm, Array.from({ length: d.n }, () => ({ x: 0, y: -99, z: 0, s: .001 })), true);
      if (d.c) for (let i = 0; i < d.n; i++) mesh.setColorAt(i, new THREE.Color(d.c[i % d.c.length]));
      mesh.frustumCulled = false; mesh.visible = false; mesh.count = 0; if (k === 'corn') mesh.castShadow = false; scene.add(mesh); this.pools[k] = { mesh, bits: [], next: 0, ...d };
    }
  }
  bit(kind, p, v, color) { const P = this.pools[kind]; if (color !== undefined) { P.mesh.setColorAt(P.next, tint.setHex(color)); P.mesh.instanceColor.needsUpdate = true; } P.bits[P.next] = { p: p.clone(), v, life: 26 + Math.random() * 8, r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: 6 + Math.random() * 10, rest: 0 }; P.next = (P.next + 1) % P.n; P.mesh.count = Math.max(P.mesh.count, P.next || P.n); P.mesh.visible = true; }
  handful(p, v) { for (let i = 0; i < 34; i++) this.bit('corn', p.clone().add(jitter(.04)), v.clone().multiplyScalar(.8 + Math.random() * .35).add(jitter(.9))); }
  /** Everything jumps out at once. */
  burst(kind, p, n, f, v, color) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = Math.random(); this.bit(kind, p.clone().add(jitter(.05)), new THREE.Vector3(Math.cos(a) * (1 - u * .6), .5 + u * 1.5, Math.sin(a) * (1 - u * .6)).multiplyScalar(f * (.4 + Math.random() * .8)).addScaledVector(v, .3), color); } }
  /** Popcorn from everywhere to everywhere: `from` and `to` pick a random start and landing place. Each kernel follows a
   *  worked out arc, so thousands cost little and nothing has to be checked against the furniture. */
  storm(from, to, n) {
    const S = this.rain ??= (() => { const mesh = instanced(BITS.corn.g(), corn, Array.from({ length: STORM }, () => ({ x: 0, y: -99, z: 0, s: .001 })), true); mesh.frustumCulled = false; mesh.castShadow = false; mesh.count = 0; this.scene.add(mesh); return { mesh, bits: [], next: 0 }; })();
    for (let i = 0; i < n; i++) {
      const p = from(), q = to(), top = this.w.top(p.x, p.z, p.y) - .25; let T = 1 + Math.random() * .9, up;
      // Half goes up at once, the rest follows for a few seconds. Lower ceilings get flatter throws.
      for (let k = 0; k < 9; k++) { up = (q.y - p.y) / T + G * T / 2; if (p.y + up * up / 2 / G < top) break; T *= .88; }
      const late = i < n * .45 ? Math.random() * .45 : .4 + Math.random() ** 1.5 * 4.6;
      S.bits[S.next] = { p, q, vx: (q.x - p.x) / T, vy: up, vz: (q.z - p.z) / T, T, t: -late, end: 13 + Math.random() * 7, a: Math.random() * 6, w: 5 + Math.random() * 12, s: 1.15 + Math.random() * .6 }; S.next = (S.next + 1) % STORM; S.mesh.count = Math.max(S.mesh.count, S.next || STORM);
    }
    S.mesh.visible = true;
  }
  rainOn(dt) {
    const S = this.rain; if (!S?.mesh.visible) return; let any = false, moved = false;
    for (let i = 0; i < S.mesh.count; i++) {
      const b = S.bits[i]; if (!b) continue; any = true; b.t += dt; const h = b.t - b.T; if (h > .5 && b.lies && b.t < b.end) continue; moved = true;
      if (b.t < 0) { O.position.set(0, -99, 0); O.scale.setScalar(.001); }
      else {
        // In the air, then one small hop, then it lies there until it shrinks away.
        const t = Math.min(b.t, b.T), hop = clamp(h / .3), on = 1 + (h > 0 ? .06 * hop : 0); O.position.set(b.p.x + b.vx * t * on, h > 0 ? b.q.y + Math.sin(hop * Math.PI) * .09 : b.p.y + b.vy * t - G * t * t / 2, b.p.z + b.vz * t * on);
        const turn = b.a + b.w * Math.min(b.t, b.T + .3); O.rotation.set(turn, turn * .6, 0); O.scale.setScalar(b.s * clamp(1 - (b.t - b.end))); b.lies = h > .5;
      }
      O.updateMatrix(); S.mesh.setMatrixAt(i, O.matrix); if (b.t > b.end + 1) S.bits[i] = null;
    }
    if (moved) S.mesh.instanceMatrix.needsUpdate = true; if (!any) { S.mesh.visible = false; S.mesh.count = S.next = 0; }
  }
  throw(kind, p, v, spin, id, owner, load = 1, flavor = 0) {
    const d = ITEMS[kind], g = makeItem(kind, true, flavor); g.userData.fill?.(load); g.position.copy(p); this.scene.add(g);
    if (this.bodies.length > 24) this.drop(this.bodies[0]);
    this.bodies.push({ id, owner, kind, flavor, color: FLAVORS[kind]?.[flavor][3], d, g, p: p.clone(), v: v.clone(), q: new THREE.Quaternion(), w: spin.clone(), life: 45, load: Math.round(d.count * load), still: 0, hit: 0 });
  }
  drop(b) { this.scene.remove(b.g); b.g.traverse(o => { if (o.isInstancedMesh) o.dispose(); }); this.bodies.splice(this.bodies.indexOf(b), 1); }

  /** An impulse at the contact point: this is what turns a slide into a tumble. */
  contact(b, r, n, bounce, grip) {
    const I = b.d.mass * .55 * (b.d.r * b.d.r + b.d.h * b.d.h), at = X.copy(b.w).cross(r).add(b.v), vn = at.dot(n); if (vn > 0) return 0;
    const rn = Y.copy(r).cross(n), j = -(1 + (vn < -.6 ? bounce : 0)) * vn / (1 / b.d.mass + rn.lengthSq() / I);
    b.v.addScaledVector(n, j / b.d.mass); b.w.addScaledVector(rn, j / I);
    const t = Z.copy(at).addScaledVector(n, -vn), s = t.length();
    if (s > 1e-4) { t.divideScalar(s); const rt = Y.copy(r).cross(t), jt = -Math.min(s / (1 / b.d.mass + rt.lengthSq() / I), grip * j); b.v.addScaledVector(t, jt / b.d.mass); b.w.addScaledVector(rt, jt / I); }
    return -vn;
  }
  step(b) {
    b.v.y -= G * STEP; b.v.multiplyScalar(1 - .12 * STEP); b.w.multiplyScalar(1 - .5 * STEP); b.p.addScaledVector(b.v, STEP);
    const a = b.w.length(); if (a > 1e-4) b.q.premultiply(Q.setFromAxisAngle(X.copy(b.w).divideScalar(a), a * STEP));
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(b.q), { r, h } = b.d; let hard = 0;
    // Deepest rim point of the cylinder against the floor; both ends count, so it can lie down.
    const floor = this.w.floor(b.p.x, b.p.z, b.p.y), side = new THREE.Vector3(-up.x * up.y, 1 - up.y * up.y, -up.z * up.y); if (side.lengthSq() > 1e-6) side.normalize();
    for (const e of [1, -1]) {
      const c = new THREE.Vector3().addScaledVector(up, e * h).addScaledVector(side, -r * Math.min(1, Math.sqrt(1 - up.y * up.y) * 6)), deep = floor - (b.p.y + c.y);
      if (deep > 0) { b.p.y += deep * .6; hard = Math.max(hard, this.contact(b, c, new THREE.Vector3(0, 1, 0), .38, .5)); b.w.multiplyScalar(1 - 3.2 * STEP); }
    }
    const top = this.w.top(b.p.x, b.p.z, b.p.y) - Math.max(r, h); if (b.p.y > top) { b.p.y = top; if (b.v.y > 0) { hard = Math.max(hard, b.v.y); b.v.y *= -.35; } }
    for (const c of this.w.boxes(b.p, .25)) {
      const nx = b.p.x - clamp(b.p.x, c.x0, c.x1), ny = b.p.y - clamp(b.p.y, c.y0, c.y1), nz = b.p.z - clamp(b.p.z, c.z0, c.z1), d = Math.hypot(nx, ny, nz), R = Math.min(r, h) + .02;
      if (d < R && d > 1e-5) { const n = new THREE.Vector3(nx, ny, nz).divideScalar(d); b.p.addScaledVector(n, R - d); hard = Math.max(hard, this.contact(b, n.clone().multiplyScalar(-R), n, .35, .4)); }
      else if (d <= 1e-5) { const q = [[b.p.x - c.x0, -1, 0, 0], [c.x1 - b.p.x, 1, 0, 0], [c.y1 - b.p.y, 0, 1, 0], [b.p.z - c.z0, 0, 0, -1], [c.z1 - b.p.z, 0, 0, 1]].sort((m, k) => m[0] - k[0])[0], n = new THREE.Vector3(q[1], q[2], q[3]); b.p.addScaledVector(n, q[0] + R); hard = Math.max(hard, this.contact(b, n.clone().multiplyScalar(-R), n, .3, .4)); }
    }
    for (const c of this.w.people(b)) {
      const n = b.p.clone().sub(c.p); n.y = b.p.y - clamp(b.p.y, c.p.y + .3, c.p.y + c.h); const d = n.length();
      if (d < .26 && d > 1e-4 && 45 - b.life > .25) { n.divideScalar(d); b.p.addScaledVector(n, .26 - d); const f = this.contact(b, n.clone().multiplyScalar(-r), n, .4, .3); if (f > 1) { hard = Math.max(hard, f); if (!b.bonk) { b.bonk = true; this.w.bonk(c, b); } } }
    }
    // Contents trail out while it tumbles, and burst out when it lands hard.
    if (b.load > 0) {
      const many = b.d.count / 85, mouth = b.p.clone().addScaledVector(up, h);
      if (hard > 2.4 && !(b.boom > this.clock)) {
        b.boom = this.clock + .3; const n = Math.min(b.load, Math.ceil(b.d.count * clamp(hard * .075, .15, .6))); b.load -= n; this.burst(b.d.spill, mouth, n, Math.min(3.4, .9 + hard * .28), b.v, b.color);
        if (n > 12) this.w.sound(b.d.eat === 'sip' ? 'splash' : 'scatter', b.p, Math.min(1, n / 90)); b.dirty = true;
      }
      const tip = up.y < .35 ? .6 : up.y < .75 ? .2 : 0, out = Math.min(b.load, hard > 1.2 ? Math.floor(3 * many) : Math.random() < tip * .55 ? Math.ceil(Math.random() * many) : 0);
      if (out) { b.load -= out; b.dirty = true; for (let i = 0; i < out; i++) this.bit(b.d.spill, mouth.clone().add(jitter(r * .7)), b.v.clone().multiplyScalar(.8).addScaledVector(up, .4 + Math.random() * .9).add(jitter(.6 + hard * .15)), b.color); }
      if (b.dirty) { b.dirty = false; b.g.userData.fill?.(b.load / b.d.count); }
    }
    if (hard > .7 && b.hit < this.clock) { b.hit = this.clock + .12; this.w.sound('thud', b.p, Math.min(1, hard / 5)); }
    b.still = b.v.lengthSq() < .015 && b.w.lengthSq() < 1.4 ? b.still + STEP : 0;
  }
  update(dt) {
    this.rainOn(dt); this.left = Math.min(.1, this.left + dt);
    while (this.left >= STEP) { this.left -= STEP; this.clock += STEP; for (const b of this.bodies) if (b.still < .5) this.step(b); }
    for (const b of [...this.bodies]) { b.life -= dt; b.g.position.copy(b.p); b.g.quaternion.copy(b.q); if (b.life < 1) b.g.scale.setScalar(Math.max(.01, b.life)); if (b.life <= 0) this.drop(b); }
    for (const P of Object.values(this.pools)) {
      if (!P.mesh.visible) continue; let any = false, moved = false;
      for (let i = 0; i < P.n; i++) {
        const b = P.bits[i]; if (!b) continue; any = true; b.life -= dt; if (b.rest >= 3 && b.life > 1 && b.set) continue; moved = true; b.set = b.rest >= 3;
        if (b.rest < 3 && b.life > 0) {
          b.v.y -= G * dt; b.v.multiplyScalar(1 - (P.wet ? .2 : 1.1) * dt); b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; b.r.y += b.w * .6 * dt;
          const f = this.w.floor(b.p.x, b.p.z, b.p.y) + (P.wet ? .001 : .009);
          for (const c of this.w.boxes(b.p, 0)) if (b.p.y > c.y1 - .2) { b.p.y = c.y1 + .008; b.v.set(b.v.x * .4, Math.abs(b.v.y) * .25, b.v.z * .4); if (b.v.lengthSq() < .1) b.rest = 9; } else { b.p.addScaledVector(b.v, -dt); b.v.x *= -.3; b.v.z *= -.3; }
          if (b.p.y < f) { b.p.y = f; b.rest++; if (P.wet) { b.rest = 9; b.flat = true; } else { b.v.set(b.v.x * .45, Math.abs(b.v.y) * .32, b.v.z * .45); b.w *= .5; } }
        }
        O.position.copy(b.p); O.rotation.copy(b.r); O.scale.setScalar(clamp(b.life)); if (b.flat) { O.rotation.set(0, b.r.y, 0); O.scale.set(4.5, .12, 4.5).multiplyScalar(clamp(b.life)); }
        O.updateMatrix(); P.mesh.setMatrixAt(i, O.matrix); if (b.life <= 0) P.bits[i] = null;
      }
      if (moved) P.mesh.instanceMatrix.needsUpdate = true; if (!any) { P.mesh.visible = false; P.mesh.count = 0; P.next = 0; }
    }
  }
}
const jitter = k => new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(k * 2);
