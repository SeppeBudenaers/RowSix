// What people look like: outfits, hair, hats and glasses. `figure(look)` builds a body from them.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat, mats, canvasTex, weld } from './kit.js';

export const COLORS = { '#c8374a': 'Red', '#e8a33c': 'Yellow', '#3f9d6b': 'Green', '#2f86b8': 'Blue', '#7b55b5': 'Purple', '#e88fb4': 'Pink', '#d9d0bd': 'Cream', '#4a5266': 'Graphite' };
export const SKIN = { porcelain: '#f3cdb2', sand: '#e6b58f', honey: '#d9a884', amber: '#b97f55', chestnut: '#8d5a3a', ebony: '#5b3927' };
export const HAIR_COLORS = { black: '#14110f', espresso: '#2a1a12', brown: '#5b3a1e', copper: '#8b2f1d', blond: '#c39a58', silver: '#b9bcc4', blue: '#2f6fd0', pink: '#d8589a' };
// `hat` and `glasses` go with the outfit when you pick it; you can change them afterwards.
export const OUTFITS = {
  jumper: { name: 'Jumper' }, hoodie: { name: 'Hoodie', hat: 'headphones' }, holiday: { name: 'Holiday shirt', glasses: 'shades' }, tux: { name: 'Black tie', glasses: 'none' },
  gown: { name: 'Red carpet gown', glasses: 'none' }, usher: { name: 'Usher', hat: 'usher', glasses: 'none' }, noir: { name: 'Detective', hat: 'fedora', glasses: 'none' }, wizard: { name: 'Wizard', hat: 'wizard', glasses: 'round' },
  space: { name: 'Astronaut', hat: 'helmet', glasses: 'none' }, hero: { name: 'Superhero', glasses: 'mask' }, pirate: { name: 'Pirate', hat: 'pirate', glasses: 'none' }, desert: { name: 'Desert wanderer', hat: 'hood', glasses: 'none' },
  rodeo: { name: 'Pink rodeo', hat: 'cowboy', glasses: 'hearts' }, bones: { name: 'Skeleton', glasses: 'none' }, popcorn: { name: 'Popcorn bucket', hat: 'kernel' }, dino: { name: 'Dinosaur', hat: 'dino', glasses: 'none' },
  monk: { name: 'Wind monk', hat: 'gust', glasses: 'none' }, chemist: { name: 'Kitchen chemist', hat: 'hazmat', glasses: 'goggles' }, school: { name: 'School of spells', glasses: 'none' }, soap: { name: 'Soap salesman', glasses: 'red' },
  night: { name: 'Night shift', glasses: 'none' }, ogre: { name: 'Swamp ogre', hat: 'ogre', glasses: 'none' },
};
/** The four houses of the school. Your house is your colour, so there is nothing extra to remember: main colour, second colour. */
export const HOUSES = { '#c8374a': ['Red house', '#8f1d2c', '#e3b04b'], '#e8a33c': ['Yellow house', '#e0a62c', '#26272d'], '#3f9d6b': ['Green house', '#1f6b47', '#c3c8cf'], '#2f86b8': ['Blue house', '#23457f', '#c08d52'] };
/** Somebody with another colour goes to the house that is closest to it. */
export const houseOf = c => HOUSES[c] ? c : { '#7b55b5': '#2f86b8', '#e88fb4': '#c8374a', '#4a5266': '#3f9d6b' }[c] || '#e8a33c';
export const HAIRS = { short: 'Short', nape: 'Longer back', spiky: 'Spiky', curls: 'Curls', long: 'Long', pony: 'Ponytail', bun: 'Bun', buzz: 'Buzz cut', bald: 'Bald' };
export const BEARDS = { none: 'Clean', moustache: 'Moustache', beard: 'Beard', long: 'Long beard' };
export const HATS = { none: 'No hat', cap: 'Cap', beanie: 'Beanie', headphones: 'Headphones', party: 'Party hat', crown: 'Crown', cat: 'Cat ears', tophat: 'Top hat', chimney: 'Really tall top hat', fedora: 'Fedora', cowboy: 'Cowboy hat', usher: 'Usher cap', wizard: 'Wizard hat', pirate: 'Pirate hat', helmet: 'Space helmet', hood: 'Desert hood', dino: 'Dinosaur hood', kernel: 'Popcorn', gust: 'Wind mark', hazmat: 'Hazmat hood', ogre: 'Ogre ears' };
export const GLASSES = { '3d': '3D glasses', none: 'None', round: 'Round', shades: 'Shades', red: 'Red shades', goggles: 'Goggles', hearts: 'Hearts', mask: 'Hero mask', vr: 'VR headset' };

