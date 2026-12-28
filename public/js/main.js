import * as THREE from 'three';
import { useLamps, dimLamps, lampUniforms } from './lamps.js';
import { clamp, damp } from './kit.js';
import { DOOR, imax, palace, starship, drivein } from './rooms.js';
import { LOBBY, SHOP, VENUES, lobby } from './lobby.js';
import { ITEMS, Toss, makeItem } from './items.js';
import { Post, Mirror, polish } from './post.js';
import { Beam } from './beam.js';
import { Person } from './people.js';
import { Show, resolveLink, title } from './show.js';
import * as sfx from './audio.js';

const $ = id => document.getElementById(id);
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem('rowsix.' + k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('rowsix.' + k, JSON.stringify(v)); } catch { /* private mode */ } } };
const EMOTES = ['👏', '😂', '😱', '😭', '❤️', '🤫'];
const COLORS = ['#c8374a', '#e8a33c', '#3f9d6b', '#2f86b8', '#7b55b5', '#d9d0bd'];
const KEYS = [['WASD', 'walk'], ['Shift', 'run'], ['Space', 'jump'], ['F', 'use'], ['R', 'remote'], ['Click', 'throw what you hold'], ['Right click', 'toss a handful of popcorn'], ['E', 'eat or drink'], ['T', 'chat'], ['1 to 6', 'react'], ['Wheel', 'zoom'], ['C', 'mouse on the film, to skip an ad']];

/* ---------------------------------------------------------------- Scene */
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: false, alpha: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x020103);
const camera = new THREE.PerspectiveCamera(68, 1, 0.08, 260); camera.rotation.order = 'YXZ'; scene.add(camera);
const post = new Post(renderer), mirror = new Mirror();

// Lamps live in lamps.js. These two move along: a breath of ambient light, and the light of the screen with real shadows.
const hemi = new THREE.HemisphereLight(0xffffff, 0x222222, 1), key = new THREE.SpotLight(0xffffff, 0, 0, 1.15, 0.7, 1.6);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04; key.shadow.camera.near = 0.4;
scene.add(hemi, key, key.target);

const me = { pos: new THREE.Vector3(0, 0, 6.2), vy: 0, yaw: 0, pitch: 0.04, zone: 'lobby', seat: null, held: null, bob: 0, fov: 68, moving: 0, name: 'Guest', ticket: null };
const rooms = {}, people = new Map(), shows = {}, interactables = [], colliders = [], beams = {}, slides = {};
let mode = 'start', socket, myId = null, offset = 0, bestRtt = Infinity, lanUrl = null, online = false, show, foyer, house = 1, fade = 1, volume = store.get('volume', 80), speed = store.get('speed', 100), low = store.get('low', false), locked = false, gameLock = false;
const now = () => Date.now() / 1000 + offset;

function build() {
  foyer = rooms.lobby = lobby(); scene.add(foyer.group);
  for (const make of [imax, palace, starship, drivein]) {
    const r = make(), v = VENUES[r.name], g = r.group;
    // Each room starts on the far side of the shared 30 cm door wall.
    g.rotation.y = v.rot;
    g.position.set(v.at[0], 0, v.at[1]).add(new THREE.Vector3(0, 0, -0.15).applyEuler(g.rotation));
    g.updateMatrixWorld(true); scene.add(g); rooms[r.name] = r; r.rot = v.rot; r.title = v.title;
    addScreen(r);
    beams[r.name] = new Beam(g, r.lens, r.screen, r.haze); beams[r.name].placeClip();
    for (const s of r.seats) { s.world = g.localToWorld(new THREE.Vector3(s.x, s.y, s.z)); s.yaw = v.rot; }
  }
  for (const r of Object.values(rooms)) {
    const w = r.group; w.updateMatrixWorld(true);
    for (const i of r.interact) interactables.push({ reach: 2.5, ...i, zone: r.name, at: w.localToWorld(new THREE.Vector3(i.x, i.y, i.z)) });
    for (const c of r.colliders || []) {
      const a = w.localToWorld(new THREE.Vector3(c.x0, 0, c.z0)), b = w.localToWorld(new THREE.Vector3(c.x1, 0, c.z1));
      colliders.push({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), y0: c.y0, y1: c.y1, zone: r.name });
    }
  }
  for (const [id, d] of Object.entries(foyer.doors)) {
    const along = VENUES[id].rot === 0, h = DOOR.w / 2;
    colliders.push({ x0: d.x - (along ? h : .12), x1: d.x + (along ? h : .12), z0: d.z - (along ? .12 : h), z1: d.z + (along ? .12 : h), y0: 0, y1: 3, door: d });
  }
}

/** Photographs each room from its middle, twice, so that light bounces off its own walls. */
function capture() {
  const rt = new THREE.WebGLCubeRenderTarget(128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), cam = new THREE.CubeCamera(.1, 220, rt), pm = new THREE.PMREMGenerator(renderer);
  hemi.intensity = 0; key.intensity = 0; renderer.shadowMap.autoUpdate = false; lampUniforms.uOutside.value = 1; mirror.uniforms.uMirrorOn.value = 0;
  for (const r of Object.values(rooms)) {
    for (const o of Object.values(rooms)) o.group.visible = o === r;
    if (beams[r.name]) for (const m of [beams[r.name].mesh, beams[r.name].dust, beams[r.name].flare]) m.visible = false;
    r.update(0, 0, { house: 1, show: false, steer: 0, sound() {}, say() {}, lock() {} });
    if (r === foyer) useLamps(r, null); else useLamps(null, r); dimLamps((q, k) => q.level(k, 1));
    const mats = new Set(); r.group.traverse(o => { if (o.material?.isMeshStandardMaterial) mats.add(o.material); }); r.mats = [...mats];
    cam.position.copy(r.group.localToWorld(new THREE.Vector3(...r.envAt)));
    for (let bounce = 0; bounce < 2; bounce++) { cam.update(renderer, scene); const env = pm.fromCubemap(rt.texture).texture; for (const m of r.mats) { m.envMap = env; m.envMapIntensity = 1; m.needsUpdate = !bounce; } r.env = env; }
  }
  renderer.shadowMap.autoUpdate = false; scene.environment = foyer.env; rt.dispose();
}

