// The foyer, after the big Belgian multiplexes: glass front, ticket wall, candy shop.
import * as THREE from 'three';
import { Builder, pieces, SHELL, SHY, LID, mat, mats, neon, textTex, canvasTex, plane, halo, instanced, cushion, rand, clamp, luck } from './kit.js';
import { CARS, DOOR, NO_CAR, doorWall, nightSky, trees } from './rooms.js';
import { lamp } from './lamps.js';
import { popGeo, corn, station } from './items.js';
import { still } from './films.js';
import { livePoster } from './posters.js';
import { closet } from './closet.js';
import { museum, notice } from './museum.js';

export const LOBBY = { x: 18, z: 9, h: 7.4 };
export const SHOP = { x: 3.5, z0: -9.3, z1: -14 };
export const GAP = { x0: -2.72, x1: -1.82, h: 2.15 }, VAULT = { x: 3.2, z: -20.4, h: 3.3 };
export const VENUES = {
  imax: { no: 1, title: 'IMAX', sub: 'Laser', font: '900 150px Urbanist', color: '#6f9bff', glow: 0x2f6bff, at: [-18.3, 0], rot: Math.PI / 2 },
  palace: { no: 2, title: 'The Palace', sub: 'Golden age', font: '400 118px Limelight', color: '#ffcf7a', glow: 0xffa63c, at: [-12, -9.3], rot: 0 },
  starship: { no: 3, title: 'Deck Nine', sub: 'Now boarding', font: '400 88px Michroma', color: '#7ce8ff', glow: 0x2fd0ff, at: [12, -9.3], rot: 0 },
  drivein: { no: 4, title: 'Starlite', sub: 'Drive-in', font: '400 140px Yellowtail', color: '#ff9cc8', glow: 0xff3f92, at: [18.3, 0], rot: -Math.PI / 2 },
};
/** A room without a wall in common with the foyer: you design it yourself in the level editor. */
export const STUDIO = { no: 5, title: 'Room 5', sub: 'Yours', font: '900 110px Urbanist', color: '#8ff0b4', glow: 0x37e08a, at: [0, -44], rot: 0 };
/** The ground of the planet where Deck Nine is. You only get there with the lander. */
export const GROUND = { no: 6, title: 'The surface', sub: 'Open air', font: '400 88px Michroma', color: '#ffc58a', glow: 0xff9a4a, at: [0, -110], rot: 0 };
export const HALLS = { ...VENUES, studio: STUDIO, surface: GROUND };
const SOFFIT = 4.3, EDGE = -4.7;
export const MOON = new THREE.Vector3(.2, .37, .9).normalize();

