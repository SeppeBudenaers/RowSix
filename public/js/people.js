// Other visitors: little figures with a name, a colour and paper 3D glasses.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mat, mats, canvasTex, damp } from './kit.js';
import { makeItem } from './items.js';

const lathe = (pts, sx = 1, sz = 1) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 28).scale(sx, 1, sz);
const G = {
  // Jumper with a hem, rounded shoulders and a loose collar.
  body: lathe([[0, -.36], [.17, -.36], [.185, -.34], [.18, -.3], [.195, -.26], [.2, 0], [.215, .18], [.19, .27], [.12, .325], [.075, .345], [.08, .37], [.06, .38], [0, .38]], 1.12, .72),
  neck: new THREE.CylinderGeometry(.052, .06, .14, 18), head: new THREE.SphereGeometry(.125, 32, 24).scale(.9, 1.14, .98), nose: new THREE.SphereGeometry(.017, 12, 10).scale(1, 1.3, 1.2), ear: new THREE.SphereGeometry(.026, 12, 10).scale(.5, 1.2, .8),
  hair: new THREE.SphereGeometry(.137, 32, 18, 0, Math.PI * 2, 0, 1.55).scale(.94, 1.12, 1),
  leg: new THREE.CapsuleGeometry(.074, .32, 6, 16).translate(0, -.2, 0), shin: new THREE.CapsuleGeometry(.069, .32, 6, 16).translate(0, -.19, 0), shoe: new RoundedBoxGeometry(.1, .085, .26, 3, .035).translate(0, -.43, -.05),
  arm: new THREE.CapsuleGeometry(.054, .24, 6, 14).translate(0, -.14, 0), fore: new THREE.CapsuleGeometry(.05, .2, 6, 14).translate(0, -.1, 0), hand: new THREE.SphereGeometry(.045, 14, 12).scale(.8, 1.2, 1).translate(0, -.28, 0),
  lens: new THREE.PlaneGeometry(.092, .056), rim: new RoundedBoxGeometry(.244, .078, .01, 2, .004), side: new THREE.BoxGeometry(.006, .02, .13),
};
const M = { skin: mat(0xd9a884, .8), jeans: mats.upholstery(0x27304a), shoe: mat(0xe8e6e0, .55), white: mat(0xf3efe6, .7), red: new THREE.MeshBasicMaterial({ color: 0xe0303c }), cyan: new THREE.MeshBasicMaterial({ color: 0x27c4e0 }) };
const hair = [0x2a1a12, 0x5b3a1e, 0x14110f, 0xa8763e, 0x8b2f1d].map(c => mat(c, .9));

const KNIT = mats.upholstery(0xffffff);

