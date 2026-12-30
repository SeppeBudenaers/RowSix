// IMAX, The Palace and Starlite; Deck Nine is in starship.js. Each is built in its own coordinates: you enter at the
// origin and face -z, the screen hangs at the far end, the projector is above the door.
import * as THREE from 'three';
import { SHELL, SHY, LID, Builder, mat, mats, neon, glowMat, textTex, canvasTex, plane, halo, seatParts, strip, cushion, instanced, pieces, hung, movable, rand, luck } from './kit.js';
import { lamp } from './lamps.js';
import { GLOBE, globeUniforms, paintGlobe } from './globe.js';
import { station } from './items.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MODELS } from './garage.js';
import { carMaterial } from './cars.js';
import { voiceOf } from './audio.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const DOOR = { w: 2.2, h: 2.7 };

/** Everything that dims together with the house lights. */
class House {
  constructor() { this.mats = []; this.halos = []; }
  lamp(color, k = 5, floor = 0.02) { const m = neon(color, k); this.mats.push([m, m.color.clone(), floor]); return m; }
  halo(group, color, size, op, x, y, z) { const h = halo(color, size, op); h.position.set(x, y, z); group.add(h); this.halos.push([h, op]); }
  set(level, flicker = 1) {
    for (const [m, c, f] of this.mats) m.color.copy(c).multiplyScalar((f + (1 - f) * level) * flicker);
    for (const [h, op] of this.halos) h.material.opacity = op * level * flicker;
  }
}

