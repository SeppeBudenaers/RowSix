// A bookshelf that drops books when it has something to say. What is left standing spells it: look at the gaps.
import * as THREE from 'three';
import { Builder, mats, neon, clamp, movable } from './kit.js';

const FONT = { S: '01111 10000 10000 01110 00001 00001 11110', N: '10001 11001 10101 10101 10011 10001 10001', A: '01110 10001 10001 11111 10001 10001 10001', P: '11110 10001 10001 11110 10000 10000 10000', M: '10001 11011 10101 10101 10001 10001 10001', O: '01110 10001 10001 10001 10001 10001 01110', B: '11110 10001 10001 11110 10001 10001 11110', H: '10001 10001 10001 11111 10001 10001 10001', K: '10001 10010 10100 11000 10100 10010 10001',
  E: '11111 10000 10000 11110 10000 10000 11111', X: '10001 10001 01010 00100 01010 10001 10001', I: '01110 00100 00100 00100 00100 00100 01110', T: '11111 00100 00100 00100 00100 00100 00100',
  2: '01110 10001 00001 00110 01000 10000 11111', 3: '11110 00001 00001 01110 00001 00001 11110', 5: '11111 10000 11110 00001 00001 10001 01110', 8: '01110 10001 10001 01110 10001 10001 01110', u: '00100 01110 10101 00100 00100 00100 00100', d: '00100 00100 00100 00100 10101 01110 00100', l: '00000 00100 01000 11111 01000 00100 00000', r: '00000 00100 00010 11111 00010 00100 00000' };
const HINTS = ['SNAP', '3825', 'uudd', 'lrlr', 'BA', '88', 'MOON', 'HONK', 'EXIT'], COLS = 24, ROWS = 7, STEP = .078, HIGH = .275, X = -8.75, Z = -8.84, BASE = .12, AWAY = 24;

export function bookshelf(room, { sfx, near, seen, me, prop }) {
  const g = new THREE.Group(), b = new Builder(g), wood = mats.wood(0x5a3a22), glow = neon(0xffc874, 1.5), W = COLS * STEP + .02; g.position.set(X, 0, Z); room.group.add(g);
  b.box(wood, W + .1, ROWS * HIGH + .2, .02, 0, .02, -.13).box(glow, W, ROWS * HIGH, .004, 0, BASE, -.116); for (const s of [-1, 1]) b.box(wood, .05, ROWS * HIGH + .22, .28, s * (W / 2 + .025), 0, 0); for (let i = 0; i <= ROWS; i++) b.box(wood, W, .022, .26, 0, BASE - .022 + i * HIGH, .0); b.box(wood, W + .14, .05, .31, 0, BASE + ROWS * HIGH, .01).box(wood, W + .1, .1, .27, 0, 0, 0); b.flush();
  const block = { x0: X - W / 2 - .06, x1: X + W / 2 + .06, z0: Z - .16, z1: Z + .16, y0: 0, y1: 2.3 }, here = () => g.localToWorld(new THREE.Vector3(0, 1, 0)); room.colliders.push(block);
  movable(room, 'shelf', 'Bookshelf', g, { egg: true, on: 'floor', solids: [block], about: 'Drops books when somebody walks past. The gaps spell a hint.' });
  const rnd = i => { const v = Math.sin(i * 127.1 + 3.7) * 43758.5453; return v - Math.floor(v); }, n = COLS * ROWS, mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshStandardMaterial({ roughness: .7 }), n), o = new THREE.Object3D(), c = new THREE.Color(), tall = i => .19 + rnd(i) * .05, wide = STEP - .006;
  const PAPER = [0x7a2a22, 0x23405c, 0x2f5a41, 0x8a6a2c, 0x4a2f55, 0xb9a98a, 0x1f2430, 0x96502a], home = i => { o.position.set((i % COLS - (COLS - 1) / 2) * STEP, BASE + (ROWS - 1 - Math.floor(i / COLS)) * HIGH, .02 + rnd(i + 900) * .03); o.rotation.set(0, 0, 0); o.scale.set(wide, tall(i), .17); };
  for (let i = 0; i < n; i++) { home(i); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.setHex(PAPER[Math.floor(rnd(i + 50) * 8)]).offsetHSL(0, 0, (rnd(i + 70) - .5) * .06)); } mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh);
  let t0 = -1, hint = Math.floor(Math.random() * HINTS.length), out = [], thuds = 0, told = false;
  /** The books that make room for the letters. */
  const gaps = word => { const l = [...word], width = l.length * 6 - 1, from = Math.floor((COLS - width) / 2), list = []; l.forEach((ch, k) => FONT[ch].split(' ').forEach((row, y) => [...row].forEach((bit, x) => { if (bit === '1') list.push(y * COLS + from + k * 6 + x); }))); return list; };
  room.props.books = (play, k) => { if (t0 >= 0 || !g.visible) return; const word = HINTS[Math.abs(+k || 0) % HINTS.length]; out = gaps(word); t0 = 0; thuds = 0; told = false; sfx.play('creak', near(here())); };
  // Walk past it and you may knock something over. Not every time, and not twice in a row.
  let passing = false, calm = 0;
  const pass = dt => {
    calm -= dt; const p = g.worldToLocal(me.pos.clone()), close = g.visible && me.zone === 'lobby' && !me.seat && Math.abs(p.y) < .3 && Math.abs(p.x) < 1.15 && p.z > 0 && p.z < 1.9;
    if (close && !passing && t0 < 0 && calm <= 0 && (me.moving || 0) > .6 && Math.random() < .45) { calm = 90; hint = (hint + 1 + Math.floor(Math.random() * (HINTS.length - 1))) % HINTS.length; prop('books:' + hint); } passing = close;
  };
  return dt => {
    pass(dt); if (t0 < 0) return; t0 += dt; const back = clamp((t0 - AWAY) / 1.6);
    out.forEach((i, k) => {
      const u = t0 - rnd(i + 200) * 2.2; home(i); const hx = o.position.x, hy = o.position.y, slide = clamp(u / .35), fall = Math.max(0, u - .35), T = Math.sqrt(2 * Math.max(.01, hy - .03) / 9.8), f = Math.min(1, fall / T), far = .32 + rnd(i + 400) * .75, turn = (rnd(i + 500) - .5) * 5;
      if (u > 0) { o.position.set(hx + (rnd(i + 600) - .5) * .7 * f, hy - (hy - .03 - (k % 5) * .018) * f * f, o.position.z + slide * .2 + far * f); o.rotation.set(-Math.PI / 2 * f, turn * f, 0, 'YXZ'); if (f >= 1 && k >= thuds) { thuds = k + 1; if (k % 5 === 0) sfx.play('drop', near(here()) * .8); } }
      if (back) { const p = o.position.clone(), r = o.rotation.clone(), e = back * back * (3 - 2 * back); home(i); o.position.lerpVectors(p, o.position, e); o.position.y += Math.sin(e * Math.PI) * .3; o.rotation.set(r.x * (1 - e), r.y * (1 - e), 0, 'YXZ'); }
      o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
    }); mesh.instanceMatrix.needsUpdate = true;
    if (!told && t0 > 4) { told = true; if (near(here()) > .35) seen(); } if (back >= 1) t0 = -1;
  };
}