export class Person {
  constructor(info, scene) {
    Object.assign(this, { id: info.id, name: info.name, color: info.color, zone: info.zone, seat: info.seat });
    const cloth = KNIT.clone(); cloth.color.set(info.color); const g = this.group = new THREE.Group(), up = this.upper = new THREE.Group(), locks = hair[info.id % 5];
    const add = (p, geo, m, x, y, z) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.castShadow = k.receiveShadow = true; p.add(k); return k; };
    const joint = (p, x, y, z) => { const k = new THREE.Group(); k.position.set(x, y, z); p.add(k); return k; };
    add(up, G.body, cloth, 0, 1.12, 0); add(up, G.neck, M.skin, 0, 1.5, 0);
    const h = this.head = joint(up, 0, 1.64, 0);
    add(h, G.head, M.skin, 0, 0, 0); add(h, G.nose, M.skin, 0, -.022, -.124); for (const s of [-1, 1]) add(h, G.ear, M.skin, s * .112, -.005, .005);
    const hr = add(h, G.hair, locks, 0, .014, .014); hr.rotation.x = .42; if (info.id % 2) add(h, G.neck, locks, 0, -.06, .09).scale.set(1.7, 1.5, .8);
    add(h, G.rim, M.white, 0, .016, -.128); for (const s of [-1, 1]) add(h, G.side, M.white, s * .119, .016, -.066);
    const l = add(h, G.lens, M.red, -.056, .016, -.134), r = add(h, G.lens, M.cyan, .056, .016, -.134); l.rotation.y = r.rotation.y = Math.PI;
    this.arms = [-1, 1].map(s => { const a = joint(up, s * .245, 1.37, 0), f = joint(a, 0, -.27, 0); add(a, G.arm, cloth, 0, 0, 0); add(f, G.fore, cloth, 0, 0, 0); add(f, G.hand, M.skin, 0, 0, 0); a.rotation.z = s * .1; a.lower = f; return a; });
    this.legs = [-1, 1].map(s => { const a = joint(g, s * .095, .88, 0), f = joint(a, 0, -.42, 0); add(a, G.leg, M.jeans, 0, 0, 0); add(f, G.shin, M.jeans, 0, 0, 0); add(f, G.shoe, M.shoe, 0, 0, 0); a.lower = f; return a; });
    g.add(up);
    this.tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: nameTex(info.name, info.color), transparent: true, depthWrite: false }));
    this.tag.scale.set(.9, .225, 1); this.tag.position.y = 2.02; g.add(this.tag);
    this.pos = new THREE.Vector3(...info.p); this.to = this.pos.clone(); this.yaw = this.toYaw = info.r; this.stride = 0;
    this.cheer = 0;
    scene.add(g); this.eat = 0; this.fling = 0; this.hold(info.item, info.flavor);
  }
  hold(kind, flavor) { if (this.item) this.upper.remove(this.item); this.item = null; if (kind) { this.item = makeItem(kind, true, flavor); this.item.traverse(o => { o.castShadow = false; }); this.upper.add(this.item); } }
  say(text, big) {
    if (this.bubble) { this.group.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); }
    const b = this.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(text, big), transparent: true, depthWrite: false }));
    b.scale.set(big ? .6 : 2, big ? .6 : .5, 1); b.position.y = 2.4; this.group.add(b); this.bubbleT = big ? 2.4 : 6;
  }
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
    this.legs.forEach((l, i) => { const k = i ? s : -s; l.rotation.x = seat ? 1.5 : k; l.lower.rotation.x = seat ? -1.45 : -Math.max(0, -k) * 1.1 - .04; });
    this.arms.forEach((a, i) => { a.rotation.x = this.cheer ? 2.6 + Math.sin(t * 16 + i * 3) * .3 : seat ? .75 : (i ? -s : s) * .8; a.lower.rotation.x = this.cheer ? .3 : seat ? .75 : .25; });
    // What you hold sits in the right hand; it goes to the mouth and gets thrown with the arm.
    this.eat = Math.max(0, this.eat - dt * 1.4); this.fling = Math.max(0, this.fling - dt * 2.2); const bite = Math.sin(this.eat * Math.PI), right = this.arms[1];
    this.carry = damp(this.carry || 0, this.item ? 1 : 0, 9, dt);
    if (this.carry > .01 && !this.cheer) { right.rotation.x += (.62 + bite * .5 - right.rotation.x) * this.carry; right.lower.rotation.x += (1.0 + bite * .75 - right.lower.rotation.x) * this.carry; }
    if (this.fling) { const k = Math.sin(this.fling * Math.PI); right.rotation.x = 2.7 * k + (1 - k) * right.rotation.x; right.lower.rotation.x = .4; }
    if (this.item) { this.item.position.set(.225 - bite * .17, 1.2 + bite * .33, -.42 + bite * .16); this.item.rotation.set(bite * .5, 0, 0); }
    this.bump = Math.max(0, (this.bump || 0) - dt * 2.5); this.upper.rotation.x = -Math.sin(this.bump * 3.14) * .25;
    this.tag.material.opacity = dark ? .3 : 1;
    if (this.bubble && (this.bubbleT -= dt) < 0) { this.group.remove(this.bubble); this.bubble.material.map.dispose(); this.bubble.material.dispose(); this.bubble = null; }
    if (this.bubble) this.bubble.position.y = 2.4 + Math.sin(t * 3) * .02;
  }
  remove() { this.group.parent?.remove(this.group); this.tag.material.map.dispose(); }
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
