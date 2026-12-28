// Things you can hold, and what happens when you throw them: small rigid bodies
// that tumble, bounce off seats, walls and people, and spill what is inside.
import * as THREE from 'three';
import { mat, canvasTex, instanced, Builder, rand, clamp } from './kit.js';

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
export const corn = mat(0xfff0cf, .9, 0, { vertexColors: true }), stripes = (a, c, n = 14) => { const m = new THREE.MeshStandardMaterial({ roughness: .55, side: THREE.DoubleSide, map: canvasTex(896, 256, (g, w, h) => { for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : c; g.fillRect(i * w / n, 0, w / n + 1, h); } g.fillStyle = '#fff'; for (const x of [w * .25, w * .75]) { g.beginPath(); g.ellipse(x, h * .52, 118, 74, 0, 0, 7); g.fill(); g.fillStyle = '#0d1b4c'; g.font = '900 68px Urbanist'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('RowSix', x, h * .54); g.fillStyle = '#fff'; } }) }); return m; };
const mesh = (g, m, x = 0, y = 0, z = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.castShadow = true; return k; };
let popG, bucketM, cupM;
const make = {
  popcorn() {
    const g = new THREE.Group(); popG ??= popGeo(); bucketM ??= stripes('#f7f2e8', '#c81e2c');
    g.add(mesh(new THREE.CylinderGeometry(.092, .066, .19, 40, 1, true), bucketM), mesh(new THREE.CircleGeometry(.066, 30).rotateX(Math.PI / 2), bucketM, 0, -.095), mesh(new THREE.TorusGeometry(.092, .003, 8, 40).rotateX(Math.PI / 2), mat(0xf7f2e8, .6), 0, .095));
    const heap = []; for (let i = 0; i < 150; i++) { const a = i * 2.4, q = Math.sqrt(i / 150), r = q * .073; heap.push({ x: Math.cos(a) * r, y: .08 + (1 - q * q) * .04 + rand() * .012, z: Math.sin(a) * r, rx: rand() * 6, ry: a, rz: rand() * 6, s: .62 + rand() * .2 }); }
    const top = instanced(popG, corn, heap, false); g.add(top); g.userData.load = top; return g;
  },
  soda() { const g = new THREE.Group(); cupM ??= stripes('#0d1b4c', '#17307c', 2); const white = mat(0xf2f3f5, .35);
    g.add(mesh(new THREE.CylinderGeometry(.049, .036, .17, 36), cupM), mesh(new THREE.CylinderGeometry(.0525, .0525, .012, 36), white, 0, .09), mesh(new THREE.CylinderGeometry(.04, .047, .012, 36), white, 0, .101)); const s = mesh(new THREE.CylinderGeometry(.0042, .0042, .19, 12), mat(0xd3202e, .4), .012, .165); s.rotation.z = -.16; g.add(s); return g; },
  shake() { const g = new THREE.Group(), glass = mat(0xf0c3cf, .12); g.add(mesh(new THREE.LatheGeometry([[0, -.09], [.04, -.09], [.042, -.08], [.014, -.066], [.03, -.045], [.045, .06], [.05, .085]].map(p => new THREE.Vector2(...p)), 32), glass), mesh(new THREE.SphereGeometry(.046, 24, 14).scale(1, .75, 1), mat(0xfff6ea, .6), 0, .092), mesh(new THREE.SphereGeometry(.03, 20, 12), mat(0xfff6ea, .6), 0, .122), mesh(new THREE.SphereGeometry(.014, 16, 12), mat(0xc4101f, .15), 0, .155));
    const s = mesh(new THREE.CylinderGeometry(.004, .004, .2, 10), mat(0xd8475f, .4), .02, .15, .01); s.rotation.z = -.2; g.add(s); return g; },
  nachos() { const g = new THREE.Group(), tray = mat(0x141414, .5), chip = mat(0xe2a13c, .75), tri = new THREE.CylinderGeometry(.036, .036, .004, 3);
    g.add(mesh(new THREE.BoxGeometry(.2, .012, .14), tray, 0, -.03)); for (const [w, d, x, z] of [[.2, .008, 0, .07], [.2, .008, 0, -.07], [.008, .14, .1, 0], [.008, .14, -.1, 0]]) g.add(mesh(new THREE.BoxGeometry(w, .05, d), tray, x, -.01, z));
    for (let i = 0; i < 26; i++) { const c = mesh(tri, chip, -.035 + (rand() - .5) * .1, -.01 + i * .0021, (rand() - .5) * .1); c.rotation.set((rand() - .5) * 1.3, rand() * 6, (rand() - .5) * 1.3); g.add(c); }
    g.add(mesh(new THREE.CylinderGeometry(.03, .026, .035, 24), tray, .063, 0, 0), mesh(new THREE.CylinderGeometry(.028, .028, .004, 24), mat(0xf0a018, .15), .063, .016, 0)); return g; },
  sweets() { const g = new THREE.Group(), bag = new THREE.MeshStandardMaterial({ roughness: .3, side: THREE.DoubleSide, map: canvasTex(512, 512, (c, w, h) => { c.fillStyle = '#f6a800'; c.fillRect(0, 0, w, h); c.fillStyle = '#fff'; c.font = '900 116px Urbanist'; c.textAlign = 'center'; c.fillText('candy', w / 4, h * .6); c.fillText('candy', w * .75, h * .6); }) });
    const q = new THREE.CylinderGeometry(.062, .058, .2, 32, 12, true), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = clamp((y + .1) / .2); p.setZ(i, p.getZ(i) * (.6 - k * .45)); p.setX(i, p.getX(i) * (1 + k * .12)); if (y > .095) p.setY(i, y + Math.sin(p.getX(i) * 300) * .002); } q.computeVertexNormals(); g.add(mesh(q, bag), mesh(new THREE.CircleGeometry(.058, 24).rotateX(Math.PI / 2).scale(1, 1, .6), bag, 0, -.1)); return g; },
};
export const ITEMS = {
  popcorn: { r: .085, h: .1, mass: .2, eat: 'crunch', get: 'popcorn', name: 'popcorn', spill: 'corn', count: 85 },
  soda: { r: .05, h: .1, mass: .5, eat: 'sip', get: 'pour', name: 'a drink', spill: 'soda', count: 26 },
  shake: { r: .05, h: .11, mass: .5, eat: 'sip', get: 'pour', name: 'a milkshake', spill: 'shake', count: 26 },
  nachos: { r: .1, h: .04, mass: .25, eat: 'crunch', get: 'popcorn', name: 'nachos', spill: 'chip', count: 24 },
  sweets: { r: .06, h: .1, mass: .3, eat: 'crunch', get: 'popcorn', name: 'a bag of sweets', spill: 'sweet', count: 34 },
};
export const makeItem = k => make[k]();

