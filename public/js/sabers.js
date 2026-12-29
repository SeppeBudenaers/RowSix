// The swords of light: how they are held, swung and parried, by you and by the others.
// A swing or a clash goes round as a prop: `saber:<who>:<move>` and `saber:<who>:x<whom>`. Everybody plays it on that figure.
import * as THREE from 'three';
import { Builder, mat, mats, glowMat, clamp, damp, GLOW, dotTexture } from './kit.js';

const BLADES = [0x3d8bff, 0x37e05a, 0xb14dff, 0xff3a30], LONG = .88, UP = new THREE.Vector3(0, 1, 0), DOT = new THREE.Vector3();
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t);
/** Where the right hand is and where the blade points, seen from the figure: right, up, and -z ahead. */
const pose = (h, d) => ({ h: V(...h), d: V(...d).normalize() }), GUARD = pose([.27, 1.17, -.4], [-.25, .92, -.36]);
/** Each move: [moment, pose]; it starts from wherever the sword is and ends on guard. The first three are attacks, one after the other. */
const MOVES = [
  { long: .52, at: [[.26, pose([.42, 1.5, -.16], [.55, .8, .25])], [.42, pose([.14, 1.3, -.5], [.1, .3, -1])], [.58, pose([-.14, 1.06, -.42], [-.9, -.1, -.5])]] },
  { long: .52, at: [[.26, pose([-.12, 1.36, -.34], [-.85, .5, .05])], [.42, pose([.12, 1.3, -.5], [-.1, .2, -1])], [.58, pose([.44, 1.2, -.3], [.85, .05, -.5])]] },
  { long: .56, at: [[.28, pose([.2, 1.66, -.2], [0, .8, .6])], [.44, pose([.1, 1.5, -.46], [-.2, .6, -.8])], [.6, pose([.02, 1.1, -.5], [-.3, -.12, -1])]] },
  { long: .42, at: [[.22, pose([.34, 1.34, -.26], [.2, 1, -.05])]] }, // thrown back by the other blade
], PARRY = 3, ATTACKS = 3, EYE = V(.04, -1.5, -.2), ELBOW = V(.4, -.62, .02);

class Fighter {
  constructor() { this.h = GUARD.h.clone(); this.d = GUARD.d.clone(); this.from = pose([0, 0, 0], [0, 1, 0]); this.move = null; this.u = 1; }
  go(k) { this.from.h.copy(this.h); this.from.d.copy(this.d); this.move = MOVES[k]; this.kind = k; this.u = 0; }
  get free() { return !this.move || (this.kind < ATTACKS && this.u > .66); }
  /** How far into the blow, 0..1..0: the body turns and leans with it. */
  get force() { return this.move && this.kind < ATTACKS ? Math.sin(clamp((this.u - .1) / .8) * Math.PI) : 0; }
  update(dt, sway) {
    if (this.move && (this.u += dt / this.move.long) >= 1) this.move = null;
    if (!this.move) { const k = 1 - Math.exp(-14 * dt); this.h.lerp(GUARD.h, k); this.d.lerp(DOT.copy(GUARD.d).setX(GUARD.d.x + sway * .05), k).normalize(); return; }
    const { at } = this.move, n = at.findIndex(([m]) => this.u < m), i = n < 0 ? at.length : n, [t0, a] = i ? at[i - 1] : [0, this.from], [t1, b] = at[i] || [1, GUARD], x = (this.u - t0) / (t1 - t0);
    const k = at.length < 2 || !i || i === at.length ? ease(x) : i === 1 ? x * x : 1 - (1 - x) ** 2; // slow back, fast through the middle
    this.h.lerpVectors(a.h, b.h, k); this.d.lerpVectors(a.d, b.d, k).normalize();
  }
}

