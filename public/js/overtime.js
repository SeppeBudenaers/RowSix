// The Overtime: a time machine somebody built in a shed. Some evenings it stands at the drive-in, between the ordinary cars.
import * as THREE from 'three';
import { glowMat, canvasTex, textTex, plane, clamp } from './kit.js';
import { MODELS } from './garage.js';
import { Kit, carMaterial, net, bolt, block } from './cars.js';
import { voiceOf } from './audio.js';
import { lamp } from './lamps.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** Free places on the lot: in the middle aisle and along the fences. */
const SPOTS = [[0, -21], [0, -29], [13.75, -17], [-13.75, -25]], FIRST = 48;
/** Every slot it comes half of the time, and then it stays five minutes. The same for everybody. */
const SLOT = 420, STAY = 300;

export function overtime(D, { now, luck, seated, eye }) {
  const g = new THREE.Group(), M = MODELS.overtime(), S = M.S; g.visible = false; D.group.add(g); const solid = carMaterial(), hull = new THREE.Mesh(M.kit.bake(), solid); g.add(hull);
  // The clock in the nose, flush with the steel, with hands that never agree with yours.
  const dial = canvasTex(512, 512, c => { c.scale(2, 2); c.fillStyle = '#f6ecd2'; c.fillRect(0, 0, 256, 256); c.strokeStyle = c.fillStyle = '#2b1a3a'; for (let i = 0; i < 60; i++) { const a = i * Math.PI / 30, r = i % 5 ? 106 : 94; c.lineWidth = i % 5 ? 2.5 : 8; c.beginPath(); c.moveTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r); c.lineTo(128 + Math.cos(a) * 114, 128 + Math.sin(a) * 114); c.stroke(); } c.font = '900 30px Urbanist'; c.textAlign = 'center'; c.fillText('OVERTIME', 128, 186, 140); });
  const R = .245, Z = -1.22, rings = [0, .5, 1].map(q => Array.from({ length: 41 }, (_, i) => { const a = i / 40 * Math.PI * 2; return S.on(Z + Math.sin(a) * R * q, Math.cos(a) * R * q, .005).p; })), disc = net(rings, { flip: true }), P = disc.attributes.position, uv = new Float32Array(P.count * 2); for (let i = 0; i < P.count; i++) { uv[i * 2] = .5 - P.getX(i) / R / 2; uv[i * 2 + 1] = .5 + (P.getZ(i) - Z) / R / 2; } disc.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.add(new THREE.Mesh(disc, new THREE.MeshStandardMaterial({ map: dial, roughness: .4, side: THREE.DoubleSide })));
  const { p: mid, n: up } = S.on(Z, 0, .009), pivot = new THREE.Group(), ink = new THREE.MeshStandardMaterial({ color: 0x160d1e, roughness: .5 }); pivot.position.copy(mid); pivot.quaternion.setFromUnitVectors(V(0, 1, 0), up); g.add(pivot); const hands = [.2, .13].map((l, i) => { const h = new THREE.Mesh(new THREE.BoxGeometry(.012 + i * .008, .003, l).translate(0, i * .004, l / 2 - .02), ink); pivot.add(h); return h; });
  // The lid, the bulbs and the weathercock.
  const lid = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0x8f7fa8, transparent: true, opacity: .24, roughness: .03, metalness: .2, depthWrite: false, side: THREE.DoubleSide }), pane = new THREE.Mesh(M.pane, glass); pane.renderOrder = 3; lid.add(pane, new THREE.Mesh(M.lid.bake(), solid)); g.add(lid);
  const bulbs = M.bulbs.map(p => { const m = new THREE.Mesh(new THREE.SphereGeometry(.045, 18, 12), glowMat(0x7dffcf, 1)); m.position.copy(p); g.add(m); return m; }), DIM = new THREE.Color(.1, .3, .24), LIT = new THREE.Color(1.4, 4.4, 3.2);
  const cock = new THREE.Group(); cock.position.set(0, 1.68, 1.43); { const k = new Kit(); k.add('brass', bolt(V(0, 0, 0), V(0, .2, 0), .006)).add('brass', bolt(V(-.2, .13, 0), V(.2, .13, 0), .005)).add('brass', new THREE.ConeGeometry(.03, .08, 12).rotateZ(-Math.PI / 2), .23, .13, 0).add('brass', block(.09, .08, .006, .002, 1), -.2, .13, 0).add('brass', new THREE.SphereGeometry(.014, 10, 8), 0, .2, 0); cock.add(new THREE.Mesh(k.bake(), solid)); } g.add(cock);
  { const [py, pz] = M.plate, plate = textTex('B4 NOW', '900 84px Urbanist', '#2b1a3a', { w: 512, h: 134, bg: '#f6ecd2' }); g.add(plane(new THREE.MeshStandardMaterial({ map: plate, roughness: .4 }), .42, .11, 0, py, pz + .004)); }
  g.traverse(o => { if (o.isMesh && o.material !== glass) o.castShadow = o.receiveShadow = true; });
  const light = lamp(0, -5, 0, 0x7dffcf, 0, { reach: 6, kind: 'accent', roams: true }); D.lamps.push(light);

  const O = { group: g, spot: -1, force: null, doors: SPOTS.map(() => ({ open: 1 })) }, on = k => O.spot === k;
  SPOTS.forEach(([x, z], s) => M.seats.forEach((q, k) => D.seats.push({ id: `drivein:${FIRST + s * 2 + k}`, x: x + q.x, y: q.y, z: z + q.z, label: k ? 'the Overtime, passenger' : 'the Overtime, driver', eye: q.eye, horn: k ? null : 'horn' + (12 + s), flux: !k, get taken() { return !on(s); }, exit: { x: x + (q.x < 0 ? -1.5 : 1.5), z: z + q.z } })));
  SPOTS.forEach((_, s) => { voiceOf['horn' + (12 + s)] = 'overtime'; D.props['horn' + (12 + s)] = play => play('honk:overtime'); });
  O.at = s => SPOTS[clamp(Math.floor(s) || 0, 0, SPOTS.length - 1)];
  /** Boxes to walk against, in the world. They count only where the car stands. */
  O.walls = () => { D.group.updateMatrixWorld(true); return SPOTS.map(([x, z], s) => { const a = D.group.localToWorld(V(x - 1, 0, z - 2.2)), c = D.group.localToWorld(V(x + 1, 0, z + 2.15)); return { x0: Math.min(a.x, c.x), x1: Math.max(a.x, c.x), z0: Math.min(a.z, c.z), z1: Math.max(a.z, c.z), y0: 0, y1: 1.4, door: O.doors[s] }; }); };
  const due = () => { if (O.force !== null) return O.force; const T = now(), n = Math.floor(T / SLOT), t = T - n * SLOT - luck(n, 21) * (SLOT - STAY); return luck(n, 22) < .5 && t >= 0 && t < STAY ? Math.floor(luck(n, 23) * SPOTS.length) : -1; };
  const at = V(0, 0, 0), taken = () => O.spot >= 0 && seated(id => { const k = +id.split(':')[1] - FIRST; return id.startsWith('drivein:') && k >= 0 && k >> 1 === O.spot; }); let slide = 0;
  /** `mph` is how fast it goes, for whoever drives. Tells when it comes and goes. */
  O.update = (dt, t, mph, change) => {
    const want = due(); if (want !== O.spot && !taken()) { O.spot = want; O.doors.forEach((d, i) => { d.open = i === want ? 0 : 1; }); if (want >= 0) g.position.set(SPOTS[want][0], 0, SPOTS[want][1]); change(want >= 0); }
    g.visible = O.spot >= 0; light.power = 0; if (!g.visible) return; const k = clamp(mph / 88), n = k ? k * 12 : (t * 1.5) % 14; bulbs.forEach((m, i) => { m.material.color.copy(k ? (i < n ? LIT : DIM) : Math.abs(i - n) < .7 ? LIT : DIM); });
    light.p = [g.position.x, 1.9, g.position.z + 1.2]; light.power = 3 + k * 14 + Math.sin(t * 9) * .4; const [sx, sz] = SPOTS[O.spot], near = eye && D.group.worldToLocal(at.copy(eye)), wide = near && Math.hypot(near.x - sx, near.z - sz) < 3.6 || taken() ? 1 : 0; slide += (wide - slide) * Math.min(1, dt * 2.6); lid.position.set(0, slide > .004 ? M.drop(slide * 1.1) * Math.min(1, slide * 40) : 0, -slide * 1.1); hands[0].rotation.y = -t * (.6 + k * 30); hands[1].rotation.y = -t * (.05 + k * 3); cock.rotation.y = Math.sin(t * .7) * .8 + k * t * 14; g.position.y = k > .3 ? Math.random() * .012 * k : 0;
  };
  return O;
}