function addScreen(r) {
  const { w, h, y, z } = r.screen, g = r.group;
  const border = new THREE.Mesh(new THREE.PlaneGeometry(w + .5, h + .5), new THREE.MeshBasicMaterial({ color: 0x020202 })); border.position.set(0, y, z - .03); g.add(border);
  // Writes fully transparent pixels: the video behind the canvas shows through, yet anything in front still covers it.
  const hole = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.ShaderMaterial({ blending: THREE.NoBlending, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' }));
  hole.position.set(0, y, z); g.add(hole);
  const c = document.createElement('canvas'); c.width = 1024; c.height = 576;
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const slide = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true })); slide.position.set(0, y, z + .02); slide.renderOrder = 5; g.add(slide);
  // The mirror in a wet floor cannot see the page behind the canvas, so it gets the stills instead.
  const ghost = new THREE.Mesh(hole.geometry, new THREE.ShaderMaterial({ uniforms: { t: { value: null }, k: { value: 1 } }, vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 u; uniform sampler2D t; uniform float k; void main(){ gl_FragColor = vec4(pow(texture2D(t,u).rgb,vec3(2.2))*k,1.); }' })); ghost.position.set(0, y, z + .01); ghost.visible = false; g.add(ghost); r.ghost = ghost;
  slides[r.name] = { mesh: slide, g: c.getContext('2d'), t, last: '' };
}

/** What the screen itself shows when it is not showing the film. */
function drawSlide(name, time) {
  const s = slides[name], st = shows[name], g = s.g, W = 1024, H = 576, active = show?.room === name;
  const pos = st ? st.t + (st.playing ? now() - st.stamp : 0) : 0;
  let want = 'idle';
  if (st?.started) {
    if (active && show.stuck === st.rev) want = 'stuck';
    else if (pos < 0) want = 'count';
    else if (st.playing && (!active || !show.ready || (show.player.getPlayerState() !== 1 && pos < 7))) want = 'wait';
    else want = st.playing || false ? 'film' : 'pause';
  }
  s.mesh.material.opacity = damp(s.mesh.material.opacity, want === 'film' ? 0 : 1, 7, 1 / 60);
  s.mesh.visible = s.mesh.material.opacity > .01;
  s.want = want;
  const tick = want === 'count' ? want + Math.floor(time * 24) : want === 'wait' ? want + Math.floor(time * 3) : want;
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
    const v = VENUES[name], grad = g.createLinearGradient(0, 0, 0, H); g.textAlign = 'center'; g.textBaseline = 'middle';
    if (want === 'wait') { g.fillStyle = '#030303'; g.fillRect(0, 0, W, H); g.fillStyle = '#7d808a'; g.font = '600 30px Urbanist'; g.fillText('One moment' + '.'.repeat(Math.floor(time * 3) % 4), W / 2, H / 2); }
    else if (want === 'pause') {
      grad.addColorStop(0, '#1a34b4'); grad.addColorStop(1, '#0a1550'); g.fillStyle = grad; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.font = '900 190px Urbanist'; g.fillText('Pauze', W / 2, 262);
      g.fillStyle = '#ffb52a'; g.font = '700 40px Urbanist'; g.fillText('Time for popcorn. Press R to go on.', W / 2, 408);
    } else {
      grad.addColorStop(0, '#0b1030'); grad.addColorStop(1, '#04050e'); g.fillStyle = grad; g.fillRect(0, 0, W, H); g.fillStyle = v.color; g.font = v.font; g.fillText(v.title, W / 2, 235, 880); g.fillStyle = '#f2f4ff'; g.font = '600 40px Urbanist';
      (want === 'stuck' ? ['This programme will not play here.', 'Press R to choose another.'] : ['Take a seat.', 'The show starts when you do.']).forEach((l, k) => g.fillText(l, W / 2, 372 + k * 56));
    }
  }
  s.t.needsUpdate = true;
}

/* ---------------------------------------------------------------- Network */
const send = m => { if (socket?.readyState === 1) socket.send(JSON.stringify(m)); };
const party = (new URLSearchParams(location.search).get('party') || 'main').toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24) || 'main';
function connect() {
  socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws?party=${encodeURIComponent(party)}`);
  let full = false;
  socket.onopen = () => { send({ type: 'hello', name: me.name, color: me.color }); ping(); };
  socket.onmessage = e => {
    const m = JSON.parse(e.data);
    if (m.type === 'full') { full = true; note('This party is full. Add a different ?party=name to the address to start another.'); } else receive[m.type]?.(m);
  };
  socket.onclose = () => {
    myId = null; for (const p of people.values()) p.remove(); people.clear();
    if (!full) { if (!connect.told) note('Lost the connection to RowSix. Trying again…'); connect.told = true; setTimeout(connect, 2000); }
  };
}
const ping = () => send({ type: 'ping', c: performance.now() });
setInterval(ping, 4000);
const receive = {
  welcome(m) {
    offset = m.now - Date.now() / 1000; bestRtt = Infinity; ping(); ping();
    myId = m.id; lanUrl = m.lan; online = m.online;
    for (const p of m.players) people.set(p.id, new Person(p, scene));
    Object.assign(shows, m.shows); if (show?.room) show.setState(shows[show.room]);
    if (connect.told) note('Connected again.'); connect.told = false;
    sendMove(true); if (me.seat) send({ type: 'sit', seat: me.seat.id });
    refreshRemote();
  },
  pong(m) { const rtt = (performance.now() - m.c) / 1000; if (rtt < bestRtt * 1.1) { bestRtt = Math.min(bestRtt, rtt); offset = m.now + rtt / 2 - Date.now() / 1000; } },
  join(m) { people.set(m.player.id, new Person(m.player, scene)); note(`${m.player.name} walked in`); },
  link(m) { lanUrl = m.url; online = m.online; if (!$('invite').hidden) fillInvite(); },
  leave(m) { const p = people.get(m.id); if (p) { note(`${p.name} went home`); p.remove(); people.delete(m.id); } },
  moves(m) { for (const [id, p, r, zone] of m.m) { const q = people.get(id); if (q) { q.to.set(...p); q.toYaw = r; q.zone = zone; } } },
  seat(m) {
    if (m.id !== myId) { const p = people.get(m.id); if (p) p.seat = m.seat; return; }
    if (m.refused) { note('Somebody is already sitting there.'); if (me.seat) stand(true); return; }
    if (m.seat && me.seat?.id !== m.seat) settle(findSeat(m.seat));
  },
  show(m) { shows[m.room] = m.state; if (show?.room === m.room) show.setState(m.state); refreshRemote(); },
  note(m) { if (m.room === me.zone) note(m.text); },
  chat(m) { note(m.text, m.name); people.get(m.id)?.say(m.text); sfx.play('pop', .5); },
  emote(m) { const p = people.get(m.id); if (p) react(p, m.n); },
  throw(m) { launch(m.item, new THREE.Vector3(...m.p), new THREE.Vector3(...m.v), new THREE.Vector3(...m.w), `${m.id}-${m.n}`, m.id); },
  prop(m) { runProp(m.name); },
};
let lastMove = '', lastMoveAt = 0;
function sendMove(force) {
  const t = performance.now(); if (!force && t - lastMoveAt < 80) return;
  const m = JSON.stringify({ type: 'move', p: [+me.pos.x.toFixed(2), +me.pos.y.toFixed(2), +me.pos.z.toFixed(2)], r: +me.yaw.toFixed(2), zone: me.zone });
  if (!force && m === lastMove) return;
  lastMove = m; lastMoveAt = t; if (socket?.readyState === 1 && myId) socket.send(m);
}
const near = p => clamp(1 - p.distanceTo(camera.position) / 16);
function react(p, n) { p.say(EMOTES[n], true); if (n === 0) { p.cheer = 2; sfx.play('clap', near(p.pos)); } }
function runProp(name) {
  if (name.startsWith('take:')) { const b = toss.bodies.find(k => k.id === name.slice(5)); if (b) toss.drop(b); return; }
  if (name.startsWith('door:')) { const d = foyer.doors[name.slice(5)]; if (d) foyer.props[name]((s) => sfx.play(s, near(new THREE.Vector3(d.x, 1, d.z)))); return; }
  for (const r of Object.values(rooms)) if (Object.hasOwn(r.props, name)) r.props[name](s => { if (me.zone === r.name) sfx.play(s, .8); });
}

/* ---------------------------------------------------------------- Walking, sitting, using */
const keys = new Set();
const MOVE = { KeyW: 'f', KeyA: 'l', KeyS: 'b', KeyD: 'r', ArrowUp: 'f', ArrowLeft: 'l', ArrowDown: 'b', ArrowRight: 'r', ShiftLeft: 'run', ShiftRight: 'run', Space: 'jump' };
// Both the WASD positions and the letters themselves work, so AZERTY keyboards are fine either way.
const LETTER = { w: 'f', a: 'l', s: 'b', d: 'r' }, held = new Map();

const local = new THREE.Vector3();
function inside(name, x, z, pad = 0) {
  if (name === 'lobby') return (Math.abs(x) < LOBBY.x + .15 + pad && Math.abs(z) < LOBBY.z + .15 + pad) || (Math.abs(x) < SHOP.x && z < 0 && z > SHOP.z1);
  const r = rooms[name]; r.group.worldToLocal(local.set(x, 0, z));
  return local.z < 0 + pad && local.z > -r.D - .5 && Math.abs(local.x) < r.W / 2 + .3;
}
function zoneAt(x, z) {
  if (inside('lobby', x, z)) return 'lobby';
  if (me.zone !== 'lobby' && inside(me.zone, x, z, .2)) return me.zone;
  return Object.keys(VENUES).find(n => inside(n, x, z)) || me.zone;
}
function floorAt(x, z, zone) {
  if (zone === 'lobby') return 0;
  const r = rooms[zone]; r.group.worldToLocal(local.set(x, 0, z)); return r.floor(local.x, local.z);
}
function collide(p) {
  const R = .28;
  for (let pass = 0; pass < 2; pass++) for (const c of colliders) {
    if (c.door ? c.door.open > .55 : c.zone !== me.zone) continue;
    if (p.y + 1.6 < c.y0 || p.y + .3 > c.y1) continue;
    const dx = p.x - clamp(p.x, c.x0, c.x1), dz = p.z - clamp(p.z, c.z0, c.z1), d = Math.hypot(dx, dz);
    if (d >= R) continue;
    if (d > 1e-5) { p.x += dx / d * (R - d); p.z += dz / d * (R - d); } else {
      const o = [p.x - c.x0, c.x1 - p.x, p.z - c.z0, c.z1 - p.z], i = o.indexOf(Math.min(...o)), k = o[i] + R;
      if (i === 0) p.x -= k; if (i === 1) p.x += k; if (i === 2) p.z -= k; if (i === 3) p.z += k;
    }
  }
}
function walk(dt) {
  const on = mode === 'walk' && !me.seat && !gameLock, f = on ? +keys.has('f') - +keys.has('b') : 0, s = on ? +keys.has('r') - +keys.has('l') : 0;
  const run = keys.has('run') ? 5.2 : 2.9, len = Math.hypot(f, s) || 1, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw);
  me.vx = damp(me.vx || 0, (-sn * f + cs * s) / len * run, 11, dt); me.vz = damp(me.vz || 0, (-cs * f - sn * s) / len * run, 11, dt);
  if (me.seat) return;
  const steps = Math.max(1, Math.ceil(Math.hypot(me.vx, me.vz) * dt / .1));
  for (let i = 0; i < steps; i++) {
    const n = me.pos.clone(); n.x += me.vx * dt / steps; n.z += me.vz * dt / steps; collide(n);
    // Too high to step onto: jump instead.
    if (floorAt(n.x, n.z, zoneAt(n.x, n.z)) > me.pos.y + .38) { me.vx = me.vz = 0; break; }
    me.pos.x = n.x; me.pos.z = n.z; me.zone = zoneAt(n.x, n.z);
  }
  const ground = floorAt(me.pos.x, me.pos.z, me.zone), grounded = me.pos.y <= ground + .02 || (me.vy <= 0 && me.pos.y < ground + .3);
  if (grounded && on && keys.has('jump')) me.vy = 4.7;
  if (grounded && me.vy <= 0) { me.pos.y = ground; me.vy = 0; } else { me.vy -= 13 * dt; me.pos.y = Math.max(ground, me.pos.y + me.vy * dt); }
  const v = Math.hypot(me.vx, me.vz); me.moving = v;
  if (grounded && v > .5) { const b = me.bob; me.bob += v * dt * 2.1; if (Math.floor(b / Math.PI) !== Math.floor(me.bob / Math.PI)) sfx.play('step', 1, rooms[me.zone].hard); }
}

const findSeat = id => rooms[id.split(':')[0]]?.seats.find(s => s.id === id);
const takenSeats = () => new Set([...people.values()].map(p => p.seat).filter(Boolean));
function settle(seat) {
  me.seat = seat; me.pos.copy(seat.world); me.zone = seat.id.split(':')[0]; me.yaw = seat.yaw; const s = rooms[me.zone].screen;
  me.pitch = Math.atan2(s.y - (seat.y + seat.eye), seat.z - s.z) * .75; sfx.play('sit'); document.body.classList.add('seated');
  if (me.ticket === seat.id) { note('Exactly the seat on your ticket. The usher is moved to tears.'); me.ticket = null; $('ticket').hidden = true; }
}
function stand(quiet) {
  if (!me.seat) return; const s = me.seat, r = rooms[me.zone], w = r.group.localToWorld(new THREE.Vector3(s.exit.x, 0, s.exit.z));
  me.seat = null; me.pos.set(w.x, floorAt(w.x, w.z, me.zone), w.z); collide(me.pos); me.pitch = 0; document.body.classList.remove('seated');
  if (!quiet) send({ type: 'stand' }); sfx.play('sit');
}

let target = null;
const dir = new THREE.Vector3(), to = new THREE.Vector3();
function look() {
  target = null; if (mode !== 'walk' || me.seat) return;
  camera.getWorldDirection(dir); let best = .8;
  const test = (at, reach, label, act, bonus = 0) => {
    to.copy(at).sub(camera.position); const d = to.length(); if (d > reach) return;
    const score = to.divideScalar(d || 1).dot(dir) - d * .035 + bonus;
    if (score > best && label) { best = score; target = { label, act }; }
  };
  for (const i of interactables) if (i.zone === me.zone || (i.door && i.door === me.zone)) { const l = i.label(); if (l) test(i.at, i.reach, l, () => i.act(actions), .06); }
  if (!me.held) for (const b of toss.bodies) if (b.still > .4 && b.load > 0) test(b.p, 2.6, `Pick up ${ITEMS[b.kind].name}`, () => { const id = b.id; hold(b.kind); actions.prop('take:' + id); }, .08);
  if (me.zone !== 'lobby') {
    const busy = takenSeats(), p = new THREE.Vector3();
    for (const s of rooms[me.zone].seats) if (!s.taken && !busy.has(s.id)) { p.copy(s.world); p.y += .75; test(p, 2.4, `Sit in ${s.label}`, () => send({ type: 'sit', seat: s.id })); }
  }
}
const actions = {
  remote: () => openPanel('remote'), invite: () => openPanel('invite'), sound: s => sfx.play(s), say: t => note(t),
  prop: n => { runProp(n); send({ type: 'prop', name: n }); },
  give: k => { hold(k); sfx.play(ITEMS[k].get); note(`You have ${ITEMS[k].name}. Click to throw it, ${ITEMS[k].eat === 'sip' ? 'E for a sip' : 'E to eat'}.`); },
  ticket: () => {
    const names = Object.keys(VENUES), n = names[Math.floor(Math.random() * 4)], list = rooms[n].seats.filter(s => !s.taken), s = list[Math.floor(Math.random() * list.length)];
    me.ticket = s.id; $('ticket-room').textContent = VENUES[n].title; $('ticket-seat').textContent = n === 'drivein' ? s.label.replace(/^c/, 'C') : 'Seat ' + s.label; $('ticket').hidden = false; sfx.play('ticket');
  },
  lock: v => { gameLock = !!v; if (v) note('A and D to move the bucket. Leave the burnt ones. F to stop.'); },
};

/* ---------------------------------------------------------------- What you hold, and throw */
const hand = new THREE.Group(), gesture = { sip: 0, kick: 0, take: 0 }; camera.add(hand);
let toss, throws = 0;
function makeHand() {
  for (const k in ITEMS) { const g = makeItem(k); g.traverse(o => { o.castShadow = false; }); if (k === 'nachos') g.rotation.x = .35; hand.add(g); hand.userData[k] = g; } hold(null);
  const zoneOf = (x, z) => inside('lobby', x, z) ? 'lobby' : me.zone !== 'lobby' && inside(me.zone, x, z, .2) ? me.zone : Object.keys(VENUES).find(n => inside(n, x, z)) || me.zone;
  toss = new Toss(scene, {
    floor: (x, z) => floorAt(x, z, zoneOf(x, z)),
    top: (x, z) => zoneOf(x, z) === 'lobby' ? z < -9 ? 3.5 : z < -4.6 ? 4.3 : 7 : { imax: 8.6, palace: 7.6, starship: 6.8, drivein: 99 }[zoneOf(x, z)],
    boxes: (p, pad) => { const z = zoneOf(p.x, p.z); return colliders.filter(c => (c.door ? c.door.open < .55 : c.zone === z) && p.x > c.x0 - pad && p.x < c.x1 + pad && p.z > c.z0 - pad && p.z < c.z1 + pad && p.y > c.y0 - pad && p.y < c.y1 + pad); },
    people: b => { const l = [...people.values()].filter(p => p.id !== b.owner).map(p => ({ p: p.pos, h: p.seat ? 1.35 : 1.8, who: p })); if (b.owner !== 'me') l.push({ p: me.pos, h: me.seat ? 1.35 : 1.8 }); return l; },
    bonk: (c, b) => { if (c.who) { c.who.bump = 1; sfx.play('pop', near(c.p)); } else { gesture.kick = 1; note(`${people.get(b.owner)?.name || 'Somebody'} hit you with ${ITEMS[b.kind].name}.`); } },
    sound: (n, p, k) => sfx.play(n, near(p) * k),
  });
}
function hold(k) { if (k) gesture.take = 1; me.held = k; for (const n in hand.userData) hand.userData[n].visible = n === k; }
function launch(kind, p, v, spin, id, owner) { sfx.play('throw', near(p)); if (kind === 'handful') toss.handful(p, v); else toss.throw(kind, p, v, spin, id, owner); }
/** The whole thing leaves your hand; a handful only works with popcorn. */
function throwHeld(handful) {
  if (!me.held || (handful && me.held !== 'popcorn')) return; camera.getWorldDirection(dir); const kind = handful ? 'handful' : me.held, R = Math.random;
  const right = new THREE.Vector3(-dir.z, 0, dir.x).normalize(), p = camera.position.clone().addScaledVector(dir, .55).addScaledVector(right, .16); p.y -= .12;
  const v = dir.clone().multiplyScalar(handful ? 6.5 : 8.8).add(new THREE.Vector3(me.vx || 0, 1.9, me.vz || 0)), w = right.clone().multiplyScalar(-(5 + R() * 5)).add(new THREE.Vector3((R() - .5) * 3, (R() - .5) * 4, (R() - .5) * 3)), n = ++throws;
  launch(kind, p, v, w, `${myId}-${n}`, 'me'); send({ type: 'throw', item: kind, n, p: p.toArray(), v: v.toArray(), w: w.toArray() }); gesture.kick = 1; if (!handful) hold(null);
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
async function grab() {
  try { await $('view').requestPointerLock(); } catch { if (!grab.told && mode === 'walk') { grab.told = true; note('Drag with the mouse to look around.'); } }
}
function openPanel(id) {
  if (id === 'remote' && me.zone === 'lobby') { if (mode === 'walk') return note('Walk into a room first. The remote works the screen you are in front of.'); }
  document.body.classList.remove('touch'); $('touch-done').hidden = true;
  for (const p of document.querySelectorAll('.panel')) p.hidden = p.id !== id;
  mode = 'panel'; keys.clear(); held.clear(); document.exitPointerLock?.(); $('p-remote').disabled = me.zone === 'lobby';
  if (id === 'remote') { refreshRemote(); $('r-status').textContent = ''; }
  if (id === 'invite') fillInvite();
}
function resume() { for (const p of document.querySelectorAll('.panel')) p.hidden = true; $('chat').hidden = true; mode = 'walk'; document.body.classList.remove('touch'); $('touch-done').hidden = true; document.activeElement?.blur?.(); grab(); }
document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === $('view'); if (!locked && mode === 'walk') openPanel('pause'); });

const ctl = (op, more = {}) => send({ type: 'ctl', room: me.zone, op, ...more });
let queueKey = '';
function refreshRemote() {
  const s = shows[me.zone]; if ($('remote').hidden || !s) return;
  $('r-room').textContent = VENUES[me.zone].title; $('r-toggle').textContent = s.playing ? 'Pause' : 'Play';
  title(s.ids[s.index]).then(t => { $('r-now').textContent = (s.started ? s.playing ? 'Now showing: ' : 'Paused: ' : 'Up first: ') + t; });
  const k = s.ids.join(); if (k !== queueKey) {
    queueKey = k; $('r-queue').replaceChildren(...s.ids.map((id, i) => {
      const li = document.createElement('li'), b = document.createElement('button'), im = document.createElement('img'), sp = document.createElement('span');
      b.type = 'button'; im.src = `https://i.ytimg.com/vi/${id}/mqdefault.jpg`; im.alt = ''; im.loading = 'lazy'; sp.textContent = `Film ${i + 1}`; b.append(im, sp); b.onclick = () => ctl('jump', { index: i }); li.append(b); return li;
    }));
    // Look titles up only for rows that come into view.
    const seen = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { seen.unobserve(e.target); const i = [...$('r-queue').children].indexOf(e.target); if (s.ids[i]) title(s.ids[i]).then(t => { e.target.querySelector('span').textContent = t; }); } }, { root: $('r-queue') });
    for (const li of $('r-queue').children) seen.observe(li);
  }
  [...$('r-queue').children].forEach((li, i) => li.firstChild.toggleAttribute('aria-current', i === s.index));
  $('r-recent').replaceChildren(...store.get('recent', []).map(r => { const b = document.createElement('button'); b.type = 'button'; b.textContent = r.name; b.onclick = () => load(r.link); return b; }));
}
async function load(link) {
  if (!link.trim()) return; const zone = me.zone; $('r-status').textContent = 'Fetching the reels…'; $('r-go').disabled = true;
  try {
    const r = await resolveLink(link); if (me.zone !== zone) return;
    ctl('load', { ids: r.ids, index: r.index });
    $('r-status').textContent = r.partial === 'mix' ? 'YouTube has no mix for this video, so only the video itself is on.' : r.partial ? 'Only this one video is on. The playlist in the link is private: set it to unlisted on YouTube and paste it again.' : r.ids.length > 1 ? `${r.ids.length} films in the programme.` : 'One film in the programme.';
    const name = await title(r.ids[0]) + (r.ids.length > 1 ? ` and ${r.ids.length - 1} more` : '');
    store.set('recent', [{ link: link.trim(), name }, ...store.get('recent', []).filter(x => x.link !== link.trim())].slice(0, 5)); $('r-link').value = ''; refreshRemote();
  } catch (e) { $('r-status').textContent = e.message === 'offline' ? 'YouTube is out of reach. Check the internet connection.' : e.message; } finally { $('r-go').disabled = false; }
}
function fillInvite() {
  const localhost = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname), base = localhost ? lanUrl : location.origin;
  const isPublic = base?.startsWith('https:');
  $('i-text').textContent = isPublic ? 'Send this link. It works anywhere, and everyone who opens it lands in this lobby.' : online ? 'Getting a public link. This takes a few seconds…' : base ? 'Send this link. It works for everyone on your own network, and they land in this lobby.' : 'Only this computer can reach RowSix right now. Close it and start “Open RowSix online” to get a link your friends can open anywhere.';
  $('i-link').value = base ? base + (party === 'main' ? '/' : `/?party=${party}`) : ''; $('i-link').parentElement.hidden = !base;
  $('i-party').textContent = `Here now: ${[me.name, ...[...people.values()].map(p => p.name)].join(', ')}`;
}
$('i-copy').onclick = async () => { try { await navigator.clipboard.writeText($('i-link').value); } catch { $('i-link').select(); document.execCommand('copy'); } $('i-copy').textContent = 'Copied'; setTimeout(() => { $('i-copy').textContent = 'Copy'; }, 1500); };
$('remote').onclick = e => {
  const op = e.target.dataset?.op, s = shows[me.zone]; if (!op || !s) return;
  const pos = Math.max(0, s.t + (s.playing ? now() - s.stamp : 0));
  ({ prev: () => ctl('jump', { index: (s.index + s.ids.length - 1) % s.ids.length }), next: () => ctl('jump', { index: (s.index + 1) % s.ids.length }), toggle: () => ctl(s.playing ? 'pause' : 'play'), back: () => ctl('seek', { t: Math.max(0, pos - 30) }), forward: () => ctl('seek', { t: pos + 30 }) })[op]();
};
$('r-load').onsubmit = e => { e.preventDefault(); load($('r-link').value); };
$('r-volume').value = volume; $('r-volume').oninput = e => { volume = +e.target.value; store.set('volume', volume); };
$('p-speed').value = speed; $('p-speed').oninput = e => { speed = +e.target.value; store.set('speed', speed); };
$('p-fx').value = store.get('fx', 60); $('p-fx').oninput = e => { store.set('fx', +e.target.value); sfx.setLevel(e.target.value / 100); };
$('p-low').checked = low; $('p-low').onchange = e => { low = e.target.checked; store.set('low', low); quality(); };
for (const b of document.querySelectorAll('.close')) b.onclick = resume;
$('p-back').onclick = resume; $('p-remote').onclick = () => openPanel('remote'); $('p-invite').onclick = () => openPanel('invite'); $('touch-done').onclick = resume;
$('p-keys').replaceChildren(...KEYS.map(([k, t]) => { const d = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = t; d.append(a, b); return d; }));
$('chat').onsubmit = e => { e.preventDefault(); const t = $('chat-text').value.trim(); if (t) send({ type: 'chat', text: t }); $('chat-text').value = ''; resume(); };