const SLOTS = { outfit: [OUTFITS, 'jumper'], skin: [SKIN, 'honey'], hair: [HAIRS, 'short'], tint: [HAIR_COLORS, 'brown'], beard: [BEARDS, 'none'], hat: [HATS, 'none'], glasses: [GLASSES, '3d'] };
/** Fills gaps and drops anything this version does not know. */
export function tidy(look, color) {
  const out = { color: /^#[0-9a-f]{6}$/.test(color ?? look?.color) ? color ?? look.color : '#e8a33c' };
  for (const [k, [list, d]] of Object.entries(SLOTS)) out[k] = Object.hasOwn(list, look?.[k]) ? look[k] : d;
  return out;
}
export const wear = (look, outfit) => ({ ...look, outfit, hat: OUTFITS[outfit].hat || 'none', glasses: OUTFITS[outfit].glasses || '3d' });
const pick = o => { const k = Object.keys(o); return k[Math.floor(Math.random() * k.length)]; };
export function surprise(look) {
  const l = { ...wear(look, pick(OUTFITS)), color: pick(COLORS), hair: pick(HAIRS), tint: pick(HAIR_COLORS), beard: Math.random() < .3 ? pick(BEARDS) : 'none' };
  if (Math.random() < .3) l.hat = pick(HATS); return l;
}
/** A newcomer: the jumper everybody knows, with hair of their own. */
export const newcomer = color => tidy({ hair: pick({ short: 1, nape: 1, long: 1, curls: 1, pony: 1 }), tint: pick({ black: 1, espresso: 1, brown: 1, copper: 1, blond: 1 }) }, color);

/* ---------------------------------------------------------------- Materials and shapes, each made once */
const made = new Map(), once = (k, f) => { if (!made.has(k)) made.set(k, f()); return made.get(k); };
const KNIT = mats.upholstery(0xffffff);
const cloth = (c, side = THREE.FrontSide) => once(`cloth${c}${side}`, () => { const m = KNIT.clone(); m.color.set(c); m.side = side; return m; });
const flat = (c, rough = .6, metal = 0, side = THREE.FrontSide) => once(`flat${c}${rough}${metal}${side}`, () => mat(c, rough, metal, { side }));
const GOLD = () => flat('#e0b04a', .3, .9), BOTH = THREE.DoubleSide;
const print = (key, w, h, draw) => once('print' + key, () => mat(0xffffff, .85, 0, { map: canvasTex(w, h, draw), normalMap: KNIT.normalMap }));
const shape = (k, f) => once('geo' + k, f);
/** Turned shape, bottom to top; u .5 is the front, v runs evenly with height. */
const turn = (pts, sx = 1, sz = 1, seg = 32) => {
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg), p = g.attributes.position, uv = g.attributes.uv, ys = pts.map(q => q[1]), a = Math.min(...ys), b = Math.max(...ys);
  for (let i = 0; i < p.count; i++) uv.setY(i, (p.getY(i) - a) / (b - a || 1)); return g.scale(sx, 1, sz);
};
const cyl = (a, b, h, seg = 24, open = false) => shape(`cyl${a},${b},${h},${seg},${open}`, () => new THREE.CylinderGeometry(a, b, h, seg, 1, open));
const ball = r => shape('ball' + r, () => new THREE.SphereGeometry(r, 20, 14));
const box = (w, h, d, r = .01) => shape(`box${w},${h},${d},${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r));
const ring = (r, t, arc = Math.PI * 2) => shape(`ring${r},${t},${arc}`, () => new THREE.TorusGeometry(r, t, 10, 36, arc));
const cone = (r, h) => shape(`cone${r},${h}`, () => new THREE.ConeGeometry(r, h, 20));
const pill = (r, l) => shape(`pill${r},${l}`, () => new THREE.CapsuleGeometry(r, l, 6, 14));
/** Moves the points of a shape. */
const bend = (g, f) => { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); f(v); p.setXYZ(i, v.x, v.y, v.z); } g.computeVertexNormals(); return g; };
/** Popcorn: small clusters, always in the same places. */
const kernels = (key, n, at, size = .04) => shape('kernels' + key, () => { let s = 7; const r = () => (s = s * 16807 % 2147483647) / 2147483647, list = [];
  for (let i = 0; i < n; i++) { const [x, y, z] = at(r, i); for (let k = 0; k < 4; k++) list.push(new THREE.IcosahedronGeometry(size * (.55 + r() * .35), 1).translate(x + (r() - .5) * size, y + (r() - .5) * size, z + (r() - .5) * size)); } return mergeGeometries(list); });

const H = [.9, 1.14, .98], HEAD = (r, a = 0, b = Math.PI, from = 0, arc = Math.PI * 2) => new THREE.SphereGeometry(r, 36, 24, from, arc, a, b).scale(...H);
const TORSO = [[0, -.36], [.17, -.36], [.185, -.34], [.18, -.3], [.195, -.26], [.2, 0], [.215, .18], [.19, .27], [.12, .325], [.075, .345], [.08, .37], [.06, .38], [0, .38]];
/** The ogre is wider, most of all in the middle. */
const BELLY = [[0, -.36], [.17, -.36], [.21, -.33], [.243, -.25], [.262, -.14], [.265, -.03], [.25, .1], [.228, .2], [.19, .275], [.12, .325], [.075, .345], [.08, .37], [.06, .38], [0, .38]];
const SLIM = { pts: TORSO, sx: 1.12, sz: .72 }, WIDE = { pts: BELLY, sx: 1.12, sz: .9 };
/** A piece of clothing that follows the body at `out` metres from it: t runs from the hem (y0) to the top (y1), q from angle a0 to a1; 0 is the
 *  breastbone and a grows towards +x. All of these may depend on the other direction. The edges close onto the body, unless it is `loose`. */
const on3 = (v, k) => typeof v === 'function' ? v(k) : v;
const around = (b, a, y, out, low) => { const h = y - 1.12, p = b.pts; let i = 2; while (i < p.length - 4 && p[i + 1][1] < h) i++; const r = p[i][0] + (p[i + 1][0] - p[i][0]) * Math.min(1, Math.max(0, (h - p[i][1]) / (p[i + 1][1] - p[i][1]))), [rx, rz] = low?.(y, r * b.sx, r * b.sz) || [r * b.sx, r * b.sz]; return [Math.sin(a) * (rx + out), y, -Math.cos(a) * (rz + out)]; };
const sheet = (key, { b = SLIM, y0, y1, a0 = -Math.PI, a1 = Math.PI, out = .012, low, loose = false, nx = 48, ny = 26 }) => shape(key, () => {
  const pos = [], uv = [], idx = [], ease = k => { k = Math.min(1, k / .07); return k * (2 - k); }, round = a0 === -Math.PI && a1 === Math.PI;
  for (let i = 0; i <= ny; i++) for (let j = 0; j <= nx; j++) {
    const t = i / ny, q = j / nx, a = on3(a0, t) + (on3(a1, t) - on3(a0, t)) * q, lo = on3(y0, a), y = lo + (on3(y1, a) - lo) * t, edge = loose ? 1 : ease(Math.min(t, 1 - t)) * (round ? 1 : ease(Math.min(q, 1 - q)));
    pos.push(...around(b, a, y, .002 + (typeof out === 'function' ? out(t, q, a) : out) * edge, low)); uv.push(.5 - a / Math.PI / 2, (y - .76) / .74); if (i < ny && j < nx) { const k = i * (nx + 1) + j, u = k + nx + 1; idx.push(k, u, k + 1, k + 1, u, u + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  if (round) { const n = g.attributes.normal, v = new THREE.Vector3(), w = new THREE.Vector3(); for (let i = 0; i <= ny; i++) { const k = i * (nx + 1), e = k + nx; v.fromBufferAttribute(n, k).add(w.fromBufferAttribute(n, e)).normalize(); n.setXYZ(k, v.x, v.y, v.z); n.setXYZ(e, v.x, v.y, v.z); } } return g;
});
/** A collar that stands up around the neck and folds over. It is open at the front, where its points hang down. */
const collar = (key, wide = 1) => shape(key, () => { const prof = [[.006, 1.43], [.01, 1.47], [.015, 1.498], [.022, 1.506], [.031, 1.5], [.045, 1.472], [.06, 1.44], [.057, 1.436], [.036, 1.462]], pos = [], idx = [], n = 44, m = prof.length;
  for (let i = 0; i <= n; i++) { const q = i / n * 2 - 1, a = Math.PI + q * (Math.PI - .34), k = Math.abs(q) ** 6; for (const [o, y] of prof) { const w = o * (1 + .35 * k) * wide; pos.push(Math.sin(a) * (.084 + w), y - (.02 + (o > .03 ? .03 : 0)) * k - .012 * (1 - Math.cos(a - Math.PI)) * .5, -Math.cos(a) * (.066 + w)); } if (i < n) for (let j = 0; j < m - 1; j++) { const u = i * m + j, v = u + m; idx.push(u, u + 1, v, u + 1, v + 1, v); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.flatMap((_, i) => i % 3 ? [] : [pos[i] * 1.4, pos[i + 1] * 1.4]), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; });
/** A cord along the points of a curve. */
const cord = (key, r, pts, n = 40, closed = false) => shape(key, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3((typeof pts === 'function' ? pts() : pts).map(p => new THREE.Vector3(...p)), closed), n, r, 8, closed));
/** A limb with round ends that meets the next one at the same width, so elbows and knees show no step. */
const limb = (r0, r1, len) => { const pts = [], cap = (r, y, a, b) => { for (let i = 0; i <= 6; i++) { const t = a + (b - a) * i / 6; pts.push([Math.max(0, Math.cos(t) * r), y + Math.sin(t) * r]); } }; cap(r1, -len, -Math.PI / 2, 0); cap(r0, 0, 0, Math.PI / 2); return turn(pts, 1, 1, 22); };
const G = {
  body: turn(TORSO, 1.12, .72), neck: new THREE.CylinderGeometry(.052, .06, .14, 18), throat: new THREE.CylinderGeometry(.052, .056, .14, 24).scale(1, 1, .8), head: HEAD(.125), nose: new THREE.SphereGeometry(.017, 12, 10).scale(1, 1.3, 1.2), ear: new THREE.SphereGeometry(.026, 12, 10).scale(.5, 1.2, .8),
  leg: limb(.086, .068, .42), shin: limb(.068, .06, .4), shoe: new RoundedBoxGeometry(.1, .085, .26, 3, .035).translate(0, -.43, -.05),
  bare: limb(.054, .042, .4), boot: turn([[.066, -.44], [.074, -.4], [.078, -.2], [.086, -.12], [.08, -.115]]), arm: limb(.068, .052, .27), fore: limb(.052, .046, .21),
  skinny: limb(.05, .0437, .27), hand: new THREE.SphereGeometry(.045, 14, 12).scale(.8, 1.2, 1).translate(0, -.28, 0), glove: new THREE.SphereGeometry(.053, 14, 12).scale(.9, 1.2, 1).translate(0, -.28, 0),
  hair: new THREE.SphereGeometry(.137, 32, 18, 0, Math.PI * 2, 0, 1.55).scale(.94, 1.12, 1), lens: new THREE.PlaneGeometry(.092, .056), rim: new RoundedBoxGeometry(.244, .078, .01, 2, .004), side: new THREE.BoxGeometry(.006, .02, .13),
};

/* ---------------------------------------------------------------- Printed fronts; the canvas is 1024 by 608, its middle is the breastbone */
const open = (g, k, depth, color) => { g.fillStyle = color; g.beginPath(); for (const s of [-1, 1]) { g.moveTo(512, 0); g.lineTo(512 + s * 115 * k, 0); g.lineTo(512 + s * 105 * k, 32); g.lineTo(512 + s * 58 * k, 92); g.lineTo(512, depth); } g.fill(); };
const buttons = (g, color, ys, dx = 0, r = 7) => { g.fillStyle = color; for (const y of ys) for (const s of dx ? [-1, 1] : [1]) { g.beginPath(); g.arc(512 + s * dx, y, r, 0, 7); g.fill(); } };
const front = (key, base, draw) => print(key, 1024, 608, (g, w, h) => { g.fillStyle = base; g.fillRect(0, 0, w, h); draw?.(g, w, h); });
const leaves = c => print('leaves' + c, 512, 512, (g, w, h) => {
  g.fillStyle = c; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 22; i++) { const x = i * 197 % w, y = i * 311 % h, k = i % 3; for (const [ox, oy] of [[0, 0], [w, 0], [-w, 0], [0, h], [0, -h]]) { g.save(); g.translate(x + ox, y + oy); g.rotate(i * 1.7);
    if (k) { g.fillStyle = k > 1 ? '#1f6b4a' : '#7fc06a'; for (let j = -3; j < 4; j++) { g.save(); g.rotate(j * .33); g.beginPath(); g.ellipse(0, -34, 6, 32, 0, 0, 7); g.fill(); g.restore(); } }
    else { g.fillStyle = '#fff3e2'; for (let j = 0; j < 5; j++) { g.rotate(1.2566); g.beginPath(); g.ellipse(0, -17, 11, 17, 0, 0, 7); g.fill(); } g.fillStyle = '#f2b233'; g.beginPath(); g.arc(0, 0, 8, 0, 7); g.fill(); }
    g.restore(); } }
});
const stars = () => print('stars', 512, 512, (g, w, h) => {
  g.fillStyle = '#2c2a7a'; g.fillRect(0, 0, w, h); g.fillStyle = '#f0cf6a';
  for (let i = 0; i < 26; i++) { const x = 20 + i * 173 % (w - 40), y = 20 + i * 271 % (h - 40), r = 6 + i % 3 * 5; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k * .6283 + i, q = k % 2 ? r * .42 : r; g.lineTo(x + Math.sin(a) * q, y + Math.cos(a) * q); } g.fill(); }
});
const stripes = () => print('stripes', 1024, 512, (g, w, h) => {
  for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#f6efe0' : '#c4202f'; g.fillRect(i * 64, 0, 64, h); }
  g.fillStyle = '#c4202f'; g.beginPath(); g.ellipse(512, 250, 170, 92, 0, 0, 7); g.fill(); g.lineWidth = 9; g.strokeStyle = '#f0c14a'; g.stroke();
  g.fillStyle = '#fff6e0'; g.font = '900 78px Urbanist, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('POPCORN', 512, 256, 300);
});

/** The school robe: wide at the hem, with folds, and open at the front. The part above the hips stays on in a chair. */
const ROBE = { low: (y, rx, rz) => { const t = Math.max(0, (1.06 - y) / .96), k = t * t * (3 - 2 * t); return [rx + (.36 - rx) * k, rz + (.29 - rz) * k]; }, gap: y => .2 + .3 * Math.max(0, Math.min(1, (y - 1.0) / .3)) + .1 * Math.max(0, (1.0 - y) / .9) };
const robe = (key, y0, y1, d) => sheet(key, { y0, y1, a0: t => ROBE.gap(y0 + (y1 - y0) * t), a1: t => Math.PI * 2 - ROBE.gap(y0 + (y1 - y0) * t), low: ROBE.low, loose: true, nx: 72, ny: 30, out: (t, q, a) => .017 + d + Math.sin(a * 11) * .012 * Math.max(0, (1.05 - (y0 + (y1 - y0) * t)) / .95) });
const seam = (key, s, y0, y1) => cord(key + s, .0065, () => Array.from({ length: 22 }, (_, i) => { const y = y0 + (y1 - y0) * i / 21, a = ROBE.gap(y), f = s > 0 ? a : Math.PI * 2 - a; return around(SLIM, f, y, .017 + Math.sin(f * 11) * .012 * Math.max(0, (1.05 - y) / .95), ROBE.low); }), 66);

/* ---------------------------------------------------------------- Outfits
 * Each gets your colour and your skin. top, arms, legs: materials. `skin` and `body` replace your own. `on(f)` adds the rest to the figure. bare: 'arms', 'shins'. */
const DRESS = {
  jumper: c => ({ top: cloth(c), sleeve: c }),
  hoodie: c => ({ top: cloth(c), sleeve: c, legs: cloth('#3a3d46'), shoe: '#f1efe9', on(f) {
    f.up(shape('hoodback', () => new THREE.TorusGeometry(.092, .038, 12, 30).scale(1.15, 1, 1)), cloth(c), 0, 1.475, .03, Math.PI / 2 - .35); f.up(box(.23, .13, .05, .022), cloth(c), 0, .93, -.132);
    for (const s of [-1, 1]) f.up(cyl(.004, .004, .15, 8), flat('#f1efe9'), s * .045, 1.34, -.148, .12); } }),
  holiday: c => ({ top: leaves(c), arms: leaves(c), sleeve: c, bare: ['fore', 'shin'], legs: cloth('#cdb78f'), shoe: '#7a4f30', on(f) { f.up(shape('lei', () => { const l = []; for (let i = 0; i < 22; i++) { const a = i / 22 * 6.2832; l.push(new THREE.SphereGeometry(.024, 8, 6).translate(Math.sin(a) * .135, -.045 - Math.cos(a) * .065, Math.cos(a) * .115)); } return mergeGeometries(l); }), flat('#f48fb1', .9), 0, 1.45, -.02); } }),
  tux: () => ({ top: front('tux', '#15161b', g => { open(g, 1.75, 380, '#25262e'); open(g, 1, 330, '#f7f5f0'); g.strokeStyle = '#d9d6cf'; g.lineWidth = 2; for (const x of [490, 534]) { g.beginPath(); g.moveTo(x, 40); g.lineTo(x, 250); g.stroke(); } buttons(g, '#15161b', [130, 190, 250], 0, 5); buttons(g, '#3b3c46', [410, 460]); g.fillStyle = '#c8202f'; g.beginPath(); g.arc(640, 190, 13, 0, 7); g.fill(); }),
    arms: cloth('#15161b'), sleeve: '#15161b', legs: cloth('#15161b'), shoe: '#0b0b0d', on(f) { for (const s of [-1, 1]) f.up(cone(.024, .055), flat('#0c0c10', .4), s * .03, 1.452, -.086, 0, 0, s * Math.PI / 2); f.up(box(.02, .024, .02, .006), flat('#0c0c10', .4), 0, 1.452, -.089); } }),
  gown: c => ({ top: front('gown' + c, c, (g, w) => { g.fillStyle = '#fff'; for (let i = 0; i < 420; i++) { g.globalAlpha = .25 + i % 5 * .14; g.fillRect(i * 389 % w, 90 + i * 227 % 518, 3, 3); } }), bare: ['arm', 'fore'], sleeve: 'skin', shoe: '#d9b45a', skirt: [cloth(c), [[.33, .04], [.345, .05], [.29, .3], [.245, .58], [.215, .78], [.19, .96], [.186, 1.02]]], on(f) {
    f.up(shape('pearls', () => { const l = []; for (let i = 0; i < 20; i++) { const a = i / 20 * 6.2832; l.push(new THREE.SphereGeometry(.0095, 8, 6).translate(Math.sin(a) * .09, -Math.cos(a) * .02, Math.cos(a) * .075)); } return mergeGeometries(l); }), flat('#f7f2e8', .25), 0, 1.475, -.005); f.up(cyl(.222, .222, .035, 32), GOLD(), 0, 1.0, 0).scale.set(1.02, 1, .68); } }),
  usher: () => ({ top: front('usher', '#a81f2d', g => { g.fillStyle = '#e0b04a'; g.fillRect(506, 60, 12, 548); g.fillRect(0, 566, 1024, 16); buttons(g, '#f3cf74', [130, 200, 270, 340, 410, 480], 72, 13); g.fillRect(400, 26, 224, 10); }), arms: cloth('#a81f2d'), sleeve: '#a81f2d', legs: cloth('#181a24'), shoe: '#0b0b0d', glove: '#f7f5f0', on(f) {
    for (const s of [-1, 1]) { f.up(cyl(.062, .07, .022, 24), GOLD(), s * .215, 1.415, 0, 0, 0, -s * .3); f.leg(s, 'a', box(.008, .38, .03, .003), GOLD(), s * .073, -.2, 0); f.leg(s, 'f', box(.008, .34, .03, .003), GOLD(), s * .068, -.19, 0); f.arm(s, ring(.05, .008), GOLD(), 0, -.2, 0, Math.PI / 2); } } }),
  noir: () => ({ top: front('noir', '#b59a6d', g => { open(g, 2.1, 330, '#a48a5f'); open(g, 1.1, 270, '#ece8de'); g.fillStyle = '#7d2430'; g.beginPath(); g.moveTo(498, 40); g.lineTo(526, 40); g.lineTo(532, 230); g.lineTo(512, 262); g.lineTo(492, 230); g.fill(); buttons(g, '#4c3a22', [330, 400], 60, 10); }), arms: cloth('#b59a6d'), sleeve: '#b59a6d', legs: cloth('#2b2c33'), shoe: '#2a1a12', skirt: [cloth('#b59a6d', BOTH), [[.262, .5], [.25, .64], [.222, .82], [.2, .96], [.197, 1.0]]], on(f) {
    f.up(cyl(.232, .232, .05, 32), flat('#6d5433'), 0, .985, 0).scale.set(1.02, 1, .71); f.up(box(.055, .06, .014, .004), GOLD(), 0, .985, -.166); f.up(collar('collar', 1.1), cloth('#b59a6d', BOTH), 0, 0, 0); } }),
  wizard: () => ({ top: stars(), arms: stars(), sleeve: '#2c2a7a', wide: stars(), shoe: '#3a2414', skirt: [stars(), [[.31, .04], [.32, .05], [.27, .4], [.225, .8], [.2, .98], [.197, 1.0]]], on(f) { f.up(cyl(.232, .232, .045, 32), flat('#7a4f30'), 0, .985, 0).scale.set(1, 1, .67); f.up(box(.06, .06, .014, .005), GOLD(), 0, .985, -.16); } }),
  space: () => ({ top: front('space', '#eceff3', g => { g.fillStyle = '#e06a28'; g.fillRect(0, 470, 1024, 26); g.fillStyle = '#c9ced6'; g.fillRect(0, 300, 1024, 5); g.fillRect(0, 420, 1024, 5); }), arms: cloth('#eceff3'), sleeve: '#eceff3', legs: cloth('#eceff3'), glove: '#8d95a3', shoe: '#8d95a3', boot: '#c9ced6', on(f) {
    f.up(box(.2, .15, .07, .02), flat('#cfd4dc', .5), 0, 1.2, -.165); for (const [x, c] of [[-.055, '#e0403c'], [0, '#f2b233'], [.055, '#3fa96b']]) f.up(cyl(.014, .014, .012, 16), flat(c, .4), x, 1.235, -.203, Math.PI / 2); f.up(box(.13, .03, .008, .003), flat('#1c2230', .3), 0, 1.175, -.202);
    f.back(box(.34, .46, .16, .045), flat('#dfe3e9', .5), 0, 1.22, .23); f.up(ring(.115, .024), flat('#8d95a3', .35, .7), 0, 1.475, 0, Math.PI / 2); for (const s of [-1, 1]) { f.arm(s, ring(.052, .009), flat('#e06a28'), 0, -.2, 0, Math.PI / 2); f.leg(s, 'a', ring(.078, .01), flat('#e06a28'), 0, -.12, 0, Math.PI / 2); } } }),
  hero: c => { const red = c === '#c8374a' ? '#2a3f9c' : '#c8232f'; return { top: front('hero' + c, c, g => {
      g.fillStyle = '#f4c33c'; g.beginPath(); g.moveTo(512, 285); g.lineTo(400, 175); g.lineTo(430, 128); g.lineTo(594, 128); g.lineTo(624, 175); g.fill(); g.fillStyle = red; g.font = '900 104px Urbanist, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R6', 512, 192); g.fillRect(0, 560, 1024, 48); }), arms: cloth(c), sleeve: c, legs: cloth(c), shoe: red, boot: red, glove: red, on(f) {
    f.up(cyl(.232, .232, .045, 32), flat('#f4c33c', .4), 0, .85, 0).scale.set(.94, 1, .66);
    f.back(shape('cape', () => bend(new THREE.PlaneGeometry(.44, 1.05, 14, 16), v => { const t = .5 - v.y / 1.05; v.z = .05 + t * .2 + Math.sin(v.x * 34) * .014 * t - v.x * v.x * .9 * (1 - t); v.x *= 1 + t * .55; })), cloth(red, BOTH), 0, .89, .115); f.up(shape('capeneck', () => new THREE.TorusGeometry(.1, .02, 10, 30).scale(1.3, 1, 1)), cloth(red), 0, 1.455, .01, Math.PI / 2 - .12); } }; },
  pirate: () => ({ top: front('pirate', '#5b2430', g => { open(g, 1.5, 700, '#f1e9d8'); g.strokeStyle = '#8a7a5c'; g.lineWidth = 5; for (let y = 120; y < 270; y += 44) { g.beginPath(); g.moveTo(482, y); g.lineTo(542, y + 34); g.moveTo(542, y); g.lineTo(482, y + 34); g.stroke(); } buttons(g, '#e0b04a', [250, 330, 410], 92, 11); }), arms: cloth('#f1e9d8'), sleeve: '#f1e9d8', wide: cloth('#f1e9d8', BOTH), legs: cloth('#2b2c33'), shoe: '#2a1a12', boot: '#3a2414', on(f) {
    f.up(cyl(.236, .236, .085, 32), cloth('#b3202c'), 0, .87, 0).scale.set(.96, 1, .7); f.up(box(.05, .24, .02, .008), cloth('#b3202c'), .15, .74, -.135, .1, 0, .12); f.up(box(.075, .08, .016, .006), GOLD(), 0, .87, -.168); } }),
  desert: () => ({ top: front('desert', '#3b3934', g => { g.strokeStyle = '#5d5a51'; g.lineWidth = 9; for (const s of [-1, 1]) { for (let y = 130; y < 580; y += 62) { g.beginPath(); g.moveTo(512, y + 26); g.quadraticCurveTo(512 + s * 90, y + 22, 512 + s * 190, y - 26); g.stroke(); } } g.fillStyle = '#6f6b60'; g.fillRect(504, 90, 16, 518); }), arms: cloth('#3b3934'), sleeve: '#3b3934', legs: cloth('#3b3934'), glove: '#2b2925', shoe: '#5a4a35', boot: '#6b5a42', on(f) {
    const sand = cloth('#b8a07a', BOTH); f.back(shape('cloak', () => bend(new THREE.CylinderGeometry(.24, .36, 1.2, 28, 12, true, -1.75, 3.5).scale(1, 1, .72), v => { const t = .5 - v.y / 1.2; const k = 1 + Math.sin(Math.atan2(v.x, v.z) * 9) * .05 * t; v.x *= k; v.z *= k; })), sand, 0, .83, .02);
    f.up(shape('scarf', () => new THREE.TorusGeometry(.1, .042, 12, 30).scale(1.2, 1, 1)), sand, 0, 1.46, 0, Math.PI / 2 - .1); f.up(shape('tube', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.09, 1.45, -.09], [.13, 1.32, -.165], [.1, 1.18, -.165], [.13, 1.05, -.15]].map(p => new THREE.Vector3(...p))), 20, .008, 8)), flat('#1d1c1a', .5), 0, 0, 0); } }),
  rodeo: () => ({ top: front('rodeo', '#ec6aa6', g => { g.fillStyle = '#fff'; for (const s of [-1, 1]) for (let i = 0; i < 13; i++) { g.beginPath(); g.moveTo(512 + s * (30 + i * 24), 130 + i * 6); g.lineTo(512 + s * (48 + i * 24), 134 + i * 6); g.lineTo(512 + s * (39 + i * 24), 200 + i * 6); g.fill(); } buttons(g, '#fff', [250, 320, 390, 460], 0, 9); }), arms: cloth('#ec6aa6'), sleeve: '#ec6aa6', legs: cloth('#ec6aa6'), shoe: '#ffffff', boot: '#ffffff', on(f) {
    f.up(shape('bandana', () => new THREE.TorusGeometry(.085, .024, 10, 30).scale(1.15, 1, 1)), cloth('#ffffff'), 0, 1.465, 0, Math.PI / 2 - .2); f.up(cone(.06, .1), cloth('#ffffff'), 0, 1.4, -.135, Math.PI - .25).scale.z = .3; f.up(cyl(.236, .236, .045, 32), flat('#ffffff', .5), 0, .85, 0).scale.set(.94, 1, .66); f.up(box(.075, .06, .016, .012), GOLD(), 0, .85, -.153); } }),
  bones: () => { const white = flat('#f2efe4', .6); return { top: front('bones', '#17181d', g => { g.strokeStyle = g.fillStyle = '#f2efe4'; g.lineCap = 'round'; g.lineWidth = 20; g.beginPath(); g.moveTo(512, 130); g.lineTo(512, 300); g.stroke();
      for (let i = 0; i < 5; i++) for (const s of [-1, 1]) { g.lineWidth = 15; g.beginPath(); g.moveTo(512, 150 + i * 42); g.quadraticCurveTo(512 + s * (120 - i * 6), 138 + i * 42, 512 + s * (150 - i * 10), 190 + i * 42); g.stroke(); } for (let y = 385; y < 500; y += 27) { g.beginPath(); g.roundRect(494, y, 36, 18, 6); g.fill(); } for (const s of [-1, 1]) { g.beginPath(); g.ellipse(512 + s * 62, 535, 58, 34, s * .45, 0, 7); g.fill(); } }), arms: cloth('#17181d'), sleeve: '#17181d', legs: cloth('#17181d'), shoe: '#17181d', glove: '#f2efe4', on(f) {
    for (const s of [-1, 1]) { f.arm(s, pill(.013, .15), white, 0, -.1, -.043); f.upper(s, pill(.015, .17), white, 0, -.14, -.046); f.leg(s, 'a', pill(.02, .24), white, 0, -.2, -.062); f.leg(s, 'f', pill(.017, .22), white, 0, -.2, -.058); f.leg(s, 'a', ball(.034), white, 0, -.42, -.052); } } }; },
  popcorn: () => ({ top: cloth('#c4202f'), arms: cloth('#f6efe0'), sleeve: '#f6efe0', legs: cloth('#c4202f'), shoe: '#ffffff', glove: '#ffffff', shoulder: .36, on(f) {
    f.up(shape('bucket', () => turn([[0, .7], [.25, .7], [.262, .71], [.335, 1.36], [.348, 1.37], [.348, 1.395], [.325, 1.395], [.3, 1.33], [0, 1.33]], 1, .86, 48)), stripes(), 0, 0, 0);
    f.up(kernels('neck', 70, r => { const a = r() * 6.2832, q = .12 + r() * .17; return [Math.sin(a) * q, 1.38 + r() * .05 - q * .06, Math.cos(a) * q * .86]; }), flat('#fbe7a8', .8), 0, 0, 0); } }),
  dino: () => { const green = cloth('#4f9d57'); return { top: front('dino', '#4f9d57', g => { g.fillStyle = '#e4dc9a'; g.beginPath(); g.ellipse(512, 360, 165, 270, 0, 0, 7); g.fill(); g.strokeStyle = '#c9bf78'; g.lineWidth = 5; for (let y = 160; y < 600; y += 62) { g.beginPath(); g.moveTo(370, y); g.quadraticCurveTo(512, y + 24, 654, y); g.stroke(); } }), arms: green, sleeve: '#4f9d57', legs: green, shoe: '#4f9d57', on(f) {
    f.back(shape('tail', () => bend(new THREE.CylinderGeometry(.02, .125, .78, 20, 14).rotateX(Math.PI / 2), v => { const t = (v.z + .39) / .78; v.y += t * t * .3 - t * .32; })), green, 0, .9, .44); const spike = flat('#f08a3c', .7);
    for (let i = 0; i < 4; i++) f.up(cone(.04, .085), spike, 0, 1.38 - i * .13, .165 + (i === 1 ? .012 : 0), Math.PI / 2 - .3).scale.x = .4; for (const t of [.26, .46, .66, .84]) f.back(cone(.04 - t * .016, .08), spike, 0, 1.05 + t * t * .3 - t * .425, .05 + t * .78, .3 - t * .5).scale.x = .4;
    for (const s of [-1, 1]) for (const x of [-.03, 0, .03]) f.leg(s, 'f', cone(.013, .035), flat('#f4efe0', .5), x, -.445, -.185, -Math.PI / 2); } }; },
  monk: () => { const saffron = cloth('#eab04a'), rust = cloth('#cf5a28'); return { top: saffron, bare: ['fore'], sleeve: 'skin', legs: cloth('#6b4a2e'), shoe: '#5a3a22', boot: '#7a5233', skirt: [saffron, [[.262, .52], [.27, .525], [.24, .66], [.218, .82], [.2, .96], [.197, 1.0]]], on(f) {
    f.up(sheet('drape', { y0: 1.0, y1: a => 1.3 + .145 * Math.sin(a), out: (t, q, a) => .017 + .005 * Math.sin(t * 15 + a * 2) }), rust, 0, 0, 0);
    f.up(sheet('sash', { y0: .955, y1: 1.035, out: .026 }), cloth('#8c3a1e'), 0, 0, 0); f.back(shape('sashend', () => bend(new THREE.BoxGeometry(.07, .3, .012, 6, 12, 1), v => { v.z -= (.15 - v.y) * .14; v.x *= 1 + (.15 - v.y) * .7; })), cloth('#8c3a1e'), -.1, .82, -.176, 0, .35);
    for (const s of [-1, 1]) f.upper(s, ring(.062, .008), rust, 0, -.25, 0, Math.PI / 2);
    f.up(shape('beads', () => { const l = []; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2, y = 1.425 - Math.cos(a) * .035; l.push(new THREE.SphereGeometry(.0165, 12, 9).translate(...around(SLIM, a, y, .026))); } return mergeGeometries(l); }), flat('#6a3b1c', .45), 0, 0, 0);
    f.up(cyl(.034, .034, .012, 28), flat('#a86a34', .5), 0, 1.348, -.176, Math.PI / 2 - .3); f.up(ring(.019, .004, 4.9), flat('#4fa3d8', .5), 0, 1.35, -.1825, .3);
    f.back(cyl(.0135, .0135, 1.42, 14), flat('#8a5a30', .55), 0, 1.17, .212, 0, 0, .52); for (const s of [-1, 1]) f.back(cyl(.0165, .0165, .07, 14), flat('#cf5a28', .6), -s * .32, 1.17 + s * .56, .212, 0, 0, .52); } }; },
  chemist: () => { const suit = flat('#f0c22c', .62), dark = flat('#c99a17', .6); return { top: suit, arms: suit, sleeve: '#f0c22c', legs: suit, glove: '#2f78c2', shoe: '#23262d', boot: '#30343d', on(f) {
    // The suit is a size too big: it hangs over the belt, and over the hips below it.
    f.up(sheet('suitup', { y0: .965, y1: 1.44, out: (t, q, a) => .008 + .03 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** .6 * (1 - t * .55) + .003 * Math.sin(a * 9) * (1 - t) }), suit, 0, 0, 0); f.up(sheet('suitlow', { y0: .775, y1: .975, out: (t, q, a) => .026 + .003 * Math.sin(a * 9) }), suit, 0, 0, 0); f.up(sheet('suitbelt', { y0: .952, y1: .985, out: .016 }), dark, 0, 0, 0);
    f.up(sheet('suitflap', { y0: .99, y1: 1.43, a0: -.075, a1: .075, nx: 8, out: t => .013 + .03 * Math.sin(Math.min(1, t * 1.15) * Math.PI) ** .6 * (1 - t * .55) }), dark, 0, 0, 0);
    f.up(sheet('suitfly', { y0: .775, y1: .955, a0: -.075, a1: .075, nx: 8, ny: 10, out: .0315 }), dark, 0, 0, 0); f.up(shape('suitneck', () => new THREE.TorusGeometry(.098, .034, 14, 36).scale(1.12, 1, 1)), suit, 0, 1.468, .004, Math.PI / 2 - .1);
    for (const s of [-1, 1]) { f.arm(s, shape('puff', () => turn([[.05, -.215], [.058, -.205], [.066, -.15], [.063, -.06], [.054, .01], [.05, .02]])), suit, 0, 0, 0); f.arm(s, cyl(.0535, .0535, .03, 24), flat('#aeb4bd', .45), 0, -.222, 0); f.leg(s, 'f', cyl(.0885, .0885, .026, 24), flat('#aeb4bd', .45), 0, -.118, 0); } } }; },
  school: c => { const [, main, trim] = HOUSES[houseOf(c)], black = cloth('#1b1c22'), line = cloth(main, THREE.BackSide); return { top: front('school' + main, '#5d616b', g => { g.fillStyle = '#f3f1ea'; g.fillRect(0, 0, 1024, 34); open(g, 1.42, 290, main); open(g, 1.27, 270, trim); open(g, 1.18, 258, '#5d616b'); open(g, 1.02, 236, '#f3f1ea');
      g.save(); g.beginPath(); g.moveTo(496, 34); g.lineTo(528, 34); g.lineTo(522, 62); g.lineTo(540, 215); g.lineTo(512, 250); g.lineTo(484, 215); g.lineTo(502, 62); g.fill(); g.clip(); g.fillStyle = main; g.fillRect(470, 20, 84, 240); g.strokeStyle = trim; g.lineWidth = 11; for (let y = 30; y < 290; y += 38) { g.beginPath(); g.moveTo(470, y); g.lineTo(554, y - 42); g.stroke(); } g.restore(); }),
    arms: black, sleeve: '#1b1c22', wide: cloth('#1b1c22', BOTH), stride: .5, legs: cloth('#3a3d46'), shoe: '#141418', on(f) {
    f.up(robe('robeup', .92, 1.455, 0), black, 0, 0, 0); f.up(robe('robeupin', .92, 1.455, -.003), line, 0, 0, 0); f.back(robe('robelow', .1, .92, 0), black, 0, 0, 0); f.back(robe('robelowin', .1, .92, -.003), line, 0, 0, 0);
    for (const s of [-1, 1]) { f.up(seam('robeedge', s, .92, 1.455), cloth(main), 0, 0, 0); f.back(seam('robeedgelow', s, .1, .92), cloth(main), 0, 0, 0); f.arm(s, ring(.102, .0055), cloth(main), 0, -.217, 0, Math.PI / 2); }
    for (const s of [-1, 1]) f.up(sheet('schoolcollar' + s, { y0: 1.425, y1: 1.497, a0: s > 0 ? .1 : -Math.PI + .001, a1: s > 0 ? Math.PI - .001 : -.1, nx: 30, ny: 8, out: .012 }), flat('#f3f1ea', .7), 0, 0, 0); } }; },
  soap: (c, skin) => { const red = flat('#8e2019', .34), deep = flat('#74170f', .36); return { top: front('soap' + skin, '#d9c9a0', g => { g.fillStyle = '#b5652f'; for (let i = 0; i < 16; i++) for (let j = 0; j < 10; j++) { g.beginPath(); g.arc(i * 66 + (j % 2) * 33, j * 62 + 20, 13, 0, 7); g.fill(); } open(g, 1.5, 232, '#efe2bd'); open(g, 1.05, 200, skin); buttons(g, '#5a3a22', [260, 340, 420, 500], 0, 7); }), arms: red, sleeve: '#8e2019', legs: cloth('#5b574e'), shoe: '#2b1a12', on(f) {
    const gap = t => .3 + .2 * (1 - t); f.up(sheet('jacket', { y0: .752, y1: 1.452, a0: gap, a1: t => Math.PI * 2 - gap(t), nx: 64, ny: 34, out: (t, q, a) => .02 + .006 * (1 - t) + .002 * Math.sin(a * 7) * (1 - t) }), red, 0, 0, 0); f.up(sheet('jackethem', { y0: .748, y1: .81, a0: .5, a1: Math.PI * 2 - .5, nx: 64, ny: 8, out: .033 }), deep, 0, 0, 0);
    for (const s of [-1, 1]) { const side = (lo, hi) => s > 0 ? [lo, hi] : [t => -hi(t), t => -lo(t)], [a0, a1] = side(t => .33 + .06 * (1 - t), t => .39 + 1.05 * t ** 1.4); f.up(sheet('lapel' + s, { y0: 1.17, y1: 1.43, a0, a1, nx: 16, ny: 18, out: .034 }), deep, 0, 0, 0);
      const [p0, p1] = side(() => .72, () => 1.28); f.up(sheet('pocket' + s, { y0: .92, y1: a => 1.0 + .03 * (Math.abs(a) - .7), a0: p0, a1: p1, nx: 12, ny: 10, out: .035 }), deep, 0, 0, 0); f.up(shape('zip' + s, () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => new THREE.Vector3(...around(SLIM, s * gap(i / 18 + .02), .752 + .7 * (i / 18 + .02), .005)))), 30, .0045, 8)), flat('#c9ccd2', .25, .9), 0, 0, 0);
      f.arm(s, cyl(.0555, .0555, .035, 24), deep, 0, -.195, 0); }
    f.up(collar('collar', 1.1), flat('#74170f', .36, 0, BOTH), 0, 0, 0);
    { const [x, , z] = around(SLIM, .98, 1.02, .02); f.up(box(.085, .06, .024, .011), flat('#f08fb0', .35), x, 1.012, z, 0, -.98, .12); }
    f.up(sheet('soapbelt', { y0: .845, y1: .885, a0: -.42, a1: .42, nx: 16, ny: 6, out: .012 }), flat('#1f1612', .5), 0, 0, 0); f.up(box(.05, .045, .01, .004), flat('#c9ccd2', .3, .9), 0, .865, -.1495); } }; },
  night: () => { const olive = cloth('#5d6841'), dark = cloth('#4a5434'), shirt = cloth('#8a8266'); return { top: front('night', '#8a8266', g => { g.fillStyle = '#756e55'; g.fillRect(0, 0, 1024, 48); g.beginPath(); g.roundRect(486, 30, 52, 206, 8); g.fill(); g.strokeStyle = '#635d47'; g.lineWidth = 3; g.strokeRect(490, 48, 44, 182); buttons(g, '#e6dfc8', [84, 136, 188], 0, 8); }), arms: shirt, sleeve: '#8a8266', legs: olive, glove: '#17181c', shoe: '#17181c', boot: '#212329', on(f) {
    f.up(sheet('hips', { y0: .765, y1: .9, out: .008 }), olive, 0, 0, 0); f.up(sheet('nightbelt', { y0: .885, y1: .93, out: .014 }), flat('#241a13', .5), 0, 0, 0); f.up(box(.056, .05, .01, .004), flat('#b9bcc4', .3, .9), 0, .9075, -.1605);
    for (const s of [-1, 1]) { f.arm(s, cyl(.0505, .0505, .035, 24), cloth('#756e55'), 0, -.2, 0);
      // The pockets that make them cargo trousers: they stand off the thigh, with a flap and a button.
      f.leg(s, 'a', box(.034, .17, .13, .014), olive, s * .078, -.25, 0); f.leg(s, 'a', box(.04, .05, .138, .012), dark, s * .0785, -.172, 0); f.leg(s, 'a', cyl(.009, .009, .008, 14), flat('#2b2f1d', .5), s * .1, -.182, 0, 0, 0, Math.PI / 2);
      f.leg(s, 'a', ring(.0715, .004), dark, 0, -.36, 0, Math.PI / 2);
      f.up(sheet('slash' + s, { y0: .8, y1: .875, a0: s > 0 ? .62 : -.72, a1: s > 0 ? .72 : -.62, nx: 6, ny: 8, out: .013 }), dark, 0, 0, 0); } } }; },
  ogre: () => { const linen = cloth('#d8cba6'), hide = cloth('#5b3d25'), moss = flat('#5e7a35', .95); return { body: WIDE, skin: '#8ea648', shoulder: .268, top: linen, arms: linen, sleeve: '#d8cba6', wide: cloth('#d8cba6', BOTH), legs: cloth('#6d5131'), shoe: '#3f2c1c', boot: '#4e3824', on(f) {
    const gap = t => .62 - .34 * t; f.up(sheet('ogrevest', { b: WIDE, y0: .86, y1: 1.452, a0: gap, a1: t => Math.PI * 2 - gap(t), nx: 64, ny: 34, out: (t, q, a) => .018 + .003 * Math.sin(a * 8) * (1 - t) }), hide, 0, 0, 0);
    for (const [a, y, w, h, c] of [[1.0, 1.02, .2, .1, '#7d8a45'], [-1.05, 1.2, .16, .09, '#8a5a34'], [2.6, 1.1, .3, .15, '#8a5a34']]) f.up(sheet('patch' + a, { b: WIDE, y0: y - h / 2, y1: y + h / 2, a0: a - w, a1: a + w, nx: 12, ny: 8, out: .026 }), cloth(c), 0, 0, 0);
    for (let i = 0; i < 3; i++) { const y = 1.07 + i * .11, k = gap((y - .86) / .592); f.up(cord('lace' + i, .0055, () => Array.from({ length: 9 }, (_, j) => around(WIDE, (j / 4 - 1) * (k + .07), y + .03 * (j / 4 - 1) * (i % 2 ? 1 : -1), .024))), flat('#c9a35d', .8), 0, 0, 0); }
    f.up(cord('rope', .015, () => Array.from({ length: 36 }, (_, i) => around(WIDE, i / 36 * Math.PI * 2, .9, .02)), 90, true), flat('#c9a35d', .85), 0, 0, 0); for (const s of [-1, 1]) f.back(cord('ropeend' + s, .011, [[0, .9, -.24], [s * .02, .86, -.262], [s * .035, .8, -.255], [s * .04, .73, -.25]], 16), flat('#c9a35d', .85), .03, 0, -.002);
    // The swamp comes along: moss on one shoulder, with two mushrooms.
    f.up(kernels('moss', 26, r => { const a = 1.25 + r() * .9, y = 1.37 + r() * .06; return around(WIDE, a, y, .018); }, .02), moss, 0, 0, 0); for (const [x, y, z, k] of [[.13, 1.43, -.02, 1], [.165, 1.41, .035, .7]]) { f.up(cyl(.009, .012, .05, 12), flat('#efe3c4', .7), x, y + .02 * k, z).scale.setScalar(k); f.up(shape('toadstool', () => turn([[0, .002], [.03, 0], [.034, .006], [.026, .024], [.012, .033], [0, .035]], 1, 1, 24)), flat('#c4643a', .55), x, y + .04 * k, z).scale.setScalar(k); } } }; },
};

/* ---------------------------------------------------------------- Hats. Each gets add(geometry, material, x, y, z, rx, ry, rz) in head space. */
const DOME = (r, k = 1) => shape(`dome${r},${k}`, () => new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, k, 1.08));
const BRIM = (key, r0, r1, lift) => shape('brim' + key, () => { const g = turn([[r0, 0], [r1, 0], [r1 + .004, .005], [r1, .01], [r0, .01], [r0, 0]], 1, 1.08, 64); return bend(g, v => { const r = Math.hypot(v.x, v.z), t = Math.max(0, (r - r0) / (r1 - r0)); lift(v, t, Math.atan2(v.x, -v.z)); }); });
/** A hood around the head, open at the face. */
const HOOD = (r, gap, low) => shape(`hood${r},${gap}`, () => new THREE.SphereGeometry(r, 40, 24, Math.PI * 1.5 + gap, Math.PI * 2 - gap * 2, 0, low).scale(.98, 1.14, 1.04));
const HAT = {
  none: null,
  cap: { hair: 'flat', on(add, c) { add(DOME(.147, .98), cloth(c), 0, .045, .008); add(shape('peak', () => bend(new THREE.CylinderGeometry(.105, .105, .012, 32, 1).scale(1, 1, 1.25), v => { v.y -= v.x * v.x * 2.2; })), cloth(c), 0, .062, -.14, -.12); add(ball(.012), cloth(c), 0, .19, .008); add(shape('capbadge', () => new THREE.CircleGeometry(.03, 24)), print('capbadge', 128, 128, g => { g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#0e1c5a'; g.font = '900 74px Urbanist, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R6', 64, 70); }), 0, .115, -.142, .5, Math.PI); } },
  beanie: { hair: 'flat', on(add, c) { add(DOME(.15, 1.14), cloth(c), 0, .04, .008); add(shape('fold', () => new THREE.TorusGeometry(.141, .024, 12, 40).scale(1, 1.08, 1.5)), cloth(c), 0, .058, .008, Math.PI / 2); add(kernels('pompom', 10, r => [(r() - .5) * .05, (r() - .5) * .05, (r() - .5) * .05], .03), cloth('#f3efe6'), 0, .225, .008); } },
  headphones: { on(add, c) { add(ring(.158, .012, Math.PI), flat('#1b1d24', .4), 0, .012, .012); for (const s of [-1, 1]) { add(cyl(.047, .047, .038, 28), flat('#1b1d24', .45), s * .142, .0, .012, 0, 0, Math.PI / 2); add(cyl(.03, .03, .006, 28), flat(c, .4), s * .163, 0, .012, 0, 0, Math.PI / 2); } } },
  party: { hair: 'flat', tall: .22, on(add) { add(cone(.092, .24), print('party', 256, 256, g => { const c = ['#2f86b8', '#fff3d6', '#e0457b', '#f2b233']; for (let i = -4; i < 12; i++) { const x = i * 21.333; g.fillStyle = c[(i + 4) % 4]; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 22, 0); g.lineTo(x + 107.3, 256); g.lineTo(x + 85.3, 256); g.fill(); } }), 0, .262, .012); add(kernels('pompom', 10, r => [(r() - .5) * .05, (r() - .5) * .05, (r() - .5) * .05], .03), cloth('#f2b233'), 0, .385, .012).scale.setScalar(.8); } },
  crown: { hair: 'flat', on(add) { const gold = flat('#e0b04a', .28, .9, BOTH); add(cyl(.142, .134, .06, 40, true), gold, 0, .125, .01); add(ring(.135, .009), GOLD(), 0, .097, .01, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; add(cone(.03, .075), gold, Math.sin(a) * .139, .185, .01 + Math.cos(a) * .139).scale.z = 1; add(ball(.011), flat(i % 2 ? '#2f86b8' : '#c8232f', .2), Math.sin(a) * .143, .128, .01 + Math.cos(a) * .143); add(ball(.01), GOLD(), Math.sin(a) * .139, .226, .01 + Math.cos(a) * .139); } } },
  cat: { on(add, c, tint) { add(ring(.15, .008, Math.PI), flat('#1b1d24', .4), 0, .02, .0); for (const s of [-1, 1]) { add(cone(.042, .085), cloth(tint), s * .085, .175, 0, 0, 0, -s * .38).scale.z = .45; add(cone(.026, .055), flat('#f2a3b8', .8), s * .085, .169, -.013, 0, 0, -s * .38).scale.z = .45; } } },
  tophat: { hair: 'flat', tall: .2, on(add) { const k = flat('#121318', .45); add(BRIM('top', .12, .215, (v, t) => { v.y += Math.abs(v.x) * t * .14; }), k, 0, .075, .01); add(shape('topcrown', () => turn([[.138, 0], [.132, .1], [.146, .22], [.142, .226], [0, .226]], 1, 1.06, 40)), k, 0, .078, .01); add(cyl(.1405, .1405, .035, 40, true), flat('#c8232f', .6), 0, .1, .01).scale.z = 1.06; } },
  fedora: { hair: 'flat', on(add) { const f = cloth('#5c4a33'); add(BRIM('fedora', .12, .225, (v, t, a) => { v.y += t * (Math.abs(Math.sin(a)) * .035 - .03 * Math.max(0, Math.cos(a))); }), f, 0, .078, .01); add(shape('fedcrown', () => bend(turn([[.142, 0], [.138, .05], [.122, .125], [.1, .148], [.05, .14], [0, .128]], 1, 1.1, 40), v => { if (v.z < 0) v.x *= 1 - Math.max(0, v.y - .04) * 2.4 * (-v.z / .15); })), f, 0, .08, .01); add(cyl(.1405, .143, .032, 40, true), flat('#1b1512', .5), 0, .1, .01).scale.z = 1.1; } },
  cowboy: { hair: 'flat', on(add) { const p = cloth('#f58dbd'); add(BRIM('cowboy', .12, .26, (v, t, a) => { const s = Math.sin(a) ** 2; v.y += t * t * (s * .13 - .02); v.x *= 1 - t * s * .14; }), p, 0, .078, .01); add(shape('cowcrown', () => bend(turn([[.142, 0], [.136, .06], [.126, .14], [.1, .168], [0, .15]], 1, 1.12, 40), v => { if (v.y > .1) v.y -= .035 * Math.max(0, 1 - Math.abs(v.x) / .06); if (v.z < 0) v.x *= 1 - Math.max(0, v.y - .05) * 1.8 * (-v.z / .15); })), p, 0, .08, .01); add(cyl(.141, .143, .026, 40, true), flat('#ffffff', .5), 0, .099, .01).scale.z = 1.12; } },
  usher: { hair: 'flat', on(add) { add(cyl(.118, .122, .075, 36), cloth('#a81f2d'), .012, .158, .01, 0, 0, -.12); for (const y of [.126, .19]) add(ring(.121, .006), GOLD(), .012 + (y - .158) * .12, y, .01, Math.PI / 2, -.12); add(ball(.012), GOLD(), .017, .2, .01); add(ring(.128, .0035, Math.PI), flat('#15161b', .4), 0, .11, .002, 0, 0, Math.PI).scale.set(.96, 1.98, 1); } },
  // As high as the screen for whoever sits behind it. That is the joke.
  chimney: { hair: 'flat', tall: 1.22, on(add) { const k = flat('#121318', .45); add(BRIM('top', .12, .215, (v, t) => { v.y += Math.abs(v.x) * t * .14; }), k, 0, .075, .01); add(shape('chimney', () => turn([[.138, 0], [.134, .15], [.15, .7], [.19, 1.24], [.186, 1.25], [0, 1.25]], 1, 1.06, 40)), k, 0, .078, .01); add(cyl(.1405, .1405, .06, 40, true), flat('#c8232f', .6), 0, .11, .01).scale.z = 1.06; } },
  wizard: { hair: 'flat', tall: .32, on(add) { add(BRIM('wizard', .12, .26, (v, t, a) => { v.y += t * Math.sin(a * 3 + 1) * .018 - t * .02; }), stars(), 0, .078, .01); add(shape('wizcone', () => bend(new THREE.ConeGeometry(.145, .44, 36, 18).translate(0, .22, 0), v => { const t = Math.max(0, v.y / .44); v.z = v.z * 1.06 + t * t * .16; v.x += Math.sin(t * 9) * .012 * t; v.y -= t * t * t * .06; })), stars(), 0, .08, .01); add(cyl(.143, .15, .032, 40, true), GOLD(), 0, .1, .012).scale.z = 1.07; } },
  pirate: { hair: 'flat', on(add) { const k = cloth('#1a1a20', BOTH); add(DOME(.147, .86), k, 0, .07, .01); add(BRIM('pirate', .13, .27, (v, t, a) => { const s = .5 - .5 * Math.cos(a * 3); v.y += t * (.02 + (1 - s) * .13); const q = 1 - t * (1 - s) * .42; v.x *= q; v.z *= q; }), k, 0, .075, .01); add(shape('skull', () => new THREE.PlaneGeometry(.09, .09)), once('skull', () => mat(0xffffff, .7, 0, { transparent: true, map: canvasTex(128, 128, g => { g.strokeStyle = g.fillStyle = '#f4f0e4'; g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(18, 112); g.lineTo(110, 78); g.moveTo(110, 112); g.lineTo(18, 78); g.stroke(); g.beginPath(); g.arc(64, 48, 32, 0, 7); g.fill(); g.fillRect(48, 70, 32, 20); g.fillStyle = '#1a1a20'; g.beginPath(); g.arc(52, 50, 9, 0, 7); g.arc(76, 50, 9, 0, 7); g.fill(); g.fillRect(62, 64, 4, 9); }) })), 0, .148, -.188, -.22, Math.PI); } },
  helmet: { hair: 'flat', on(add) { const w = flat('#eceff3', .35, 0, BOTH); add(shape('shell', () => new THREE.SphereGeometry(.205, 40, 28, Math.PI * 1.5 + 1.1, Math.PI * 2 - 2.2, 0, 2.45)), w, 0, .03, .01); add(shape('visor', () => new THREE.SphereGeometry(.2, 40, 24, Math.PI * 1.5 - 1.12, 2.24, .28, 2.0)), once('visor', () => mat('#bfe0ff', .04, 0, { transparent: true, opacity: .2, depthWrite: false })), 0, .03, .01); add(shape('cheek', () => new THREE.SphereGeometry(.206, 40, 10, Math.PI * 1.5 - 1.15, 2.3, 0, .42)), w, 0, .03, .01); for (const s of [-1, 1]) add(cyl(.04, .046, .03, 24), flat('#e06a28', .5), s * .205, .03, .01, 0, 0, -s * Math.PI / 2); } },
  hood: { hair: 'under', on(add) { const s = cloth('#b8a07a', BOTH); add(HOOD(.168, .82, 2.5), s, 0, .012, .018); } },
  dino: { hair: 'under', tall: .06, on(add) { const s = cloth('#4f9d57', BOTH), g = cloth('#4f9d57'); add(HOOD(.168, .8, 2.5), s, 0, .012, .018); add(box(.2, .075, .2, .035), g, 0, .158, -.115, -.08); for (const x of [-1, 1]) { add(ball(.034), g, x * .066, .212, -.05); add(ball(.024), flat('#ffffff', .3), x * .068, .22, -.066); add(ball(.012), flat('#101014', .2), x * .07, .222, -.086); add(ball(.009), flat('#2c5f33'), x * .03, .185, -.206); }
    for (let i = 0; i < 7; i++) add(cone(.012, .032), flat('#fbf7ea', .4), -.078 + i * .026, .108, -.2, Math.PI); for (const x of [-1, 1]) for (let i = 0; i < 3; i++) add(cone(.011, .03), flat('#fbf7ea', .4), x * .09, .11, -.175 + i * .032, Math.PI); for (let i = 0; i < 3; i++) add(cone(.034, .075), flat('#f08a3c', .7), 0, .215 - i * i * .036, .055 + i * .062, .55 + i * .42).scale.x = .4; } },
  kernel: { hair: 'under', tall: .05, on(add) { add(kernels('hat', 46, (r, i) => { const a = i * 2.4, t = Math.sqrt((i + .5) / 46) * 1.3; return [Math.sin(a) * Math.sin(t) * .13, .05 + Math.cos(t) * .125, .012 + Math.cos(a) * Math.sin(t) * .14]; }, .042), flat('#fbe7a8', .8), 0, 0, 0); } },
  // No hat at all: a shaved head, with the sign of the wind from the neck to the forehead.
  gust: { hair: 'bare', on(add) { add(shape('windmark', () => { const pos = [], uv = [], idx = [], n = 40, m = 12; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const e = .4 + i / n * 2.5, l = (j / m - .5) * 1.0, r = .1262; pos.push(Math.sin(l) * r * H[0], Math.cos(l) * Math.sin(e) * r * H[1], -Math.cos(l) * Math.cos(e) * r * H[2]); uv.push(1 - j / m, i / n); if (i < n && j < m) { const k = i * (m + 1) + j, u = k + m + 1; idx.push(k, u, k + 1, k + 1, u, u + 1); } }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; }),
    once('windmark', () => mat(0xffffff, .75, 0, { transparent: true, map: canvasTex(256, 820, (g, w, h) => { g.strokeStyle = '#3f97d3'; g.lineCap = 'round'; g.lineWidth = 58; g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 650); g.stroke(); g.lineWidth = 32; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(128, 630); g.bezierCurveTo(128 + s * 6, 760, 128 + s * 100, 770, 128 + s * 96, 690); g.bezierCurveTo(128 + s * 92, 640, 128 + s * 48, 650, 128 + s * 54, 694); g.stroke(); } }) })), 0, 0, 0); } },
  hazmat: { hair: 'under', tall: .04, on(add) { const y = flat('#f0c22c', .62, 0, BOTH), rubber = flat('#2b2f37', .7); add(HOOD(.158, .66, 2.6), y, 0, .012, .018); add(shape('hoodrim', () => { const r = .158, l = []; for (let i = 0; i <= 9; i++) { const p = .3 + i / 9 * 2.05; l.push([Math.sin(.66) * Math.sin(p) * r * .98, Math.cos(p) * r * 1.14, -Math.cos(.66) * Math.sin(p) * r * 1.04]); } for (let i = 9; i >= 0; i--) l.push([-l[i][0], l[i][1], l[i][2]]); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map(p => new THREE.Vector3(...p)), true), 160, .009, 10, true); }), flat('#c99a17', .6), 0, .012, .018);
    // Half a mask, with a filter on either side.
    add(shape('respirator', () => bend(new THREE.SphereGeometry(.062, 32, 22).scale(1, .9, .86), v => { if (v.y > 0) v.x *= 1 - v.y * 7; })), rubber, 0, -.046, -.108); add(cyl(.02, .024, .022, 24), flat('#8d95a3', .4), 0, -.058, -.163, Math.PI / 2); for (const s of [-1, 1]) { add(cyl(.022, .026, .03, 24), rubber, s * .05, -.066, -.136, Math.PI / 2, 0, -s * .85); add(cyl(.036, .036, .022, 32), flat('#3aa79c', .55), s * .069, -.068, -.152, Math.PI / 2, 0, -s * .85); add(cyl(.029, .029, .026, 32), flat('#e9ecef', .6), s * .0695, -.068, -.1525, Math.PI / 2, 0, -s * .85); } } },
  ogre: { hair: 'bare', on(add, c, tint, own) { const m = flat(own, .8), dark = flat('#5f7030', .9);
    for (const s of [-1, 1]) { add(shape('leafear' + s, () => { const g = new THREE.SphereGeometry(1, 28, 18).scale(.095, .042, .017); return bend(g, v => { const t = Math.max(0, (v.x * s + .095) / .19); v.y = v.y * (1 - .35 * t) - t * t * .035; v.z += t * t * .03 - (1 - (v.y / .05) ** 2) * .004; }); }), m, s * .185, .035, .012, 0, s * .2, s * .22); add(shape('earin' + s, () => bend(new THREE.SphereGeometry(1, 24, 14).scale(.06, .022, .006), v => { const t = Math.max(0, (v.x * s + .06) / .12); v.y -= t * t * .02; v.z += t * t * .012; })), dark, s * .178, .034, -.006, 0, s * .2, s * .22); add(cone(.0085, .034), flat('#f3ead0', .45), s * .026, -.052, -.121, -.12, 0, 0); }
    add(shape('ogrenose', () => new THREE.SphereGeometry(.03, 24, 16).scale(1.25, .85, .95)), m, 0, -.012, -.126); add(kernels('tuft', 12, r => [(r() - .5) * .07, .148 + r() * .012, (r() - .5) * .08], .018), flat('#5e7a35', .95), 0, -.006, 0); } },
};

/* ---------------------------------------------------------------- Hair, beards, glasses */
function hairOn(add, look, under) {
  const m = flat(look.tint, .9); let k = look.hair; if (k === 'bald' || under === 'bare') return;
  if (under === 'under') { if (k === 'long') add(shape('locks', () => new THREE.CapsuleGeometry(.026, .16, 6, 12)), m, .088, -.12, -.045), add(shape('locks'), m, -.088, -.12, -.045); return; }
  if (k === 'buzz') { add(shape('buzz', () => bend(new THREE.SphereGeometry(1, 36, 18, 0, Math.PI * 2, 0, 1.5).rotateX(.42), v => { v.x *= .129 * H[0]; v.y *= .129 * H[1]; v.z *= .129 * H[2]; })), m, 0, 0, 0); return; }
  add(G.hair, m, 0, .014, .014, .42);
  if (k === 'nape') add(G.neck, m, 0, -.06, .09).scale.set(1.7, 1.5, .8);
  if (k === 'spiky' && !under) add(shape('spikes', () => { const l = []; for (let i = 0; i < 26; i++) { const a = i * 2.4, t = Math.sqrt((i + .3) / 26) * 1.15; l.push(new THREE.ConeGeometry(.03, .085, 8).translate(0, .165, 0).rotateX(t).rotateY(a).translate(0, 0, .02)); } return mergeGeometries(l).rotateX(.25); }), m, 0, .0, .0);
  if (k === 'curls') add(kernels(under ? 'curlslow' : 'curls', under ? 26 : 60, (r, i) => { const a = i * 2.4, t = under ? 1.35 + i / 26 * .5 : Math.sqrt((i + .5) / 60) * 1.75, f = Math.cos(a) < -.2 ? Math.min(t, .98) : t; return [Math.sin(a) * Math.sin(f) * .135, .03 + Math.cos(f) * .145, .022 + Math.cos(a) * Math.sin(f) * .135]; }, .042), m, 0, 0, 0);
  if (k === 'long') { add(shape('mane', () => bend(new THREE.CylinderGeometry(.126, .135, .3, 32, 8, true, -1.75, 3.5), v => { v.z *= 1.02; const t = .5 - v.y / .3; v.z += t * .02; v.x *= 1 + Math.sin(t * 3) * .06; })), flat(look.tint, .9, 0, BOTH), 0, -.1, .016); add(shape('manein', () => new THREE.SphereGeometry(.13, 24, 14, 0, Math.PI).scale(1, 1.35, .55)), m, 0, -.08, .05); }
  if (k === 'pony') { add(shape('tie', () => new THREE.TorusGeometry(.024, .01, 8, 18)), flat(look.color, .7), 0, .06, .158, .5); add(shape('ponytail', () => new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, .06, .13], [0, .06, .19], [0, -.02, .225], [0, -.14, .2], [0, -.22, .205]].map(p => new THREE.Vector3(...p))), 24, .031, 12)), m, 0, 0, 0); add(ball(.031), m, 0, -.22, .205); }
  if (k === 'bun') { add(ball(.062), m, 0, under ? .03 : .15, under ? .165 : .085); add(ring(.034, .01), flat(look.color, .7), 0, under ? .032 : .118, under ? .135 : .068, under ? 0 : 1); }
}
function beardOn(add, look) {
  if (look.beard === 'none') return; const m = flat(look.tint, .95);
  for (const s of [-1, 1]) add(pill(.0085, .032), m, s * .02, -.047, -.119, 0, s * .25, s * 1.25);
  if (look.beard !== 'moustache') { add(shape('beard', () => { const g = new THREE.SphereGeometry(.134, 32, 14, Math.PI - .15, Math.PI + .3, 2.12, Math.PI - 2.12).scale(...H); return g; }), flat(look.tint, .95, 0, BOTH), 0, -.004, .0); for (const s of [-1, 1]) add(pill(.011, .09), m, s * .108, -.045, -.022, 0, 0, s * .16); }
  if (look.beard === 'long') add(shape('longbeard', () => bend(new THREE.ConeGeometry(.085, .3, 24, 10).rotateX(Math.PI).scale(1, 1, .5), v => { v.z += Math.sin(v.x * 90) * .004; })), m, 0, -.225, -.135, .24);
}
const heart = () => shape('heart', () => { const s = new THREE.Shape(); s.moveTo(0, -.036); s.bezierCurveTo(-.062, .0, -.044, .046, 0, .02); s.bezierCurveTo(.044, .046, .062, .0, 0, -.036); return new THREE.ExtrudeGeometry(s, { depth: .006, bevelEnabled: true, bevelSize: .004, bevelThickness: .003, bevelSegments: 2 }); });
const GLASS = {
  none() {},
  '3d'(add) { const w = flat('#f3efe6', .7); add(G.rim, w, 0, .016, -.128); arms(add, w); add(G.lens, RED, -.056, .016, -.134, 0, Math.PI); add(G.lens, CYAN, .056, .016, -.134, 0, Math.PI); },
  round(add) { const g = GOLD(); arms(add, g, .5); for (const s of [-1, 1]) add(ring(.035, .0038), g, s * .047, .016, -.13); add(box(.022, .005, .005, .002), g, 0, .022, -.131); },
  shades(add) { const k = flat('#0b0c10', .12); arms(add, k); for (const s of [-1, 1]) add(box(.096, .056, .012, .012), k, s * .053, .012, -.13); add(box(.2, .012, .012, .004), k, 0, .038, -.13); },
  red(add) { const g = GOLD(), r = flat('#c23a2c', .1); arms(add, g, .5); for (const s of [-1, 1]) { add(shape('pilot' + s, () => bend(new THREE.CylinderGeometry(.043, .043, .007, 36).rotateX(Math.PI / 2), v => { v.y *= .78; if (v.y < 0) v.x -= s * v.y * .25; })), r, s * .051, .01, -.133); add(shape('pilotrim' + s, () => bend(new THREE.TorusGeometry(.043, .003, 8, 40), v => { v.y *= .78; if (v.y < 0) v.x -= s * v.y * .25; })), g, s * .051, .01, -.134); } add(box(.03, .005, .005, .002), g, 0, .024, -.134); },
  goggles(add) { const pane = (k, w, h, d) => shape(k, () => bend(new THREE.SphereGeometry(1, 48, 32), v => { const f = q => Math.sign(q) * Math.abs(q) ** .55; v.x = f(v.x) * w; v.y = f(v.y) * h; v.z = v.z * d + v.x * v.x * 3.6; })); add(pane('gogrim', .1, .043, .024), flat('#2b2f37', .7), 0, .02, -.124); add(pane('goglens', .086, .031, .026), flat('#8fd0c8', .08), 0, .02, -.1262); add(shape('strap', () => new THREE.CylinderGeometry(.142, .142, .035, 40, 1, true)), flat('#2a2d35', .8, 0, BOTH), 0, .022, .002); },
  hearts(add) { const p = flat('#ff4f93', .2); arms(add, p); for (const s of [-1, 1]) add(heart(), p, s * .053, .014, -.137); add(box(.03, .007, .007, .003), p, 0, .024, -.132); },
  mask(add) { add(shape('mask', () => HEAD(.1295, 1.24, .38)), flat('#17181d', .5), 0, 0, 0); },
  vr(add) { add(box(.21, .105, .085, .028), flat('#f2f3f5', .35), 0, .02, -.142); add(box(.18, .075, .01, .02), flat('#14161c', .12), 0, .02, -.183); add(shape('strap', () => new THREE.CylinderGeometry(.142, .142, .035, 40, 1, true)), flat('#2a2d35', .8, 0, BOTH), 0, .022, .002); },
};
const RED = new THREE.MeshBasicMaterial({ color: 0xe0303c }), CYAN = new THREE.MeshBasicMaterial({ color: 0x27c4e0 });
const arms = (add, m, k = 1) => { for (const s of [-1, 1]) { add(G.side, m, s * .119, .02, -.066).scale.y = k; add(box(.042, .02, .008, .003), m, s * .101, .02, -.13).scale.y = k; } };

/** What you see of yourself: your sleeve and your hand. */
export function ownArm(look) { const d = DRESS[look.outfit](look.color, SKIN[look.skin]), skin = d.skin || SKIN[look.skin]; return { sleeve: d.sleeve === 'skin' || d.bare?.includes('fore') ? skin : d.sleeve, hand: d.glove || skin }; }

/**
 * Builds { root, upper, head, arms, legs } plus what the walk needs to know: `away` hides in a chair,
 * `lap` shows in a chair, `stride` shortens the step under a long dress, `tall` is how far a hat sticks out above the head.
 */
export function figure(raw, welded = false) {
  const look = { ...raw, tint: HAIR_COLORS[raw.tint] }, d = DRESS[raw.outfit](raw.color, SKIN[raw.skin]), own = d.skin || SKIN[raw.skin], skin = flat(own, .8), hat = HAT[raw.hat], root = new THREE.Group(), upper = new THREE.Group(), away = [], bare = k => d.bare?.includes(k);
  const joint = (p, x, y, z) => { const k = new THREE.Group(); k.position.set(x, y, z); p.add(k); return k; };
  const add = (p, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); k.castShadow = !m.transparent; k.receiveShadow = true; p.add(k); return k; };
  add(upper, d.body ? shape('belly', () => turn(d.body.pts, d.body.sx, d.body.sz)) : G.body, d.top, 0, 1.12, 0); add(upper, G.throat, skin, 0, 1.5, 0);

  const head = joint(upper, 0, 1.64, 0); add(head, G.head, skin, 0, 0, 0); add(head, G.nose, skin, 0, -.022, -.124); for (const s of [-1, 1]) add(head, G.ear, skin, s * .112, -.005, .005);
  for (const s of [-1, 1]) { add(head, ball(.0175), flat('#fbfaf6', .25), s * .043, .018, -.0995); add(head, ball(.0095), flat('#2b1d14', .15), s * .042, .017, -.1125); add(head, pill(.0042, .03), flat(look.hair === 'bald' ? HAIR_COLORS.brown : look.tint, .95), s * .044, .05, -.111, 0, -s * .36, Math.PI / 2 - s * .1); }
  add(head, shape('smile', () => new THREE.TorusGeometry(.028, .0036, 8, 20, 1.9).rotateZ(-Math.PI / 2 - .95)), flat('#8e3b3a', .6), 0, -.043, -.1075, -.45);
  const into = g => (...a) => add(g, ...a);
  hairOn(into(head), look, hat?.hair); hat?.on(into(head), raw.color, look.tint, own);
  if (!['under', 'bare'].includes(hat?.hair) || raw.beard !== 'none') beardOn(into(head), look); GLASS[raw.glasses](into(head));

  const at = d.shoulder || .232;
  const limbs = [-1, 1].map(s => { const a = joint(upper, s * at, 1.355, 0), f = joint(a, 0, -.27, 0), m = d.arms || d.top; add(a, bare('arm') ? G.skinny : G.arm, bare('arm') ? skin : m, 0, 0, 0); add(f, G.fore, bare('fore') ? skin : m, 0, 0, 0).scale.setScalar(bare('fore') ? .84 : 1);
    add(f, d.glove ? G.glove : G.hand, d.glove ? flat(d.glove, .7) : skin, 0, 0, 0); if (d.wide) add(f, shape('wide', () => turn([[.098, -.22], [.103, -.215], [.078, -.1], [.056, .02], [.05, .03]])), d.wide, 0, 0, 0); a.rotation.z = s * .1; a.lower = f; return a; });
  const legs = [-1, 1].map(s => { const a = joint(root, s * .095, .88, 0), f = joint(a, 0, -.42, 0), m = d.legs || cloth('#27304a'); add(a, G.leg, m, 0, 0, 0); add(f, bare('shin') ? G.bare : G.shin, bare('shin') ? skin : m, 0, 0, 0); add(f, G.shoe, flat(d.shoe || '#e8e6e0', .5), 0, 0, 0); if (d.boot) { add(f, G.boot, flat(d.boot, .5), 0, 0, 0); } a.lower = f; return a; });

  let lap = null;
  if (d.skirt) {
    const [m, pts] = d.skirt, long = pts[0][1] < .2; away.push(add(root, shape('skirt' + raw.outfit, () => turn(pts, 1.13, .8, 44)), m, 0, 0, 0));
    lap = joint(root, 0, 0, 0); lap.visible = false; add(lap, box(.41, .2, .56, .075), m, 0, .875, -.2); if (long) add(lap, box(.41, .5, .17, .06), m, 0, .66, -.44);
  }
  d.on?.({ up: into(upper), back: (...a) => { const k = add(upper, ...a); away.push(k); return k; }, arm: (s, ...a) => add(limbs[(s + 1) / 2].lower, ...a), upper: (s, ...a) => add(limbs[(s + 1) / 2], ...a), leg: (s, part, ...a) => add(part === 'a' ? legs[(s + 1) / 2] : legs[(s + 1) / 2].lower, ...a) });
  root.add(upper); if (welded) weld(root, [upper, head, ...limbs, ...limbs.map(l => l.lower), ...legs, ...legs.map(l => l.lower), ...away, ...(lap ? [lap] : [])]);
  return { root, upper, head, arms: limbs, legs, away, lap, reach: at - .232, stride: d.skirt ? .34 : d.stride || 1, tall: hat?.tall || 0,
    sit(seated) { for (const k of away) k.visible = !seated; if (lap) lap.visible = seated; } };
}
