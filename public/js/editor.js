// The level editor: fly through a room, pick things from the library, and place, move, turn and size them. What it changes
// goes to the server, which keeps it in public/library/level.json. What things are is in level.js; this is only the hands.
import * as THREE from 'three';
import { TransformControls } from 'three/addons/controls/TransformControls.js';
import { build, discard, matrixOf } from './level.js';
import { snaps } from './snap.js';
import { SHAPE } from './studio.js';
import { PER } from './lamps.js';
import { Mason } from './mason.js';
import { Eggbook } from './eggbook.js';
import { Skybook } from './skybook.js';
import { HALLS } from './heavens.js';
import { PLATE, SLAB } from './plan.js';

const make = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids.filter(k => k !== null && k !== undefined)); return e; };
const V = (...p) => new THREE.Vector3(...p), RAD = Math.PI / 180, SEE = 3, neat = (v, k = 1000) => Math.round(v * k) / k + 0;
const TOOLS = [['drag', 'Drag', 'Slide over floors and walls (1)'], ['translate', 'Move', 'Arrows for each direction (2)'], ['rotate', 'Turn', 'Rings for each direction (3)'], ['scale', 'Size', 'Larger or smaller (4)']];
const WALLS = { fabric: 'Fabric', plaster: 'Plaster', wood: 'Wood', slats: 'Wooden slats', carpet: 'Carpet', tile: 'Tiles', concrete: 'Concrete', velvet: 'Velvet', damask: 'Wallpaper', leather: 'Leather', metal: 'Metal', hull: 'Spaceship' };
const STILL = new Set(), HIDE = new Set(['holes', 'shape', 'cuts']);
const HEIGHT = { surface: 20, imax: 8.6, palace: 7.6, starship: 6.8, drivein: 20 };
const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), v => (v % 36).toString(36)).join('');
const copy = v => JSON.parse(JSON.stringify(v));