/** Floor strip following a list of [z, y] points. */
export function ramp(b, material, x0, x1, profile) {
  for (let i = 0; i < profile.length - 1; i++) {
    const [za, ya] = profile[i], [zb, yb] = profile[i + 1], g = new THREE.BufferGeometry(), n = V(0, za - zb, ya - yb).normalize(); n.z *= -1;
    g.setAttribute('position', new THREE.Float32BufferAttribute([x0, ya, za, x1, ya, za, x1, yb, zb, x0, ya, za, x1, yb, zb, x0, yb, zb], 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([x0, -za, x1, -za, x1, -zb, x0, -za, x1, -zb, x0, -zb], 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill(n.toArray()).flat(), 3));
    b.geo(material, g);
  }
}

/** A wall with the door opening in the middle. z is its centre plane. */
export function doorWall(b, material, width, y0, y1, z, t = 0.28, solid = true) {
  const side = (width - DOOR.w) / 2;
  for (const s of [-1, 1]) b.box(material, side, y1 - y0, t, s * (DOOR.w / 2 + side / 2), y0, z, { solid });
  b.box(material, DOOR.w, y1 - DOOR.h, t, 0, DOOR.h, z);
  if (y0 < 0) b.box(material, DOOR.w, -y0 - .03, t, 0, y0, z);
}

/** What keeps you inside a hall at its sides: just behind the wall, so that hiding the wall does not let you walk away. */
const edge = (b, s, W, D) => b.solid(Math.min(s * (W / 2 + .3), s * (W / 2 + .5)), Math.max(s * (W / 2 + .3), s * (W / 2 + .5)), -D, 0);

/** A run of moulding: a 2D profile [x out from the wall, y] pulled along z. */
function moulding(b, material, points, x, y, z0, z1, side) {
  const s = new THREE.Shape(points.map(([a, c]) => new THREE.Vector2(a, c)));
  const g = new THREE.ExtrudeGeometry(s, { depth: z0 - z1, bevelEnabled: false }); if (side > 0) g.scale(-1, 1, 1), flip(g);
  b.geo(material, g, x, y, z1);
}
function flip(g) { // mirrored shapes need their triangles turned round
  const flat = g.index ? g.toNonIndexed() : g; for (const a of Object.values(flat.attributes)) for (let i = 0; i < a.count; i += 3) for (let k = 0; k < a.itemSize; k++) { const j = (i + 1) * a.itemSize + k, l = (i + 2) * a.itemSize + k, t = a.array[j]; a.array[j] = a.array[l]; a.array[l] = t; }
  g.setIndex(null); for (const k in flat.attributes) g.setAttribute(k, flat.attributes[k]);
}

export function room(name, W, D, screen, lens, extra) {
  const group = new THREE.Group(), b = new Builder(group), house = new House();
  const r = { name, group, house, W, D, screen, lens, props: {}, interact: [], seats: [], lamps: [], colliders: b.colliders, haze: 1, ...extra };
  return { r, b, group, house, piece: pieces(r, b, group, name + '-') };
}

const WELL = new THREE.MeshBasicMaterial({ color: 0x020203 });
/** Rows of seats, left and right of the aisle: each of them can be moved. `extra(row, side)` adds what belongs to a row. */
export function seating(r, piece, style, spots, m, pitch, extra, eye = 1.18) {
  const { arm, ...parts } = seatParts(style, pitch), rows = new Map(); spots.forEach((s, i) => { const k = `${s.row} ${Math.sign(s.x)}`; if (!rows.has(k)) rows.set(k, []); rows.get(k).push({ ...s, id: `${r.name}:${i}`, label: 'ABCDEFGHIJKLMN'[s.row] + s.col, eye, exit: { x: s.x, z: s.z - 0.74 } }); });
  for (const list of rows.values()) {
    const { row, y, z } = list[0], side = Math.sign(list[0].x), xs = list.map(s => s.x), lo = Math.min(...xs), hi = Math.max(...xs), letter = 'ABCDEFGHIJKLMN'[row];
    piece(`row-${letter.toLowerCase()}-${side < 0 ? 'left' : 'right'}`, `Row ${letter}, ${side < 0 ? 'left' : 'right'}`, (lo + hi) / 2, z, 0, () => {
      r.seats.push(...list); extra(row, side, y, z); const arms = Array.from({ length: list.length + 1 }, (_, i) => ({ x: lo + (i - .5) * pitch, y, z }));
      for (const [kit, at] of [[parts, list], [arm, arms]]) for (const k in kit) r.group.add(instanced(kit[k], k === 'well' ? WELL : m[k], at, k !== 'glow' && k !== 'well'));
    }, { y, on: 'floor' });
  }
}

/** Recessed ceiling spot: the light, its glowing lens and a trim ring. */
function downlight(r, b, x, y, z, color, power, opt = {}) {
  r.lamps.push(lamp(x, y - 0.03, z, color, power, { cone: [18, 44], reach: 13, ...opt }));
  b.geo(opt.lens || (r.lensMat ??= r.house.lamp(color, 9)), new THREE.CircleGeometry(.06, 16), x, y - .012, z, Math.PI / 2);
  b.geo(r.trimMat ??= mat(0x18181a, .5, .4), new THREE.TorusGeometry(.075, .014, 6, 20), x, y - .008, z, Math.PI / 2);
}

/** The way out, seen from inside: a frame around the doors and the green sign above it. */
export function exitFrame(r, b, material, edge) {
  const w = DOOR.w / 2, z = -.36; for (const s of [-1, 1]) b.box(material, .22, DOOR.h + .22, .13, s * (w + .11), 0, z); b.box(material, DOOR.w, .22, .13, 0, DOOR.h, z);
  if (edge) { for (const s of [-1, 1]) b.box(edge, .02, DOOR.h + .24, .02, s * (w + .23), 0, z - .055); b.box(edge, DOOR.w + .48, .02, .02, 0, DOOR.h + .23, z - .055); }
  const map = canvasTex(512, 200, (g, W, H) => { g.fillStyle = '#0a7d3c'; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '900 120px Urbanist'; g.textBaseline = 'middle'; g.fillText('exit', 215, 104); g.lineWidth = 17; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.beginPath(); g.arc(118, 44, 15, 0, 7); g.fill(); for (const l of [[[108, 74], [92, 120], [116, 142], [104, 176]], [[92, 120], [70, 146], [40, 146]], [[106, 80], [138, 96], [160, 86]], [[104, 78], [72, 84], [58, 108]]]) { g.beginPath(); l.forEach(p => g.lineTo(...p)); g.stroke(); } });
  const { pivot, inner } = hung(r.group, 0, DOOR.h + .47, z, Math.PI), k = new Builder(inner); r.exit = pivot; r.exitLight = new THREE.MeshBasicMaterial({ map }); k.box(mat(0x101114, .5), .6, .26, .07, 0, DOOR.h + .34, z + .02); k.flush(); inner.add(plane(r.exitLight, .56, .22, 0, DOOR.h + .47, z - .017, Math.PI));
  movable(r, r.name + '-exit', 'Exit sign', pivot, { egg: r.name !== 'drivein', on: 'wall', about: r.name === 'drivein' ? '' : 'Stand still and stare at it for a moment, and it means it.' });
}

function speaker(b, body, grille, x, y, z, ry, rx = 0.22) {
  const put = (m, g) => b.geo(m, g, x, y, z, rx, ry);
  put(body, new THREE.BoxGeometry(.5, .72, .34)); put(grille, new THREE.BoxGeometry(.44, .66, .03).translate(0, 0, .175));
}

export function booth(b, m, y, z = -0.32) {
  b.box(m.trim, 2.0, .9, .1, 0, y - .45, z - .03); b.box(mat(0x020203, .2), 1.7, .62, .12, 0, y - .31, z - .04);
}

/* ------------------------------------------------ IMAX */
export function imax() {
  const W = 24, D = 30.4, rows = 12, pitch = 1.3, rise = 0.42, z0 = -4.2, low = -rows * rise, top = 8.6;
  const step = (x, z) => {
    if (z > z0) return 0; const i = Math.floor((z0 - z) / pitch); if (i >= rows) return low;
    // Aisles have an extra half step, like any stadium stair.
    const aisle = Math.abs(x) < 1.02 || Math.abs(x) > 10.4; return -rise * (i + 1) + (aisle && (z0 - z) % pitch < .5 ? rise / 2 : 0);
  };
  const { r, b, group, house, piece } = room('imax', W, D, { w: 21, h: 11.8125, y: 1.5, z: -29.6 }, V(0, 6.5, -0.7), { floor: step, haze: .9 });
  const blue = 0x2f6bff, led = house.lamp(blue, 5, .3), thin = neon(blue, 1.7);
  const m = { wall: mats.fabric(0x363b4c, 1.2), carpet: mats.carpet(0x30364a, 0x5a6fb0, .12), cloth: mats.upholstery(0x5a5f6c), frame: mat(0x101114, .55), metal: mat(0x2a2c30, .35, .8), trim: mats.metal(0x2b2d33, .4), ceiling: mats.ceiling(0x2a2c33) };
  // Stands.
  const stands = piece.open('stands', 'Stands', 0, 0, 0, SHY); b.box(m.carpet, W, .3, -z0, 0, -.3, z0 / 2);
  const nose = [];
  for (let i = 0; i < rows; i++) {
    const zc = z0 - i * pitch - pitch / 2, y = -rise * (i + 1); b.box(m.carpet, W, .7, pitch, 0, y - .7, zc);
    for (const [x, w] of [[0, 2.04], [-11.2, 1.6], [11.2, 1.6]]) { b.box(m.carpet, w, rise / 2, .5, x, y, z0 - i * pitch - .25); for (const [dy, dz] of [[rise / 2, .5], [0, pitch]]) nose.push({ x, y: y + dy + .004, z: z0 - i * pitch - dz + .012, w }); }
  }
  for (const n of nose) b.box(thin, n.w - .1, .008, .02, n.x, n.y, n.z);
  b.box(m.carpet, W, .3, D + z0 - rows * pitch, 0, low - .3, (z0 - rows * pitch - D) / 2); stands();
  // Rows of seats.
  const spots = [];
  for (let i = 0; i < rows; i++) {
    const z = z0 - i * pitch - .48, y = -rise * (i + 1);
    for (const s of [-1, 1]) { for (let k = 0; k < 13; k++) spots.push({ x: s * (1.46 + k * .7), y, z, row: i, col: s < 0 ? 13 - k : 14 + k }); }
  }
  spots.sort((a, c) => a.row - c.row || a.col - c.col); seating(r, piece, 'modern', spots, m, .7, (row, s, y, z) => b.solid(s < 0 ? -10.35 : 1.08, s < 0 ? -1.08 : 10.35, z - .3, z + .4, y, y + 1.2));
  // Shell.
  for (const s of [-1, 1]) {
    // What keeps you inside stays, also when the wall itself is hidden or somewhere else.
    edge(b, s, W, D); const w = s < 0 ? 'left' : 'right', wall = piece.open('wall-' + w, `Wall, ${w}`, s * (W / 2 + .15), -D / 2, 0, SHELL); b.solid(s * (W / 2 + .15) - .15, s * (W / 2 + .15) + .15, -D, 0, low, top);
    b.box(m.wall, .3, top - low, D, s * (W / 2 + .15), low, -D / 2);
    // A line of light follows the stands down to the screen.
    const run = rows * pitch, x = s * (W / 2 - .05), line = [[-.3, 1.4], [z0, 1.4], [z0 - run, 1.4 - rows * rise], [-D + .95, 1.4 - rows * rise]];
    strip(b, m.trim, line, x, .1, .16); strip(b, led, line, x - s * .055, .03, .035);
    for (let i = 0; i < 5; i++) r.lamps.push(lamp(s * 11.4, 1.3 - i * 1.05, -3 - i * 4.4, blue, 1.7, { reach: 5, kind: 'accent' }));
    for (let i = 0; i < 6; i++) r.lamps.push(lamp(s * 11, 8.3, -2.6 - i * 4.4, 0xffd9b0, 16, { to: [s * 12, 2, -2.6 - i * 4.4], cone: [16, 40], reach: 14 })); wall();
    for (let i = 0; i < 6; i++) piece(`speaker-${i + 1}-${s < 0 ? 'left' : 'right'}`, 'Wall speaker', s * W / 2, -4 - i * 4.2, -s * Math.PI / 2, () => speaker(b, m.frame, m.metal, s * (W / 2 - .26), 6.75 - i * .1, -4 - i * 4.2, -s * Math.PI / 2), { y: 6.75 - i * .1, on: 'wall' });
    // Outline lettering across the wall.
    const sign = canvasTex(2048, 640, g => { g.font = '800 500px Urbanist'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '26px'; g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.strokeText('IMAX', 1024, 340); });
    const mm = new THREE.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false }); mm.color.setHex(0x5b8cff).multiplyScalar(3.4); house.mats.push([mm, mm.color.clone(), .05]);
    piece(`letters-${s < 0 ? 'left' : 'right'}`, 'IMAX letters', s * W / 2, -13.6, -s * Math.PI / 2, () => { group.add(plane(mm, 9.6, 3, s * (W / 2 - .03), 3.7, -13.6, -s * Math.PI / 2)); r.lamps.push(lamp(s * 10.4, 3.7, -13.6, 0x4a7dff, 5, { reach: 9 })); }, { y: 3.7, on: 'wall' });
  }
  exitFrame(r, b, m.trim, led); const back = piece.open('wall-back', 'Wall with the doors', 0, -.16, 0, SHELL); doorWall(b, m.wall, W, -.7, top, -.16); b.box(m.wall, W, .3, .0 + .3, 0, top - .31, -.17); back();
  piece('wall-screen', 'Wall behind the screen', 0, -D - .15, 0, () => b.box(mat(0x050506, 1), W, top - low, .3, 0, low, -D - .15), SHELL); b.solid(-W / 2, W / 2, -D - .3, -D, low, top); b.solid(-W / 2, W / 2, -D, -29.1);
  const lid = piece.open('ceiling', 'Ceiling', 0, -D / 2, 0, LID); b.box(m.ceiling, W, .3, D, 0, top, -D / 2);
  for (let i = 0; i < 5; i++) for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) (i + (x > 0)) % 1 === 0 && (Math.abs(x) !== 5.4 || i % 2 === 0) && downlight(r, b, x, top, -2 - i * 4.6, 0xffe3c2, 62 + i * 22, { cone: [16, 42], reach: 22 }); lid();
  // Black masking, a low stage lip and the grey wash of an empty screen.
  piece('masking', 'Black edges of the screen', 0, -29.4, 0, () => { for (const s of [-1, 1]) b.box(m.frame, 1.3, 12.6, .2, s * 11.3, low, -29.55); b.box(m.frame, W, .5, .5, 0, low, -29.4).box(led, 20.6, .025, .03, 0, low + .5, -29.13); }, SHELL);
  booth(b, m, 6.5);
  // Balustrade along the back row, with a gap for the stairs.
  for (const s of [-1, 1]) piece(`railing-${s < 0 ? 'left' : 'right'}`, 'Railing', s * 5.75, z0 + .12, 0, () => { b.box(m.trim, 9.1, .05, .06, s * 5.75, .98, z0 + .12, { round: .02 }); for (let i = 0; i < 6; i++) b.box(m.trim, .04, .98, .04, s * (1.25 + i * 1.8), 0, z0 + .12); b.solid(s < 0 ? -10.3 : 1.2, s < 0 ? -1.2 : 10.3, z0 + .06, z0 + .18, 0, 1); }, { on: 'floor' });
  b.flush();
  r.update = (dt, t, c) => house.set(c.house);
  r.level = (kind, h) => kind === 'accent' ? .3 + .7 * h : h; r.key = 1.9; r.envAt = [0, 1.5, -13];
  return r;
}

