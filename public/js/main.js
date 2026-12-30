import * as THREE from 'three';
import { useLamps, dimLamps, lampUniforms } from './lamps.js';
import { holeMat, detail, lean, cooked, clamp, damp } from './kit.js';
import { DOOR, imax, palace, drivein } from './rooms.js';
import { starship } from './starship.js';
import { LOBBY, SHOP, VAULT, VENUES, HALLS, lobby } from './lobby.js';
import { studio } from './studio.js';
import { surface } from './surface.js';
import { Level } from './level.js';
import { ITEMS, FLAVORS, Toss, makeItem, morsel, nameOf } from './items.js';
import { shareFile, magnetFilm, reached, still, isFile, own, ownIds, fileName, sendSubs, stem, ACCEPT } from './films.js';
import { Subtitles, isSubs, readSubs, labelOf } from './subs.js';
import { subtitleControls } from './subsapp.js';
import { socialsApp } from './socials.js';
import { chat } from './chat.js';
import { RULES, address, browserToken, entrance, leave, voting } from './lobbies.js';
import { myList } from './mylist.js';
import { Post, Mirror, polish } from './post.js';
import { Beam } from './beam.js';
import { Person } from './people.js';
import { COLORS, tidy, newcomer, ownArm } from './looks.js';
import { characterApp } from './character.js';
import { feedbackApp } from './feedback.js';
import { Show, title } from './show.js';
import { youtubeApp } from './youtube.js';
import { peek, ready } from './peek.js';
import { achievements } from './secrets.js';
import { eggs, STAR_CODE } from './eggs.js';
import { rules } from './rules.js';
import { isParty, party } from './party.js';
import * as sfx from './audio.js';
import { ownShush } from './shush.js';

const $ = id => document.getElementById(id);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('rowsix.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('rowsix.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const EDIT = new URLSearchParams(location.search).has('edit');
const EMOTES = ['👏', '😂', '😱', '😭', '❤️', '🤫'];
const KEYS = [['Esc', 'tablet'], ['WASD', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['F', 'use'], ['Click', 'throw; hold to throw harder'], ['Right click', 'toss a handful of popcorn'], ['E', 'eat or drink'], ['X', 'put away'], ['T or Enter', 'chat'], ['party', 'say it in the chat: a party in your room'], ['B', 'shush; again for louder'], ['1 to 6', 'react'], ['Y or N', 'vote'], ['H', 'hold to honk, behind the wheel of a car'], ['G', 'ask somebody to take their hat off'], ['V', 'fill your view with the film'], ['Wheel', 'zoom'], ['L', 'level editor, on the computer that runs RowSix']];

/* ---------------------------------------------------------------- Scene */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, alpha: true, powerPreference: 'high-performance' });
/** The graphics card that draws this page. A chip inside the processor gets a lighter version of everything. */
const CARD = (() => { try { const gl = renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'), s = String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); return (/^ANGLE \([^,]*, ([^,]*)/.exec(s)?.[1] || s).replace(/ \(0x[0-9a-f]+\)| Direct3D.*| vs_.*/gi, '').trim(); } catch { return ''; } })();
const lite = new URLSearchParams(location.search).has('lite') || (/Intel|Radeon\s*(\(TM\))?\s*(Vega|\d{3}M|Graphics)|Adreno|Mali/i.test(CARD) && !/Arc\S* [AB]\d/i.test(CARD)); detail.half = lite;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
// Pictures that never change live on the graphics card alone. Should Windows ever take the card away and give it back, start afresh.
$('view').addEventListener('webglcontextrestored', () => location.reload());
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020103);
const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 260); camera.rotation.order = 'YXZ'; scene.add(camera);
const post = new Post(renderer), mirror = new Mirror();

// Lamps live in lamps.js. These two move along: a breath of ambient light, and the light of the screen with real shadows.
const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1), key = new THREE.SpotLight(0xffffff, 0, 0, 1.15, 0.7, 1.6);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04; key.shadow.camera.near = 0.4;
scene.add(hemi, key, key.target);

const me = { pos: new THREE.Vector3(0, 0, 6.2), vy: 0, yaw: 0, pitch: 0.04, zone: 'lobby', seat: null, held: null, flavor: 0, load: 1, bob: 0, fov: 68, moving: 0, name: 'Guest', ticket: null };
const cells = new Map(), NONE = [];
const rooms = {}, people = new Map(), shows = {}, interactables = [], colliders = [], beams = {}, slides = {};
let mode = 'start', socket, myId = null, offset = 0, bestRtt = Infinity, lanUrl = null, online = false, show, foyer, secrets, awards, editor = null, house = 1, fade = 1, volume = store.get('volume', 80), speed = store.get('speed', 100), low = store.get('low', false), locked = false, gameLock = false;
const now = () => Date.now() / 1000 + offset;
const level = new Level(rooms, { changed: zone => { if (!built) return; layout(); resettle(zone); }, say: t => note(t), rehang: r => { rehang(r); if (built) later(r); }, sky: zone => { if (!built) return; clearTimeout(late[zone]); late[zone] = setTimeout(() => { photograph(rooms[zone]); zoneShown = null; }, 500); } }); const late = {}; let built = false;
const homemade = rules({ level, me, sfx, note, now: () => now(), near: p => near(p), toss: () => toss, send: m => send(m), id: () => myId, rooms, present: () => mode !== 'edit' && mode !== 'start' && !secrets?.below.on, walking: () => mode === 'walk' && !secrets?.below.on && !secrets?.below.falling, editing: () => mode === 'edit', go: zone => { if (me.seat) stand(); enterRoom(zone); sfx.play('door'); }, ship: to => { if (rooms.starship.busy()) return; runProp('jump:' + to); send({ type: 'ship', place: to }); } });

function build() {
  foyer = rooms.lobby = lobby(); scene.add(foyer.group);
  for (const make of [imax, palace, starship, drivein, () => studio(level.lib.room), () => surface(name => level.poster(name))]) {
    const r = make(), v = HALLS[r.name], g = r.group;
    // Each room starts on the far side of the shared 30 cm door wall.
    g.rotation.y = v.rot;
    g.position.set(v.at[0], 0, v.at[1]).add(new THREE.Vector3(0, 0, -0.15).applyEuler(g.rotation));
    g.updateMatrixWorld(true); scene.add(g); rooms[r.name] = r; r.rot = v.rot; r.title = v.title;
    addScreen(r);
    beams[r.name] = new Beam(g, r.lens, r.screen, r.haze); beams[r.name].placeClip();
    for (const s of r.seats) { s.world = g.localToWorld(new THREE.Vector3(s.x, s.y, s.z)); s.yaw = v.rot; }
  }
  // The secrets hang their own things in the rooms, before anything is counted or photographed.
  secrets = eggs({ scene, camera, rooms, foyer, me, people, keys, sfx, note, post, now, near, toss: () => toss, id: () => myId, found: id => awards.found(id), complete: () => awards.complete, prop: n => actions.prop(n), tell: n => send({ type: 'prop', name: n }), arm: () => (armSkins(), { skin, sleeve }), lock: v => { gameLock = v; }, walking: () => mode === 'walk', editing: () => mode === 'edit', filled: () => fill, playing: () => !!shows[me.zone]?.playing, show: () => show, state: () => shows[me.zone],
    kick: () => { gesture.kick = 1; me.pitch = clamp(me.pitch + .06, -1.45, 1.45); }, drop: () => hold(null), spill: k => { me.load *= k; inHand()?.userData.fill?.(me.load); }, storm: (from, to, n) => toss.storm(from, to, low ? n / 3 | 0 : n) });
  rooms.starship.code = STAR_CODE; homemade.star(); for (const s of rooms.drivein.seats) if (!s.world) { s.world = rooms.drivein.group.localToWorld(new THREE.Vector3(s.x, s.y, s.z)); s.yaw = rooms.drivein.rot; }
  foyer.body = rooms.drivein.body; foyer.before = () => foyer.park(carDay + ahead); rooms.drivein.before = () => rooms.drivein.park(carDay + ahead, parked); level.open(); layout(); built = true;
}
/** The day of the cars at Starlite. The server says when a new one starts: in the morning, and never while somebody sits there. */
const today = () => Math.floor((now() - 5 * 3600) / 86400); let carDay = today(), ahead = 0;
/** Does somebody sit in the car on this place? */
const parked = i => [me.seat?.id, ...[...people.values()].map(p => p.seat)].some(id => { if (typeof i === 'string') return id?.startsWith(i); const n = /^drivein:(\d+)$/.exec(id || ''); return n && n[1] >> 2 === i; });
function repark() { if (foyer.park(carDay + ahead)) { level.settle('lobby'); editor?.changed(); } if (rooms.drivein.park(carDay + ahead, parked)) { for (const z of new Set(['drivein', ...[...level.things.values()].filter(t => t.own).map(t => t.zone)])) level.settle(z); editor?.changed(); } }
/** Everything you can bump into and use, worked out again whenever the level changes. */
function layout() {
  interactables.length = colliders.length = 0; cells.clear();
  colliders.push(...secrets.machine.walls());
  colliders.push({ x0: -2.75, x1: -1.79, z0: SHOP.z1 - .2, z1: SHOP.z1, y0: 0, y1: 3, door: secrets.vault.door });
  for (const r of Object.values(rooms)) {
    const w = r.group; w.updateMatrixWorld(true);
    for (const i of r.interact) { const at = w.localToWorld(new THREE.Vector3(i.x, i.y, i.z)), h = i.box && new THREE.Vector3(...i.box).applyEuler(w.rotation).multiplyScalar(.5); interactables.push({ reach: 2.5, ...i, zone: r.name, at, half: h && new THREE.Vector3(Math.abs(h.x), Math.abs(h.y), Math.abs(h.z)) }); }
    for (const c of r.solid || r.colliders || []) {
      const a = w.localToWorld(new THREE.Vector3(c.x0, 0, c.z0)), b = w.localToWorld(new THREE.Vector3(c.x1, 0, c.z1));
      colliders.push({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), y0: c.y0, y1: c.y1, zone: r.name });
    }
  }
  for (const [id, d] of Object.entries(foyer.doors)) {
    const along = HALLS[id].rot === 0, h = DOOR.w / 2;
    colliders.push({ x0: d.x - (along ? h : .12), x1: d.x + (along ? h : .12), z0: d.z - (along ? .12 : h), z1: d.z + (along ? .12 : h), y0: 0, y1: 3, door: d });
  }
  // A grid of one metre squares, so that a thousand kernels only look at what is near them.
  for (const c of colliders) for (let x = Math.floor(Math.max(-80, c.x0 - .3)); x <= Math.min(80, c.x1 + .3); x++) for (let z = Math.floor(Math.max(-170, c.z0 - .3)); z <= Math.min(80, c.z1 + .3); z++) { const k = x * 1000 + z; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c); }
}

/** A seat can move or disappear under you, or under somebody else. */
function resettle(zone) {
  if (me.seat && me.zone === zone) { const s = findSeat(me.seat.id); if (s) { if (s.world.distanceTo(me.pos) > .001 || s !== me.seat) { me.seat = s; me.pos.copy(s.world); } } else stand(); }
}
/** Hangs the screen of Room 5 again after its size changed. */
function rehang(r) {
  const b = beams[r.name]; for (const m of r.hung) { m.geometry.dispose(); m.removeFromParent(); } for (const m of [b.mesh, b.dust, b.flare, ...b.shadows]) m.removeFromParent();
  addScreen(r); beams[r.name] = new Beam(r.group, r.lens, r.screen, r.haze); beams[r.name].placeClip(); if (filmRoom === r.name) { show.room = null; filmRoom = null; } zoneShown = null;
}
function reshape() { const r = rooms.studio; r.shape(level.lib.room); rehang(r); level.settle('studio'); later(r); }
function later(r) {
  clearTimeout(late[r.name]); late[r.name] = setTimeout(() => { for (const m of r.group.children) m.updateMatrixWorld(true); photograph(r); zoneShown = null; }, 500);
}
/** Photographs each room from its middle, twice, so that light bounces off its own walls. */
async function capture() {
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.1, 220, rt), pm = new THREE.PMREMGenerator(renderer);
  hemi.intensity = 0; key.intensity = 0; renderer.shadowMap.autoUpdate = false; lampUniforms.uOutside.value = 1; mirror.uniforms.uMirrorOn.value = 0;
  // Every shader is made here, all at once and in the background, with a black room to reflect until the real one is photographed.
  for (let k = 0; k < 6; k++) { renderer.setRenderTarget(rt, k); renderer.clear(); } const dark = pm.fromCubemap(rt.texture).texture; scene.environment = dark;
  for (const r of Object.values(rooms)) { const mats = new Set(); r.group.traverse(o => { if (o.material?.isMeshStandardMaterial) mats.add(o.material); }); r.mats = [...mats]; for (const m of r.mats) { m.envMap = dark; m.envMapIntensity = 1; } r.group.visible = true; }
  renderer.setRenderTarget(post.main); await renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
  for (const r of Object.values(rooms)) photograph(r, { rt, cam, pm });
  renderer.shadowMap.autoUpdate = false; scene.environment = foyer.env; rt.dispose();
}
/** Takes one room's own light and reflections. Also after Room 5 got other walls. */
function photograph(r, tools) {
  const rt = tools?.rt || new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = tools?.cam || new THREE.CubeCamera(.1, 220, rt), pm = tools?.pm || new THREE.PMREMGenerator(renderer), hid = [];
  if (!tools) { hemi.intensity = key.intensity = 0; mirror.uniforms.uMirrorOn.value = 0; renderer.shadowMap.needsUpdate = false; for (const o of [hand, ...[...people.values()].map(p => p.group), ...(editor?.overlay || [])]) if (o.visible) { o.visible = false; hid.push(o); } const mats = new Set(r.mats); r.group.traverse(o => { if (o.material?.isMeshStandardMaterial) mats.add(o.material); }); r.mats = [...mats]; for (const m of r.mats) m.envMapIntensity = 1; }
    for (const o of Object.values(rooms)) o.group.visible = o === r;
    if (beams[r.name]) for (const m of [beams[r.name].mesh, beams[r.name].dust, beams[r.name].flare]) m.visible = false;
    r.update(0, 0, { house: 1, show: false, steer: 0, sound() {}, say() {}, lock() {} });
    if (r === foyer) useLamps(r, null); else useLamps(null, r); dimLamps((q, k) => q.level(k, 1));
    cam.position.copy(r.group.localToWorld(new THREE.Vector3(...r.envAt)));
    for (let bounce = 0; bounce < 2; bounce++) { cam.update(renderer, scene); const env = pm.fromCubemap(rt.texture).texture; for (const m of r.mats) m.envMap = env; r.env = env; }
  if (!tools) { rt.dispose(); pm.dispose(); r.envNow = undefined; lampKey = ''; for (const o of hid) o.visible = true; }
}

function addScreen(r) {
  const { w, h, y, z } = r.screen, g = r.group;
  const had = new Set(g.children), border = new THREE.Mesh(new THREE.PlaneGeometry(w + .5, h + .5), new THREE.MeshBasicMaterial({ color: 0x020202 })); border.position.set(0, y, z - .03); g.add(border);
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(w, h), holeMat());
  hole.position.set(0, y, z); g.add(hole);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const slide = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); slide.position.set(0, y, z + .02); slide.renderOrder = 5; g.add(slide);
  // The mirror in a wet floor cannot see the page behind the canvas, so it gets the stills instead.
  const ghost = new THREE.Mesh(hole.geometry, new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(pow(texture2D(t,u).rgb,vec3(2.2))*k,1.); }' })); ghost.position.set(0, y, z + .01); ghost.visible = false; g.add(ghost); r.ghost = ghost;
  r.hung = g.children.filter(m => !had.has(m)); slides[r.name] = { mesh: slide, g: c.getContext('2d'), t, last: '' };
}

