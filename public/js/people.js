// Other visitors: little figures with a name, dressed by looks.js.
import * as THREE from 'three';
import { canvasTex, damp } from './kit.js';
import { figure, tidy } from './looks.js';
import { makeItem } from './items.js';
import { Shusher, shushArm } from './shush.js';

/** Clears up the shapes made for this one visitor. What they hold is shared, so that is let go first. */
const unweld = (root, item) => { item?.removeFromParent(); root.traverse(o => { if (o.userData.welded) o.geometry.dispose(); }); };

export class Person {
  constructor(info, scene) {
    Object.assign(this, { id: info.id, name: info.name, color: info.color, zone: info.zone, seat: info.seat });
    this.group = new THREE.Group(); this.dress(info.look, info.color);
    this.pos = new THREE.Vector3(...info.p); this.to = this.pos.clone(); this.yaw = this.toYaw = info.r; this.stride = 0;
    this.cheer = 0; this.quiet = new Shusher();
    scene.add(this.group); this.eat = 0; this.fling = 0; this.hold(info.item, info.flavor);
  }
  /** Changes clothes on the spot; what they hold stays in their hand. */
  dress(look, color) {
    const old = this.fig, f = this.fig = figure(this.look = tidy(look, color), true), item = this.item; if (old) { unweld(old.root, item); this.group.remove(old.root); this.group.remove(this.tag); this.tag.material.map.dispose(); this.tag.material.dispose(); }
    this.color = color; this.upper = f.upper; this.head = f.head; this.arms = f.arms; this.legs = f.legs; this.group.add(f.root); if (item) f.upper.add(item);
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex(this.name, color), transparent: true, depthWrite: false })); this.tag.scale.set(.9, .225, 1); this.tag.renderOrder = 6; this.group.add(this.tag); this.seated = null;
  }
  hold(kind, flavor) { if (this.item) this.upper.remove(this.item); this.item = null; if (kind) { this.item = makeItem(kind, true, flavor); this.item.traverse(o => { o.castShadow = false; }); this.upper.add(this.item); } }
  say(text, big) {
    if (this.bubble) { this.group.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); }
    const b = this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(text, big), transparent: true, depthWrite: false })); b.renderOrder = 6; // over the title card on the screen
    b.scale.set(big ? .6 : 2, big ? .6 : .5, 1); b.position.y = 2.4 + (this.high || 0); this.group.add(b); this.bubbleT = big ? 2.4 : 6;
  }
  /** Finger to the lips. Gives how loud it was: 0, 1 or 2. */
  shush(t) { const n = this.quiet.go(t); this.cheer = 0; this.say(this.quiet.word); this.bubbleT = this.quiet.left + 1; return n; }
  update(dt, t, seat, visible, dark) {
    const g = this.group; g.visible = visible;
    const before = this.pos.clone();
    if (seat) { this.pos.copy(seat.world); this.yaw = seat.yaw; } else {
      if (this.pos.distanceTo(this.to) > 6) this.pos.copy(this.to);
      this.pos.lerp(this.to, 1 - Math.exp(-12 * dt));
      this.yaw += Math.atan2(Math.sin(this.toYaw - this.yaw), Math.cos(this.toYaw - this.yaw)) * (1 - Math.exp(-12 * dt));
    }
    const speed = Math.min(1, Math.hypot(this.pos.x - before.x, this.pos.z - before.z) / Math.max(dt, .001) / 3);
    this.walk = damp(this.walk || 0, seat ? 0 : speed, 10, dt); this.stride += dt * 9 * this.walk;
    const s = Math.sin(this.stride) * .6 * this.walk; this.cheer = Math.max(0, this.cheer - dt);
    g.position.copy(this.pos); g.rotation.y = this.yaw;
    if (seat) g.position.y -= .34;
    if (this.seated !== !!seat) { this.seated = !!seat; this.fig.sit(this.seated); this.high = this.fig.tall; this.tag.position.y = 2.02 + this.high; }
    this.legs.forEach((l, i) => { const k = (i ? s : -s) * this.fig.stride; l.rotation.x = seat ? 1.5 : k; l.lower.rotation.x = seat ? -1.45 : -Math.max(0, -k) * 1.1 - .04; });
    this.arms.forEach((a, i) => { if (this.quiet.k) a.rotation.set(0, 0, i ? .1 : -.1); a.rotation.x = this.cheer ? 2.6 + Math.sin(t * 16 + i * 3) * .3 : seat ? .75 : (i ? -s : s) * .8; a.lower.rotation.x = this.cheer ? .3 : seat ? .75 : .25; });
    // What you hold sits in the right hand, or in the left while there is a sword in the right; it goes to the mouth and gets thrown with the arm.
    this.eat = Math.max(0, this.eat - dt * 1.4); this.fling = Math.max(0, this.fling - dt * 2.2); const bite = Math.sin(this.eat * Math.PI), side = this.armed ? -1 : 1, right = this.arms[this.armed ? 0 : 1];
    this.carry = damp(this.carry || 0, this.item ? 1 : 0, 9, dt);
    if (this.carry > .01 && !this.cheer) { right.rotation.x += (.62 + bite * .5 - right.rotation.x) * this.carry; right.lower.rotation.x += (1.0 + bite * .75 - right.lower.rotation.x) * this.carry; }
    if (this.fling) { const k = Math.sin(this.fling * Math.PI); right.rotation.x = 2.7 * k + (1 - k) * right.rotation.x; right.lower.rotation.x = .4; }
    if (this.item) { this.item.position.set(side * (.225 + this.fig.reach - bite * .17), 1.2 + bite * .33, -.42 + bite * .16); this.item.rotation.set(bite * .5, 0, 0); }
    this.bump = Math.max(0, (this.bump || 0) - dt * 2.5); this.upper.rotation.x = -Math.sin(this.bump * 3.14) * .25; this.armed?.(); shushArm(this, this.quiet, dt);
    this.tag.material.opacity = dark ? .3 : 1;
    if (this.bubble && (this.bubbleT -= dt) < 0) { this.group.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); this.bubble = null; }
    if (this.bubble) this.bubble.position.y = 2.4 + this.high + Math.sin(t * 3) * .02;
  }
  remove() { unweld(this.fig.root, this.item); this.bubble?.material.map.dispose(); this.group.parent?.remove(this.group); this.tag.material.map.dispose(); }
}