/* ------------------------------------------------ The Palace */
export function palace() {
  const W = 16, D = 27, top = 8, low = -2.4, slope = z => z > -4 ? 0 : z > -21 ? -2.4 * (-4 - z) / 17 : z > -24.2 ? -2.4 : -1.5;
  const { r, b, group, house, piece } = room('palace', W, D, { w: 12.4, h: 6.975, y: 2.39, z: -26.2 }, V(0, 5.95, -0.7), { floor: (x, z) => slope(z) });
  const gold = mats.metal(0xb98235, .3), m = { floor: mats.carpet(0x4a0b12, 0x8a2a24, .12), wall: mats.damask(0x4a0c14, 0x7c2526, .45), wood: mats.wood(0x4a2413), cloth: mats.velvet(0x7c0d18), frame: mats.wood(0x2c150b), metal: gold, trim: gold, ceiling: mats.plaster(0xc9b592) };
  const bulb = house.lamp(0xffc98a, 12), aisle = neon(0xffa03c, 1.6), velvet = mats.velvet(0x860b18); velvet.side = THREE.DoubleSide;
  piece('floor', 'Floor', 0, 0, 0, () => ramp(b, m.floor, -W / 2, W / 2, [[0, 0], [-4, 0], [-21, low], [-24.2, low]]), SHY);
  piece('stage', 'Stage', 0, -(24.2 + D) / 2, 0, () => b.box(m.wood, W, -1.5 - low, D - 24.2, 0, low, -(24.2 + D) / 2).box(gold, W, .06, .08, 0, -1.55, -24.18), SHELL);
  for (const s of [-1, 1]) {
    const X = s * W / 2, x = s * (W / 2 - .02);
    edge(b, s, W, D); const side = s < 0 ? 'left' : 'right', wall = piece.open('wall-' + side, `Wall, ${side}`, s * (W / 2 + .15), -D / 2, 0, SHELL); b.solid(s * (W / 2 + .15) - .15, s * (W / 2 + .15) + .15, -D, 0, low, top);
    b.box(m.wall, .3, top - low, D, s * (W / 2 + .15), low, -D / 2);
    // Panelling follows the slope of the floor.
    const follow = h => [[-.3, h], [-4, h], [-21, low + h], [-24.2, low + h]];
    strip(b, m.wood, follow(.46), x - s * .02, .07, 1.12); strip(b, gold, follow(1.055), x - s * .03, .13, .07); strip(b, m.wood, follow(.07), x - s * .04, .1, .16);
    // Cornice with a hidden strip of light washing the ceiling.
    moulding(b, m.ceiling, [[0, 0], [.1, 0], [.12, .12], [.3, .22], [.34, .4], [.55, .5], [.55, .62], [0, .62]], X, 6.9, -.32, -24, s); moulding(b, gold, [[0, 0], [.06, .02], [.08, .09], [0, .12]], X, 6.74, -.32, -24, s);
    b.box(bulb, .04, .02, 23, s * (W / 2 - .3), 7.54, -12.3); wall();
    for (let i = 0; i < 5; i++) {
      const z = -2.2 - i * 4.7;
      // Fluted pilaster.
      const pilaster = piece.open(`pilaster-${i + 1}-${side}`, `Pilaster ${i + 1}, ${side}`, X, z, -s * Math.PI / 2, { on: 'wall', y: 2.9 }); b.box(m.ceiling, .16, 8.1, .74, X - s * .08, low, z); for (let f = -2; f <= 2; f++) b.geo(m.ceiling, new THREE.CylinderGeometry(.052, .052, 5.1, 10), X - s * .16, 3.35, z + f * .13);
      b.box(gold, .3, .16, .9, X - s * .15, 5.95, z).box(gold, .24, .5, .8, X - s * .12, 6.2, z).box(gold, .26, .22, .84, X - s * .13, .66, z);
      for (const k of [-1, 1]) b.geo(gold, new THREE.TorusGeometry(.13, .05, 8, 20), X - s * .22, 6.42, z + k * .3, 0, Math.PI / 2); pilaster();
      if (i < 4) {
        const zz = z - 2.35, cx = X - s * .06, close = piece.open(`niche-${i + 1}-${s < 0 ? 'left' : 'right'}`, 'Arch with candles', X, zz, -s * Math.PI / 2, { y: 2.9, on: 'wall' });
        // Arched niche: frame, dark mirror-like panel and a pair of candle lamps.
        const arch = (R, k) => { const q = new THREE.Shape(); q.moveTo(-R, 0); q.lineTo(-R, 2.6); q.absarc(0, 2.6, R, Math.PI, 0, true); q.lineTo(R, 0); q.closePath(); return new THREE.ExtrudeGeometry(q, { depth: k, bevelEnabled: true, bevelSize: .03, bevelThickness: .03, bevelSegments: 3, curveSegments: 28 }); };
        const ringShape = new THREE.Shape(); ringShape.moveTo(-1.3, 0); ringShape.lineTo(-1.3, 2.6); ringShape.absarc(0, 2.6, 1.3, Math.PI, 0, true); ringShape.lineTo(1.3, 0); ringShape.closePath();
        const hole = new THREE.Path(); hole.moveTo(-1.12, .16); hole.lineTo(-1.12, 2.6); hole.absarc(0, 2.6, 1.12, Math.PI, 0, true); hole.lineTo(1.12, .16); hole.closePath(); ringShape.holes.push(hole);
        b.geo(gold, new THREE.ExtrudeGeometry(ringShape, { depth: .05, bevelEnabled: true, bevelSize: .035, bevelThickness: .035, bevelSegments: 3, curveSegments: 28 }), cx, 1.55, zz, 0, -s * Math.PI / 2);
        b.geo(m.palePanel ??= mats.velvet(0x5b0a14), arch(1.1, .01), X - s * .01, 1.6, zz, 0, -s * Math.PI / 2);
        b.geo(gold, new THREE.SphereGeometry(.16, 18, 12), X - s * .12, 2.9, zz, 0, 0, 0, [.5, 1.5, 1]);
        for (const k of [-1, 1]) {
          b.geo(gold, new THREE.TorusGeometry(.17, .018, 8, 16, Math.PI), X - s * .22, 2.86, zz + k * .17, Math.PI, Math.PI / 2); b.cyl(gold, .05, .025, .06, X - s * .22, 2.86, zz + k * .34, { seg: 14 }).cyl(m.ceiling, .018, .018, .16, X - s * .22, 2.92, zz + k * .34, { seg: 10 });
          b.geo(bulb, new THREE.SphereGeometry(.026, 10, 10), X - s * .22, 3.12, zz + k * .34, 0, 0, 0, [1, 1.9, 1]);
        }
        house.halo(group, 0xff9a40, 1.5, .5, X - s * .3, 3.12, zz);
        r.lamps.push(lamp(X - s * .42, 3.2, zz, 0xffa552, 5.5, { reach: 7 })); close();
      }
      r.lamps.push(lamp(X - s * .55, 7.35, z, 0xffbd78, 3.4, { reach: 6 }));
    }
    // Royal boxes beside the stage.
    for (const y of [0.5, 3.5]) {
      const close = piece.open(`box-${y < 1 ? 'low' : 'high'}-${s < 0 ? 'left' : 'right'}`, 'Royal box', X, -22.4, -s * Math.PI / 2, { y: y + 1, on: 'wall' });
      const prof = [[0, 0], [.5, .05], [.95, .3], [1.25, .62], [1.36, .72], [1.36, 1.0], [1.44, 1.02], [1.44, 1.14], [1.3, 1.16]].map(p => new THREE.Vector2(...p));
      b.geo(m.ceiling, new THREE.LatheGeometry(prof, 40, s > 0 ? Math.PI : 0, Math.PI), X, y, -22.4); b.geo(gold, new THREE.TorusGeometry(1.42, .05, 8, 40, Math.PI), X, y + .86, -22.4, Math.PI / 2, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      b.geo(velvet, new THREE.TorusGeometry(1.38, .075, 8, 40, Math.PI), X, y + 1.18, -22.4, Math.PI / 2, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      b.box(mat(0x0b0406, 1), .03, 2, 2.3, X - s * .01, y + 1.05, -22.4); const d = drape(1.1, 1.9, 6, .06);
      for (const k of [-1, 1]) b.geo(velvet, d, X - s * .1, y + 2, -22.4 + k * .8, 0, -s * Math.PI / 2);
      r.lamps.push(lamp(X - s * .5, y + 2.5, -22.4, 0xffa050, 2.4, { reach: 4 })); close();
    }
  }
  // The panelling goes on around the back, up to a gilded door frame.
  exitFrame(r, b, gold); const back = piece.open('wall-back', 'Wall with the doors', 0, -.16, 0, SHELL); for (const s of [-1, 1]) { const w = W / 2 - DOOR.w / 2 - .22, x = s * (W / 2 - w / 2); b.box(m.wood, w, 1.02, .07, x, 0, -.335).box(gold, w, .07, .13, x, 1.02, -.36).box(m.wood, w, .15, .1, x, 0, -.35); for (const k of [2.6, 5.4]) r.lamps.push(lamp(s * k, 3.3, -1, 0xffa552, 2.6, { reach: 5 })); }
  doorWall(b, m.wall, W, -.6, top, -.16); back(); piece('wall-screen', 'Wall behind the screen', 0, -D - .15, 0, () => b.box(mat(0x080304, 1), W, top - low, .3, 0, low, -D - .15), SHELL); b.solid(-W / 2, W / 2, -D - .3, -D, low, top); b.solid(-W / 2, W / 2, -D, -25.95);
  // Coffered ceiling with a shallow dome.
  const lid = piece.open('ceiling', 'Ceiling', 0, -D / 2, 0, LID);
  b.box(m.ceiling, W, .3, D, 0, top, -D / 2);
  for (let i = 0; i < 6; i++) { const z = -2.2 - i * 4.7; b.box(m.ceiling, W, .34, .5, 0, top - .34, z).box(gold, W, .05, .56, 0, top - .39, z); }
  for (const x of [-5, 5]) b.box(m.ceiling, .5, .34, 24, x, top - .34, -12.2).box(gold, .56, .05, 24, x, top - .385, -12.2);
  b.geo(gold, new THREE.TorusGeometry(2.05, .1, 10, 64), 0, top - .06, -9.25, Math.PI / 2); b.geo(m.dome ??= mats.plaster(0xe2cfa6), new THREE.CircleGeometry(2, 48), 0, top - .03, -9.25, Math.PI / 2); lid();
  // Chandelier: tiers of candles over strings of crystal.
  const hung = piece.open('chandelier', 'Chandelier', 0, -9.25, 0, { y: 6.4, on: 'air' }), cz = -9.25, crystal = new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: .03, metalness: .1, emissive: 0xffb060, emissiveIntensity: .35 }), beads = [];
  b.cyl(gold, .02, .02, 1.3, 0, 6.7, cz); b.geo(gold, new THREE.SphereGeometry(.14, 18, 14), 0, 6.62, cz);
  for (const [R, y, n] of [[1.3, 6.1, 18], [.85, 6.42, 12], [.45, 6.7, 8]]) {
    b.geo(gold, new THREE.TorusGeometry(R, .028, 8, 48), 0, y, cz, Math.PI / 2);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * R, z = cz + Math.sin(a) * R; b.cyl(m.ceiling, .016, .016, .13, x, y + .02, z, { seg: 8 }); b.geo(bulb, new THREE.SphereGeometry(.022, 8, 8), x, y + .19, z, 0, 0, 0, [1, 1.9, 1]);
      for (let k = 0; k < 6; k++) beads.push({ x: x * (1 - k * .03), y: y - .06 - k * .055, z: cz + (z - cz) * (1 - k * .03), s: k === 5 ? 1.6 : 1, ry: i }); for (let k = 1; k < 8; k++) beads.push({ x: x * (1 - k / 8), y: y - .02 - Math.sin(k / 8 * Math.PI) * .22 + k * .02, z: cz + (z - cz) * (1 - k / 8), s: .8, ry: k }); }
  }
  group.add(instanced(new THREE.OctahedronGeometry(.02), crystal, beads, false)); house.halo(group, 0xffb060, 4.5, .35, 0, 6.4, cz);
  r.lamps.push(lamp(0, 6.2, cz, 0xffb870, 46, { reach: 17 }), lamp(0, 6.9, cz, 0xffc88a, 7, { reach: 4 })); hung();
  // Proscenium.
  for (const s of [-1, 1]) {
    const pillar = piece.open(`column-${s < 0 ? 'left' : 'right'}`, `Column at the stage, ${s < 0 ? 'left' : 'right'}`, s * 7.05, -24.9, 0, { ...SHELL, y: -1.5 }); b.cyl(m.ceiling, .4, .44, 6.5, s * 7.05, -.75, -24.9, { seg: 32 }).cyl(gold, .56, .62, .22, s * 7.05, -1.5, -24.9, { seg: 32 }).cyl(gold, .5, .56, .3, s * 7.05, -1.28, -24.9, { seg: 32 }).cyl(gold, .46, .5, .22, s * 7.05, -.98, -24.9, { seg: 32 }).cyl(gold, .62, .42, .6, s * 7.05, 5.7, -24.9, { seg: 32 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.cyl(m.ceiling, .05, .055, 6.4, s * 7.05 + Math.cos(a) * .4, -.74, -24.9 + Math.sin(a) * .4, { seg: 8 }); } pillar();
  }
  const arch = piece.open('stage-arch', 'Arch over the stage', 0, -24.9, 0, { ...SHELL, y: 6.3 }); b.box(m.ceiling, 15.9, .5, .9, 0, 6.3, -24.9).box(gold, 15.9, .1, 1, 0, 6.3, -24.9).box(gold, 15.9, .1, 1.04, 0, 6.8, -24.9).box(m.wall, 15.9, 1.2, .3, 0, 6.9, -24.95);
  for (let i = 0; i < 40; i++) b.box(gold, .2, .14, .1, -7.8 + i * .4, 6.52, -24.42);
  const shield = new THREE.Shape(); shield.moveTo(0, -.7); shield.bezierCurveTo(.7, -.4, .8, .1, .62, .6); shield.quadraticCurveTo(.3, .5, 0, .72); shield.quadraticCurveTo(-.3, .5, -.62, .6); shield.bezierCurveTo(-.8, .1, -.7, -.4, 0, -.7);
  b.geo(gold, new THREE.ExtrudeGeometry(shield, { depth: .12, bevelSize: .08, bevelThickness: .08, bevelSegments: 5 }), 0, 6.75, -24.45); arch();
  const foot = piece.open('footlights', 'Footlights', 0, -24.36, 0, { ...SHELL, y: -1.42 });
  for (let i = 0; i < 15; i++) b.geo(bulb, new THREE.SphereGeometry(.045, 10, 8), -6.3 + i * .9, -1.42, -24.36);
  for (const x of [-4.5, 0, 4.5]) r.lamps.push(lamp(x, -1.2, -24.4, 0xffa45a, 4, { reach: 7, to: [x, 3, -25.8], cone: [30, 75] })); foot();
  piece('valance', 'Velvet over the screen', 0, -25.15, 0, () => b.geo(velvet, drape(14.4, 1.3, 30, .13), 0, 5.75, -25.15), { ...SHELL, y: 5.75 });
  // Seats.
  const spots = [];
  for (let i = 0; i < 8; i++) { const z = -6.2 - i * 1.85, y = slope(z); for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) spots.push({ x: s * (1.42 + k * .64), y, z, row: i, col: s < 0 ? 9 - k : 10 + k }); } }
  spots.sort((a, c) => a.row - c.row || a.col - c.col); seating(r, piece, 'velvet', spots, m, .64, (row, s, y, z) => { b.solid(s < 0 ? -6.95 : 1.05, s < 0 ? -1.05 : 6.95, z - .3, z + .42, y, y + 1.2); b.box(aisle, .012, .035, .16, s * 1.068, y + .16, z + .06); });
  booth(b, m, 5.95); b.flush();
  const curtains = [-1, 1].map(s => { const g = drape(6.8, 8.1, 17, .15); g.translate(-s * 3.4, 0, 0); const c = new THREE.Mesh(g, velvet); c.position.set(s * 6.8, 2.5, -25.6); c.receiveShadow = c.castShadow = true; group.add(c); return c; });
  let open = 0;
  r.update = (dt, t, c) => { open += ((c.show ? 1 : 0) - open) * Math.min(1, dt * .9); curtains.forEach(k => { k.scale.x = 1 - open * .9; k.scale.z = 1 + open * .8; }); house.set(c.house); };
  r.level = (kind, h) => h; r.key = 1; r.envAt = [0, 2, -11];
  return r;
}

