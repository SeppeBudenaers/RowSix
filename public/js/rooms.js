// The four auditoriums. Each is built in its own coordinates: you enter at the
// origin and face -z, the screen hangs at the far end, the projector is above the door.
import * as THREE from 'three';
import { Builder, mat, mats, neon, glowMat, textTex, canvasTex, plane, halo, seatParts, cushion, instanced, rand, clamp, GLOW } from './kit.js';
import { lamp } from './lamps.js';
import { station } from './items.js';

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
function ramp(b, material, x0, x1, profile) {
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

function room(name, W, D, screen, lens, extra) {
  const group = new THREE.Group(), b = new Builder(group), house = new House();
  return { r: { name, group, house, W, D, screen, lens, props: {}, interact: [], seats: [], lamps: [], colliders: b.colliders, haze: 1, ...extra }, b, group, house };
}

function seating(r, style, spots, m, eye = 1.18) {
  r.seats = spots.map((s, i) => ({ ...s, id: `${r.name}:${i}`, label: 'ABCDEFGHIJKLMN'[s.row] + s.col, eye, exit: { x: s.x, z: s.z - 0.74 } }));
  const parts = seatParts(style);
  r.group.add(instanced(parts.cloth, m.cloth, spots), instanced(parts.frame, m.frame, spots), instanced(parts.metal, m.metal, spots));
}

/** Recessed ceiling spot: the light, its glowing lens and a trim ring. */
function downlight(r, b, x, y, z, color, power, opt = {}) {
  r.lamps.push(lamp(x, y - 0.03, z, color, power, { cone: [18, 44], reach: 13, ...opt }));
  b.geo(opt.lens || (r.lensMat ??= r.house.lamp(color, 9)), new THREE.CircleGeometry(.06, 16), x, y - .012, z, Math.PI / 2);
  b.geo(r.trimMat ??= mat(0x18181a, .5, .4), new THREE.TorusGeometry(.075, .014, 6, 20), x, y - .008, z, Math.PI / 2);
}

function speaker(b, body, grille, x, y, z, ry, rx = 0.22) {
  const put = (m, g) => b.geo(m, g, x, y, z, rx, ry);
  put(body, new THREE.BoxGeometry(.5, .72, .34)); put(grille, new THREE.BoxGeometry(.44, .66, .03).translate(0, 0, .175));
}

function booth(b, m, y, z = -0.32) {
  b.box(m.trim, 2.0, .9, .1, 0, y - .45, z - .03); b.box(mat(0x020203, .2), 1.7, .62, .12, 0, y - .31, z - .04);
}

function desk(r, b, x, z, m, y = 0) {
  b.box(m.trim, 0.62, 1.02, 0.16, x, y, z, { solid: true, round: 0.03 }).box(m.trim, .7, .05, .5, x, y, z, { round: .02 });
  const t = canvasTex(512, 320, (g, w, h) => { g.fillStyle = '#071033'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '800 74px Urbanist'; g.fillText('Programme', 34, 100); g.font = '600 38px Urbanist'; g.fillStyle = '#9fb4ff'; g.fillText('Choose what is on', 34, 156); g.fillStyle = '#f6a800'; g.beginPath(); g.roundRect(34, 206, 190, 72, 14); g.fill(); g.fillStyle = '#071033'; g.font = '800 40px Urbanist'; g.fillText('Press F', 58, 256); });
  b.box(mat(0x08080a, .25), .66, .44, .035, x, y + 1.02, z + .02, { rx: -.5 });
  const p = plane(new THREE.MeshBasicMaterial({ map: t }), 0.6, 0.375, x, y + 1.24, z + .042, 0, -.5); r.group.add(p);
  r.interact.push({ x, y: y + 1.2, z, label: () => 'Choose the programme', act: c => c.remote() });
}

/* ------------------------------------------------ IMAX */
export function imax() {
  const W = 24, D = 30.4, rows = 12, pitch = 1.3, rise = 0.42, z0 = -4.2, low = -rows * rise, top = 8.6;
  const step = (x, z) => {
    if (z > z0) return 0; const i = Math.floor((z0 - z) / pitch); if (i >= rows) return low;
    // Aisles have an extra half step, like any stadium stair.
    const aisle = Math.abs(x) < 1.02 || Math.abs(x) > 10.4; return -rise * (i + 1) + (aisle && (z0 - z) % pitch < .5 ? rise / 2 : 0);
  };
  const { r, b, group, house } = room('imax', W, D, { w: 21, h: 11.8125, y: 1.5, z: -29.6 }, V(0, 6.5, -0.7), { floor: step, haze: .9 });
  const blue = 0x2f6bff, led = house.lamp(blue, 5, .3), thin = neon(blue, 1.7);
  const m = { wall: mats.fabric(0x363b4c, 1.2), carpet: mats.carpet(0x30364a, 0x5a6fb0, .12), cloth: mats.upholstery(0x5a5f6c), frame: mat(0x101114, .55), metal: mat(0x2a2c30, .35, .8), trim: mats.metal(0x2b2d33, .4), ceiling: mats.ceiling(0x2a2c33) };
  // Stands.
  b.box(m.carpet, W, .3, -z0, 0, -.3, z0 / 2);
  const nose = [];
  for (let i = 0; i < rows; i++) {
    const zc = z0 - i * pitch - pitch / 2, y = -rise * (i + 1); b.box(m.carpet, W, .7, pitch, 0, y - .7, zc);
    for (const [x, w] of [[0, 2.04], [-11.2, 1.6], [11.2, 1.6]]) { b.box(m.carpet, w, rise / 2, .5, x, y, z0 - i * pitch - .25); for (const [dy, dz] of [[rise / 2, .5], [0, pitch]]) nose.push({ x, y: y + dy + .004, z: z0 - i * pitch - dz + .012, w }); }
  }
  for (const n of nose) b.box(thin, n.w - .1, .008, .02, n.x, n.y, n.z);
  b.box(m.carpet, W, .3, D + z0 - rows * pitch, 0, low - .3, (z0 - rows * pitch - D) / 2);
  // Rows of seats.
  const spots = [];
  for (let i = 0; i < rows; i++) {
    const z = z0 - i * pitch - .48, y = -rise * (i + 1);
    for (const s of [-1, 1]) { for (let k = 0; k < 13; k++) spots.push({ x: s * (1.46 + k * .7), y, z, row: i, col: s < 0 ? 13 - k : 14 + k }); b.solid(s < 0 ? -10.35 : 1.08, s < 0 ? -1.08 : 10.35, z - .3, z + .4, y, y + 1.2); }
  }
  spots.sort((a, c) => a.row - c.row || a.col - c.col); seating(r, 'modern', spots, m);
  // Shell.
  for (const s of [-1, 1]) {
    b.box(m.wall, .3, top - low, D, s * (W / 2 + .15), low, -D / 2, { solid: true });
    // A line of light follows the stands down to the screen.
    const run = rows * pitch, a = Math.atan2(rows * rise, run), x = s * (W / 2 - .05);
    b.box(m.trim, .1, .16, -z0 + .2, x, 1.32, z0 / 2).geo(m.trim, new THREE.BoxGeometry(.1, .16, Math.hypot(run, rows * rise)), x, 1.4 - rows * rise / 2, z0 - run / 2, -a);
    b.box(led, .03, .035, -z0 + .2, x - s * .06, 1.35, z0 / 2).geo(led, new THREE.BoxGeometry(.03, .035, Math.hypot(run, rows * rise)), x - s * .06, 1.4 - rows * rise / 2, z0 - run / 2, -a);
    b.box(led, .03, .035, D + z0 - run - 1.1, x - s * .06, 1.35 - rows * rise, (z0 - run - D + 1.1) / 2);
    for (let i = 0; i < 6; i++) speaker(b, m.frame, m.metal, s * (W / 2 - .26), 6.75 - i * .1, -4 - i * 4.2, -s * Math.PI / 2);
    // Outline lettering across the wall.
    const sign = canvasTex(2048, 640, g => { g.font = '800 500px Urbanist'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.letterSpacing = '26px'; g.lineWidth = 11; g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.strokeText('IMAX', 1024, 340); });
    const mm = new THREE.MeshBasicMaterial({ map: sign, transparent: true, depthWrite: false }); mm.color.setHex(0x5b8cff).multiplyScalar(3.4); house.mats.push([mm, mm.color.clone(), .05]);
    group.add(plane(mm, 9.6, 3, s * (W / 2 - .03), 3.7, -13.6, -s * Math.PI / 2));
    for (let i = 0; i < 5; i++) r.lamps.push(lamp(s * 11.4, 1.3 - i * 1.05, -3 - i * 4.4, blue, 1.7, { reach: 5, kind: 'accent' }));
    r.lamps.push(lamp(s * 10.4, 3.7, -13.6, 0x4a7dff, 5, { reach: 9 })); for (let i = 0; i < 6; i++) r.lamps.push(lamp(s * 11, 8.3, -2.6 - i * 4.4, 0xffd9b0, 16, { to: [s * 12, 2, -2.6 - i * 4.4], cone: [16, 40], reach: 14 }));
  }
  doorWall(b, m.wall, W, -.7, top, -.16); b.box(m.wall, W, .3, .0 + .3, 0, top - .31, -.17);
  b.box(mat(0x050506, 1), W, top - low, .3, 0, low, -D - .15, { solid: true }); b.solid(-W / 2, W / 2, -D, -29.1);
  b.box(m.ceiling, W, .3, D, 0, top, -D / 2);
  for (let i = 0; i < 5; i++) for (const x of [-9, -5.4, -1.8, 1.8, 5.4, 9]) (i + (x > 0)) % 1 === 0 && (Math.abs(x) !== 5.4 || i % 2 === 0) && downlight(r, b, x, top, -2 - i * 4.6, 0xffe3c2, 62 + i * 22, { cone: [16, 42], reach: 22 });
  // Black masking, a low stage lip and the grey wash of an empty screen.
  for (const s of [-1, 1]) b.box(m.frame, 1.3, 12.6, .2, s * 11.3, low, -29.55); b.box(m.frame, W, .5, .5, 0, low, -29.4).box(led, 20.6, .025, .03, 0, low + .5, -29.13);
  booth(b, m, 6.5); desk(r, b, 3, -1.3, m);
  // Balustrade along the back row, with a gap for the stairs.
  for (const s of [-1, 1]) { b.box(m.trim, 9.1, .05, .06, s * 5.75, .98, z0 + .12, { round: .02 }); for (let i = 0; i < 6; i++) b.box(m.trim, .04, .98, .04, s * (1.25 + i * 1.8), 0, z0 + .12); b.solid(s < 0 ? -10.3 : 1.2, s < 0 ? -1.2 : 10.3, z0 + .06, z0 + .18, 0, 1); }
  b.flush();
  r.update = (dt, t, c) => house.set(c.house);
  r.level = (kind, h) => kind === 'accent' ? .3 + .7 * h : h; r.key = 1.9; r.envAt = [0, 1.5, -13];
  return r;
}

/* ------------------------------------------------ The Palace */
export function palace() {
  const W = 16, D = 27, top = 8, low = -2.4, slope = z => z > -4 ? 0 : z > -21 ? -2.4 * (-4 - z) / 17 : z > -24.2 ? -2.4 : -1.5;
  const { r, b, group, house } = room('palace', W, D, { w: 12.4, h: 6.975, y: 2.39, z: -26.2 }, V(0, 5.95, -0.7), { floor: (x, z) => slope(z) });
  const gold = mats.metal(0xb98235, .3), m = { floor: mats.carpet(0x4a0b12, 0x8a2a24, .12), wall: mats.damask(0x4a0c14, 0x7c2526, .45), wood: mats.wood(0x4a2413), cloth: mats.velvet(0x7c0d18), frame: mats.wood(0x2c150b), metal: gold, trim: gold, ceiling: mats.plaster(0xc9b592) };
  const bulb = house.lamp(0xffc98a, 12), aisle = neon(0xffa03c, 1.6), velvet = mats.velvet(0x860b18); velvet.side = THREE.DoubleSide;
  ramp(b, m.floor, -W / 2, W / 2, [[0, 0], [-4, 0], [-21, low], [-24.2, low]]);
  b.box(m.wood, W, -1.5 - low, D - 24.2, 0, low, -(24.2 + D) / 2).box(gold, W, .06, .08, 0, -1.55, -24.18);
  for (const s of [-1, 1]) {
    const X = s * W / 2, x = s * (W / 2 - .02), a = Math.atan2(2.4, 17);
    b.box(m.wall, .3, top - low, D, s * (W / 2 + .15), low, -D / 2, { solid: true });
    // Panelling follows the slope of the floor.
    b.box(m.wood, .07, 1.02, 4, x - s * .02, 0, -2).geo(m.wood, new THREE.BoxGeometry(.07, 1.3, 17.17), x - s * .02, .37 - 1.2, -12.5, -a).box(m.wood, .07, 1.05, 3.2, x - s * .02, low, -22.6);
    b.box(gold, .13, .07, 4, x - s * .03, 1.02, -2).geo(gold, new THREE.BoxGeometry(.13, .07, 17.17), x - s * .03, 1.055 - 1.2, -12.5, -a).box(gold, .13, .07, 3.2, x - s * .03, low + 1.02, -22.6);
    // Cornice with a hidden strip of light washing the ceiling.
    moulding(b, m.ceiling, [[0, 0], [.1, 0], [.12, .12], [.3, .22], [.34, .4], [.55, .5], [.55, .62], [0, .62]], X, 6.9, -.32, -24, s); moulding(b, gold, [[0, 0], [.06, .02], [.08, .09], [0, .12]], X, 6.74, -.32, -24, s);
    b.box(bulb, .04, .02, 23, s * (W / 2 - .3), 7.54, -12.3);
    for (let i = 0; i < 5; i++) {
      const z = -2.2 - i * 4.7;
      // Fluted pilaster.
      b.box(m.ceiling, .16, 8.1, .74, X - s * .08, low, z); for (let f = -2; f <= 2; f++) b.geo(m.ceiling, new THREE.CylinderGeometry(.052, .052, 5.1, 10), X - s * .16, 3.35, z + f * .13);
      b.box(gold, .3, .16, .9, X - s * .15, 5.95, z).box(gold, .24, .5, .8, X - s * .12, 6.2, z).box(gold, .26, .22, .84, X - s * .13, .66, z);
      for (const k of [-1, 1]) b.geo(gold, new THREE.TorusGeometry(.13, .05, 8, 20), X - s * .22, 6.42, z + k * .3, 0, Math.PI / 2);
      if (i < 4) {
        const zz = z - 2.35, cx = X - s * .06;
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
        r.lamps.push(lamp(X - s * .42, 3.2, zz, 0xffa552, 5.5, { reach: 7 }));
      }
      r.lamps.push(lamp(X - s * .55, 7.35, z, 0xffbd78, 3.4, { reach: 6 }));
    }
    // Royal boxes beside the stage.
    for (const y of [0.5, 3.5]) {
      const prof = [[0, 0], [.5, .05], [.95, .3], [1.25, .62], [1.36, .72], [1.36, 1.0], [1.44, 1.02], [1.44, 1.14], [1.3, 1.16]].map(p => new THREE.Vector2(...p));
      b.geo(m.ceiling, new THREE.LatheGeometry(prof, 40, s > 0 ? Math.PI : 0, Math.PI), X, y, -22.4); b.geo(gold, new THREE.TorusGeometry(1.42, .05, 8, 40, Math.PI), X, y + .86, -22.4, Math.PI / 2, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      b.geo(velvet, new THREE.TorusGeometry(1.38, .075, 8, 40, Math.PI), X, y + 1.18, -22.4, Math.PI / 2, 0, s > 0 ? Math.PI / 2 : -Math.PI / 2);
      b.box(mat(0x0b0406, 1), .03, 2, 2.3, X - s * .01, y + 1.05, -22.4); const d = drape(1.1, 1.9, 6, .06);
      for (const k of [-1, 1]) b.geo(velvet, d, X - s * .1, y + 2, -22.4 + k * .8, 0, -s * Math.PI / 2);
      r.lamps.push(lamp(X - s * .5, y + 2.5, -22.4, 0xffa050, 2.4, { reach: 4 }));
    }
  }
  doorWall(b, m.wall, W, -.6, top, -.16); b.box(mat(0x080304, 1), W, top - low, .3, 0, low, -D - .15, { solid: true }); b.solid(-W / 2, W / 2, -D, -25.95);
  // Coffered ceiling with a shallow dome.
  b.box(m.ceiling, W, .3, D, 0, top, -D / 2);
  for (let i = 0; i < 6; i++) { const z = -2.2 - i * 4.7; b.box(m.ceiling, W, .34, .5, 0, top - .34, z).box(gold, W, .05, .56, 0, top - .39, z); }
  for (const x of [-5, 5]) b.box(m.ceiling, .5, .34, 24, x, top - .34, -12.2).box(gold, .56, .05, 24, x, top - .385, -12.2);
  b.geo(gold, new THREE.TorusGeometry(2.05, .1, 10, 64), 0, top - .06, -9.25, Math.PI / 2); b.geo(m.dome ??= mats.plaster(0xe2cfa6), new THREE.CircleGeometry(2, 48), 0, top - .03, -9.25, Math.PI / 2);
  // Chandelier: tiers of candles over strings of crystal.
  const cz = -9.25, crystal = new THREE.MeshStandardMaterial({ color: 0xfff1dc, roughness: .03, metalness: .1, emissive: 0xffb060, emissiveIntensity: .35 }), beads = [];
  b.cyl(gold, .02, .02, 1.3, 0, 6.7, cz); b.geo(gold, new THREE.SphereGeometry(.14, 18, 14), 0, 6.62, cz);
  for (const [R, y, n] of [[1.3, 6.1, 18], [.85, 6.42, 12], [.45, 6.7, 8]]) {
    b.geo(gold, new THREE.TorusGeometry(R, .028, 8, 48), 0, y, cz, Math.PI / 2);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * R, z = cz + Math.sin(a) * R; b.cyl(m.ceiling, .016, .016, .13, x, y + .02, z, { seg: 8 }); b.geo(bulb, new THREE.SphereGeometry(.022, 8, 8), x, y + .19, z, 0, 0, 0, [1, 1.9, 1]);
      for (let k = 0; k < 6; k++) beads.push({ x: x * (1 - k * .03), y: y - .06 - k * .055, z: cz + (z - cz) * (1 - k * .03), s: k === 5 ? 1.6 : 1, ry: i }); for (let k = 1; k < 8; k++) beads.push({ x: x * (1 - k / 8), y: y - .02 - Math.sin(k / 8 * Math.PI) * .22 + k * .02, z: cz + (z - cz) * (1 - k / 8), s: .8, ry: k }); }
  }
  group.add(instanced(new THREE.OctahedronGeometry(.02), crystal, beads, false)); house.halo(group, 0xffb060, 4.5, .35, 0, 6.4, cz);
  r.lamps.push(lamp(0, 6.2, cz, 0xffb870, 46, { reach: 17 }), lamp(0, 6.9, cz, 0xffc88a, 7, { reach: 4 }));
  // Proscenium.
  for (const s of [-1, 1]) {
    b.cyl(m.ceiling, .4, .44, 6.5, s * 7.05, -.75, -24.9, { seg: 32 }).cyl(gold, .56, .62, .22, s * 7.05, -1.5, -24.9, { seg: 32 }).cyl(gold, .5, .56, .3, s * 7.05, -1.28, -24.9, { seg: 32 }).cyl(gold, .46, .5, .22, s * 7.05, -.98, -24.9, { seg: 32 }).cyl(gold, .62, .42, .6, s * 7.05, 5.7, -24.9, { seg: 32 });
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; b.cyl(m.ceiling, .05, .055, 6.4, s * 7.05 + Math.cos(a) * .4, -.74, -24.9 + Math.sin(a) * .4, { seg: 8 }); }
  }
  b.box(m.ceiling, 15.9, .5, .9, 0, 6.3, -24.9).box(gold, 15.9, .1, 1, 0, 6.3, -24.9).box(gold, 15.9, .1, 1.04, 0, 6.8, -24.9).box(m.wall, 15.9, 1.2, .3, 0, 6.9, -24.95);
  for (let i = 0; i < 40; i++) b.box(gold, .2, .14, .1, -7.8 + i * .4, 6.52, -24.42);
  const shield = new THREE.Shape(); shield.moveTo(0, -.7); shield.bezierCurveTo(.7, -.4, .8, .1, .62, .6); shield.quadraticCurveTo(.3, .5, 0, .72); shield.quadraticCurveTo(-.3, .5, -.62, .6); shield.bezierCurveTo(-.8, .1, -.7, -.4, 0, -.7);
  b.geo(gold, new THREE.ExtrudeGeometry(shield, { depth: .12, bevelSize: .08, bevelThickness: .08, bevelSegments: 5 }), 0, 6.75, -24.45);
  for (let i = 0; i < 15; i++) b.geo(bulb, new THREE.SphereGeometry(.045, 10, 8), -6.3 + i * .9, -1.42, -24.36);
  for (const x of [-4.5, 0, 4.5]) r.lamps.push(lamp(x, -1.2, -24.4, 0xffa45a, 4, { reach: 7, to: [x, 3, -25.8], cone: [30, 75] }));
  b.geo(velvet, drape(14.4, 1.3, 30, .13), 0, 5.75, -25.15);
  // Seats.
  const spots = [];
  for (let i = 0; i < 8; i++) { const z = -6.2 - i * 1.85, y = slope(z); for (const s of [-1, 1]) { for (let k = 0; k < 9; k++) spots.push({ x: s * (1.42 + k * .64), y, z, row: i, col: s < 0 ? 9 - k : 10 + k }); b.solid(s < 0 ? -6.95 : 1.05, s < 0 ? -1.05 : 6.95, z - .3, z + .42, y, y + 1.2); b.box(aisle, .012, .035, .16, s * 1.05, y + .16, z); } }
  spots.sort((a, c) => a.row - c.row || a.col - c.col); seating(r, 'velvet', spots, m);
  booth(b, m, 5.95); desk(r, b, 2.8, -1.4, { trim: m.wood }); b.flush();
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

/* ------------------------------------------------ Deck Nine */
export function starship() {
  const W = 16, D = 27, top = 7.6, low = -2.4, slope = z => z > -4 ? 0 : z > -21 ? -2.4 * (-4 - z) / 17 : z > -24.2 ? -2.4 : -1.5;
  const { r, b, group, house } = room('starship', W, D, { w: 12.4, h: 6.975, y: 2.39, z: -26.2 }, V(0, 5.9, -0.7), { floor: (x, z) => slope(z), hard: true, haze: .8 });
  const hull = mats.hull(0x6d7787), dark = mats.hull(0x2b303b), white = mat(0xc5ccd6, .32, .25), rubber = mat(0x0c0d10, .7), cyan = house.lamp(0x37d5ff, 5, .18), pink = house.lamp(0xff2f8e, 4.4, .18), cool = house.lamp(0xd6ecff, 7);
  const m = { cloth: mats.leather(0x1d2b45), frame: white, metal: mats.metal(0x5d6673, .35), trim: white };
  ramp(b, dark, -W / 2, W / 2, [[0, 0], [-4, 0], [-21, low], [-24.2, low]]); b.box(dark, W, -1.5 - low, D - 24.2, 0, low, -(24.2 + D) / 2).box(cyan, W - 1, .03, .03, 0, -1.6, -24.17);
  const space = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uWarp: { value: 0 } },
    vertexShader: 'varying vec3 vP, vC; void main(){ vP = position; vC = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    // Drawn as if far behind the glass, so it slides past correctly when you walk.
    fragmentShader: `varying vec3 vP, vC; uniform float uT, uWarp; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
      float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
      float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.125+n(p*8.7)*.06; }
      void main(){ vec3 d = normalize(vP-vC); vec2 p = vP.xy*.12+d.xy/max(-d.z,.12)*1.1; vec3 c = vec3(.001,.002,.006);
        float neb = fb(p*1.3+vec2(uT*.004,0.)); c += (vec3(.05,.015,.12)*smoothstep(.35,.8,neb)+vec3(.0,.04,.08)*smoothstep(.45,.9,fb(p*1.9+7.)))*(1.-uWarp*.7);
        for(int i=0;i<4;i++){ float k = float(i)+1.; vec2 q = vec2((p.x+uT*(.004+uWarp*1.7)*k)/(1.+uWarp*16.),p.y)*(7.+k*7.), g = floor(q), f = fract(q)-.5; float s = h(g+k*17.); vec2 o = (vec2(h(g+3.),h(g+9.))-.5)*.7; float e = length(f-o);
          c += step(.7,s)*smoothstep(.05+.03*s,.0,e)*mix(vec3(1.,.8,.6),vec3(.6,.8,1.),h(g+5.))*(1.+8.*pow(s,14.))*(1.+uWarp*3.); }
        vec2 u = p-vec2(-1.15-uWarp*7.,.12); float R = .52, l = length(u);
        if (l < R) { vec3 N = vec3(u,sqrt(R*R-l*l))/R; float day = smoothstep(-.12,.6,dot(N,normalize(vec3(-.65,.35,.5)))), band = fb(vec2(N.y*7.+fb(N.xy*4.+uT*.01)*1.4,2.)); vec3 g = mix(vec3(.42,.16,.06),vec3(.95,.66,.38),band)*(.75+.5*fb(vec2(N.x*3.,N.y*22.))); c = g*day*1.5+vec3(.4,.6,1.)*pow(1.-N.z,3.)*day*.8; }
        else c += vec3(1.,.5,.25)*exp(-(l-R)*26.)*.35*smoothstep(-.6,.5,dot(u/l,vec2(-.88,.47)));
        float ring = length(vec2(u.x*.94+u.y*.34,(u.y*.94-u.x*.34)*5.)); if (ring > .68 && ring < 1.02 && (u.y*.94-u.x*.34 < 0. || l > R)) c = mix(c, vec3(.8,.62,.45)*(.3+.7*n(vec2(ring*60.,1.))), .75*smoothstep(.68,.7,ring)*smoothstep(1.02,1.,ring)*step(.35,n(vec2(ring*24.,4.))));
        gl_FragColor = vec4(c,1.); }`,
  });
  // Bulkheads: hexagonal frames every four metres, as in a corridor of ribs.
  const frame = k => { const s = new THREE.Shape([[-8, -2.5], [-8, 7.6], [8, 7.6], [8, -2.5]].map(p => new THREE.Vector2(...p))); s.holes.push(new THREE.Path([[-7.35 + k, -2.5], [-7.05 + k, 1.4], [-7.35 + k, 4.6], [-5.9 + k, 6.9 - k], [5.9 - k, 6.9 - k], [7.35 - k, 4.6], [7.05 - k, 1.4], [7.35 - k, -2.5]].map(p => new THREE.Vector2(...p)))); return s; };
  const ribG = new THREE.ExtrudeGeometry(frame(0), { depth: .5, bevelSize: .04, bevelThickness: .04, bevelSegments: 2 });
  for (let i = 0; i < 6; i++) {
    const z = -1.9 - i * 4.3; b.geo(white, ribG, 0, 0, z - .25);
    for (const s of [-1, 1]) {
      b.geo(cyan, new THREE.BoxGeometry(.03, 3.1, .05), s * 7.1, 3.0, z, 0, 0, s * .0935); b.geo(rubber, new THREE.BoxGeometry(.06, .5, .56), s * 7.12, 1.4, z);
      r.lamps.push(lamp(s * 6.8, 3.2, z, 0x46cfff, 3.4, { reach: 6, kind: 'accent' }));
    }
    b.box(cool, 7.5, .025, .09, 0, 6.8, z); r.lamps.push(lamp(-2.4, 6.6, z, 0xcfe6ff, 17, { cone: [40, 78], reach: 13 }), lamp(2.4, 6.6, z, 0xcfe6ff, 17, { cone: [40, 78], reach: 13 }));
    if (i < 5) for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.cyl(k === 1 ? m.metal : rubber, .07 + k * .02, .07 + k * .02, 3.6, s * (3.2 + k * .34), 7.1 - 1.8, z - 2.15, { rx: Math.PI / 2, seg: 14 });
  }
  for (const s of [-1, 1]) {
    const X = s * W / 2;
    b.box(hull, .3, 3.7, D, X + s * .15, low, -D / 2, { solid: true }).box(hull, .3, 3.7, D, X + s * .15, 3.9, -D / 2); b.box(rubber, .3, 2.6, 2, X + s * .15, 1.3, -26);
    const w = plane(space, 25, 2.6, X + s * .25, 2.6, -12.5, -s * Math.PI / 2); group.add(w); b.box(white, .22, .12, 25, X - s * .05, 1.24, -12.5).box(white, .22, .12, 25, X - s * .05, 3.88, -12.5);
    b.geo(new THREE.MeshStandardMaterial({ color: 0x88aacc, roughness: .04, metalness: .2, transparent: true, opacity: .1, depthWrite: false }), new THREE.PlaneGeometry(25, 2.6), X - s * .01, 2.6, -12.5, 0, -s * Math.PI / 2);
    b.box(pink, .03, .04, 24, X - s * .02, .62, -12.5); for (let i = 0; i < 4; i++) r.lamps.push(lamp(s * 7.6, .6, -4 - i * 5.6, 0xff3a92, 1.5, { reach: 4, kind: 'accent' }));
    for (let i = 0; i < 5; i++) { const z = -4.05 - i * 4.3; b.box(dark, .16, .8, 1.5, X - s * .08, 4.4, z, { round: .04 }).box(rubber, .1, .5, .9, X - s * .06, -.3, z, { round: .03 }); for (let k = 0; k < 5; k++) b.box(k % 2 ? cyan : pink, .01, .04, .1, X - s * .115, .02, z - .3 + k * .15); }
  }
  doorWall(b, hull, W, -.6, top, -.16); b.box(mat(0x030305, 1), W, top - low, .3, 0, low, -D - .15, { solid: true }).box(dark, W, .3, D, 0, top, -D / 2); b.solid(-W / 2, W / 2, -D, -25.95);
  const edge = (w, h, x, y) => b.box(cyan, w, h, .03, x, y, -26.1); edge(12.8, .03, 0, 5.98); edge(12.8, .03, 0, -1.23); edge(.03, 7.2, -6.4, -1.22); edge(.03, 7.2, 6.4, -1.22);
  const spots = [];
  for (let i = 0; i < 8; i++) { const z = -6.2 - i * 1.85, y = slope(z); for (const s of [-1, 1]) { for (let k = 0; k < 8; k++) spots.push({ x: s * (1.45 + k * .68), y, z, row: i, col: s < 0 ? 8 - k : 9 + k }); b.solid(s < 0 ? -6.7 : 1.05, s < 0 ? -1.05 : 6.7, z - .3, z + .42, y, y + 1.2); b.box(cyan, .012, .03, .24, s * 1.06, y + .1, z); } }
  spots.sort((a, c) => a.row - c.row || a.col - c.col); seating(r, 'pod', spots, m);
  // Control console with the inevitable red button.
  b.box(white, 1.5, .92, .5, -5, 0, -1.25, { solid: true, round: .06 }).box(rubber, 1.4, .06, .62, -5, .94, -1.22, { rx: .2, round: .02 });
  for (let i = 0; i < 18; i++) b.box([cyan, pink, cool][i % 3], .05, .012, .04, -5.6 + (i % 6) * .08, 1.045 - Math.floor(i / 3) * .0, -1.38 + Math.floor(i / 6) * .1 - .02, { rx: .2 });
  const button = new THREE.Mesh(new THREE.CylinderGeometry(.09, .1, .07, 32), new THREE.MeshStandardMaterial({ color: 0xb00c0c, emissive: 0xff1408, emissiveIntensity: 1.6, roughness: .25 })); button.position.set(-4.7, 1.05, -1.22); button.rotation.x = .2; group.add(button);
  b.geo(m.metal, new THREE.TorusGeometry(.115, .022, 10, 30), -4.7, 1.02, -1.22, Math.PI / 2 + .2);
  group.add(plane(new THREE.MeshBasicMaterial({ map: textTex('DO NOT PRESS', '700 90px Michroma', '#ff5a4d', { w: 1024, h: 160, bg: '#120406' }) }), .9, .14, -5, .72, -.985));
  const holo = new THREE.Mesh(new THREE.IcosahedronGeometry(.34, 2), new THREE.MeshBasicMaterial({ color: 0x42e8ff, wireframe: true, ...GLOW, opacity: .5 })); holo.position.set(5.4, 1.75, -1.6); group.add(holo);
  b.cyl(white, .34, .46, .9, 5.4, 0, -1.6, { solid: true, seg: 32 }).cyl(cyan, .28, .28, .02, 5.4, .9, -1.6, { seg: 32 }); r.lamps.push(lamp(5.4, 1.5, -1.6, 0x40dfff, 2.5, { reach: 5, kind: 'accent' }));
  booth(b, m, 5.9); desk(r, b, 2.8, -1.4, m); b.flush();
  let alarm = 0, press = 0, warp = 0;
  r.props.button = play => { alarm = 3.2; press = 1; play('alarm'); setTimeout(() => { warp = 7; play('warp'); }, 2600); };
  r.interact.push({ x: -4.7, y: 1.1, z: -1.22, label: () => 'Definitely do not press', act: c => c.prop('button') });
  r.update = (dt, t, c) => {
    alarm = Math.max(0, alarm - dt); warp = Math.max(0, warp - dt); press *= 1 - Math.min(1, dt * 4); const u = space.uniforms; u.uT.value = t; u.uWarp.value += ((warp > 0 ? 1 : 0) - u.uWarp.value) * Math.min(1, dt * 1.5);
    button.position.y = 1.05 - press * .04; holo.rotation.set(t * .2, t * .5, 0); r.pulse = alarm > 0 ? .5 + .5 * Math.sin(t * 9) : 0; house.set(c.house); if (r.pulse) for (const [k] of house.mats) k.color.setRGB(6 * r.pulse, .05, .03);
  };
  r.level = (kind, h) => kind === 'accent' ? .22 + .78 * h : h; r.key = 1; r.envAt = [0, 2.4, -11];
  return r;
}

