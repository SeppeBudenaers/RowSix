// Props from films you know, behind glass, and the notices that hang around any real cinema.
import * as THREE from 'three';
import { Builder, mat, mats, neon, textTex, canvasTex, plane, halo, cushion } from './kit.js';
import { lamp } from './lamps.js';

const lathe = (pts, n = 40) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), n);
const gold = mat(0xe0a526, .18, 1);
/** Each prop is built around the top of its stand; it may return something to do every frame. */
const PROPS = {
  top: ['The spinning top', 'It has been spinning since 2010. Please do not ask.', g => {
    const t = new THREE.Mesh(lathe([[0, 0], [.012, .02], [.02, .045], [.085, .075], [.095, .09], [.07, .105], [.018, .118], [.011, .135], [.011, .2], [.015, .208], [0, .212]]), mats.metal(0xa9acb3, .2)); t.scale.setScalar(1.25); t.position.y = .004; g.add(t);
    return time => { t.rotation.set(Math.sin(time * 7) * .035, time * 21, Math.cos(time * 7) * .035); };
  }],
  door: ['The door', 'Fits two. Everybody has checked.', g => {
    const b = new Builder(g), wood = mats.wood(0x7a4a28), ice = mat(0xbfe2f2, .12, .1); b.geo(mat(0x0a3350, .08, .35), new THREE.CylinderGeometry(.36, .36, .03, 60), 0, .015, 0); b.flush();
    const d = new THREE.Group(), k = new Builder(d); k.box(wood, .5, .03, .27, 0, 0, 0, { round: .006 }); for (const x of [-.155, 0, .155]) for (const z of [-.06, .06]) k.box(wood, .115, .012, .085, x, .027, z, { round: .004 }); k.geo(gold, new THREE.SphereGeometry(.012, 14, 10), .215, .045, 0); k.flush(); d.position.y = .045; g.add(d);
    for (const [x, z, s] of [[-.27, .14, .05], [.24, -.17, .06], [.05, .25, .035]]) { const i = new THREE.Mesh(new THREE.DodecahedronGeometry(s), ice); i.position.set(x, .035, z); g.add(i); }
    return time => { d.rotation.set(Math.sin(time * .9) * .03, .25 + Math.sin(time * .2) * .06, Math.cos(time * .7) * .035); d.position.y = .045 + Math.sin(time * 1.1) * .006; };
  }],
  case: ['The briefcase', 'Nobody who looked inside will say what it is.', g => {
    const leather = mats.leather(0x17130f), b = new Builder(g); b.box(leather, .5, .1, .34, 0, 0, .02, { round: .012 }).box(neon(0xffb52a, 5), .44, .008, .28, 0, .098, .02).box(gold, .05, .03, .01, -.15, .06, .193).box(gold, .05, .03, .01, .15, .06, .193); b.geo(leather, new THREE.TorusGeometry(.05, .01, 10, 24, Math.PI), 0, .05, .19, Math.PI / 2);
    b.box(leather, .5, .06, .34, 0, .19, -.225, { rx: -1.15, round: .012 }); b.flush(); const h = halo(0xffb84a, .9, .5); h.position.set(0, .2, 0); g.add(h); return time => { h.material.opacity = .42 + .1 * Math.sin(time * 2.3) * Math.sin(time * 1.7); };
  }],
  ring: ['One ring', 'Please do not put it on. We had a whole thing about it.', g => {
    const b = new Builder(g); b.geo(mat(0x3b3029, .95), new THREE.SphereGeometry(.3, 40, 16, 0, 6.3, 0, 1.2).scale(1, .22, 1), 0, -.02, 0); b.flush(); const r = new THREE.Mesh(new THREE.TorusGeometry(.085, .017, 24, 80).scale(1, 1, 1.9), gold); r.position.y = .26; g.add(r); return time => { r.rotation.set(.35, time * .6, 0); r.position.y = .26 + Math.sin(time) * .015; };
  }],
  ball: ['Our best employee', 'Four years on an island. Never late once.', g => {
    const skin = canvasTex(1024, 512, (c, w, h) => { c.fillStyle = '#efe9dc'; c.fillRect(0, 0, w, h); c.strokeStyle = '#c9c0ad'; c.lineWidth = 5; for (let i = 0; i < 6; i++) { c.beginPath(); c.moveTo(i * w / 6, 0); c.bezierCurveTo(i * w / 6 + 70, h * .3, i * w / 6 - 70, h * .7, i * w / 6, h); c.stroke(); } for (const y of [.33, .66]) { c.beginPath(); c.moveTo(0, h * y); c.bezierCurveTo(w * .3, h * (y - .12), w * .7, h * (y + .12), w, h * y); c.stroke(); }
      c.fillStyle = '#9c1f17'; c.beginPath(); c.ellipse(256, 262, 82, 88, .1, 0, 7); c.fill(); for (let i = 0; i < 4; i++) { c.save(); c.translate(256 + (i - 1.5) * 42, 178); c.rotate((i - 1.5) * .17); c.beginPath(); c.ellipse(0, -48, 17, 62, 0, 0, 7); c.fill(); c.restore(); } c.save(); c.translate(172, 250); c.rotate(-1); c.beginPath(); c.ellipse(0, -30, 18, 48, 0, 0, 7); c.fill(); c.restore(); c.fillStyle = '#efe9dc'; for (const x of [226, 288]) { c.beginPath(); c.ellipse(x, 246, 13, 17, 0, 0, 7); c.fill(); } c.beginPath(); c.moveTo(257, 268); c.lineTo(247, 286); c.lineTo(267, 286); c.fill(); c.lineWidth = 9; c.strokeStyle = '#efe9dc'; c.beginPath(); c.arc(257, 290, 30, .35, 2.8); c.stroke(); });
    const b = new THREE.Mesh(new THREE.SphereGeometry(.17, 48, 32), new THREE.MeshStandardMaterial({ map: skin, roughness: .7 })); b.position.y = .19; b.rotation.y = 0; g.add(b); const s = new Builder(g); s.geo(mat(0xb89a68, 1), new THREE.CylinderGeometry(.34, .37, .03, 40), 0, .015, 0); for (let i = 0; i < 9; i++) s.geo(mat(0x6d5a2c, 1), new THREE.CylinderGeometry(.003, .006, .16, 5), Math.sin(i) * .03, .39, Math.cos(i * 2) * .03, Math.cos(i * 2) * .5, 0, -Math.sin(i * 1.7) * .5); s.flush(); return time => { b.rotation.y = Math.sin(time * .35) * .2; };
  }],
  pills: ['Red or blue', 'They are both strawberry. That is the twist.', g => {
    const b = new Builder(g), glove = mat(0x121214, .35); for (const s of [-1, 1]) { b.geo(glove, cushion(.2, .05, .22, .024, .012), s * .15, .05, .02, 0, s * -.12); for (let i = 0; i < 4; i++) b.geo(glove, new THREE.CapsuleGeometry(.021, .1, 6, 12), s * .15 + (i - 1.5) * .047, .062, .165 - Math.abs(i - 1.6) * .012, 1.42); b.geo(glove, new THREE.CapsuleGeometry(.023, .08, 6, 12), s * .15 + s * .125, .065, .05, 1.2, s * .8); b.geo(glove, new THREE.CylinderGeometry(.075, .09, .1, 24), s * .15, .045, -.13, Math.PI / 2); b.geo(s < 0 ? mat(0xe01020, .08) : mat(0x1463e8, .08), new THREE.CapsuleGeometry(.021, .05, 10, 20), s * .15, .112, .03, 0, .5, Math.PI / 2); } b.flush();
  }],
};

