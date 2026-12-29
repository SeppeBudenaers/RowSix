// The room behind the candy shop, for whoever has found every secret. The sign on the wall is the door.
import * as THREE from 'three';
import { Builder, mat, mats, neon, canvasTex, plane, cushion, clamp } from './kit.js';
import { lamp } from './lamps.js';
import { GAP, SHOP, VAULT } from './lobby.js';
import { SECRETS } from './secrets.js';

export function vault(room, { complete, sfx, me, storm }) {
  const w = GAP.x1 - GAP.x0, cx = (GAP.x0 + GAP.x1) / 2, front = SHOP.z1 - .2, D = front - VAULT.z, mid = (front + VAULT.z) / 2, X = VAULT.x, H = VAULT.h, door = { open: 0, until: 0 };
  // The piece of wall itself, with the sign on it. It goes back a little and then aside.
  const leaf = new THREE.Group(), l = new Builder(leaf); leaf.position.set(cx, 0, SHOP.z1 - .1); l.box(room.yellow, w - .006, GAP.h - .004, .19, 0, 0, -.005); l.flush(); room.group.add(leaf); leaf.attach(room.sign);
  const g = new THREE.Group(), b = new Builder(g); room.group.add(g); g.visible = false;
  const wine = mats.velvet(0x4a0f1e), night = mat(0x120a10, .8), gold = mats.metal(0xe0a63a, .22), wood = mats.wood(0x3a2115), lens = neon(0xffd9a0, 7), rose = neon(0xff4f9a, 3.5);
  b.box(mats.carpet(0x2a0d1a, 0xc08a35, .1), X * 2, .2, D, 0, -.2, mid).box(night, X * 2, .2, D, 0, H, mid); for (const s of [-1, 1]) b.box(wine, .2, H, D, s * (X + .1), 0, mid).box(gold, .03, .05, D, s * (X - .015), 1.0, mid).box(gold, .03, .12, D, s * (X - .015), 0, mid).box(rose, .02, .02, D - .2, s * (X - .04), H - .08, mid);
  b.box(wine, X * 2, H, .2, 0, 0, VAULT.z - .1).box(wine, X + GAP.x0, H, .1, (GAP.x0 - X) / 2, 0, front - .05).box(wine, X - GAP.x1, H, .1, (X + GAP.x1) / 2, 0, front - .05).box(wine, w, H - GAP.h, .1, cx, GAP.h, front - .05); for (const x of [GAP.x0 - .03, GAP.x1 + .03]) b.box(gold, .06, GAP.h + .06, .04, x, 0, front - .11); b.box(gold, w + .12, .06, .04, cx, GAP.h, front - .11);
  const solid = (x0, x1, z0, z1, y1 = 9) => room.colliders.push({ x0, x1, z0, z1, y0: 0, y1 }); solid(-X - 1, -X, VAULT.z - 1, front + .1); solid(X, X + 1, VAULT.z - 1, front + .1); solid(-X, X, VAULT.z - 1, VAULT.z);
  // One cup for every secret, in three rows on lit shelves.
  const cup = new THREE.LatheGeometry([[0, 0], [.075, 0], [.075, .018], [.022, .035], [.018, .085], [.06, .12], [.082, .19], [.086, .235], [.078, .235], [.07, .19], [.0, .14]].map(p => new THREE.Vector2(...p)), 32);
  SECRETS.forEach(([, icon, name], i) => { const wide = Math.ceil(SECRETS.length / 3), row = Math.floor(i / wide), x = (i % wide - (wide - 1) / 2) * 5.6 / wide, y = .95 + (2 - row) * .62, z = VAULT.z + .2; b.geo(gold, cup, x, y + .012, z).box(night, .5, .1, .02, x, y - .1, z + .165); const m = canvasTex(400, 80, (q, W, h) => { q.fillStyle = '#120a10'; q.fillRect(0, 0, W, h); q.fillStyle = '#ffd98a'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = '700 40px Urbanist, sans-serif'; q.fillText(`${icon}  ${name}`, W / 2, h / 2 + 2, W - 16); }); const p = plane(new THREE.MeshBasicMaterial({ map: m }), .5, .1, x, y - .05, z + .1765); p.material.color.setScalar(1.3); g.add(p); });
  for (let r = 0; r < 3; r++) { const y = .95 + r * .62; b.box(wood, X * 2 - .1, .03, .36, 0, y - .018, VAULT.z + .18).box(lens, X * 2 - .4, .012, .02, 0, y + .54, VAULT.z + .03); }
  b.box(wood, X * 2 - .1, .8, .36, 0, 0, VAULT.z + .18, { round: .01 }); solid(-X, X, VAULT.z, VAULT.z + .4, 3);
  // The golden bucket on its stand. It does what you hope it does.
  const bz = mid + .1, N = 24; b.cyl(night, .5, .56, .5, 0, 0, bz, { seg: 48 }).cyl(gold, .53, .53, .03, 0, .5, bz, { seg: 48 }).cyl(gold, .6, .6, .03, 0, 0, bz, { seg: 48 }); const pail = new THREE.CylinderGeometry(.3, .21, .6, N * 2, 1, true), pp = pail.attributes.position; for (let i = 0; i < pp.count; i++) { const k = i % 2 ? 1.035 : .985; pp.setX(i, pp.getX(i) * k); pp.setZ(i, pp.getZ(i) * k); } pail.computeVertexNormals(); b.geo(mat(0xe0a63a, .22, 1, { side: THREE.DoubleSide }), pail, 0, .83, bz); for (let i = 0; i < 60; i++) { const a = i * 2.4, r = Math.sqrt(i / 60) * .28; b.geo(gold, new THREE.IcosahedronGeometry(.055, 1), Math.cos(a) * r, 1.13 + (.28 - r) * .5, bz + Math.sin(a) * r, i, i * 2); } solid(-.5, .5, bz - .5, bz + .5, 1.2);
  b.flush(); g.traverse(o => { if (o.isMesh) o.receiveShadow = true; });
  // A mirror ball, and the spots it throws around.
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(.24, 3).toNonIndexed(), new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: .08, flatShading: true })); ball.position.set(0, H - .45, mid); g.add(ball); const cord = new THREE.Mesh(new THREE.CylinderGeometry(.006, .006, .24, 6), night); cord.position.set(0, H - .12, mid); g.add(cord);
  const spots = new THREE.InstancedMesh(new THREE.CircleGeometry(.055, 10), new THREE.MeshBasicMaterial({ color: 0xffe2b8, transparent: true, opacity: .55, depthWrite: false, blending: THREE.AdditiveBlending }), 90), o = new THREE.Object3D(), d = new THREE.Vector3(); spots.frustumCulled = false; g.add(spots);
  // Lamps count for the whole foyer, so there are only three, and they are off while the wall is closed.
  const lamps = [lamp(0, H - .1, mid + 1.4, 0xffc88a, 0, { reach: 7 }), lamp(0, H - .1, VAULT.z + 1, 0xffd9a0, 0, { reach: 6 }), lamp(0, 2.6, bz + .5, 0xffb45a, 0, { reach: 4 })], power = [7, 8, 5]; room.lamps.push(...lamps);
  room.props.vault = play => { if (door.until < performance.now() && !door.open) play('stone'); door.until = performance.now() + 12000; };
  room.interact.push({ x: cx, y: 1.55, z: SHOP.z1 + .05, box: [.7, 1, .2], reach: 2.2, label: () => door.open < .2 && me.pos.z > SHOP.z1 && complete() ? 'Push the sign' : null, act: a => a.prop('vault') });
  room.interact.push({ x: cx, y: 1.3, z: front - .1, box: [.7, 1, .2], reach: 2.4, label: () => door.open < .2 && me.pos.z < front ? 'Push the wall' : null, act: a => a.prop('vault') });
  room.interact.push({ x: 0, y: 1.1, z: bz, box: [.6, .6, .6], reach: 2.4, label: () => me.pos.z < front ? 'Touch the golden bucket' : null, act: a => a.prop('gold') });
  room.props.gold = () => { if (me.zone === 'lobby' && me.pos.z < SHOP.z1) { sfx.play('award'); storm(() => new THREE.Vector3((Math.random() - .5) * .4, 1.25, bz + (Math.random() - .5) * .4), () => new THREE.Vector3((Math.random() - .5) * 6, .012, VAULT.z + .7 + Math.random() * (D - .9)), 900); } };
  return {
    door, update(dt, t) {
      if (door.open > .3 && Math.hypot(me.pos.x - cx, me.pos.z - (SHOP.z1 - .1)) < .9) door.until = Math.max(door.until, performance.now() + 900);
      const want = door.until > performance.now() ? 1 : 0; door.open += clamp(want - door.open, -dt * .8, dt * .8); const back = clamp(door.open / .25), side = clamp((door.open - .25) / .75); leaf.position.set(cx + side * side * (3 - 2 * side) * (w + .1), 0, SHOP.z1 - .1 - back * .205);
      const inside = me.zone === 'lobby' && me.pos.z < SHOP.z1; g.visible = door.open > 0 || inside; const on = g.visible ? 1 : 0; lamps.forEach((k, i) => { k.power = power[i] * on; }); if (!on) return;
      ball.rotation.y = t * .35; for (let i = 0; i < 90; i++) { const a = i * 2.39996 + t * .35, y = 1 - 2 * (i + .5) / 90, r = Math.sqrt(1 - y * y); d.set(Math.cos(a) * r, y, Math.sin(a) * r); let k = 99, n = 0; const p = ball.position; for (const [ax, lo, hi] of [['x', -X, X], ['y', 0, H], ['z', VAULT.z, front - .1]]) { const q = ((d[ax] > 0 ? hi : lo) - p[ax]) / d[ax]; if (q < k) { k = q; n = ax; } } o.position.copy(p).addScaledVector(d, k - .02); o.rotation.set(n === 'y' ? (d.y > 0 ? 1 : -1) * Math.PI / 2 : 0, n === 'x' ? (d.x > 0 ? -1 : 1) * Math.PI / 2 : n === 'z' && d.z > 0 ? Math.PI : 0, 0); o.scale.setScalar(.6 + k * .28); o.updateMatrix(); spots.setMatrixAt(i, o.matrix); } spots.instanceMatrix.needsUpdate = true;
    },
  };
}
