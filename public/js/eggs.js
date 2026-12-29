// The secrets of the building. Everybody sees them at the same moment: what somebody sets off travels as a prop or as a
// line in the chat, and what comes by itself goes by the clock that all visitors share.
import * as THREE from 'three';
import { Builder, mat, mats, neon, glowMat, canvasTex, textTex, plane, instanced, cushion, clamp, damp, GLOW, holeMat, movable, hung } from './kit.js';
import { lamp } from './lamps.js';
import { MOON, GAP } from './lobby.js';
import { dancer } from './posters.js';
import { bookshelf } from './bookshelf.js';
import { vault } from './vault.js';
import { below } from './below.js';
import { overtime } from './overtime.js';

// Rick Astley's own channel. It stops after the first chorus.
const RICK = 'dQw4w9WgXcQ', RICK_FOR = 62, REST = 300;
const V = (x, y, z) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t), CODE = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a'];
export const STAR_CODE = '3825'; // what DUCK spells on a phone
const BLADES = [0x3d8bff, 0x37e05a, 0xb14dff, 0xff3a30], STAY = { snap: 60, wrath: 25, code: 30, year: 60, duo: 60, dance: 17 };
/** What comes by itself, and for how long. Every slot has one of them, somewhere in its first two minutes: so there are at least four
 *  minutes between two, and nobody can set a watch by it. All visitors work it out from the same clock, so they see the same. */