/** The colour somebody sees on a material, also when that is in its texture. */
const shade = m => { const c = m.color.clone(), im = m.map?.image; if (im?.width) { const k = make('canvas', { width: 1, height: 1 }), g = k.getContext('2d'); try { g.drawImage(im, 0, 0, 1, 1); const [r, q, b] = g.getImageData(0, 0, 1, 1).data; c.multiply(new THREE.Color().setRGB(r / 255, q / 255, b / 255, THREE.SRGBColorSpace)); } catch { /* a picture from elsewhere */ } } return c.getHexString(); };
export class Editor {
  constructor(w) {
    Object.assign(this, w); this.on = false; this.zone = 'lobby'; this.tool = 'drag'; this.grid = .05; this.snap = this.stick = true; this.picked = []; this.past = []; this.future = []; this.keys = new Set(); this.pos = V(); this.yaw = this.pitch = 0; this.tab = 'build'; this.find = ''; this.thumbs = new Map(); this.queue = [];
    document.head.append(make('link', { rel: 'stylesheet', href: 'editor.css' }));
    // What is drawn over the room: a box around what you picked, and one around what you point at.
    const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)); this.frame = (c, o) => { const m = new THREE.LineBasicMaterial({ transparent: true, opacity: o, depthTest: false }); m.color.setHex(c).multiplyScalar(1.6); const l = new THREE.LineSegments(edges, m); l.renderOrder = 40; l.matrixAutoUpdate = false; l.frustumCulled = false; l.visible = false; this.scene.add(l); return l; };
    this.boxes = []; this.hover = this.frame(0xffffff, .45); this.pivot = new THREE.Object3D(); this.scene.add(this.pivot);
    // The lines that show what a thing lines up with.
    const lines = new THREE.LineBasicMaterial({ transparent: true, depthTest: false }); lines.color.setHex(0x59ffb0).multiplyScalar(2); this.guide = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(48 * 3), 3)), lines); this.guide.renderOrder = 41; this.guide.frustumCulled = false; this.guide.visible = false; this.scene.add(this.guide);
    const g = this.gizmo = new TransformControls(this.camera, this.view); this.helper = g.getHelper(); this.scene.add(this.helper); g.enabled = false; this.helper.visible = false; g.setSize(.9);
    g.addEventListener('mouseDown', () => this.begin()); g.addEventListener('objectChange', () => this.follow()); g.addEventListener('mouseUp', () => this.end());
    this.eye = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.seen = new Float32Array(4);
    // Every pixel says where it is in the world and which way that surface faces, so any surface can be built on.
    this.feel = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec3 vW; void main(){ vec4 p = vec4(position,1.);\n#ifdef USE_INSTANCING\np = instanceMatrix*p;\n#endif\np = modelMatrix*p; vW = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }',
      fragmentShader: 'varying vec3 vW; void main(){ vec3 n = normalize(cross(dFdx(vW),dFdy(vW))); if (dot(n,cameraPosition-vW) < 0.) n = -n; n /= abs(n.x)+abs(n.y)+abs(n.z); vec2 o = n.z >= 0. ? n.xy : (1.-abs(n.yx))*vec2(n.x < 0. ? -1. : 1., n.y < 0. ? -1. : 1.); vec2 q = floor((o*.5+.5)*2047.+.5); gl_FragColor = vec4(vW, 1.+q.x+q.y*2048.); }' });
    this.ray = new THREE.Raycaster(); this.ray.camera = this.camera; this.make = make; this.newId = newId; this.upto = null; this.mason = new Mason(this); this.book = new Eggbook(this); this.heaven = new Skybook(this); this.dom(); this.listen();
  }
  get overlay() { return [this.helper, this.hover, this.guide, this.mason.post, ...this.boxes]; }
  get room() { return this.rooms[this.zone]; }
  thing(id) { return this.level.things.get(id); }
  /** The entry of a thing in the level; things that belong to the building get one once you change them. */
  item(id) { const i = this.level.items.get(id); if (i) return i; const f = this.level.fixed.get(id); return f && { id, model: '', zone: f.zone, at: [...f.home.at], turn: [...f.home.turn] }; }
  locked(id) { return !!this.item(id)?.lock; }
  /** Walls, floors and ceilings only move once you picked them, so that you do not drag one along by accident. */
  firm(id) { return !!this.thing(id)?.shell || this.mason.drawn(id); }
  /** Where a thing wants to be: on the floor, a wall or the ceiling, and how far its middle is above its foot. */
  way(id, model) {
    const f = this.level.fixed.get(id) || this.level.fixed.get(model); if (f?.on) return { on: f.on, lift: f.lift };
    if (f) return /poster|notice/.test(f.id) ? { on: 'wall', lift: 1.95 } : /ring|carpet/.test(f.id) ? { on: 'air' } : { on: 'floor' };
    if (model === PLATE) return { on: 'air' }; return { on: this.level.model(model)?.on || 'floor' };
  }

  /* ------------------------------------------------------------ Coming and going */
  open() {
    this.on = true; this.root.hidden = false; document.body.classList.add('editing'); const c = this.camera; this.pos.copy(c.position); this.yaw = this.me.yaw; this.pitch = Math.max(-1.2, Math.min(1.2, this.me.pitch));
    if (this.me.zone !== this.zone || !this.shown) { this.zone = this.me.zone; } this.shown = true; this.changed();
  }
  close() { if (!this.on) return; this.on = false; this.book.forget(); this.mason.stop(); this.cancel(); this.upto = null; this.tuck(); this.pick([]); this.root.hidden = true; document.body.classList.remove('editing'); this.hover.visible = false; this.halt(); this.peek(0); this.heaven.look(); document.activeElement?.blur?.(); this.me.yaw = this.yaw; this.me.pitch = 0; }
  go(zone) { this.book.forget(); this.mason.drop(); this.cancel(); this.upto = null; this.tuck(); this.pick([]); this.enter(zone); this.zone = zone; const r = this.room, p = r.group.localToWorld(zone === 'lobby' ? V(0, 2.2, 7) : V(0, 1.9, -1.2)); this.pos.copy(p); this.yaw = zone === 'lobby' ? 0 : r.group.rotation.y; this.pitch = -.06; this.changed(); }

  /* ------------------------------------------------------------ The camera */
  /** You fly for as long as the right mouse button is down, so letting go of it always stops you, also when the browser missed that a key came up. */
  fly(dt) {
    if (!this.on) return; const k = this.looking === 2 ? this.keys : STILL, f = +k.has('KeyW') - +k.has('KeyS'), s = +k.has('KeyD') - +k.has('KeyA'), u = +k.has('KeyE') - +k.has('KeyQ'), v = (k.has('ShiftLeft') || k.has('ShiftRight') ? 9 : 3.4) * dt, c = this.camera;
    c.rotation.set(this.pitch, this.yaw, 0); const ahead = V(0, 0, -1).applyEuler(c.rotation), right = V(1, 0, 0).applyEuler(c.rotation); if (f || s || u) this.pos.addScaledVector(ahead, f * v).addScaledVector(right, s * v).add(V(0, u * v, 0)); c.position.copy(this.pos);
    if (this.moved && !this.looking) { this.moved = false; c.updateMatrixWorld(); this.point(); } this.outline(); this.portrait();
  }
  focus() { const box = new THREE.Box3(); for (const id of this.picked) { const t = this.thing(id); if (t) box.expandByObject(t.group); } if (box.isEmpty()) return; const mid = box.getCenter(V()), far = Math.max(1.4, box.getSize(V()).length() * 1.15), back = V(0, 0, 1).applyEuler(this.camera.rotation); this.pos.copy(mid).addScaledVector(back, far); }

  /* ------------------------------------------------------------ Looking at what is under the pointer */
  /** Which shapes count as something to put things on. Seats and the furniture of the building only stand on floors, never on each other. */
  mark(except = []) {
    const skip = new Set(except); this.room.group.traverse(o => { if (!o.isMesh) return; const m = o.material, id = o.userData.thing; if (id === undefined || !skip.has(id)) { if (!m.transparent && !m.isShaderMaterial) o.layers.enable(SEE); else o.layers.disable(SEE); } else o.layers.disable(SEE); });
    for (const id of skip) this.thing(id)?.group.traverse(o => o.layers.disable(SEE));
    // To draw on, only floors and walls count.
    if (this.mason.kind) for (const t of this.level.things.values()) if (t.zone === this.zone && !this.firm(t.id) && !t.floors.length) t.group.traverse(o => o.layers.disable(SEE));
    const heavy = t => t && (t.fixed || t.twin || t.seats?.length); if (except.some(id => heavy(this.thing(id)))) for (const t of this.level.things.values()) if (t.zone === this.zone && !t.floors.length && !this.firm(t.id)) t.group.traverse(o => o.layers.disable(SEE));
  }
  /** The surface at a spot of the window: { p, n } in the world, or null. */
  touch(x, y) {
    const r = this.renderer, c = this.camera, W = innerWidth, H = innerHeight, was = { bg: this.scene.background, a: r.getClearAlpha(), c: r.getClearColor(new THREE.Color()), t: r.getRenderTarget() };
    c.setViewOffset(W, H, x - .5, y - .5, 1, 1); c.layers.set(SEE); this.scene.background = null; this.scene.overrideMaterial = this.feel; r.shadowMap.needsUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(this.eye); r.clear(); r.render(this.scene, c); r.readRenderTargetPixels(this.eye, 0, 0, 1, 1, this.seen);
    this.scene.overrideMaterial = null; this.scene.background = was.bg; r.setClearColor(was.c, was.a); r.setRenderTarget(was.t); c.layers.set(0); c.clearViewOffset();
    const [px, py, pz, w] = this.seen; if (w < 1) return null; const q = Math.round(w - 1), a = q % 2048 / 2047 * 2 - 1, b = Math.floor(q / 2048) / 2047 * 2 - 1, n = V(a, b, 1 - Math.abs(a) - Math.abs(b)); if (n.z < 0) { const { x: nx, y: ny } = n; n.x = (1 - Math.abs(ny)) * (nx < 0 ? -1 : 1); n.y = (1 - Math.abs(nx)) * (ny < 0 ? -1 : 1); } return { p: V(px, py, pz), n: n.normalize() };
  }
  aim(x, y) { this.ray.setFromCamera(new THREE.Vector2(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2), this.camera); return this.ray; }
  /** The thing at a spot of the window. */
  at(x, y) {
    const ray = this.aim(x, y); let best = null, near = (this.touch(x, y)?.p.distanceTo(this.camera.position) ?? 1e9) + .06;
    for (const t of this.level.things.values()) { if (t.zone !== this.zone || !t.group.visible || t.tucked || this.locked(t.id) || t.shy && !this.picked.includes(t.id) || t.id === this.carry?.id) continue; const box = new THREE.Box3().setFromObject(t.group); if (!ray.ray.intersectsBox(box)) continue; const hit = ray.intersectObject(t.group, true).find(h => !h.object.isSprite); if (hit && hit.distance < near) { near = hit.distance; best = t.id; } } return best;
  }
  /* ------------------------------------------------------------ Lining up with other things */
  /** The box around a thing in the room, when it is placed like `item`. */
  box(t, item) { const b = this.bounds(t).applyMatrix4(matrixOf(item)); return { min: b.min.toArray(), max: b.max.toArray(), straight: item.turn.every(v => Math.abs(v - Math.round(v / 90) * 90) < .5) }; }
  /** Where `item` would line up with what is around it: shifts along the axes of the room. */
  near(item, axes) {
    const t = this.thing(item.id); if (!this.stick || this.free || !t || t.route) return [];
    if (!this.others) { const mine = new Set([...this.picked, item.id]); this.others = [...this.level.things.values()].filter(o => o.zone === this.zone && o.group.visible && !o.route && !mine.has(o.id)).map(o => this.box(o, this.item(o.id))); }
    const me = this.box(t, item), reach = Math.max(.03, Math.min(.3, this.room.group.localToWorld(V(...me.min.map((v, k) => (v + me.max[k]) / 2))).distanceTo(this.camera.position) * .012)); if (this.way(item.id, item.model).on !== 'wall') return snaps(me, this.others, axes, [0, 2], reach);
    // On a wall: along it and up, and only with what hangs on the same one.
    const yaw = item.turn[1] * RAD, along = Math.abs(Math.sin(yaw)) > .7 ? 2 : 0, out = 2 - along; return snaps(me, this.others.filter(b => Math.max(me.min[out] - b.max[out], b.min[out] - me.max[out]) < .3), axes.filter(a => a === 1 || a === along && me.straight), [along, 1], reach);
  }
  guides(found = []) { const l = this.guide, a = l.geometry.attributes.position, p = found.flatMap(f => f.lines.flat()).slice(0, a.count); p.forEach((v, i) => a.setXYZ(i, ...this.room.group.localToWorld(V(...v)).toArray())); a.needsUpdate = true; l.geometry.setDrawRange(0, p.length); l.visible = p.length > 0; }
  magnet() { this.stick = !this.stick; this.sticky.setAttribute('aria-pressed', this.stick); this.guides(); this.moved = true; }
  /** Puts an entry on the surface under a spot of the window, lined up with what is near. Returns whether there was a fitting surface. */
  place(item, x, y) {
    const on = this.way(item.id, item.model).on, hit = on === 'air' ? null : this.touch(x, y), free = copy(item); if (!this.lay(free, x, y, hit, 0)) { this.guides(); return false; }
    this.lay(item, x, y, hit, this.snap ? this.grid : 0); const found = this.near(free, on === 'wall' ? [0, 1, 2] : [0, 2]); for (const { axis, d } of found) item.at[axis] = neat(free.at[axis] + d); this.guides(found); return true;
  }
  lay(item, x, y, hit, step) {
    const { on, lift = 0 } = this.way(item.id, item.model), g = this.room.group, round = v => step ? Math.round(v / step) * step : v, turn = new THREE.Quaternion().copy(g.quaternion).invert();
    if (on === 'air') { const p = V(), h = g.localToWorld(V(...item.at)).y; if (!this.aim(x, y).ray.intersectPlane(new THREE.Plane(V(0, 1, 0), -h), p)) return false; g.worldToLocal(p); item.at = [neat(round(p.x)), item.at[1], neat(round(p.z))]; return true; }
    if (!hit) return false; const p = g.worldToLocal(hit.p.clone()), n = hit.n.clone().applyQuaternion(turn);
    if (on === 'wall') { if (Math.abs(n.y) > .6) return false; let yaw = Math.atan2(n.x, n.z) / RAD; if (Math.abs(yaw - Math.round(yaw / 5) * 5) < 1) yaw = Math.round(yaw / 5) * 5; yaw *= RAD; const side = V(Math.cos(yaw), 0, -Math.sin(yaw)), along = p.dot(side); p.addScaledVector(side, round(along) - along); p.y = round(p.y) - lift; item.turn = [item.turn[0], neat(yaw / RAD, 10), item.turn[2]]; item.at = p.toArray().map(v => neat(v)); return true; }
    if (on === 'ceiling') { const high = this.zone === 'lobby' ? p.z < -9.3 ? 3.5 : p.z < -4.7 ? 4.3 : 7.4 : this.zone === 'studio' ? this.room.H : HEIGHT[this.zone]; item.at = [neat(round(p.x)), neat(n.y < -.6 ? p.y : high), neat(round(p.z))]; return true; }
    if (Math.abs(n.y) <= .6) { const t = this.thing(item.id), b = t && this.bounds(t), out = b ? Math.max(b.max.z, -b.min.z, .1) : .3; p.addScaledVector(n.setY(0).normalize(), out + .02); const q = g.localToWorld(p.clone()); p.y = this.floor(q.x, q.z, this.zone); } else if (n.y < 0) return false;
    item.at = [neat(round(p.x)), neat(p.y), neat(round(p.z))]; return true;
  }

  /* ------------------------------------------------------------ The mouse */
  listen() {
    const v = this.view, here = e => { this.x = e.clientX; this.y = e.clientY; }; let down = null;
    v.addEventListener('pointerdown', e => {
      if (!this.on) return; here(e); if (document.activeElement !== document.body) document.activeElement?.blur?.();
      if (e.button) { this.looking = e.button; v.setPointerCapture(e.pointerId); return; }
      if (this.gizmo.enabled && this.gizmo.axis) return;
      if (this.carry) return this.drop(e.shiftKey);
      if (this.mason.kind) { this.free = e.ctrlKey || e.metaKey; v.setPointerCapture(e.pointerId); return this.mason.press(); }
      const id = this.at(e.clientX, e.clientY), more = e.shiftKey || e.ctrlKey; if (this.book.asking) { if (id) this.book.answer(id); return; } if (!id) { if (!more) this.pick([]); return; }
      if (more) return this.pick(this.picked.includes(id) ? this.picked.filter(k => k !== id) : [...this.picked, id]);
      const held = this.picked.includes(id); if (!held) this.pick([id]); if (!held && this.firm(id)) return; down = { x: e.clientX, y: e.clientY, id }; v.setPointerCapture(e.pointerId);
    });
    v.addEventListener('pointermove', e => {
      if (!this.on) return; here(e); this.free = e.ctrlKey || e.metaKey; if (this.looking && !(e.buttons & (this.looking === 2 ? 2 : 4))) this.halt();
      if (this.looking) { if (this.looking === 2) { this.yaw -= e.movementX * .0032; this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch - e.movementY * .0032)); } else { const c = this.camera; this.pos.addScaledVector(V(1, 0, 0).applyEuler(c.rotation), -e.movementX * .008).addScaledVector(V(0, 1, 0).applyEuler(c.rotation), e.movementY * .008); } return; }
      if (down && !this.dragging && this.tool === 'drag' && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 4) this.grab(down);
      this.moved = true;
    });
    const up = e => { if (this.looking && e.type === 'pointerup' && e.button !== this.looking) return; this.halt(); down = null; if (this.mason.from) { if (e.type === 'pointerup') this.mason.let(); else this.mason.drop(); } if (this.dragging) { this.dragging = null; this.end(); } }; v.addEventListener('pointerup', up); v.addEventListener('pointercancel', up); v.addEventListener('lostpointercapture', () => { if (this.looking) this.halt(); });
    v.addEventListener('dblclick', e => { if (!this.on || this.mason.kind || this.carry) return; const id = this.at(e.clientX, e.clientY); if (id && this.mason.drawn(id)) this.pick(this.mason.house(id)); });
    this.root.addEventListener('contextmenu', e => { if (!/^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.preventDefault(); });
    v.addEventListener('wheel', e => { if (!this.on) return; if (this.carry) return this.spin(e.deltaY > 0 ? 1 : -1); this.pos.addScaledVector(V(0, 0, -1).applyEuler(this.camera.rotation), -Math.sign(e.deltaY) * .6); }, { passive: true });
    addEventListener('keyup', e => this.keys.delete(e.code)); addEventListener('blur', () => this.halt()); document.addEventListener('visibilitychange', () => this.halt());
  }
  halt() { this.looking = 0; this.keys.clear(); }
  /** Starts sliding what you picked. Its foot follows the mouse, from where it was on the screen. */
  grab(from) {
    if (this.picked.length === 1 && this.level.items.get(from.id)?.model === 'drawn-wall' && !this.level.items.get(from.id).size) { this.others = null; if (this.mason.pull(from.id, from.x, from.y)) this.dragging = { pull: true }; return; }
    this.begin(); const way = this.way(from.id, this.item(from.id).model), foot = V(...this.item(from.id).at); foot.y += way.lift || 0; this.room.group.localToWorld(foot).project(this.camera);
    this.dragging = { id: from.id, dx: (foot.x + 1) / 2 * innerWidth - from.x, dy: (1 - foot.y) / 2 * innerHeight - from.y }; this.mark(this.picked);
  }
  /** Once per picture at most, because looking for the surface takes a moment. */
  point() {
    if (this.mason.kind) return this.mason.move(); if (this.dragging?.pull) return this.mason.tug();
    if (this.carry) { const ok = this.place(this.carry, this.x, this.y); this.level.put(copy(this.carry), true); this.thing(this.carry.id).group.visible = ok || this.carry.seen; this.carry.seen ||= ok; this.fit = ok; return; }
    if (this.dragging) {
      const d = this.dragging, was = this.before.get(d.id), item = copy(this.now.get(d.id)); if (!this.place(item, this.x + d.dx, this.y + d.dy)) return; this.now.set(d.id, item);
      // The others keep their place next to it, also when it goes round a corner.
      const delta = matrixOf(item).multiply(matrixOf(was).invert()); for (const id of this.picked) if (id !== d.id) this.now.set(id, this.after(this.before.get(id), delta)); this.preview(); return;
    }
    if (this.gizmo.dragging) return; const id = this.at(this.x, this.y); this.hovered = id && !this.picked.includes(id) ? id : null; this.view.style.cursor = id ? 'pointer' : '';
  }
  after(item, delta) { const p = V(), q = new THREE.Quaternion(), s = V(); delta.clone().multiply(matrixOf(item)).decompose(p, q, s); const e = new THREE.Euler().setFromQuaternion(q, 'YXZ'), size = s.toArray().map(v => neat(Math.max(.02, Math.abs(v)))), out = { ...copy(item), at: p.toArray().map(v => neat(v)), turn: [e.x, e.y, e.z].map(v => neat(v / RAD, 100)) }; if (size.some(v => Math.abs(v - 1) > .0005)) out.size = size; else delete out.size; return out; }

  /* ------------------------------------------------------------ Changing things */
  begin() { this.others = null; this.before = new Map(this.picked.map(id => [id, copy(this.item(id))])); this.now = new Map(this.before); this.pivot.updateMatrixWorld(true); this.from = this.pivot.matrixWorld.clone(); }
  /** The gizmo moved: everything you picked goes along. */
  follow() {
    if (!this.before) return; this.pivot.updateMatrixWorld(true);
    if (this.tool === 'translate') {
      const room = this.room.group, raw = V().setFromMatrixPosition(this.pivot.matrixWorld).sub(V().setFromMatrixPosition(this.from)).applyQuaternion(room.quaternion.clone().invert()).toArray(), lead = this.before.get(this.picked[0]), axes = [0, 1, 2].filter(a => Math.abs(raw[a]) > 1e-5), found = this.near({ ...lead, at: lead.at.map((v, a) => v + raw[a]) }, axes);
      const by = raw.map((v, a) => { const s = found.find(f => f.axis === a); return s ? v + s.d : this.snap && axes.includes(a) ? Math.round((lead.at[a] + v) / this.grid) * this.grid - lead.at[a] : v; });
      for (const [id, i] of this.before) this.now.set(id, { ...copy(i), at: i.at.map((v, a) => neat(v + by[a])) }); this.guides(found); this.preview(); return;
    }
    const g = this.room.group.matrixWorld, delta = g.clone().invert().multiply(this.pivot.matrixWorld).multiply(this.from.clone().invert()).multiply(g);
    for (const [id, i] of this.before) this.now.set(id, this.after(i, delta)); this.preview();
  }
  preview() { for (const [id, i] of this.now) { const t = this.thing(id); if (t) this.level.move(t, i); } const one = this.now.size === 1 && [...this.now.values()][0]; if (one) this.numbers?.(one); }
  end() { this.guides(); if (!this.before) return; const list = [...this.now].map(([id, after]) => ({ before: this.before.get(id), after })).filter(c => JSON.stringify(c.before) !== JSON.stringify(c.after)); this.before = null; if (list.length) this.commit(list); else this.attach(); this.mark(); }
  /** Does it here and for everybody else, and remembers how to undo it. Each change is { before, after }; null means not there. */
  commit(list, room, again, name) {
    this.guides(); this.others = null; if (!again) for (const c of list) if (!c.before && c.after?.zone === 'surface' && !c.after.where && !c.after.id.startsWith('fixed-') && c.after.model !== 'rule') c.after.where = this.rooms.surface.at;
    if (!again) { this.past.push({ list, room, name: name || this.called(list, room) }); if (this.past.length > 200) this.past.shift(); this.future = []; }
    const put = [], del = [], zones = new Set(); for (const { before, after } of list) { const home = after && this.level.fixed.get(after.id)?.home, back = home && !after.size && !after.gone && !after.lock && !after.set && ['at', 'turn'].every(k => after[k].every((v, n) => Math.abs(v - home[k][n]) < .006)); if (after && !back) { this.level.put(copy(after), true); put.push(after); zones.add(after.zone); } else { this.level.remove(before.id, true); del.push(before.id); } if (before) zones.add(before.zone); }
    // A piece of the building that is back where it belongs needs no entry; that is also how undo leaves it.
    for (const z of zones) this.level.settle(z); if (room) { this.level.lib.room = copy(room.after); this.reshape(); }
    if (del.length || room || !put.length) this.send({ type: 'edit', put: [], del, ...(room ? { room: room.after } : {}) }); for (let i = 0; i < put.length; i += 60) this.send({ type: 'edit', put: put.slice(i, i + 60), del: [] });
    this.picked = this.picked.filter(id => this.thing(id)?.group.visible); this.changed(); this.told();
  }
  undo(back = true) { const to = this.past.length + (back ? -1 : 1); if (to >= 0 && to <= this.past.length + this.future.length) this.jump(to); }
  /** What a step is called in the history. */
  called(list, room) {
    if (!list.length) return room ? 'Changed Room 5' : 'Nothing'; const { before: a, after: b } = list[0], i = b || a, what = list.length > 1 ? `${list.length} things` : this.level.nameOf(i), not = k => list.some(c => c.before && c.after && JSON.stringify(c.before[k]) !== JSON.stringify(c.after[k]));
    const did = !a ? 'Placed' : !b ? 'Removed' : not('gone') ? b.gone ? 'Hid' : 'Showed' : not('set') || not('name') ? 'Changed' : not('lock') ? b.lock ? 'Locked' : 'Unlocked' : not('size') ? 'Resized' : not('turn') && !not('at') ? 'Turned' : 'Moved'; return `${did} ${/^[A-Z][a-z]/.test(what) ? what[0].toLowerCase() + what.slice(1) : what}`;
  }
  /** Goes to a step of the history: 0 is before the first one. Everything in between happens at once. */
  jump(to) {
    const n = this.past.length; if (to === n) return; const back = to < n, steps = back ? this.past.slice(to).reverse() : this.future.slice(n - to).reverse(), all = new Map(); let room = null;
    for (const s of steps) { for (const c of s.list) { const [a, b] = back ? [c.after, c.before] : [c.before, c.after], id = (a || b).id; if (!all.has(id)) all.set(id, { before: a }); all.get(id).after = b; } if (s.room) { const [a, b] = back ? [s.room.after, s.room.before] : [s.room.before, s.room.after]; room ??= { before: a }; room.after = b; } }
    this.mason.drop(); this.cancel(); if (back) this.future.push(...this.past.splice(to).reverse()); else this.past.push(...this.future.splice(n - to).reverse()); this.commit([...all.values()].filter(c => c.before || c.after), room, true);
  }
  /** Changes settings of what you picked. */
  set(change) { this.commit(this.picked.map(id => { const before = copy(this.item(id)), after = copy(before); change(after); return { before, after }; })); }
  erase() { const ids = this.picked.filter(id => !this.locked(id)); this.picked = []; if (ids.length) this.commit(ids.map(id => { const before = copy(this.item(id)); return { before, after: id.startsWith('fixed-') ? { ...before, gone: true } : null }; })); }
  duplicate() {
    const ids = this.picked.filter(id => !id.startsWith('fixed-') || this.level.copies(id)); if (!ids.length) { if (this.picked.length) this.note('There can only be one of this, because something in the building looks for it there.'); return; }
    const group = ids.length > 1 && new THREE.Box3(); if (group) for (const id of ids) { const b = this.box(this.thing(id), this.item(id)); group.expandByPoint(V(...b.min)).expandByPoint(V(...b.max)); }
    const list = ids.map(id => { const after = copy(this.item(id)); if (this.level.fixed.has(id)) after.model = id; delete after.lock; after.id = newId(); const a = after.turn[1] * RAD, box = this.bounds(this.thing(id)), wide = Math.max(.1, (box.max.x - box.min.x) * (after.size?.[0] || 1)) + (this.way(id, after.model).on === 'wall' ? .1 : .02); after.at = group ? [neat(after.at[0] + group.max.x - group.min.x + .02), ...after.at.slice(1)] : [neat(after.at[0] + Math.cos(a) * wide), after.at[1], neat(after.at[2] - Math.sin(a) * wide)]; return { before: null, after }; });
    this.commit(list); this.pick(list.map(c => c.after.id));
  }
  nudge(x, y, z) { if (!this.picked.length) return; const a = Math.round(this.yaw / (Math.PI / 2)) * Math.PI / 2 - this.room.group.rotation.y, s = this.snap ? this.grid : .01, dx = (Math.cos(a) * x + Math.sin(a) * z) * s, dz = (-Math.sin(a) * x + Math.cos(a) * z) * s; this.set(i => { i.at = [neat(i.at[0] + dx), neat(i.at[1] + y * s), neat(i.at[2] + dz)]; }); }
  /** Lines several things up, or spreads them evenly between the first and the last. */
  line(axis, spread) {
    const l = this.picked.map(id => this.item(id)), at = l.map(i => i.at[axis]), first = l[0].at[axis]; if (!spread) return this.set(i => { i.at[axis] = first; });
    const long = [0, 2].map(k => Math.max(...l.map(i => i.at[k])) - Math.min(...l.map(i => i.at[k]))), k = long[0] >= long[1] ? 0 : 2, order = [...l].sort((a, b) => a.at[k] - b.at[k]), lo = order[0].at[k], hi = order.at(-1).at[k]; this.set(i => { i.at[k] = neat(lo + (hi - lo) * order.findIndex(o => o.id === i.id) / (order.length - 1)); });
  }

  /* ------------------------------------------------------------ New things */
  /** Takes a model from the library in your hand; it hangs on the pointer until you click. */
  take(model, set) { this.mason.stop(); this.cancel(); this.pick([]); this.others = null; this.carry = { id: newId(), model, zone: this.zone, at: [0, -60, 0], turn: [0, neat(Math.round((this.yaw - this.room.group.rotation.y) / RAD / 90) * 90), 0], ...(set ? { set } : {}) }; this.level.put(copy(this.carry), true); this.mark([this.carry.id]); this.moved = true; this.hint(); }
  drop(again) { if (!this.fit) return this.note(`This goes on ${{ wall: 'a wall', ceiling: 'the ceiling', floor: 'the floor' }[this.way('', this.carry.model).on]}.`); const { seen, ...after } = this.carry; this.carry = null; this.commit([{ before: null, after }]); if (again) { this.take(after.model, after.set); this.carry.turn = [...after.turn]; } else { this.pick([after.id]); this.hint(); } }
  cancel() { this.guides(); if (!this.carry) return; this.level.remove(this.carry.id); this.carry = null; this.hint(); this.mark(); }
  spin(k) { const by = this.snap ? 15 : 5; if (this.carry) { this.carry.turn[1] = (this.carry.turn[1] + k * by) % 360; this.moved = true; } else if (this.picked.length) this.set(i => { i.turn[1] = (i.turn[1] + k * by) % 360; }); }
  /** Files from a designer or from the internet: pictures and .glb models. */
  async bring(files) {
    let last = null; for (const f of files) try { this.state.textContent = `Adding ${f.name}`; const a = await fetch('api/library/' + encodeURIComponent(f.name), { method: 'PUT', body: f }); if (!a.ok) throw new Error(await a.text()); last = (await a.json()).name; } catch (e) { this.note(`${f.name}: ${e.message}`); }
    await this.level.again(); this.told(); if (!last) return this.changed(); this.tab = last.endsWith('.glb') ? 'models' : 'pictures'; this.find = ''; this.changed(); if (last.endsWith('.glb')) this.take(last.slice(0, -4)); else this.use(last);
  }
  /** A picture goes on what you picked if that shows one; otherwise it becomes a poster. */
  use(name) { const id = this.picked[0]; if (this.picked.length === 1 && this.level.model(this.item(id)?.model)?.options?.picture) this.set(i => { i.set = { ...i.set, picture: name }; }); else this.take('poster', { picture: name }); }
  async design(name) {
    const d = await (await fetch(`library/designs/${name}.json`, { cache: 'no-cache' })).json(), old = [...this.level.items.values()].filter(i => i.zone === 'studio'); if (this.zone !== 'studio') this.go('studio');
    this.commit([...old.map(before => ({ before: copy(before), after: null })), ...d.items.map(i => ({ before: null, after: { ...i, id: newId(), zone: 'studio' } }))], { before: copy(this.level.lib.room), after: d.room }); this.note(`${d.name} is in Room 5 now. Ctrl+Z brings back what was there.`);
  }

  /* ------------------------------------------------------------ Showing what is picked */
  bounds(t) { const out = new THREE.Box3(), inv = t.group.matrixWorld.clone().invert(), m = new THREE.Matrix4(), b = new THREE.Box3(); t.group.updateWorldMatrix(true, true); inv.copy(t.group.matrixWorld).invert(); t.group.traverse(o => { if (!o.isMesh || !o.geometry) return; const own = o.isInstancedMesh ? o : o.geometry; if (!own.boundingBox) own.computeBoundingBox(); out.union(b.copy(own.boundingBox).applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld))); }); if (out.isEmpty()) out.set(V(-.1, 0, -.1), V(.1, .2, .1)); return out; }
  outline() {
    const around = (l, id) => { const t = id && this.thing(id); l.visible = !!t && t.group.visible; if (!l.visible) return; if (l.box !== t.group || l.n !== t.group.children.length) { l.local = this.bounds(t); l.box = t.group; l.n = t.group.children.length; } const s = l.local.getSize(V()).addScalar(.02), c = l.local.getCenter(V()); t.group.updateWorldMatrix(true, false); l.matrix.multiplyMatrices(t.group.matrixWorld, new THREE.Matrix4().compose(c, new THREE.Quaternion(), s)); l.matrixWorldNeedsUpdate = true; };
    while (this.boxes.length < this.picked.length) this.boxes.push(this.frame(0xffb52a, .95)); this.boxes.forEach((l, i) => around(l, this.picked[i])); around(this.hover, this.hovered);
  }
  pick(ids) { if (this.book.asking && ids.length) return this.book.answer(ids.at(-1)); this.picked = ids; this.hovered = null; this.attach(); this.list(); this.inspect(); }
  attach() {
    const on = this.on && this.tool !== 'drag' && this.picked.length > 0, g = this.gizmo; g.enabled = on; this.helper.visible = on; if (!on) { g.detach(); return; }
    const mid = V(); for (const id of this.picked) mid.add(V(...this.item(id).at)); mid.divideScalar(this.picked.length); if (this.picked.length === 1) mid.y += this.way(this.picked[0]).lift || 0; this.room.group.localToWorld(mid); this.pivot.position.copy(mid); this.pivot.scale.set(1, 1, 1);
    if (this.picked.length === 1) this.pivot.quaternion.copy(this.room.group.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(...this.item(this.picked[0]).turn.map(v => v * RAD), 'YXZ'))); else this.pivot.quaternion.copy(this.room.group.quaternion);
    this.pivot.updateMatrixWorld(true); g.setMode(this.tool); g.setSpace(this.tool === 'translate' ? 'world' : 'local'); g.setTranslationSnap(null); g.setRotationSnap(this.snap ? 15 * RAD : null); g.setScaleSnap(this.snap ? .05 : null); g.attach(this.pivot);
  }

  /* ------------------------------------------------------------ Keys */
  key(e) {
    const field = /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) && !['checkbox', 'range', 'color'].includes(e.target.type), k = e.key.toLowerCase(), stop = () => e.preventDefault();
    if (field) { if (k === 'escape') { stop(); e.target.blur(); } return; }
    if (e.ctrlKey || e.metaKey) { if (k === 'z') { stop(); this.undo(!e.shiftKey); } else if (k === 'y') { stop(); this.undo(false); } else if (k === 'd') { stop(); this.duplicate(); } else if (k === 'a') { stop(); this.pick([...this.level.things.values()].filter(t => t.zone === this.zone && !t.fixed && !this.locked(t.id)).map(t => t.id)); } else if (k === 's') { stop(); this.note('Every change is saved by itself.'); } return; }
    if (/^Key[WASDQE]$|^Shift/.test(e.code)) { stop(); this.keys.add(e.code); return; }
    if (/^Arrow|^Page/.test(e.code)) { stop(); const [x, y, z] = { ArrowLeft: [-1, 0, 0], ArrowRight: [1, 0, 0], ArrowUp: [0, 0, -1], ArrowDown: [0, 0, 1], PageUp: [0, 1, 0], PageDown: [0, -1, 0] }[e.code]; const wall = this.picked.length && this.picked.every(id => this.way(id, this.item(id).model).on === 'wall'); return wall && z ? this.nudge(0, -z, 0) : this.nudge(x, y, z); }
    if (e.repeat) return; if (/^Digit[1-4]$/.test(e.code)) { stop(); return this.use4(TOOLS[+e.code[5] - 1][0]); }
    if (k === 'r') this.spin(e.shiftKey ? -1 : 1); else if (k === 'f') this.focus(); else if (k === 'n') this.magnet(); else if (k === 'b') { this.tab = 'build'; this.shelf(); } else if (k === 'delete' || k === 'backspace') { stop(); if (this.carry) this.cancel(); else this.erase(); } else if (k === 'l') this.leave();
    else if (k === 'escape') { stop(); if (this.book.forget()) return; if (this.mason.from) this.mason.drop(); else if (this.mason.kind) this.mason.stop(); else if (this.carry) this.cancel(); else if (this.picked.length) this.pick([]); }
  }
  use4(tool) { this.tool = tool; for (const b of this.tools.children) b.setAttribute('aria-pressed', b.dataset.tool === tool); this.attach(); }

  /* ------------------------------------------------------------ The panels */
  dom() {
    const b = (label, title, act, more = {}) => make('button', { type: 'button', textContent: label, title, onclick: act, ...more });
    this.where = make('select', { title: 'Room', onchange: e => { this.go(e.target.value); e.target.blur(); } }); this.where.append(make('option', { value: 'lobby', textContent: 'Lobby' }), ...Object.entries(this.HALLS).map(([id, h]) => make('option', { value: id, textContent: h.title }))); this.where.ariaLabel = 'Room';
    this.tools = make('div', { className: 'group' }, ...TOOLS.map(([id, label, title]) => { const t = b(label, title, () => this.use4(id)); t.dataset.tool = id; t.setAttribute('aria-pressed', id === 'drag'); return t; }));
    const grid = make('select', { title: 'Steps when you move', onchange: e => { this.grid = +e.target.value; this.snap = this.grid > 0; this.attach(); e.target.blur(); } }, ...[[0, 'No steps'], [.01, '1 cm steps'], [.05, '5 cm steps'], [.1, '10 cm steps'], [.25, '25 cm steps'], [.5, '50 cm steps']].map(([v, t]) => make('option', { value: v, textContent: t, selected: v === .05 }))); grid.ariaLabel = 'Steps';
    this.sticky = b('Snap', 'Line up with other things while you move something (N). Hold Ctrl to leave it out for a moment', e => { this.magnet(); e.currentTarget.blur(); }); this.sticky.setAttribute('aria-pressed', this.stick);
    this.back = b('Undo', 'Ctrl+Z', () => this.undo()); this.forth = b('Redo', 'Ctrl+Y', () => this.undo(false)); this.state = make('span', { className: 'state', role: 'status' });
    this.see = make('select', { title: 'What you see from above', onchange: e => { this.upto = e.target.value === '' ? null : +e.target.value; this.tuck(); e.target.blur(); } }); this.see.ariaLabel = 'What you see';
    const bar = make('header', {}, this.where, this.tools, grid, this.sticky, this.see, b('From above', 'Look down on the room, without its ceiling', e => { this.above(); e.currentTarget.blur(); }), make('div', { className: 'group' }, this.back, this.forth), this.state, b('Walk around', 'Leave the editor (L)', () => this.leave(), { className: 'main' }));
    const file = make('input', { type: 'file', multiple: true, hidden: true, accept: '.svg,.png,.jpg,.jpeg,.webp,.glb', onchange: e => { const f = [...e.target.files]; e.target.value = ''; this.bring(f); } });
    this.tabs = make('div', { className: 'tabs' }, ...[['build', 'Build'], ['models', 'Models'], ['pictures', 'Pictures'], ['designs', 'Rooms'], ['sky', 'Sky'], ['eggs', 'Eggs']].map(([id, t]) => { const k = b(t, '', () => { this.book.forget(); this.tab = id; this.shelf(); }); k.dataset.tab = id; return k; }));
    this.search = make('input', { type: 'search', placeholder: 'Search', oninput: e => { this.find = e.target.value.toLowerCase(); this.shelf(); } }); this.search.ariaLabel = 'Search the library'; this.shelves = make('div', { className: 'shelves' });
    const left = make('aside', { className: 'left' }, this.tabs, this.search, this.shelves, make('div', { className: 'add' }, b('Add your own files', '', () => file.click()), make('small', { textContent: 'SVG or another picture, or a 3D model as .glb. You can also drop them on the room.' }), file));
    this.names = make('ul', { className: 'names' }); this.panel = make('div', { className: 'panel' }); const right = make('aside', { className: 'right' }, make('h3', { textContent: 'In this room' }), this.names, this.panel);
    this.tip = make('p', { className: 'tip' }); this.steps = make('footer', {}); this.steps.ariaLabel = 'History'; this.root = make('section', { id: 'editor', hidden: true }, bar, left, right, this.tip, this.steps); this.root.ariaLabel = 'Level editor'; document.body.append(this.root); this.hint();
  }
  hint() { this.tip.textContent = this.book?.asking ? 'Click the thing you mean, in the room or in the list on the right. Esc stops.' : this.mason.kind ? this.mason.hint() : this.carry ? 'Click to place, Shift+click to place more. R or the wheel turns it. Green lines show what it lines up with; hold Ctrl to leave that out. Esc puts it back.' : 'Hold the right mouse button to look around and fly: WASD or ZQSD, E and Q for up and down, Shift for faster. Click a thing to pick it, F flies to it.'; }
  told() { this.state.textContent = 'Saved'; clearTimeout(this.telling); this.telling = setTimeout(() => { this.state.textContent = ''; }, 2500); }
  /** The history along the bottom: every step has a name, and a click goes there. */
  history() {
    const now = this.past.length, step = (n, name) => { const k = make('button', { type: 'button', textContent: name, title: n > now ? 'Do this again' : n < now ? 'Go back to here' : 'You are here', onclick: () => this.jump(n) }); k.classList.toggle('later', n > now); if (n === now) k.setAttribute('aria-current', 'step'); return k; };
    this.steps.replaceChildren(make('b', { textContent: 'History' }), step(0, 'Start'), ...[...this.past, ...[...this.future].reverse()].map((s, i) => step(i + 1, s.name))); const on = this.steps.querySelector('[aria-current]'); if (on) this.steps.scrollLeft = on.offsetLeft - this.steps.clientWidth * .6;
  }
  /** Hides what is above `upto`, only for you, so that you can look into a room from above. */
  tuck() {
    const heights = [...new Set([...this.level.items.values()].filter(i => i.model === PLATE && i.zone === this.zone && (i.set?.h ?? SLAB) >= .1).map(i => i.at[1]))].sort((a, b) => a - b), at = this.upto; this.see.replaceChildren(...[['', 'See everything'], [99, 'Without the ceiling'], ...heights.map(h => [h, `Only below ${neat(h, 10)} m`])].map(([v, t]) => make('option', { value: v, textContent: t, selected: String(v) === String(at ?? '') })));
    for (const t of this.level.things.values()) { const off = at !== null && t.zone === this.zone && (!!t.lid || !t.fixed && (this.item(t.id)?.at[1] ?? 0) >= at - .01); if (off || t.tucked) for (const c of t.group.children) c.visible = !off; t.tucked = off; }
  }
  above() { const g = this.room.group, p = g.worldToLocal(this.pos.clone()), r = this.zone === 'lobby' ? [17, 8] : [6, 14]; if (this.zone === 'lobby') { p.x = Math.max(-r[0], Math.min(r[0], p.x)); p.z = Math.max(-r[1], Math.min(r[1], p.z)); } p.y = ['lobby', 'drivein', 'surface'].includes(this.zone) ? 13 : (this.zone === 'studio' ? this.room.H : HEIGHT[this.zone]) - .4; this.pos.copy(g.localToWorld(p)); this.yaw = g.rotation.y; this.pitch = -1.55; this.upto ??= +(this.see.options[2]?.value ?? 99); this.tuck(); this.moved = true; }
  /** Something changed, here or by somebody else. */
  changed() {
    if (!this.on) return; this.where.value = this.zone; this.tuck(); this.history(); this.picked = this.picked.filter(id => this.thing(id)?.group.visible); this.back.disabled = !this.past.length; this.forth.disabled = !this.future.length; for (const l of [...this.boxes, this.hover]) l.box = null;
    this.mark(this.carry ? [this.carry.id] : []); this.attach(); this.list(); this.inspect(); this.shelf(); if (this.room.lamps.length > PER) this.state.textContent = 'Too many lamps in this room: the last ones stay dark';
  }
  list() {
    const all = [...this.level.things.values()].filter(t => t.zone === this.zone && t.id !== this.carry?.id && !t.id.startsWith('ghost-') && !this.level.elsewhere(t.id)), row = t => { const i = this.item(t.id), gone = !t.group.visible, li = make('li', {}, make('button', { type: 'button', className: 'name', textContent: this.level.nameOf(i) + (i.set?.picture ? `: ${i.set.picture.replace(/\.\w+$/, '').replace(/-/g, ' ')}` : i.set?.text ? `: ${i.set.text}` : ''), onclick: e => { if (gone) return this.commit([{ before: copy(i), after: { ...copy(i), gone: undefined } }]); this.pick(e.shiftKey || e.ctrlKey ? [...new Set([...this.picked, t.id])] : [t.id]); if (!e.shiftKey && !e.ctrlKey) this.focusIfFar(); } })); li.classList.toggle('on', this.picked.includes(t.id)); li.classList.toggle('gone', gone); if (gone) li.append(make('small', { textContent: 'hidden, click to bring back' })); else if (this.locked(t.id)) li.append(make('small', { textContent: 'locked' })); return li; };
    // A route is one line in the list; its points show once you picked one.
    const trail = name => { const l = eggs.filter(t => t.route === name), there = l.filter(t => t.group.visible), open = l.some(t => this.picked.includes(t.id)), li = make('li', {}, make('button', { type: 'button', className: 'name', textContent: name, title: 'Picks the whole route', onclick: () => { if (!there.length) return this.commit(l.map(t => { const i = copy(this.item(t.id)); return { before: i, after: { ...copy(i), gone: undefined } }; })); this.pick(there.map(t => t.id)); this.focusIfFar(); } }), make('small', { textContent: there.length ? `${there.length} points` : 'hidden, click to bring back' })); li.classList.toggle('gone', !there.length); return [li, ...(open ? l.map(t => { const r = row(t); r.classList.add('sub'); return r; }) : [])]; };
    const placed = all.filter(t => !t.fixed), eggs = all.filter(t => t.egg), fixed = all.filter(t => t.fixed && !t.egg), top = this.names.scrollTop, built = placed.filter(t => this.mason.drawn(t.id) || this.item(t.id).model === 'stairs'), part = (title, rows) => rows.length ? [make('li', { className: 'head', textContent: title }), ...rows] : []; this.names.replaceChildren(...placed.filter(t => !built.includes(t)).map(row), ...part('What you built', built.map(row)), ...part('Easter eggs', [...eggs.filter(t => !t.route).map(row), ...[...new Set(eggs.map(t => t.route).filter(Boolean))].flatMap(trail)]), ...part('Part of the building', fixed.map(row))); if (!all.length) this.names.append(make('li', { className: 'none', textContent: 'Nothing yet. Pick something on the left.' })); this.names.scrollTop = top; const on = this.names.querySelector('.on'); if (on && !on.matches(':hover')) on.scrollIntoView({ block: 'nearest' });
  }
  focusIfFar() { const t = this.thing(this.picked[0]), p = t && t.group.getWorldPosition(V()).project(this.camera); if (p && (p.z > 1 || Math.abs(p.x) > .55 || Math.abs(p.y) > .8)) this.focus(); }

  /** The right side: every setting of what you picked, in numbers too. */
  inspect() {
    const P = this.panel, ids = this.picked, b = (t, act, title = '') => make('button', { type: 'button', textContent: t, title, onclick: act }); this.numbers = null; P.replaceChildren();
    if (!ids.length) { if (this.zone === 'studio') this.shell(); else if (HALLS[this.zone]) this.canvas(); if (this.zone !== 'studio') P.append(make('p', { className: 'quiet', textContent: 'Pick something in the room or in the list to change it.' })); return; }
    const acts = make('div', { className: 'row' }, b('Duplicate', () => this.duplicate(), 'Ctrl+D'), b(ids.every(i => i.startsWith('fixed-')) ? 'Hide' : 'Delete', () => this.erase(), 'Delete'));
    const about = this.thing(ids[0])?.about, one = this.thing(ids[0])?.route, home = () => acts.append(b('Put back', () => this.set(k => { const f = this.level.fixed.get(k.id); k.at = [...f.home.at]; k.turn = [...f.home.turn]; delete k.size; }), 'Where it stood at first')), tell = () => { if (about) P.append(make('p', { className: 'quiet', textContent: about })); };
    if (ids.length > 1) { const same = one && ids.every(id => this.thing(id)?.route === one); if (ids.every(id => this.level.fixed.has(id))) home(); P.append(make('h3', { textContent: same ? `${one}, ${ids.length} points` : `${ids.length} things` })); if (same) tell(); P.append(make('div', { className: 'row' }, b('Same height', () => this.line(1)), b('Line up X', () => this.line(0)), b('Line up Z', () => this.line(2)), b('Spread evenly', () => this.line(0, true))), acts); this.choices(); this.coats(P); this.mason.panel(P); this.together(P); return; }
    const id = ids[0], i = this.item(id), m = this.level.model(i.model), fixed = id.startsWith('fixed-'); acts.append(b(this.locked(id) ? 'Unlock' : 'Lock', () => this.set(k => { k.lock = !this.locked(id); if (!k.lock && id !== 'fixed-carpet') delete k.lock; }), 'A locked thing cannot be clicked in the room'));
    if (fixed) home(); else if (i.zone === 'surface') { const on = make('input', { type: 'checkbox', checked: i.where !== '*', onchange: () => this.set(k => { k.where = on.checked ? this.rooms.surface.at : '*'; }) }); acts.append(make('label', { className: 'tick' }, on, `Only on ${this.rooms.surface.title2 || 'this planet'}`)); }
    P.append(fixed ? make('h3', { textContent: this.level.nameOf(i) }) : make('input', { className: 'title', value: this.level.nameOf(i), maxLength: 40, onchange: e => this.set(k => { const v = e.target.value.trim(); if (v && v !== m?.name) k.name = v; else delete k.name; }) }), acts); tell(); this.choices(); this.coats(P); this.mason.panel(P); if ((!fixed || this.level.copies(id)) && !this.mason.drawn(id)) this.several(P, i);
    // Place, turn and size, to the millimetre.
    const cells = {}, row = (label, key, k, step, dflt) => { const l = make('div', { className: 'nums' }, make('span', { textContent: label })); cells[key] = ['X', 'Y', 'Z'].map((axis, n) => { const f = make('input', { type: 'number', step, value: (i[key] || dflt)[n] * k, title: `${label} ${axis}`, onchange: () => { const v = parseFloat(f.value); if (!Number.isFinite(v)) return this.inspect(); this.set(t => { const l = [...(t[key] || dflt)]; if (key === 'size' && this.even) { const by = v / l[n]; l.forEach((q, a) => { l[a] = neat(q * by); }); } else l[n] = v / k; t[key] = l; if (key === 'size' && l.every(q => q === 1)) delete t.size; }); } }); f.ariaLabel = `${label} ${axis}`; l.append(f); return f; }); P.append(l); };
    P.append(make('div', { className: 'nums head' }, make('span'), ...['X', 'Y (up)', 'Z'].map(t => make('b', { textContent: t })))); row('Place (m)', 'at', 1, .01, [0, 0, 0]); row('Turn (°)', 'turn', 1, 1, [0, 0, 0]); row('Size (×)', 'size', 1, .05, [1, 1, 1]); this.even ??= true; P.append(make('label', { className: 'tick' }, make('input', { type: 'checkbox', checked: this.even, onchange: e => { this.even = e.target.checked; } }), 'Keep the proportions'));
    this.numbers = k => { for (const [key, d] of [['at', [0, 0, 0]], ['turn', [0, 0, 0]], ['size', [1, 1, 1]]]) cells[key].forEach((f, n) => { f.value = (k[key] || d)[n]; }); };
    for (const [k, o] of Object.entries(m?.options || {})) if (!HIDE.has(k) && !(i.set?.shape && /^[wd]$/.test(k) && i.model === PLATE)) P.append(this.option(o.name || k, i.set?.[k] ?? o.is, o, v => this.set(t => { t.set = { ...t.set, [k]: v }; if (v === o.is) delete t.set[k]; if (!Object.keys(t.set).length) delete t.set; }), k === 'picture'));
  }
  /** A whole row at once, such as seats, posters or lamps. */
  several(P, i) {
    const box = this.bounds(this.thing(i.id)), wide = (box.max.x - box.min.x) * (i.size?.[0] || 1), q = this.series ??= { n: 4, gap: .1, way: 'x' }, num = (k, title, min, step) => { const f = make('input', { type: 'number', value: q[k], min, step, title, onchange: () => { const v = parseFloat(f.value); if (Number.isFinite(v)) q[k] = Math.max(min, v); f.value = q[k]; } }); f.ariaLabel = title; return make('label', {}, make('small', { textContent: title }), f); }, way = make('select', { onchange: () => { q.way = way.value; } }, ...[['x', 'Beside it'], ['z', 'Behind it'], ['y', 'Above it']].map(([v, t]) => make('option', { value: v, textContent: t, selected: v === q.way }))); way.ariaLabel = 'Which way';
    P.append(make('div', { className: 'hole' }, make('b', { textContent: 'Make a row' }), make('button', { type: 'button', textContent: 'Place them', onclick: () => { const n = Math.min(60, Math.round(q.n)), list = [], long = { x: wide, y: box.max.y - box.min.y, z: box.max.z - box.min.z }[q.way] + q.gap, a = i.turn[1] * RAD, d = q.way === 'x' ? [Math.cos(a), 0, -Math.sin(a)] : q.way === 'y' ? [0, 1, 0] : [-Math.sin(a), 0, -Math.cos(a)]; for (let k = 1; k < n; k++) { const after = { ...copy(i), id: newId(), at: i.at.map((v, c) => neat(v + d[c] * long * k)) }; if (this.level.fixed.has(i.id)) after.model = i.id; delete after.lock; list.push({ before: null, after }); } if (!list.length) return; this.commit(list, null, false, `Made a row of ${n}`); this.pick([i.id, ...list.map(c => c.after.id)]); } }), num('n', 'How many in all', 2, 1), num('gap', 'Space between (m)', -5, .05), make('label', {}, make('small', { textContent: 'Which way' }), way)));
  }
  /** Several of the same model: one setting for all of them. */
  together(P) {
    const l = this.picked.map(id => this.item(id)), m = l[0].model && l.every(i => i.model === l[0].model) && !this.mason.drawn(l[0].id) && this.level.model(l[0].model); if (!m) return;
    for (const [k, o] of Object.entries(m.options || {})) if (!HIDE.has(k)) P.append(this.option(o.name || k, l[0].set?.[k] ?? o.is, o, v => this.set(t => { t.set = { ...t.set, [k]: v }; if (v === o.is) delete t.set[k]; if (!Object.keys(t.set).length) delete t.set; }), k === 'picture'));
  }
  /** What a piece of the building is made of. With several picked, a change goes to every one that was built of the same. */
  coats(P) {
    const L = this.level, parts = new Map(); for (const id of this.picked) if (L.piece(id) || L.fixed.has(this.item(id).model)) L.skins(this.thing(id)).forEach((s, n) => { const key = s.m.uuid; if (!parts.has(key)) parts.set(key, { ...s, at: [] }); parts.get(key).at.push([id, 'm' + (n + 1)]); }); if (!parts.size) return;
    const kinds = { ...WALLS, paint: 'Paint', gloss: 'Glossy paint', glow: 'Light' }, box = make('div', { className: 'coats' }, make('h3', { textContent: 'Materials' })), show = (at, on) => { for (const [id, k] of at) { const s = L.skins(this.thing(id))[k.slice(1) - 1]; for (const o of s.meshes) if (on) { o.userData.was ??= o.material; o.material = this.mark2 ??= new THREE.MeshBasicMaterial({ color: 0xffb52a }); } else if (o.userData.was) { o.material = o.userData.was; delete o.userData.was; } } };
    const put = (at, spec, name) => { show(at, false); const by = new Map(); for (const [id, k] of at) { if (!by.has(id)) by.set(id, []); by.get(id).push(k); } this.commit([...by].map(([id, keys]) => { const before = copy(this.item(id)), after = copy(before); after.set = { ...after.set }; for (const k of keys) if (spec) after.set[k] = spec; else delete after.set[k]; if (!Object.keys(after.set).length) delete after.set; return { before, after }; }).filter(c => JSON.stringify(c.before) !== JSON.stringify(c.after)), null, false, name); };
    [...parts.values()].forEach(({ m, at }, n) => {
      const [id, k] = at[0], own = this.item(id).set?.[k], [kind, color] = own ? own.split(':') : ['', shade(m)], spec = (a, c) => put(at, [a, c, ...(a === 'carpet' || a === 'damask' ? ['c9a86a'] : [])].join(':'), 'Changed a material');
      const s = make('select', { onchange: () => s.value ? spec(s.value, color) : put(at, null, 'Put a material back') }, make('option', { value: '', textContent: 'As it was built', selected: !own }), ...Object.entries(kinds).map(([v, t]) => make('option', { value: v, textContent: t, selected: v === kind }))), c = make('input', { type: 'color', value: '#' + color, onchange: () => spec(kind || 'paint', c.value.slice(1)) }), r = make('div', { className: 'opt two', onpointerenter: () => show(at, true), onpointerleave: () => show(at, false) }, make('span', { textContent: `Part ${n + 1}` }), s, c); s.ariaLabel = `Part ${n + 1}: material`; c.ariaLabel = `Part ${n + 1}: colour`; r.title = 'It lights up in the room while you point here'; s.onfocus = c.onfocus = () => show(at, false); box.append(r);
      const same = [...L.fixed.values()].filter(f => f.zone === this.zone).flatMap(f => L.skins(f).flatMap((q, i) => q.m === m ? [[f.id, 'm' + (i + 1)]] : [])), others = same.filter(([i, q]) => this.item(i).set?.[q] !== own); if (others.length) box.append(make('button', { type: 'button', className: 'thing', textContent: `Same on ${others.length} more in this room`, onclick: () => put(same, own || null, 'Same material everywhere') }));
    }); P.append(box);
  }
  /** What may stand on the places you picked, such as the cars at Starlite: every model you light up can turn up there. */
  choices() {
    const l = this.picked.map(id => this.level.piece(id)?.pick), p = l[0], P = this.panel; if (!p || l.some(q => q?.names !== p.names)) return;
    const of = id => { const q = this.level.piece(id).pick, s = String(this.item(id).set?.[q.key] || '').split(',').filter(k => q.names[k]); return s.length ? s : [q.first]; }, all = Object.keys(p.names), lists = this.picked.map(of), one = l.length === 1;
    const flip = k => {
      const on = lists.every(s => s.includes(k)), next = lists.map(s => on ? s.filter(q => q !== k) : all.filter(q => q === k || s.includes(q))); if (next.some(s => !s.length)) return this.note('At least one has to stay on. Choose “No car” to keep a place empty.');
      const by = new Map(this.picked.map((id, n) => [id, next[n]])); this.set(t => { const q = this.level.piece(t.id).pick, s = by.get(t.id); t.set = { ...t.set, [q.key]: s.join(',') }; if (s.length === 1 && s[0] === q.first) delete t.set[q.key]; if (!Object.keys(t.set).length) delete t.set; });
    };
    P.append(make('h3', { textContent: p.title }), make('div', { className: 'cards may' }, ...all.map(k => { const n = lists.filter(s => s.includes(k)).length, b = make('button', { type: 'button', title: n && n < l.length ? 'On for some of these places' : '', onclick: () => flip(k) }, this.sketch('car ' + k, () => p.draw(k)), make('span', { textContent: p.names[k] })); b.setAttribute('aria-pressed', n === l.length ? 'true' : n ? 'mixed' : 'false'); return b; })));
    if (p.tint !== undefined) { const was = p.tint.toString(16).padStart(6, '0'); P.append(this.option('Colour of the car', this.item(this.picked[0]).set?.color || was, { is: was }, v => this.set(t => { t.set = { ...t.set, color: v }; if (v === was) delete t.set.color; if (!Object.keys(t.set).length) delete t.set; }))); }
    const same = [...this.level.things.values()].filter(t => t.zone === this.zone && t.group.visible && this.level.piece(t.id)?.pick?.names === p.names).map(t => t.id), days = this.peek(), next = make('button', { type: 'button', textContent: 'Show another day', title: 'Only you see this', onclick: () => { this.peek(1); this.inspect(); } });
    P.append(make('p', { className: 'quiet', textContent: `${one ? `${days ? `In ${days} ${days === 1 ? 'day' : 'days'}` : 'Today'}: ${p.names[p.now()].toLowerCase()}. ` : days ? `This is what stands there in ${days} ${days === 1 ? 'day' : 'days'}. ` : ''}Every morning each place draws one of its models, the same for everybody. A car somebody sits in stays.` }),
      make('div', { className: 'row' }, next, ...(days ? [make('button', { type: 'button', textContent: 'Back to today', onclick: () => { this.peek(0); this.inspect(); } })] : []), ...(same.length > l.length ? [make('button', { type: 'button', textContent: 'Pick all places', onclick: () => this.pick(same) })] : [])));
  }
  option(label, value, o, done, picture) {
    if (picture) return make('div', { className: 'opt' }, make('span', { textContent: label }), make('button', { type: 'button', className: 'pic', title: 'Choose another one on the left', onclick: () => { this.tab = 'pictures'; this.find = this.search.value = ''; this.shelf(); } }, value ? make('img', { src: this.url(value), alt: value }) : null, make('span', { textContent: value ? value.replace(/\.\w+$/, '').replace(/-/g, ' ') : 'Choose' })));
    let f; if (typeof o.is === 'boolean') { f = make('input', { type: 'checkbox', checked: !!value, onchange: () => done(f.checked) }); return make('label', { className: 'tick' }, f, label); }
    if (o.pick) { f = make('select', { onchange: () => done(f.value) }, ...o.pick.map((v, n) => make('option', { value: v, textContent: o.names?.[n] || v, selected: v === value }))); }
    else if (typeof o.is === 'number') { const n = make('output', { textContent: value }); f = make('input', { type: 'range', min: o.min ?? 0, max: o.max ?? 10, step: o.step ?? .01, value, oninput: () => { n.textContent = f.value; }, onchange: () => done(+f.value) }); return make('label', { className: 'opt' }, make('span', { textContent: label }), f, n); }
    else if (/^[0-9a-f]{6}$/.test(o.is)) f = make('input', { type: 'color', value: '#' + value, onchange: () => done(f.value.slice(1)) }); else f = make('input', { type: 'text', value, maxLength: 200, onchange: () => done(f.value) });
    return make('label', { className: 'opt' }, make('span', { textContent: label }), f);
  }
  /** The film screen of this hall. */
  canvas() {
    const id = 'screen-' + this.zone, i = this.level.items.get(id), s = this.room.screen, f = this.room.first || s, top = { drivein: 32, imax: 23 }[this.zone] || 20; this.panel.append(make('h3', { textContent: 'The film screen' }));
    const set = (k, v, is) => { const before = i ? copy(i) : null, after = { id, model: 'screen', zone: this.zone, at: [0, 0, 0], turn: [0, 0, 0], set: { ...i?.set, [k]: v } }; if (Math.abs(v - is) < .001) delete after.set[k]; this.commit([{ before, after: Object.keys(after.set).length ? after : null }].filter(c => c.before || c.after), null, false, 'Changed the screen'); };
    for (const [k, name, v, o] of [['w', 'Width (m)', s.w, { is: neat(f.w), min: 3, max: top, step: .1 }], ['y', 'Height of the middle (m)', s.y, { is: neat(f.y), min: neat(f.y - 4), max: neat(f.y + 4), step: .05 }], ['out', 'Away from the wall (m)', s.z - f.z, { is: 0, min: 0, max: 15, step: .1 }]]) this.panel.append(this.option(name, neat(v, 100), o, q => set(k, q, o.is)));
    if (i) this.panel.append(make('button', { type: 'button', textContent: 'As it was at first', onclick: () => this.commit([{ before: copy(i), after: null }], null, false, 'The first screen') }));
  }
  /** Room 5 itself: how large it is and what it is made of. */
  shell() {
    const now = this.level.lib.room, set = (k, v) => this.commit([], { before: copy(now), after: { ...now, [k]: v } }); this.panel.append(make('h3', { textContent: 'The room' }));
    for (const [k, [name, d, min, max, step]] of Object.entries(SHAPE)) {
      const v = now[k] ?? d; if (typeof d === 'number' || !String(d).includes(':')) { this.panel.append(this.option(name, v, { is: d, min, max, step }, q => set(k, q))); continue; }
      const [kind, color, two] = v.split(':'), say = (a, c) => set(k, [a, c, ...(a === 'carpet' || a === 'damask' ? [two || 'c9a86a'] : [])].join(':')); const s = make('select', { onchange: () => say(s.value, color) }, ...Object.entries(WALLS).map(([id, t]) => make('option', { value: id, textContent: t, selected: id === kind }))), c = make('input', { type: 'color', value: '#' + color, onchange: () => say(kind, c.value.slice(1)) }); s.ariaLabel = `${name}: material`; c.ariaLabel = `${name}: colour`; this.panel.append(make('div', { className: 'opt two' }, make('span', { textContent: name }), s, c));
    }
  }

  /** The left side: what you can place. */
  shelf() {
    for (const t of this.tabs.children) t.setAttribute('aria-pressed', t.dataset.tab === this.tab); const has = t => t.toLowerCase().includes(this.find), out = [], top = this.shelves.scrollTop;
    this.search.hidden = ['build', 'eggs', 'sky'].includes(this.tab); if (this.tab !== 'sky') this.heaven.look(); if (this.tab === 'build') out.push(...this.mason.shelf()); else if (this.tab === 'eggs') out.push(...this.book.shelf()); else if (this.tab === 'sky') out.push(...this.heaven.shelf());
    else if (this.tab === 'models') { const groups = new Map(); for (const id of Object.keys(this.level.lib.models)) { const m = this.level.model(id); if (!has(`${m.name} ${m.group}`) || /^drawn-/.test(id)) continue; if (!groups.has(m.group)) groups.set(m.group, []); groups.get(m.group).push([id, m]); }
      for (const [name, l] of [...groups].sort(([a], [c]) => a.localeCompare(c))) out.push(make('h3', { textContent: name }), make('div', { className: 'cards' }, ...l.sort((a, c) => a[1].name.localeCompare(c[1].name)).map(([id, m]) => { const pic = this.thumb(id); return make('button', { type: 'button', title: m.name, onclick: e => { e.currentTarget.blur(); this.take(id); } }, pic, make('span', { textContent: m.name })); })));
      for (const [zone, l] of this.level.offers()) { const f = l.filter(p => has(`${p.name} ${this.where.querySelector(`[value=${zone}]`).textContent}`)); if (f.length) out.push(make('h3', { textContent: 'From ' + (zone === 'lobby' ? 'the lobby' : this.HALLS[zone].title) }), make('div', { className: 'cards' }, ...f.map(p => make('button', { type: 'button', title: p.name, onclick: e => { e.currentTarget.blur(); this.take(p.id); } }, this.sketch(p.id, () => this.level.portrait(p)), make('span', { textContent: p.name }))))); } }
    else if (this.tab === 'pictures') out.push(make('div', { className: 'cards' }, ...this.level.lib.pictures.filter(has).map(n => make('button', { type: 'button', title: n, onclick: e => { e.currentTarget.blur(); this.use(n); } }, make('img', { src: this.url(n), alt: '', loading: 'lazy' }), make('span', { textContent: n.replace(/\.\w+$/, '').replace(/-/g, ' ') })))));
    else out.push(make('p', { className: 'quiet', textContent: 'A ready-made room to start from. It replaces what is in Room 5; you can undo it.' }), ...this.level.lib.designs.filter(has).map(n => make('button', { type: 'button', className: 'design', textContent: n.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()), onclick: () => this.design(n) })));
    if (!out.some(e => e.className === 'cards' && e.children.length) && !['designs', 'build', 'eggs', 'sky'].includes(this.tab)) out.push(make('p', { className: 'quiet', textContent: 'Nothing found.' })); this.shelves.replaceChildren(...out); this.shelves.scrollTop = top;
  }
  url(name) { return `library/pictures/${encodeURIComponent(name)}?${this.level.lib.when[name] || 0}`; }

  /* ------------------------------------------------------------ Little portraits of the models, made one at a time */
  thumb(id) { const key = id + (this.level.lib.when[id + '.json'] || 0); let c = this.thumbs.get(key); if (!c) { c = make('canvas', { width: 144, height: 144 }); this.thumbs.set(key, c); if (!this.level.lib.models[id].file) this.queue.push([id, c]); } return c; }
  /** The same for something that is not in the library. `draw` makes it; null leaves the picture empty. */
  sketch(key, draw) { let c = this.thumbs.get(key); if (!c) { c = make('canvas', { width: 144, height: 144 }); this.thumbs.set(key, c); this.queue.push([key, c, draw]); } return c; }
  portrait() {
    if (this.shooting || !this.queue.length || this.dragging || this.gizmo.dragging) return; const [id, canvas, draw] = this.queue.shift(); let own = null; try { if (draw && !(own = draw())) return; } catch (e) { console.warn(id, e.message); return; } this.shooting = true;
    if (!this.studio) { const s = this.studio = new THREE.Scene(), sun = new THREE.DirectionalLight(0xfff1de, 2.4); sun.position.set(-2, 3, 4); s.add(new THREE.HemisphereLight(0xdfe6ff, 0x4a4238, 1.7), sun, sun.target); this.lens = new THREE.PerspectiveCamera(26, 1, .05, 200); this.film = new THREE.WebGLRenderTarget(144, 144, { type: THREE.HalfFloatType, samples: 4 }); }
    let made; try { made = own ? { group: own, loads: [] } : build(this.level.model(id), {}, 'thumb', this.level.lib); } catch (e) { console.warn(id, e.message); this.shooting = false; return; }
    const maps = new Set(); made.group.traverse(o => { if (o.material?.map?.isDataTexture) maps.add(o.material.map); if (o.material?.isMeshStandardMaterial) { o.material.envMap = this.rooms.lobby.env; o.material.envMapIntensity = .9; } });
    const ready = async () => { await Promise.all(made.loads); for (let i = 0; i < 60 && [...maps].some(t => !(t.image?.width > 1)); i++) await new Promise(r => setTimeout(r, 100)); };
    ready().then(() => {
      const g = made.group, r = this.renderer, box = new THREE.Box3().setFromObject(g), mid = box.getCenter(V()), far = Math.max(.12, box.getSize(V()).length() / 2) / Math.sin(13 * RAD) * .92, on = own ? 'floor' : this.level.model(id).on; g.position.set(0, -500, 0); this.studio.add(g); mid.y -= 500;
      this.lens.position.copy(V(on === 'wall' ? .3 : .55, on === 'ceiling' ? -.25 : on === 'wall' ? .1 : .38, 1).normalize()).multiplyScalar(far).add(mid); this.lens.lookAt(mid); this.studio.updateMatrixWorld(true); this.lens.updateMatrixWorld(true); const was = r.getRenderTarget(), a = r.getClearAlpha(), c = r.getClearColor(new THREE.Color()); r.shadowMap.needsUpdate = false; r.setClearColor(0, 0); r.setRenderTarget(this.film); r.clear(); r.render(this.studio, this.lens);
      const px = new Uint16Array(144 * 144 * 4), im = new ImageData(144, 144); r.readRenderTargetPixels(this.film, 0, 0, 144, 144, px); r.setRenderTarget(was); r.setClearColor(c, a);
      for (let y = 0; y < 144; y++) for (let x = 0; x < 144; x++) { const s = ((143 - y) * 144 + x) * 4, d = (y * 144 + x) * 4; for (let k = 0; k < 3; k++) { const v = THREE.DataUtils.fromHalfFloat(px[s + k]); im.data[d + k] = 255 * Math.pow(v / (1 + v * .25), 1 / 2.2); } im.data[d + 3] = 255 * Math.min(1, THREE.DataUtils.fromHalfFloat(px[s + 3])); } canvas.getContext('2d').putImageData(im, 0, 0); if (own) g.removeFromParent(); else discard(g);
    }).catch(e => console.warn(id, e.message)).finally(() => { this.shooting = false; });
  }
}