/** What the screen itself shows when it is not showing the film. */
function drawSlide(name, time) {
  const s = slides[name], st = shows[name], g = s.g, W = 1024, H = 576, active = show?.room === name;
  const pos = st ? st.t + (st.playing ? now() - st.stamp : 0) : 0;
  let want = 'idle'; const clip = name === me.zone && secrets.playing();
  if (clip) want = show.ready && show.loaded === show.id && show.player.getPlayerState() === 1 ? 'film' : 'wait';
  else if (st?.started) {
    if (st.until) want = 'break';
    else if (active && show.stuck === st.rev) want = 'stuck';
    else if (st.waiting) want = 'arrive';
    else if (pos < 0) want = 'count';
    else if (st.playing && (!active || !show.ready || (show.player.getPlayerState() !== 1 && pos < 7))) want = 'wait';
    else want = st.playing || false ? 'film' : 'pause';
  }
  s.mesh.material.opacity = damp(s.mesh.material.opacity, want === 'film' ? 0 : 1, 7, 1 / 60);
  s.mesh.visible = s.mesh.material.opacity > .01;
  s.want = want;
  const tick = want === 'count' ? want + Math.floor(time * 24) : want === 'break' ? want + Math.ceil(st.until - now()) + names.get(st.ids[st.index]) : want === 'wait' || want === 'arrive' ? want + Math.floor(time * 3) + '/' + coming.get(st.ids[st.index])?.eta : want;
  if (want === 'idle' && secrets.dancing) { g.drawImage(secrets.stage, 0, 0, W, H); s.last = ''; s.t.needsUpdate = true; return; }
  if (want === 'film' || tick === s.last) return;
  s.last = tick;
  if (want === 'count') {
    const v = Math.max(1, Math.ceil(-pos)), a = (1 - (-pos % 1)) * Math.PI * 2 - Math.PI / 2;
    g.fillStyle = '#b9b2a2'; g.fillRect(0, 0, W, H); g.fillStyle = '#8f897b'; g.beginPath(); g.moveTo(W / 2, H / 2); g.arc(W / 2, H / 2, 700, -Math.PI / 2, a); g.fill();
    g.strokeStyle = '#211d18'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, H / 2); g.lineTo(W, H / 2); g.moveTo(W / 2, 0); g.lineTo(W / 2, H); g.stroke();
    g.strokeStyle = '#f4efe2'; g.lineWidth = 9; for (const r of [205, 238]) { g.beginPath(); g.arc(W / 2, H / 2, r, 0, 7); g.stroke(); }
    g.fillStyle = '#1b1713'; g.font = '800 320px Urbanist'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, W / 2 + Math.random() * 4, H / 2 + 34 + Math.random() * 5);
    g.fillStyle = 'rgba(20,16,12,.55)'; for (let i = 0; i < 16; i++) g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 3, 2 + Math.random() * 9); g.fillRect(Math.random() * W, 0, 1.5, H);
    if (active && s.beep !== v) { s.beep = v; if (me.zone === name) sfx.play('beep', .5); }
  } else {
    const v = HALLS[name], grad = g.createLinearGradient(0, 0, 0, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (want === 'arrive') { grad.addColorStop(0, '#0b1030'); grad.addColorStop(1, '#04050e'); g.fillStyle = grad; g.fillRect(0, 0, W, H); const c = coming.get(st.ids[st.index]), eta = c?.eta, all = !(arriving.get(st.ids[st.index]) < 100);
      g.fillStyle = '#fff'; g.font = '800 62px Urbanist'; g.fillText(all ? 'One moment' + '.'.repeat(Math.floor(time * 3) % 4) : eta > 90 ? `Starts in about ${Math.round(eta / 60)} minutes` : eta > 2 ? `Starts in about ${eta} seconds` : (eta >= 0 && eta !== null ? 'Almost there' : 'The film is coming in') + '.'.repeat(Math.floor(time * 3) % 4), W / 2, 270);
      g.fillStyle = '#aab4dc'; g.font = '600 34px Urbanist'; g.fillText(all ? 'Going on as soon as everybody is ready.' : c?.slow ? 'It comes in slower than it plays, so expect pauses.' : 'The rest of the film comes in while you watch.', W / 2, 350); }
    else if (want === 'wait') { g.fillStyle = '#030303'; g.fillRect(0, 0, W, H); g.fillStyle = '#7d808a'; g.font = '600 30px Urbanist'; g.fillText('One moment' + '.'.repeat(Math.floor(time * 3) % 4), W / 2, H / 2); }
    else if (want === 'break') {
      const fresh = st.t <= 0; grad.addColorStop(0, '#0b1030'); grad.addColorStop(1, '#04050e'); g.fillStyle = grad; g.fillRect(0, 0, W, H);
      g.fillStyle = '#aab4dc'; g.font = '700 40px Urbanist'; g.fillText(fresh ? 'The film starts in' : 'Break. The film goes on in', W / 2, 130); g.fillStyle = '#ffb52a'; g.font = '900 210px Urbanist'; g.fillText(stamp(Math.max(0, Math.ceil(st.until - now()))), W / 2, 290);
      g.fillStyle = '#fff'; g.font = '700 38px Urbanist'; g.fillText(names.get(st.ids[st.index]) || '', W / 2, 450, 920);
    }
    else if (want === 'pause') {
      grad.addColorStop(0, '#1a34b4'); grad.addColorStop(1, '#0a1550'); g.fillStyle = grad; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '900 190px Urbanist'; g.fillText('Pauze', W / 2, 262);
      g.fillStyle = '#ffb52a'; g.font = '700 40px Urbanist'; g.fillText('Time for popcorn. Press Esc to go on.', W / 2, 408);
    } else {
      grad.addColorStop(0, '#0b1030'); grad.addColorStop(1, '#04050e'); g.fillStyle = grad; g.fillRect(0, 0, W, H); g.fillStyle = v.color; g.font = v.font; g.fillText(v.title, W / 2, 235, 880); g.fillStyle = '#f2f4ff'; g.font = '600 40px Urbanist';
      (want === 'stuck' ? ['This programme will not play here.', 'Press Esc and pick another.'] : ['Take a seat.', 'The show starts when you do.']).forEach((l, k) => g.fillText(l, W / 2, 372 + k * 56));
    }
  }
  s.t.needsUpdate = true;
}