addEventListener('keydown', e => {
  if (mode === 'panel' || mode === 'chat') { if (e.key === 'Escape') { e.preventDefault(); resume(); } return; }
  if (mode !== 'walk' || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = e.key.toLowerCase(), a = MOVE[e.code] || LETTER[k];
  if (a) { e.preventDefault(); held.set(e.code, a); keys.add(a); return; }
  if (e.repeat) return;
  if (k === 'f') { if (gameLock) { foyer.game.on = 0; gameLock = false; } else if (me.seat) stand(); else target?.act(); }
  else if (k === 'r') openPanel('remote');
  else if (k === 't') { e.preventDefault(); mode = 'chat'; keys.clear(); held.clear(); document.exitPointerLock?.(); $('chat').hidden = false; $('chat-text').focus(); }
  else if (k === 'e' && me.held) { sfx.play(ITEMS[me.held].eat); gesture.sip = 1; }
  else if (k === 'c') { if (me.zone === 'lobby') return; mode = 'touch'; keys.clear(); held.clear(); document.exitPointerLock?.(); document.body.classList.add('touch'); $('touch-done').hidden = false; }
  else if (/^Digit[1-6]$/.test(e.code)) { const n = +e.code[5] - 1; send({ type: 'emote', n }); if (n === 0) sfx.play('clap'); note(EMOTES[n], me.name); }
  else if (k === 'escape') openPanel('pause');
});
addEventListener('keyup', e => { const a = held.get(e.code); held.delete(e.code); if (a && ![...held.values()].includes(a)) keys.delete(a); });
addEventListener('blur', () => { keys.clear(); held.clear(); });
let drag = null;
$('view').addEventListener('mousedown', e => { if (mode !== 'walk') return; if (e.button === 2) throwHeld(true); else if (e.button === 0) { if (locked) throwHeld(); else drag = 0; } });
// The first click only takes hold of the mouse; without that ability a click throws right away.
addEventListener('mouseup', () => { if (drag !== null && drag < 4 && mode === 'walk' && !locked) { if (grab.told) throwHeld(); else grab(); } drag = null; });
addEventListener('mousemove', e => {
  if (mode !== 'walk' || (!locked && drag === null)) return; if (drag !== null) drag += Math.abs(e.movementX) + Math.abs(e.movementY);
  const k = .0021 * speed / 100 * me.fov / 68; me.yaw -= clamp(e.movementX, -250, 250) * k; me.pitch = clamp(me.pitch - clamp(e.movementY, -250, 250) * k, -1.45, 1.45);
});
$('view').addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (mode === 'walk') me.fov = clamp(me.fov + Math.sign(e.deltaY) * 4, 26, 76); }, { passive: true });

