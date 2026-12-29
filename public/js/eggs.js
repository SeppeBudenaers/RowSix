// The secrets of the building. Everybody sees them at the same moment: what somebody sets off travels as a prop or as a
// line in the chat, and what comes by itself goes by the clock that all visitors share.
import * as THREE from 'three';
import { Builder, mat, mats, neon, glowMat, canvasTex, textTex, plane, instanced, cushion, clamp, damp, GLOW, holeMat } from './kit.js';
import { lamp } from './lamps.js';
import { MOON, GAP } from './lobby.js';
import { dancer } from './posters.js';
import { bookshelf } from './bookshelf.js';
import { vault } from './vault.js';

// Rick Astley's own channel. It stops after the first chorus.
const RICK = 'dQw4w9WgXcQ', RICK_FOR = 62;
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t), CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
export const STAR_CODE = '3825'; // what DUCK spells on a phone
const BLADES = [0x3d8bff, 0x37e05a, 0xb14dff, 0xff3a30], STAY = { snap: 60, wrath: 25, code: 30, year: 60, duo: 60, dance: 17 };
/** What comes by itself: every so many seconds, from this moment on, for this long. */
const ROUNDS = { ring: [110, 20, 14], fin: [260, 90, 34], bike: [230, 200, 15], ghost: [240, 60, 45], quiet: [1200, 60, 45] };

