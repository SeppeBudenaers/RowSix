// Asking for quiet: a finger to the lips, for you and for the others. Again within a few seconds is louder and longer.
import * as THREE from 'three';
import { damp } from './kit.js';
import { ownArm } from './looks.js';
import { reachFor } from './sabers.js';

const WORDS = ['shh', 'SHHHH!', 'SHHHHHHH!!!'], LAST = [1.3, 1.6, 2.1], AGAIN = 4;
const FINGER = new THREE.CapsuleGeometry(.0125, .062, 6, 14), LIPS = new THREE.Vector3(0, 1.522, -.172), to = new THREE.Vector3(), rest = new THREE.Quaternion();

/** Counts how often in a row somebody does it: 0, 1, 2. */
export class Shusher {
  constructor() { this.level = -1; this.at = -99; this.left = 0; this.k = 0; }
  go(t) { this.level = t - this.at < AGAIN ? Math.min(2, this.level + 1) : 0; this.at = t; this.left = LAST[this.level]; return this.level; }
  get word() { return WORDS[this.level]; }
  step(dt) { this.left = Math.max(0, this.left - dt); this.k = damp(this.k, this.left ? 1 : 0, 13, dt); if (this.k < .01) this.k = 0; return this.k; }
}

/** The arm of a figure, after it has been put where it would be otherwise. The hand that is free does it. */
export function shushArm(p, S, dt) {
  const k = S.step(dt), full = p.item && p.armed;
  if (!k || full) { if (S.finger) { S.finger.removeFromParent(); S.finger.material.dispose(); S.finger = null; } return; }
  const left = !!(p.item || p.armed), arm = p.arms[left ? 0 : 1], bend = arm.lower.rotation.x; rest.copy(arm.quaternion);
  to.copy(LIPS); to.x = left ? -.012 : .012; reachFor(arm, to, left); arm.quaternion.slerp(rest, 1 - k); arm.lower.rotation.x = bend + (arm.lower.rotation.x - bend) * k;
  S.finger ||= new THREE.Mesh(FINGER, new THREE.MeshStandardMaterial({ color: ownArm(p.look).hand, roughness: .8 }));
  if (S.finger.parent !== p.upper) p.upper.add(S.finger); S.finger.visible = k > .75; S.finger.position.set(to.x * .5, LIPS.y + .066, LIPS.z + .004); S.finger.rotation.x = .06;
  p.upper.rotation.x -= k * .05 * (S.level + 1);
}

/** Your own hand, in front of your mouth. */
export function ownShush(camera, { skin, sleeve }) {
  const g = new THREE.Group(), S = new Shusher(), part = (geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); g.add(o); return o; };
  part(new THREE.SphereGeometry(.036, 28, 20).scale(.98, 1.12, .66), skin, .008, -.012, .004);
  part(new THREE.CylinderGeometry(.0098, .0122, .088, 20, 1, true), skin, -.0135, .044, .004, .03, 0, .03); part(new THREE.SphereGeometry(.0098, 18, 12).scale(1, 1.15, 1), skin, -.0148, .088, .0053); // the one that says it
  for (let i = 0; i < 3; i++) part(new THREE.CapsuleGeometry(.0108 - i * .0006, .02, 8, 16), skin, .0075 + i * .0165, .007 - i * i * .0025, .02 - i * .002, .35, 0, -.1 * i); // folded away
  part(new THREE.CapsuleGeometry(.0105, .03, 8, 16), skin, .001, -.0145, .031, .1, .25, -1.15); // the thumb lies over them
  const a = new THREE.Vector3(.013, -.047, .006), b = new THREE.Vector3(.085, -.31, .075), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), a.clone().sub(b).normalize()), mid = a.clone().lerp(b, .5);
  part(new THREE.CylinderGeometry(.031, .05, a.distanceTo(b), 28), sleeve, mid.x, mid.y, mid.z).quaternion.copy(q); part(new THREE.TorusGeometry(.029, .0065, 10, 28).rotateX(Math.PI / 2), sleeve, a.x, a.y, a.z).quaternion.copy(q);
  g.visible = false; g.traverse(o => { o.castShadow = false; }); camera.add(g);
  S.update = (dt, busy, hidden) => { const k = S.step(dt); g.visible = k > 0 && !hidden; if (!g.visible) return; g.scale.x = busy ? -1 : 1; g.position.set(0, -.155 - (1 - k) * .3 + Math.sin(S.left * 40) * .0012 * S.level, -.36); };
  return S;
}