/** Six glass cases. Returns what has to move every frame. */
export function museum(room, group, b, spots, lens) {
  const base = mat(0x14161c, .32, .2), glass = new THREE.MeshStandardMaterial({ color: 0xe6f1f8, transparent: true, opacity: .07, roughness: .02, metalness: .2, depthWrite: false }), edge = mat(0xd09a45, .24, 1), felt = mats.velvet(0x182456), moving = [];
  spots.forEach(([kind, x, z, face]) => {
    const [name, text, make] = PROPS[kind], g = new THREE.Group(); g.position.set(x, 1.0, z); g.rotation.y = face; group.add(g);
    b.box(base, .92, .92, .92, x, .04, z, { ry: face }).box(edge, .98, .04, .98, x, 0, z, { ry: face }).box(edge, .98, .035, .98, x, .96, z, { ry: face }).box(felt, .84, .01, .84, x, .99, z, { ry: face }).box(glass, .9, .72, .9, x, .996, z, { ry: face }).box(edge, .94, .03, .94, x, 1.715, z, { ry: face }).box(lens, .5, .012, .5, x, 1.703, z, { ry: face });
    const c = Math.cos(face), s = Math.sin(face); for (const [px, pz] of [[-.45, -.45], [.45, -.45], [-.45, .45], [.45, .45]]) b.box(edge, .018, .73, .018, x + px * c + pz * s, .99, z - px * s + pz * c, { ry: face });
    const label = new THREE.MeshStandardMaterial({ map: canvasTex(900, 300, (q, w, h) => { q.fillStyle = '#c99a45'; q.fillRect(0, 0, w, h); q.fillStyle = '#c99a45'; q.strokeStyle = '#3a2508'; q.lineWidth = 6; q.strokeRect(16, 16, w - 32, h - 32); q.fillStyle = '#241603'; q.textAlign = 'center'; q.font = '900 92px Urbanist'; q.fillText(name, w / 2, 134, 820); q.font = '700 42px Urbanist'; q.fillText(text, w / 2, 216, 830); }), roughness: .35, metalness: .35 }), p = plane(label, .72, .24, 0, -.24, .4625); g.add(p);
    const move = make(g); g.traverse(o => { o.castShadow = false; }); if (move) moving.push(move); b.solid(x - .48, x + .48, z - .48, z + .48, 0, 1.75);
    room.lamps.push(lamp(x, 1.69, z, 0xfff0d6, 1.5, { reach: 2.4 })); room.interact.push({ x, y: 1.25, z, box: [.9, .9, .9], reach: 2.4, label: () => name, act: q => q.say(text) });
  });
  return t => { for (const m of moving) m(t); };
}