export function lobby() {
  const group = new THREE.Group(), b = new Builder(group), { x: X, z: Z, h: H } = LOBBY;
  const room = { name: 'lobby', group, props: {}, interact: [], floor: () => 0, doors: {}, lamps: [], hard: true, colliders: b.colliders };
  const navy = mats.plaster(0x15277c), white = mats.plaster(0xe2e1df), dark = mat(0x101115, .5), steel = mats.metal(0x9a9da3, .36), blackSteel = mats.metal(0x2a2c31, .4), concrete = mats.concrete(0x85868a), graphite = mats.plaster(0x3a3f52), walnut = mats.slats(0x7a4c2c), gloss = mat(0xf1f2f4, .16), oak = mats.wood(0xa8794d);
  const gilt = mats.metal(0xb98235, .3), ICE = ['The ice cream machine is broken.', 'It is being cleaned. It is always being cleaned.', 'Somebody is on the way to fix it. They left in 1993.', 'You could have a milkshake. They look the same in the dark.']; let ice = 0;
  const warmLens = neon(0xffd9a8, 9), coolLed = neon(0xeaf1ff, 5), blueLed = neon(0x3d63ff, 4);
  const down = (x, y, z, c, p, o = {}) => { room.lamps.push(lamp(x, y - .03, z, c, p, { cone: [20, 50], reach: 12, ...o })); b.geo(warmLens, new THREE.CircleGeometry(.075, 18), x, y - .013, z, Math.PI / 2); b.geo(dark, new THREE.TorusGeometry(.09, .014, 6, 24), x, y - .008, z, Math.PI / 2); };

  /** Everything `build` adds hangs together, so that the level editor can move it: shapes, lamps, seats, walls and what you can do there. */
  const piece = pieces(room, b, group);

  // Floors: polished stone in the hall, carpet under the low ceiling where the doors are.
  room.mirror = mats.tile(0x6b6660, 2, 1.8); const carpet = mats.carpet(0x2b2a2e, 0x55525a, .2);
  piece('floor-hall', 'Floor of the hall', 0, (Z + EDGE) / 2, 0, () => b.box(room.mirror, X * 2, .2, Z - EDGE, 0, -.2, (Z + EDGE) / 2), SHY); piece('floor-doors', 'Floor by the doors', 0, (EDGE - Z) / 2, 0, () => b.box(carpet, X * 2, .2, Z + EDGE, 0, -.2, (EDGE - Z) / 2).box(steel, X * 2, .008, .04, 0, -.002, EDGE), SHY);
  // Ceilings.
  piece('ceiling', 'High ceiling', 0, 0, 0, () => b.box(graphite, X * 2, .3, Z * 2, 0, H, 0), LID);
  piece('low-ceiling', 'Low ceiling by the doors', 0, (EDGE - Z) / 2, 0, () => { b.box(white, X * 2, H - SOFFIT, Z + EDGE, 0, SOFFIT, (EDGE - Z) / 2); for (let i = 0; i < 9; i++) { const x = -16 + i * 4; if (Math.abs(x) > 3.6) down(x, SOFFIT, -6.2, 0xffd9ad, 13); } down(-1.5, SOFFIT, -6.6, 0xffd9ad, 11); down(1.5, SOFFIT, -6.6, 0xffd9ad, 11); }, LID);
  const beams = piece.open('beams', 'Beams and pipes', 0, 0, 0, LID); for (let i = 0; i < 7; i++) b.box(blackSteel, X * 2, .34, .16, 0, H - .34, EDGE + 1.9 + i * 1.95); for (let i = -4; i <= 4; i++) b.box(blackSteel, .1, .16, Z - EDGE, i * 4.2, H - .5, (Z + EDGE) / 2);
  for (const y of [6.2, 6.6]) b.cyl(steel, .11, .11, 36, 0, y - 18, -3.9 + (y - 6.2), { rz: Math.PI / 2, seg: 20 }); beams();

  // Walls around the doors.
  // Three pieces each: beside the doors and above them. What keeps you inside the building stays where it is.
  for (const [id, width] of [['palace', 12], ['starship', 12], ['imax', 18.6], ['drivein', 18.6]]) { const { at: [x, z], rot, title } = VENUES[id], side = (width - DOOR.w) / 2, c = Math.cos(rot), s = Math.sin(rot); for (const [part, name, u, w, y, h] of [['left', 'Wall left of', -(DOOR.w + side) / 2, side, 0, H], ['right', 'Wall right of', (DOOR.w + side) / 2, side, 0, H], ['top', 'Wall above', 0, DOOR.w, DOOR.h, H - DOOR.h]]) { const px = x + u * c + .16 * s, pz = z - u * s + .16 * c, along = Math.abs(c) > .5; piece(`wall-${id}-${part}`, `${name} ${title}`, px, pz, rot, () => { const k = new Builder(new THREE.Group()); k.box(walnut, w, h, .28, 0, y, 0); k.flush(); k.group.position.set(px, 0, pz); k.group.rotation.y = rot; group.add(k.group); const a = (along ? w : .28) / 2, d = (along ? .28 : w) / 2; b.solid(px - a, px + a, pz - d, pz + d, y, H); }, SHELL); } }
  const gap = DOOR.w / 2;
  for (const s of [-1, 1]) for (const [z0, z1] of [[-Z - 1, -gap], [gap, Z + 1]]) b.solid(s < 0 ? -X - 1 : X, s < 0 ? -X : X + 1, z0, z1);
  for (const s of [-1, 1]) { b.solid(Math.min(s * (12 + gap), s * (X + 1)), Math.max(s * (12 + gap), s * (X + 1)), -Z - .3, -Z); b.solid(Math.min(s * 3.5, s * (12 - gap)), Math.max(s * 3.5, s * (12 - gap)), -14.4, -Z); }
  b.solid(-X - 1, X + 1, Z - .25, Z + 1);

  /* Candy shop, a bright yellow box behind the hall. */
  const yellow = mats.plaster(0xf2a100), pale = mats.tile(0xc9c6bf, 2, 1.2), S = SHOP, L = S.z0 - S.z1, mid = (S.z0 + S.z1) / 2;
  b.box(pale, 7, .2, L + .3, 0, -.2, mid + .15).box(white, 7, .2, L, 0, 3.5, mid);
  // The back wall has a piece that can move: secret.js knows about it.
  b.box(yellow, 3.5 + GAP.x0, 3.5, .2, (GAP.x0 - 3.5) / 2, 0, S.z1 - .1, { solid: true }).box(yellow, 3.5 - GAP.x1, 3.5, .2, (3.5 + GAP.x1) / 2, 0, S.z1 - .1, { solid: true }).box(yellow, GAP.x1 - GAP.x0, 3.5 - GAP.h, .2, (GAP.x0 + GAP.x1) / 2, GAP.h, S.z1 - .1); room.yellow = yellow;
  for (const [s, n] of [[-1, 'left'], [1, 'right']]) { piece('shop-side-' + n, `Candy shop: ${n} wall`, s * 3.6, mid, 0, () => { b.box(yellow, .2, 3.5, L, s * 3.6, 0, mid, { solid: true }); }, SHELL); piece('shop-front-' + n, `Candy shop: front, ${n}`, s * 4.74, -9.14, 0, () => { b.box(white, 2.52, SOFFIT, .28, s * 4.74, 0, -9.14, { solid: true }).box(gloss, .16, 3.5, .5, s * 3.5, 0, -9.12); }, SHELL); }
  const arch = piece.open('shop-sign', 'Candy shop: sign', 0, -9.12, 0, { ...SHELL, y: 3.5 }); b.box(gloss, 7.16, .8, .5, 0, 3.5, -9.12).box(coolLed, 6.8, .02, .03, 0, 3.485, -8.9);
  const words = (t, w, h, x, y, z, ry, size = 210) => { const m = new THREE.MeshStandardMaterial({ map: textTex(t, `800 ${size}px Urbanist`, '#ffffff', { w: 1024, h: 1024 * h / w | 0 }), transparent: true, roughness: .5, emissive: 0xffffff, emissiveIntensity: .9, depthWrite: false }); m.emissiveMap = m.map; group.add(plane(m, w, h, x, y, z, ry)); };
  const sign = new THREE.MeshBasicMaterial({ map: textTex('candy', '900 230px Urbanist', '#ffffff'), transparent: true, depthWrite: false }); sign.color.setHex(0xffb52a).multiplyScalar(3); group.add(plane(sign, 2.6, .65, 0, 3.92, -8.862)); arch();
  const board = piece.open('menu', 'Menu board', 0, -12.713, 0, { y: 2.98, on: 'air' }), menu = canvasTex(2048, 300, (g, w, h) => { g.fillStyle = '#0a1238'; g.fillRect(0, 0, w, h); [['popcorn', 'small € 9.00', 'medium € 9.40', 'large € 9.41'], ['drinks', 'ice € 4.00', 'ice with some drink € 4.50', 'no ice: ask the manager'], ['snacks', 'nachos € 7, cheese € 8', 'sweets: by the gram, like gold', 'we also take kidneys']].forEach(([t, ...l], i) => { const x = 50 + i * 683; g.fillStyle = '#ffb52a'; g.font = '900 76px Urbanist'; g.fillText(t, x, 84); g.fillStyle = '#fff'; g.font = '700 44px Urbanist'; l.forEach((k, j) => g.fillText(k, x, 148 + j * 56, 600)); if (i) { g.fillStyle = '#ffffff30'; g.fillRect(x - 40, 30, 3, h - 60); } }); }), menuM = new THREE.MeshBasicMaterial({ map: menu }); menuM.color.setScalar(1.35); b.box(dark, 6.2, .96, .05, 0, 2.5, -12.74); for (const x of [-2.6, 2.6]) b.cyl(blackSteel, .008, .008, .06, x, 3.45, -12.74, { seg: 8 }); group.add(plane(menuM, 6.08, .89, 0, 2.98, -12.713)); board();
  piece('word-crunchy', 'Word: crunchy', -3.488, mid, Math.PI / 2, () => words('crunchy', 2, .5, -3.488, 2.95, mid, Math.PI / 2, 190), { y: 2.95, on: 'wall' }); piece('word-ice-cold', 'Word: ice cold', 3.488, mid, -Math.PI / 2, () => words('ice cold', 2, .5, 3.488, 2.95, mid, -Math.PI / 2, 190), { y: 2.95, on: 'wall' });
  for (const x of [-2.3, 0, 2.3]) for (const z of [-10.3, -12.6]) down(x, 3.5, z, 0xffedd0, 9, { cone: [35, 65], reach: 7 });
  // Popcorn cabinet along the back wall.
  const red = mat(0xb5121f, .3), glass = new THREE.MeshStandardMaterial({ color: 0xdfeaf2, transparent: true, opacity: .1, roughness: .03, metalness: .1, depthWrite: false }), px = -.0, pz = -13.4, puff = popGeo(0), heap = [], cabinet = piece.open('popcorn-machine', 'Popcorn machine', px, pz, 0, { on: 'floor' });
  b.solid(px - 1.71, px + 1.71, S.z1, pz + .485); b.box(gloss, 3.4, .95, .95, px, 0, pz, { round: .03 }).box(dark, 3.42, .04, .97, px, .95, pz).box(red, 3.4, .32, .9, px, 2.15, pz, { round: .04 }).box(neon(0xffd08a, 7), 3.1, .02, .5, px, 2.135, pz);
  for (const x of [-1.68, 0, 1.68]) for (const z of [-.42, .42]) b.box(steel, .035, 1.18, .035, px + x, .98, pz + z); for (const z of [-.43, .43]) b.box(glass, 3.36, 1.15, .008, px, .99, pz + z);
  for (let i = 0; i < 1900; i++) { const x = rand() * 2 - 1, z = rand() * 2 - 1, top = .42 + .2 * Math.sin(x * 5 + 1) + .1 * Math.sin(z * 4); heap.push({ x: px + x * 1.62, y: 1.0 + (rand() > .35 ? top : rand() * top), z: pz + z * .38, s: .95 + rand() * .4, rx: rand() * 6, ry: rand() * 6 }); }
  const pile = instanced(puff, corn, heap, false); group.add(pile); const hop = instanced(puff, corn, Array.from({ length: 40 }, () => ({ x: px, y: 1.5, z: pz })), false); hop.frustumCulled = false; group.add(hop);
  for (const x of [-.85, .85]) { b.cyl(steel, .24, .18, .24, px + x, 1.74, pz, { seg: 32 }); b.cyl(steel, .015, .015, .2, px + x, 1.95, pz); } room.lamps.push(lamp(px, 2.05, pz, 0xffbe6a, 5, { reach: 4 })); cabinet();
  // Everything to take away stands filled on lit trays, in front of where it is made.
  const popcorn = piece.open('popcorn', 'Popcorn counter', px, -12.72, 0, { on: 'floor' }); b.box(gloss, 2.5, .9, .42, px, 0, -12.72, { solid: true, round: .03 }).box(oak, 2.56, .03, .46, px, .9, -12.72);
  station(room, group, 'popcorn', px, .93, -12.7, { row: 5, gap: .36, box: [3.3, 1.5, 1.3], reach: 3.6, sign: .66 }); popcorn();
  // Pick and mix down the left side.
  const colors = [0xd81e3a, 0xf6b400, 0x2fa84f, 0x2c6fd6, 0xe85f9c, 0xf07a1c, 0x7a3fc0, 0xf4efe6], bits = colors.map(() => []);
  const mix = piece.open('pick-and-mix', 'Pick and mix', -3.1, -11.2, Math.PI / 2, { on: 'floor' }); b.box(gloss, .7, .9, 3.6, -3.1, 0, -11.2, { solid: true, round: .02 });
  for (let tier = 0; tier < 3; tier++) { const y = .92 + tier * .42, x = -2.98 - tier * .16; b.box(steel, .42, .02, 3.6, x, y + .0, -11.2).box(coolLed, .012, .012, 3.5, x + .19, y + .36, -11.2);
    for (let i = 0; i < 9; i++) { const z = -12.8 + i * .4, c = (i * 3 + tier * 2) % 8; b.box(glass, .008, .2, .37, x + .2, y + .02, z).box(gloss, .4, .22, .012, x, y + .02, z + .2); for (let k = 0; k < 46; k++) bits[c].push({ x: x + (rand() - .5) * .34, y: y + .04 + rand() * .12, z: z + (rand() - .5) * .33, s: .8 + rand() * .6, ry: rand() * 6 }); } }
  bits.forEach((l, i) => group.add(instanced(i % 2 ? new THREE.SphereGeometry(.02, 10, 8) : cushion(.05, .022, .032, .01, 0, 7), mat(colors[i], .28), l, false))); mix();
  const sweets = piece.open('sweets', 'Sweets counter', -2.66, -10.6, Math.PI / 2, { on: 'floor' }); b.box(oak, .46, .03, 1.5, -2.66, .9, -10.6).box(gloss, .42, .9, 1.44, -2.66, 0, -10.6, { solid: true, round: .02 });
  station(room, group, 'sweets', -2.64, .93, -10.6, { row: 4, gap: .32, turn: Math.PI / 2, box: [1.1, 1.6, 3.4], sign: .56 }); sweets();
  // Fridge and drinks tap on the right.
  const fridge = piece.open('fridge', 'Fridge', 3.1, -12.2, -Math.PI / 2, { on: 'floor' }); b.solid(2.65, 3.5, -13.3, -11.1); b.box(dark, .4, 2.3, 2.2, 3.3, 0, -12.2).box(dark, .8, .18, 2.2, 3.1, 0, -12.2).box(dark, .8, .1, 2.2, 3.1, 2.2, -12.2).box(dark, .8, 2.3, .06, 3.1, 0, -13.27).box(dark, .8, 2.3, .06, 3.1, 0, -11.13).box(neon(0xe8f1ff, 1.3), .02, 1.98, 1.98, 3.09, .2, -12.2); const cans = colors.map(() => []);
  for (let s = 0; s < 5; s++) { b.box(steel, .34, .015, 2.04, 2.9, .2 + s * .4, -12.2); for (let i = 0; i < 24; i++) cans[(s + Math.floor(i / 4)) % 8].push({ x: 2.78, y: .29 + s * .4, z: -13.13 + i * .081 }); }
  cans.forEach((l, i) => group.add(instanced(new THREE.CylinderGeometry(.031, .031, .15, 16), mat(colors[i], .25, .5), l, false))); b.box(glass, .01, 2, 2, 2.66, .2, -12.2); for (const z of [-13.2, -12.2, -11.2]) b.box(blackSteel, .04, 2.05, .05, 2.67, .18, z); room.lamps.push(lamp(2.3, 1.6, -12.2, 0xdfeaff, 2.6, { reach: 4 })); fridge();
  const tap = piece.open('soda', 'Drinks tap', 3.1, -10.15, -Math.PI / 2, { on: 'floor' }); b.box(gloss, .8, .92, 1.5, 3.1, 0, -10.15, { solid: true, round: .02 }).box(blackSteel, .5, .75, 1.3, 3.2, .95, -10.15, { round: .04 }).box(dark, .3, .03, 1.2, 2.85, .95, -10.15); [0xd3202e, 0xf07a1c, 0x2fa84f, 0x2c6fd6].forEach((c, i) => b.box(neon(c, 1.6), .012, .2, .22, 2.944, 1.38, -10.6 + i * .3).cyl(steel, .014, .01, .12, 2.88, 1.24, -10.6 + i * .3, { seg: 12 }));
  station(room, group, 'soda', 2.86, .985, -10.15, { row: 4, gap: .3, turn: -Math.PI / 2, box: [1, 1.5, 1.7], sign: .82 }); tap();
  // Two islands: nachos under a heat lamp, milkshakes beside them.
  const island = x => { b.geo(gloss, new THREE.CylinderGeometry(.5, .45, .92, 56), x, .46, -11).geo(oak, new THREE.CylinderGeometry(.55, .55, .04, 56), x, .94, -11).geo(blueLed, new THREE.TorusGeometry(.48, .008, 6, 60), x, .04, -11, Math.PI / 2); b.solid(x - .48, x + .48, -11.48, -10.52, 0, 1); };
  for (const [kind, name, x, more] of [['nachos', 'Nachos counter', -1.12, { row: 2, gap: .34, sign: .6 }], ['shake', 'Milkshake counter', 1.12, { row: 3, gap: .24, sign: .64 }]]) piece(kind, name, x, -11, 0, () => { island(x); station(room, group, kind, x, .96, -10.9, { box: [1.1, 1.3, 1.1], ...more }); b.geo(red, new THREE.LatheGeometry([[.02, .12], [.05, .11], [.14, 0], [.135, 0]].map(p => new THREE.Vector2(...p)), 36), x, 2.5, -10.95).cyl(blackSteel, .006, .006, .88, x, 2.62, -10.95, { seg: 8 }).geo(warmLens, new THREE.SphereGeometry(.05, 18, 12), x, 2.52, -10.95); room.lamps.push(lamp(x, 2.46, -10.95, 0xffc27a, 9, { cone: [30, 58], reach: 4 })); }, { on: 'floor' });

  /* Ticket wall, right of the shop. */
  const ticketWall = piece.open('ticket-wall', 'Ticket wall', 7.75, -8.95, 0, SHELL); b.box(navy, 4.3, SOFFIT, .1, 7.75, 0, -8.95, { solid: true }); const big = new THREE.MeshStandardMaterial({ map: textTex('tickets', '900 300px Urbanist', '#ffffff', { w: 1200, h: 400 }), transparent: true, roughness: .4, emissive: 0xffffff, emissiveIntensity: .8, depthWrite: false }); big.emissiveMap = big.map; group.add(plane(big, 4.1, 1.37, 7.75, 2.6, -8.888)); for (let i = 0; i < 4; i++) down(6.2 + i * 1.03, SOFFIT, -8.1, 0xffe2bd, 13, { to: [6.2 + i * 1.03, 1.4, -8.95], cone: [16, 42], reach: 7 }); ticketWall();
  const arc = new THREE.Shape(); arc.absarc(0, 0, 3.2, 1.06, Math.PI - 1.06, false); arc.absarc(0, 0, 2.6, Math.PI - 1.06, 1.06, true); const counter = new THREE.ExtrudeGeometry(arc, { depth: 1, bevelEnabled: true, bevelSize: .02, bevelThickness: .02, bevelSegments: 3, curveSegments: 40 });
  const tickets = piece.open('ticket-counter', 'Ticket counter', 7.75, -7.3, 0, { on: 'floor' }), cz = -10.05; b.geo(gloss, counter, 7.75, 1.04, cz, Math.PI / 2, 0, 0, [1.25, 1, 1]); b.geo(dark, new THREE.ExtrudeGeometry(arc, { depth: .035, bevelEnabled: false, curveSegments: 40 }), 7.75, 1.1, cz, Math.PI / 2, 0, 0, [1.27, 1.015, 1]); b.solid(5.75, 9.75, -7.75, -6.8, 0, 1.1);
  const till = textTex('RowSix', '900 120px Urbanist', '#ffffff', { w: 512, h: 320, bg: '#0e1c5a' }); for (const x of [6.8, 8.7]) { b.box(blackSteel, .42, .28, .025, x, 1.26, -7.3, { rx: -.12 }).box(blackSteel, .05, .2, .05, x, 1.1, -7.33); group.add(plane(new THREE.MeshBasicMaterial({ map: till }), .39, .25, x, 1.4, -7.283, 0, -.12)); }
  room.interact.push({ x: 7.75, y: 1.2, z: -6.9, reach: 3, label: () => 'Get a ticket', act: c => c.ticket() }); tickets();
  // Self-service kiosks.
  const kiosk = canvasTex(320, 512, (g, w, h) => { g.fillStyle = '#0a143f'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.font = '900 54px Urbanist'; g.fillText('tickets', 26, 74); ['IMAX', 'The Palace', 'Deck Nine', 'Starlite'].forEach((t, i) => { g.fillStyle = i ? '#1b2d7a' : '#f6a800'; g.beginPath(); g.roundRect(26, 112 + i * 86, w - 52, 70, 12); g.fill(); g.fillStyle = i ? '#fff' : '#0a143f'; g.font = '800 34px Urbanist'; g.fillText(t, 46, 158 + i * 86); }); });
  const km = new THREE.MeshBasicMaterial({ map: kiosk }); km.color.setScalar(1.5);
  for (const [i, [x, z, r]] of [[-9.2, -3.2, .5], [-7.9, -2.5, .5], [7.9, -2.5, -.5], [9.2, -3.2, -.5]].entries()) piece('kiosk-' + i, 'Ticket machine', x, z, r, () => { const g = new THREE.Group(), k = new Builder(g); k.box(gloss, .62, 1.75, .3, 0, 0, 0, { round: .05 }).box(dark, .54, .86, .04, 0, .82, .14, { round: .015 }).box(blackSteel, .72, .04, .46, 0, 0, 0, { round: .01 }).box(dark, .3, .1, .05, 0, .56, .14).box(blueLed, .56, .012, .02, 0, 1.72, .15); k.flush(); g.add(plane(km, .46, .74, 0, 1.25, .182)); g.position.set(x, 0, z); g.rotation.y = r; group.add(g); b.solid(x - .32, x + .32, z - .28, z + .28, 0, 1.8); room.interact.push({ x: x + Math.sin(r) * .2, y: 1.25, z: z + Math.cos(r) * .2, reach: 2.2, label: () => 'Get a ticket', act: c => c.ticket() }); });

  /* What is on: a long LED banner along the edge of the low ceiling. */
  const bc = document.createElement('canvas'); bc.width = 4096; bc.height = 170; const bg = bc.getContext('2d'), bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; bt.anisotropy = 8; const bm = new THREE.MeshBasicMaterial({ map: bt }); bm.color.setScalar(1.7);
  const banner = piece.open('banner', 'Banner: what is on', 0, EDGE + .1, 0, { ...SHELL, y: SOFFIT }); b.box(dark, 27.4, 1.3, .16, 0, SOFFIT + .32, EDGE + .1); group.add(plane(bm, 27, 1.12, 0, SOFFIT + .97, EDGE + .19)); b.box(coolLed, X * 2, .03, .03, 0, SOFFIT - .0, EDGE + .04); banner();

  /* Door portals. */
  const screens = {}, colored = {};
  for (const [id, v] of Object.entries(VENUES)) {
    const m = new THREE.Group(); m.position.set(v.at[0], 0, v.at[1]); m.rotation.y = v.rot; group.add(m); const k = new Builder(m), led = colored[id] = neon(v.glow, 4.5), w = 4, h = 4.05;
    // Frame stands proud of the wall; the lining sits inside the opening, so no two faces share a plane.
    for (const s of [-1, 1]) k.box(dark, .9 - .06, h, .24, s * (gap + .06 + .42), 0, .42).box(dark, .06, DOOR.h - .06, .98, s * (gap - .03), .0, .05).box(led, .025, h - .1, .03, s * 1.9, .05, .552).box(led, .018, DOOR.h - .05, .02, s * (gap + .035), 0, .545);
    k.box(dark, DOOR.w + .12, h - DOOR.h, .24, 0, DOOR.h, .42).box(dark, DOOR.w - .001, .06, .98, 0, DOOR.h - .06, .05).box(led, 3.8, .025, .03, 0, h - .06, .552).box(blackSteel, DOOR.w - .13, .012, .94, 0, .0, .05);
    const c = document.createElement('canvas'); c.width = 1024; c.height = 300; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const sm = new THREE.MeshBasicMaterial({ map: t }); sm.color.setScalar(1.5); m.add(plane(sm, 3.62, 1.06, 0, 3.4, .548)); screens[id] = { g: c.getContext('2d'), t };
    k.flush();
    const cs = Math.cos(v.rot), sn = Math.sin(v.rot), out = (x, z) => [v.at[0] + x * cs + z * sn, v.at[1] - x * sn + z * cs];
    const [lx, lz] = out(0, 1.5); room.lamps.push(lamp(lx, 2.4, lz, v.glow, 3.4, { reach: 6 }));
    const leafM = id === 'palace' ? mats.wood(0x4a2413) : id === 'starship' ? mats.metal(0x8c95a3, .3) : id === 'imax' ? mats.plaster(0x14224f) : mats.wood(0x2e3b3a), bar = id === 'palace' ? mats.metal(0xb98235, .25) : steel;
    const leaves = [-1, 1].map(s => { const pivot = new THREE.Group(); pivot.position.set(s * (gap - .075), 0, 0); const q = new Builder(pivot), lw = gap - .085, cx = -s * lw / 2; q.box(leafM, lw - .008, DOOR.h - .1, .055, cx, .022, 0);
      if (s > 0) q.box(blackSteel, .05, DOOR.h - .12, .008, -s * lw - .004, .03, -.0365);
      for (const f of [-1, 1]) { q.box(blackSteel, .2, 1.1, .008, cx - s * .12, 1.12, f * .0325).box(glass, .16, 1.06, .004, cx - s * .12, 1.14, f * .0385).cyl(bar, .016, .016, .8, -s * (lw - .1), .75, f * .085, { seg: 14 }).box(bar, lw - .06, .26, .006, cx, .04, f * .031); for (const y of [.8, 1.5]) q.box(bar, .02, .02, .06, -s * (lw - .1), y, f * .055); } q.flush(); m.add(pivot); return { pivot, s }; });
    const door = room.doors[id] = { open: 0, until: 0, group: m, leaves, x: v.at[0], z: v.at[1] };
    room.props['door:' + id] = play => { if (door.until < performance.now()) play('door'); door.until = performance.now() + 4500; };
    room.interact.push({ x: v.at[0], y: 1.4, z: v.at[1], door: id, reach: 3.4, label: () => door.open > .5 ? null : 'Open the doors', act: c => c.prop('door:' + id) });
    // Belt barriers.
    for (const s of [-1, 1]) piece(`belt-${id}-${s < 0 ? 'left' : 'right'}`, `Belt at ${v.title}, ${s < 0 ? 'left' : 'right'}`, ...out(s * 2.05, 2.35), v.rot, () => { const p = [1.5, 3.2].map(d => out(s * 2.05, d)); for (const [x, z] of p) { b.cyl(blackSteel, .03, .03, .95, x, 0, z, { seg: 20 }).cyl(blackSteel, .16, .18, .03, x, 0, z, { seg: 32 }).cyl(dark, .038, .038, .1, x, .87, z, { seg: 20 }); b.solid(x - .1, x + .1, z - .1, z + .1, 0, 1); } const [[ax, az], [cx2, cz2]] = p; b.box(mat(0x1b3bb0, .8), Math.hypot(cx2 - ax, cz2 - az), .05, .004, (ax + cx2) / 2, .89, (az + cz2) / 2, { ry: Math.atan2(-(cz2 - az), cx2 - ax) }); }, { on: 'floor' });
  }

  /* Room 5 has no wall here, so you step through instead of walking on. */
  piece('room-5', 'Doors of Room 5', 16.2, -9.15, 0, () => {
    const x = 16.2, z = -9.15, led = neon(STUDIO.glow, 4.5), leaf = mats.plaster(0x1d3a30); b.box(dark, 2.1, .32, .2, x, 2.34, z + .1, { round: .02 }); for (const s of [-1, 1]) b.box(dark, .24, 2.34, .2, x + s * .93, 0, z + .1).box(leaf, .79, 2.3, .05, x + s * .405, .02, z + .05).box(steel, .025, .7, .025, x + s * .09, .8, z + .13, { round: .01 }).box(led, .02, 2.62, .02, x + s * 1.06, .02, z + .19);
    b.box(led, 2.14, .02, .02, x, 2.66, z + .19); const m = new THREE.MeshBasicMaterial({ map: textTex('5  Room 5', '900 150px Urbanist', STUDIO.color, { w: 1024, h: 150 }) , transparent: true, depthWrite: false }); m.color.setScalar(1.7); group.add(plane(m, 1.8, .264, x, 2.5, z + .204)); b.solid(x - 1.05, x + 1.05, z, z + .2, 0, 2.7);
    room.lamps.push(lamp(x, 2.3, z + 1.2, STUDIO.glow, 2.4, { reach: 5 })); room.interact.push({ x, y: 1.3, z: z + .2, box: [1.6, 2, .2], reach: 3, label: () => 'Go into Room 5', act: c => c.go('studio') });
  });

  /* Structure: flared concrete columns inside, leaning steel ones at the glass. */
  for (const [n, [x, z, h]] of [[-4.6, EDGE + .1, SOFFIT], [4.6, EDGE + .1, SOFFIT], [-12.6, 2.6, H], [12.6, 2.6, H]].entries()) piece('column-' + (n + 1), 'Column', x, z, 0, () => { const p = [[.34, 0], [.34, h - 1.15], [.42, h - .8], [.68, h - .3], [.98, h]].map(q => new THREE.Vector2(...q)), g = new THREE.LatheGeometry(p, 40), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.6, g.attributes.position.getY(i)); b.geo(concrete, g, x, 0, z).cyl(blackSteel, .355, .355, .12, x, 0, z, { seg: 40 }); b.solid(x - .32, x + .32, z - .32, z + .32); }, SHELL);
  const glassFront = piece.open('glass-front', 'Glass front', 0, Z - .1, 0, SHY); for (let i = -4; i <= 4; i++) if (i) { b.geo(steel, new THREE.CylinderGeometry(.13, .13, 7.65, 28), i * 4 - Math.sign(i) * 1, 3.7, 7.75, -.25); b.cyl(blackSteel, .2, .2, .04, i * 4 - Math.sign(i) * 1, 0, 8.7, { seg: 28 }); }
  b.box(blackSteel, X * 2, .12, .16, 0, 0, Z - .1).box(blackSteel, X * 2, .16, .2, 0, 3.0, Z - .1).box(blackSteel, X * 2, .12, .16, 0, 5.2, Z - .1); for (let i = -9; i <= 9; i++) b.box(blackSteel, .06, H, .12, i * 2, 0, Z - .1); for (let i = 0; i < 13; i++) b.box(steel, X * 2, .015, .13, 0, 5.4 + i * .15, Z - .25, { rx: .5 });
  b.geo(new THREE.MeshStandardMaterial({ color: 0x8fa3b5, transparent: true, opacity: .1, roughness: .02, metalness: .6, depthWrite: false }), new THREE.PlaneGeometry(X * 2, H), 0, H / 2, Z - .1, 0, Math.PI); glassFront();
  for (const x of [-1, 1]) for (const k of [-.12, .12]) b.cyl(steel, .018, .018, 1.2, x * .16, .7, Z - .1 + k, { seg: 14 });
  piece('invite', 'Sign: invite friends', 1.75, Z - .75, Math.PI, () => {
    const x = 1.75, z = Z - .75, t = canvasTex(512, 768, (g, w, h) => { g.fillStyle = '#10204f'; g.fillRect(0, 0, w, h); g.fillStyle = '#f6a800'; g.fillRect(0, 0, w, 18); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '900 92px Urbanist'; g.fillText('Better with', w / 2, 190, 440); g.fillText('friends', w / 2, 290); for (const [i, c] of ['#f6a800', '#ff5a7a', '#7ce8ff'].entries()) { const u = w / 2 + (i - 1) * 120; g.fillStyle = c; g.beginPath(); g.arc(u, 430, 40, 0, 7); g.fill(); g.beginPath(); g.arc(u, 560, 62, Math.PI, 0); g.fill(); } g.fillStyle = '#fff'; g.font = '600 46px Urbanist'; g.fillText('invite them here', w / 2, 680); }), m = new THREE.MeshBasicMaterial({ map: t }); m.color.setScalar(1.2);
    b.cyl(blackSteel, .17, .19, .03, x, 0, z, { seg: 40 }).cyl(blackSteel, .02, .02, 1.05, x, .03, z, { seg: 18 }).box(blackSteel, .44, .64, .035, x, 1.03, z, { round: .012 }); group.add(plane(m, .4, .6, x, 1.35, z - .0185, Math.PI)); b.solid(x - .18, x + .18, z - .18, z + .18, 0, 1.7);
    room.interact.push({ x, y: 1.35, z, box: [.44, .64, .06], label: () => 'Invite friends', act: c => c.invite() });
  }, { on: 'floor' });
  // Ring lamps over the hall.
  for (const [n, [x, y, z, R]] of [[-7.2, 5.5, 1.2, 1.5], [0, 5.9, 2.6, 1.9], [7.2, 5.5, 1.2, 1.5]].entries()) piece('ring-' + n, 'Ring lamp', x, z, 0, () => { b.geo(gloss, new THREE.TorusGeometry(R, .1, 14, 90).scale(1, 1, 1.6), x, y, z, Math.PI / 2).geo(neon(0xf2ecff, 6), new THREE.RingGeometry(R - .07, R + .07, 90), x, y - .165, z, Math.PI / 2).geo(neon(0x5a48ff, 5), new THREE.TorusGeometry(R - .1, .018, 6, 90), x, y, z, Math.PI / 2); for (let i = 0; i < 3; i++) { const a = i * 2.094; b.cyl(steel, .006, .006, H - y, x + Math.cos(a) * R, y, z + Math.sin(a) * R, { seg: 6 }); } room.lamps.push(lamp(x, y - .2, z, 0xeae4ff, 24, { cone: [60, 88], reach: 12 }), lamp(x, y + .4, z, 0x6a5cff, 7, { reach: 5 })); });
  for (const x of [-15, 15]) for (const z of [-3.2, 3.6]) down(x, H - .5, z, 0xffdfba, 38, { cone: [18, 42] });
  // Wall washers and a cove of light under the ceiling on both sides.
  for (const s of [-1, 1]) piece('cove-' + (s < 0 ? 'left' : 'right'), `Wall lights, ${s < 0 ? 'left' : 'right'}`, s * (X - .16), (Z + EDGE) / 2, 0, () => { b.box(blackSteel, .3, .1, Z - EDGE, s * (X - .16), 6.2, (Z + EDGE) / 2).box(neon(0xffd2a0, 7), .05, .02, Z - EDGE - .2, s * (X - .24), 6.31, (Z + EDGE) / 2); for (const z of [-3.6, -.1, 3.4, 7]) room.lamps.push(lamp(s * (X - 1.5), 7, z, 0xffdcb4, 15, { to: [s * X, 2.2, z], cone: [20, 46], reach: 10 }), lamp(s * (X - .5), 6.45, z, 0xffcf9a, 3, { reach: 6 })); }, { ...SHELL, y: 6.2 });
  for (const x of [-9, 0, 9]) room.lamps.push(lamp(x, 7.1, 6.6, 0xffe0bd, 16, { to: [x, 0, 4.6], cone: [25, 60], reach: 13 }));
  // Welcome totem.
  const totem = canvasTex(420, 1400, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#1a34b4'); s.addColorStop(1, '#0d1a5e'); g.fillStyle = s; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.save(); g.translate(250, 780); g.rotate(-Math.PI / 2); g.font = '900 210px Urbanist'; g.fillText('RowSix', 0, 0); g.restore(); g.font = '800 58px Urbanist'; ['Welkom', 'Bienvenue', 'Welcome', 'Willkommen'].forEach((t, i) => { g.globalAlpha = 1 - i * .17; g.fillText(t, 44, 960 + i * 84); }); });
  piece('totem', 'Welcome sign', -6.6, 5.6, .5, () => { const g = new THREE.Group(), k = new Builder(g); k.box(blackSteel, 1.06, .06, .5, 0, 0, 0).box(navy, 1, 3.3, .26, 0, .06, 0, { round: .02 }); k.flush(); const tm = new THREE.MeshBasicMaterial({ map: totem }); for (const f of [0, Math.PI]) { const p = plane(tm, .98, 3.27, Math.sin(f) * .134, 1.71, Math.cos(f) * .134, f); g.add(p); } g.position.set(-6.6, 0, 5.6); g.rotation.y = .5; group.add(g); b.solid(-7.15, -6.05, 5.2, 6.0); });
  /* Posters. Beside every door: what is on in there, and what comes after it. */
  const live = {}, pictures = room.pictures = [], frames = (map, x, y, z, ry, w, bright) => { const h = w * 1090 / 740, g = new THREE.Group(), q = new Builder(g); q.box(blackSteel, w + .16, h + .16, .1, 0, -h / 2 - .08, .05, { round: .012 }).box(coolLed, w + .05, h + .05, .012, 0, -h / 2 - .025, .096); q.flush(); const pm = new THREE.MeshBasicMaterial({ map }); pm.color.setScalar(bright); const pic = plane(pm, w, h, 0, 0, .1035); g.add(pic); pictures.push(pic); g.position.set(x, y, z); g.rotation.y = ry; group.add(g); };
  for (const [id, v] of Object.entries(VENUES)) { live[id] = [livePoster(v, false), livePoster(v, true)]; live[id].forEach((p, i) => { const s = { palace: [-4.62, -2.95], starship: [2.95, 4.62] }[id]?.[i] ?? (i ? 2.95 : -2.95), c = Math.cos(v.rot), n = Math.sin(v.rot); const x = v.at[0] + s * c + n * .29, z = v.at[1] - s * n + c * .29; piece(`poster-${id}-${i ? 'next' : 'now'}`, `${v.title}: ${i ? 'up next' : 'now showing'}`, x, z, v.rot, () => frames(p.map, x, 2.0, z, v.rot, 1.42, 1.25)); }); }
  // The other posters, the neon and more are in public/library/level.json.
  /* The red carpet runs from the entrance to the bucket everybody came for. */
  piece('carpet', 'Red carpet', 0, 2.1, 0, () => { b.box(mats.carpet(0x8c0f1c, 0xb8323a, .14), 2.6, .014, 13.3, 0, 0, 2.1); for (const s of [-1, 1]) b.box(gilt, .05, .02, 13.3, s * 1.32, 0, 2.1); }, { on: 'air', shy: true });
  const bx = 0, bz = -6.7, stand = piece.open('bucket', 'Sandworm bucket stand', bx, bz, 0, { on: 'floor' }); b.geo(dark, new THREE.LatheGeometry([[0, 0], [.52, 0], [.52, .05], [.42, .09], [.38, .86], [.5, .93], [.5, .97], [0, .97]].map(p => new THREE.Vector2(...p)), 56), bx, 0, bz).geo(blueLed, new THREE.TorusGeometry(.521, .008, 6, 64), bx, .03, bz, Math.PI / 2).geo(neon(0xffa53c, 5), new THREE.TorusGeometry(.5, .007, 6, 64), bx, .95, bz, Math.PI / 2); b.solid(bx - .46, bx + .46, bz - .46, bz + .46, 0, 1);
  station(room, group, 'worm', bx, .975, bz, { row: 3, gap: .27, box: [1.1, 1.3, 1.1], sign: .5 }); room.lamps.push(lamp(bx, SOFFIT - .05, bz + .7, 0xffc27a, 34, { to: [bx, 1, bz], cone: [9, 20], reach: 6 })); stand();
  // Museum pieces on both sides of the carpet.
  const caseLens = neon(0xfff0d6, 3.2), moving = [], exhibits = t => { for (const m of moving) m(t); }; for (const [kind, name, x, z, r] of [['top', 'Museum: spinning top', -3.3, 3.3, .5], ['door', 'Museum: the door', -3.3, .7, .5], ['case', 'Museum: briefcase', -3.3, -1.9, .5], ['ring', 'Museum: one ring', 3.3, 3.3, -.5], ['ball', 'Museum: volleyball', 3.3, .7, -.5], ['pills', 'Museum: two pills', 3.3, -1.9, -.5]]) piece('museum-' + kind, name, x, z, r, () => moving.push(museum(room, group, b, [[kind, x, z, r]], caseLens)));
  // The ice cream machine. It is broken. It has always been broken.
  piece('ice-cream', 'Ice cream machine', -7.25, -8.62, 0, () => { const x = -7.25, z = -8.62; room.lamps.push(lamp(x, SOFFIT - .05, -7.5, 0xffe2bd, 12, { to: [x, 1.3, -8.6], cone: [14, 30], reach: 6 })); b.box(gloss, .74, 1.0, .62, x, 0, z, { round: .03 }).box(steel, .7, .86, .5, x, 1.0, z - .04, { round: .03 }).box(blackSteel, .7, .05, .34, x, 1.0, z + .2).box(red, .74, .2, .54, x, 1.84, z - .04, { round: .04 }); for (const k of [-.2, 0, .2]) b.cyl(steel, .035, .02, .12, x + k, 1.42, z + .25, { seg: 18 }).cyl(dark, .012, .012, .14, x + k, 1.48, z + .28, { seg: 10, rx: .6 }); b.solid(x - .4, x + .4, z - .35, z + .35);
    notice(group, steel, x, 1.735, z + .212, 0, .46, .19, [['OUT OF ORDER', 58, '#c4202f'], ['since 1993', 44]]); room.interact.push({ x, y: 1.4, z: z + .2, reach: 2.4, label: () => 'Get ice cream', act: c => { c.sound('hal'); c.say(ICE[ice++ % ICE.length]); } }); });
  room.sign = notice(group, steel, -2.27, 1.95, S.z1 + .012, 0, .62, .8, [['NO THROWING', 62, '#c4202f'], ['POPCORN', 80, '#c4202f'], ['unless somebody', 48], ['types', 48], ['chicken jockey', 62, '#c4202f'], ['in the chat', 48]]);
  piece('notice-groups', 'Notice about groups', 5.86, -8.89, 0, () => notice(group, steel, 5.86, 1.95, -8.89, 0, .3, .42, [['GROUPS', 44], ['IN SUITS', 44], ['please leave', 30], ['the bananas', 30], ['outside', 30]]));
  let monster; piece('closet', "Gus's closet", -11.4, 5.3, 2.15, () => { monster = closet(room, group, b, -11.4, 5.3, 2.15); }, { on: 'floor' });
  Object.assign(room.pieces.at(-1), { egg: true, about: 'Gus from the night shift. Knock on the door, or make him laugh often enough. While he is hidden nobody can find his achievement, and without that one the room behind the candy shop stays closed.' });
  // Lounge.
  const sofa = mats.upholstery(0x27398c), sofa2 = mats.upholstery(0x6d6f78), seat = cushion(1, .3, .95, .08, .025), back = cushion(1, .5, .24, .08, .03);
  // Every cushion is a seat. The figures face the other way than the sofas are built, hence the half turn; the cushions are a little lower than a cinema seat.
  let sat = 0;
  for (const [x, z, r, n, m] of [[8.2, 5.9, Math.PI, 3, sofa], [5.6, 4.0, Math.PI / 2, 2, sofa2]]) piece(`sofa-${n}`, n === 3 ? 'Blue sofa' : 'Grey sofa', x, z, r, () => { for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.02, ox = x + Math.cos(r) * o, oz = z - Math.sin(r) * o, to = k => ({ x: ox + Math.sin(r) * k, z: oz + Math.cos(r) * k }), at = to(.03);
    room.seats.push({ ...at, y: -.06, id: `lobby:${sat++}`, label: 'the sofa', eye: 1.18, exit: to(.78), yaw: r + Math.PI, world: new THREE.Vector3(at.x, -.06, at.z) }); b.geo(m, seat, ox, .3, oz, 0, r).geo(m, back, ox + Math.sin(r) * -.36, .62, oz + Math.cos(r) * -.36, -.12, r).box(dark, .7, .13, .7, ox, 0, oz); } const w = n * .51; b.solid(x - (Math.abs(Math.cos(r)) > .5 ? w : .48), x + (Math.abs(Math.cos(r)) > .5 ? w : .48), z - (Math.abs(Math.cos(r)) > .5 ? .48 : w), z + (Math.abs(Math.cos(r)) > .5 ? .48 : w), 0, .5); });
  piece('table', 'Coffee table', 7.6, 4.3, 0, () => { b.cyl(oak, .42, .42, .035, 7.6, .43, 4.3, { seg: 48 }).cyl(blackSteel, .025, .025, .42, 7.6, .01, 4.3).cyl(blackSteel, .24, .24, .012, 7.6, 0, 4.3, { seg: 40 }); b.solid(7.25, 7.95, 3.95, 4.65, 0, .45); });
  // Plants.
  room.plants = []; const leaf = mat(0x2c5a34, .6, 0, { side: THREE.DoubleSide }); for (const [n, [x, z]] of [[-16.8, 7.6], [10.6, 6.2], [3.6, 7.9], [-3.6, 7.9]].entries()) piece('plant-' + n, 'Plant', x, z, 0, () => { b.cyl(concrete, .3, .24, .55, x, 0, z, { solid: true, seg: 36 }).cyl(mat(0x1b120c, 1), .28, .28, .02, x, .52, z, { seg: 30 }); const green = new Builder(group); for (let i = 0; i < 26; i++) { const a = i * 2.4, tall = 1.15 + rand() * .75, lean = .15 + (i / 26) * .55, g = new THREE.PlaneGeometry(.13, 1, 2, 9), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const t = p.getY(j) + .5, w = Math.sin(Math.min(1, t * 1.05) * 2.9 + .16); p.setXYZ(j, p.getX(j) * w, t * tall - t * t * lean * .55, t * t * lean - Math.abs(p.getX(j)) * .35); } g.computeVertexNormals(); green.geo(leaf, g, x, .5, z, 0, a); } green.flush(); room.plants.push(group.children.at(-1)); });

  /* Arcade cabinet. */
  const ax = 15.8, az = 7.5, cab = mat(0x0f1016, .35), arcade = piece.open('arcade', 'Popcorn Panic', ax, az, Math.PI, { on: 'floor' }); b.box(cab, .82, 1.02, .78, ax, 0, az, { solid: true, round: .02 }).box(cab, .82, .95, .5, ax, 1.02, az + .13, { round: .02 }).box(cab, .84, .3, .62, ax, 1.95, az + .07, { round: .02 }).box(blackSteel, .8, .05, .4, ax, 1.0, az - .33, { rx: -.2 }); for (const s of [-1, 1]) b.box(neon(0xff2f8e, 4), .012, 2.1, .02, ax + s * .42, .06, az - .1);
  b.cyl(steel, .008, .008, .09, ax - .18, 1.06, az - .35).geo(mat(0xc81e2c, .2), new THREE.SphereGeometry(.026, 18, 12), ax - .18, 1.16, az - .35); for (let i = 0; i < 4; i++) b.cyl(mat(colors[i], .2), .02, .02, .02, ax + .06 + (i % 2) * .08, 1.06, az - .38 + Math.floor(i / 2) * .07, { seg: 18 });
  const ac = document.createElement('canvas'); ac.width = 160; ac.height = 128; const ag = ac.getContext('2d'), at = new THREE.CanvasTexture(ac); at.magFilter = THREE.NearestFilter; at.colorSpace = THREE.SRGBColorSpace; const am = new THREE.MeshBasicMaterial({ map: at }); am.color.setScalar(1.7); group.add(plane(am, .7, .56, ax, 1.52, az - .124, Math.PI)); const mq = new THREE.MeshBasicMaterial({ map: textTex('POPCORN PANIC', '400 100px Michroma', '#ffd94a', { w: 1024, h: 300, bg: '#7a1030' }) }); mq.color.setScalar(1.6); group.add(plane(mq, .78, .22, ax, 2.1, az - .245, Math.PI)); room.lamps.push(lamp(ax, 1.7, az - .8, 0xff5aa0, 1.4, { reach: 3 }));
  const game = room.game = { on: 0, x: 80, score: 0, best: 0, drops: [], left: 0, gold: 0, record: null };
  room.interact.push({ x: ax, y: 1.4, z: az - .2, label: () => game.on ? 'Leave the game' : 'Play Popcorn Panic', act: c => { game.on = game.on ? 0 : 1; game.left = 45; game.score = 0; game.drops = []; c.sound('coin'); game.gold = 0; c.lock(game.on); } }); arcade();

  /* Outside: terrace, lit trees, street lamps, cars waiting under the sky. */
  b.flush(); const outside = room.outside = new THREE.Group(); group.add(outside); b.group = outside;
  b.box(mats.tile(0x5c5d60, 3, 1.8), 60, .1, 13, 0, -.13, Z + 6.6).box(mats.asphalt(), 90, .1, 40, 0, -.3, Z + 33); b.box(mats.concrete(0x6f7074), 60, .3, .4, 0, -.3, Z + 13.2);
  // Everything that stands there is a piece of its own, so it can be moved, hidden, copied and painted.
  const yard = pieces(room, b, outside, 'outside-'), AIR = { on: 'floor' };
  const barkW = mat(0xe8e4ee, .7), fairy = neon(0xd9b3ff, 5); for (let i = 0; i < 5; i++) { const tw = [], tree = yard.open('tree-' + (i + 1), 'Tree with lights', -15 + i * 7.5, Z + 6.5 + (i % 2) * 1.5, 0, AIR), x = -15 + i * 7.5, z = Z + 6.5 + (i % 2) * 1.5; b.cyl(barkW, .12, .2, 1.9, x, 0, z, { seg: 14 }); const grow = (x, y, z, l, r, a, e, d) => { const dx = Math.cos(a) * Math.cos(e) * l, dy = Math.sin(e) * l, dz = Math.sin(a) * Math.cos(e) * l, g = new THREE.CylinderGeometry(r * .6, r, l, 7).translate(0, l / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx, dy, dz).divideScalar(l))); b.geo(barkW, g, x, y, z); if (d) for (let k = 0; k < 3; k++) grow(x + dx, y + dy, z + dz, l * (.62 + rand() * .2), r * .6, a + (k - 1) * .95 + rand() * .5, Math.max(.35, e - .1 + rand() * .3), d - 1); else tw.push({ x: x + dx, y: y + dy, z: z + dz }); }; for (let k = 0; k < 5; k++) grow(x, 1.75, z, 1.05, .1, k * 1.257 + i, .85, 2); if (i % 2 === 0) room.lamps.push(lamp(x, .3, z - .9, 0x9a4bff, 14, { reach: 7 }));
    outside.add(instanced(new THREE.SphereGeometry(.022, 6, 5), fairy, tw, false)); tree(); }
  for (const [i, x] of [-20, -7, 7, 20].entries()) { const post = yard.open('lamp-' + (i + 1), 'Street lamp', x, Z + 17, 0, AIR); b.cyl(blackSteel, .06, .09, 7, x, 0, Z + 17, { seg: 14 }).box(blackSteel, 1.4, .07, .25, x + .6, 6.95, Z + 17).box(neon(0xffd7a0, 12), 1, .015, .2, x + .7, 6.93, Z + 17); const h = halo(0xffc98a, 3, .35); h.position.set(x + .7, 6.8, Z + 17); outside.add(h); if (i % 3) room.lamps.push(lamp(x + .7, 6.8, Z + 17, 0xffcf94, 95, { cone: [40, 74], reach: 22 })); post(); }
  /** One parked car: the simple one, or a model of Starlite. Every morning it draws one from its list, the same for everybody. */
  const bays = new Set(), MAY = { plain: 'Simple car', ...CARS }; let today = 0;
  const bay = (own, plain, paint, luckOf, color) => {
    const s = { own, list: ['plain'], now: 'plain', color: null, cars: {}, key: 'plainnull', show() {
      const l = Object.keys(MAY).filter(k => s.list.includes(k)), want = l[Math.floor(luck(today, luckOf) * l.length)], key = want + s.color; if (s.key === key) return false; s.key = key; s.now = want; for (const o of plain) o.visible = want === 'plain'; for (const k in s.cars) s.cars[k].visible = k === want;
      if (s.color !== null) { s.mine ??= paint.clone(); s.mine.color.setHex(s.color); s.mine.envMap = paint.envMap; if (room.mats && !room.mats.includes(s.mine)) room.mats.push(s.mine); } for (const o of plain) o.traverse(m => { if (m.material === paint || s.mine && m.material === s.mine) m.material = s.color === null ? paint : s.mine; });
      if (want !== 'plain' && want !== NO_CAR) { const g = s.cars[want] ??= room.body(want, color), im = g.children[0]; if (!g.parent) { g.position.y = -.2; g.rotation.y = Math.PI; own.group.add(g); } im.setColorAt(0, new THREE.Color(s.color ?? color)); im.instanceColor.needsUpdate = true; } return true;
    } };
    own.tune = set => { const l = String(set?.models ?? '').split(',').filter(k => MAY[k]); s.list = l.length ? l : ['plain']; s.color = /^[0-9a-f]{6}$/i.test(set?.color) ? parseInt(set.color, 16) : null; if (room.body) s.show(); };
    own.pick = { key: 'models', names: MAY, first: 'plain', now: () => s.now, tint: color, title: 'May park here', draw: k => { if (k === NO_CAR) return null; if (k !== 'plain') return room.body(k, color); const g = new THREE.Group(); g.add(...plain.map(o => { const c = o.clone(true); c.visible = true; return c; })); return g; } }; bays.add(s);
  };
  room.park = day => { today = day; let other = false; for (const s of bays) if (s.show()) other = true; return other; };
  const paints = [0x20242b, 0x9aa0a6, 0x5a1016, 0x122a52, 0xd4d6d8]; for (let i = 0; i < 11; i++) {
    const x = -27 + i * 5.2 + rand(), z = Z + 21, close = yard.open('car-' + (i + 1), `Parked car ${i + 1}`, x, z, 0, AIR), p = mat(paints[i % 5], .25, .5); b.geo(p, cushion(1.8, .62, 4.3, .22, .02), x, .55, z).geo(mat(0x07090c, .06, .3), cushion(1.55, .56, 2.2, .22, .02), x, 1.08, z + .15); for (const s of [-1, 1]) for (const w of [-1.35, 1.35]) b.geo(dark, new THREE.CylinderGeometry(.32, .32, .2, 24), x + s * .82, .05, z + w, 0, 0, Math.PI / 2); for (const s of [-1, 1]) b.box(neon(0xff1a0a, i % 4 ? .5 : 4), .3, .08, .02, x + s * .6, .55, z - 2.16); close();
    const own = room.pieces.at(-1), plain = [...own.group.children]; bay(own, plain, p, 100 + i, paints[i % 5]);
    own.fresh = (id, zone, set) => { let h = 7; for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 899999; const twin = { group: new THREE.Group(), lamps: [], seats: [], solids: [], interact: [], end: () => { for (const s of bays) if (s.own === twin) bays.delete(s); } }, look = plain.map(o => { const c = o.clone(true); c.visible = true; return c; }); twin.group.add(...look); bay(twin, look, p, h, paints[i % 5]); twin.tune(set); return twin; };
  }
  trees(outside, 46, i => ({ x: -50 + i * 2.2 + rand(), y: -.4, z: Z + 34 + rand() * 9, s: .8 + rand() * .6, ry: rand() * 6 })); b.flush();
  // Only burns when somebody makes the sky outside brighter than it is at first. Its cone stays in front of the doors.
  room.moonlight = [-16, 16].map(x => lamp(x, 30, Z + 45, 0x9db8ff, 0, { to: [x, 0, Z + 28], cone: [18, 25], reach: 70, kind: 'moon' }));
  room.piles = [pile, hop]; const sky = room.sky = nightSky([.07, .045, .055], MOON); sky.scale.setScalar(.8); outside.add(sky);

  /* Keep the banner and door screens up to date with what is really playing. */
  const thumbs = new Map(); let boardKey = '';
  room.board = info => {
    const key = JSON.stringify(info); if (key === boardKey && !room.stale) return; boardKey = key; room.stale = false; const n = 4, w = bc.width / n; bg.fillStyle = '#05070f'; bg.fillRect(0, 0, bc.width, bc.height);
    Object.entries(VENUES).sort((a, c) => a[1].no - c[1].no).forEach(([id, v], i) => {
      const s = info[id]; if (!s) return; let im = thumbs.get(s.id); if (!im) { im = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { room.stale = true; }; im.src = still(s.id); thumbs.set(s.id, im); }
      const x = i * w; bg.save(); bg.beginPath(); bg.rect(x + 6, 6, w - 12, 158); bg.clip(); bg.fillStyle = '#0e1c5a'; bg.fillRect(x, 0, w, 170); if (im.complete && im.naturalWidth) { bg.drawImage(im, x + w - 300, 0, 302, 170); const f = bg.createLinearGradient(x + w - 310, 0, x + w - 150, 0); f.addColorStop(0, '#0e1c5a'); f.addColorStop(1, '#0e1c5a00'); bg.fillStyle = f; bg.fillRect(x + w - 312, 0, 170, 170); }
      bg.fillStyle = '#f6a800'; bg.font = '900 118px Urbanist'; bg.fillText(v.no, x + 34, 126); bg.fillStyle = '#fff'; bg.font = '800 54px Urbanist'; bg.fillText(v.title, x + 126, 76); bg.fillStyle = '#b9c6ff'; bg.font = '600 34px Urbanist'; bg.fillText(clip(bg, s.title, 560), x + 126, 126); bg.restore();
      live[id][0].draw(s); live[id][1].draw({ id: s.nextId, title: s.nextTitle });
      const c = screens[id], g = c.g; g.fillStyle = '#04060d'; g.fillRect(0, 0, 1024, 300); g.fillStyle = v.color; g.textBaseline = 'middle'; g.font = '900 210px Urbanist'; g.fillText(v.no, 34, 160); g.font = v.font; g.fillText(v.title, 210, 104, 780); g.fillStyle = '#fff'; g.font = '600 46px Urbanist'; g.fillText(clip(g, s.title, 780), 212, 208); g.fillStyle = s.playing ? '#ffb52a' : '#8f9ac0'; g.font = '700 36px Urbanist'; g.fillText(s.playing ? 'now playing' : 'seats free', 212, 262); g.textBaseline = 'alphabetic'; c.t.needsUpdate = true;
    }); bt.needsUpdate = true;
  };
  const o = new THREE.Object3D();
  room.update = (dt, t, c) => {
    for (let i = 0; i < 40; i++) { const k = (t * 1.2 + i * .379) % 1, a = i * 2.4 + Math.floor(t * 1.2 + i * .379) * 1.7, x = i % 2 ? .85 : -.85; o.position.set(px + x + Math.cos(a) * k * .5, 1.86 + k * .5 - k * k * 1.05, pz + Math.sin(a) * k * .3); o.rotation.set(k * 9, a, 0); o.scale.setScalar(1.3); o.updateMatrix(); hop.setMatrixAt(i, o.matrix); } hop.instanceMatrix.needsUpdate = true;
    for (const d of Object.values(room.doors)) { const want = d.until > performance.now() ? 1 : 0; d.open += (want - d.open) * Math.min(1, dt * 3.4); if (Math.abs(want - d.open) < .002) d.open = want; d.leaves.forEach(l => { l.pivot.rotation.y = l.s * d.open * 1.42; }); }
    exhibits(t); monster(dt, t); sky.material.uniforms.uT.value = t; drawGame(ag, game, dt, t, c); at.needsUpdate = true;
  };
  room.level = () => 1; room.envAt = [0, 2.4, .5];
  return room;
}
const clip = (g, t, w) => { if (g.measureText(t).width <= w) return t; while (t.length > 4 && g.measureText(t + '…').width > w) t = t.slice(0, -1); return t.trimEnd() + '…'; };