const nameTex = (name, color) => canvasTex(512, 128, g => {
  g.font = '700 58px Urbanist, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const w = Math.min(490, g.measureText(name).width + 60);
  g.fillStyle = 'rgba(9,16,48,.82)'; g.beginPath(); g.roundRect(256 - w / 2, 18, w, 92, 20); g.fill();
  g.fillStyle = color; g.fillRect(256 - w / 2 + 24, 96, w - 48, 5); g.fillStyle = '#fff4dc'; g.fillText(name, 256, 62, 440);
});
const bubbleTex = (text, big) => canvasTex(big ? 128 : 1024, big ? 128 : 256, (g, w, h) => {
  g.textAlign = 'center'; g.textBaseline = 'middle';
  if (big) { g.font = '92px sans-serif'; g.fillText(text, 64, 70); return; }
  g.font = '700 50px Urbanist, sans-serif';
  const lines = []; let line = '';
  for (const word of text.split(' ')) { if (g.measureText(line + word).width > 900 && line) { lines.push(line); line = ''; } line += word + ' '; }
  lines.push(line); const show = lines.slice(0, 3), bw = Math.min(1000, Math.max(...show.map(l => g.measureText(l).width)) + 60), bh = show.length * 66 + 34;
  g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.roundRect((w - bw) / 2, h - bh - 6, bw, bh, 26); g.fill();
  g.fillStyle = '#0b1440'; show.forEach((l, i) => g.fillText(l.trim(), w / 2, h - bh + 46 + i * 66, 940));
});