const SLOT = 405, LOOSE = 120, LONG = { ring: 20, fin: 36, bike: 22, ghost: 45 }, LOBBY3 = ['ring', 'fin', 'bike'];
const luck = (n, k) => { let h = Math.imul(n | 0, 374761393) + Math.imul(k, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
/** Whether this one is up in slot n. The three of the lobby take turns, in an order that changes. `ghost` comes less during a film. */
const turnOf = (k, n, busy) => { if (k === 'ghost') return !busy || n % 3 === 0; const b = Math.floor(n / 3), o = [...LOBBY3]; for (let i = 2; i > 0; i--) { const j = Math.floor(luck(b, i) * (i + 1)); [o[i], o[j]] = [o[j], o[i]]; } return o[n - b * 3] === k; };
const startOf = (k, n) => n * SLOT + luck(n, k === 'ghost' ? 7 : 5) * LOOSE;

const flat = s => s.normalize('NFKD').toLowerCase().replace(/[^a-z' ]/g, ' ').replace(/(.)\1{2,}/g, '$1$1');
const WORDS = { snap: /\bsnapp?\b/, banana: /\bban+an+a+s?\b/, father: /\b(i'? ?a?m|ik ben|je suis) (your|je|jouw|ton) (father|dad|vader|pere)\b/ };

/** `w` is the world: scene, camera, rooms, foyer, me, people, keys, sfx, note, toss, now, found, prop, and a few things to do. */
export function eggs(w) {
  const { rooms, foyer, me, people, camera, sfx, post } = w, F = post.finalMat.uniforms, until = {}, E = { skew: 0 }, hidden = [];
  const left = k => Math.max(0, (until[k] || 0) - performance.now() / 1000), start = k => { until[k] = performance.now() / 1000 + STAY[k]; }, here = z => me.zone === z;
  const secret = (parent, o) => { o.visible = false; parent.add(o); hidden.push(o); return o; }, at = (o, r) => r.group.worldToLocal(o.clone());
  /** Seconds since it began, or -1 while it is not there. */
  const round = (k, busy) => { const T = w.now() + E.skew, n = Math.floor(T / SLOT), t = T - startOf(k, n); return t >= 0 && t < LONG[k] && turnOf(k, n, busy) ? t : -1; };
  const sees = (p, reach, k = .8) => { const d = p.clone().sub(camera.position), l = d.length(); return l < reach && d.divideScalar(l).dot(camera.getWorldDirection(V(0, 0, 0))) > k; };

  /* ---------------------------------------------------------------- For the level editor: where the secrets are */
  // Whoever edits sees ghosts of what is not there now. Nobody else does, and nothing of it is in the way.
  const ghost = new THREE.MeshBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: .45, depthWrite: false }), ghosts = [], routes = [], thread = new THREE.LineBasicMaterial({ color: 0x7ce8ff, transparent: true, opacity: .8 });
  /** A path through points that can each be moved or hidden. Returns what gives the curve, or null with fewer than two left. */
  function route(r, id, name, points, on, about) {
    const spots = points.map((p, i) => { const g = new THREE.Group(), m = new THREE.Mesh(new THREE.SphereGeometry(i ? .13 : .24, 20, 14), ghost); m.position.y = on === 'floor' ? .15 : 0; m.visible = false; ghosts.push(m); g.add(m); g.position.copy(p); r.group.add(g); return movable(r, `${id}-${i + 1}`, `${name}, point ${i + 1}`, g, { egg: true, route: name, on, about }); });
    const line = new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 201 }, () => V(0, 0, 0))), thread); line.visible = false; line.frustumCulled = false; r.group.add(line); let key = null, curve = null;
    const now = () => { const l = spots.filter(g => g.visible).map(g => g.position), k = l.map(p => p.toArray().join()).join(' '); if (k === key) return curve; key = k; curve = l.length > 1 ? new THREE.CatmullRomCurve3(l.map(p => p.clone()), false, 'centripetal') : null; if (curve) line.geometry.setFromPoints(curve.getPoints(200)); return curve; };
    routes.push([line, now]); return now;
  }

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

  /* ---------------------------------------------------------------- Barry: half banana, half burglar, all popcorn */
  const barry = secret(w.scene, new THREE.Group()), legs = [], arms = [], pupils = [], SAYS = ['Pokko! Pokko pokko!', 'Krrrunsh? Mmmpop!', 'Hihihi! Tutti for me!']; let jaw; {
    const peel = mat(0xffc93a, .5), flesh = mat(0xfff0c4, .7), tip = mat(0x4a3216, .8), black = mat(0x0c0c10, .5), white = mat(0xffffff, .25), wool = mat(0x23262e, .95), shoe = mat(0xe23b5a, .5), b = new Builder(barry);
    // A banana with the peel turned down like a collar, and a burglar's striped jumper under it.
    const body = new THREE.SphereGeometry(.25, 32, 28).scale(1, 2.05, .92), p = body.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, p.getZ(i) + y * y * .3 - .03); } body.computeVertexNormals(); b.geo(flesh, body, 0, .98, 0);
    for (let i = 0; i < 6; i++) { const r = .262 - Math.abs(i - 2.5) * .012; b.geo(i % 2 ? white : wool, new THREE.CylinderGeometry(r, r - .008, .07, 32, 1, true).scale(1, 1, .94), 0, .56 + i * .068, .0 + (.42 - i * .068) ** 2 * .3 - .03); }
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .63, g = new THREE.SphereGeometry(.13, 16, 14, 0, Math.PI * 2, 0, 1.7).scale(1.05, 2.1, .2).translate(0, -.2, 0).rotateX(-.78).translate(0, .02, .235).rotateY(a); b.geo(peel, g, 0, 1.02, -.02); }
    b.geo(tip, new THREE.CylinderGeometry(.03, .05, .1, 10), 0, 1.52, .07, .4).geo(wool, new THREE.SphereGeometry(.2, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, .85, .95), 0, 1.33, .01).geo(wool, new THREE.TorusGeometry(.198, .026, 10, 32).rotateX(Math.PI / 2).scale(1, 1, .95), 0, 1.335, .01); // the hat
    b.geo(black, new THREE.CylinderGeometry(.243, .247, .13, 36, 1, true).scale(1, 1, .93), 0, 1.2, -.008); // the mask
    for (const s2 of [-1, 1]) { b.geo(white, new THREE.SphereGeometry(.068, 22, 16).scale(1, 1.12, .55), s2 * .08, 1.205, -.213); const q = new THREE.Mesh(new THREE.SphereGeometry(.026, 14, 10), black); q.position.set(s2 * .075, 1.205, -.25); barry.add(q); pupils.push(q); }
    jaw = new THREE.Group(); jaw.position.set(0, 1.06, -.262); const j = new Builder(jaw); j.geo(mat(0x5a1424, .6), new THREE.SphereGeometry(.105, 24, 16).scale(1, .62, .3), 0, 0, 0).box(white, .12, .024, .014, 0, .022, -.026, { round: .004 }).geo(mat(0xff7d8a, .6), new THREE.SphereGeometry(.05, 16, 10).scale(1, .5, .3), 0, -.034, -.024); j.flush(); barry.add(jaw);
    // The loot.
    const label = canvasTex(256, 128, g => { g.fillStyle = '#d8c49a'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#7a1f28'; g.font = '900 54px Urbanist'; g.textAlign = 'center'; g.fillText('MINE', 128, 60); g.font = '700 34px Urbanist'; g.fillText('(was popcorn)', 128, 104, 240); }), sack = mats.upholstery(0xd8c49a);
    b.geo(sack, new THREE.SphereGeometry(.27, 26, 20), .0, .98, .42, 0, 0, 0, [1.05, 1.1, .9]).geo(sack, new THREE.CylinderGeometry(.15, .08, .13, 20), 0, 1.29, .42); barry.add(plane(new THREE.MeshStandardMaterial({ map: label, roughness: .9 }), .3, .15, 0, .98, .668)); b.flush();
    barry.add(instanced(new THREE.SphereGeometry(.04, 8, 6), mat(0xfff0cf, .9), Array.from({ length: 30 }, (_, i) => ({ x: Math.cos(i * 2.4) * .13 * Math.sqrt(i / 30), y: 1.37 + .04 * Math.sin(i * 5), z: .42 + Math.sin(i * 2.4) * .13 * Math.sqrt(i / 30) }))));
    for (const s2 of [-1, 1]) for (const [list, x, y, len, end] of [[legs, .1, .5, .4, 1], [arms, .24, .92, .32, 0]]) { const g = new THREE.Group(), k = new Builder(g); g.position.set(s2 * x, y, 0); k.geo(end ? tip : wool, new THREE.CylinderGeometry(end ? .022 : .036, end ? .022 : .03, len, 12), 0, -len / 2, 0); if (end) k.geo(shoe, new THREE.SphereGeometry(.085, 18, 12), 0, -len - .03, -.04, 0, 0, 0, [.8, .6, 1.5]); else k.geo(white, new THREE.SphereGeometry(.058, 16, 12), 0, -len, 0); k.flush(); barry.add(g); list.push(g); }
  }
  const talk = SAYS.map(text => { const m = canvasTex(768, 160, (g, W, H) => { g.font = '800 62px Urbanist'; const l = Math.min(W - 10, g.measureText(text).width + 70); g.fillStyle = 'rgba(255,255,255,.96)'; g.beginPath(); g.roundRect((W - l) / 2, 16, l, H - 32, 40); g.fill(); g.fillStyle = '#0b1440'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, W / 2, H / 2 + 3); }), q = new THREE.Sprite(new THREE.SpriteMaterial({ map: m, transparent: true, depthWrite: false })); q.scale.set(1.9, .396, 1); q.position.y = 1.95; q.renderOrder = 6; q.visible = false; barry.add(q); return q; });
  let raid = null; const RUN = 3.4, SHOW = 5.6;
  /** A free lane through a room: the straight line with the least furniture on it. In the foyer that is the middle aisle. */
  function lane(r) {
    let best = null; for (const k of [0, .5, -.5, .94, -.94]) { const x = k * (r.W / 2 - .3), hits = (r.solid || r.colliders).filter(c => x > c.x0 - .2 && x < c.x1 + .2 && c.z0 > -r.D + 3 && c.z1 < -.6 && c.y1 - c.y0 < 5).length; if (!best || hits < best[1]) best = [x, hits]; } return best[0];
  }
  /** He runs up to whoever said it, shows off, and is gone. */
  function banana(zone, id) {
    if (raid) return; const r = rooms[zone], who = id === w.id() ? me.pos : people.get(id)?.pos, p = who ? r.group.worldToLocal(who.clone()) : V(0, 0, r === foyer ? 1 : -6); let path;
    if (r === foyer) { const x = clamp(p.x, -8, 8), d = p.x > 0 ? -1 : 1, z = p.z < -.55 && p.z > -2.2 ? .3 : -.55; path = [[x - d * 9, z], [x, z], [x + d * 9, z]]; } else { const x = lane(r), z = clamp(p.z - 2, -(r.D - 4), -2.6); path = [[x, -.9], [x, z], [x, -.9]]; }
    raid = { zone, r, t: 0, path, face: p, said: 0, drop: 0 }; if (here(zone)) { sfx.play('patter'); w.note('Somebody said banana. Barry heard it. Hold on to your popcorn.'); }
  }
  function runBarry(dt, t) {
    if (!raid) { barry.visible = false; return; } raid.t += dt; const T = raid.t, all = RUN * 2 + SHOW, { path, r } = raid; if (T >= all) { if (here(raid.zone)) w.found('banana'); raid = null; barry.visible = false; return; }
    const act = T - RUN, posing = act >= 0 && act < SHOW, leg = act < 0 ? 0 : 1, f = posing ? 0 : leg ? (act - SHOW) / RUN : T / RUN, k = leg ? f * f * (2 - f) : 1 - (1 - f) ** 1.6, [ax, az] = path[leg], [bx, bz] = path[leg + 1], x = ax + (bx - ax) * k, z = az + (bz - az) * k;
    const p = r.group.localToWorld(V(x, r.floor ? r.floor(x, z) : 0, z)), step = Math.sin(T * 21), hop = posing ? Math.abs(Math.sin(act * 7)) * .12 : Math.abs(step) * .08, yaw = r.group.rotation.y + (posing ? Math.atan2(-(raid.face.x - x), -(raid.face.z - z)) : Math.atan2(-(bx - ax), -(bz - az)));
    barry.visible = here(raid.zone); barry.position.copy(p); barry.position.y += hop; const turn = Math.atan2(Math.sin(yaw - barry.rotation.y), Math.cos(yaw - barry.rotation.y)); barry.rotation.set(posing ? 0 : -.14, T < .1 ? yaw : barry.rotation.y + turn * Math.min(1, dt * 11), posing ? Math.sin(act * 7) * .12 : step * .09); barry.scale.setScalar(1.12 * Math.min(1, T * 4, (all - T) * 4));
    legs.forEach((l, j) => { l.rotation.x = posing ? 0 : (j ? step : -step) * 1.1; }); arms.forEach((l, j) => { const up = posing && (act < 2 ? j : 1); l.rotation.x = posing ? (up ? 2.7 + Math.sin(act * 14 + j * 2) * .35 : .5) : 2.3 + (j ? step : -step) * .5; l.rotation.z = (j ? 1 : -1) * (posing ? .45 : .3); });
    pupils.forEach((q, j) => { q.position.x = (j ? 1 : -1) * .075 + Math.sin(T * 5) * .016; }); const line = posing ? Math.min(2, Math.floor(act / (SHOW / 3))) : -1; talk.forEach((q, i) => { q.visible = i === line; }); jaw.scale.set(1, posing && act % (SHOW / 3) < 1.3 ? .5 + Math.abs(Math.sin(act * 17)) : .45, 1);
    if (!barry.visible) return; if (line + 1 > raid.said) { raid.said = line + 1; sfx.play('gibber', Math.max(.35, w.near(p)), line); }
    raid.drop += dt * (posing ? 7 : 18); const bits = w.toss(); while (raid.drop > 1) { raid.drop--; bits.bit('corn', p.clone().add(V(0, 1.4, 0)), V((Math.random() - .5) * 1.8, 1.5 + Math.random(), (Math.random() - .5) * 1.8)); }
    if (!raid.mine && posing && act > 1.6 && me.held === 'popcorn' && p.distanceTo(me.pos) < 5) { raid.mine = true; w.spill(.3); sfx.play('gulp'); w.note('Barry reached into your bucket. There is not much left.'); }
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
  const onPhone = (x, y, z) => ({ x: PX - z, y, z: PZ + x }), calls = foyer.interact.length;
  foyer.interact.push({ ...onPhone(0, 1.55, .1), box: [.2, .5, .4], reach: 2.4, label: () => clockS() < offer ? null : round('ring') >= 0 && clockS() - answered > 20 ? 'Answer the phone' : 'Pick up the phone', act: a => {
    if (round('ring') < 0 || clockS() - answered < 20) { a.sound('line'); a.say('Only a dial tone. It rings when it wants to.'); return; }
    answered = clockS(); offer = answered + 25; a.sound('drop'); w.note('You have questions. I have two pills. Blue: you go and sit down, and it was all a film. Red: I show you what this place is made of.', 'The phone'); } });
  for (const [s, color] of [[-1, 'red'], [1, 'blue']]) foyer.interact.push({ ...onPhone(s * .15, 1.15, .17), reach: 2.4, label: () => clockS() < offer ? `Take the ${color} pill` : null, act: a => { offer = 0; a.sound('gulp'); if (color === 'red') { a.prop('pill:red'); w.found('pill'); } else { blink = 1; w.note('You feel like sitting down. The film is about to start, probably.'); } } });
  movable(foyer, 'phone', 'Telephone', phone, { egg: true, on: 'wall', lift: 1.5, interact: foyer.interact.slice(calls), about: 'Rings now and then. Whoever answers may choose a pill.' });
  let blink = 0; foyer.props.pill = () => { start('code'); };

  /* ---------------------------------------------------------------- Something under the floor */
  const fin = secret(foyer.group, new THREE.Group()); {
    const s = new THREE.Shape(); s.moveTo(-.42, 0); s.quadraticCurveTo(-.16, .5, .3, .66); s.quadraticCurveTo(.16, .3, .34, 0); fin.add(new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .03, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 4, curveSegments: 20 }).translate(0, -.03, -.015).rotateY(-Math.PI / 2), mat(0x46525d, .28, .1)));
  }
  // In between everything that stands in the hall: along the aisle, down the carpet, around, and away again.
  const swim = route(foyer, 'shark', 'Shark route', [[-10.5, -.7], [-7.4, .2], [-5.4, 2.4], [-3.4, 5.6], [-.6, 5.8], [.4, 3], [.2, -.6], [1, -3.8], [3.6, -5.6], [6.2, -3.6], [6.8, -.2], [4.6, -.7], [.6, -.6], [-4, -.7], [-6.2, -2.6], [-9, -5.2]].map(([x, z]) => V(x, 0, z)), 'floor', 'The fin swims along these points, from the large one to the last. Hide them all and there is no shark.');
  let swam = false, bit = 0, looked = 0;
  function shark(dt) {
    const path = swim(), t = here('lobby') && path ? round('fin') : -1; if (t < 0) { if (swam) { swam = false; fin.visible = false; sfx.music(null); } return; }
    if (!swam) { swam = true; looked = 0; bit = 0; if (!left('dance') && !E.clip) sfx.music('deep'); }
    // It glides, then gives a few strokes: never quite the same speed, always nose first, leaning into its turns.
    const at = q => clamp((q - 5) / 29 + Math.sin(q * .9) * .008), up = clamp(Math.min((t - 5) / 2.5, (34 - t) / 2)), u = at(t), p = path.getPointAt(u), a = path.getTangentAt(u), b = path.getTangentAt(clamp(u + .02)), x = p.x, z = p.z, yaw = Math.atan2(-a.x, -a.z), bend = Math.atan2(a.z * b.x - a.x * b.z, a.x * b.x + a.z * b.z), stroke = .5 + .5 * Math.sin(t * .9 + 1);
    fin.visible = up > 0; fin.position.set(x, p.y - .75 * (1 - ease(up)) - .07 + Math.sin(t * .8) * .06, z); fin.rotation.set(0, yaw + Math.sin(t * 4.2) * .07 * stroke, clamp(bend * 1.6, -.3, .3), 'YXZ');
    if (up > .5 && sees(V(x, .4, z), 14, .75)) { looked += dt; if (looked > 1.2) w.found('shark'); } bit -= dt; if (up > .9 && bit < 0 && Math.hypot(me.pos.x - x, me.pos.z - z) < .9 && me.pos.y < .4 && !me.seat) { bit = 6; sfx.play('boom', .4); w.kick(); w.note('It took a bite. Out of your shoe, luckily.'); }
  }

  /* ---------------------------------------------------------------- The night courier: popcorn, delivered by cargo bike, over the trees */
  const ride0 = document.createElement('canvas'); ride0.width = 1024; ride0.height = 512; const bg = ride0.getContext('2d'), bt = new THREE.CanvasTexture(ride0); bt.colorSpace = THREE.SRGBColorSpace;
  const moon = secret(foyer.outside, plane(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: canvasTex(512, 512, g => { const h = g.createRadialGradient(256, 256, 150, 256, 256, 256); h.addColorStop(0, 'rgba(255,236,190,.55)'); h.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = h; g.fillRect(0, 0, 512, 512); g.fillStyle = '#fff3d2'; g.beginPath(); g.arc(256, 256, 176, 0, 7); g.fill(); g.fillStyle = 'rgba(190,165,120,.28)'; for (const [x, y, r] of [[200, 190, 38], [300, 250, 54], [215, 320, 30], [330, 160, 20], [270, 370, 22]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } }) }), 1, 1, 0, 0, 0)), bike = secret(foyer.outside, plane(new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, map: bt }), 15, 7.5, 0, 0, 0));
  moon.material.color.setScalar(1.5); moon.renderOrder = -6; bike.renderOrder = -5; const side = V(0, 1, 0).cross(MOON).normalize(), kernels = Array.from({ length: 14 }, (_, i) => [luck(i, 1), luck(i, 2), luck(i, 3)]);
  /** The courier faces right, which is also the way it goes. */
  function drawRide(t) {
    const g = bg, turn = t * 5, l = (n, ...p) => { g.lineWidth = n; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); }, wheel = (x, y, r) => { g.lineWidth = 11; g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); g.lineWidth = 3; for (let i = 0; i < 4; i++) { const c = Math.cos(turn + i * Math.PI / 4) * r, s = Math.sin(turn + i * Math.PI / 4) * r; l(3, [x - c, y - s], [x + c, y + s]); } };
    g.clearRect(0, 0, 1024, 512); g.lineCap = g.lineJoin = 'round'; const ink = '#0a0b14'; g.strokeStyle = g.fillStyle = ink; wheel(330, 400, 76); wheel(850, 424, 52);
    l(14, [330, 400], [440, 404], [560, 420], [850, 424]); l(14, [440, 404], [395, 262]); l(12, [330, 400], [395, 290], [560, 420]); l(12, [560, 420], [556, 236], [520, 222]); l(16, [365, 254], [430, 254]); // a long frame, bars and saddle
    // The box in front, striped, with the load on top.
    g.save(); g.beginPath(); g.moveTo(600, 236); g.lineTo(800, 236); g.lineTo(780, 404); g.lineTo(620, 404); g.closePath(); g.clip(); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#fff6e4' : '#d2303a'; g.fillRect(600 + i * 29, 230, 29, 180); } g.restore(); g.strokeStyle = ink; l(9, [600, 236], [800, 236], [780, 404], [620, 404], [600, 236]);
    g.fillStyle = '#ffdf8f'; g.lineWidth = 5; for (const [x, y, r] of [[625, 222, 24], [665, 206, 30], [712, 198, 33], [757, 208, 28], [786, 224, 20], [690, 172, 24], [735, 170, 22]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); } for (const [a, b, c] of kernels) { const q = (t * (.5 + a * .4) + b) % 1; g.beginPath(); g.arc(640 - q * 420, 190 - Math.sin(q * 3) * 90 + c * 60 + q * q * 160, 9 * (1 - q * .4), 0, 7); g.fill(); g.stroke(); }
    // The rider: legs that go round, a coat, a long red scarf and a paper hat.
    g.strokeStyle = g.fillStyle = ink; for (const k of [0, Math.PI]) { const fx = 440 + Math.cos(turn + k) * 34, fy = 404 + Math.sin(turn + k) * 34, kx = (398 + fx) / 2 + 58, ky = (262 + fy) / 2 - 26; l(27, [398, 262], [kx, ky], [fx, fy]); l(17, [fx - 4, fy + 4], [fx + 26, fy + 6]); }
    l(56, [402, 240], [440, 140]); l(22, [446, 138], [494, 196], [524, 218]); g.beginPath(); g.arc(464, 74, 37, 0, 7); g.fill(); g.fillStyle = '#fff6e4'; g.beginPath(); g.moveTo(424, 56); g.lineTo(502, 48); g.lineTo(486, 4); g.lineTo(430, 12); g.closePath(); g.fill(); g.lineWidth = 6; g.stroke();
    g.strokeStyle = '#d2303a'; l(20, [446, 112], [410, 110 + Math.sin(t * 7) * 6], [350, 96 + Math.sin(t * 7 - 1) * 14], [284, 108 + Math.sin(t * 7 - 2) * 20]); bt.needsUpdate = true;
  }
  function ride(dt) {
    const t = here('lobby') ? round('bike') : -1; moon.visible = bike.visible = t >= 0; if (t < 0) { ride.seen = 0; ride.rang = false; return; } if (!ride.rang) { ride.rang = true; sfx.play('bell', .8); }
    // The moon comes closer for the occasion.
    const near = ease(clamp(Math.min(t / 3, (LONG.bike - t) / 3))); moon.position.copy(MOON).multiplyScalar(116); moon.lookAt(camera.position); moon.scale.setScalar(13 + near * 17); moon.material.opacity = near;
    const k = clamp((t - 3) / 16) * 2 - 1, p = MOON.clone().multiplyScalar(110).addScaledVector(side, -k * 36); p.y += 1.5 - k * k * 7 + Math.sin(t * 2) * .3; bike.position.copy(p); bike.lookAt(camera.position); bike.rotateZ(-k * .2); if (t - (ride.drew || 0) > 1 / 24 || t < ride.drew) { ride.drew = t; drawRide(t); }
    if (Math.abs(k) < .75 && sees(bike.getWorldPosition(V(0, 0, 0)), 400, .86)) { ride.seen = (ride.seen || 0) + dt; if (ride.seen > .8) w.found('bike'); }
  }

  /* ---------------------------------------------------------------- Do not press F */
  const show = document.createElement('canvas'); show.width = 640; show.height = 360; const sg = show.getContext('2d'), st = new THREE.CanvasTexture(show); st.colorSpace = THREE.SRGBColorSpace; E.stage = show;
  const loft = new THREE.Group(); loft.position.set(0, 6.35, -4.2); foyer.group.add(loft); movable(foyer, 'roll', 'Screen that comes down', loft, { egg: true, on: 'air', about: 'Comes down when somebody presses F at the poster that says not to. That poster is an ordinary one, so you can hang it anywhere too.' });
  const roll = secret(loft, new THREE.Group()), sheet = plane(new THREE.MeshBasicMaterial({ map: st }), 5.2, 2.925, 0, -1.4625, 0); sheet.material.color.setScalar(1.25); roll.add(sheet); { const b = new Builder(roll); b.cyl(mats.metal(0x2a2c31, .4), .07, .07, 5.5, 0, -2.75, 0, { rz: Math.PI / 2 }); b.flush(); } let danced = 0, shown = false;
  // In the entrance it is the real video, on YouTube's own player. It borrows the player from the rooms: their queues know nothing of it.
  const hole = new THREE.Mesh(sheet.geometry, holeMat()); hole.position.z = .002; hole.visible = false; roll.add(hole); let pressed = 0;
  let rest = 0; const ago = E.ago = {};
  function dancers() { E.clip = null; start('dance'); if (here('lobby') || !w.playing()) sfx.music('dance'); }
  function dance() {
    if (left('dance') || E.clip || !loft.visible) return; rest = clockS() + REST; if (here('lobby') || !w.playing()) w.found('dance'); if (!here('lobby') && w.playing()) return; if (!here('lobby') || !w.show()?.tubeReady) return dancers();
    w.note('Look up: a screen is coming down.'); sfx.music(null); E.clip = { group: roll, screen: { w: 5.2, y: -1.4625, z: 0 }, t0: performance.now() / 1000, seen: false, began: 0, state: { ids: [RICK], index: 0, t: 0, stamp: w.now(), playing: true, started: true, rev: 'roll' + ++pressed, clip: { fail: dancers, end: () => { E.clip = null; } } } };
  }
  /** A room that is watching YouTube gets it too: the server says since when, and holds the video for that long. Never a film of your own. */
  let inRoom = null;
  E.playing = () => {
    if (here('lobby')) return E.clip; const s = w.state(), at = s?.rick; if (!at || !s.playing || w.now() > at + RICK_FOR || !w.show()?.tubeReady) return inRoom = null;
    if (inRoom?.at !== at) { if (ago.failed === at) return null; const r = rooms[me.zone]; inRoom = { at, group: r.group, screen: r.screen, state: { ids: [RICK], index: 0, t: 0, stamp: at, playing: true, started: true, rev: 'room' + at, clip: { fail: () => { ago.failed = at; inRoom = null; }, end: () => { ago.failed = at; inRoom = null; } } } }; w.found('dance'); } return ago.failed === at ? null : inRoom;
  };
  /** Everybody's own clock starts when their own video does, after an advert if there is one. */
  function video() {
    const c = E.clip, p = w.show().yt, now = performance.now() / 1000, age = now - c.t0; if (!here('lobby')) { E.clip = null; return 0; }
    if (!c.began) {
      const s = w.show().loaded === RICK ? p.getPlayerState?.() : -1, at = p.getCurrentTime?.() || 0; if (s === 1 || s === 3) c.seen = true; c.state.stamp = w.now();
      if (s === 1 && at > .1 && at < 9) { c.began = now; c.state.stamp = w.now() - at; } else if (age > (c.seen ? 45 : 9)) { dancers(); return 0; }
    }
    const l = c.began ? RICK_FOR - (w.now() - c.state.stamp) : 9; if (l <= 0) { E.clip = null; return 0; } return ease(clamp(Math.min(age, l) * 1.6));
  }
  foyer.props.dance = dance; foyer.interact.push({ get x() { return foyer.dancer?.x ?? 0; }, get y() { return foyer.dancer?.y ?? -50; }, get z() { return foyer.dancer?.z ?? 0; }, box: [1.2, 2, 1.2], reach: 2.8, label: () => left('dance') || E.clip || !loft.visible ? null : 'Do not press this', act: a => { const m = Math.ceil((rest - clockS()) / 60); if (m > 0) a.say(`Already pressed. It needs ${m === 1 ? 'another minute' : `another ${m} minutes`} to recover.`); else a.prop('dance'); } });
  function stage(t) {
    const v = E.clip ? video() : 0; if (E.clip) { roll.visible = true; hole.visible = E.clip.seen; sheet.visible = !hole.visible; for (const m of [sheet, hole]) { m.scale.y = Math.max(.01, v); m.position.y = -1.4625 * m.scale.y; } if (!danced) { danced = 1; sg.fillStyle = '#020203'; sg.fillRect(0, 0, 640, 360); st.needsUpdate = true; } return; }
    hole.visible = false; sheet.visible = true; const l = left('dance'); roll.visible = l > 0; E.dancing = l > 0; if (!l) { danced = 0; if (!w.editing()) { shown = false; return; } roll.visible = true; sheet.scale.y = 1; sheet.position.y = -1.4625; if (!shown) { shown = true; sg.fillStyle = '#20306e'; sg.fillRect(0, 0, 640, 360); sg.save(); sg.translate(320, 334); sg.scale(2.05, 2.05); dancer(sg, 0); sg.restore(); st.needsUpdate = true; } return; }
    shown = false; const k = clamp(Math.min((STAY.dance - l) * 1.6, l * 1.6)); sheet.scale.y = Math.max(.01, ease(k)); sheet.position.y = -1.4625 * sheet.scale.y; if (t - danced < 1 / 30) return; danced = t;
    const beat = (STAY.dance - l) / .53, scene = Math.floor(beat / 8) % 3, g = sg; g.fillStyle = ['#20306e', '#7a2f4f', '#1f5a57'][scene]; g.fillRect(0, 0, 640, 360); g.strokeStyle = '#ffffff22'; g.lineWidth = 18; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(320, 300, 110 + i * 62 + (beat % 1) * 8, Math.PI, 0); g.stroke(); } g.fillStyle = '#0000003d'; g.fillRect(0, 316, 640, 44);
    for (const [x, s, o] of scene === 1 ? [[150, 1.35, 0], [490, 1.35, 0], [320, 1.95, 1]] : scene === 2 ? [[110, 1.5, 0], [250, 1.5, 1], [390, 1.5, 0], [530, 1.5, 1]] : [[320, 2.05, 0]]) { g.save(); g.translate(x, 334); g.scale(s, s); dancer(g, beat / 2 + o); g.restore(); } st.needsUpdate = true;
  }

  /* ---------------------------------------------------------------- Eighty-eight, and the summer of 1955 */
  const D = rooms.drivein, year = secret(D.group, new THREE.Group()), town = hung(year, -25, 0, -56.5), banner = hung(year, 0, 17, -44), flags = hung(year, 0, 4, -23), clockFace = canvasTex(512, 512, g => { g.fillStyle = '#f7edcf'; g.beginPath(); g.arc(256, 256, 250, 0, 7); g.fill(); g.strokeStyle = '#2a2018'; g.lineWidth = 16; g.beginPath(); g.arc(256, 256, 236, 0, 7); g.stroke(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.lineWidth = i % 3 ? 8 : 18; g.beginPath(); g.moveTo(256 + Math.sin(a) * 222, 256 - Math.cos(a) * 222); g.lineTo(256 + Math.sin(a) * 186, 256 - Math.cos(a) * 186); g.stroke(); } g.lineCap = 'round'; g.lineWidth = 22; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 - 104, 256 - 60); g.stroke(); g.lineWidth = 13; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + 60, 256 + 178); g.stroke(); }); {
    const b = new Builder(town.inner), stone = mats.plaster(0xb9a78a), roofM = mat(0x5b4636, .8), gold = neon(0xffc56a, 2.2); // the town behind the fence
    b.box(stone, 16, 9, 6, -25, 0, -58).box(stone, 4.6, 19, 4.6, -25, 0, -56.5).geo(roofM, new THREE.ConeGeometry(3.6, 4, 4, 1).rotateY(Math.PI / 4), -25, 21, -56.5).box(roofM, 17, .6, 7, -25, 9, -58); for (let i = 0; i < 7; i++) if (i !== 3) b.box(gold, 1, 2.2, .05, -25 + (i - 3) * 2.2, 4.4, -54.98);
    b.flush(false); const f = plane(new THREE.MeshBasicMaterial({ map: clockFace, transparent: true }), 3.7, 3.7, -25, 16, -54.17); f.material.color.setScalar(1.5); town.inner.add(f);
    const sign = canvasTex(1400, 360, (g, W, H) => { g.fillStyle = '#c4272f'; g.fillRect(0, 0, W, H); g.strokeStyle = '#ffe9b8'; g.lineWidth = 14; g.strokeRect(22, 22, W - 44, H - 44); g.fillStyle = '#ffe9b8'; g.textAlign = 'center'; g.font = '400 150px Yellowtail'; g.fillText('Grand opening', W / 2, 170); g.font = '900 96px Urbanist'; g.fillText('SUMMER 1955   POPCORN 5 ¢', W / 2, 300, W - 110); }), m = new THREE.MeshBasicMaterial({ map: sign, side: THREE.DoubleSide }); m.color.setScalar(1.1);
    banner.inner.add(plane(m, 9, 2.3, 0, 17, -44)); // above the screen
    const pennants = [0xd8443c, 0xf6e7c1, 0x3a86a8].map(() => []); for (const x of [-15.3, 15.3]) for (let i = 0; i < 56; i++) { const t = i / 55; pennants[i % 3].push({ x, y: 4 - Math.abs(Math.sin(t * Math.PI * 3)) * .7, z: -5 - t * 36, ry: Math.PI / 2 }); } /* along the fences, never in front of the film */ pennants.forEach((l, i) => flags.inner.add(instanced(new THREE.ConeGeometry(.17, .42, 3).rotateX(Math.PI).scale(1, 1, .08), mat([0xd8443c, 0xf6e7c1, 0x3a86a8][i], .8, 0, { side: THREE.DoubleSide }), l, false)));
    for (const [id, name, o, on] of [['clock-tower', '1955: the clock tower', town, 'floor'], ['banner-1955', '1955: the banner', banner, 'air'], ['pennants', '1955: the pennants', flags, 'air']]) movable(D, 'drivein-' + id, name, o.pivot, { egg: true, on, about: 'Only there for the minute after somebody reached 88 in the Overtime.' });
  }
  let mph = 0, flash = 0, sky = null, tower = 0, back = false; const speedo = document.getElementById('speedo'), digits = speedo.querySelector('b');
  const machine = E.machine = overtime(D, { now: () => w.now() + E.skew, luck, eye: camera.position, editing: w.editing, ghost, seated: f => (me.seat && f(me.seat.id)) || [...people.values()].some(p => p.seat && f(p.seat)) });
  D.props.flux = (play, i) => {
    machine.go(i); const old = left('year'); start('year'); if (!here('drivein')) return; flash = 1.4; sfx.play('boom'); w.kick(); w.found('flux'); if (!old) { w.note('That is not the car park you parked in. The sign says 1955.'); if (!w.playing()) setTimeout(() => { if (here('drivein')) sfx.music('slow'); }, 1800); }
  };
  function drive(dt, t) {
    const car = me.seat?.flux, gas = car && w.walking() && w.keys.has('f') && !left('year'); mph = clamp(mph + dt * (gas ? 11.5 : -34), 0, 88); sfx.engine(mph > 1 ? mph / 88 : 0); speedo.hidden = mph < 1; if (mph >= 1) { const s = String(Math.floor(mph)); if (digits.textContent !== s) digits.textContent = s; }
    if (mph > 30) { const k = (mph - 30) / 58 * .006; camera.position.x += (Math.random() - .5) * k; camera.position.y += (Math.random() - .5) * k; } if (mph >= 88) { mph = 0; w.prop('flux:' + machine.spot); }
    machine.update(dt, t, mph, came => { if (!here('drivein') || !w.walking()) return; if (w.playing()) return sfx.play('chime', .5); flash = Math.max(flash, .5); sfx.play('thunder', .5); w.note(came ? 'That car was not there a moment ago.' : 'The strange car is gone. Or it has not been here yet.'); });
    const l = left('year'), on = l > 0; year.visible = on || w.editing(); if (back !== on) { back = on; const G = D.sky.material.uniforms.uGlow.value; sky ??= G.clone(); if (on) G.set(.62, .24, .13); else { G.copy(sky); if (here('drivein')) { flash = 1; sfx.music(null); sfx.play('thunder'); w.note('And back again. Nobody will believe you.'); } } }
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
  const way = route(D, 'drivein-slime', 'Slime route', [[19, 4.2, -9], [13, 2.1, -5], [10.4, 1.75, -3.1], [6.4, 1.6, -5.5], [0, 1.7, -8], [-6.5, 1.9, -8.6], [-13, 1.7, -13], [-6.5, 1.9, -17], [0, 1.6, -17], [6.5, 1.8, -17], [13, 1.9, -12], [10.4, 1.75, -3.4], [14, 2.6, -8], [19, 4.6, -20]].map(p => V(...p)), 'air', 'The slime floats along these points, from the large one to the last. Hide them all and it stays away.'); let scare = 0, seenGhost = false, stole = 0, fled = false;
  /** Any horn at the drive-in. */
  E.honked = () => { if (slime.visible && !scare && here('drivein')) { scare = 2.4; fled = true; sfx.play('fright'); w.found('ghost'); w.note('It dropped the nachos and ran. Floated. Whatever it does.'); } };
  function haunt(dt, t) {
    const path = way(), k = here('drivein') && path ? round('ghost', w.playing()) : -1; if (k < 0) { slime.visible = false; seenGhost = fled = false; scare = 0; return; } if (fled && scare <= 0) { slime.visible = false; return; }
    if (!seenGhost) { seenGhost = true; stole = 0; sfx.play('moan', .8); } slime.visible = true; if (!scare) { const u = clamp(k / 45), p = path.getPointAt(u), q = path.getPointAt(Math.min(1, u + .012)); slime.position.copy(p); slime.position.y += Math.sin(t * 2.3) * .12; if (p.distanceTo(q) > .001) slime.rotation.y += Math.atan2(Math.sin(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - slime.rotation.y), Math.cos(Math.atan2(-(q.x - p.x), -(q.z - p.z)) - slime.rotation.y)) * Math.min(1, dt * 3); const s = 1 + Math.sin(t * 4.1) * .04; slime.scale.set(s, 2 - s, s); }
    else { scare = Math.max(0, scare - dt); const q = 1 - scare / 2.4; slime.position.y += dt * 9 * q; slime.position.z -= dt * 5 * q; slime.rotation.y += dt * 13; slime.scale.set(1 - q * .5, 1 + q * .9, 1 - q * .5); }
    claws.forEach((a, i) => { a.rotation.x = scare ? 1.9 + Math.sin(t * 30 + i) * .4 : .1 + Math.sin(t * 2 + i) * .12; });
    if (!stole && me.held && !scare && slime.position.distanceTo(at(camera.position, D)) < 2.6) { stole = 1; w.drop(); sfx.play('gulp'); w.note('It ate your snack. It ate the packaging too. Somebody should honk at it.'); }
  }

  /* ---------------------------------------------------------------- Ducks on Deck Nine */
  const S = rooms.starship, pond = hung(S.group, 0, 2.7, -12), flock = secret(pond.inner, new THREE.Group()), ducks = []; movable(S, 'starship-ducks', 'Ducks', pond.pivot, { egg: true, on: 'air', about: 'They float around while the ship is at Bathtub, the seventh stop.' }); {
    const m = new THREE.Group(), b = new Builder(m), y = mat(0xffc51f, .22), o = mat(0xff6a13, .3), k = mat(0x08080a, .1); b.geo(y, new THREE.SphereGeometry(.15, 26, 18), 0, 0, 0, 0, 0, 0, [.8, .62, 1.1]).geo(y, new THREE.SphereGeometry(.095, 24, 16), 0, .125, -.085).geo(y, new THREE.ConeGeometry(.055, .12, 16), 0, .055, .155, 1.0).geo(o, new THREE.SphereGeometry(.042, 16, 10), 0, .112, -.178, 0, 0, 0, [1, .42, 1]); for (const s of [-1, 1]) b.geo(k, new THREE.SphereGeometry(.013, 10, 8), s * .045, .152, -.158).geo(y, new THREE.SphereGeometry(.075, 18, 12), s * .105, .015, .02, 0, 0, 0, [.35, .55, 1]); b.flush();
    for (let i = 0; i < 16; i++) { const d = m.clone(); flock.add(d); ducks.push([d, (i * 2.63) % 11 - 5.5, 1.2 + (i * 1.37) % 3, -2.2 - (i * 1.61) % 20]); }
  }
  S.landed = p => { if (p === 6 && here('starship')) { w.found('duck'); sfx.play('quack'); w.note('You have arrived at Bathtub. It squeaks.'); } };
  function float(t) { flock.visible = S.place === 6 || w.editing(); if (!flock.visible || !here('starship')) return; const film = w.playing() && !w.editing(), at = pond.pivot.position; ducks.forEach(([d, x, y, z], i) => { d.visible = !film || Math.abs(x) > 4; d.position.set(x + Math.sin(t * .21 + i) * .7, y + Math.sin(t * .33 + i * 2) * .35 + S.floor(x + at.x, z + at.z + 12), z + Math.cos(t * .17 + i * 3) * .7); d.rotation.set(Math.sin(t * .3 + i) * .7, t * .2 + i, Math.cos(t * .26 + i) * .7); }); }

  /* ---------------------------------------------------------------- Pink next to black and white */
  let checked = 0, pair = false, duo = 0, cast = null; const cut = { a: 0, x: 0, z: 0 };
  function match(dt, t) {
    if (t - checked > .5) {
      // Everybody picks the same two: whoever came in first in each outfit.
      checked = t; const all = [{ id: w.id(), look: me.look, get at() { return me.pos; } }, ...[...people.values()].filter(p => p.zone === me.zone).map(p => ({ id: p.id, look: p.look, get at() { return p.group.position; } }))].filter(q => q.look).sort((a, b) => a.id - b.id), pink = all.filter(q => q.look.outfit === 'rodeo'), dark = all.filter(q => q.look.hat === 'fedora' || q.look.outfit === 'noir');
      let two = null; for (const a of pink) { const b = dark.find(q => q !== a); if (b) { two = [a, b]; break; } } const fresh = two && (!pair || cast?.[0].id !== two[0].id || cast?.[1].id !== two[1].id); if (two && !pair) { start('duo'); w.found('duo'); sfx.play('chime'); w.note('Two very different films walk into a room.'); } pair = !!two; if (two) cast = two; if (fresh && !duo) cut.fresh = true;
    }
    duo = damp(duo, pair && left('duo') ? 1 : 0, 3, dt); if (duo < .004) duo = 0; F.uDuo.value = duo; if (!duo || !cast) return;
    // The line runs halfway between the two, square to the way from one to the other, and follows them. Right next to each other they keep the last one.
    const [p, q] = cast.map(c => c.at), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz), k = cut.fresh ? 1 : 1 - Math.exp(-4 * dt), to = Math.atan2(dz, dx); if (d > .45 || cut.fresh) cut.a += Math.atan2(Math.sin(to - cut.a), Math.cos(to - cut.a)) * k * (cut.fresh ? 1 : clamp((d - .45) / .5)); cut.x += ((p.x + q.x) / 2 - cut.x) * k; cut.z += ((p.z + q.z) / 2 - cut.z) * k; cut.fresh = false;
    const nx = Math.cos(cut.a), nz = Math.sin(cut.a); F.uSplit.value.set(nx, 0, nz, -(nx * cut.x + nz * cut.z));
  }

  /* ---------------------------------------------------------------- The old code on the arcade */
  let typed = []; const cab = foyer.pieces.find(p => p.id === 'fixed-arcade').group;
  addEventListener('keydown', e => {
    if (e.repeat || !here('lobby') || !w.walking() || !cab.visible || me.pos.distanceTo(cab.localToWorld(V(0, 1.2, 0))) > 3) return; typed.push(e.key.toLowerCase()); typed = typed.slice(-CODE.length);
    if (typed.length === CODE.length && CODE.every((k, i) => k === typed[i])) { typed = []; w.prop('arcade'); const g = foyer.game; Object.assign(g, { on: 1, gold: 1, left: 45, score: 0, drops: [] }); w.lock(true); w.found('arcade'); w.note('The golden level. The bucket has teeth now, and the record hangs on the machine for everybody.'); }
  });
  foyer.props.arcade = () => { if (here('lobby')) { sfx.music('win'); party = 4; } }; let party = 0; const beam = lamp(15.8, 2.6, 6.2, 0xffffff, 0, { reach: 9, kind: 'accent', roams: true }); foyer.lamps.push(beam);

  /* ---------------------------------------------------------------- An exit sign that means it */
  const under = E.below = below({ camera, sfx, note: w.note, keys: w.keys, me, found: () => w.found('below') }); let stare = 0, buzzed = false; const signAt = V(0, 0, 0);
  function exits(dt) {
    const r = rooms[me.zone]; let on = false; if (r.exit?.visible && r !== D && !under.on && !under.falling && w.walking() && !me.seat && !w.filled() && (me.moving || 0) < .4) { r.exit.getWorldPosition(signAt); const d = signAt.distanceTo(camera.position); signAt.sub(camera.position).divideScalar(d); on = d < 7 && signAt.dot(camera.getWorldDirection(V(0, 0, 0))) > .986; }
    stare = on ? stare + dt : Math.max(0, stare - dt * 3); if (!stare) buzzed = false; if (stare > .9 && !buzzed) { buzzed = true; sfx.play('buzz'); } if (r.exitLight) r.exitLight.color.setScalar(stare > .9 ? (Math.random() < .4 ? .15 : 1.8) : 1); if (stare > 2.4) { stare = 0; if (r.exitLight) r.exitLight.color.setScalar(1); under.fall(); }
  }

  /* ---------------------------------------------------------------- The rest */
  foyer.met = () => { if (here('lobby') && me.pos.distanceTo(V(-11.4, 0, 5.3)) < 12) w.found('gus'); };
  const books = bookshelf(foyer, { me, prop: w.prop, sfx, near: w.near, seen: () => { if (here('lobby')) w.found('shelf'); } }), room = E.vault = vault(foyer, { complete: w.complete, sfx, me, storm: w.storm });
  /** A line in the chat; `zone` is where it was said. */
  E.chat = (text, zone, id) => { const s = flat(text); if (WORDS.snap.test(s)) { snap(); if (here(zone)) w.found('snap'); } if (WORDS.banana.test(s)) banana(zone, id); if (WORDS.father.test(s) && here(zone)) father(id); };
  E.update = (dt, t) => {
    const edit = w.editing(); for (const m of ghosts) m.visible = edit; for (const [line, now] of routes) line.visible = edit && !!now();
    const l = left('snap'); crumble(l ? clamp(Math.min((STAY.snap - l) / 2.4, l / 2)) : 0); if (dust) { dustMat.uniforms.t.value = STAY.snap - l; if (!l || STAY.snap - l > 6) { dust.parent.remove(dust); dust.geometry.dispose(); dust = null; } }
    runBarry(dt, t); swords(dt, t); shark(dt); ride(dt); stage(t); drive(dt, t); haunt(dt, t); float(t); match(dt, t); exits(dt); books(dt, t); room.update(dt, t);
    const ringing = here('lobby') && phone.visible && round('ring') >= 0 && clockS() - answered > 20; if (ringing && t - rang > 2.4) { rang = t; sfx.play('ring', w.near(phone.localToWorld(V(0, 1.5, 0)))); } horn.rotation.z = ringing && t - rang < 1 ? Math.sin(t * 60) * .09 : 0; tray.visible = clockS() < offer;
    if (here('drivein')) { glow.p = [slime.position.x, slime.visible ? slime.position.y : -5, slime.position.z]; } party = Math.max(0, party - dt); beam.power = party ? 26 * (Math.sin(t * 22) > 0 ? 1 : .2) : 0; if (party) { beam.c.setHSL(t * 1.7 % 1, 1, .55); beam.p = V(0, 2.6, 1.3).applyMatrix4(cab.matrix).toArray(); }
    blink = Math.max(0, blink - dt * .8); flash = Math.max(0, flash - dt * 1.1); F.uFlash.value = clamp(flash); F.uCode.value = damp(F.uCode.value, here('lobby') && left('code') ? 1 : 0, 4, dt); if (F.uCode.value < .004) F.uCode.value = 0; F.uYear.value = damp(F.uYear.value, here('drivein') && left('year') ? 1 : 0, 3, dt); if (F.uYear.value < .004) F.uYear.value = 0;
    E.dim = 1 - Math.sin(blink * Math.PI) * .97;
  };
  /** Before the first picture is taken everything secret is out of sight; its shaders are ready anyway. */
  E.hide = () => { for (const o of hidden) o.visible = false; };
  E.debug = { start, until, LONG, startOf, turnOf, next: k => { let n = Math.floor(w.now() / SLOT) + 1; while (!turnOf(k, n)) n++; return startOf(k, n); }, snap, banana, father, round, set mph(v) { mph = v; }, swim, way };
  return E;
}