const BITS = { corn: { n: 420, g: () => popG ??= popGeo(), m: () => [corn] }, chip: { n: 80, g: () => new THREE.CylinderGeometry(.034, .034, .004, 3), c: [0xe2a13c] }, sweet: { n: 120, g: () => new THREE.SphereGeometry(.012, 12, 8), c: [0xd81e3a, 0xf6b400, 0x2fa84f, 0x2c6fd6, 0xe85f9c, 0xf07a1c] }, soda: { n: 90, g: () => new THREE.SphereGeometry(.009, 8, 6), c: [0x3a1408], wet: true }, shake: { n: 90, g: () => new THREE.SphereGeometry(.011, 8, 6), c: [0xe9b7c6], wet: true } };
const STEP = 1 / 90, G = 9.81, X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), Q = new THREE.Quaternion(), O = new THREE.Object3D();

export class Toss {
  constructor(scene, world) {
    this.scene = scene; this.w = world; this.bodies = []; this.left = 0; this.pools = {}; this.clock = 0;
    for (const [k, d] of Object.entries(BITS)) {
      const mm = d.m ? corn : mat(0xffffff, d.wet ? .12 : .35), mesh = instanced(d.g(), mm, Array.from({ length: d.n }, () => ({ x: 0, y: -99, z: 0, s: .001 })), true);
      if (d.c) for (let i = 0; i < d.n; i++) mesh.setColorAt(i, new THREE.Color(d.c[i % d.c.length]));
      mesh.frustumCulled = false; mesh.visible = false; scene.add(mesh); this.pools[k] = { mesh, bits: [], next: 0, ...d };
    }
  }
  bit(kind, p, v) { const P = this.pools[kind]; P.bits[P.next] = { p: p.clone(), v, life: 26 + Math.random() * 8, r: new THREE.Euler(Math.random() * 6, Math.random() * 6, 0), w: 6 + Math.random() * 10, rest: 0 }; P.next = (P.next + 1) % P.n; P.mesh.visible = true; }
  handful(p, v) { for (let i = 0; i < 12; i++) this.bit('corn', p, v.clone().add(jitter(1.3))); }
  throw(kind, p, v, spin, id, owner) {
    const d = ITEMS[kind], g = makeItem(kind); g.position.copy(p); this.scene.add(g);
    if (this.bodies.length > 24) this.drop(this.bodies[0]);
    this.bodies.push({ id, owner, kind, d, g, p: p.clone(), v: v.clone(), q: new THREE.Quaternion(), w: spin.clone(), life: 45, load: d.count, still: 0, hit: 0 });
  }
  drop(b) { this.scene.remove(b.g); b.g.traverse(o => { if (o.geometry && o.geometry !== popG) o.geometry.dispose(); }); this.bodies.splice(this.bodies.indexOf(b), 1); }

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
    const top = this.w.top(b.p.x, b.p.z) - Math.max(r, h); if (b.p.y > top) { b.p.y = top; if (b.v.y > 0) { hard = Math.max(hard, b.v.y); b.v.y *= -.35; } }
    for (const c of this.w.boxes(b.p, .25)) {
      const nx = b.p.x - clamp(b.p.x, c.x0, c.x1), ny = b.p.y - clamp(b.p.y, c.y0, c.y1), nz = b.p.z - clamp(b.p.z, c.z0, c.z1), d = Math.hypot(nx, ny, nz), R = Math.min(r, h) + .02;
      if (d < R && d > 1e-5) { const n = new THREE.Vector3(nx, ny, nz).divideScalar(d); b.p.addScaledVector(n, R - d); hard = Math.max(hard, this.contact(b, n.clone().multiplyScalar(-R), n, .35, .4)); }
      else if (d <= 1e-5) { const q = [[b.p.x - c.x0, -1, 0, 0], [c.x1 - b.p.x, 1, 0, 0], [c.y1 - b.p.y, 0, 1, 0], [b.p.z - c.z0, 0, 0, -1], [c.z1 - b.p.z, 0, 0, 1]].sort((m, k) => m[0] - k[0])[0], n = new THREE.Vector3(q[1], q[2], q[3]); b.p.addScaledVector(n, q[0] + R); hard = Math.max(hard, this.contact(b, n.clone().multiplyScalar(-R), n, .3, .4)); }
    }
    for (const c of this.w.people(b)) {
      const n = b.p.clone().sub(c.p); n.y = b.p.y - clamp(b.p.y, c.p.y + .3, c.p.y + c.h); const d = n.length();
      if (d < .26 && d > 1e-4 && 45 - b.life > .25) { n.divideScalar(d); b.p.addScaledVector(n, .26 - d); const f = this.contact(b, n.clone().multiplyScalar(-r), n, .4, .3); if (f > 1) { hard = Math.max(hard, f); if (!b.bonk) { b.bonk = true; this.w.bonk(c, b); } } }
    }
    // Contents leave when it tips over or takes a knock.
    if (b.load > 0) { const tip = up.y < .35 ? .9 : up.y < .75 ? .25 : 0, out = Math.min(b.load, Math.floor(hard > 1.2 ? 6 + hard * 3 : Math.random() < tip * .55 ? 1 + Math.random() * 1.6 : 0));
      if (out) { b.load -= out; const mouth = b.p.clone().addScaledVector(up, h); for (let i = 0; i < out; i++) this.bit(b.d.spill, mouth.clone().add(jitter(r * .8)), b.v.clone().multiplyScalar(.75).addScaledVector(up, .4 + Math.random() * .9).add(jitter(.7 + hard * .15))); if (b.g.userData.load) { const L = b.g.userData.load, k = b.load / b.d.count; L.count = Math.ceil(150 * k); L.position.y = -(1 - k) * .05; } } }
    if (hard > .7 && b.hit < this.clock) { b.hit = this.clock + .12; this.w.sound('thud', b.p, Math.min(1, hard / 5)); }
    b.still = b.v.lengthSq() < .015 && b.w.lengthSq() < 1.4 ? b.still + STEP : 0;
  }
  update(dt) {
    this.left = Math.min(.1, this.left + dt);
    while (this.left >= STEP) { this.left -= STEP; this.clock += STEP; for (const b of this.bodies) if (b.still < .5) this.step(b); }
    for (const b of [...this.bodies]) { b.life -= dt; b.g.position.copy(b.p); b.g.quaternion.copy(b.q); if (b.life < 1) b.g.scale.setScalar(Math.max(.01, b.life)); if (b.life <= 0) this.drop(b); }
    for (const P of Object.values(this.pools)) {
      if (!P.mesh.visible) continue; let any = false;
      for (let i = 0; i < P.n; i++) {
        const b = P.bits[i]; if (!b) continue; any = true; b.life -= dt;
        if (b.rest < 3 && b.life > 0) {
          b.v.y -= G * dt; b.v.multiplyScalar(1 - (P.wet ? .2 : 1.1) * dt); b.p.addScaledVector(b.v, dt); b.r.x += b.w * dt; b.r.y += b.w * .6 * dt;
          const f = this.w.floor(b.p.x, b.p.z, b.p.y) + (P.wet ? .001 : .009);
          for (const c of this.w.boxes(b.p, 0)) if (b.p.y > c.y1 - .2) { b.p.y = c.y1 + .008; b.v.set(b.v.x * .4, Math.abs(b.v.y) * .25, b.v.z * .4); if (b.v.lengthSq() < .1) b.rest = 9; } else { b.p.addScaledVector(b.v, -dt); b.v.x *= -.3; b.v.z *= -.3; }
          if (b.p.y < f) { b.p.y = f; b.rest++; if (P.wet) { b.rest = 9; b.flat = true; } else { b.v.set(b.v.x * .45, Math.abs(b.v.y) * .32, b.v.z * .45); b.w *= .5; } }
        }
        O.position.copy(b.p); O.rotation.copy(b.r); O.scale.setScalar(clamp(b.life)); if (b.flat) { O.rotation.set(0, b.r.y, 0); O.scale.set(4.5, .12, 4.5).multiplyScalar(clamp(b.life)); }
        O.updateMatrix(); P.mesh.setMatrixAt(i, O.matrix); if (b.life <= 0) P.bits[i] = null;
      }
      P.mesh.instanceMatrix.needsUpdate = true; if (!any) P.mesh.visible = false;
    }
  }
}
const jitter = k => new THREE.Vector3(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(k * 2);