function drape(w, h, folds, depth) {
  const g = new THREE.PlaneGeometry(w, h, folds * 10, 6), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w + .5, a = u * folds * Math.PI * 2 + Math.sin(u * 21) * .7, k = 1.1 - p.getY(i) / h * .35;
    p.setZ(i, (Math.sin(a) + Math.sin(a * 2 + 1) * .22) * depth * k + Math.sin(u * 9) * depth * .4); uv.setXY(i, u * w * 1.5, p.getY(i));
  }
  g.computeVertexNormals(); return g;
}

/* ------------------------------------------------ Starlite Drive-In */
/** What can stand on a parking place, as people read it. The first five are in garage.js. */
export const NO_CAR = 'empty', CARS = { comet: 'Convertible', hauler: 'Truck', ranger: 'Family wagon', roadie: 'Van', minnow: 'Sports car', [NO_CAR]: 'No car' }, CAR_ORDER = Object.keys(CARS);
export function drivein() {
  const W = 34, D = 47, { r, b, group, house, piece } = room('drivein', W, D, { w: 20, h: 11.25, y: 8.1, z: -44 }, V(0, 4.6, -1.05), { floor: () => 0, outdoors: true, hard: true, haze: .5 });
  const stucco = mats.plaster(0xb8a88e), wood = mats.wood(0x5a4028), steel = mats.metal(0x8d9299, .42), white = mat(0xe2dccf, .55), pink = house.lamp(0xff3585, 6, .55), teal = house.lamp(0x2fe0cc, 5, .55), warm = house.lamp(0xffbe6a, 8, .3);
  r.wet = mats.asphalt(); piece('grass', 'Grass', 0, -60.3, 0, () => b.box(mats.grass(), 160, .1, 120, 0, -.2, -60.3), SHY); piece('asphalt', 'Asphalt', 0, -D / 2, 0, () => b.box(r.wet, W - .4, .1, D - 6, 0, -.1, -D / 2 + 3 - .02), SHY);
  const line = mat(0xb9b39c, .85); piece('lines', 'Lines between the cars', 0, -21, 0, () => { for (const z of [-13, -21, -29]) for (let i = -2; i <= 2; i++) b.box(line, .1, .006, 5, i * 6.5, .001, z); }, SHY);
  exitFrame(r, b, white); const front = piece.open('wall-back', 'Wall with the doors', 0, -.16, 0, SHELL); doorWall(b, stucco, W, 0, 7, -.16); b.box(white, W + .2, .28, .7, 0, 6.95, -.35).box(white, 4.4, .16, 1.5, 0, 2.95, -.95).box(teal, 4.42, .05, .03, 0, 3.0, -1.71);
  b.box(stucco, 3.2, 1.6, .5, 0, 3.75, -.5).box(mat(0x030303, .2), 1.4, .62, .1, 0, 4.3, -.78); front();
  for (const s of [-1, 1]) { edge(b, s, W, D); const side = s < 0 ? 'left' : 'right'; piece('fence-' + side, `Fence, ${side}`, s * (W / 2 + .1), -D / 2, 0, () => { b.box(wood, .12, 2.3, D, s * (W / 2 + .1), 0, -D / 2, { solid: true }); for (let i = 0; i < 16; i++) b.box(wood, .14, 2.45, .14, s * (W / 2 - .02), 0, -1 - i * 3); }, SHELL); }
  piece('fence-back', 'Fence behind the screen', 0, -D, 0, () => b.box(wood, W, 2.3, .12, 0, 0, -D, { solid: true }), SHELL); b.solid(-W / 2, W / 2, -D - .2, -D);
  // Screen tower on a lattice of steel.
  b.solid(-10.8, 10.8, -45, -43.6); const tower = piece.open('screen-tower', 'Frame of the screen', 0, -44.3, 0, SHELL); b.box(mat(0x0b0b0d, 1), 21.2, 12.4, .4, 0, 1.9, -44.3);
  for (const x of [-9.6, -4.8, 0, 4.8, 9.6]) { b.box(steel, .26, 14.2, .26, x, 0, -44.75).box(steel, .2, 10.4, .2, x, 0, -46.6, { rx: .32 }); if (x < 9) b.geo(steel, new THREE.CylinderGeometry(.05, .05, 5.1, 8), x + 2.4, 1, -44.7, 0, 0, 1.25); }
  b.box(white, 21.6, .26, .8, 0, 14.25, -44.2).box(white, .26, 12.7, .8, -10.7, 1.75, -44.2).box(white, .26, 12.7, .8, 10.7, 1.75, -44.2).box(white, 21.6, .22, .8, 0, 1.6, -44.2);
  tower();
  // Neon.
  piece('neon-lines', 'Neon lines', 0, -.36, 0, () => b.box(pink, W - 1, .045, .045, 0, 6.6, -.36).box(teal, W - 1, .045, .045, 0, 6.42, -.36), { ...SHELL, y: 6.5 });
  const sm = new THREE.MeshBasicMaterial({ map: textTex('Starlite', '400 190px Yellowtail', '#ffffff'), transparent: true, side: THREE.DoubleSide, depthWrite: false }); sm.color.setHex(0xff3f92).multiplyScalar(5); house.mats.push([sm, sm.color.clone(), .5]);
  piece('sign', 'Starlite sign', -9.5, -.3, Math.PI, () => { group.add(plane(sm, 8.5, 2.1, -9.5, 5.1, -.36, Math.PI)); for (const x of [-15, -9.5, -4.5]) r.lamps.push(lamp(x, 5.6, -1.6, 0xff4a94, 12, { reach: 12, kind: 'accent' })); }, { y: 5.1, on: 'wall' }); for (const x of [5, 15]) r.lamps.push(lamp(x, 6.2, -1.4, 0x3fdccb, 6, { reach: 10, kind: 'accent' }));
  // Snack bar: chrome diner front with a striped awning.
  const stripe = new THREE.MeshStandardMaterial({ map: canvasTex(512, 32, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#efe6d4' : '#b32031'; g.fillRect(i * 32, 0, 32, 32); } }), side: THREE.DoubleSide, roughness: .85 });
  const bar = piece.open('snack-bar', 'Snack bar', 10.5, -1.5, Math.PI, { on: 'floor' });
  b.box(mat(0x4b9e95, .35), 5, 1.0, 1.2, 10.5, 0, -1.5, { solid: true, round: .05 }).box(steel, 5.2, .06, 1.4, 10.5, 1, -1.5).box(mat(0x2a1a12, .8), 4.6, 1.5, .1, 10.5, 1.15, -.42);
  for (let i = 0; i < 3; i++) b.box(steel, 5.02, .03, 1.24, 10.5, .25 + i * .22, -1.5);
  const aw = plane(stripe, 5.4, 1.6, 10.5, 3.05, -1.2, Math.PI, 0); aw.rotation.x = -1.0; aw.castShadow = true; group.add(aw);
  for (let i = 0; i < 6; i++) { const x = 8.4 + i * .84; b.cyl(steel, .02, .02, .25, x, 2.55, -1.3).geo(warm, new THREE.SphereGeometry(.06, 14, 10), x, 2.5, -1.3); } r.lamps.push(lamp(9.3, 2.4, -1.5, 0xffb45e, 9, { reach: 9 }), lamp(11.7, 2.4, -1.5, 0xffb45e, 9, { reach: 9 }));
  station(r, group, 'popcorn', 8.95, 1.06, -1.75, { row: 3, gap: .32, turn: Math.PI, box: [1.3, 1.5, 1.2], sign: .62 });
  station(r, group, 'shake', 10.5, 1.06, -1.75, { row: 4, gap: .26, turn: Math.PI, box: [1.5, 1.5, 1.2], sign: .66 });
  station(r, group, 'nachos', 12.05, 1.06, -1.75, { row: 3, gap: .34, turn: Math.PI, box: [1.3, 1.5, 1.2], sign: .56 }); bar();
  // Cars. Every place has a list of models that may stand there; once a day it draws one of them, the same for everybody.
  // To begin with that list is one model, and the tall ones stand at the back, so nobody looks at a roof.
  const LOT = [['roadie', 0x1f6f8f], ['ranger', 0xd9d2bf], ['comet', 0xc9647f], ['roadie', 0xb5532a], ['comet', 0x15706b], ['minnow', 0xe2e6e9], ['hauler', 0x8f1c1c], ['comet', 0xd1a23a], ['minnow', 0x8fb0c4], ['hauler', 0x3f6b4a], ['comet', 0x1f4583], ['minnow', 0xe2e6e9]];
  const lacquer = carMaterial(), made = {}, pane = new THREE.MeshStandardMaterial({ color: 0xbfd8e6, transparent: true, opacity: .1, roughness: .02, depthWrite: false, side: THREE.DoubleSide }), shape = model => { if (!made[model]) { const m = made[model] = MODELS[model](); m.body = m.kit.bake(); m.panes = mergeGeometries(m.glass); } return made[model]; };
  const PLATES = ['OUTATIME', 'KA CHOW', 'VROOM 1', 'ECTO 12', '88 MPH', 'FAMILY', 'NO 5 LIVE', 'BEEP BEEP', 'RU 18', 'GREASED', 'I M LATE', 'NOT A BOT'], plates = new THREE.MeshStandardMaterial({ roughness: .4, map: canvasTex(1024, 1024, (g, w) => PLATES.forEach((t, i) => { const x = i % 3 * w / 3, y = Math.floor(i / 3) * 90; g.fillStyle = ['#f4f1e6', '#1d3f7d', '#f0b429'][i % 3]; g.fillRect(x, y, w / 3, 90); g.fillStyle = i % 3 === 1 ? '#fff' : '#1a1d28'; g.font = '900 62px Urbanist'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + w / 6, y + 48, 310); })) }), black = mat(0x0c0c0e, .75);
  /** One car, standing at 0, 0. */
  const body = (model, color, paint = lacquer, window = pane) => { const m = shape(model), im = instanced(m.body, paint, [{ x: 0, y: 0, z: 0 }]), g = new THREE.Group(); im.setColorAt(0, new THREE.Color(color)); g.add(im, new THREE.Mesh(m.panes, window)); return g; };
  r.body = body; const extra = new Map(), draw = (s, day) => { const n = CAR_ORDER.filter(k => s.list.includes(k)); return n[Math.floor(luck(day, s.n) * n.length)]; };
  /** A place around x, z for the piece `p`. `i` chooses its plate, `n` its luck, `who` tells whose seats are taken. */
  const place = (p, { i, n, who, x, z, first, color, horn, id, name }) => {
    const home = color, cars = {}, s = { model: null, list: [first], n, who }; r.props[horn] = play => { if (s.model !== NO_CAR) play('honk:' + s.model); };
    /** Puts this model here, with its own seats, horn and size. */
    s.park = model => {
      s.model = model; for (const k in cars) cars[k].visible = k === model; p.seats.length = p.solids.length = p.interact.length = 0; if (model === NO_CAR) return; const m = shape(model);
      if (!cars[model]) { const g = cars[model] = body(model, color), k = new Builder(g), [py, pz] = m.plate, q = new THREE.PlaneGeometry(.38, .1), uv = q.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, (i % 3 + uv.getX(j)) / 3, 1 - (Math.floor(i / 3) * 90 + (1 - uv.getY(j)) * 90) / 1024); k.box(steel, .41, .13, .02, 0, py - .065, pz + .01, { round: .008 }).geo(plates, q, 0, py, pz + .0215); k.flush(); p.group.add(g); }
      p.solids.push({ x0: x - 1, x1: x + 1, z0: z + m.box[0], z1: z + m.box[1], y0: 0, y1: 1.2 }); voiceOf[horn] = model;
      m.seats.forEach((q, k) => p.seats.push({ id: id(k), x: x + q.x, y: q.y, z: z + q.z, yaw: r.rot, label: `${name}, ${m.seats.length < 3 ? k ? 'passenger' : 'driver' : k < 2 ? 'front' : 'back'}`, eye: q.eye, horn: k === 0 ? horn : null, exit: { x: x + (q.x < 0 ? -1.5 : 1.5), z: z + q.z } }));
      p.interact.push({ x, y: m.honk[0], z: z + m.honk[1], label: () => 'Honk', act: a => a.prop(horn) });
    };
    /** The level says which models may stand here. */
    p.tune = set => { const l = String(set?.models ?? '').split(',').filter(k => CARS[k]); s.list = l.length ? l : [first]; const c = /^[0-9a-f]{6}$/i.test(set?.color) ? parseInt(set.color, 16) : home; if (c !== color) { color = c; for (const g of Object.values(cars)) { g.children[0].setColorAt(0, new THREE.Color(color)); g.children[0].instanceColor.needsUpdate = true; } } }; p.pick = { key: 'models', tint: color, names: CARS, first, now: () => s.model, title: 'May park here', draw: k => k === NO_CAR ? null : body(k, color, carMaterial(), pane.clone()) }; return s;
  };
  const lot = LOT.map(([first, color], i) => {
    const x = [-9.75, -3.25, 3.25, 9.75][i % 4], z = [-13, -21, -29][i >> 2], close = piece.open(`car-${i + 1}`, `Parking place ${i + 1}`, x, z, 0, { on: 'floor' });
    b.cyl(steel, .03, .045, 1.25, x + 1.95, 0, z, { seg: 12 }).cyl(black, .16, .2, .08, x + 1.95, 0, z).box(steel, .2, .27, .13, x + 1.95, 1.2, z, { round: .04 }).box(black, .15, .14, .02, x + 1.95, 1.29, z + .06); close();
    const p = r.pieces.at(-1), s = place(p, { i, n: 100 + i, who: i, x, z, first, color, horn: 'horn' + i, id: k => `drivein:${i * 4 + k}`, name: `car ${i + 1}` }); s.park(first);
    /** Another place like this one, wherever the level puts it. Its horn and its luck follow from its name, so everybody has the same. */
    p.fresh = (id, zone, set) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 899999; const own = { group: new THREE.Group(), lamps: [], seats: [], solids: [], interact: [], end: () => extra.delete(id) }, q = place(own, { i, n: 1000 + h, who: `${zone}:${id}-`, x: 0, z: 0, first, color, horn: 'horn' + (1000 + h), id: k => `${zone}:${id}-${k}`, name: 'the car' }); own.tune(set); extra.set(id, q); q.park(draw(q, r.day ?? 0)); return own; };
    return s;
  });
  /** Lets every place show what it has to show on `day`. `busy(who)` says whether somebody sits there: then that car stays. Tells whether anything changed. */
  r.park = (day, busy = () => false) => { r.day = day; let other = false; for (const s of [...lot, ...extra.values()]) { const want = draw(s, day); if (want !== s.model && !busy(s.who)) { s.park(want); other = true; } } return other; };
  for (const [x, z] of [[-26, -8], [-26, -34]]) r.lamps.push(lamp(x, 34, z, 0x9db8ff, 420, { to: [0, 0, z - 4], cone: [40, 70], reach: 95, kind: 'moon' }));
  // Festoon lights and trees.
  const bulbs = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { b.cyl(wood, .07, .1, 5, s * 16.3, 0, -5 - i * 12, { seg: 10 }); r.lamps.push(lamp(s * 15.6, 4, -11 - i * 10, 0xffb25c, 15, { reach: 13 })); if (i < 3) for (let k = 0; k <= 18; k++) { const t = k / 18; bulbs.push({ x: s * 16.3, y: 4.85 - Math.sin(t * Math.PI) * 1.1, z: -5 - (i + t) * 12 }); } }
  group.add(instanced(new THREE.SphereGeometry(.05, 10, 8), warm, bulbs, false)); r.trees = trees(group, 110, i => { const s = i % 3; return { x: s === 2 ? -44 + rand() * 88 : (s ? 1 : -1) * (20.5 + rand() * 20), y: -.2, z: s === 2 ? -52 - rand() * 18 : -5 - rand() * 55, s: .75 + rand() * .75, ry: rand() * 6 }; });
  b.flush();
  const sky = r.sky = nightSky(); sky.position.set(0, 0, -20); group.add(sky);
  r.update = (dt, t, c) => { house.set(c.house, Math.sin(t * 41) * Math.sin(t * 1.3) > .97 ? .6 : 1); sky.material.uniforms.uT.value = t; };
  r.level = (kind, h) => kind === 'moon' ? 1 : kind === 'accent' ? .6 + .4 * h : .25 + .75 * h; r.key = 2.6; r.ambient = .5; r.envAt = [0, 2.2, -16]; r.mirror = r.wet;
  return r;
}