// Popcorn Panic: catch the good kernels, dodge the burnt ones.
function drawGame(g, s, dt, t, c) {
  g.fillStyle = '#12082a'; g.fillRect(0, 0, 160, 128); g.textAlign = 'center'; g.fillStyle = '#ffd94a';
  if (!s.on) {
    g.font = 'bold 16px monospace'; g.fillText('POPCORN', 80, 40); g.fillText('PANIC', 80, 58); g.font = '9px monospace'; g.fillStyle = '#fff';
    if (t % 1 > .4) g.fillText('INSERT COIN', 80, 78); g.fillText('BEST ' + s.best, 80, 94);
    if (s.record) { g.fillStyle = '#ffb52a'; g.fillText('GOLDEN ' + s.record[0], 80, 108); g.fillText(s.record[1].slice(0, 18), 80, 119); } return;
  }
  s.x = clamp(s.x + c.steer * dt * 130, 12, 148); s.left -= dt;
  // The golden level: more of everything, and the bucket is a worm.
  const wide = s.gold ? 21 : 13;
  if (s.drops.length < (s.gold ? 16 : 7) && Math.random() < dt * (s.gold ? 11 : 4)) s.drops.push({ x: 10 + Math.random() * 140, y: -5, v: 45 + Math.random() * (s.gold ? 70 : 45), bad: Math.random() < (s.gold ? .2 : .28), rich: s.gold && Math.random() < .3 });
  for (const d of s.drops) {
    d.y += d.v * dt;
    if (d.y > 108 && d.y < 119 && Math.abs(d.x - s.x) < wide) { s.score = Math.max(0, s.score + (d.bad ? -5 : d.rich ? 5 : 1)); c.sound(d.bad ? 'step' : 'pop', 1); d.y = 999; }
    g.fillStyle = d.bad ? '#8a4a2a' : d.rich ? '#ffb52a' : '#fff2c4'; g.fillRect(d.x - 3, d.y - 3, 6, 5); g.fillRect(d.x - 1, d.y - 5, 4, 8);
  }
  s.drops = s.drops.filter(d => d.y < 135);
  if (s.gold) { for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#a5714a' : '#7d4c31'; g.fillRect(s.x - 21 + i * 6, 112, 6, 14); } g.fillStyle = '#fbe9c9'; for (let i = 0; i < 11; i++) g.fillRect(s.x - 20 + i * 4, 109 + i % 2 * 2, 2, 4); }
  else for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#fff' : '#e0263a'; g.fillRect(s.x - 12 + i * 4, 110, 4, 16); }
  g.font = '10px monospace'; g.fillStyle = '#fff'; g.textAlign = 'left'; g.fillText(s.score, 5, 12); g.textAlign = 'right'; g.fillText(Math.ceil(s.left), 155, 12);
  if (s.left <= 0) { s.on = 0; c.lock(0); c.say(`Popcorn Panic: ${s.score} caught`); if (s.gold) c.score(s.score); else s.best = Math.max(s.best, s.score); s.gold = 0; }
}