/* ---------------------------------------------------------------- Every frame */
let filmRoom = null;
function chooseFilm() {
  let want = me.zone === 'lobby' ? null : me.zone;
  // From the lobby you hear the film of the nearest door, muffled.
  let d = 9; if (!want) for (const [id, v] of Object.entries(VENUES)) { const k = Math.hypot(me.pos.x - v.at[0], me.pos.z - v.at[1]); if (k < d) { d = k; want = id; } }
  if (want !== filmRoom) { filmRoom = want; if (want && shows[want]) show.enter(want, shows[want], rooms[want].screen, rooms[want].group); else show.leave(); }
  if (filmRoom && !show.state && shows[filmRoom]) show.enter(filmRoom, shows[filmRoom], rooms[filmRoom].screen, rooms[filmRoom].group);
  const open = filmRoom ? foyer.doors[filmRoom].open : 0;
  show.setVolume(me.zone !== 'lobby' ? volume : filmRoom ? volume * clamp(1 - d / 9) * (.12 + open * .4) : 0);
}
let zoneShown = null, ramp = 0, lampKey = '', filmLight = 0;
const lp = new THREE.Vector3(), filmColor = new THREE.Color(), BLACK = new THREE.Color(0);
function light(dt) {
  const r = rooms[me.zone], out = me.zone !== 'lobby';
  if (zoneShown !== me.zone) {
    zoneShown = me.zone; ramp = .35;
    if (out) { const s = r.screen; key.position.copy(r.group.localToWorld(lp.set(0, s.y, s.z + .5))); key.target.position.copy(r.group.localToWorld(lp.set(0, r.outdoors ? 0 : -1.5, s.z + 17))); key.angle = 1.2; } else { key.position.set(0, 7, 2.2); key.target.position.set(0, 0, 2.19); key.angle = 1.2; key.color.set(0xf0e6ff); }
    key.target.updateMatrixWorld(); scene.environment = r.env;
    if (mode !== 'start') { $('venue').textContent = out ? r.title : 'RowSix'; $('venue').classList.add('on'); clearTimeout(light.h); light.h = setTimeout(() => $('venue').classList.remove('on'), 2400); if (out && !light.told) { light.told = 1; helpKeys([['F', 'sit down'], ['R', 'remote']], 14000); } }
    refreshRemote();
  }
  ramp = Math.min(1, ramp + dt * 1.5);
  const st = shows[me.zone], pos = st ? st.t + (st.playing ? now() - st.stamp : 0) : 0, dark = out && st?.started && st.playing && pos > -5;
  house = damp(house, dark ? 0 : 1, dark ? .9 : 1.6, dt);
  if (out) {
    const lit = slides[me.zone].want, k = lit === 'film' ? show.brightness * 1.5 : lit === 'count' ? .55 : lit === 'wait' ? .03 : .12;
    filmColor.copy(lit === 'film' ? show.color : filmColor.set(0xdfe4ff)); const m = Math.max(filmColor.r, filmColor.g, filmColor.b, .02); filmColor.multiplyScalar(1 / m);
    key.color.lerp(filmColor, 1 - Math.exp(-9 * dt)); filmLight = damp(filmLight, k, 9, dt); key.intensity = filmLight * 120 * r.key;
    hemi.color.copy(key.color); hemi.groundColor.copy(key.color).multiplyScalar(.35); hemi.intensity = filmLight * .16 + (r.ambient || 0) * .3;
  } else { filmLight = 0; key.intensity = damp(key.intensity, 42, 4, dt); hemi.intensity = 0; }
  // Only the rooms in view have their lamps loaded.
  const other = Object.values(rooms).find(q => q !== foyer && q.group.visible), k = [foyer.group.visible, other?.name].join();
  if (k !== lampKey) { lampKey = k; useLamps(foyer.group.visible ? foyer : null, other); }
  const h = q => q === foyer ? 1 : q === r ? house : shows[q.name]?.playing ? 0 : 1;
  dimLamps((q, kind) => q.level(kind, h(q)));
  for (const q of [foyer, other]) if (q) { const e = q === foyer ? 1 : .012 + .988 * h(q) ** 1.5 + (q === r ? filmLight * .05 : 0), n = q.pulse ? .1 : q.outdoors ? Math.max(.35, e) : e; if (q.envNow !== n) { q.envNow = n; for (const m of q.mats) m.envMapIntensity = n; } }
  scene.environmentIntensity = r.envNow ?? 1; post.finalMat.uniforms.uExposure.value = (EXPOSURE[me.zone] || 1) * ramp;
}
const EXPOSURE = { lobby: 1, imax: 1, palace: 1, starship: 1, drivein: 1 };