/* ---------------------------------------------------------------- Network */
const send = m => { if (socket?.readyState === 1) socket.send(JSON.stringify(m)); };
let wish = '', club = { code: '', open: false, rule: 'all', host: null }, votes, door;
const token = browserToken(store), muted = new Set();
function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?lobby=${encodeURIComponent(wish)}`);
  let refused = false;
  socket.onopen = () => { send({ type: 'hello', token, name: me.name, color: me.color, look: worn(), langs: [...new Set(navigator.languages.map(l => l.slice(0, 2).toLowerCase()))] }); ping(); };
  socket.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === 'refused') { refused = true; if (mode === 'start') door.refused(m.why); else leave(m.why); } else receive[m.type]?.(m);
  };
  socket.onclose = () => {
    myId = null; for (const p of people.values()) p.remove(); people.clear(); votes.clear(); if (refused) return;
    if (mode === 'start') return door.refused('away');
    if (!connect.told) note('Lost the connection to RowSix. Trying again…'); connect.told = true; setTimeout(connect, 2000);
  };
}
const ping = () => send({ type: 'ping', c: performance.now() });
setInterval(ping, 4000);
const receive = {
  welcome(m) {
    offset = m.now - Date.now() / 1000; bestRtt = Infinity; ping(); ping();
    myId = m.id; lanUrl = m.lan; online = m.online; me.name = m.name; club = m.lobby; wish = club.code; history.replaceState(null, '', address(wish)); $('m-magnet').hidden = !m.magnets || club.open;
    if (mode === 'start') goIn(); drawLobby();
    for (const p of m.players) people.set(p.id, new Person(p, scene));
    rooms.starship.arrive(m.place || 0); Object.assign(shows, m.shows); carDay = m.day ?? today(); if (shows[show?.room]) show.setState(shows[show.room]);
    if (connect.told) note('Connected again.'); connect.told = false;
    sendMove(true); if (me.held) send({ type: 'hold', item: me.held, flavor: me.flavor }); if (me.seat) send({ type: 'sit', seat: me.seat.id });
    homemade.fresh(); if (m.library && m.library !== level.lib.rev) refresh();
    for (const l of m.said || []) if (isParty(l.text)) bash.heard(l.zone, l.at); talk.earlier((m.said || []).map(partyLine), me.name); refreshRemote(); if (m.secrets) awards.merge(m.secrets); if (m.best) foyer.game.record = m.best;
  },
  lobby(m) {
    const old = club; club = m; drawLobby(); refreshRemote();
    if (m.host === myId && old.host !== myId) note('You are the host of this lobby now.'); else if (m.rule !== old.rule) note(RULES[m.rule][1]);
  },
  vote(m) { votes.heard(m, me.name); },
  report(m) { feedback.heard(m); },
  score(m) { foyer.game.record = [m.n, m.name]; if (m.fresh && me.zone === 'lobby') { note(`New golden record on Popcorn Panic: ${m.n}`, m.name); sfx.play('award', .7); } },
  pong(m) { const rtt = (performance.now() - m.c) / 1000; if (rtt < bestRtt * 1.1) { bestRtt = Math.min(bestRtt, rtt); offset = m.now + rtt / 2 - Date.now() / 1000; } },
  join(m) { people.set(m.player.id, new Person(m.player, scene)); note(`${m.player.name} walked in`); talk.event(`${m.player.name} walked in`, now()); },
  link(m) { lanUrl = m.url; online = m.online; if (!$('socials').hidden) fillInvite(); },
  leave(m) { const p = people.get(m.id); if (p) { quiet(p.seat); note(`${p.name} went home`); talk.event(`${p.name} went home`, now()); p.remove(); people.delete(m.id); repark(); } },
  moves(m) { for (const [id, p, r, zone] of m.m) { const q = people.get(id); if (q) { q.to.set(...p); q.toYaw = r; q.zone = zone; } } },
  day(m) { carDay = m.n; repark(); },
  seat(m) { sat(m); repark(); },
  show(m) { shows[m.room] = m.state; if (show?.room === m.room) show.setState(m.state); refreshRemote(); },
  queued(m) { if (m.room === me.zone) (m.title ? Promise.resolve(m.title) : title(m.id)).then(t => note(`added ${t}${m.count > 1 ? ` and ${m.count - 1} more` : ''}`, m.name)); },
  egg(m) { homemade.told(m); },
  note(m) { if (m.room === me.zone) note(m.text); },
  rest(m) { note(`${HALLS[m.room].title} ${shows[m.room]?.t > 0 ? 'goes on' : 'starts'} at ${clockTime(m.until)}`, m.name); sfx.play('chime', .7); },
  chat(m) {
    if (muted.has(m.id)) return; talk.heard(partyLine(m), m.id === myId); const by = people.get(m.id);
    if (isParty(m.text)) { if (bash.heard(m.zone, m.at) && m.zone === me.zone && !secrets.below.on) bash.start(by); else sfx.play('pop', .5); return; }
    by?.say(m.text); sfx.play('pop', .5);
    // You know what happens now.
    const zone = m.id === myId ? me.zone : by?.zone; if (!zone) return; if (isJockey(m.text) && zone === me.zone) { jockey(); awards.found('jockey'); } secrets.chat(m.text, zone, m.id); homemade.chat(m.text, zone, m.id === myId);
  },
  emote(m) { const p = people.get(m.id); if (p && !muted.has(m.id)) { react(p, m.n); if (m.n === 1) foyer.laugh(playIn('lobby')); } },
  throw(m) { launch(m.item, new THREE.Vector3(...m.p), new THREE.Vector3(...m.v), new THREE.Vector3(...m.w), `${m.id}-${m.n}`, m.id, m.load, m.flavor); const p = people.get(m.id); if (p) p.fling = 1; },
  hold(m) { people.get(m.id)?.hold(m.item, m.flavor); },
  eat(m) { const p = people.get(m.id); if (p) p.eat = 1; },
  share(m) { const q = asks.get(m.ref); asks.delete(m.ref); if (m.error) q?.no(new Error(m.error)); else q?.ok(m); },
  subs(m) { subs.failed(m.id, m.label, m.error); note(m.error); },
  magnet(m) { const q = pasted.get(m.ref); if (!q) { if (m.id) send({ type: 'magnet', id: m.id, key: m.key, drop: true }); return; } if ('peers' in m) return q.tell(m.peers); pasted.delete(m.ref); if (m.error) q.no(new Error(m.error)); else q.ok(m); },
  sharing(m) { arriving.set(m.id, m.done); reached(m.id, m.done); coming.set(m.id, m); refreshRemote(); },
  look(m) { people.get(m.id)?.dress(m.look, m.color); },
  prop(m) { runProp(m.name); },
  edit(m) { for (const id of m.del) level.remove(id); for (const i of m.put) level.put(i); if (m.room) { level.lib.room = m.room; reshape(); } editor?.changed(); },
  library() { refresh(); },
};
/** The files on disk changed, by hand, by git or by Claude: shows what they say now. */
let refreshing = null;
/** Somebody sat down or stood up. */
function sat(m) {
  if (m.id !== myId) { const p = people.get(m.id); if (p) { if (p.seat !== m.seat) quiet(p.seat); p.seat = m.seat; if (m.seat) p.zone = m.seat.split(':')[0]; } return; }
  if (m.refused) { note('Somebody is already sitting there.'); if (me.seat) stand(true); return; }
  if (m.seat && me.seat?.id !== m.seat) settle(findSeat(m.seat));
}
const refresh = () => refreshing ??= level.again().then(other => { if (other) reshape(); editor?.changed(true); }).catch(e => note(e.message)).finally(() => { refreshing = null; });
/** The level editor, for whoever sits at the computer that runs RowSix. It is only fetched when you open it. */
async function edit() {
  if (!level.can) return note(level.ok ? 'The level editor opens on the computer that runs RowSix: use the address with localhost there.' : 'Restart RowSix once to use the level editor.');
  if (!editor) { const { Editor } = await import('./editor.js'); editor = new Editor({ level, own: homemade, fly2: id => actions.prop('jump:' + id), sfx, rooms, scene, camera, renderer, me, note, send, reshape, peek: n => { if (n !== undefined) { ahead = n ? ahead + n : 0; repark(); } return ahead; }, HALLS, view: $('view'), enter: zone => { me.zone = zone; const r = rooms[zone], p = r.group.localToWorld(new THREE.Vector3(0, 0, zone === 'lobby' ? 6 : -1.7)); if (me.seat) stand(); me.pos.set(p.x, floorAt(p.x, p.z, zone), p.z); me.y = me.pos.y; sendMove(true); }, leave: resume, floor: (x, z, zone) => floorAt(x, z, zone) }); }
  if (me.seat) stand(); if (fill) setFill(false); hold(null); shut(); mode = 'edit'; wanted++; keys.clear(); held.clear(); letLoose(); showFree(); editor.open();
}
let lastMove = '', lastMoveAt = 0;
/* Going somewhere from the tablet, without the walk. */
function arrive(zone, x, z, yaw) {
  secrets.below.leave();
  if (me.seat) stand(true), send({ type: 'stand' }); gameLock = false; me.zone = zone; me.vx = me.vz = me.vy = 0; me.pos.set(x, floorAt(x, z, zone), z); collide(me.pos); me.pos.y = me.y = floorAt(me.pos.x, me.pos.z, zone); if (yaw !== undefined) { me.yaw = yaw; me.pitch = 0; } sendMove(true); resume();
}
function enterRoom(id) { if (id === 'surface' && !rooms.surface.open) { note('Deck Nine is not at a planet you can walk on. Choose another stop first.'); id = 'starship'; } if (id === 'lobby') return arrive(id, 0, 6.2, 0); const r = rooms[id], p = r.group.localToWorld(new THREE.Vector3(0, 0, -1.7)); arrive(id, p.x, p.z, r.rot); }
/** Next to somebody: in the free seat closest to theirs, or beside them. */
function joinFriend(id) {
  const p = people.get(id); if (!p) return; const theirs = p.seat && findSeat(p.seat);
  if (theirs) { const busy = takenSeats(), free = rooms[p.zone].seats.filter(s => !s.taken && !busy.has(s.id)).sort((a, b) => a.world.distanceTo(theirs.world) - b.world.distanceTo(theirs.world))[0]; if (free) { gameLock = false; send({ type: 'sit', seat: free.id }); return resume(); } }
  const x = p.to.x + Math.cos(p.toYaw) * .9, z = p.to.z - Math.sin(p.toYaw) * .9, ok = inside(p.zone, x, z, -.4); arrive(p.zone, ok ? x : p.to.x, ok ? z : p.to.z, p.toYaw);
}
function sendMove(force) {
  const t = performance.now(); if (!force && t - lastMoveAt < 80) return;
  const m = JSON.stringify({ type: 'move', p: [+me.pos.x.toFixed(2), +me.pos.y.toFixed(2), +me.pos.z.toFixed(2)], r: +me.yaw.toFixed(2), zone: me.zone });
  if (!force && m === lastMove) return;
  lastMove = m; lastMoveAt = t; if (socket?.readyState === 1 && myId) socket.send(m);
}
const near = p => clamp(1 - p.distanceTo(camera.position) / 16);
/** The last reaction is a finger to the lips: heard in the whole room, and a little through the wall. */
const SHUSH = EMOTES.length - 1; let hushed;
function shush() {
  if (elapsed - hushed.at < .45) return; send({ type: 'emote', n: SHUSH }); sfx.play('shush', .8, hushed.go(elapsed)); note(hushed.word, me.name);
}
function react(p, n) { if (n === SHUSH) { const how = p.shush(elapsed); return sfx.play('shush', p.zone === me.zone ? Math.max(.35, near(p.pos)) : near(p.pos) * .25, how); } p.say(EMOTES[n], true); if (n === 0) { p.cheer = 2; sfx.play('clap', near(p.pos)); } }
/** Sounds that belong to a room are heard there only. */
const playIn = zone => s => { if (me.zone === zone) sfx.play(s, .8); };
/** "chicken jockey" however it is typed: capitals, spaces, dashes, stretched letters, either order, and the usual misspellings. */
function isJockey(text) {
  const t = text.normalize('NFKD').toLowerCase().replace(/[^a-z]/g, '').replace(/(.)\1+/g, '$1');
  const bird = 'ch?i(?:ck|c|k)[eio]?ns?', rider = 'jock?(?:ey|y|ie|i|e)';
  return new RegExp(`${bird}${rider}|${rider}s?${bird}`).test(t) || /chi(ck|c|k)[eio]?n\W*jok(ey|y)\b/i.test(text);
}

/** What the chat shows for "party". */
const partyLine = m => isParty(m.text) ? { ...m, text: '🎉 started a party' } : m;
const bash = party({ camera, zone: () => me.zone, open: () => club.open, here: () => [...people.values()].filter(p => p.zone === me.zone), arm: () => (armSkins(), { skin, sleeve }), throwAll: jockey, sound: () => sfx.play('cheer') });
/** Chicken jockey: every seat in the house throws its popcorn, also the empty ones, and a few throw the bucket too. */
function jockey(cheer = 3.5) {
  const zone = me.zone, R = Math.random, here = [...people.values()].filter(p => p.zone === zone), seats = zone === 'lobby' ? [] : rooms[zone].seats, any = l => l[Math.floor(R() * l.length)], wide = k => (R() - .5) * k;
  const ground = (x, z, y = 0) => new THREE.Vector3(x, floorAt(x, z, zone) + .012 + y, z);
  const from = () => { if (here.length && R() < .12) { const p = any(here).pos; return new THREE.Vector3(p.x + wide(.4), p.y + 1.3, p.z + wide(.4)); } if (seats.length) { const s = any(seats).world; return new THREE.Vector3(s.x + wide(.5), s.y + 1.05 + R() * .3, s.z + wide(.5)); } return new THREE.Vector3(wide(LOBBY.x * 1.8), 1.2 + R() * .4, wide(LOBBY.z * 1.7)); };
  // One in six lands around you. In a room the rest falls over the rows and the floor in front, some of it on the seats.
  const to = () => {
    if (R() < .16) { const a = R() * 6.28, r = .35 + R() * 2.2, x = me.pos.x + Math.cos(a) * r, z = me.pos.z + Math.sin(a) * r; if (inside(zone, x, z, -.3)) return ground(x, z); }
    if (!seats.length) return ground(wide(LOBBY.x * 1.9), wide(LOBBY.z * 1.9));
    const s = any(seats).world; if (R() < .3) return new THREE.Vector3(s.x + wide(.36), s.y + (zone === 'drivein' ? .66 : .54), s.z + wide(.3)); const x = s.x + wide(3), z = s.z + wide(3); return inside(zone, x, z, -.3) ? ground(x, z) : ground(s.x, s.z);
  };
  toss.storm(from, to, low ? 1800 : 6500);
  for (let i = 0; i < 20; i++) setTimeout(() => { if (me.zone !== zone) return; const p = from(), q = to(), T = 1.2; toss.throw('popcorn', p, new THREE.Vector3((q.x - p.x) / T, Math.min(6.5, (q.y - p.y) / T + 5.9), (q.z - p.z) / T).clampLength(0, 13), new THREE.Vector3(wide(14), wide(14), wide(14)), `jockey-${performance.now()}-${i}`, 'crowd', .8, 0); }, R() * 2200);
  for (const p of here) { p.cheer = cheer; p.fling = 1; } gesture.kick = 1; sfx.play('riot');
}
/** The horn of the car you drive: everybody at the drive-in hears it, for as long as you hold H. While it sounds, friends are
    told so again and again; when that stops, because a connection dropped, the horn goes quiet by itself. */
let honking = null;
function honk() {
  if (!me.seat?.horn) { if (me.zone === 'drivein') note('Sit behind the wheel to honk: the front seat on the left.'); return; }
  letGo(); const name = me.seat.horn; let n = 0;
  actions.prop(name + ':1');
  honking = { name, timer: setInterval(() => { if (mode !== 'walk' || me.seat?.horn !== name) letGo(); else if (++n % 8 === 0) actions.prop(name + ':1'); }, 100) };
}
function letGo() { if (!honking) return; clearInterval(honking.timer); const { name } = honking; honking = null; actions.prop(name + ':0'); }
/** Somebody who is gone or got up no longer honks. */
const quiet = seat => { const s = seat && findSeat(seat); if (s?.horn) sfx.horn(s.horn, 0); };
function runProp(name) {
  if (name.startsWith('rule:')) { homemade.heard(name.slice(5)); return; }
  if (name.startsWith('saber:')) { secrets.saber(name.slice(6)); return; }
  if (name.startsWith('hat:')) { hatTalk(...name.split(':').slice(1)); return; }
  if (/^horn\d+:/.test(name)) { const [id, on] = name.split(':'); sfx.horn(id, on === '1' && rooms[me.zone].seats.some(s => s.horn === id) ? 2.5 : 0); if (on === '1') secrets.honked(); return; }
  if (name.startsWith('take:')) { const b = toss.bodies.find(k => k.id === name.slice(5)); if (b) toss.drop(b); return; }
  if (name.startsWith('door:')) { const d = foyer.doors[name.slice(5)]; if (d) foyer.props[name]((s) => sfx.play(s, near(new THREE.Vector3(d.x, 1, d.z)))); return; }
  if (/^horn\d+$/.test(name)) secrets.honked();
  const [base, arg] = name.split(':'); // some props carry a value, like jump:3
  for (const r of Object.values(rooms)) if (Object.hasOwn(r.props, base)) r.props[base](s => { const [n, k] = s.split(':'); if (me.zone === r.name && !secrets.below.on) sfx.play(n, n === 'honk' ? 1 : .8, k); }, arg);
}

/* ---------------------------------------------------------------- Walking, sitting, using */
const keys = new Set();
const MOVE = { KeyW: 'f', KeyA: 'l', KeyS: 'b', KeyD: 'r', ArrowUp: 'f', ArrowLeft: 'l', ArrowDown: 'b', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump' };
// Both the WASD positions and the letters themselves work, so AZERTY keyboards are fine either way.
const LETTER = { w: 'f', a: 'l', s: 'b', d: 'r' }, held = new Map();

const local = new THREE.Vector3();
function inside(name, x, z, pad = 0) {
  if (name === 'lobby') return (Math.abs(x) < LOBBY.x + .15 + pad && Math.abs(z) < LOBBY.z + .15 + pad) || (Math.abs(x) < SHOP.x && z < 0 && z > SHOP.z1) || (Math.abs(x) < VAULT.x + .1 && z < 0 && z > VAULT.z - .1);
  const r = rooms[name]; r.group.worldToLocal(local.set(x, 0, z));
  return local.z < 0 + pad && local.z > -r.D - .5 && Math.abs(local.x) < r.W / 2 + .3;
}
function zoneAt(x, z) {
  if (inside('lobby', x, z)) return 'lobby';
  if (me.zone !== 'lobby' && inside(me.zone, x, z, .2)) return me.zone;
  return Object.keys(HALLS).find(n => inside(n, x, z)) || me.zone;
}
function floorAt(x, z, zone, y) {
  const r = rooms[zone]; r.group.worldToLocal(local.set(x, 0, z)); const lx = local.x, lz = local.z; return level.floor(r, lx, lz, r.floor(lx, lz), y);
}
/** Does somebody at this spot stand in something solid? */
const blocks = (c, x, y, z, r) => (c.door ? c.door.open <= .55 : c.zone === me.zone) && y + 1.6 >= c.y0 && y + .3 <= c.y1 && Math.hypot(x - clamp(x, c.x0, c.x1), z - clamp(z, c.z0, c.z1)) < r;
function collide(p) {
  const R = .28;
  for (let pass = 0; pass < 2; pass++) for (const c of colliders) {
    if (!blocks(c, p.x, p.y, p.z, R)) continue;
    const dx = p.x - clamp(p.x, c.x0, c.x1), dz = p.z - clamp(p.z, c.z0, c.z1), d = Math.hypot(dx, dz);
    if (d > 1e-5) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); } else {
      // Came down on top of something: out at the nearest side where there is room, so never into the wall behind it.
      const k = R + .001, out = [[c.x0 - k, p.z], [c.x1 + k, p.z], [p.x, c.z0 - k], [p.x, c.z1 + k]].sort((a, b) => Math.hypot(a[0] - p.x, a[1] - p.z) - Math.hypot(b[0] - p.x, b[1] - p.z)), [x, z] = out.find(([x, z]) => !colliders.some(q => q !== c && blocks(q, x, p.y, z, R * .9))) || out[0];
      p.x = x; p.z = z;
    }
  }
}
function walk(dt) {
  const on = mode === 'walk' && !me.seat && !gameLock && !secrets.below.on && !secrets.below.falling, f = on ? +keys.has('f') - +keys.has('b') : 0, s = on ? +keys.has('r') - +keys.has('l') : 0;
  const run = keys.has('run') ? 5.2 : 2.9, len = Math.hypot(f, s) || 1, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw);
  me.vx = damp(me.vx || 0, (-sn * f + cs * s) / len * run, 11, dt); me.vz = damp(me.vz || 0, (-cs * f - sn * s) / len * run, 11, dt);
  if (me.seat) return;
  const steps = Math.max(1, Math.ceil(Math.hypot(me.vx, me.vz) * dt / .1));
  for (let i = 0; i < steps; i++) {
    const n = me.pos.clone(); n.x += me.vx * dt / steps; n.z += me.vz * dt / steps; collide(n);
    if (colliders.some(c => blocks(c, n.x, n.y, n.z, .02))) { me.vx = me.vz = 0; break; } // squeezed between two things: stay
    // Too high to step onto: jump instead.
    if (floorAt(n.x, n.z, zoneAt(n.x, n.z), me.pos.y) > me.pos.y + .38) { me.vx = me.vz = 0; break; }
    me.pos.x = n.x; me.pos.z = n.z; me.zone = zoneAt(n.x, n.z);
  }
  const ground = floorAt(me.pos.x, me.pos.z, me.zone, me.pos.y), grounded = me.pos.y <= ground + .02 || (me.vy <= 0 && me.pos.y < ground + .3);
  if (grounded && on && keys.has('jump')) me.vy = 4.7;
  if (grounded && me.vy <= 0) { me.pos.y = ground; me.vy = 0; } else { me.vy -= 13 * dt; me.pos.y = Math.max(ground, me.pos.y + me.vy * dt); }
  const v = Math.hypot(me.vx, me.vz); me.moving = v;
  if (grounded && v > .5) { const b = me.bob; me.bob += v * dt * 2.1; if (Math.floor(b / Math.PI) !== Math.floor(me.bob / Math.PI)) sfx.play('step', 1, rooms[me.zone].hard); }
}

const findSeat = id => rooms[id.split(':')[0]]?.seats.find(s => s.id === id);
const takenSeats = () => new Set([...people.values()].map(p => p.seat).filter(Boolean));
function settle(seat) {
  me.seat = seat; me.pos.copy(seat.world); me.zone = seat.id.split(':')[0]; me.yaw = seat.yaw; const s = rooms[me.zone].screen;
  if (seat.flux) helpKeys([['W', 'hold it down and see'], ['H', 'hold to honk'], ['F', 'stand up']], 12000);
  else if (seat.horn) helpKeys([['H', 'hold to honk'], ['F', 'stand up'], ['Esc', 'tablet']], 9000);
  me.pitch = s ? Math.atan2(s.y - (seat.y + seat.eye), seat.z - s.z) * .75 : -.06; sfx.play('sit'); document.body.classList.add('seated');
  if (me.ticket === seat.id) { note('Exactly the seat on your ticket. The usher is moved to tears.'); me.ticket = null; $('ticket').hidden = true; }
}
function stand(quiet) {
  if (!me.seat) return; const s = me.seat, r = rooms[me.zone], w = r.group.localToWorld(new THREE.Vector3(s.exit.x, 0, s.exit.z));
  me.seat = null; me.pos.set(w.x, floorAt(w.x, w.z, me.zone, s.world.y + .1), w.z); collide(me.pos); me.pitch = 0; document.body.classList.remove('seated');
  if (!quiet) send({ type: 'stand' }); sfx.play('sit'); if (me.hatless) hatOff(false);
}

/* Hats stay on in a chair, also in front of you. You can ask; whoever wears it decides. */
const worn = () => me.hatless ? { ...me.look, hat: 'none' } : me.look;
let plea = null, wearer = null, wearerAt = 0, pleaded = {};
/** Off for now: your own look stays what it was, and the hat comes back when you stand up. */
function hatOff(off) { me.hatless = off; send({ type: 'look', color: me.color, look: worn() }); }
/** Whoever wears the hat you look at, if it is close enough to be in your way. */
function findWearer() {
  let found = null, best = .97; if (mode === 'walk' && !fill) { camera.getWorldDirection(dir);
    for (const p of people.values()) if (p.zone === me.zone && !['none', 'headphones', 'gust', 'ogre'].includes(p.look.hat)) {
      const y = p.group.position.y + 1.6; to.copy(p.group.position).setY(y).sub(camera.position); const d = to.length(); if (d > 4.5) continue;
      to.y = clamp(dir.y * d, to.y, to.y + .15 + p.fig.tall); const k = to.normalize().dot(dir); if (k > best) { best = k; found = p; }
    } }
  if (found !== wearer) { wearer = found; wearerAt = elapsed; }
}
/** The G key asks, or says yes; N says no. */
function hatKey(yes) {
  if (plea?.until > elapsed) { const { id } = plea; plea = null; if (yes) hatOff(true); note(yes ? 'Your hat is off. It comes back when you stand up, or with G.' : 'Your hat stays on.'); send({ type: 'prop', name: `hat:${yes ? 'yes' : 'no'}:${id}:${myId}` }); return; }
  if (!yes) return;
  if (wearer) { if (pleaded[wearer.id] > elapsed) return; pleaded[wearer.id] = elapsed + 10; send({ type: 'prop', name: `hat:ask:${wearer.id}:${myId}` }); note(`You asked ${wearer.name} to take that hat off.`); } else if (me.hatless) { hatOff(false); note('Your hat is back on.'); }
}
const HAT_TALK = { ask: 'Hat off, please!', yes: 'All right, the hat is off.', no: 'No. The hat stays on.' };
function hatTalk(what, to, from) {
  const p = people.get(+from), text = Object.hasOwn(HAT_TALK, what) && HAT_TALK[what]; if (!p || !text) return; p.say(text); if (+to !== myId || (what === 'ask' && worn().hat === 'none')) return;
  sfx.play('pop', .5); note(what === 'ask' ? `${text} G takes it off, N keeps it on.` : text, p.name); if (what === 'ask') plea = { id: p.id, name: p.name, until: elapsed + 30 };
}

let target = null, fill = false;
/** The film from edge to edge, as if there were nobody in front of you. */
function setFill(on) { fill = on && me.zone !== 'lobby'; document.body.classList.toggle('fill', fill); if (fill) helpKeys([['V', 'back to the room'], ['Esc', 'tablet']], 5000); }
const dir = new THREE.Vector3(), to = new THREE.Vector3(), aim = new THREE.Vector3();
function look() {
  const last = target?.key; target = null; if (mode !== 'walk' || me.seat || fill) return;
  camera.getWorldDirection(dir); let best = .8;
  const test = (key, at, reach, label, act, bonus = 0, half, station) => {
    // For anything with a size, take the point of it closest to where you look.
    if (half) { const d = clamp(to.copy(at).sub(camera.position).dot(dir), 0, reach); aim.copy(camera.position).addScaledVector(dir, d); aim.set(clamp(aim.x, at.x - half.x, at.x + half.x), clamp(aim.y, at.y - half.y, at.y + half.y), clamp(aim.z, at.z - half.z, at.z + half.z)); at = aim; }
    to.copy(at).sub(camera.position); const d = to.length(); if (d > reach) return;
    // What you were already looking at keeps a small lead, so the choice does not flicker.
    const score = to.divideScalar(d || 1).dot(dir) - d * .035 + bonus + (key === last ? .035 : 0);
    if (score > best && label) { best = score; target = { key, label, act, station, pad: key.pad }; }
  };
  for (const i of interactables) if (i.zone === me.zone || (i.door && i.door === me.zone)) { if (i.station) i.station.point(camera.position, dir); const l = i.label(me); if (l) test(i, i.at, i.reach, l, () => i.act(actions), .06, i.half, i.station); }
  for (const q of homemade.presses()) test(q.key, q.at, 2.6, q.label, q.act, .07, q.half);
  if (!me.held) for (const b of toss.bodies) if (b.still > .4) test(b, b.p, 2.6, `Pick up ${b.load ? nameOf(b.kind, b.flavor) : 'the empty'}`, () => { hold(b.kind, b.load / b.d.count, b.p, b.flavor); actions.prop('take:' + b.id); }, .08);
  {
    const busy = takenSeats(), p = new THREE.Vector3();
    for (const s of rooms[me.zone].seats) if (!s.taken && !busy.has(s.id)) { p.copy(s.world); p.y += .75; test(s, p, 2.4, `Sit ${s.on || (me.zone === 'lobby' ? 'on' : 'in')} ${s.label}`, () => send({ type: 'sit', seat: s.id })); }
  }
}
const actions = {
  get name() { return me.name; }, invite: () => { openPanel('socials'); $('i-copy').focus(); }, sound: s => sfx.play(s), say: t => note(t),
  prop: n => { runProp(n); send({ type: 'prop', name: n }); }, go: zone => { enterRoom(zone); sfx.play('door'); },
  give: (k, st) => {
    const f = st?.flavor || 0, again = me.held === k && me.flavor === f; sfx.play(ITEMS[k].get);
    if (again) { me.fillFrom = me.load; me.load = 1; act.fill = 1; } else { const from = st?.take(); hold(k, 1, from, f); if (!actions.told) { actions.told = 1; helpKeys([['E', ITEMS[k].eat === 'sip' ? 'sip' : 'eat'], ['Click', 'throw, hold for harder'], ['X', 'put away']], 9000); } }
  },
  ticket: () => {
    const names = Object.keys(VENUES), n = names[Math.floor(Math.random() * 4)], list = rooms[n].seats.filter(s => !s.taken), s = list[Math.floor(Math.random() * list.length)];
    me.ticket = s.id; $('ticket-room').textContent = HALLS[n].title; $('ticket-seat').textContent = n === 'drivein' ? s.label.replace(/^c/, 'C') : 'Seat ' + s.label; $('ticket').hidden = false; sfx.play('ticket');
  },
  score: n => { note(`Golden level: ${n}`); send({ type: 'score', n }); const g = foyer.game; if (!g.record || n > g.record[0]) g.record = [n, me.name]; },
  lock: v => { gameLock = !!v; if (v) note('A and D to move the bucket. Leave the burnt ones. F to stop.'); },
};

/* ---------------------------------------------------------------- What you hold, and throw */
const hand = new THREE.Group(), slot = new THREE.Group(), limb = new THREE.Group(), gesture = { kick: 0 }; camera.add(hand); hand.add(slot, limb);
// act counts each movement down from 1 to 0; wind is how far your arm is drawn back.
const act = { take: 0, eat: 0, fling: 0, fill: 0 }, from = new THREE.Vector3(), bits = {}; let wind = 0, winding = false, eating = false, down = 1, lagX = 0, lagY = 0, lastYaw = 0, lastPitch = 0, side = 1, sleeve, skin;
let toss, throws = 0;
function armSkins() { skin ??= new THREE.MeshStandardMaterial({ color: 0xd9a884, roughness: .75 }); sleeve ??= new THREE.MeshStandardMaterial({ color: 0xe8a33c, roughness: .95 }); }
function makeHand() {
  for (const k in ITEMS) for (let f = 0; f < (FLAVORS[k]?.length || 1); f++) { const g = makeItem(k, false, f); g.traverse(o => { o.castShadow = false; }); if (k === 'nachos') g.rotation.x = .3; slot.add(g); hand.userData[k + f] = g; if (ITEMS[k].eat !== 'sip') { const m = bits[k] = morsel(k); m.visible = false; hand.add(m); } }
  // Your own arm: a sleeve in the colour of your jumper and a hand around the snack.
  armSkins(); const part = (g, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const k = new THREE.Mesh(g, m); k.position.set(x, y, z); k.rotation.set(rx, ry, rz); limb.add(k); return k; };
  const arm = new THREE.Vector3(.17, -.27, .36), wrist = new THREE.Vector3(.085, -.075, .055), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), wrist.clone().sub(arm).normalize());
  const fore = part(new THREE.CylinderGeometry(.04, .06, arm.distanceTo(wrist), 28), sleeve, ...arm.clone().lerp(wrist, .5).toArray()), cuff = part(new THREE.TorusGeometry(.037, .009, 10, 28), sleeve, ...wrist.toArray()); fore.quaternion.copy(q); cuff.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2));
  const palm = part(new THREE.SphereGeometry(.04, 24, 18).scale(.62, 1.1, 1), skin, .075, -.045, .03, .2, .5, 0); hand.userData.grip = [palm];
  for (let i = 0; i < 4; i++) { const f = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[.08, 0, .035], [.092, .002, -.008], [.074, .003, -.048], [.035, .002, -.071]].map(p => new THREE.Vector3(...p))), 14, .0112 - (i === 3 ? .0015 : 0), 10), tip = new THREE.SphereGeometry(.0112, 12, 10).translate(.035, .002, -.071); hand.userData.grip.push(part(f, skin, 0, -.012 - i * .0215, 0), part(tip, skin, 0, -.012 - i * .0215, 0)); }
  hand.userData.grip.push(part(new THREE.CapsuleGeometry(.0125, .042, 6, 12), skin, .045, -.012, .068, .3, 0, 1.15));
  hushed = ownShush(camera, { skin, sleeve }); hold(null);
  const zoneOf = (x, z) => inside('lobby', x, z) ? 'lobby' : me.zone !== 'lobby' && inside(me.zone, x, z, .2) ? me.zone : Object.keys(HALLS).find(n => inside(n, x, z)) || me.zone;
  toss = new Toss(scene, {
    floor: (x, z, y) => floorAt(x, z, zoneOf(x, z), y),
    top: (x, z, y) => { const zone = zoneOf(x, z), r = rooms[zone], high = zone === 'lobby' ? z < -9 ? 3.5 : z < -4.6 ? 4.3 : 7 : { imax: 8.6, palace: 7.6, starship: 6.8, drivein: 99, surface: 99, studio: rooms.studio.H }[zone]; r.group.worldToLocal(local.set(x, 0, z)); return level.over(r, local.x, local.z, y, high); },
    boxes: (p, pad) => { const z = zoneOf(p.x, p.z); const near = cells.get(Math.floor(p.x) * 1000 + Math.floor(p.z)); return !near ? NONE : near.filter(c => (c.door ? c.door.open < .55 : c.zone === z) && p.x > c.x0 - pad && p.x < c.x1 + pad && p.z > c.z0 - pad && p.z < c.z1 + pad && p.y > c.y0 - pad && p.y < c.y1 + pad); },
    people: b => { const l = [...people.values()].filter(p => p.id !== b.owner).map(p => ({ p: p.pos, h: p.seat ? 1.35 : 1.8, who: p })); if (b.owner !== 'me') l.push({ p: me.pos, h: me.seat ? 1.35 : 1.8 }); return l; },
    bonk: (c, b) => { if (c.who) { c.who.bump = 1; sfx.play('pop', near(c.p)); } else { gesture.kick = 1; sfx.play('thud'); note(`${people.get(b.owner)?.name || 'Somebody'} hit you with ${nameOf(b.kind, b.flavor)}.`); } },
    sound: (n, p, k) => sfx.play(n, near(p) * k),
  });
}
const inHand = () => me.held && hand.userData[me.held + me.flavor];
function hold(k, load = 1, at, flavor = 0) {
  me.held = k; me.load = load; me.flavor = flavor; wind = 0; winding = false; act.eat = 0; act.fill = 0;
  for (const g of slot.children) g.visible = false; if (k) { inHand().visible = true; inHand().userData.fill?.(load); act.fling = 0; }
  // It travels from where it stood into your hand.
  if (k && at) { act.take = 1; from.copy(camera.worldToLocal(at.clone())); } else act.take = 0;
  send({ type: 'hold', item: k, flavor });
}
function launch(kind, p, v, spin, id, owner, load, flavor) { sfx.play('throw', near(p)); if (kind === 'handful') toss.handful(p, v); else toss.throw(kind, p, v, spin, id, owner, load, flavor); }
/** The whole thing leaves your hand; a handful only works with popcorn. `power` 0..1. */
function throwHeld(handful, power = 0) {
  if (!me.held || secrets.below.on || act.take > .4 || (handful && ((me.held !== 'popcorn' && me.held !== 'worm') || me.load < .02))) return; camera.getWorldDirection(dir); const kind = handful ? 'handful' : me.held, load = me.load, flavor = me.flavor, R = Math.random;
  const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), p = camera.position.clone().addScaledVector(dir, .55).addScaledVector(right, secrets.armed ? -.16 : .16); p.y -= .08;
  const v = dir.clone().multiplyScalar(handful ? 7 : 7.5 + power * 7.5).add(new THREE.Vector3(me.vx || 0, handful ? 2.2 : 2, me.vz || 0)), w = right.clone().multiplyScalar(-(4 + power * 7 + R() * 3)).add(new THREE.Vector3((R() - .5) * 3, (R() - .5) * 4, (R() - .5) * 3)), n = ++throws;
  if (handful) { me.load = Math.max(0, me.load - .11); inHand().userData.fill(me.load); gesture.kick = 1; } else hold(null);
  act.fling = 1; if (power > .5) sfx.play('whoosh');
  launch(kind, p, v, w, `${myId}-${n}`, 'me', load, flavor); send({ type: 'throw', item: kind, n, load, flavor, p: p.toArray(), v: v.toArray(), w: w.toArray() });
}
function bite() {
  if (!me.held || act.eat || act.take > .2 || act.fill) return;
  if (me.load < .01) { note(`Empty. ${me.zone === 'lobby' || me.zone === 'drivein' ? 'Fill it up at the bar, or throw it.' : 'There is more in the lobby, or throw it.'}`); eating = false; return; }
  act.eat = 1; bite.done = false; send({ type: 'eat' });
}
const GRIP = { popcorn: [.03, 0, .02], worm: [.03, -.01, .02], soda: [0, 0, 0], shake: [0, .01, 0], nachos: [.045, -.062, .03], sweets: [.012, 0, 0] };
const ease = t => t * t * (3 - 2 * t), arc = new THREE.Vector3(), MOUTH = new THREE.Vector3(-.01, -.115, -.2);
function moveHand(dt) {
  const rate = { take: 1.9, eat: ITEMS[me.held]?.eat === 'sip' ? .85 : 1.35, fling: 3, fill: 1.1 }; for (const k in act) act[k] = Math.max(0, act[k] - dt * rate[k]);
  if (winding) wind = Math.min(1, wind + dt * 1.5); else wind = damp(wind, 0, 12, dt); gesture.kick = damp(gesture.kick, 0, 7, dt); document.body.style.setProperty('--wind', winding && wind > .12 ? wind.toFixed(2) : 0);
  if (eating) bite(); if (edge && !fill) me.yaw += edge * dt * 1.5; // a browser that never holds the mouse: the side of the window keeps turning
  hushed.update(dt, me.held || secrets.armed, fill);
  down = damp(down, me.held || act.fling ? 0 : 1, me.held ? 9 : 6, dt); hand.visible = down < .98;
  // The hand trails a little behind quick turns.
  const turn = Math.atan2(Math.sin(me.yaw - lastYaw), Math.cos(me.yaw - lastYaw)), tilt = me.pitch - lastPitch; lastYaw = me.yaw; lastPitch = me.pitch; lagX = damp(clamp(lagX + turn * .22, -.07, .07), 0, 9, dt); lagY = damp(clamp(lagY - tilt * .2, -.05, .05), 0, 9, dt);
  const swing = clamp(me.moving / 3), sip = ITEMS[me.held]?.eat === 'sip', e = 1 - act.eat, up = act.eat ? sip ? ease(clamp(Math.min(e / .3, (1 - e) / .3))) : Math.sin(e * Math.PI) : 0, w = ease(wind), f = act.fling ? 1 - act.fling : 0, f2 = act.fling ? Math.sin(Math.min(1, f * 1.5) * Math.PI) : 0;
  hand.position.set(.255 + lagX + Math.cos(me.bob) * .008 * swing + w * .1 - (sip ? up * .235 : up * .05) - f2 * .16, -.245 + lagY + Math.sin(elapsed * 1.5) * .002 + Math.abs(Math.sin(me.bob)) * .013 * swing - down * .42 + w * .1 + (sip ? up * .02 : up * .035) + f2 * .12 - gesture.kick * .03, -.54 + w * .17 + (sip ? up * .2 : up * .03) - f2 * .3 - gesture.kick * .05);
  hand.rotation.set(clamp(me.pitch, -.6, .2) * -.3 + w * .75 + (sip ? up * .5 : 0) - f2 * 1.1, -.12 + lagX * 2, -lagX * 2.4 + w * -.25);
  // A sword of light takes the right hand, so a snack goes over to the left.
  side = damp(side, secrets.armed ? -1 : 1, 12, dt); const flip = side < 0 ? -1 : 1; hand.position.x *= side; hand.rotation.y *= flip; hand.rotation.z *= flip; hand.scale.x = flip;
  const [gx, gy, gz] = GRIP[me.held] || GRIP.soda; limb.position.set(damp(limb.position.x, gx, 14, dt), damp(limb.position.y, gy, 14, dt), damp(limb.position.z, gz, 14, dt));
  const it = inHand(); slot.position.set(0, 0, 0); slot.rotation.set(0, 0, 0); slot.scale.setScalar(1);
  if (act.take) { const t = ease(1 - act.take); hand.updateMatrix(); arc.copy(from).applyMatrix4(hand.matrix.clone().invert()); slot.position.copy(arc).multiplyScalar(1 - t); slot.position.y += Math.sin(t * Math.PI) * .1; slot.rotation.y = (1 - t) * 4; slot.scale.setScalar(1.25 - .25 * t); }
  if (act.fill) { const k = me.fillFrom + (1 - me.fillFrom) * (1 - act.fill); it?.userData.fill?.(k); slot.position.y = Math.abs(Math.sin(act.fill * 22)) * .006 * act.fill; } else if (me.filled !== act.fill) it?.userData.fill?.(me.load); me.filled = act.fill;
  for (const k in bits) { const m = bits[k], on = me.held === k && act.eat > 0 && e < .62; m.visible = on; if (on) { const t = ease(e / .62); hand.updateMatrix(); arc.copy(MOUTH).applyMatrix4(hand.matrix.clone().invert()); m.position.set(0, k === 'nachos' ? .05 : .12 - (1 - me.load) * .1, 0).lerp(arc, t); m.position.y += Math.sin(t * Math.PI) * .07; m.rotation.set(t * 3, t * 2, 0); m.scale.setScalar(t < .12 ? t / .12 : t > .85 ? Math.max(.01, 1 - (t - .85) * 3) : 1); } }
  if (act.eat && !bite.done && e > (sip ? .32 : .58)) { bite.done = true; sfx.play(ITEMS[me.held].eat); me.load = Math.max(0, me.load - 1 / ITEMS[me.held].bites); if (me.load < .02) me.load = 0; it?.userData.fill?.(me.load); }
  slot.scale.x *= flip; // letters on a bucket stay readable
  if (act.eat && !sip && e > .58) hand.position.y += Math.sin((e - .58) * 40) * .0025;
}

/* ---------------------------------------------------------------- Interface */
function note(text, who) {
  const p = document.createElement('p'); if (who) { const b = document.createElement('b'); b.textContent = who + '  '; p.append(b); } p.append(text);
  $('notes').append(p); while ($('notes').children.length > 6) $('notes').firstChild.remove(); setTimeout(() => p.remove(), 9000);
}
let promptText = null;
function prompt(key, text) {
  const t = text ? key + text : ''; if (t === promptText) return; promptText = t; const p = $('prompt'); p.hidden = !text; p.replaceChildren();
  if (text) { const k = document.createElement('kbd'); k.textContent = key; p.append(k, text); }
}
let quietTimer;
function helpKeys(list, ms) {
  const el = $('keys'); el.classList.remove('quiet'); el.replaceChildren(...list.flatMap(([k, t]) => { const b = document.createElement('kbd'); b.textContent = k; return [b, t]; }));
  clearTimeout(quietTimer); quietTimer = setTimeout(() => el.classList.add('quiet'), ms);
}
/* While the tablet and the chat are closed, the mouse looks around. The browser refuses to hold on to it for about a second
 * after Esc, and until you click or press a key after switching windows. The view follows the pointer all the same then, and
 * the next click or key takes hold of it. */
let wanted = 0, refusals = 0, lockedAt = 0, loose = false, blurredAt = -1e9, escDown = false, afterEsc = false, edge = 0;
/** We give the mouse back ourselves, for a panel or the chat. That is not somebody pressing Esc. */
function letLoose() { if (document.pointerLockElement) { loose = true; document.exitPointerLock(); } }
async function grab(clicked) {
  if (locked || !document.hasFocus()) return; const mine = ++wanted;
  for (let i = 0; i < 9 && mine === wanted && mode === 'walk' && !locked; i++) {
    try { await $('view').requestPointerLock(); refusals = 0; return; } catch { if (i === 1) showFree(); await new Promise(r => setTimeout(r, 200)); }
  }
  if (mine === wanted && !locked) { if (clicked) refusals++; showFree(); }
}
/** Not held while you walk: the view follows the pointer without showing it. In another window the pointer shows, and we say how to come back. */
function showFree() { const free = mode === 'walk' && !locked, away = free && !document.hasFocus(); if (!free) edge = 0; document.body.classList.toggle('free', free); document.body.classList.toggle('away', away); $('free').hidden = !away; }
/* The tablet: Esc brings it up on its home screen. */
/** One line typed at a machine in the room, in the place of the chat. */
let asked = null;
function ask(label, then) { asked = then; $('chat').classList.add('asking'); $('chat-text').placeholder = label; $('chat-text').value = ''; openChat(); }
/** The chat in the corner. It stays open after a message, so you can go back and forth while the film runs; Esc closes it. */
function openChat() { mode = 'chat'; wanted++; winding = eating = false; showFree(); keys.clear(); held.clear(); letLoose(); talk.open(); $('chat-text').focus(); }
const APPS = ['home', 'youtube', 'movies', 'mylist', 'remote', 'socials', 'character', 'awards', 'settings', 'feedback'];
let ducked = false, tube, socials, talk, mine, subs, captions, wardrobe, feedback;
function openPanel(id) {
  const fresh = $('tablet').hidden; if (fresh) sfx.play('pop', .4); tube.closePreview();
  document.body.classList.remove('touch'); $('touch-done').hidden = true; talk.close(); $('tablet').hidden = false; for (const a of APPS) $(a).hidden = a !== id;
  mode = 'panel'; wanted++; winding = eating = false; showFree(); keys.clear(); held.clear(); letLoose(); $('t-home').disabled = id === 'home';
  $('t-place').textContent = me.zone === 'lobby' ? 'Lobby' : HALLS[me.zone].title; tick(); refreshRemote(); if (id === 'youtube') tube.show(); if (id === 'socials') { fillInvite(); socials.show(); talk.show(); } if (id === 'mylist') mine.show(); if (id === 'remote') captions?.show(); if (id === 'character') wardrobe.show(); if (id === 'awards') awards.show(); if (id === 'feedback') feedback.show();
}
/** Everything closed, and you walk around again. */
function shut() { editor?.close(); if (asked) $('chat-text').value = ''; asked = null; $('chat-text').placeholder = 'Say something'; tube.closePreview(); $('tablet').hidden = true; for (const a of APPS) $(a).hidden = true; talk.close(); talk.back(); mode = 'walk'; document.body.classList.remove('touch'); $('touch-done').hidden = true; document.activeElement?.blur?.(); showFree(); }
// While Esc is still down, holding the mouse would make the same press let go of it again and open the tablet.
function resume() { shut(); if (escDown) afterEsc = true; else grab(); }
/** What moves by itself on the tablet: the clock and the progress of the film. */
function tick() {
  if ($('tablet').hidden) return; socials.refresh(); refreshExtras(); $('t-time').textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const s = shows[me.zone], d = s ? length(s) : 0;
  for (const el of scrubs) {
    el.hidden = !d; if (d) ready(s.ids[s.index]); if (!d || el.held) continue; const at = clamp(place(s), 0, d), r = el.querySelector('input'); r.max = Math.floor(d); r.value = at; paint(el, at, d);
  }
}
setInterval(tick, 500);
/* The timeline: drag to look for a moment; the film moves for everybody when you let go. */
const scrubs = [...document.querySelectorAll('.scrub')], place = s => s.t + (s.playing ? now() - s.stamp : 0), length = s => show?.state === s && show.ready && show.loaded === s.ids[s.index] ? show.player.getDuration?.() || 0 : 0;
const stamp = t => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, z = String(t % 60).padStart(2, '0'); return h ? `${h}:${String(m).padStart(2, '0')}:${z}` : `${m}:${z}`; };
function paint(el, at, d) { el.querySelector('output').textContent = stamp(at); el.lastElementChild.textContent = stamp(d); const r = el.querySelector('input'); r.style.setProperty('--at', at / d * 100 + '%'); r.setAttribute('aria-valuetext', `${stamp(at)} of ${stamp(d)}`); }
for (const el of scrubs) {
  const r = el.querySelector('input'), tip = el.querySelector('b'), pic = peek(tip.firstChild); let film = null, late;
  const look = t => { const s = shows[me.zone], id = s?.ids[s.index]; if (!id || !+r.max) return; const w = r.offsetWidth, k = clamp(t / r.max), half = Math.min(112, w / 2); tip.hidden = false; tip.lastChild.textContent = stamp(t); tip.style.left = clamp(9 + k * (w - 18), half, w - half) + 'px'; pic.show(id, t, !(arriving.get(id) < 100)); };
  const away = () => { tip.hidden = true; pic.stop(); };
  const go = () => { clearTimeout(late); const s = shows[me.zone]; el.held = false; away(); if (s && s.ids[s.index] === film) ctl('seek', { t: Math.min(+r.value, Math.max(0, r.max - 2)) }); };
  r.oninput = () => { const s = shows[me.zone]; if (!el.held) film = s?.ids[s.index]; el.held = true; clearTimeout(late); paint(el, +r.value, +r.max); look(+r.value); };
  r.onchange = go;
  // Arrow keys step 5 seconds, with Shift 1 second; a held key is sent once it rests.
  r.onkeydown = e => { const by = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]; if (!by) return; e.preventDefault(); r.value = +r.value + by * (e.shiftKey ? 1 : 5); r.oninput(); late = setTimeout(go, 300); };
  r.onpointermove = e => { if (el.held) return; const b = r.getBoundingClientRect(); look(clamp((e.clientX - b.left - 9) / (b.width - 18)) * r.max); };
  r.onpointerleave = () => { if (!el.held) away(); };
}
const here = () => me.zone === 'lobby' ? 'Walk into a room first' : null;
document.addEventListener('pointerlockchange', () => {
  const was = locked; locked = document.pointerLockElement === $('view'); if (locked) { lockedAt = performance.now(); wanted++; if (mode !== 'walk') letLoose(); }
  else if (loose) { loose = false; if (mode === 'walk') grab(); return showFree(); }
  else if (!was) return showFree();
  // Esc opens the tablet. Switching to another window only lets go of the mouse, but the browser can tell us that a moment later.
  if (!locked && mode === 'walk') { winding = eating = false; keys.clear(); held.clear(); const at = performance.now(); setTimeout(() => { if (mode === 'walk' && !locked && document.hasFocus() && !document.hidden && blurredAt < at - 300) openPanel('home'); }, 120); }
  showFree();
});
addEventListener('focus', () => { fresh = true; showFree(); });
// A click next to a panel closes it and gives the mouse straight back.
$('view').addEventListener('click', () => { if (mode === 'panel' || mode === 'chat') resume(); });

const ctl = (op, more = {}) => send({ type: 'ctl', room: me.zone, op, ...more });
let queueKey = '';
function refreshRemote() {
  if ($('tablet').hidden) return; const s = shows[me.zone]; refreshHome(s); refreshMovies(s); if ($('remote').hidden) return;
  $('remote').classList.toggle('lobby', !s); if (!s) { $('r-room').textContent = 'Queue'; $('r-now').textContent = 'Every room has its own queue. Walk into a room to see what is on.'; return; }
  $('r-room').textContent = HALLS[me.zone].title; $('r-toggle').textContent = s.playing || s.waiting ? 'Pause' : 'Play';
  title(s.ids[s.index]).then(t => { $('r-now').textContent = (s.started ? s.until ? `On at ${clockTime(s.until)}: ` : s.waiting ? 'Coming in: ' : s.playing ? 'Now showing: ' : 'Paused: ' : 'Up first: ') + t; });
  for (const li of $('r-queue').children) { const d = arriving.get(li.dataset.id), el = li.querySelector('.coming'); if (el) el.textContent = d === undefined || d >= 100 ? '' : `${d}% in`; }
  const list = $('r-queue'), k = [me.zone, s.index, ...s.ids, ...s.by].join();
  const left = s.ids.length - s.index - 1; $('r-count').textContent = left ? `Up next: ${left} ${left === 1 ? 'video' : 'videos'}` : 'Nothing queued after this one';
  if (k !== queueKey) {
    // Keep the place in the list while others add videos; follow along when the film changes.
    const top = list.scrollTop, follow = refreshRemote.at !== me.zone + s.index; refreshRemote.at = me.zone + s.index;
    queueKey = k; list.replaceChildren(...s.ids.map((id, i) => {
      const li = document.createElement('li'), im = document.createElement('img'), text = document.createElement('span'), name = document.createElement('span');
      const button = (label, cls, act) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.append(label); b.onclick = act; li.append(b); return b; };
      im.src = still(id); im.alt = ''; im.loading = 'lazy'; name.className = 'name'; name.textContent = `Film ${i + 1}`; text.append(name);
      if (id[0] === '~') { const c = document.createElement('small'), d = arriving.get(id); c.className = 'coming'; c.textContent = d === undefined || d >= 100 ? '' : `${d}% in`; text.append(c); }
      if (s.by[i]) { const by = document.createElement('small'); by.textContent = `Added by ${s.by[i]}`; text.append(by); }
      const b = button(im, 'film', () => ctl('jump', { index: i })); b.append(text); b.title = 'Play now'; if (i === s.index) b.setAttribute('aria-current', 'true');
      if (i !== s.index) { if (i !== s.index + 1) button('Play next', 'small', () => ctl('next', { index: i, id })); button('Remove', 'small', () => ctl('remove', { index: i, id })); }
      return li;
    }));
    list.scrollTop = follow ? Math.max(0, (list.children[s.index]?.offsetTop ?? 0) - list.offsetTop) : top;
    // Look titles up only for rows that come into view.
    refreshRemote.seen?.disconnect(); const seen = refreshRemote.seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); title(e.target.dataset.id).then(t => { e.target.querySelector('.name').textContent = t; }); } }, { root: list });
    [...list.children].forEach((li, i) => { li.dataset.id = s.ids[i]; seen.observe(li); });
  }
}
function refreshHome(s) {
  const film = s?.ids[s.index]; $('h-save').hidden = !film || isFile(film); $('h-touch').hidden = !(secrets.clip || s?.started && film && !isFile(film)); $('h-save').textContent = mine.has(film) ? 'Saved' : 'Save';
  $('h-room').textContent = s ? s.until ? `On at ${clockTime(s.until)}` : s.waiting ? 'The film is coming in' : s.started ? s.playing ? 'Now showing' : 'Paused' : 'Up first' : 'RowSix'; $('h-now').classList.toggle('lobby', !s);
  $('h-toggle').textContent = s?.playing || s?.waiting ? 'Pause' : 'Play'; if (!s) { $('h-title').textContent = 'Welcome to the cinema'; $('h-next').textContent = 'Walk into a room to choose what is on. You can already look around on YouTube.'; $('h-still').removeAttribute('src'); return; }
  const id = s.ids[s.index], next = s.ids[s.index + 1], src = still(id); if ($('h-still').getAttribute('src') !== src) $('h-still').src = src; title(id).then(t => { if (shows[me.zone]?.ids[shows[me.zone].index] === id) $('h-title').textContent = t; });
  if (next) title(next).then(t => { const q = shows[me.zone]; if (q?.ids[q.index + 1] === next) $('h-next').textContent = 'Next: ' + t; }); else $('h-next').textContent = 'Nothing queued after this one';
}
/** Films people brought along, in the queue of this room. */
function refreshMovies(s) {
  if ($('movies').hidden) return; $('r-share').disabled = !s || club.open; const list = s ? s.ids.map((id, i) => ({ id, i })).filter(f => isFile(f.id)) : [];
  $('m-count').textContent = club.open ? 'Open lobbies play YouTube only. Make a private lobby to share your own films.' : !s ? 'Walk into a room to share a film there.' : list.length ? 'Shared in this room' : 'No films shared in this room yet';
  $('m-list').replaceChildren(...list.map(({ id, i }) => {
    const li = document.createElement('li'), text = document.createElement('span'), b = document.createElement('b'), small = document.createElement('small'), d = arriving.get(id), on = i === s.index; title(id).then(t => { b.textContent = t; });
    small.textContent = [s.by[i] && `Added by ${s.by[i]}`, s.subs?.[id] && `subtitles: ${s.subs[id].join(', ')}`, FOUND[s.finds?.[id]?.status]?.(s.finds[id]).replace(/^[FLN](?=o)/, c => c.toLowerCase()).replace(/ Pick.*| Try .*/, '').replace(/\.$/, ''), on ? 'on now' : i < s.index ? 'already shown' : 'in the queue', d < 100 && `${d}% in`].filter(Boolean).join(', '); text.append(b, small); li.append(text);
    { const k = document.createElement('button'); k.type = 'button'; k.textContent = 'Find subtitles'; k.disabled = ['busy', 'nokey', 'badkey'].includes(s.finds?.[id]?.status) && !(HOST && s.finds[id].status !== 'busy'); k.onclick = () => askTitle(id); li.append(k); }
    if (own(id)) { const k = document.createElement('button'); k.type = 'button'; k.textContent = 'Add subtitles'; k.onclick = () => { bring.to = id; $('m-subs').click(); }; li.append(k); }
    if (!on) for (const [label, act] of [['Play now', () => ctl('jump', { index: i })], ['Remove', () => ctl('remove', { index: i, id })]]) { const k = document.createElement('button'); k.type = 'button'; k.textContent = label; k.onclick = act; li.append(k); }
    return li;
  }));
}

/* A film from your own computer: button in the remote, or drop the file on the window. */
const asks = new Map(), arriving = new Map(), coming = new Map(), waiting = []; let sharing = null, askNo = 0;
$('r-file').accept = ACCEPT; $('r-share').onclick = () => $('r-file').click(); $('r-file').onchange = e => { const f = [...e.target.files]; e.target.value = ''; bring(f); };
const span = s => s < 90 ? 'about a minute' : s < 5400 ? `about ${Math.round(s / 60)} minutes` : `about ${(s / 3600).toFixed(1)} hours`;
/** Films, and subtitles for them: those that come along, or for a film you are already sharing. */
const along = new Map();
async function addSubs(file, id, film = fileName(id)) { try { const label = labelOf(file, film); await sendSubs(id, label, await readSubs(file)); note(`Subtitles added: ${label}.`); } catch (e) { note(e.message); } }
function bring(files) {
  const films = files.filter(f => !isSubs(f)), fits = (f, name) => stem(f).toLowerCase().startsWith(name.toLowerCase()), s = shows[me.zone];
  for (const f of files.filter(isSubs)) {
    const film = films.find(k => fits(f, stem(k))) || (films.length === 1 && films[0]); if (film) { along.set(film, [...(along.get(film) || []), f]); continue; }
    const ids = ownIds().filter(id => s?.ids.includes(id)), id = ids.find(k => fits(f, fileName(k))) || (own(s?.ids[s.index]) && s.ids[s.index]) || (ids.length === 1 && ids[0]);
    if (id) addSubs(f, id); else note('Subtitles need a film. Choose them together with your film; only whoever shares a film can add them.');
  }
  for (const f of films) shareFilm(f);
}
$('m-subs').onchange = e => { const f = [...e.target.files], id = bring.to; e.target.value = ''; for (const k of f) addSubs(k, id); };
/** One film at a time; more of them line up. */
async function shareFilm(file, zone = me.zone) {
  const say = t => { $('r-share-status').textContent = t + (waiting.length ? ` ${waiting.length} more to go.` : ''); };
  if (club.open) return note('Open lobbies play YouTube only. Make a private lobby to share your own films.');
  if (zone === 'lobby') return note('Walk into a room first, then share the film there.');
  if (sharing) { waiting.push([file, zone]); return; }
  sharing = file; $('m-send').hidden = false; $('m-name').textContent = file.name; const fill = $('m-send').querySelector('i'); fill.style.width = 0;
  try {
    await shareFile(file, info => new Promise((ok, no) => { const ref = ++askNo; asks.set(ref, { ok, no }); send({ type: 'share', ref, ...info }); setTimeout(() => { if (asks.delete(ref)) no(new Error('RowSix did not answer. Try again.')); }, 10000); }),
      id => { if (me.zone !== zone) note(`Go back to ${HALLS[zone].title} to add the film there.`); send({ type: 'ctl', room: zone, op: 'add', ids: [id] }); for (const f of along.get(file) || []) addSubs(f, id, stem(file)); along.delete(file); },
      s => { if (s.done) fill.style.width = s.done * 100 + '%'; say(s.stage === 'check' ? 'Checking whether browsers can play it…' : s.stage === 'removed' ? 'The film was taken out of the queue, so sharing stopped.' : s.stage === 'done' ? `Everything is in.${s.silent ? ' No sound was found in it, so it may play silently.' : ''}`
        : `${Math.floor(s.done * 100)}% shared. ${s.soon < 20 ? 'You can start watching now.' : `Start in ${span(s.soon)} to watch without a break.`} Keep RowSix open until it is all in.${s.silent ? ' No sound was found in it, so it may play silently.' : ''}`); });
  } catch (e) { say(`${file.name}: ${e.message}`); if ($('movies').hidden) note(e.message); } finally { sharing = null; $('m-send').hidden = true; const n = waiting.shift(); if (n) shareFilm(...n); }
}
/* A film from a magnet link. The server fetches it. */
const pasted = new Map(); let calledOff = null;
$('m-stop').onclick = () => calledOff?.abort(new Error('Cancelled. You can paste another link.'));
$('m-magnet').onsubmit = async e => {
  e.preventDefault(); const box = $('m-link'), link = box.value.trim(), zone = me.zone, say = t => { $('m-magnet-say').textContent = t; }, go = $('m-magnet').querySelector('button');
  if (!link) return; if (zone === 'lobby') return say('Walk into a room first, then paste the link there.');
  const stop = calledOff = new AbortController(); go.disabled = true; $('m-stop').hidden = false; say('Looking for people who have this film…');
  try {
    const spot = await new Promise((ok, no) => { const ref = ++askNo; pasted.set(ref, { ok, no, tell: n => say(n ? `Found ${n} ${n === 1 ? 'person' : 'people'}. Asking what is in it…` : 'Looking for people who have this film…') }); send({ type: 'magnet', ref, link }); stop.signal.addEventListener('abort', () => { if (pasted.delete(ref)) { send({ type: 'magnet', ref, cancel: true }); no(stop.signal.reason); } }); setTimeout(() => { if (pasted.delete(ref)) no(new Error('Nobody answered. Try again later.')); }, 150000); });
    say(`${spot.name}: getting the first part…`); const info = await magnetFilm(spot, m => send({ type: 'magnet', ...m }), stop.signal);
    send({ type: 'ctl', room: zone, op: 'add', ids: [spot.id] }); box.value = ''; say(`${spot.name} is in the queue. The rest comes in while you watch.${info.silent ? ' No sound was found in it, so it may play silently.' : ''}`);
  } catch (err) { say(err.message); if ($('movies').hidden) note(err.message); if (stop.signal.aborted) box.select(); } finally { go.disabled = false; $('m-stop').hidden = true; calledOff = null; }
};
addEventListener('dragover', e => { if ([...e.dataTransfer.types].includes('Files')) { e.preventDefault(); document.body.classList.add('drop'); } });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drop'); const files = [...e.dataTransfer.files]; if (!files.length || mode === 'start') return; if (mode === 'edit') return editor.bring(files); if (me.zone !== 'lobby') openPanel('movies'); bring(files); });

function fillInvite() {
  const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), base = localhost ? lanUrl : location.origin;
  const isPublic = base?.startsWith('https:');
  const who = club.open ? 'Whoever opens it lands in this lobby.' : 'Whoever opens it lands in this lobby. The code alone works too, on the front page.';
  $('i-text').textContent = isPublic ? who : online ? 'Getting a public link. This takes a few seconds…' : base ? `This link works on your own network. ${who}` : 'Only this computer can reach RowSix right now. Close it and start “Open RowSix online” to get a link your friends can open anywhere.';
  $('i-link').value = base ? `${base}/?lobby=${club.code}` : ''; $('i-link').parentElement.hidden = !base;
}
/** The lobby you are in, at the top of Socials. The host chooses who works the screens. */
function drawLobby() {
  const mineToSet = club.host === myId; $('l-kind').textContent = club.open ? 'Open lobby' : 'Private lobby, code'; $('l-code').textContent = club.open ? club.title : club.code;
  $('l-rule').value = club.rule; $('l-rule').parentElement.hidden = !mineToSet; $('l-text').textContent = RULES[club.rule][1] + (club.open ? ' YouTube only.' : ''); fillInvite();
}
$('l-rule').append(...Object.entries(RULES).map(([k, [t]]) => new Option(t, k))); $('l-rule').onchange = e => send({ type: 'rule', rule: e.target.value }); $('l-leave').onclick = () => leave();
/** Why this film cannot go into the queue at once, if so. In a vote the others are asked first. */
function waits(ids, when) {
  if (when === 'last') { const s = shows[me.zone], n = s.by.slice(s.index + 1).filter(b => b === me.name).length; return club.open && n >= 3 ? 'You have 3 waiting already' : null; }
  if (club.rule === 'all' || club.host === myId) return null; if (club.rule === 'host') return 'Only the host can do that';
  return [...people.values()].some(p => p.zone === me.zone) ? 'Asking the others' : null;
}
const enqueue = (op, more) => { const no = here(); if (no) return no; const why = waits(more.ids, more.when || 'now'); if (why !== 'Only the host can do that') ctl(op, more); return why || undefined; };
$('i-copy').onclick = async () => { try { await navigator.clipboard.writeText($('i-link').value); } catch { $('i-link').select(); document.execCommand('copy'); } $('i-copy').textContent = 'Copied'; setTimeout(() => { $('i-copy').textContent = 'Copy'; }, 1500); };
$('tablet').onclick = e => {
  const app = e.target.closest('[data-app]')?.dataset.app; if (app) return openPanel(app);
  const op = e.target.dataset?.op, s = shows[me.zone]; if (!op || !s) return;
  const pos = Math.max(0, s.t + (s.playing ? now() - s.stamp : 0));
  const d = length(s), skip = by => ctl('seek', { t: Math.max(0, d ? Math.min(pos + by, d - 2) : pos + by) });
  ({ prev: () => ctl('jump', { index: (s.index + s.ids.length - 1) % s.ids.length }), next: () => ctl('jump', { index: (s.index + 1) % s.ids.length }), toggle: () => ctl(s.playing || s.waiting ? 'pause' : 'play'), back: () => skip(-30), forward: () => skip(30), 'nudge-': () => skip(-5), nudge: () => skip(5) })[op]();
};
for (const v of document.querySelectorAll('.volume')) { v.value = volume; v.oninput = () => { volume = +v.value; store.set('volume', volume); for (const o of document.querySelectorAll('.volume')) o.value = volume; }; }
tube = youtubeApp($('youtube'), {
  playing: () => { const s = shows[me.zone], id = s?.ids[s.index]; return id && !isFile(id) ? id : null; }, duck: v => { ducked = v; },
  saved: id => mine.has(id), save: v => mine.toggle(v), queue: (ids, when) => enqueue('add', { ids, when }), replace: (ids, index) => enqueue('load', { ids, index }),
});
/** Puts a look on: your own sleeve at once, the others a moment later. */
function wearLook(look) {
  me.look = look; me.hatless = false; me.color = look.color; store.set('look', look); store.set('color', look.color); const arm = ownArm(look); sleeve.color.set(arm.sleeve); skin.color.set(arm.hand);
  clearTimeout(wearLook.late); if (myId) wearLook.late = setTimeout(() => send({ type: 'look', color: me.color, look: worn() }), 250);
}
/** The pop-up at the top when you find something. Several wait their turn. */
const prizes = [];
function toast(icon, name, line) { if (icon) prizes.push([icon, name, line]); if (!$('award').hidden || !prizes.length) return; const [i, n, l] = prizes.shift(), e = $('award'); e.querySelector('i').textContent = i; e.querySelector('b').textContent = n; e.querySelector('small').textContent = l; e.hidden = false; sfx.play('award'); setTimeout(() => { e.hidden = true; toast(); }, 5500); }
awards = achievements($('awards'), { store, toast, send: ids => send({ type: 'secrets', ids }), all: () => { note('You found every secret. Go and have a look at the sign about throwing popcorn, at the back of the candy shop.'); sfx.music('win'); } });
wardrobe = characterApp($('character'), { get: () => me.look, set: wearLook, name: () => me.name });
feedback = feedbackApp($('feedback'), { send, about: () => ({ card: CARD, low }) });
mine = myList($('mylist'), { store, stamp, queue: (ids, when, t) => enqueue('add', { ids, when, t }) });
socials = socialsApp($('socials'), {
  people: () => [...people.values()].map(p => ({ id: p.id, name: p.name, color: p.color, sits: !!p.seat, place: p.zone === 'lobby' ? p.seat ? 'On a sofa in the lobby' : 'In the lobby' : p.seat ? `${HALLS[p.zone].title}, ${p.zone === 'drivein' ? '' : 'seat '}${findSeat(p.seat)?.label}` : `Walking around in ${HALLS[p.zone].title}` })),
  rooms: () => ['lobby', ...Object.keys(HALLS)].map(id => { const s = shows[id], n = [...people.values()].filter(p => p.zone === id).length, on = !s ? '' : s.until ? `On at ${clockTime(s.until)}` : s.started ? names.get(s.ids[s.index]) || 'A film' : 'Not started'; return { id, title: s ? HALLS[id].title : 'Lobby', here: me.zone === id, on: [on, n && (n === 1 ? '1 friend' : `${n} friends`)].filter(Boolean).join(', ') || 'Nobody there' }; }),
  join: joinFriend, enter: enterRoom, muted: id => muted.has(id), mute: id => { if (!muted.delete(id)) muted.add(id); }, host: id => club.host === id,
  remove: id => club.host === myId ? 'Remove' : club.rule === 'vote' && club.host !== id ? 'Vote to remove' : null, out: id => send({ type: 'kick', id }),
});
votes = voting([$('vote'), $('t-vote')], { send, title, clock: t => stamp(t), now, note, sound: () => sfx.play('chime', .7) });
const TITLE = document.title;
talk = chat({
  corner: $('chat'), app: $('socials'), zone: () => me.zone, place: z => z === 'lobby' ? 'the lobby' : HALLS[z]?.title || '', time: at => clockTime(at), leave: () => resume(),
  send: (text, room) => { const wait = isParty(text) && bash.wait(me.zone, now()); if (wait) return note(`Still sweeping up the last party. Try again in ${wait} seconds.`); send({ type: 'chat', text, room }); store.set('talked', true); $('chat').classList.add('knows'); },
  seen: () => !document.hidden && ($('tablet').hidden || !$('socials').hidden),
  changed: (n, m) => { $('unread').hidden = !n; $('unread').textContent = n; document.title = n ? `(${n}) ${TITLE}` : TITLE; const b = $('t-said'); b.hidden = !n; if (m) b.textContent = `${m.name}: ${m.text}`; },
});
$('chat').classList.toggle('knows', store.get('talked', false));
document.addEventListener('visibilitychange', () => { if (document.hidden) return; if ($('tablet').hidden) talk.back(); else if (!$('socials').hidden) talk.show(); });
$('h-save').onclick = () => { const s = shows[me.zone], id = s?.ids[s.index]; if (id) title(id).then(t => { mine.toggle({ id, title: t }); refreshRemote(); }); };

/* Subtitles, breaks and start times, in the Queue app. */
const clockTime = t => new Date((t - offset) * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const HOST = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
const FOUND = {
  busy: () => 'Looking for subtitles…', found: f => `Found for ${f.title}. Pick your language.`, none: () => 'No subtitles found. Try the title of the film.', failed: () => 'OpenSubtitles did not answer. Try again with the title.',
  nokey: () => HOST ? 'To find subtitles by itself, RowSix needs a free key. Open “Add subtitle key” in the RowSix folder.' : '', badkey: () => HOST ? 'OpenSubtitles does not accept the key. Open “Add subtitle key” in the RowSix folder.' : 'No subtitles found.',
};
/** Looks subtitles up under a title that somebody types. */
function askTitle(id) { const f = shows[me.zone]?.finds?.[id]; $('m-find').hidden = false; $('m-find').dataset.id = id; $('m-title').value = f?.title.replace(/ \(\d+\)$/, '') || fileName(id).replace(/[._]+/g, ' '); $('m-title').focus(); $('m-title').select(); }
$('m-find').onsubmit = e => { e.preventDefault(); const q = $('m-title').value.trim(); if (q) ctl('subfind', { id: $('m-find').dataset.id, q }); $('m-find').hidden = true; };
function refreshExtras() {
  if ($('remote').hidden) return; const s = shows[me.zone]; $('b-row').hidden = !s || !!s.until; $('b-on').hidden = !s?.until;
  if (s?.until) $('b-text').textContent = `${s.t > 0 ? 'Goes on' : 'Starts'} at ${clockTime(s.until)}, in ${stamp(Math.max(0, s.until - now()))}`;
}
for (const b of document.querySelectorAll('[data-rest]')) b.onclick = () => ctl('rest', { seconds: +b.dataset.rest });
$('b-go').onclick = () => {
  const [h, m] = $('b-at').value.split(':').map(Number); if (!(m >= 0)) return $('b-at').focus(); const at = new Date(); at.setHours(h, m, 0, 0); if (at <= new Date()) at.setDate(at.getDate() + 1);
  ctl('rest', { seconds: (at - new Date()) / 1000 });
};
$('r-reset').onclick = e => { const b = e.target, old = 'Back to the house programme'; clearTimeout(b.timer); if (b.sure) { b.sure = false; b.textContent = old; ctl('reset'); return; } b.sure = true; b.textContent = 'Press again to clear the queue'; b.timer = setTimeout(() => { b.sure = false; b.textContent = old; }, 3000); };
// Full screen keeps Esc for the tablet where the browser allows it; holding Esc always leaves.
$('t-full').onclick = async () => { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen(); await navigator.keyboard?.lock?.(['Escape']); } } catch { note('This browser does not allow full screen here.'); } };
document.addEventListener('fullscreenchange', () => { $('t-full').textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });
/** Once a second: a call a minute before a film starts, and what you have watched. */
const called = {}; let watchedFor = 0, watchedId = null;
setInterval(() => {
  for (const [room, s] of Object.entries(shows)) { const left = s.until ? s.until - now() : 0; if (left > 0 && left <= 60 && called[room] !== s.until) { called[room] = s.until; if (left > 45) { note(`${HALLS[room].title} ${s.t > 0 ? 'goes on' : 'starts'} in one minute.`); sfx.play('chime', .7); } } }
  const s = shows[me.zone], id = s?.ids[s.index]; if (id !== watchedId) { watchedId = id; watchedFor = 0; }
  if (s?.playing && !isFile(id) && length(s) && show.player.getPlayerState?.() === 1 && ++watchedFor >= 20 && watchedFor % 5 === 0) { const at = place(s), d = length(s); title(id).then(t => mine.watched(id, t, Math.min(at, d), d)); }
}, 1000);
$('p-speed').value = speed; $('p-speed').oninput = e => { speed = +e.target.value; store.set('speed', speed); };
$('p-fx').value = store.get('fx', 60); $('p-fx').oninput = e => { store.set('fx', +e.target.value); sfx.setLevel(e.target.value / 100); };
$('p-card').textContent = CARD ? `Drawn by: ${CARD}` : ''; $('p-slow').hidden = !lite;
$('p-low').checked = low; $('p-low').onchange = e => { low = e.target.checked; store.set('low', low); quality(); };
for (const b of document.querySelectorAll('.close')) b.onclick = resume;
$('h-edit').onclick = edit;
$('t-home').onclick = () => openPanel('home'); $('touch-done').onclick = resume;
$('p-keys').replaceChildren(...KEYS.map(([k, t]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = t; d.append(a, b); return d; }));
// Only what a machine asked for comes this way; chat.js sends the messages.
$('chat').addEventListener('submit', () => { const then = asked, t = $('chat-text').value.trim(); if (then) { resume(); then(t); } });

addEventListener('keydown', e => {
  // A held Esc counts once. Alt on its own would send the keyboard to the browser's menu.
  if (e.key === 'Escape') { escDown = true; if (e.repeat) return e.preventDefault(); }
  if (e.key === 'Alt' && (mode === 'walk' || mode === 'edit')) e.preventDefault();
  if (mode === 'panel' || mode === 'chat') { if (e.key === 'Escape') { e.preventDefault(); if (!tube.closePreview()) resume(); } return; }
  if (mode === 'touch') { if (e.key === 'Escape') { e.preventDefault(); resume(); } return; }
  if (mode === 'edit') return editor.key(e);
  if (mode !== 'walk' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), a = MOVE[e.code] || LETTER[k];
  if (a) { e.preventDefault(); if (fill && !me.seat) setFill(false); held.set(e.code, a); keys.add(a); return; }
  if (e.repeat) return;
  if (secrets.below.on && 'fvhgnexc'.includes(k)) { if (k === 'f') secrets.below.use(); return; }
  if (target?.pad && /^(Digit|Numpad)\d$/.test(e.code)) { target.key.type(e.code.slice(-1), actions); return; }
  if (k === 'f') { if (gameLock) { foyer.game.on = 0; gameLock = false; } else if (fill) setFill(false); else if (me.seat) stand(); else target?.act(); }
  else if (k === 'v') { if (me.zone === 'lobby') note('Walk into a room first.'); else setFill(!fill); }
  else if (k === 'h') honk();
  else if ((k === 'y' || k === 'n') && !(plea?.until > elapsed) && votes.answer(k === 'y')) return;
  else if (k === 'g' || k === 'n') hatKey(k === 'g');
  else if (k === 't' || k === 'enter') { e.preventDefault(); openChat(); }
  else if (k === 'e' && me.held) { eating = true; bite(); }
  else if (k === 'x' && me.held) { hold(null); }
  else if (k === 'l' && level.can) edit();
  else if (k === 'b' || e.code === `Digit${SHUSH + 1}`) shush();
  else if (/^Digit[1-6]$/.test(e.code)) { const n = +e.code[5] - 1; send({ type: 'emote', n }); if (n === 0) sfx.play('clap'); if (n === 1) foyer.laugh(playIn('lobby')); note(EMOTES[n], me.name); }
  else if (k === 'escape') openPanel('home');
});
// Any key takes hold of the mouse again, unless it opened something.
addEventListener('keydown', e => { if (mode === 'walk' && !locked && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !['Escape', 'Tab', 'CapsLock'].includes(e.key) && !/^F\d+$/.test(e.key)) grab(); });
/** Hands the mouse to the YouTube player, for an ad or a button in it. */
function touchFilm() { shut(); mode = 'touch'; letLoose(); showFree(); document.body.classList.add('touch'); $('touch-done').hidden = false; }
$('h-touch').onclick = touchFilm;
// A player that was clicked keeps the keyboard, so Esc would not reach us. We take it back once the click is through, or the pointer leaves.
const unframe = () => { if (document.activeElement?.tagName === 'IFRAME') { document.activeElement.blur(); window.focus(); } };
$('tablet').addEventListener('mouseover', e => { if (e.target.tagName !== 'IFRAME') unframe(); });
addEventListener('keyup', e => { if (e.key === 'Escape') { escDown = false; if (afterEsc) { afterEsc = false; if (mode === 'walk') grab(); } } if (e.key.toLowerCase() === 'h') letGo(); if (e.key.toLowerCase() === 'e') eating = false; const a = held.get(e.code); held.delete(e.code); if (a && ![...held.values()].includes(a)) keys.delete(a); });
addEventListener('blur', () => { blurredAt = performance.now(); escDown = afterEsc = false; edge = 0; if (mode === 'touch') setTimeout(() => { if (mode === 'touch') unframe(); }, 500); showFree(); letGo(); keys.clear(); held.clear(); eating = winding = false; });
/** The first move after coming back into the window is a jump from wherever the pointer was. */
let fresh = true;
document.addEventListener('mouseleave', () => { fresh = true; edge = 0; });
$('view').addEventListener('mousedown', e => {
  if (mode !== 'walk') return;
  // The click that takes hold of the mouse never throws anything. Where the browser will not give the mouse at all, clicks throw.
  if (!locked) { if (e.button === 0) { if (refusals > 1) throwHeld(); grab(true); } return; }
  if (performance.now() - lockedAt < 200) return;
  if (e.button === 0 && target?.pad && !me.held) return target.act();
  if (e.button === 2) throwHeld(true); else if (e.button === 0 && me.held && act.take < .4) { winding = true; wind = 0; }
});
addEventListener('mouseup', e => { if (winding && e.button === 0) { const p = wind; winding = false; throwHeld(false, p < .15 ? 0 : p); } });
addEventListener('mousemove', e => {
  if (mode !== 'walk' || (!locked && !document.hasFocus()) || (locked && performance.now() - lockedAt < 60)) return;
  if (!locked) { const x = e.clientX / innerWidth; edge = refusals > 1 ? x < .04 ? 1 : x > .96 ? -1 : 0 : 0; if (fresh) { fresh = false; if (Math.hypot(e.movementX, e.movementY) > 80) return; } }
  if (fill) return;
  const k = .0021 * speed / 100 * me.fov / 68; me.yaw -= clamp(e.movementX, -250, 250) * k; me.pitch = clamp(me.pitch - clamp(e.movementY, -250, 250) * k, -1.45, 1.45);
});
$('view').addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (mode === 'walk') me.fov = clamp(me.fov + Math.sign(e.deltaY) * 4, 26, 76); }, { passive: true });

/* ---------------------------------------------------------------- Every frame */
let filmRoom = null;
let drawn = 0;
function chooseFilm() {
  let want = me.zone === 'lobby' ? null : me.zone;
  // From the lobby you hear the film of the nearest door, muffled.
  let d = 9; const clip = secrets.playing(); if (clip) want = 'clip:' + me.zone; else if (!want) for (const [id, v] of Object.entries(VENUES)) { const k = Math.hypot(me.pos.x - v.at[0], me.pos.z - v.at[1]); if (k < d) { d = k; want = id; } }
  if (me.zone !== 'drivein') sfx.hush();
  if (want !== filmRoom) { filmRoom = want; if (clip) { show.loaded = null; show.enter(want, clip.state, clip.screen, clip.group); } else if (want && shows[want]) show.enter(want, shows[want], rooms[want].screen, rooms[want].group); else show.leave(); }
  if (filmRoom && !show.state && shows[filmRoom]) show.enter(filmRoom, shows[filmRoom], rooms[filmRoom].screen, rooms[filmRoom].group);
  if (clip) return show.setVolume(volume * (ducked ? .12 : me.zone !== 'lobby' ? 1 : clamp(1.15 - camera.position.distanceTo(clip.group.getWorldPosition(new THREE.Vector3())) / 32, .3, 1)) * (secrets.below.on ? .1 : 1));
  const open = foyer.doors[filmRoom]?.open ?? 0;
  show.setVolume(ducked ? volume * .12 : me.zone !== 'lobby' ? volume * (secrets.below.on ? .1 : 1) : filmRoom ? volume * clamp(1 - d / 9) * (.12 + open * .4) : 0);
}
let zoneShown = null, ramp = 0, lampKey = '', filmLight = 0;
const lp = new THREE.Vector3(), filmColor = new THREE.Color(), BLACK = new THREE.Color(0);
function light(dt) {
  const r = rooms[me.zone], out = me.zone !== 'lobby';
  if (zoneShown !== me.zone) {
    zoneShown = me.zone; ramp = .35;
    if (out) { const s = r.screen; key.position.copy(r.group.localToWorld(lp.set(0, s.y, s.z + .5))); key.target.position.copy(r.group.localToWorld(lp.set(0, r.outdoors ? 0 : -1.5, s.z + 17))); key.angle = 1.2; } else { key.position.set(0, 7, 2.2); key.target.position.set(0, 0, 2.19); key.angle = 1.2; key.color.set(0xf0e6ff); }
    key.target.updateMatrixWorld(); scene.environment = r.env;
    if (mode !== 'start') { $('venue').textContent = out ? r.title : 'RowSix'; $('venue').classList.add('on'); clearTimeout(light.h); light.h = setTimeout(() => $('venue').classList.remove('on'), 2400); if (out && !light.told) { light.told = 1; helpKeys([['F', 'sit down'], ['Esc', 'queue, subtitles and more']], 14000); } }
    refreshRemote(); votes.moved(me.zone);
  }
  ramp = Math.min(1, ramp + dt * 1.5);
  const st = shows[me.zone], pos = st ? st.t + (st.playing ? now() - st.stamp : 0) : 0, dark = mode !== 'edit' && out && st?.started && st.playing && pos > -5;
  house = damp(house, dark ? 0 : 1, dark ? .9 : 1.6, dt);
  if (out) {
    const lit = slides[me.zone].want, k = lit === 'film' ? show.brightness * 1.5 : lit === 'count' ? .55 : lit === 'wait' || lit === 'arrive' ? .06 : .12;
    filmColor.copy(lit === 'film' ? show.color : filmColor.set(0xdfe4ff)); const m = Math.max(filmColor.r, filmColor.g, filmColor.b, .02); filmColor.multiplyScalar(1 / m);
    key.color.lerp(filmColor, 1 - Math.exp(-9 * dt)); filmLight = damp(filmLight, k, 9, dt); key.intensity = filmLight * 120 * r.key;
    hemi.color.copy(key.color); hemi.groundColor.copy(key.color).multiplyScalar(.35); hemi.intensity = filmLight * .16 + (r.ambient || 0) * .3;
  } else { filmLight = 0; key.intensity = damp(key.intensity, 42, 4, dt); hemi.intensity = 0; }
  // Only the rooms in view have their lamps loaded.
  const other = Object.values(rooms).find(q => q !== foyer && q.group.visible), k = [foyer.group.visible, other?.name].join();
  if (k !== lampKey || foyer.relit || other?.relit) { lampKey = k; foyer.relit = false; if (other) other.relit = false; useLamps(foyer.group.visible ? foyer : null, other); }
  const h = q => q === foyer ? 1 : q === r ? house : shows[q.name]?.playing ? 0 : 1;
  dimLamps((q, kind) => q.level(kind, h(q)));
  for (const q of [foyer, other]) if (q) { const e = q === foyer ? 1 : .012 + .988 * h(q) ** 1.5 + (q === r ? filmLight * .05 : 0), n = q.pulse || q.wrath > .1 ? .1 : q.outdoors ? Math.max(.35, e) : e; if (q.envNow !== n) { q.envNow = n; for (const m of q.mats) m.envMapIntensity = n; } }
  scene.environmentIntensity = r.envNow ?? 1; post.finalMat.uniforms.uExposure.value = (EXPOSURE[me.zone] || 1) * ramp;
}
const CORNERS = [['starship', 'drivein'], ['imax', 'palace']];
const EXPOSURE = { lobby: 1, imax: 1, palace: 1, starship: 1, drivein: 1, surface: 1 };

const names = new Map();
function board() {
  const info = {}, name = id => { if (!id) return ''; if (!names.has(id)) { names.set(id, ''); title(id).then(t => names.set(id, t)); } return names.get(id); };
  for (const [k, s] of Object.entries(shows)) { const id = s.ids[s.index], next = s.ids[s.index + 1]; info[k] = { id, title: name(id), playing: s.playing, nextId: next, nextTitle: name(next) }; }
  if (Object.keys(info).length) foyer.board(info);
}

/** When the ship leaves, whoever is still on the ground is taken aboard. */
let ground = null;
function aground() {
  const S = rooms.surface; if (me.zone !== 'surface') { ground = null; return; } if (S.fresh) { S.fresh = false; later(S); }
  if (mode === 'edit') ground = null; else if (ground === null && S.open) ground = S.at; else if (!S.open || ground !== S.at) { ground = null; enterRoom('starship'); sfx.play('warp'); note('The ship is leaving. It picked you up just in time.'); }
}
const camLocal = new THREE.Vector3(), clock = new THREE.Clock();
/** One number for everything that throws a shadow and where it is. While it stays the same, so do the shadows. */
let stood = 0; const word = new Float32Array(1), wordBits = new Uint32Array(word.buffer);
function stillness() {
  let h = key.shadow.map ? 7 : 1; const add = v => { word[0] = v; h = Math.imul(h ^ wordBits[0], 16777619) + (h >>> 15) | 0; }, place = m => { for (let i = 0; i < 15; i++) if (i % 4 !== 3) add(m.elements[i]); };
  place(key.matrixWorld); place(key.target.matrixWorld); add(key.angle);
  scene.traverseVisible(o => { if (!o.isMesh || !o.castShadow) return; add(o.id); place(o.matrixWorld); add(o.geometry.attributes.position.version + o.geometry.drawRange.count % 1e6); if (o.isInstancedMesh) { add(o.count); add(o.instanceMatrix.version); } });
  return h;
}
/** Behind Row Six there is nothing of the cinema to see, so that whole picture is skipped. */
function beneath(dt, t) {
  target = null; $('dot').classList.remove('on'); prompt('F', mode === 'walk' ? secrets.below.label() : null); drawn = performance.now(); chooseFilm(); show.sync(); show.paint(t); if (slides[me.zone]) drawSlide(me.zone, t); secrets.update(dt, t); show.render(false); if (++frames % 12 === 0) sfx.ambience({ palace: .12 }); sendMove();
  renderer.shadowMap.needsUpdate = false; const u = post.finalMat.uniforms, e = u.uExposure.value, duo = u.uDuo.value; u.uExposure.value = secrets.below.dim; u.uDuo.value = 0; post.render(secrets.below.scene, camera, t, show.film, 0); u.uExposure.value = e; u.uDuo.value = duo; zoneShown = null;
}
let floors = null, elapsed = 0, slow = 0, frames = 0, lowered = false, raised = false;
function frame() {
  const dt = Math.min(clock.getDelta(), .1), t = elapsed += dt;
  walk(dt);
  const eye = me.seat ? me.seat.eye : 1.62 + Math.abs(Math.sin(me.bob)) * .035 * clamp(me.moving / 3);
  if (mode === 'start') { camera.position.set(Math.sin(t * .09) * 2.4, 1.75, 6.4); camera.rotation.set(.1, .1 + Math.sin(t * .09) * .22, 0); } else {
    me.eye = damp(me.eye ?? eye, eye, me.seat ? 7 : 14, dt); const step = me.y ?? me.pos.y; me.y = me.vy || Math.abs(step - me.pos.y) > 1 ? me.pos.y : damp(step, me.pos.y, 13, dt); camera.position.set(me.pos.x, me.y + me.eye, me.pos.z); camera.rotation.set(me.pitch, me.yaw, 0);
  }
  if (fill && me.zone === 'lobby') setFill(false);
  if (mode === 'edit') editor.fly(dt); const wide = mode === 'edit' ? 62 : fill ? 50 : me.fov; let close = .08;
  const under = secrets.below; if (under.on || under.falling) { under.update(dt, mode === 'walk'); if (under.falling) camera.position.y -= under.drop; }
  if (camera.fov !== wide) { camera.fov = fill || Math.abs(camera.fov - wide) < .05 ? wide : damp(camera.fov, wide, 10, dt); camera.updateProjectionMatrix(); }
  if (fill) { const r = rooms[me.zone], s = r.screen, half = Math.tan(camera.fov * Math.PI / 360), d = Math.max(s.h / 2 / half, s.w / 2 / half / camera.aspect); camera.position.copy(r.group.localToWorld(lp.set(0, s.y, s.z + d))); camera.rotation.set(0, r.rot, 0); close = d - .3; }
  // Whatever stands between you and the film is cut away.
  if (camera.near !== close) { camera.near = close; camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  if (under.on) return beneath(dt, t);
  look(); findWearer(); const tip = mode !== 'walk' ? null : gameLock ? null : me.seat ? (elapsed - (me.satAt ??= elapsed) < 6 ? 'Stand up' : null) : target?.label; if (!me.seat) me.satAt = undefined;
  if (mode === 'walk' && plea?.until > elapsed) prompt('G', `Take your hat off for ${plea.name}, or press N to keep it on`); else if (!tip && !gameLock && wearer && elapsed - Math.max(wearerAt, (me.satAt ?? -6) + 6) < 6) prompt('G', `Ask ${wearer.name} to take that hat off`); else prompt('F', tip);
  moveHand(dt); if (fill || mode === 'edit') hand.visible = false; bash.update(dt, fill || secrets.armed ? 0 : 2 - !!(me.held || act.fling) - !!hushed.k); for (const r of Object.values(rooms)) if (r.group.visible && r.stations) for (const st of r.stations) st.update(dt, t, target?.station === st);
  $('dot').classList.toggle('on', !!target);

  // Doors stay open while somebody stands in them.
  const all = [me.pos, ...[...people.values()].map(p => p.pos)];
  for (const d of Object.values(foyer.doors)) if (d.open > .3 && all.some(p => Math.hypot(p.x - d.x, p.z - d.z) < 1.5)) d.until = Math.max(d.until, performance.now() + 700);
  drawn = performance.now(); chooseFilm(); show.sync(); show.paint(t); subs.update(drawn);

  for (const [name, r] of Object.entries(rooms)) {
    const door = foyer.doors[name], out = name !== 'lobby';
    r.group.visible = name === me.zone || (out ? me.zone === 'lobby' && door?.open > .01 : foyer.doors[me.zone]?.open > .01);
  }
  // These rooms overlap at their corners, which nobody can see until both doors are open. The nearest door wins, the other one shuts.
  if (me.zone === 'lobby') for (const pair of CORNERS) if (pair.every(n => rooms[n].group.visible)) {
    const far = n => Math.hypot(foyer.doors[n].x - me.pos.x, foyer.doors[n].z - me.pos.z), [a, b] = pair, keep = far(a) < far(b) ? a : b, lose = keep === a ? b : a;
    rooms[lose].group.visible = false; const d = foyer.doors[lose]; d.until = 0;
  }
  for (const [id, d] of Object.entries(foyer.doors)) d.both.visible = me.zone === 'lobby' || me.zone === id;
  foyer.outside.visible = me.zone === 'lobby'; lampUniforms.uOutside.value = +foyer.outside.visible; light(dt);
  // Marquees and doors belong to the lobby but the doors are also seen from inside.
  const ctx = { house, show: false, cam: null, steer: gameLock ? +keys.has('r') - +keys.has('l') : 0, sound: s => sfx.play(s), say: note, lock: actions.lock, score: actions.score };
  aground(); foyer.update(dt, t, ctx); level.update(dt, [me.pos, ...[...people.values()].map(p => p.pos)], mode !== 'edit' && !!shows.starship?.playing && !!shows.starship.started); secrets.update(dt, t); homemade.update(); post.finalMat.uniforms.uExposure.value *= secrets.dim * secrets.below.dim * homemade.dim;
  for (const name of Object.keys(HALLS)) {
    const r = rooms[name], st = shows[name]; if (!r.group.visible) continue;
    drawSlide(name, t); r.group.worldToLocal(camLocal.copy(camera.position));
    r.update(dt, t, { house: name === me.zone ? house : st?.playing ? 0 : 1, show: !!st?.started, cam: camLocal });
    const crowd = [...people.values()].filter(p => p.zone === name && !p.seat).map(p => ({ ...r.group.worldToLocal(p.pos.clone()), height: 1.7 }));
    if (me.zone === name && !me.seat) crowd.push({ ...r.group.worldToLocal(me.pos.clone()), height: 1.7 });
    beams[name].update(t, dt, slides[name].want === 'idle' || slides[name].want === 'stuck' ? .3 : st?.playing ? 1 : .35, show.film, show.brightness, camLocal, crowd); if (fill) for (const m of [beams[name].mesh, beams[name].dust, beams[name].flare]) m.visible = false;
  }
  for (const p of people.values()) p.update(dt, t, p.seat ? findSeat(p.seat) : null, rooms[p.zone]?.group.visible ?? false, p.zone === me.zone && house < .5);
  toss.update(dt); sendMove(); if (frames % 40 === 0) board();
  if (++frames % 12 === 0) {
    const l = {}; if (me.zone === 'lobby') l.lobby = .1; else { l[me.zone] = me.zone === 'drivein' ? .035 : .1; const r = rooms[me.zone], d = r.group.worldToLocal(lp.copy(camera.position)).distanceTo(r.lens); const s = shows[me.zone], into = s?.playing ? s.t + now() - s.stamp : Infinity;
      // The projector is heard during the countdown, and dies away over the first ten seconds of the film.
      l.projector = .2 / (1 + d * .55) * clamp(1 - into / 10) ** 2; } sfx.ambience(l);
  }
  // Places are worked out once for the mirror, the shadows and the picture together.
  scene.updateMatrixWorld();
  if (frames % 2 === 0 && key.castShadow) { const s = stillness(); renderer.shadowMap.needsUpdate = s !== stood; stood = s; } else renderer.shadowMap.needsUpdate = false;
  const wet = !low && rooms[me.zone].mirror; mirror.uniforms.uMirrorOn.value = wet ? 1 : 0;
  if (wet) {
    const r = rooms[me.zone], g = r.ghost, film = g && slides[me.zone].want === 'film'; floors ??= Object.values(rooms).flatMap(q => q.mirror ? q.group.children.filter(m => m.material === q.mirror) : []); for (const m of floors) m.visible = false; hand.visible = false;
    if (film) { g.visible = true; g.material.uniforms.t.value = show.film; g.material.uniforms.k.value = 1.6; }
    if (!lite || frames % 2) { const sword = secrets.mine.visible; secrets.mine.visible = false; mirror.render(renderer, scene, camera); secrets.mine.visible = sword; } for (const m of floors) m.visible = true; hand.visible = !fill && mode !== 'edit'; if (g) g.visible = false;
  }
  post.render(scene, camera, t, show.film, me.zone !== 'lobby' && !fill && slides[me.zone].want === 'film' ? .5 : 0);
  show.render(filmRoom?.startsWith('clip') || (!!filmRoom && rooms[filmRoom].group.visible));
  // Lower the resolution in steps while this computer cannot keep up, and raise it again once if there is room. Long gaps are the browser pausing the page.
  if (document.visibilityState === 'visible' && mode === 'walk' && dt < .1 && pace === 60) {
    slow = dt > .028 ? Math.max(0, slow) + 1 : dt < .019 ? Math.min(0, slow) - 1 : slow * .98;
    if (slow > 90 && ratio > .6) { ratio = Math.max(.6, ratio - .15); slow = 0; lowered = true; resize(); }
    if (slow < -900 && lowered && !raised && ratio < 1) { ratio = Math.min(1, ratio + .15); slow = 0; raised = true; resize(); }
  }
}
let ratio = 1, pace = 60, due = 0, touched = 0;
for (const e of ['mousemove', 'mousedown', 'keydown', 'wheel']) addEventListener(e, () => { touched = performance.now(); }, { passive: true });
/** A fast screen may ask for 144 pictures a second or more; 60 look the same here and cost far less. Half of that will do while
 *  you sit still, have the tablet open or work in another window. The film itself always plays at its own speed. */
function paced() {
  const t = performance.now(), still = me.seat && !me.held && t - touched > 3000 && !toss.bodies.length && !toss.rain?.mesh.visible;
  pace = mode !== 'start' && (mode === 'panel' || still || !document.hasFocus()) ? 30 : 60;
  if (t < due - 2) return; due = Math.max(due + 1000 / pace, t); if (due - t > 1000 / pace) due = t + 1000 / pace; frame();
}
function quality() { ratio = low ? .7 : lite ? .85 : Math.min(devicePixelRatio, 1.25); post.main.samples = low || lite ? 2 : 4; key.castShadow = !low; post.quality = !low; resize(); }
function resize() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); post.resize(renderer.domElement.width, renderer.domElement.height); mirror.resize(renderer.domElement.width, renderer.domElement.height, lite ? .28 : .4); show?.resize(w, h); }
addEventListener('resize', resize);

/* ---------------------------------------------------------------- Opening night */
$('colors').replaceChildren(...Object.entries(COLORS).map(([c, label]) => { const r = document.createElement('input'); r.type = 'radio'; r.name = 'color'; r.value = c; r.style.setProperty('--c', c); r.checked = c === store.get('color', '#e8a33c'); r.ariaLabel = r.title = label; return r; }));
$('name').value = store.get('name', '');
door = entrance($('enter'), to => {
  wish = to; me.name = $('name').value.trim() || 'Guest'; store.set('name', me.name);
  const color = document.querySelector('[name=color]:checked')?.value || '#e8a33c', saved = store.get('look', null); wearLook(saved ? tidy(saved, color) : newcomer(color));
  sfx.startAudio(); sfx.setLevel(store.get('fx', 60) / 100); connect();
});
/** The lobby let you in. */
function goIn() {
  $('start').classList.add('gone'); $('start').inert = true; $('hud').hidden = false; mode = 'walk'; document.activeElement?.blur(); if (EDIT) edit(); else grab(true);
  show.open().catch(() => note('YouTube is out of reach, so the screens stay dark. Check the internet connection and reload.'));
  helpKeys([['WASD', 'walk'], ['F', 'use'], ['Shift', 'run'], ['Esc', 'tablet']], 16000);
  note(club.open ? `This is ${club.title}, an open lobby. ${RULES.vote[1]}` : `You are in private lobby ${club.code}. Friends get in with that code, or with the link in Socials.`);
}
const over = { rev: null, at: 0 }; // the last film end we told about, so that it is not told every frame
async function start() {
  // Signs are painted onto textures, so their lettering has to be here first.
  await Promise.race([Promise.all(['400 40px Limelight', '400 40px Michroma', '400 40px Yellowtail', '600 40px Urbanist', '700 40px Urbanist', '800 40px Urbanist', '900 40px Urbanist'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 5000))]).catch(() => {});
  await level.read().catch(e => console.warn(e.message)); $('h-edit').hidden = !level.can; if (EDIT) $('go').dataset.say = 'Open the editor'; lean.on = true; build(); makeHand(); lean.on = false; await cooked();
  for (const g of hand.userData.grip) g.castShadow = false;
  show = new Show($('film'), camera, { now, notice: note, ended: (room, rev) => { const t = performance.now(); if (room === me.zone && (over.rev !== rev || t - over.at > 3000)) { over.rev = rev; over.at = t; send({ type: 'ctl', room, op: 'ended', rev }); } },
    loaded: (room, rev) => { if (room === me.zone) send({ type: 'ctl', room, op: 'loaded', rev }); } });
  subs = new Subtitles(show, store, (op, more) => ctl(op, more));
  captions = subtitleControls($('remote'), $('h-subs'), { subs, stamp, say: f => FOUND[f?.status]?.(f) || '', ask: () => { const id = subs.id; openPanel('movies'); askTitle(id); }, closed: () => { queueKey = ''; refreshRemote.at = null; refreshRemote(); } });
  $('h-subs').querySelector('button').onclick = () => { openPanel('remote'); captions.show(true); };
  // A tab in the background draws nothing, but must keep up with the film.
  setInterval(() => { if (mode !== 'start' && performance.now() - drawn > 400) { chooseFilm(); show.sync(); } }, 500);
  quality();
  for (const r of Object.values(rooms)) if (r.mirror) polish(r.mirror, mirror);
  secrets.hide(); await capture(); zoneShown = null;
  // Door leaves are seen from both sides, so they stand on their own once photographed.
  for (const d of Object.values(foyer.doors)) { d.both = new THREE.Group(); d.both.position.copy(d.group.position); d.both.rotation.copy(d.group.rotation); for (const l of d.leaves) d.both.add(l.pivot); scene.add(d.both); }
  scene.matrixWorldAutoUpdate = false; renderer.setAnimationLoop(paced);
  door.ready();
}
window.rowsix = { level, own: homemade, edit, reshape, get editor() { return editor; }, get mode() { return mode; }, get lobby() { return club; }, get votes() { return votes; }, walk, keys, collide, get ratio() { return ratio; }, set ratio(v) { ratio = v; resize(); }, set low(v) { low = v; quality(); }, draw: () => { frame(); const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }, look3: (x, y, z, yaw, pitch = 0) => { me.seat = null; me.pos.set(x, y, z); me.y = y; me.yaw = yaw; me.pitch = pitch; me.vx = me.vz = 0; me.zone = zoneAt(x, z); }, foyer: () => foyer, hold, throwHeld, bite, act, hand, shareFilm, get target() { return target; }, set wind(v) { wind = v; winding = v > 0; }, post, mirror, scene, get toss() { return toss; }, send, me, rooms, people, shows, get show() { return show; }, frame, camera, renderer, now, get secrets() { return secrets; }, awards, note, bash };
start().catch(e => { console.error(e); $('go').textContent = 'Closed'; $('start-error').textContent = 'The cinema could not be built: ' + e.message; });