const flat = s => s.normalize('NFKD').toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/(.)\1{2,}/g, '$1$1');
const WORDS = { snap: /\bsnapp?\b/, banana: /\bban+an+a+s?\b/, father: /\b(i'? ?a?m|ik ben|je suis) (your|je|jouw|ton) (father|dad|vader|pere)\b/ };

/** `w` is the world: scene, camera, rooms, foyer, me, people, keys, sfx, note, toss, now, found, prop, and a few things to do. */
export function eggs(w) {
  const { rooms, foyer, me, people, camera, sfx, post } = w, F = post.finalMat.uniforms, until = {}, E = { skew: 0 }, hidden = [];
  const left = k => Math.max(0, (until[k] || 0) - performance.now() / 1000), start = k => { until[k] = performance.now() / 1000 + STAY[k]; }, here = z => me.zone === z;
  const secret = (parent, o) => { o.visible = false; parent.add(o); hidden.push(o); return o; }, at = (o, r) => r.group.worldToLocal(o.clone());
  /** Seconds into a round, or -1 between two of them. */
  const round = k => { const [every, first, long] = ROUNDS[k], t = ((w.now() + E.skew - first) % every + every) % every; return t < long ? t : -1; };
  const sees = (p, reach, k = .8) => { const d = p.clone().sub(camera.position), l = d.length(); return l < reach && d.divideScalar(l).dot(camera.getWorldDirection(V(0, 0, 0))) > k; };

  /* ---------------------------------------------------------------- Snap: half of everything turns to dust */
  const dustMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: { value: 0 } }, vertexShader: 'attribute vec3 go; attribute float born; attribute vec3 tint; uniform float t; varying vec3 c; varying float a; void main(){ float k = max(0.,t-born); vec3 p = position+go*k+vec3(sin(k*3.+position.y*5.)*.12*k,.12*k*k,0.); c = tint; a = step(born,t)*smoothstep(2.6,.4,k); vec4 m = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; gl_PointSize = min(9.,26./-m.z)*(1.-k*.2); }', fragmentShader: 'varying vec3 c; varying float a; void main(){ if (a < .01 || length(gl_PointCoord-.5) > .5) discard; gl_FragColor = vec4(c,a); }' });
  let dust = null, gone = 0;
  const targets = [...foyer.plants.filter((_, i) => i % 2 === 0).map(m => [m, 0x2f5a34]), ...foyer.pictures.filter((_, i) => i % 2).map(m => [m, 0xb5905e])];
  for (const [m] of targets) {
    // Crumble in small pieces: the triangles are put in a random order, and drawn up to a point.
    if (m.geometry.parameters) { const { width, height } = m.geometry.parameters; m.geometry = new THREE.PlaneGeometry(width, height, 16, 24); }
    const g = m.geometry = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, n = g.attributes.position.count / 3, order = [...Array(n).keys()].map(i => [Math.sin(i * 91.7) * 1000 % 1, i]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
    for (const [k, a] of Object.entries(g.attributes)) { const s = a.itemSize * 3, out = new a.array.constructor(a.array.length); order.forEach((from, to) => out.set(a.array.subarray(from * s, from * s + s), to * s)); g.setAttribute(k, new THREE.BufferAttribute(out, a.itemSize)); } m.userData.n = n * 3;
  }
  const piles = [...foyer.piles, ...(rooms.drivein.trees || [])].map(m => [m, m.count]);
  function crumble(k) {
    if (k === gone) return; gone = k; for (const [m] of targets) m.geometry.setDrawRange(0, Math.floor(m.userData.n / 3 * (1 - k)) * 3); for (const [m, n] of piles) m.count = Math.round(n * (1 - k / 2));
  }
  function snap() {
    if (left('snap')) return; start('snap'); sfx.play('snap'); setTimeout(() => sfx.play('dust'), 500);
    const p = [], go = [], born = [], tint = [], c = new THREE.Color(), q = V(0, 0, 0); foyer.group.updateMatrixWorld(true);
    for (const [m, color] of targets) { const a = m.geometry.attributes.position; for (let i = 0; i < 260; i++) { q.fromBufferAttribute(a, Math.floor(i / 260 * a.count)).applyMatrix4(m.matrixWorld); p.push(q.x, q.y, q.z); go.push((Math.random() - .3) * .5, .1 + Math.random() * .3, (Math.random() - .2) * .5); born.push((1 - i / 260) * 2.4); c.setHex(color).offsetHSL(0, 0, (Math.random() - .5) * .25); tint.push(c.r, c.g, c.b); } }
    if (dust) { dust.parent.remove(dust); dust.geometry.dispose(); } const g = new THREE.BufferGeometry(); for (const [k, l, n] of [['position', p, 3], ['go', go, 3], ['born', born, 1], ['tint', tint, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(l, n));
    dust = new THREE.Points(g, dustMat); dust.frustumCulled = false; foyer.group.add(dust);
    const T = w.toss(); for (const P of [...Object.values(T.pools), T.rain]) P?.bits.forEach((b, i) => { if (b && i % 2) { if (b.life) b.life = Math.min(b.life, .4 + Math.random() * 2); else b.end = Math.min(b.end, Math.max(b.t, b.T || 0) + Math.random() * 2); b.lies = false; } });
    w.note('Half of everything is gone. Perfectly fair. It is back in a minute.');
  }

  /* ---------------------------------------------------------------- Barry, who loves popcorn */
  const barry = secret(w.scene, new THREE.Group()), legs = [], arms = []; {
    const peel = mat(0xffcf2e, .5), tip = mat(0x4a3216, .8), black = mat(0x0c0c10, .15), shoe = mat(0xe23b5a, .5), sack = mats.upholstery(0xd8c49a), b = new Builder(barry), body = new THREE.CapsuleGeometry(.19, .62, 14, 28), p = body.attributes.position;
    for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 1 - .45 * Math.abs(y / .5) ** 2.4; p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k + y * y * .42 - .05); } body.computeVertexNormals();
    b.geo(peel, body, 0, .82, 0).geo(tip, new THREE.CylinderGeometry(.03, .055, .12, 12), 0, 1.36, .115, .5).geo(tip, new THREE.SphereGeometry(.05, 12, 8), 0, .345, .035);
    for (const s of [-1, 1]) b.geo(black, new THREE.CylinderGeometry(.075, .075, .02, 24).rotateX(Math.PI / 2), s * .085, 1.02, -.175); b.box(black, .2, .018, .015, 0, 1.03, -.18).geo(black, new THREE.TorusGeometry(.075, .011, 8, 20, Math.PI).rotateZ(Math.PI), 0, .87, -.205);
    b.geo(sack, new THREE.SphereGeometry(.24, 24, 18), 0, .92, .33, 0, 0, 0, [1, 1.1, .9]).geo(sack, new THREE.CylinderGeometry(.12, .07, .12, 20), 0, 1.2, .33); b.flush();
    const corn = instanced(new THREE.SphereGeometry(.035, 8, 6), mat(0xfff0cf, .9), Array.from({ length: 26 }, (_, i) => ({ x: Math.cos(i * 2.4) * .1 * Math.sqrt(i / 26), y: 1.27 + .04 * Math.sin(i * 5), z: .33 + Math.sin(i * 2.4) * .1 * Math.sqrt(i / 26) }))); barry.add(corn);
    for (const s of [-1, 1]) for (const [list, x, y, len, end] of [[legs, .08, .4, .32, 1], [arms, .17, .86, .26, 0]]) { const g = new THREE.Group(), k = new Builder(g); g.position.set(s * x, y, 0); k.geo(tip, new THREE.CylinderGeometry(.018, .018, len, 10), 0, -len / 2, 0); if (end) k.geo(shoe, new THREE.SphereGeometry(.07, 18, 12), 0, -len - .02, -.03, 0, 0, 0, [.8, .55, 1.5]); else k.geo(mat(0xffffff, .5), new THREE.SphereGeometry(.045, 14, 10), 0, -len, 0); k.flush(); barry.add(g); list.push(g); }
  }
  let raid = null; const DASH = 11;
  /** A free lane through a room: the straight line with the least furniture on it, there and back. */
  function lane(r) {
    if (r === foyer) return [[-17.2, -.55], [17.2, -.55]]; let best = null;
    for (const k of [0, .5, -.5, .94, -.94]) { const x = k * (r.W / 2 - .3), hits = r.colliders.filter(c => x > c.x0 - .2 && x < c.x1 + .2 && c.z0 > -r.D + 3 && c.z1 < -.6 && c.y1 - c.y0 < 5).length; if (!best || hits < best[1]) best = [x, hits]; }
    return [[best[0], -.9], [best[0], -(r.D - 4.5)], [best[0], -.9]];
  }
  function banana(zone) {
    if (raid) return; const r = rooms[zone]; raid = { zone, r, t: 0, path: lane(r), drop: 0 }; if (!here(zone)) return; sfx.play('patter'); setTimeout(() => { if (here(zone)) w.note('Hey! That was our popcorn!', 'Barry'); }, 2600);
  }
  function runBarry(dt, t) {
    if (!raid) { barry.visible = false; return; } raid.t += dt; const k = raid.t / DASH, { path, r } = raid; if (k >= 1) { if (here(raid.zone)) w.found('banana'); raid = null; barry.visible = false; return; }
    const n = path.length - 1, i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i, [ax, az] = path[i], [bx, bz] = path[i + 1], wig = Math.sin(raid.t * 2.6) * .18, along = az === bz, x = ax + (bx - ax) * f + (along ? 0 : wig), z = az + (bz - az) * f + (along ? wig : 0);
    const p = r.group.localToWorld(V(x, r.floor(x, z), z)), step = Math.sin(raid.t * 21); barry.visible = here(raid.zone); barry.position.copy(p); barry.position.y += Math.abs(step) * .07; barry.rotation.set(-.12, Math.atan2(-(bx - ax), -(bz - az)) + r.group.rotation.y, step * .09); barry.scale.setScalar(Math.min(1, raid.t * 4, (DASH - raid.t) * 4));
    legs.forEach((l, j) => { l.rotation.x = (j ? step : -step) * 1.1; }); arms.forEach((l, j) => { l.rotation.x = 2.7 + (j ? step : -step) * .3; l.rotation.z = (j ? 1 : -1) * .5; });
    if (!barry.visible) return; raid.drop += dt * 16; const T = w.toss(); while (raid.drop > 1) { raid.drop--; T.bit('corn', p.clone().add(V(0, 1.2, 0)), V((Math.random() - .5) * 1.6, 1.4 + Math.random(), (Math.random() - .5) * 1.6)); }
    if (!raid.mine && me.held === 'popcorn' && p.distanceTo(me.pos) < 2.4) { raid.mine = true; w.spill(.35); w.note('Barry took most of your popcorn.'); }
  }

  /* ---------------------------------------------------------------- Swords of light */
  const hilt = mats.metal(0x9aa0aa, .3), grip = mat(0x14151a, .6), blades = BLADES.map(c => [glowMat(c, 1), new THREE.MeshBasicMaterial({ color: c, ...GLOW, opacity: .4 })]); blades.forEach(([m], i) => m.color.setHex(BLADES[i]).lerp(new THREE.Color(1, 1, 1), .45).multiplyScalar(5));
  function saber(i) { const g = new THREE.Group(), b = new Builder(g); b.cyl(hilt, .019, .022, .24, 0, -.12, 0, { seg: 18 }); for (const y of [-.09, -.06, -.03]) b.cyl(grip, .0235, .0235, .016, 0, y, 0, { seg: 18 }); b.flush(false); const blade = new THREE.Group(); blade.position.y = .12; blade.add(new THREE.Mesh(new THREE.CapsuleGeometry(.012, .86, 6, 12).translate(0, .44, 0), blades[i][0]), new THREE.Mesh(new THREE.CapsuleGeometry(.034, .88, 6, 14).translate(0, .44, 0), blades[i][1])); g.add(blade); g.userData.blade = blade; return g; }
  const mine = E.mine = new THREE.Group(), own = BLADES.map((_, i) => { const s = saber(i); mine.add(s); return s; }), theirs = new Map(); let swing = 0, lit = 0, villain = null; mine.visible = false; camera.add(mine);
  const shade = id => id === villain ? 3 : Math.abs(id || 0) % 3;
  function father(id) { villain = id; const fresh = !left('wrath'); start('wrath'); if (fresh) sfx.play('ignite'); w.found('father'); }
  addEventListener('mousedown', () => { if (mine.visible && !me.held && swing <= 0) { swing = 1; sfx.play('swish'); } });
  function swords(dt, t) {
    const on = left('wrath') > 0; lit = damp(lit, on ? 1 : 0, on ? 5 : 9, dt); if (lit < .01) lit = 0; for (const r of Object.values(rooms)) r.wrath = here(r.name) || r === foyer ? lit * (.9 + .1 * Math.sin(t * 2.2)) : 0;
    mine.visible = lit > 0 && !w.filled(); swing = Math.max(0, swing - dt * 2.6); const s = Math.sin(swing * Math.PI), c = shade(w.id()); own.forEach((o, i) => { o.visible = i === c; o.userData.blade.scale.set(1, Math.max(.01, lit), 1); });
    mine.position.set(-.3 + s * .3 + Math.cos(me.bob) * .008, -.3 + s * .06 + Math.sin(t * 1.4) * .003, -.62); mine.rotation.set(-.35 - s * 1.1, 0, -.28 - s * .9);
    for (const p of people.values()) { let g = theirs.get(p); if (!lit) { if (g) { g.parent?.remove(g); theirs.delete(p); } continue; } const k = shade(p.id); if (g && g.userData.k !== k) { g.parent?.remove(g); g = null; } if (!g) { g = saber(k); g.userData.k = k; theirs.set(p, g); } if (g.parent !== p.upper) p.upper.add(g); g.userData.blade.scale.set(1, Math.max(.01, lit), 1); g.position.set(-.26 - (p.fig?.reach || 0), 1.18, -.4); g.rotation.set(-.35 + Math.sin(t * 1.7 + p.id) * .12, 0, .2); const a = p.arms[0]; a.rotation.x = .62; a.lower.rotation.x = 1; }
    for (const p of theirs.keys()) if (!people.has(p.id)) theirs.delete(p);
  }

  /* ---------------------------------------------------------------- The telephone on the column, and two pills */
  const phone = new THREE.Group(), horn = new THREE.Group(), tray = secret(phone, new THREE.Group()), PX = 12.6 - .4, PZ = 2.6; phone.position.set(PX, 0, PZ); phone.rotation.y = -Math.PI / 2; foyer.group.add(phone); {
    const b = new Builder(phone), black = mat(0x101116, .3, .3), steel = mats.metal(0xaab0b8, .3), dark = mat(0x050507, .5); b.box(black, .4, .62, .12, 0, 1.28, .0, { round: .02 }).box(steel, .34, .5, .02, 0, 1.34, .062, { round: .008 }).box(dark, .11, .012, .012, .07, 1.77, .078).box(dark, .09, .06, .03, .07, 1.38, .072);
    for (let i = 0; i < 12; i++) b.box(steel, .032, .026, .012, .025 + i % 3 * .045, 1.63 - Math.floor(i / 3) * .042, .076, { round: .004 }); b.box(dark, .15, .19, .006, .07, 1.49, .073).box(steel, .05, .02, .05, -.11, 1.72, .085).box(steel, .05, .02, .05, -.11, 1.45, .085);
    const s = plane(new THREE.MeshBasicMaterial({ map: textTex('TELEPHONE', '900 90px Urbanist', '#ffffff', { w: 512, h: 110, bg: '#143a8c' }) }), .4, .086, 0, 1.965, .062); phone.add(s); b.box(black, .42, .1, .1, 0, 1.915, .0); b.flush();
    const h = new Builder(horn), hard = mat(0x17181d, .35); h.geo(hard, new THREE.CapsuleGeometry(.02, .17, 6, 14), 0, 0, .012); for (const y of [-.1, .1]) h.geo(hard, new THREE.CylinderGeometry(.034, .03, .045, 20).rotateX(Math.PI / 2), 0, y, -.004); h.flush(); horn.position.set(-.11, 1.6, .115); phone.add(horn);
    const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-.11, 1.5, .11), V(-.16, 1.3, .14), V(-.08, 1.18, .13), V(-.02, 1.3, .07)]), 30, .007, 8), steel); phone.add(c);
    const k = new Builder(tray); k.box(steel, .5, .02, .2, 0, 1.1, .16, { round: .006 }); k.flush(); for (const [s2, col] of [[-1, 0xff1a1a], [1, 0x1f5cff]]) { const m = mat(col, .15, 0, { emissive: col, emissiveIntensity: 1.1 }), pill = new THREE.Mesh(new THREE.CapsuleGeometry(.024, .05, 8, 18), m); pill.position.set(s2 * .15, 1.15, .17); pill.rotation.z = 1.2; tray.add(pill); }
  }
  let offer = 0, answered = -99, rang = 0; const clockS = () => performance.now() / 1000;
  const onPhone = (x, y, z) => ({ x: PX - z, y, z: PZ + x });
  foyer.interact.push({ ...onPhone(0, 1.55, .1), box: [.2, .5, .4], reach: 2.4, label: () => clockS() < offer ? null : round('ring') >= 0 && clockS() - answered > 20 ? 'Answer the phone' : 'Pick up the phone', act: a => {
    if (round('ring') < 0 || clockS() - answered < 20) { a.sound('line'); a.say('Only a dial tone. It rings when it wants to.'); return; }
    answered = clockS(); offer = answered + 25; a.sound('drop'); w.note('You have questions. I have two pills. Blue: you go and sit down, and it was all a film. Red: I show you what this place is made of.', 'The phone'); } });
  for (const [s, color] of [[-1, 'red'], [1, 'blue']]) foyer.interact.push({ ...onPhone(s * .15, 1.15, .17), reach: 2.4, label: () => clockS() < offer ? `Take the ${color} pill` : null, act: a => { offer = 0; a.sound('gulp'); if (color === 'red') { a.prop('pill:red'); w.found('pill'); } else { blink = 1; w.note('You feel like sitting down. The film is about to start, probably.'); } } });
  let blink = 0; foyer.props.pill = () => { start('code'); };

  /* ---------------------------------------------------------------- Something under the floor */
  const fin = secret(foyer.group, new THREE.Group()), rings = []; {
    const s = new THREE.Shape(); s.moveTo(-.42, 0); s.quadraticCurveTo(-.16, .5, .3, .66); s.quadraticCurveTo(.16, .3, .34, 0); const g = new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 4, curveSegments: 20 }).translate(0, -.03, -.015).rotateY(-Math.PI / 2); fin.add(new THREE.Mesh(g, mat(0x46525d, .28, .1))); fin.children[0].castShadow = true;
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x05080c, transparent: true, opacity: .45, depthWrite: false })); shadow.scale.set(.42, 1, 1.5); shadow.position.set(0, .019, .3); fin.add(shadow);
    for (let i = 0; i < 9; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(.86, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0, depthWrite: false })); m.position.y = .021; m.userData.t = i / 9; secret(foyer.group, m); rings.push(m); }
  }
  let swam = false, bit = 0, looked = 0;
  function shark(dt) {
    const t = here('lobby') ? round('fin') : -1; if (t < 0) { if (swam) { swam = false; fin.visible = false; for (const m of rings) m.visible = false; sfx.music(null); } return; }
    if (!swam) { swam = true; looked = 0; bit = 0; if (!left('dance') && !E.clip) sfx.music('deep'); } const up = clamp(Math.min((t - 7) / 3, (33 - t) / 2)), a = -t * .52 + 1, x = Math.cos(a) * 5.1, z = 1 + Math.sin(a) * 4.45;
    fin.visible = up > 0; fin.position.set(x, -.75 * (1 - ease(up)), z); fin.children[1].position.y = .019 + .75 * (1 - ease(up)); fin.children[1].material.opacity = .45 * up; fin.rotation.y = Math.atan2(-Math.sin(a) * -5.1, -Math.cos(a) * 4.45 * -1) + Math.sin(t * 5) * .09 + Math.PI;
    for (const m of rings) { m.userData.t += dt / 1.8; if (m.userData.t > 1) { m.userData.t -= 1; m.position.x = x; m.position.z = z; } m.visible = up > 0; const k = m.userData.t; m.scale.set(.2 + k * 1.1, 1, .2 + k * 1.1); m.material.opacity = (1 - k) * .3 * up; }
    if (up > .5 && sees(V(x, .4, z), 14, .75)) { looked += dt; if (looked > 1.2) w.found('shark'); } bit -= dt; if (up > .9 && bit < 0 && Math.hypot(me.pos.x - x, me.pos.z - z) < .9 && me.pos.y < .4 && !me.seat) { bit = 6; sfx.play('boom', .4); w.kick(); w.note('It took a bite. Out of your shoe, luckily.'); }
  }

  /* ---------------------------------------------------------------- A bike in front of the moon */
  const bike = secret(foyer.outside, plane(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 384, g => {
    g.strokeStyle = g.fillStyle = '#05060a'; g.lineCap = g.lineJoin = 'round'; const wheel = (x, y) => { g.lineWidth = 9; g.beginPath(); g.arc(x, y, 66, 0, 7); g.stroke(); g.lineWidth = 2; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(i * .7) * 62, y + Math.sin(i * .7) * 62); g.stroke(); } }, l = (n, ...p) => { g.lineWidth = n; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
    wheel(120, 292); wheel(370, 292); l(11, [120, 292], [205, 292], [330, 200], [185, 208], [120, 292]); l(11, [205, 292], [178, 180]); l(11, [370, 292], [322, 170], [296, 152]); l(12, [150, 178], [206, 178]); // frame, bars and saddle
    l(30, [184, 164], [222, 88]); l(16, [216, 104], [262, 140], [300, 154]); l(20, [184, 168], [250, 196], [214, 268]); l(14, [214, 268], [238, 274]); g.beginPath(); g.arc(236, 50, 27, 0, 7); g.fill(); g.fillRect(232, 34, 44, 11); // the rider, with a cap
    g.beginPath(); g.moveTo(340, 122); g.lineTo(424, 122); g.lineTo(410, 190); g.lineTo(354, 190); g.fill(); for (const [x, y] of [[352, 116], [372, 104], [392, 110], [411, 116], [383, 92]]) { g.beginPath(); g.arc(x, y, 14, 0, 7); g.fill(); } // the basket is full of popcorn
  }) }), 5.6, 4.2, 0, 0, 0)); bike.material.color.setScalar(.6); bike.renderOrder = -5; const side = V(0, 1, 0).cross(MOON).normalize();
  function ride(dt) {
    const t = here('lobby') ? round('bike') : -1; bike.visible = t >= 0; if (t < 0) { ride.seen = 0; return; } const k = (t / 15 - .5) * 2, p = MOON.clone().multiplyScalar(112).addScaledVector(side, -k * 34); p.y += 1.2 - k * k * 7 + Math.sin(t * 2) * .3; bike.position.copy(p); bike.lookAt(camera.position); bike.rotateZ(-k * .22); bike.scale.x = -1;
    if (Math.abs(k) < .75 && sees(bike.getWorldPosition(V(0, 0, 0)), 400, .86)) { ride.seen = (ride.seen || 0) + dt; if (ride.seen > .8) w.found('bike'); }
  }
  bike.material.side = THREE.DoubleSide;

  /* ---------------------------------------------------------------- Do not press F */
  const show = document.createElement('canvas'); show.width = 640; show.height = 360; const sg = show.getContext('2d'), st = new THREE.CanvasTexture(show); st.colorSpace = THREE.SRGBColorSpace; E.stage = show;
  const roll = secret(foyer.group, new THREE.Group()), sheet = plane(new THREE.MeshBasicMaterial({ map: st }), 5.2, 2.925, 0, -1.4625, 0); sheet.material.color.setScalar(1.25); roll.add(sheet); { const b = new Builder(roll); b.cyl(mats.metal(0x2a2c31, .4), .07, .07, 5.5, 0, -2.75, 0, { rz: Math.PI / 2 }); b.flush(); } roll.position.set(0, 6.35, -4.2); let danced = 0;
  // In the entrance it is the real video, on YouTube's own player. It borrows the player from the rooms: their queues know nothing of it.
  const hole = new THREE.Mesh(sheet.geometry, holeMat()); hole.position.z = .002; hole.visible = false; roll.add(hole); let pressed = 0;
  function dancers() { E.clip = null; start('dance'); if (here('lobby') || !w.playing()) sfx.music('dance'); }
  function dance() {
    if (left('dance') || E.clip) return; if (here('lobby') || !w.playing()) w.found('dance'); if (!here('lobby') || !w.show()?.tubeReady) return dancers();
    w.note('Look up, above the red carpet.'); sfx.music(null); E.clip = { group: roll, screen: { w: 5.2, y: -1.4625, z: 0 }, t0: performance.now() / 1000, seen: false, began: 0, state: { ids: [RICK], index: 0, t: 0, stamp: w.now(), playing: true, started: true, rev: 'roll' + ++pressed, clip: { fail: dancers, end: () => { E.clip = null; } } } };
  }
  /** Everybody's own clock starts when their own video does, after an advert if there is one. */
  function video() {
    const c = E.clip, p = w.show().yt, now = performance.now() / 1000, age = now - c.t0; if (!here('lobby')) { E.clip = null; return 0; }
    if (!c.began) {
      const s = w.show().loaded === RICK ? p.getPlayerState?.() : -1, at = p.getCurrentTime?.() || 0; if (s === 1 || s === 3) c.seen = true; c.state.stamp = w.now();
      if (s === 1 && at > .1 && at < 9) { c.began = now; c.state.stamp = w.now() - at; } else if (age > (c.seen ? 45 : 9)) { dancers(); return 0; }
    }
    const l = c.began ? RICK_FOR - (w.now() - c.state.stamp) : 9; if (l <= 0) { E.clip = null; return 0; } return ease(clamp(Math.min(age, l) * 1.6));
  }
  foyer.props.dance = dance; foyer.interact.push({ x: -17.9, y: 1.6, z: -6.5, box: [.3, 2, 1.4], reach: 2.8, label: () => left('dance') ? null : 'Do not press this', act: a => a.prop('dance') });
  function stage(t) {
    const v = E.clip ? video() : 0; if (E.clip) { roll.visible = true; hole.visible = E.clip.seen; sheet.visible = !hole.visible; for (const m of [sheet, hole]) { m.scale.y = Math.max(.01, v); m.position.y = -1.4625 * m.scale.y; } if (!danced) { danced = 1; sg.fillStyle = '#020203'; sg.fillRect(0, 0, 640, 360); st.needsUpdate = true; } return; }
    hole.visible = false; sheet.visible = true; const l = left('dance'); roll.visible = l > 0; E.dancing = l > 0; if (!l) { danced = 0; return; } const k = clamp(Math.min((STAY.dance - l) * 1.6, l * 1.6)); sheet.scale.y = Math.max(.01, ease(k)); sheet.position.y = -1.4625 * sheet.scale.y; if (t - danced < 1 / 30) return; danced = t;
    const beat = (STAY.dance - l) / .53, scene = Math.floor(beat / 8) % 3, g = sg; g.fillStyle = ['#20306e', '#7a2f4f', '#1f5a57'][scene]; g.fillRect(0, 0, 640, 360); g.strokeStyle = '#ffffff22'; g.lineWidth = 18; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(320, 300, 110 + i * 62 + (beat % 1) * 8, Math.PI, 0); g.stroke(); } g.fillStyle = '#0000003d'; g.fillRect(0, 316, 640, 44);
    for (const [x, s, o] of scene === 1 ? [[150, 1.35, 0], [490, 1.35, 0], [320, 1.95, 1]] : scene === 2 ? [[110, 1.5, 0], [250, 1.5, 1], [390, 1.5, 0], [530, 1.5, 1]] : [[320, 2.05, 0]]) { g.save(); g.translate(x, 334); g.scale(s, s); dancer(g, beat / 2 + o); g.restore(); } st.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- Eighty-eight, and the summer of 1955 */
  const D = rooms.drivein, year = secret(D.group, new THREE.Group()), clockFace = canvasTex(512, 512, g => { g.fillStyle = '#f7edcf'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill(); g.strokeStyle = '#2a2018'; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 8 : 18; g.beginPath(); g.moveTo(256 + Math.sin(a) * 222, 256 - Math.cos(a) * 222); g.lineTo(256 + Math.sin(a) * 186, 256 - Math.cos(a) * 186); g.stroke(); } g.lineCap = 'round'; g.lineWidth = 22; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 - 104, 256 - 60); g.stroke(); g.lineWidth = 13; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + 60, 256 + 178); g.stroke(); }); {
    const b = new Builder(year), stone = mats.plaster(0xb9a78a), roofM = mat(0x5b4636, .8), gold = neon(0xffc56a, 2.2); // the town behind the fence
    b.box(stone, 16, 9, 6, -25, 0, -58).box(stone, 4.6, 19, 4.6, -25, 0, -56.5).geo(roofM, new THREE.ConeGeometry(3.6, 4, 4, 1).rotateY(Math.PI / 4), -25, 21, -56.5).box(roofM, 17, .6, 7, -25, 9, -58); for (let i = 0; i < 7; i++) if (i !== 3) b.box(gold, 1, 2.2, .05, -25 + (i - 3) * 2.2, 4.4, -54.98);
    b.flush(false); const f = plane(new THREE.MeshBasicMaterial({ map: clockFace, transparent: true }), 3.7, 3.7, -25, 16, -54.17); f.material.color.setScalar(1.5); year.add(f);
    const sign = canvasTex(1400, 360, (g, W, H) => { g.fillStyle = '#c4272f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffe9b8'; g.lineWidth = 14; g.strokeRect(22, 22, W - 44, H - 44); g.fillStyle = '#ffe9b8'; g.textAlign = 'center'; g.font = '400 150px Yellowtail'; g.fillText('Grand opening', W / 2, 170); g.font = '900 96px Urbanist'; g.fillText('SUMMER 1955   POPCORN 5 ¢', W / 2, 300, W - 110); }), m = new THREE.MeshBasicMaterial({ map: sign, side: THREE.DoubleSide }); m.color.setScalar(1.1);
    year.add(plane(m, 9, 2.3, 0, 17, -44)); // above the screen
    const pennants = [0xd8443c, 0xf6e7c1, 0x3a86a8].map(() => []); for (const x of [-15.3, 15.3]) for (let i = 0; i < 56; i++) { const t = i / 55; pennants[i % 3].push({ x, y: 4 - Math.abs(Math.sin(t * Math.PI * 3)) * .7, z: -5 - t * 36, ry: Math.PI / 2 }); } /* along the fences, never in front of the film */ pennants.forEach((l, i) => year.add(instanced(new THREE.ConeGeometry(.17, .42, 3).rotateX(Math.PI).scale(1, 1, .08), mat([0xd8443c, 0xf6e7c1, 0x3a86a8][i], .8, 0, { side: THREE.DoubleSide }), l, false)));
  }
  const fire = new THREE.ShaderMaterial({ ...GLOW, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, k: { value: 0 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `varying vec2 u; uniform float t, k; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    void main(){ float a = n(vec2(u.x*90.,u.y*3.-t*3.))*.6+n(vec2(u.x*210.,u.y*6.-t*5.))*.4, f = smoothstep(u.y,u.y+.35,a*k*1.25)*(1.-u.y); gl_FragColor = vec4(mix(vec3(2.4,.35,.03),vec3(3.2,1.9,.5),f)*f,f); }` });
  const tracks = secret(D.group, new THREE.Group()); for (const x of [-.79, .79]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(24, .55).translate(0, .27, 0).rotateY(Math.PI / 2), fire); m.position.x = x; tracks.add(m); const f = new THREE.Mesh(new THREE.PlaneGeometry(24, .3).rotateX(-Math.PI / 2).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a10, ...GLOW, opacity: .5 })); f.position.set(x, .012, 0); tracks.add(f); }
  let mph = 0, burn = 0, flash = 0, sky = null, tower = 0; const speedo = document.getElementById('speedo'), digits = speedo.querySelector('b');
  D.props.flux = (play, i) => {
    const c = D.cars[Math.min(11, Math.max(0, +i || 0))]; tracks.position.set(c.x, .01, c.z - 14.6); burn = 14; const old = left('year'); start('year'); if (!here('drivein')) return; flash = 1.4; sfx.play('boom'); w.kick(); w.found('flux'); if (!old) { w.note('That is not the car park you parked in. The sign says 1955.'); if (!w.playing()) setTimeout(() => { if (here('drivein')) sfx.music('slow'); }, 1800); }
  };
  function drive(dt, t) {
    const car = me.seat?.horn, gas = car && w.walking() && w.keys.has('f') && !left('year'); mph = clamp(mph + dt * (gas ? 11.5 : -34), 0, 88); sfx.engine(mph > 1 ? mph / 88 : 0); speedo.hidden = mph < 1; if (mph >= 1) { const s = String(Math.floor(mph)); if (digits.textContent !== s) digits.textContent = s; }
    if (mph > 30) { const k = (mph - 30) / 58 * .006; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; } if (mph >= 88) { mph = 0; w.prop('flux:' + car.slice(4)); }
    burn = Math.max(0, burn - dt); tracks.visible = burn > 0; fire.uniforms.t.value = t; fire.uniforms.k.value = Math.min(1, burn / 5); for (const m of tracks.children) if (m.material !== fire) m.material.opacity = .5 * Math.min(1, burn / 4);
    const l = left('year'), on = l > 0; if (year.visible !== on) { year.visible = on; const G = D.sky.material.uniforms.uGlow.value; sky ??= G.clone(); if (on) G.set(.62, .24, .13); else { G.copy(sky); if (here('drivein')) { flash = 1; sfx.music(null); sfx.play('thunder'); w.note('And back again. Nobody will believe you.'); } } }
    if (on && !here('drivein') && drive.was) sfx.music(null); drive.was = here('drivein'); if (on && here('drivein')) { tower -= dt; if (tower < 0) { tower = 9 + Math.random() * 9; flash = Math.max(flash, .22); sfx.play('thunder', .5); } }
  }

  /* ---------------------------------------------------------------- Slime that likes nachos */
  const slime = secret(D.group, new THREE.Group()), goo = new THREE.MeshStandardMaterial({ color: 0x5fe03a, roughness: .12, transparent: true, opacity: .84, emissive: 0x2c8f12, emissiveIntensity: .75 }), claws = []; {
    const b = new Builder(slime), g = new THREE.SphereGeometry(.5, 40, 30), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = clamp(.1 - y, 0, 1); p.setXYZ(i, x * (1.1 - k * .75) + Math.sin(y * 13) * .015, y * (y < 0 ? 1.55 : .95), z * (1.05 - k * .5) + k * k * 1.1); } g.computeVertexNormals();
    b.geo(goo, g, 0, 0, 0).geo(mat(0x3a0f1c, .4), new THREE.SphereGeometry(.25, 28, 18), 0, .0, -.36, 0, 0, 0, [1.15, .62, .7]).geo(mat(0xf08aa0, .3), new THREE.SphereGeometry(.13, 20, 14), 0, -.08, -.47, 0, 0, 0, [1.1, .35, 1]); for (let i = 0; i < 6; i++) b.geo(mat(0xf6f2df, .3), new THREE.ConeGeometry(.032, .085, 8), -.175 + i * .07, .125 - Math.abs(i - 2.5) * .014, -.49, Math.PI + .2);
    for (const s of [-1, 1]) b.geo(mat(0xffffff, .2), new THREE.SphereGeometry(.105, 22, 16), s * .15, .3, -.36).geo(mat(0x0a0a0a, .2), new THREE.SphereGeometry(.045, 14, 10), s * .14, .3, -.45); b.flush(false);
    for (const s of [-1, 1]) { const a = new THREE.Group(), k = new Builder(a); a.position.set(s * .44, .02, -.1); k.geo(goo, new THREE.CapsuleGeometry(.075, .3, 8, 16), 0, -.05, -.16, 1.15).geo(goo, new THREE.SphereGeometry(.11, 18, 14), 0, .0, -.38); k.flush(false); slime.add(a); claws.push(a); }
    const b2 = new Builder(slime); b2.box(mat(0xf4f0e4, .5), .36, .03, .22, 0, -.2, -.56, { round: .01 }); for (let i = 0; i < 9; i++) b2.geo(mat(0xe5a63f, .7), new THREE.CylinderGeometry(.05, .05, .008, 3), -.12 + i % 3 * .12, -.15 + (i % 2) * .02, -.6 + Math.floor(i / 3) * .05, .6 + i, i); b2.flush(false);
  } const glow = lamp(0, -5, 0, 0x6dff3c, 2.4, { reach: 5, kind: 'accent', roams: true }); D.lamps.push(glow);
  const way = new THREE.CatmullRomCurve3([[19, 4.2, -9], [13, 2.1, -5], [10.4, 1.75, -3.1], [6.4, 1.6, -5.5], [0, 1.7, -8], [-6.5, 1.9, -8.6], [-13, 1.7, -13], [-6.5, 1.9, -17], [0, 1.6, -17], [6.5, 1.8, -17], [13, 1.9, -12], [10.4, 1.75, -3.4], [14, 2.6, -8], [19, 4.6, -20]].map(p => V(...p))); let scare = 0, seenGhost = false, stole = 0, fled = false;
  /** Any horn at the drive-in. */
  E.honked = () => { if (slime.visible && !scare && here('drivein')) { scare = 2.4; fled = true; sfx.play('fright'); w.found('ghost'); w.note('It dropped the nachos and ran. Floated. Whatever it does.'); } };
  function haunt(dt, t) {
    const k = here('drivein') ? round(w.playing() ? 'quiet' : 'ghost') : -1; if (k < 0) { slime.visible = false; seenGhost = fled = false; scare = 0; return; } if (fled && scare <= 0) { slime.visible = false; return; }
    if (!seenGhost) { seenGhost = true; stole = 0; sfx.play('moan', .8); } slime.visible = true; if (!scare) { const u = clamp(k / 45), p = way.getPointAt(u), q = way.getPointAt(Math.min(1, u + .012)); slime.position.copy(p); slime.position.y += Math.sin(t * 2.3) * .12; if (p.distanceTo(q) > .001) slime.rotation.y += Math.atan2(Math.sin(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - slime.rotation.y), Math.cos(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - slime.rotation.y)) * Math.min(1, dt * 3); const s = 1 + Math.sin(t * 4.1) * .04; slime.scale.set(s, 2 - s, s); }
    else { scare = Math.max(0, scare - dt); const q = 1 - scare / 2.4; slime.position.y += dt * 9 * q; slime.position.z -= dt * 5 * q; slime.rotation.y += dt * 13; slime.scale.set(1 - q * .5, 1 + q * .9, 1 - q * .5); }
    claws.forEach((a, i) => { a.rotation.x = scare ? 1.9 + Math.sin(t * 30 + i) * .4 : .1 + Math.sin(t * 2 + i) * .12; });
    if (!stole && me.held && !scare && slime.position.distanceTo(at(camera.position, D)) < 2.6) { stole = 1; w.drop(); sfx.play('gulp'); w.note('It ate your snack. It ate the packaging too. Somebody should honk at it.'); }
  }

  /* ---------------------------------------------------------------- Ducks on Deck Nine */
  const S = rooms.starship, flock = secret(S.group, new THREE.Group()), ducks = []; {
    const m = new THREE.Group(), b = new Builder(m), y = mat(0xffc51f, .22), o = mat(0xff6a13, .3), k = mat(0x08080a, .1); b.geo(y, new THREE.SphereGeometry(.15, 26, 18), 0, 0, 0, 0, 0, 0, [.8, .62, 1.1]).geo(y, new THREE.SphereGeometry(.095, 24, 16), 0, .125, -.085).geo(y, new THREE.ConeGeometry(.055, .12, 16), 0, .055, .155, 1.0).geo(o, new THREE.SphereGeometry(.042, 16, 10), 0, .112, -.178, 0, 0, 0, [1, .42, 1]); for (const s of [-1, 1]) b.geo(k, new THREE.SphereGeometry(.013, 10, 8), s * .045, .152, -.158).geo(y, new THREE.SphereGeometry(.075, 18, 12), s * .105, .015, .02, 0, 0, 0, [.35, .55, 1]); b.flush();
    for (let i = 0; i < 16; i++) { const d = m.clone(); flock.add(d); ducks.push([d, (i * 2.63) % 11 - 5.5, 1.2 + (i * 1.37) % 3, -2.2 - (i * 1.61) % 20]); }
  }
  S.landed = p => { if (p === 6 && here('starship')) { w.found('duck'); sfx.play('quack'); w.note('You have arrived at Bathtub. It squeaks.'); } };
  function float(t) { flock.visible = S.place === 6; if (!flock.visible || !here('starship')) return; const film = w.playing(); ducks.forEach(([d, x, y, z], i) => { d.visible = !film || Math.abs(x) > 4; d.position.set(x + Math.sin(t * .21 + i) * .7, y + Math.sin(t * .33 + i * 2) * .35 + S.floor(x, z), z + Math.cos(t * .17 + i * 3) * .7); d.rotation.set(Math.sin(t * .3 + i) * .7, t * .2 + i, Math.cos(t * .26 + i) * .7); }); }

  /* ---------------------------------------------------------------- Pink next to black and white */
  let checked = 0, pair = false, duo = 0;
  function match(dt, t) {
    if (t - checked > .5) { checked = t; const looks = [me.look, ...[...people.values()].filter(p => p.zone === me.zone).map(p => p.look)].filter(Boolean), pink = looks.filter(l => l.outfit === 'rodeo'), dark = looks.filter(l => l.hat === 'fedora'), now = pink.some(a => dark.some(b => a !== b)); if (now && !pair) { start('duo'); w.found('duo'); sfx.play('chime'); w.note('Two very different films walk into a room.'); } pair = now; }
    duo = damp(duo, pair && left('duo') ? 1 : 0, 3, dt); if (duo < .004) duo = 0; F.uDuo.value = duo; if (duo) { const r = rooms[me.zone].group, n = V(1, 0, 0).applyQuaternion(r.quaternion); F.uSplit.value.set(n.x, n.y, n.z, -n.dot(r.position)); }
  }

  /* ---------------------------------------------------------------- The old code on the arcade */
  let typed = [];
  addEventListener('keydown', e => {
    if (e.repeat || !here('lobby') || !w.walking() || me.pos.distanceTo(foyer.game.at) > 3) return; typed.push(e.key.toLowerCase()); typed = typed.slice(-CODE.length);
    if (typed.length === CODE.length && CODE.every((k, i) => k === typed[i])) { typed = []; w.prop('arcade'); const g = foyer.game; Object.assign(g, { on: 1, gold: 1, left: 45, score: 0, drops: [] }); w.lock(true); w.found('arcade'); w.note('The golden level. The bucket has teeth now, and the record hangs on the machine for everybody.'); }
  });
  foyer.props.arcade = () => { if (here('lobby')) { sfx.music('win'); party = 4; } }; let party = 0; const beam = lamp(15.8, 2.6, 6.2, 0xffffff, 0, { reach: 9, kind: 'accent' }); foyer.lamps.push(beam);

  /* ---------------------------------------------------------------- The rest */
  foyer.met = () => { if (here('lobby') && me.pos.distanceTo(V(-11.4, 0, 5.3)) < 12) w.found('gus'); };
  const books = bookshelf(foyer, { sfx, near: w.near, seen: () => { if (here('lobby')) w.found('shelf'); } }), room = E.vault = vault(foyer, { complete: w.complete, sfx, me, storm: w.storm });
  /** A line in the chat; `zone` is where it was said. */
  E.chat = (text, zone, id) => { const s = flat(text); if (WORDS.snap.test(s)) { snap(); if (here(zone)) w.found('snap'); } if (WORDS.banana.test(s)) banana(zone); if (WORDS.father.test(s) && here(zone)) father(id); };
  E.update = (dt, t) => {
    const l = left('snap'); crumble(l ? clamp(Math.min((STAY.snap - l) / 2.4, l / 2)) : 0); if (dust) { dustMat.uniforms.t.value = STAY.snap - l; if (!l || STAY.snap - l > 6) { dust.parent.remove(dust); dust.geometry.dispose(); dust = null; } }
    runBarry(dt, t); swords(dt, t); shark(dt); ride(dt); stage(t); drive(dt, t); haunt(dt, t); float(t); match(dt, t); books(dt, t); room.update(dt, t);
    const ringing = here('lobby') && round('ring') >= 0 && clockS() - answered > 20; if (ringing && t - rang > 2.4) { rang = t; sfx.play('ring', w.near(V(PX, 1.5, PZ))); } horn.rotation.z = ringing && t - rang < 1 ? Math.sin(t * 60) * .09 : 0; tray.visible = clockS() < offer;
    if (here('drivein')) { glow.p = [slime.position.x, slime.visible ? slime.position.y : -5, slime.position.z]; } party = Math.max(0, party - dt); beam.power = party ? 26 * (Math.sin(t * 22) > 0 ? 1 : .2) : 0; if (party) beam.c.setHSL(t * 1.7 % 1, 1, .55);
    blink = Math.max(0, blink - dt * .8); flash = Math.max(0, flash - dt * 1.1); F.uFlash.value = clamp(flash); F.uCode.value = damp(F.uCode.value, here('lobby') && left('code') ? 1 : 0, 4, dt); if (F.uCode.value < .004) F.uCode.value = 0; F.uYear.value = damp(F.uYear.value, here('drivein') && left('year') ? 1 : 0, 3, dt); if (F.uYear.value < .004) F.uYear.value = 0;
    E.dim = 1 - Math.sin(blink * Math.PI) * .97;
  };
  /** Before the first picture is taken everything secret is out of sight; its shaders are ready anyway. */
  E.hide = () => { for (const o of hidden) o.visible = false; };
  E.debug = { start, until, ROUNDS, snap, banana, father, round, set mph(v) { mph = v; }, way };
  return E;
}