/* The arm of a figure reaches for the hilt: shoulder and elbow follow from where the hand is. */
const A = .27, B = .28, m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), X = V(0, 0, 0), Y = V(0, 0, 0), Z = V(0, 0, 0), D = V(0, 0, 0), POLE = V(.55, -1, .25).normalize(), LEFT = V(-.55, -1, .25).normalize(), hand = V(0, 0, 0);
export function reachFor(arm, to, left = false) {
  D.copy(to).sub(arm.position); const l = clamp(D.length(), .2, (A + B) * .985), bend = Math.acos(clamp((l * l - A * A - B * B) / (2 * A * B), -1, 1)); D.normalize();
  X.crossVectors(left ? LEFT : POLE, D).normalize(); Z.crossVectors(X, D); m1.makeBasis(X, D, Z);
  Y.set(0, -A - B * Math.cos(bend), -B * Math.sin(bend)).normalize(); X.set(1, 0, 0); Z.crossVectors(X, Y); m2.makeBasis(X, Y, Z).transpose();
  arm.quaternion.setFromRotationMatrix(m1.multiply(m2)); arm.lower.rotation.x = bend; return hand.copy(arm.position).addScaledVector(D, l);
}

/** The nearest two points of two blades; gives the distance and puts the spot between them in `out`. */
const u = V(0, 0, 0), v = V(0, 0, 0), w0 = V(0, 0, 0);
function between(a, b, c, d, out) {
  u.subVectors(b, a); v.subVectors(d, c); w0.subVectors(a, c); const uu = u.dot(u), uv = u.dot(v), vv = v.dot(v), uw = u.dot(w0), vw = v.dot(w0), q = uu * vv - uv * uv;
  let s = q > 1e-7 ? clamp((uv * vw - vv * uw) / q) : 0; const t = clamp((uv * s + vw) / vv); s = clamp((uv * t - uw) / uu);
  u.multiplyScalar(s).add(a); v.multiplyScalar(t).add(c); out.addVectors(u, v).multiplyScalar(.5); return u.distanceTo(v);
}