const names = new Map();
function board() {
  const info = {}; for (const [k, s] of Object.entries(shows)) { const id = s.ids[s.index]; if (!names.has(id)) { names.set(id, ''); title(id).then(t => names.set(id, t)); } info[k] = { id, title: names.get(id), playing: s.playing }; }
  if (Object.keys(info).length) foyer.board(info);
}

const camLocal = new THREE.Vector3(), clock = new THREE.Clock();
let elapsed = 0, slow = 0, frames = 0, lowered = false, raised = false;
function frame() {
  const dt = Math.min(clock.getDelta(), .1), t = elapsed += dt;
  walk(dt);
  const eye = me.seat ? me.seat.eye : 1.62 + Math.abs(Math.sin(me.bob)) * .035 * clamp(me.moving / 3);
  if (mode === 'start') { camera.position.set(Math.sin(t * .09) * 2.4, 1.75, 6.4); camera.rotation.set(.1, .1 + Math.sin(t * .09) * .22, 0); } else {
    me.eye = damp(me.eye ?? eye, eye, me.seat ? 7 : 14, dt); const step = me.y ?? me.pos.y; me.y = me.vy || Math.abs(step - me.pos.y) > 1 ? me.pos.y : damp(step, me.pos.y, 13, dt); camera.position.set(me.pos.x, me.y + me.eye, me.pos.z); camera.rotation.set(me.pitch, me.yaw, 0);
  }
  if (camera.fov !== me.fov) { camera.fov = Math.abs(camera.fov - me.fov) < .05 ? me.fov : damp(camera.fov, me.fov, 10, dt); camera.updateProjectionMatrix(); }
  camera.updateMatrixWorld();
  look(); prompt('F', mode !== 'walk' ? null : gameLock ? null : me.seat ? (elapsed - (me.satAt ??= elapsed) < 6 ? 'Stand up' : null) : target?.label); if (!me.seat) me.satAt = undefined;
  const swing = clamp(me.moving / 3), g = gesture; hand.position.set(.3 + Math.cos(me.bob) * .006 * swing - g.sip * .2, -.3 + Math.abs(Math.sin(me.bob)) * .01 * swing + g.sip * .17 - g.take * .25, -.62 + g.sip * .2 - g.kick * .12); hand.rotation.set(-.08 + g.sip * .75 + clamp(me.pitch, -.6, .2) * -.35, -.25, .04 - g.sip * .2);
  for (const k in g) g[k] = damp(g[k], 0, 5, dt);

  // Doors stay open while somebody stands in them.
  const all = [me.pos, ...[...people.values()].map(p => p.pos)];
  for (const d of Object.values(foyer.doors)) if (d.open > .3 && all.some(p => Math.hypot(p.x - d.x, p.z - d.z) < 1.5)) d.until = Math.max(d.until, performance.now() + 700);
  chooseFilm(); show.sync(); show.paint(t);

  for (const [name, r] of Object.entries(rooms)) {
    const door = foyer.doors[name], out = name !== 'lobby';
    r.group.visible = name === me.zone || (out ? me.zone === 'lobby' && door.open > .01 : foyer.doors[me.zone]?.open > .01);
  }
  for (const [id, d] of Object.entries(foyer.doors)) d.both.visible = me.zone === 'lobby' || me.zone === id;
  foyer.outside.visible = me.zone === 'lobby'; lampUniforms.uOutside.value = +foyer.outside.visible; light(dt);
  // Marquees and doors belong to the lobby but the doors are also seen from inside.
  const ctx = { house, show: false, cam: null, steer: gameLock ? +keys.has('r') - +keys.has('l') : 0, sound: s => sfx.play(s), say: note, lock: actions.lock };
  foyer.update(dt, t, ctx);
  for (const name of Object.keys(VENUES)) {
    const r = rooms[name], st = shows[name]; if (!r.group.visible) continue;
    drawSlide(name, t); r.group.worldToLocal(camLocal.copy(camera.position));
    r.update(dt, t, { house: name === me.zone ? house : st?.playing ? 0 : 1, show: !!st?.started, cam: camLocal });
    const crowd = [...people.values()].filter(p => p.zone === name && !p.seat).map(p => ({ ...r.group.worldToLocal(p.pos.clone()), height: 1.7 }));
    if (me.zone === name && !me.seat) crowd.push({ ...r.group.worldToLocal(me.pos.clone()), height: 1.7 });
    beams[name].update(t, dt, slides[name].want === 'idle' || slides[name].want === 'stuck' ? .3 : st?.playing ? 1 : .35, show.film, show.brightness, camLocal, crowd);
  }
  for (const p of people.values()) p.update(dt, t, p.seat ? findSeat(p.seat) : null, rooms[p.zone]?.group.visible ?? false, p.zone === me.zone && house < .5);
  toss.update(dt); sendMove(); if (frames % 40 === 0) board();
  if (++frames % 12 === 0) {
    const l = {}; if (me.zone === 'lobby') l.lobby = .1; else { l[me.zone] = me.zone === 'drivein' ? .035 : .1; const r = rooms[me.zone], d = r.group.worldToLocal(lp.copy(camera.position)).distanceTo(r.lens); l.projector = shows[me.zone]?.playing ? .2 / (1 + d * .55) : 0; } sfx.ambience(l);
  }
  renderer.shadowMap.needsUpdate = frames % 2 === 0;
  const wet = !low && rooms[me.zone].mirror; mirror.uniforms.uMirrorOn.value = wet ? 1 : 0;
  if (wet) {
    const r = rooms[me.zone], g = r.ghost, film = g && slides[me.zone].want === 'film'; r.floorMesh ??= r.group.children.filter(m => m.material === wet); for (const m of r.floorMesh) m.visible = false; hand.visible = false;
    if (film) { g.visible = true; g.material.uniforms.t.value = show.film; g.material.uniforms.k.value = 1.6; }
    mirror.render(renderer, scene, camera); for (const m of r.floorMesh) m.visible = true; hand.visible = true; if (g) g.visible = false;
  }
  post.render(scene, camera, t, show.film, me.zone !== 'lobby' && slides[me.zone].want === 'film' ? .5 : 0);
  show.render(!!filmRoom && rooms[filmRoom].group.visible);
  // Lower the resolution in steps while this computer cannot keep up, and raise it again once if there is room. Long gaps are the browser pausing the page.
  if (document.visibilityState === 'visible' && mode === 'walk' && dt < .1) {
    slow = dt > .028 ? Math.max(0, slow) + 1 : dt < .019 ? Math.min(0, slow) - 1 : slow * .98;
    if (slow > 90 && ratio > .6) { ratio = Math.max(.6, ratio - .15); slow = 0; lowered = true; resize(); }
    if (slow < -900 && lowered && !raised && ratio < 1) { ratio = Math.min(1, ratio + .15); slow = 0; raised = true; resize(); }
  }
}
let ratio = 1;
function quality() { ratio = low ? .7 : Math.min(devicePixelRatio, 1.25); key.castShadow = !low; post.quality = !low; resize(); }
function resize() { const w = innerWidth, h = innerHeight; camera.aspect = w / h; camera.updateProjectionMatrix(); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); post.resize(renderer.domElement.width, renderer.domElement.height); mirror.resize(renderer.domElement.width, renderer.domElement.height); show?.resize(w, h); }
addEventListener('resize', resize);

