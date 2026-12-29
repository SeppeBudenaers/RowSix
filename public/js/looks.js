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
};
export const HAIRS = { short: 'Short', nape: 'Longer back', spiky: 'Spiky', curls: 'Curls', long: 'Long', pony: 'Ponytail', bun: 'Bun', buzz: 'Buzz cut', bald: 'Bald' };
export const BEARDS = { none: 'Clean', moustache: 'Moustache', beard: 'Beard', long: 'Long beard' };
export const HATS = { none: 'No hat', cap: 'Cap', beanie: 'Beanie', headphones: 'Headphones', party: 'Party hat', crown: 'Crown', cat: 'Cat ears', tophat: 'Top hat', chimney: 'Really tall top hat', fedora: 'Fedora', cowboy: 'Cowboy hat', usher: 'Usher cap', wizard: 'Wizard hat', pirate: 'Pirate hat', helmet: 'Space helmet', hood: 'Desert hood', dino: 'Dinosaur hood', kernel: 'Popcorn' };
export const GLASSES = { '3d': '3D glasses', none: 'None', round: 'Round', shades: 'Shades', hearts: 'Hearts', mask: 'Hero mask', vr: 'VR headset' };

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

/* ---------------------------------------------------------------- Outfits
 * top, arms, legs: materials. `on(f)` adds the rest to the figure. bare: 'arms', 'shins'. */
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
    f.up(cyl(.232, .232, .05, 32), flat('#6d5433'), 0, .985, 0).scale.set(1.0, 1, .67); f.up(box(.055, .06, .014, .004), GOLD(), 0, .985, -.158); f.up(shape('collar', () => new THREE.TorusGeometry(.088, .026, 10, 30, 5).rotateZ(Math.PI / 2 + .64).scale(1.2, 1, 1.5)), cloth('#b59a6d'), 0, 1.475, .005, Math.PI / 2 - .15); } }),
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
};

/* ---------------------------------------------------------------- Hair, beards, glasses */
function hairOn(add, look, under) {
  const m = flat(look.tint, .9); let k = look.hair; if (k === 'bald') return;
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
  hearts(add) { const p = flat('#ff4f93', .2); arms(add, p); for (const s of [-1, 1]) add(heart(), p, s * .053, .014, -.137); add(box(.03, .007, .007, .003), p, 0, .024, -.132); },
  mask(add) { add(shape('mask', () => HEAD(.1295, 1.24, .38)), flat('#17181d', .5), 0, 0, 0); },
  vr(add) { add(box(.21, .105, .085, .028), flat('#f2f3f5', .35), 0, .02, -.142); add(box(.18, .075, .01, .02), flat('#14161c', .12), 0, .02, -.183); add(shape('strap', () => new THREE.CylinderGeometry(.142, .142, .035, 40, 1, true)), flat('#2a2d35', .8, 0, BOTH), 0, .022, .002); },
};
const RED = new THREE.MeshBasicMaterial({ color: 0xe0303c }), CYAN = new THREE.MeshBasicMaterial({ color: 0x27c4e0 });
const arms = (add, m, k = 1) => { for (const s of [-1, 1]) { add(G.side, m, s * .119, .02, -.066).scale.y = k; add(box(.042, .02, .008, .003), m, s * .101, .02, -.13).scale.y = k; } };

/** What you see of yourself: your sleeve and your hand. */
export function ownArm(look) { const d = DRESS[look.outfit](look.color), skin = SKIN[look.skin]; return { sleeve: d.sleeve === 'skin' || d.bare?.includes('fore') ? skin : d.sleeve, hand: d.glove || skin }; }

/**
 * Builds { root, upper, head, arms, legs } plus what the walk needs to know: `away` hides in a chair,
 * `lap` shows in a chair, `stride` shortens the step under a long dress, `tall` is how far a hat sticks out above the head.
 */
export function figure(raw, welded = false) {
  const look = { ...raw, tint: HAIR_COLORS[raw.tint] }, d = DRESS[raw.outfit](raw.color), skin = flat(SKIN[raw.skin], .8), hat = HAT[raw.hat], root = new THREE.Group(), upper = new THREE.Group(), away = [], bare = k => d.bare?.includes(k);
  const joint = (p, x, y, z) => { const k = new THREE.Group(); k.position.set(x, y, z); p.add(k); return k; };
  const add = (p, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); k.castShadow = !m.transparent; k.receiveShadow = true; p.add(k); return k; };
  add(upper, G.body, d.top, 0, 1.12, 0); add(upper, G.throat, skin, 0, 1.5, 0);

  const head = joint(upper, 0, 1.64, 0); add(head, G.head, skin, 0, 0, 0); add(head, G.nose, skin, 0, -.022, -.124); for (const s of [-1, 1]) add(head, G.ear, skin, s * .112, -.005, .005);
  for (const s of [-1, 1]) { add(head, ball(.0175), flat('#fbfaf6', .25), s * .043, .018, -.0995); add(head, ball(.0095), flat('#2b1d14', .15), s * .042, .017, -.1125); add(head, pill(.0042, .03), flat(look.hair === 'bald' ? HAIR_COLORS.brown : look.tint, .95), s * .044, .05, -.111, 0, -s * .36, Math.PI / 2 - s * .1); }
  add(head, shape('smile', () => new THREE.TorusGeometry(.028, .0036, 8, 20, 1.9).rotateZ(-Math.PI / 2 - .95)), flat('#8e3b3a', .6), 0, -.043, -.1075, -.45);
  const into = g => (...a) => add(g, ...a);
  hairOn(into(head), look, hat?.hair); hat?.on(into(head), raw.color, look.tint);
  if (hat?.hair !== 'under' || raw.beard !== 'none') beardOn(into(head), look); GLASS[raw.glasses](into(head));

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
  return { root, upper, head, arms: limbs, legs, away, lap, reach: at - .232, stride: d.skirt ? .34 : 1, tall: hat?.tall || 0,
    sit(seated) { for (const k of away) k.visible = !seated; if (lap) lap.visible = seated; } };
}