/* ------------------------------------------------ Starlite Drive-In */
export function drivein() {
  const W = 34, D = 47, { r, b, group, house } = room('drivein', W, D, { w: 20, h: 11.25, y: 8.1, z: -44 }, V(0, 4.6, -1.05), { floor: () => 0, outdoors: true, hard: true, haze: .5 });
  const stucco = mats.plaster(0xb8a88e), wood = mats.wood(0x5a4028), steel = mats.metal(0x8d9299, .42), white = mat(0xe2dccf, .55), pink = house.lamp(0xff3585, 6, .55), teal = house.lamp(0x2fe0cc, 5, .55), warm = house.lamp(0xffbe6a, 8, .3);
  r.wet = mats.asphalt(); b.box(mats.grass(), 160, .1, 160, 0, -.2, -40).box(r.wet, W - .4, .1, D - 6, 0, -.1, -D / 2 + 3 - .02);
  const line = mat(0xb9b39c, .85); for (const z of [-13, -21, -29]) for (let i = -2; i <= 2; i++) b.box(line, .1, .006, 5, i * 6.5, .001, z);
  doorWall(b, stucco, W, 0, 7, -.16); b.box(white, W + .2, .28, .7, 0, 6.95, -.35).box(white, 4.4, .16, 1.5, 0, 2.95, -.95).box(teal, 4.42, .05, .03, 0, 3.0, -1.71);
  b.box(stucco, 3.2, 1.6, .5, 0, 3.75, -.5).box(mat(0x030303, .2), 1.4, .62, .1, 0, 4.3, -.78);
  for (const s of [-1, 1]) { b.box(wood, .12, 2.3, D, s * (W / 2 + .1), 0, -D / 2, { solid: true }); for (let i = 0; i < 16; i++) b.box(wood, .14, 2.45, .14, s * (W / 2 - .02), 0, -1 - i * 3); }
  b.box(wood, W, 2.3, .12, 0, 0, -D, { solid: true });
  // Screen tower on a lattice of steel.
  b.box(mat(0x0b0b0d, 1), 21.2, 12.4, .4, 0, 1.9, -44.3); b.solid(-10.8, 10.8, -45, -43.6);
  for (const x of [-9.6, -4.8, 0, 4.8, 9.6]) { b.box(steel, .26, 14.2, .26, x, 0, -44.75).box(steel, .2, 10.4, .2, x, 0, -46.6, { rx: .32 }); if (x < 9) b.geo(steel, new THREE.CylinderGeometry(.05, .05, 5.1, 8), x + 2.4, 1, -44.7, 0, 0, 1.25); }
  b.box(white, 21.6, .26, .8, 0, 14.25, -44.2).box(white, .26, 12.7, .8, -10.7, 1.75, -44.2).box(white, .26, 12.7, .8, 10.7, 1.75, -44.2).box(white, 21.6, .22, .8, 0, 1.6, -44.2);
  // Neon.
  b.box(pink, W - 1, .045, .045, 0, 6.6, -.36).box(teal, W - 1, .045, .045, 0, 6.42, -.36);
  const sm = new THREE.MeshBasicMaterial({ map: textTex('Starlite', '400 190px Yellowtail', '#ffffff'), transparent: true, side: THREE.DoubleSide, depthWrite: false }); sm.color.setHex(0xff3f92).multiplyScalar(5); house.mats.push([sm, sm.color.clone(), .5]);
  group.add(plane(sm, 8.5, 2.1, -9.5, 5.1, -.36, Math.PI)); for (const x of [-15, -9.5, -4.5]) r.lamps.push(lamp(x, 5.6, -1.6, 0xff4a94, 12, { reach: 12, kind: 'accent' })); for (const x of [5, 15]) r.lamps.push(lamp(x, 6.2, -1.4, 0x3fdccb, 6, { reach: 10, kind: 'accent' }));
  // Snack bar: chrome diner front with a striped awning.
  const stripe = new THREE.MeshStandardMaterial({ map: canvasTex(512, 32, g => { for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#efe6d4' : '#b32031'; g.fillRect(i * 32, 0, 32, 32); } }), side: THREE.DoubleSide, roughness: .85 });
  b.box(mat(0x4b9e95, .35), 5, 1.0, 1.2, 10.5, 0, -1.5, { solid: true, round: .05 }).box(steel, 5.2, .06, 1.4, 10.5, 1, -1.5).box(mat(0x2a1a12, .8), 4.6, 1.5, .1, 10.5, 1.15, -.42);
  for (let i = 0; i < 3; i++) b.box(steel, 5.02, .03, 1.24, 10.5, .25 + i * .22, -1.5);
  const aw = plane(stripe, 5.4, 1.6, 10.5, 3.05, -1.2, Math.PI, 0); aw.rotation.x = -1.0; aw.castShadow = true; group.add(aw);
  for (let i = 0; i < 6; i++) { const x = 8.4 + i * .84; b.cyl(steel, .02, .02, .25, x, 2.55, -1.3).geo(warm, new THREE.SphereGeometry(.06, 14, 10), x, 2.5, -1.3); } r.lamps.push(lamp(9.3, 2.4, -1.5, 0xffb45e, 9, { reach: 9 }), lamp(11.7, 2.4, -1.5, 0xffb45e, 9, { reach: 9 }));
  station(r, group, 'popcorn', 8.95, 1.06, -1.75, { row: 3, gap: .32, turn: Math.PI, box: [1.3, 1.5, 1.2], sign: .62 });
  station(r, group, 'shake', 10.5, 1.06, -1.75, { row: 4, gap: .26, turn: Math.PI, box: [1.5, 1.5, 1.2], sign: .66 });
  station(r, group, 'nachos', 12.05, 1.06, -1.75, { row: 3, gap: .34, turn: Math.PI, box: [1.3, 1.5, 1.2], sign: .56 });
  // Cars.
  const parts = carParts(), palette = [0x15706b, 0x8f1c1c, 0xd1a23a, 0xc9647f, 0x1f4583, 0xd9d2bf], cars = []; for (const z of [-13, -21, -29]) for (const x of [-9.75, -3.25, 3.25, 9.75]) cars.push({ x, y: 0, z });
  const paint = new THREE.MeshPhysicalMaterial({ roughness: .32, metalness: .35, clearcoat: 1, clearcoatRoughness: .05 });
  const M = { paint, chrome: mats.metal(0xe6e9ee, .06), dark: mat(0x0c0c0e, .75), cloth: mats.leather(0xcfc3a6), lamp: neon(0xffdfae, 1.4), tail: neon(0xff1808, 3) };
  for (const k in M) { const im = instanced(parts[k], M[k], cars); if (k === 'paint') cars.forEach((c, i) => im.setColorAt(i, new THREE.Color(palette[(i * 5 + 1) % 6]))); group.add(im); }
  group.add(instanced(new THREE.BoxGeometry(1.42, .42, .012).rotateX(-.52).translate(0, 1.08, -.62), new THREE.MeshStandardMaterial({ color: 0xbfd8e6, transparent: true, opacity: .12, roughness: .02, depthWrite: false }), cars, false));
  cars.forEach((c, i) => {
    b.solid(c.x - 1, c.x + 1, c.z - 2.5, c.z + 2.5, 0, 1.2);
    [[-.38, .16], [.38, .16], [-.38, 1.02], [.38, 1.02]].forEach(([dx, dz], k) => r.seats.push({ id: `drivein:${i * 4 + k}`, x: c.x + dx, y: .06, z: c.z + dz, label: `car ${i + 1}, ${k < 2 ? 'front' : 'back'}`, eye: k < 2 ? 1.36 : 1.44, exit: { x: c.x + (dx < 0 ? -1.5 : 1.5), z: c.z + dz } }));
    r.props['horn' + i] = play => play('horn'); r.interact.push({ x: c.x, y: .9, z: c.z - 2.2, label: () => 'Honk', act: a => a.prop('horn' + i) });
    b.cyl(steel, .03, .045, 1.25, c.x + 1.95, 0, c.z, { seg: 12 }).cyl(M.dark, .16, .2, .08, c.x + 1.95, 0, c.z).box(steel, .2, .27, .13, c.x + 1.95, 1.2, c.z, { round: .04 }).box(M.dark, .15, .14, .02, c.x + 1.95, 1.29, c.z + .06);
  });
  for (const [x, z] of [[-26, -8], [-26, -34]]) r.lamps.push(lamp(x, 34, z, 0x9db8ff, 420, { to: [0, 0, z - 4], cone: [40, 70], reach: 95, kind: 'moon' }));
  desk(r, b, 2.8, -1.8, { trim: steel });
  // Festoon lights and trees.
  const bulbs = []; for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { b.cyl(wood, .07, .1, 5, s * 16.3, 0, -5 - i * 12, { seg: 10 }); r.lamps.push(lamp(s * 15.6, 4, -11 - i * 10, 0xffb25c, 15, { reach: 13 })); if (i < 3) for (let k = 0; k <= 18; k++) { const t = k / 18; bulbs.push({ x: s * 16.3, y: 4.85 - Math.sin(t * Math.PI) * 1.1, z: -5 - (i + t) * 12 }); } }
  group.add(instanced(new THREE.SphereGeometry(.05, 10, 8), warm, bulbs, false)); trees(group, 110, i => { const s = i % 3; return { x: s === 2 ? -44 + rand() * 88 : (s ? 1 : -1) * (20.5 + rand() * 20), y: -.2, z: s === 2 ? -52 - rand() * 18 : 2 - rand() * 62, s: .75 + rand() * .75, ry: rand() * 6 }; });
  b.flush();
  const sky = nightSky(); sky.position.set(0, 0, -20); group.add(sky);
  r.update = (dt, t, c) => { house.set(c.house, Math.sin(t * 41) * Math.sin(t * 1.3) > .97 ? .6 : 1); sky.material.uniforms.uT.value = t; };
  r.level = (kind, h) => kind === 'moon' ? 1 : kind === 'accent' ? .6 + .4 * h : .25 + .75 * h; r.key = 2.6; r.ambient = .5; r.envAt = [0, 2.2, -16]; r.mirror = r.wet;
  return r;
}

export function nightSky(glow = [.05, .028, .06]) {
  const m = new THREE.Mesh(new THREE.SphereGeometry(150, 40, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: { uT: { value: 0 }, uGlow: { value: V(...glow) } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; uniform float uT; uniform vec3 uGlow; float h(vec3 p){ return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5); }
      float n(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){ vec3 q = normalize(d); float y = max(q.y,0.); vec3 c = mix(uGlow,vec3(.0025,.004,.014),pow(y,.38));
        for(int i=0;i<3;i++){ vec3 p = q*(70.+float(i)*60.), g = floor(p); float r = h(g); vec3 o = vec3(h(g+1.),h(g+2.),h(g+3.))*.6+.2; c += step(.965,r)*smoothstep(.17,0.,length(fract(p)-o))*(.25+3.*pow(h(g+4.),9.))*(.7+.3*sin(uT*(1.+r*3.)+r*400.))*smoothstep(.02,.25,y)*mix(vec3(1.,.85,.7),vec3(.75,.87,1.),h(g+6.)); }
        vec3 m = normalize(vec3(-.55,.62,-.55)); float a = distance(q,m), disc = smoothstep(.047,.044,a);
        c = mix(c, vec3(1.5,1.45,1.3)*(.55+.6*n(q*46.)), disc)+vec3(.05,.055,.075)*exp(-a*7.);
        float cl = n(q*vec3(3.,9.,3.)+vec3(uT*.01,0.,0.))*.6+n(q*vec3(7.,20.,7.))*.4; c = mix(c, uGlow*.55+vec3(.02)*exp(-a*3.), smoothstep(.5,.85,cl)*smoothstep(.75,.05,y)*.7);
        gl_FragColor = vec4(c,1.); }`,
  })); m.renderOrder = -10; return m;
}

/** Conifers from crossed sprays of needles. */
export function trees(group, count, place) {
  const t = canvasTex(256, 128, (g, w, h) => { for (let i = 0; i < 520; i++) { const x = rand() * w, k = 1 - x / w, y = h / 2 + (rand() - .5) * h * .14, a = (rand() > .5 ? 1 : -1) * (.5 + rand() * .7); g.strokeStyle = `hsl(${105 + rand() * 45} ${22 + rand() * 20}% ${9 + rand() * 15}%)`; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 26, y + Math.sin(a) * h * .5 * (.25 + k * .75)); g.stroke(); } g.fillStyle = '#1b130c'; g.fillRect(0, h / 2 - 2, w * .9, 4); });
  const m = new THREE.MeshStandardMaterial({ map: t, alphaTest: .35, side: THREE.DoubleSide, roughness: 1 }), b = new Builder(new THREE.Group());
  for (let l = 0; l < 17; l++) { const y = 1 + l * .48, R = (1 - l / 18) * 2.3 + .15, n = 7; for (let i = 0; i < n; i++) { const g = new THREE.PlaneGeometry(R, R * .55).translate(R / 2, 0, 0).rotateX(-1.25 + (i % 2) * .5).rotateZ(-.34); b.geo(m, g, 0, y, 0, 0, i / n * 6.283 + l * 1.3); } }
  b.cyl(mats.wood(0x2a1d12), .04, .16, 9, 0, 0, 0, { seg: 8 }); b.flush(); const spots = Array.from({ length: count }, (_, i) => place(i));
  for (const c of b.group.children) group.add(instanced(c.geometry, c.material, spots, false));
}

function carParts() {
  const g = new THREE.Group(), b = new Builder(g), K = {}, k = n => K[n] ??= new THREE.MeshBasicMaterial({ name: n }), P = k('paint'), C = k('chrome'), X = k('dark'), S = k('cloth');
  // Side profiles in (z, y), extruded across the width. The shape's x axis becomes z.
  const side = (pts, width, bevel = .05) => { const s = new THREE.Shape(); pts(s); const e = new THREE.ExtrudeGeometry(s, { depth: width - bevel * 2, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 }); e.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2); return e; };
  const arch = (s, z) => { s.lineTo(z - .43, .27); s.absarc(z, .33, .43, Math.PI + .14, -.14, true); };
  const body = side(s => { s.moveTo(-2.42, .3); s.quadraticCurveTo(-2.5, .55, -2.42, .74); s.quadraticCurveTo(-1.6, .84, -.72, .86); s.lineTo(-.6, .5); s.lineTo(1.22, .5); s.lineTo(1.32, .86); s.quadraticCurveTo(2, .86, 2.48, .76); s.lineTo(2.46, .32); s.lineTo(1.93, .27); s.absarc(1.5, .33, .43, -.14, Math.PI + .14, false); s.lineTo(-1.07, .27); s.absarc(-1.5, .33, .43, -.14, Math.PI + .14, false); s.closePath(); }, 1.82, .06);
  b.geo(P, body);
  for (const x of [-1, 1]) {
    b.geo(P, side(s => { s.moveTo(-.8, .4); s.lineTo(-.76, .85); s.quadraticCurveTo(.4, .82, 1.4, .86); s.lineTo(1.4, .4); s.closePath(); }, .13, .035), x * .845, 0, 0);
    b.geo(P, side(s => { s.moveTo(.9, .8); s.quadraticCurveTo(1.7, .9, 2.62, 1.12); s.quadraticCurveTo(2.6, .8, 2.46, .7); s.lineTo(.9, .74); s.closePath(); }, .11, .035), x * .85, 0, 0);
    b.box(C, .015, .035, 4.3, x * .925, .6, 0).box(C, .015, .015, 2.6, x * .925, .5, .1); b.box(C, .03, .025, .16, x * .92, .74, .5);
    b.geo(C, new THREE.CylinderGeometry(.022, .022, .5, 10), x * .73, 1.08, -.62, -.52);
    for (const o of [.5, .73]) { b.geo(C, new THREE.TorusGeometry(.1, .022, 10, 24), x * o, .62, -2.5); b.geo(k('lamp'), new THREE.SphereGeometry(.09, 18, 12), x * o, .62, -2.47, 0, 0, 0, [1, 1, .4]); }
    b.geo(k('tail'), new THREE.ConeGeometry(.055, .22, 16), x * .85, .96, 2.6, Math.PI / 2); b.geo(C, new THREE.TorusGeometry(.06, .016, 8, 18), x * .85, .96, 2.52);
    for (const z of [-1.5, 1.5]) { b.geo(X, new THREE.TorusGeometry(.25, .095, 12, 32), x * .8, .33, z, 0, Math.PI / 2); b.geo(S, new THREE.TorusGeometry(.235, .02, 6, 32), x * .893, .33, z, 0, Math.PI / 2); b.cyl(C, .19, .19, .16, x * .8, .25, z, { rz: Math.PI / 2, seg: 28 }); b.geo(C, new THREE.SphereGeometry(.09, 16, 10), x * .885, .33, z, 0, 0, 0, [.4, 1, 1]); }
    b.geo(C, new THREE.SphereGeometry(.075, 16, 12), x * .97, .98, -.45, 0, 0, 0, [1, .7, .5]);
  }
  for (const z of [-2.54, 2.56]) { b.geo(C, new THREE.CapsuleGeometry(.075, 1.72, 6, 16), 0, .4, z, 0, 0, Math.PI / 2); for (const x of [-.5, .5]) b.geo(C, new THREE.CapsuleGeometry(.06, .14, 6, 12), x, .44, z + Math.sign(z) * .05); }
  for (let i = 0; i < 4; i++) b.box(C, .72, .014, .02, 0, .5 + i * .05, -2.52); b.box(X, .74, .24, .02, 0, .47, -2.5).box(C, 1.5, .025, .03, 0, 1.28, -.75).box(C, .03, .03, 1.5, 0, .87, -1.5);
  b.box(X, 1.6, .16, .2, 0, .76, -.6, { round: .06 }).box(X, 1.55, .02, 1.8, 0, .5, .3); b.geo(X, new THREE.TorusGeometry(.17, .013, 8, 36), -.38, .93, -.32, -.45); b.geo(C, new THREE.CylinderGeometry(.012, .012, .3, 8), -.38, .87, -.43, 1.1);
  for (const z of [.2, 1.06]) { b.geo(S, cushion(1.5, .16, .5, .06, .02), 0, .56, z - .05); for (const x of [-.375, .375]) b.geo(S, cushion(.73, .44, .15, .06, .02), x, .8, z + .23, .17); }
  b.flush(); return Object.fromEntries(g.children.map(m => [m.material.name, m.geometry]));
}