/* ---------------------------------------------------------------- Opening night */
$('colors').replaceChildren(...COLORS.map((c, i) => { const r = document.createElement('input'); r.type = 'radio'; r.name = 'color'; r.value = c; r.style.setProperty('--c', c); r.checked = c === store.get('color', COLORS[1]); r.ariaLabel = ['Red', 'Yellow', 'Green', 'Blue', 'Purple', 'Cream'][i]; return r; }));
$('name').value = store.get('name', '');
$('enter').onsubmit = e => {
  e.preventDefault(); if ($('go').disabled) return;
  me.name = $('name').value.trim() || 'Guest'; me.color = document.querySelector('[name=color]:checked')?.value || COLORS[1]; store.set('name', me.name); store.set('color', me.color);
  sfx.startAudio(); sfx.setLevel(store.get('fx', 60) / 100);
  $('start').classList.add('gone'); $('start').inert = true; $('hud').hidden = false; mode = 'walk'; document.activeElement?.blur(); grab(); connect();
  show.open().catch(() => note('YouTube is out of reach, so the screens stay dark. Check the internet connection and reload.'));
  helpKeys([['WASD', 'walk'], ['F', 'use'], ['Shift', 'run'], ['Esc', 'all keys']], 16000);
};
async function start() {
  // Signs are painted onto textures, so their lettering has to be here first.
  await Promise.race([Promise.all(['400 40px Limelight', '400 40px Michroma', '400 40px Yellowtail', '600 40px Urbanist', '700 40px Urbanist', '800 40px Urbanist', '900 40px Urbanist'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 5000))]).catch(() => {});
  build(); makeHand();
  show = new Show($('film'), camera, { now, notice: note, ended: (room, rev) => { if (room === me.zone) send({ type: 'ctl', room, op: 'ended', rev }); } });
  quality();
  // Compile everything up front: no hitch at the first door.
  for (const r of Object.values(rooms)) if (r.mirror) polish(r.mirror, mirror);
  capture(); zoneShown = null;
  // Door leaves are seen from both sides, so they stand on their own once photographed.
  for (const d of Object.values(foyer.doors)) { d.both = new THREE.Group(); d.both.position.copy(d.group.position); d.both.rotation.copy(d.group.rotation); for (const l of d.leaves) d.both.add(l.pivot); scene.add(d.both); }
 for (const r of Object.values(rooms)) r.group.visible = true; renderer.compile(scene, camera);
  renderer.setAnimationLoop(frame);
  $('go').disabled = false; $('go').textContent = 'Go in';
}
window.rowsix = { get ratio() { return ratio; }, set ratio(v) { ratio = v; resize(); }, set low(v) { low = v; quality(); }, draw: () => { frame(); const gl = renderer.getContext(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); }, look3: (x, y, z, yaw, pitch = 0) => { me.seat = null; me.pos.set(x, y, z); me.y = y; me.yaw = yaw; me.pitch = pitch; me.vx = me.vz = 0; me.zone = zoneAt(x, z); }, foyer: () => foyer, hold, throwHeld, post, mirror, scene, get toss() { return toss; }, send, me, rooms, people, shows, get show() { return show; }, frame, camera, renderer, now };
start().catch(e => { console.error(e); $('go').textContent = 'Closed'; $('start-error').textContent = 'The cinema could not be built: ' + e.message; });