/** `w` is the world of eggs.js. `secret` hangs something in it that is out of sight at first. */
export function sabers(w, secret) {
  const { me, people, camera, sfx, scene } = w, S = { lit: 0 }, others = new Map(), mine = S.mine = new THREE.Group(), my = new Fighter(), last = new Map(); let turn = 0, clock = 0;
  const hilt = mats.metal(0x9aa0aa, .3), grip = mat(0x14151a, .6), blades = BLADES.map(c => [glowMat(c, 1), new THREE.MeshBasicMaterial({ color: c, ...GLOW, opacity: .4 })]); blades.forEach(([m], i) => m.color.setHex(BLADES[i]).lerp(new THREE.Color(1, 1, 1), .45).multiplyScalar(5));
  function saber(i) {
    const g = new THREE.Group(), b = new Builder(g); b.cyl(hilt, .019, .022, .24, 0, -.12, 0, { seg: 18 }); for (const y of [-.09, -.06, -.03]) b.cyl(grip, .0235, .0235, .016, 0, y, 0, { seg: 18 }); b.flush(false);
    const blade = new THREE.Group(); blade.position.y = .12; blade.add(new THREE.Mesh(new THREE.CapsuleGeometry(.012, .86, 6, 12).translate(0, .44, 0), blades[i][0]), new THREE.Mesh(new THREE.CapsuleGeometry(.034, .88, 6, 14).translate(0, .44, 0), blades[i][1])); g.add(blade);
    Object.assign(g.userData, { blade, k: i, a: V(0, 0, 0), b: V(0, 0, 0), a0: V(0, 0, 0), b0: V(0, 0, 0), fresh: true }); return g;
  }
  const shade = id => id === S.villain ? 3 : Math.abs(id || 0) % 3;

  /* Your own: the sword, a fist around it and the arm behind it. */
  const own = BLADES.map((_, i) => saber(i)), held = new THREE.Group(), { skin, sleeve } = w.arm(), fist = new THREE.Group(), fore = new THREE.Mesh(new THREE.CylinderGeometry(.062, .037, 1, 28).translate(0, .5, 0), sleeve), cuff = new THREE.Mesh(new THREE.TorusGeometry(.036, .009, 10, 28).rotateX(Math.PI / 2), sleeve);
  for (let i = 0; i < 4; i++) { const r = .0335 - (i === 3 ? .001 : 0), y = .005 - i * .0222, arc = 3.9, f = new THREE.Mesh(new THREE.TorusGeometry(r, .0122 - (i === 3 ? .0015 : 0), 10, 26, arc).rotateX(Math.PI / 2).rotateY(.5), skin), tip = new THREE.Mesh(new THREE.SphereGeometry(.0122, 12, 10), skin); f.position.y = y; tip.position.set(Math.cos(arc - .5) * r, y, Math.sin(arc - .5) * r); fist.add(f, tip); }
  const palm = new THREE.Mesh(new THREE.SphereGeometry(.042, 24, 18).scale(.62, 1.12, .95), skin); palm.position.set(.034, -.03, .018); const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(.0125, .04, 6, 12), skin); thumb.position.set(-.004, .03, .031); thumb.rotation.set(.25, 0, 1.1); fist.add(palm, thumb);
  held.add(fist, ...own); mine.add(held, fore, cuff); mine.visible = false; mine.traverse(o => { o.castShadow = false; }); camera.add(mine);

  /* Where two blades meet: a flash and sparks. */
  const N = 26, bursts = [0, 1, 2].map(() => {
    const g = secret(scene, new THREE.Group()), geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3)), dots = new THREE.Points(geo, new THREE.PointsMaterial({ color: new THREE.Color(5, 3.6, 2), size: .034, map: dotTexture, ...GLOW, opacity: 1 }));
    const shine = c => new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, color: new THREE.Color(...c), ...GLOW, opacity: 1 })), core = shine([7, 7, 7]), halo = shine([1.3, 1.4, 2]); dots.frustumCulled = false; g.add(dots, core, halo); return { g, geo, dots, core, halo, t: 9, v: Array.from({ length: N }, () => V(0, 0, 0)) };
  }); let next = 0;
  function spark(p) { const b = bursts[next++ % bursts.length]; b.t = 0; b.g.visible = true; b.g.position.copy(p); b.geo.attributes.position.array.fill(0); for (const v of b.v) v.randomDirection().multiplyScalar(.8 + Math.random() * 2.4).setY(v.y + .9); }
  function burn(dt) {
    for (const b of bursts) if (b.g.visible) {
      if ((b.t += dt) > .55) { b.g.visible = false; continue; } const a = b.geo.attributes.position, k = Math.max(0, 1 - b.t / .16); b.v.forEach((v, i) => { v.y -= 7 * dt; a.setXYZ(i, a.getX(i) + v.x * dt, a.getY(i) + v.y * dt, a.getZ(i) + v.z * dt); }); a.needsUpdate = true;
      b.dots.material.opacity = 1 - b.t / .55; b.core.visible = b.halo.visible = k > 0; b.core.scale.setScalar(.05 + .24 * k); b.halo.scale.setScalar(.7 + .5 * (1 - k)); b.core.material.opacity = k; b.halo.material.opacity = .7 * k;
    }
  }

  const spot = V(0, 0, 0), found = V(0, 0, 0), e = [0, 1, 2, 3].map(() => V(0, 0, 0));
  /** The blade as it was drawn last, and the time before. */
  function trace(g) { const d = g.userData; g.updateWorldMatrix(true, false); d.a0.copy(d.a); d.b0.copy(d.b); d.a.set(0, .12, 0).applyMatrix4(g.matrixWorld); d.b.set(0, .12 + LONG, 0).applyMatrix4(g.matrixWorld); if (d.fresh || d.a.distanceTo(d.a0) > 1.5) { d.a0.copy(d.a); d.b0.copy(d.b); d.fresh = false; } return d; }
  /** A fast blade jumps a long way between two pictures, so the way in between is looked at too. */
  function gap(p, q) { let least = 9; for (let i = 1; i <= 6; i++) { const k = i / 6, l = between(e[0].lerpVectors(p.a0, p.a, k), e[1].lerpVectors(p.b0, p.b, k), e[2].lerpVectors(q.a0, q.a, k), e[3].lerpVectors(q.b0, q.b, k), found); if (l < least) { least = l; spot.copy(found); } } return least; }
  const sword = id => id === w.id() ? mine.visible ? own[shade(id)] : null : others.get(id)?.g, fighter = id => id === w.id() ? my : others.get(id)?.f;
  function clash(a, b, at) {
    const key = a < b ? `${a}/${b}` : `${b}/${a}`; if (clock - (last.get(key) ?? -9) < .3) return; const p = sword(a), q = sword(b); if (!p || !q) return; last.set(key, clock);
    if (!at) { at = spot; between(p.userData.a, p.userData.b, q.userData.a, q.userData.b, at); } fighter(a).go(PARRY); fighter(b).go(PARRY); spark(at); sfx.play('clash', w.near(at)); S.clashes = (S.clashes || 0) + 1;
  }
  /** What somebody did with a sword, yourself too. */
  S.heard = text => {
    const [who, what = ''] = text.split(':'), id = +who; if (!S.lit) return; if (what[0] === 'x') return clash(id, +what.slice(1)); const f = fighter(id), k = +what; if (!f || !(k >= 0 && k < ATTACKS)) return; f.go(Math.floor(k));
    const p = people.get(id); sfx.play('swish', id === w.id() ? 1 : p && p.zone === me.zone ? w.near(p.pos) * .8 : 0);
  };
  addEventListener('mousedown', ev => { if (ev.button === 0 && mine.visible && S.lit > .5 && w.walking() && !me.held && my.free) w.prop(`saber:${w.id()}:${turn++ % ATTACKS}`); });

  function drop(p, o) { o.g.removeFromParent(); const a = p.arms[1]; a.rotation.set(0, 0, .1); p.upper.rotation.y = 0; p.armed = null; others.delete(p.id); }
  S.update = (dt, t, on) => {
    clock += dt; S.lit = damp(S.lit, on ? 1 : 0, on ? 5 : 9, dt); if (S.lit < .01) S.lit = 0; const lit = S.lit, long = Math.max(.01, lit), c = shade(w.id()); burn(dt);
    mine.visible = lit > 0 && !w.filled(); own.forEach((o, i) => { o.visible = i === c; o.userData.blade.scale.set(1, long, 1); }); my.update(dt, Math.sin(t * 1.4));
    if (mine.visible) {
      held.position.copy(my.h).add(EYE); held.position.x += Math.cos(me.bob) * .008; held.position.y += Math.sin(t * 1.4) * .003 - (1 - lit) * .35; held.quaternion.setFromUnitVectors(UP, my.d);
      D.copy(ELBOW).addScaledVector(my.h, .25).sub(held.position); X.set(.03, -.045, .035); fore.position.copy(held.position).add(X); D.sub(X); fore.scale.y = D.length(); fore.quaternion.setFromUnitVectors(UP, D.normalize()); cuff.position.copy(fore.position); cuff.quaternion.copy(fore.quaternion);
    }
    for (const p of people.values()) {
      let o = others.get(p.id); if (!lit) { if (o) drop(p, o); continue; } const k = shade(p.id); if (o && (o.g.userData.k !== k || o.p !== p)) { o.g.removeFromParent(); o.g = null; o.p = p; }
      if (!o) others.set(p.id, o = { p, f: new Fighter() }); o.g ||= saber(k); o.g.userData.blade.scale.set(1, long, 1); o.f.update(dt, Math.sin(t * 1.7 + p.id));
      // The figure walks and sits by itself; this comes after that, every frame.
      p.armed = () => {
        if (o.g.parent !== p.upper) p.upper.add(o.g); const s = o.f.force; hand.copy(o.f.h); hand.x += p.fig.reach || 0; o.g.position.copy(reachFor(p.arms[1], hand)); o.g.quaternion.setFromUnitVectors(UP, o.f.d);
        p.upper.rotation.x -= s * .13; p.upper.rotation.y = s * (o.f.kind === 0 ? .3 : o.f.kind === 1 ? -.3 : 0) * Math.sin(o.f.u * Math.PI * 2 - Math.PI);
      };
    }
    for (const [id, o] of others) if (people.get(id) !== o.p) { o.g?.removeFromParent(); others.delete(id); }
    if (lit < .8) return; const all = mine.visible ? trace(own[c]) : null; for (const o of others.values()) if (o.g.parent) trace(o.g);
    // Each of us watches their own sword; the others hear about it.
    if (all) for (const [id, o] of others) if (o.p.zone === me.zone && o.g.parent) { const l = gap(all, o.g.userData); if (l > .22) o.touch = false; else if (l < .075 && !o.touch) { o.touch = true; if (clock - (last.get(w.id() < id ? `${w.id()}/${id}` : `${id}/${w.id()}`) ?? -9) >= .3) { clash(w.id(), id, spot); w.tell(`saber:${w.id()}:x${id}`); } } }
  };
  Object.assign(S, { my, others });
  return S;
}