const PLAIN = { size: 1, x: 0, y: 0, kind: 'gas', c1: '000000', c2: '000000', c3: '000000', ringc: '000000', moonc: '000000', air: '000000', sky: '000000', ring: false, moons: 0, cloud: 0, lights: false, stars: 1 };
export function nightSky(glow = [.05, .028, .06], moon = V(-.55, .62, -.55)) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 }, uGlow: { value: V(...glow) }, uMoon: { value: moon.clone().normalize() }, uTop: { value: V(.0025, .004, .014) }, uStars: { value: 1 }, uBody: { value: 1 }, uBodyC: { value: V(1.5, 1.45, 1.3) }, uSize: { value: 1 }, uClouds: { value: .7 }, uCloudC: { value: V(0, 0, 0) }, uCloudOwn: { value: 0 }, uAurora: { value: 0 }, uAuroraC: { value: V(0, 0, 0) }, uShoot: { value: 0 }, uPic: { value: null }, uPicOn: { value: 0 }, ...globeUniforms() },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float uT, uStars, uSize, uClouds, uCloudOwn, uAurora, uShoot, uPicOn; uniform int uBody; uniform vec3 uGlow, uMoon, uTop, uBodyC, uCloudC, uAuroraC; uniform sampler2D uPic; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
      float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.125+n(p*8.7)*.06; }
      float day(vec3 N){ return smoothstep(-.12,.6,dot(N,normalize(vec3(-.65,.35,.5)))); }
      ${GLOBE}
      void main(){ vec3 q = normalize(d); float y = max(q.y,0.); vec3 c = mix(uGlow,uTop,pow(y,.38));
        if (uPicOn > .5) c = texture2D(uPic,vec2(atan(q.x,-q.z)/6.2832+.5,asin(clamp(q.y,-1.,1.))/3.1416+.5)).rgb;
        for(int i=0;i<3;i++){ vec3 p = q*(70.+float(i)*60.), g = floor(p); float r = h(g); vec3 o = vec3(h(g+1.),h(g+2.),h(g+3.))*.6+.2; c += min(uStars,1.5)*step(.965-.02*max(uStars-1.,0.),r)*smoothstep(.17,0.,length(fract(p)-o))*(.25+3.*pow(h(g+4.),9.))*(.7+.3*sin(uT*(1.+r*3.)+r*400.))*smoothstep(.02,.25,y)*mix(vec3(1.,.85,.7),vec3(.75,.87,1.),h(g+6.)); }
        if (uAurora > 0.) { float az = atan(q.x,-q.z), f = az*3.+n(vec2(az*4.,uT*.05))*2.4, ray = .35+.65*n(vec2(az*46.+uT*.25,uT*.1)), base = .2+.1*sin(f)+.06*sin(f*2.3+uT*.07), v = smoothstep(base,base+.03,y)*exp(-(y-base)*5.5); c += mix(uAuroraC,vec3(.55,.2,.9),smoothstep(.0,.45,y-base))*v*ray*uAurora*1.1*smoothstep(-.6,.5,sin(az*2.+uT*.02)); }
        if (uShoot > 0.) for(int i=0;i<3;i++){ float s = uT/(9.-6.*uShoot)+float(i)*.37, k = floor(s), f = fract(s)*6.; if (f < 1.) { float az = h(vec2(k,float(i)+.3))*6.283, e = .35+.75*h(vec2(k,float(i)+5.)); vec3 a = vec3(cos(az)*cos(e),sin(e),sin(az)*cos(e)), w = normalize(cross(a,vec3(0.,1.,0.))+vec3(0.,-.55,0.)); vec3 r = q-a; float t = dot(r,w), side = length(r-w*t); c += vec3(1.3,1.35,1.5)*smoothstep(.0028,.0,side)*smoothstep(f*.5-.16,f*.5,t)*step(t,f*.5)*sin(f*3.1416); } }
        vec3 m = uMoon; float a = distance(q,m);
        if (uBody == 1) { float disc = smoothstep(.047*uSize,.044*uSize,a); c = mix(c, uBodyC*(.55+.6*n(q*46./max(uSize*.5,1.))), disc)+vec3(.05,.055,.075)*exp(-a*7./uSize); }
        else if (uBody == 2) { c += uBodyC*(smoothstep(.05*uSize,.04*uSize,a)*5.+exp(-a*9./uSize)*.55+exp(-a*2.2)*.12); }
        else if (uBody == 3 && dot(q,m) > 0.) { vec3 r = normalize(cross(vec3(0.,1.,0.),-m)), v = cross(r,m); c = globe(vec2(dot(q,-r),dot(q,-v))*vec2(-1.,-1.),.1*uSize,c); }
        float cl = n(q*vec3(3.,9.,3.)+vec3(uT*.01,0.,0.))*.6+n(q*vec3(7.,20.,7.))*.4, more = max(uClouds-.7,0.); vec3 cc = mix(uGlow*.55,uCloudC,uCloudOwn)+(uBody == 1 ? vec3(.02)*exp(-a*3.) : vec3(0.)); c = mix(c, cc, smoothstep(.5-more,.85-more,cl)*smoothstep(.75+more*4.,.05,y)*uClouds);
        gl_FragColor = vec4(c,1.); }`,
  })); m.renderOrder = -10; const u = m.material.uniforms; paintGlobe(u, PLAIN); m.userData.first = { glow: u.uGlow.value.clone(), moon: u.uMoon.value.clone() }; m.userData.glow = u.uGlow.value.clone(); return m;
}
/** Gives a sky what somebody chose for it; `set` has only what differs. `globe` is one of your planets, when that hangs there. */
export function dressSky(mesh, full, set, globe, print) {
  const u = mesh.material.uniforms, first = mesh.userData.first, color = (v, hex) => { const c = new THREE.Color(parseInt(hex, 16)); return v.set(c.r, c.g, c.b); };
  if (set.glow) color(u.uGlow.value, set.glow); else u.uGlow.value.copy(first.glow); mesh.userData.glow.copy(u.uGlow.value); if (set.top) color(u.uTop.value, set.top); else u.uTop.value.set(.0025, .004, .014);
  if (set.round === undefined && set.high === undefined) u.uMoon.value.copy(first.moon); else { const a = full.round * Math.PI / 180, e = full.high * Math.PI / 180; u.uMoon.value.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); }
  u.uStars.value = full.stars; u.uClouds.value = full.clouds; u.uCloudOwn.value = +!!full.cloudc; if (full.cloudc) color(u.uCloudC.value, full.cloudc); u.uSize.value = full.size; if (set.bodyc) color(u.uBodyC.value, set.bodyc).multiplyScalar(1.5); else u.uBodyC.value.set(1.5, 1.45, 1.3);
  u.uAurora.value = full.aurora; color(u.uAuroraC.value, full.auroc); u.uShoot.value = full.shoot; u.uBody.value = globe ? 3 : { moon: 1, sun: 2 }[full.body] || 0; if (globe) paintGlobe(u, globe, print);
  if (full.picture !== (mesh.userData.pic || '')) { u.uPic.value?.dispose(); u.uPic.value = full.picture ? print(full.picture).t : null; u.uPicOn.value = +!!full.picture; mesh.userData.pic = full.picture; } return u.uMoon.value;
}

/** Conifers from crossed sprays of needles. */
export function trees(group, count, place) {
  const t = canvasTex(256, 128, (g, w, h) => { for (let i = 0; i < 520; i++) { const x = rand() * w, k = 1 - x / w, y = h / 2 + (rand() - .5) * h * .14, a = (rand() > .5 ? 1 : -1) * (.5 + rand() * .7); g.strokeStyle = `hsl(${105 + rand() * 45} ${22 + rand() * 20}% ${9 + rand() * 15}%)`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * h * .5 * (.25 + k * .75)); g.stroke(); } g.fillStyle = '#1b130c'; g.fillRect(0, h / 2 - 2, w * .9, 4); });
  const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, side: THREE.DoubleSide, roughness: 1 }), b = new Builder(new THREE.Group());
  for (let l = 0; l < 17; l++) { const y = 1 + l * .48, R = (1 - l / 18) * 2.3 + .15, n = 7; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(R, R * .55).translate(R / 2, 0, 0).rotateX(-1.25 + (i % 2) * .5).rotateZ(-.34); b.geo(m, g, 0, y, 0, 0, i / n * 6.283 + l * 1.3); } }
  b.cyl(mats.wood(0x2a1d12), .04, .16, 9, 0, 0, 0, { seg: 8 }); b.flush(); const spots = Array.from({ length: count }, (_, i) => place(i));
  return b.group.children.map(c => { const m = instanced(c.geometry, c.material, spots, false); group.add(m); return m; });
}