/** A framed notice on the wall. */
export function notice(group, steel, x, y, z, ry, w, h, lines, { bg = '#fffdf6', ink = '#14204f' } = {}) {
  const map = canvasTex(Math.round(w * 1000), Math.round(h * 1000), (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.textAlign = 'center'; g.textBaseline = 'middle'; const total = lines.reduce((a, l) => a + l[1] * 1.2, 0); let at = (H - total) / 2; for (const [t, size, color] of lines) { g.fillStyle = color || ink; g.font = `900 ${size}px Urbanist`; g.fillText(t, W / 2, at + size * .6, W * .9); at += size * 1.2; } });
  const g = new THREE.Group(), b = new Builder(g); b.box(steel, w + .05, h + .05, .024, 0, -h / 2 - .025, .012, { round: .006 }); b.flush(); g.add(plane(new THREE.MeshStandardMaterial({ map, roughness: .6, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .1 }), w, h, 0, 0, .0265)); g.position.set(x, y, z); g.rotation.y = ry; group.add(g); return g;
}
export const neonWords = (group, text, font, color, w, h, x, y, z, ry) => { const m = new THREE.MeshBasicMaterial({ map: textTex(text, font, '#ffffff', { w: 2048, h: 2048 * h / w | 0 }), transparent: true, depthWrite: false }); m.color.setHex(color).multiplyScalar(3.6); group.add(plane(m, w, h, x, y, z, ry)); };
