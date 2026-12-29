// A closet door that stands in the foyer without a closet, and whoever lives behind it. It runs on laughter.
import * as THREE from 'three';
import { Builder, mat, mats, canvasTex, plane, cushion } from './kit.js';
import { lamp } from './lamps.js';

const FULL = 8, OPEN = 6500, LINES = ['Gus from the night shift says boo.', 'Boo, he says. It is his first week.', 'You are not scared. Gus is a little disappointed.', 'Gus asks if you know any jokes. The lights depend on it.', 'Gus would like you to file the paperwork this time.', 'You have a sock on your shoulder. Gus has gone very quiet.'];

/** Stands at x, z and looks along `face`. Adds the props `closet` and `laugh` to the room; returns its movement. */
export function closet(room, group, b, x, z, face) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = face; group.add(g);
  const k = new Builder(g), steel = mat(0x7d8490, .35, .8), frame = mat(0x23407a, .35, .4), dark = mat(0x15171c, .6), rubber = mat(0x101114, .8), brass = mat(0xd09a45, .24, 1);
  // The station: a floor plate, two uprights and a beam with a warning light.
  k.box(steel, 2.1, .05, 1.35, 0, 0, -.12, { round: .02 }).box(frame, 2.1, .012, .1, 0, .05, .49);
  for (const s of [-1, 1]) { k.box(frame, .13, 2.42, .2, s * .6, .05, 0, { round: .025 }).box(steel, .2, .12, .3, s * .6, .05, 0, { round: .02 }); for (const y of [.6, 1.3, 2]) k.box(dark, .134, .07, .204, s * .6, y, 0); }
  k.box(frame, 1.5, .2, .24, 0, 2.38, 0, { round: .03 }).cyl(dark, .1, .12, .05, 0, 2.58, 0, { seg: 30 });
  // The frame, and a dark closet behind the door.
  const white = mat(0xf0ece4, .5); for (const s of [-1, 1]) k.box(white, .06, 2.1, .14, s * .475, .05, 0, { round: .01 }); k.box(white, 1.01, .07, .14, 0, 2.15, 0, { round: .01 });
  k.box(dark, 1.0, 2.12, .03, 0, .05, -.72).box(dark, 1.0, .03, .66, 0, 2.15, -.4); for (const s of [-1, 1]) k.box(dark, .03, 2.12, .66, s * .49, .05, -.4);
  // A few things on hangers.
  k.geo(steel, new THREE.CylinderGeometry(.012, .012, .94, 10), 0, 1.98, -.5, 0, 0, Math.PI / 2); [[-.34, 0xb8476a], [-.22, 0x4a6fb0], [.26, 0x7aa35a], [.37, 0xc98a3a]].forEach(([hx, c]) => k.geo(mats.upholstery(c), cushion(.07, .8, .34, .03, .02), hx, 1.5, -.5));
  // The canister for the laughs, with a gauge.
  const cx = 1.0, cz = .08; k.cyl(frame, .15, .15, .78, cx, .12, cz, { seg: 40 }).cyl(steel, .165, .165, .07, cx, .05, cz, { seg: 40 }).cyl(steel, .165, .165, .06, cx, .9, cz, { seg: 40 }).cyl(steel, .05, .07, .1, cx, .96, cz, { seg: 24 }).box(rubber, .11, .56, .03, cx, .24, cz + .14);
  k.geo(rubber, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[cx, 1.05, cz], [cx, 1.4, cz - .02], [.86, 1.55, cz - .06], [.66, 1.6, 0]].map(p => new THREE.Vector3(...p))), 30, .022, 10), 0, 0, 0);
  k.flush();
  const juice = new THREE.MeshBasicMaterial(); juice.color.setHex(0xffd23a).multiplyScalar(2.2); const level = new THREE.Mesh(new THREE.BoxGeometry(.07, .52, .012), juice); level.position.set(cx, .26, cz + .158); g.add(level);
  const bulb = new THREE.MeshBasicMaterial(), dome = new THREE.Mesh(new THREE.SphereGeometry(.09, 28, 16, 0, 6.3, 0, Math.PI / 2), bulb); dome.position.y = 2.62; g.add(dome);
  const sign = canvasTex(1000, 130, (q, w, h) => { q.fillStyle = '#15171c'; q.fillRect(0, 0, w, h); q.fillStyle = '#ffd23a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '900 74px Urbanist'; q.fillText('NIGHT SHIFT   JOKES WELCOME', w / 2, h / 2 + 4, 940); }), sm = new THREE.MeshBasicMaterial({ map: sign }); sm.color.setScalar(1.2); g.add(plane(sm, 1.2, .156, 0, 2.48, .1215));

  // The door: midnight blue, with a moon and stars. It turns around its left side.
  const pivot = new THREE.Group(); pivot.position.set(-.44, .07, .03); g.add(pivot);
  const art = canvasTex(860, 2040, (q, w, h) => {
    const sky = q.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#1c2a6b'); sky.addColorStop(1, '#5b3f8f'); q.fillStyle = sky; q.fillRect(0, 0, w, h); q.strokeStyle = '#ffffff30'; q.lineWidth = 10; q.strokeRect(70, 70, w - 140, h - 140);
    q.fillStyle = '#ffe9a8'; q.beginPath(); q.arc(430, 470, 170, 0, 7); q.fill(); q.fillStyle = '#24307a'; q.beginPath(); q.arc(505, 425, 150, 0, 7); q.fill();
    for (let i = 0; i < 38; i++) { const x = 120 + (i * 397) % 620, y = 130 + (i * 613) % 1300, n = 8 + (i * 7) % 20; if (Math.hypot(x - 430, y - 470) < 220) continue; q.fillStyle = '#fff3c9'; q.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, l = k % 2 ? n * .35 : n; q.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); } q.fill(); }
    q.fillStyle = '#1a1f4a'; q.beginPath(); q.moveTo(76, 1970); for (let x = 76; x <= 784; x += 118) q.quadraticCurveTo(x + 59, 1500 + (x % 5) * 40, x + 118, 1700); q.lineTo(784, 1970); q.fill();
  });
  const blue = mat(0x2b2f6e, .5), leaf = new THREE.Mesh(new THREE.BoxGeometry(.87, 2.07, .045), [blue, blue, blue, blue, new THREE.MeshStandardMaterial({ map: art, roughness: .45 }), blue]); leaf.position.set(.44, 1.04, 0); pivot.add(leaf);
  const knobs = new Builder(pivot); for (const s of [-1, 1]) knobs.geo(brass, new THREE.SphereGeometry(.036, 24, 16), .81, 1.0, s * .065).geo(brass, new THREE.CylinderGeometry(.03, .03, .02, 24), .81, 1.0, s * .032, Math.PI / 2); knobs.flush();

  // Gus: a plum pear on short legs, with three eyes on stalks, two teeth and a nightcap.
  const who = new THREE.Group(), body = new THREE.Group(); who.position.set(0, .05, -.36); g.add(who); who.add(body); const fur = mats.upholstery(0x7a3f8c), tummy = mats.upholstery(0xf0b98a), w = new Builder(body), black = mat(0x07080a, .15), ivory = mat(0xf6ecd2, .3), pt = (...p) => new THREE.Vector3(...p);
  w.geo(fur, new THREE.LatheGeometry([[0, .12], [.2, .13], [.31, .24], [.34, .42], [.29, .66], [.21, .88], [.17, 1.02], [.13, 1.12], [0, 1.16]].map(p => new THREE.Vector2(...p)), 48), 0, 0, 0).geo(tummy, new THREE.SphereGeometry(.25, 36, 24), 0, .44, .135, 0, 0, 0, [.85, 1.05, .9]);
  w.geo(black, new THREE.SphereGeometry(.1, 28, 16), 0, .84, .165, 0, 0, 0, [1.05, .42, .6]); for (const s of [-1, 1]) w.geo(ivory, new THREE.ConeGeometry(.02, .06, 12), s * .05, .835, .225);
  for (const [ex, ey, ez, r] of [[-.17, 1.24, .1, .055], [.02, 1.36, .12, .066], [.19, 1.22, .1, .05]]) { w.geo(fur, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([pt(ex * .4, 1.04, .05), pt(ex * .8, 1.14, .09), pt(ex, ey, ez)]), 14, .02, 10), 0, 0, 0).geo(ivory, new THREE.SphereGeometry(r, 28, 20), ex, ey, ez).geo(black, new THREE.SphereGeometry(r * .5, 20, 14), ex, ey, ez + r * .72, 0, 0, 0, [1, 1, .6]); }
  const cap = mats.upholstery(0xd8443c); w.geo(ivory, new THREE.TorusGeometry(.115, .026, 12, 36), 0, 1.11, -.05, Math.PI / 2 - .25).geo(cap, new THREE.ConeGeometry(.115, .34, 32), 0, 1.27, -.095, -.28).geo(ivory, new THREE.SphereGeometry(.042, 18, 12), 0, 1.44, -.145);
  for (const s of [-1, 1]) w.geo(fur, new THREE.CylinderGeometry(.075, .085, .18, 24), s * .14, .1, 0).geo(tummy, new THREE.SphereGeometry(.1, 24, 14), s * .14, .045, .06, 0, 0, 0, [1, .5, 1.4]); w.geo(fur, new THREE.CapsuleGeometry(.045, .3, 8, 18), -.33, .6, .05, 0, 0, -.35); w.flush();
  const arm = new THREE.Group(); arm.position.set(.25, .74, .06); body.add(arm); const a = new Builder(arm); a.geo(fur, new THREE.CapsuleGeometry(.045, .28, 8, 18), .02, .18, 0).geo(tummy, new THREE.SphereGeometry(.07, 22, 16), .02, .4, 0); a.flush();
  g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });

  // The floor plan is square, so the slanted station gets two blocks, one for each half.
  const c = Math.cos(face), s = Math.sin(face); for (const [lx, lz, r] of [[-.55, -.25, .42], [.1, -.25, .42], [.85, 0, .4]]) b.solid(x + lx * c + lz * s - r, x + lx * c + lz * s + r, z - lx * s + lz * c - r, z - lx * s + lz * c + r, 0, 2.6);
  const glow = lamp(x + s * .75, 2.3, z + c * .75, 0xffe2b0, 2.4, { reach: 4 }); room.lamps.push(glow);

  let until = 0, open = 0, laughs = 0, shown = 0, line = 0, seen = 0;
  const swing = play => { room.met?.(); if (until < performance.now()) { play('creak'); setTimeout(() => play('giggle'), 650); } until = performance.now() + OPEN; };
  room.props.closet = play => swing(play);
  room.interact.push({ x: x + s * .1, y: 1.2, z: z + c * .1, box: [.8, 1.6, .8], reach: 2.6, label: () => 'Knock on the closet door', act: q => { q.prop('closet'); q.say(LINES[line++ % LINES.length]); } });
  /** Somebody laughed. When the canister is full the door opens by itself and the lights go up. */
  const away = () => g.parent?.parent?.visible === false && !room.pieces.find(p => p.id === 'fixed-closet')?.copies; // hidden in the level editor
  room.laugh = play => { if (away() || ++laughs < FULL) return play('pop'); laughs = FULL; seen = performance.now(); play('power'); setTimeout(() => { if (!away()) swing(play); laughs = 0; }, 1300); };
  return (dt, t) => {
    const now = performance.now(), want = now < until ? 1 : 0; open += (want - open) * Math.min(1, dt * 4); if (Math.abs(want - open) < .002) open = want;
    pivot.rotation.y = -open * 1.75; who.visible = open > .01; who.position.z = -.36 + open * .3; body.position.y = Math.abs(Math.sin(t * 5)) * .035 * open; body.rotation.z = Math.sin(t * 2.5) * .05; arm.rotation.z = -.35 + Math.sin(t * 9) * .4;
    shown += (laughs / FULL - shown) * Math.min(1, dt * 5); level.scale.y = Math.max(.03, shown); level.position.y = .26 + .26 * level.scale.y;
    const power = Math.max(0, 1 - (now - seen) / 3000) * (seen ? 1 : 0); glow.power = 2.4 + power * 14; if (want) bulb.color.setRGB(3.6, .22, .12).multiplyScalar(.55 + .45 * Math.sin(t * 9)); else bulb.color.setRGB(.25, .03, .02);
  };
}
