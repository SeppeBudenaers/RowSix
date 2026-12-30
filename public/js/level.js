// Everything that is placed instead of programmed: reads public/library (models, pictures, the level) and puts it in the
// rooms. editor.js changes it. How models are written: public/library/README.md and recipe.js.
import * as THREE from 'three';
import { Builder, mat, mats, neon, halo, cushion, seatParts, canvasTex, instanced, lean } from './kit.js';
import { lamp } from './lamps.js';
import { expand, defaults } from './recipe.js';
import { offer } from './items.js';
import { PLATE, STAIRS, holes, fitting, outline, cuts, within, openings } from './plan.js';
import { read } from './rulebook.js';
import { HALLS, floats, planet, screenOf, sky } from './heavens.js';
import { dressSky } from './rooms.js';
import { MOON } from './lobby.js';
import { dialer } from './dial.js';

const RAD = Math.PI / 180, V = (...p) => new THREE.Vector3(...p);
const hex = (s, d = 0xffffff) => { const v = /^#?([0-9a-f]{6})$/i.exec(s || ''); return v ? parseInt(v[1], 16) : d; };

/* ---------------------------------------------------------------- Materials: "wood:4a2413", "metal:9a9da3:.3", "glow:ffd9a8:5" */
const base = new Map(), own = new Map();
const GLASS = () => new THREE.MeshStandardMaterial({ color: 0xdfeaf2, transparent: true, opacity: .13, roughness: .03, metalness: .1, depthWrite: false });
function cookUp(spec) {
  const [kind, a, x, y] = spec.split(':'), c = hex(a), n = x === undefined ? undefined : +x;
  switch (kind) {
    case 'gloss': return mat(c, .16); case 'paint': return mat(c, n ?? .5); case 'matte': return mat(c, .92); case 'glow': return neon(c, n ?? 3);
    case 'glass': { const g = GLASS(); if (a) g.color.setHex(c); return g; }
    case 'metal': return mats.metal(c, n ?? .32); case 'tile': return mats.tile(c, 2, 1.2); case 'carpet': return mats.carpet(c, hex(x, c), .14); case 'damask': return mats.damask(c, hex(x, 0x7c5526), .45); case 'fabric': return mats.fabric(c, 1.2); case 'grass': return mats.grass();
    default: return (mats[kind] || mats.plaster)(c);
  }
}
/** A material for one room: it reflects that room. The same words give the same material. */
export function material(spec, zone) {
  const key = zone + ' ' + spec; if (own.has(key)) return own.get(key);
  if (!base.has(spec)) { const was = lean.on; lean.on = true; try { base.set(spec, cookUp(spec)); } finally { lean.on = was; } }
  const m = base.get(spec).clone(); own.set(key, m); return m;
}
function belongs(m, r) { // the reflections and the brightness of the room it stands in
  if (!m.isMeshStandardMaterial || !r.mats || r.mats.includes(m)) return; r.mats.push(m); m.envMap = r.env; m.envMapIntensity = r.envNow ?? 1; m.needsUpdate = true;
}

/* ---------------------------------------------------------------- Pictures: SVG, PNG, JPG or WebP */
const HOUSE = ['Urbanist', 'Limelight', 'Yellowtail', 'Michroma'], fonts = new Map(), pictures = new Map();
/** A drawing cannot see the fonts of the page, so the ones of the house travel along inside it. */
function font(name) {
  if (!fonts.has(name)) fonts.set(name, (async () => {
    const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${name}${name === 'Urbanist' ? ':wght@400..900' : ''}`)).text(), url = css.match(/https:[^)]+/g).at(-1), bytes = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ''; for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
    return `@font-face{font-family:${name};font-weight:${name === 'Urbanist' ? '400 900' : '400'};src:url(data:font/woff2;base64,${btoa(s)})}`;
  })().catch(() => ''));
  return fonts.get(name);
}
export function picture(name, when = 0) {
  const key = name + when; if (pictures.has(key)) return pictures.get(key);
  const job = (async () => {
    const url = `library/pictures/${encodeURIComponent(name)}?${when}`; let src = url, w, h;
    if (name.endsWith('.svg')) {
      const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), 'image/svg+xml'), svg = doc.documentElement; if (svg.nodeName !== 'svg') throw new Error('not an SVG');
      const box = (svg.getAttribute('viewBox') || '').split(/[\s,]+/).map(Number); w = box[2] || parseFloat(svg.getAttribute('width')) || 740; h = box[3] || parseFloat(svg.getAttribute('height')) || 1090;
      if (!box[2]) svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.setAttribute('width', w); svg.setAttribute('height', h);
      const text = new XMLSerializer().serializeToString(svg), faces = (await Promise.all(HOUSE.filter(f => text.includes(f)).map(font))).join('');
      if (faces) { const style = doc.createElementNS('http://www.w3.org/2000/svg', 'style'); style.textContent = faces; svg.prepend(style); }
      src = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }));
    }
    const im = new Image(); im.src = src; await im.decode(); if (src !== url) URL.revokeObjectURL(src); return { im, w: w || im.naturalWidth, h: h || im.naturalHeight };
  })();
  job.catch(() => pictures.delete(key)); pictures.set(key, job); return job;
}
/** Paints a picture on a surface of w by h metres, as sharp as that size needs. */
function print(name, when, w, h, fit) {
  const k = Math.min(2048 / Math.max(w, h), 760), W = Math.max(8, w * k | 0), H = Math.max(8, h * k | 0), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const words = s => { g.fillStyle = '#20243a'; g.fillRect(0, 0, W, H); g.fillStyle = '#aab4dc'; g.textAlign = 'center'; g.font = `700 ${W / 12 | 0}px Urbanist`; g.fillText(s, W / 2, H / 2, W * .9); t.needsUpdate = true; };
  if (!name) { words('Pick a picture'); return { t, done: Promise.resolve() }; }
  const done = picture(name, when).then(({ im, w: iw, h: ih }) => { const s = (fit === 'contain' ? Math.min : Math.max)(W / iw, H / ih); g.clearRect(0, 0, W, H); if (fit === 'contain') { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); } g.imageSmoothingQuality = 'high'; g.drawImage(im, (W - iw * s) / 2, (H - ih * s) / 2, iw * s, ih * s); t.needsUpdate = true; }, () => words('This picture is missing'));
  return { t, done };
}
const FONTS = { plain: ['900', 'Urbanist'], cinema: ['400', 'Limelight'], script: ['400', 'Yellowtail'], space: ['400', 'Michroma'] };
function lettering(text, w, h, o) {
  const [weight, face] = FONTS[o.font] || FONTS.plain, W = w >= h ? 2048 : Math.max(64, 2048 * w / h | 0), H = w >= h ? Math.max(32, 2048 * h / w | 0) : 2048, lines = String(text).split('|');
  return canvasTex(W, H, g => { if (o.bg) { g.fillStyle = '#' + String(o.bg).replace('#', ''); g.fillRect(0, 0, W, H); } g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = o.glow ? '#fff' : '#' + String(o.color || 'ffffff').replace('#', '');
    let size = H / lines.length * .8; g.font = `${weight} ${size}px ${face}`; const wide = Math.max(...lines.map(l => g.measureText(l).width)); if (wide > W * .95) size *= W * .95 / wide; g.font = `${weight} ${size}px ${face}`; lines.forEach((l, i) => g.fillText(l, W / 2, H * (i + .5) / lines.length)); });
}

/* ---------------------------------------------------------------- From a model to shapes */
const curve = (p, closed) => new THREE.CatmullRomCurve3(p.map(k => V(...k)), !!closed, 'centripetal');
const round = p => { const s = new THREE.Shape(); if (!p.smooth) { p.list.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; } s.setFromPoints(new THREE.SplineCurve([...p.list, p.list[0]].map(k => new THREE.Vector2(...k))).getPoints(p.list.length * 6).slice(0, -1)); return s; };
/** A drawn wall: two skins, each cut out in one piece, with doors, windows and openings. It reaches a little past its ends, so that corners close. */
function drawnWall(b, group, M, a, out) {
  const { w: l, h, d } = a, edge = M(`paint:${a.c}:.45`), half = l / 2, end = half + d / 2 - .0004, solid = (x0, x1, y0, y1) => { if (x1 > x0 && y1 > y0) out.solids.push({ x0, x1, z0: -d / 2, z1: d / 2, y0, y1 }); }, rim = [[-end, 0]], panes = [];
  let from = -end;
  for (const o of fitting(holes(a.t), l, h)) {
    const x0 = o.x - half - o.w / 2, x1 = x0 + o.w, y1 = o.y + o.h, t = .05, k = d + .03, open = o.kind !== 'window' && o.y < .3;
    if (o.y < .01) rim.push([x0, 0], [x0, y1], [x1, y1], [x1, 0]); else panes.push([[x0, o.y], [x1, o.y], [x1, y1], [x0, y1]]); if (open) { solid(from, x0, 0, h); solid(x0, x1, y1, h); from = x1; }
    for (const s of [x0, x1 - t]) b.box(edge, t, o.h, k, s + t / 2, o.y, 0); b.box(edge, o.w - 2 * t, t, k, (x0 + x1) / 2, y1 - t, 0); if (!open) b.box(edge, o.w - 2 * t, t, k + .04, (x0 + x1) / 2, o.y, 0);
    if (o.kind === 'window') { b.box(M('glass'), o.w - 2 * t, o.h - 2 * t, .012, (x0 + x1) / 2, o.y + t, 0); const n = Math.max(1, Math.round(o.w / 1.2)); for (let i = 1; i < n; i++) b.box(edge, .035, o.h - 2 * t, .05, x0 + o.w * i / n, o.y + t, 0); }
    if (o.kind === 'door') for (const s of o.w > 1.5 ? [1, -1] : [1]) {
      const g = new THREE.Group(), q = new Builder(g), wide = (o.w - 2 * t) / (o.w > 1.5 ? 2 : 1) - .008, m = s * wide / 2; g.position.set(s > 0 ? x0 + t + .004 : x1 - t - .004, 0, 0); q.box(M(`wood:${a.e}`), wide, o.h - t - .012, .045, m, .008, 0);
      for (const f of [-1, 1]) q.box(M('metal:9a9da3:.3'), .12, .02, .02, s * (wide - .12), 1.04, f * .055).box(M('metal:9a9da3:.3'), .025, .025, .035, s * (wide - .07), 1.0375, f * .035); q.flush(); group.add(g); out.leaves.push({ g, s, mid: [(x0 + x1) / 2, 1, 0], open: 0 });
    }
  }
  solid(from, end, 0, h); rim.push([end, 0], [end, h], [-end, h]); const shape = new THREE.Shape(rim.map(p => new THREE.Vector2(...p))); for (const p of panes) shape.holes.push(new THREE.Path(p.map(q => new THREE.Vector2(...q))));
  const skin = z => new THREE.ExtrudeGeometry(shape, { depth: d / 2, bevelEnabled: false }).translate(0, 0, z); b.geo(M(a.m), skin(0)).geo(M(a.n), skin(-d / 2));
}
/** A drawn floor: any outline, with the openings that stairs need. */
function drawnFloor(b, M, a, out) {
  const p = outline(a.t, a.w, a.d), gone = cuts(a.s), path = (l, s = new THREE.Shape()) => s.setFromPoints(l.map(([x, z]) => new THREE.Vector2(x, -z))), shape = path(p); for (const c of gone) shape.holes.push(path(c, new THREE.Path()));
  const layer = (m, y, h) => b.geo(m, new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false }), 0, y, 0, -Math.PI / 2), skin = a.h > .05 ? .02 : a.h; layer(M(a.m), a.h - skin, skin); if (a.h > skin) layer(M(a.n), 0, a.h - skin);
  const xs = p.map(q => q[0]), zs = p.map(q => q[1]); out.floors.push({ x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: 0, y1: a.h, p, gone });
}
/** Makes one: shapes in `group`, and what comes with them. Everything is in metres around the foot of the thing. */
export function build(model, set, zone, lib) {
  const group = new THREE.Group(), still = new Builder(group), turning = new Map(), out = { group, lamps: [], seats: [], solids: [], floors: [], spins: [], loads: [], leaves: [] }, M = s => material(s, zone);
  for (const { part, a, o, spin } of expand(model, set)) {
    let b = still; if (spin) { if (!turning.has(spin)) { const g = new THREE.Group(); group.add(g); turning.set(spin, new Builder(g)); out.spins.push([g, spin]); } b = turning.get(spin); }
    const [rx, ry, rz] = (o.turn || [0, 0, 0]).map(v => v * RAD), { x = 0, y = 0, z = 0 } = a, put = (m, g, s = 1) => b.geo(M(m), g, x, y, z, rx, ry, rz, s), sheet = (m, w, h) => { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(x, y, z); p.rotation.set(rx, ry, rz, 'YXZ'); p.receiveShadow = !!m.isMeshStandardMaterial; b.group.add(p); return p; };
    switch (part) {
      case 'box': b.box(M(a.m), a.w, a.h, a.d, x, y, z, { rx, ry, rz, round: Math.min(o.round || 0, Math.min(a.w, a.h, a.d) * .49) }); break;
      case 'cyl': { const g = new THREE.CylinderGeometry(a.top, a.bottom, a.h, o.sides || 40), uv = g.attributes.uv, R = Math.max(a.top, a.bottom); for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * R * 6.283, uv.getY(i) * a.h); b.geo(M(a.m), g, x, y + a.h / 2, z, rx, ry, rz); break; }
      case 'ball': put(a.m, new THREE.SphereGeometry(a.r, 40, 28), o.squash || 1); break;
      case 'cushion': put(a.m, cushion(a.w, a.h, a.d, Math.min(o.round ?? .06, Math.min(a.w, a.h, a.d) * .48), o.puff ?? .025)); break;
      case 'ring': put(a.m, new THREE.TorusGeometry(a.R, a.r, 18, 72, (o.arc ?? 360) * RAD), o.squash || 1); break;
      case 'lathe': put(a.m, new THREE.LatheGeometry((o.smooth ? new THREE.SplineCurve(a.p.map(k => new THREE.Vector2(...k))).getPoints(a.p.length * 6) : a.p.map(k => new THREE.Vector2(...k))).map(p => { p.x = Math.max(0, p.x); return p; }), 48)); break;
      case 'tube': put(a.m, new THREE.TubeGeometry(curve(a.p, o.closed), a.p.length * 10, a.r, 14, !!o.closed)); if (!o.closed) for (const e of [a.p[0], a.p.at(-1)]) b.geo(M(a.m), new THREE.SphereGeometry(a.r, 14, 10), ...e); break;
      case 'slab': { const k = o.bevel || 0; put(a.m, new THREE.ExtrudeGeometry(round({ list: a.p, smooth: o.smooth }), { depth: Math.max(.001, a.depth - k * 2), bevelEnabled: !!k, bevelSize: k, bevelThickness: k, bevelOffset: -k, bevelSegments: 4, curveSegments: 24 }).translate(0, 0, k)); break; }
      case 'picture': { const { t, done } = print(a.t, lib?.when?.[a.t] || 0, a.w, a.h, o.fit); out.loads.push(done); const m = o.glow ? new THREE.MeshBasicMaterial({ map: t }) : new THREE.MeshStandardMaterial({ map: t, roughness: .55 }); if (o.glow) m.color.setScalar(o.glow); m.userData.single = true; sheet(m, a.w, a.h); break; }
      case 'text': { const map = lettering(a.t, a.w, a.h, o), clear = !o.bg, m = o.glow ? new THREE.MeshBasicMaterial({ map, transparent: clear, depthWrite: !clear }) : new THREE.MeshStandardMaterial({ map, transparent: clear, depthWrite: !clear, roughness: .55 }); if (o.glow) m.color.setHex(hex(o.color)).multiplyScalar(o.glow); m.userData.single = true; sheet(m, a.w, a.h); break; }
      case 'lamp': out.lamps.push(lamp(x, y, z, hex(a.c), a.power, { to: o.to, cone: o.cone, reach: o.reach ?? 7, kind: o.stay ? 'accent' : 'house' })); break;
      case 'halo': { const h = halo(hex(a.c), a.size, o.strength ?? .4); h.position.set(x, y, z); b.group.add(h); break; }
      case 'chair': { const { arm, ...body } = seatParts(a.t, .7), look = { cloth: M(a.m), frame: M('paint:101114:.55'), metal: M('metal:2a2c30:.35'), shell: M('gloss:e8ebf0'), glow: M('glow:7ce8ff:2'), well: M('paint:020203:1') };
        for (const k in body) b.geo(look[k], body[k], x, y, z, 0, ry + Math.PI); for (const s of o.arms === 1 ? [-1] : o.arms === 0 ? [] : [-1, 1]) for (const k in arm) b.geo(look[k], arm[k], x + s * .35 * Math.cos(ry), y, z - s * .35 * Math.sin(ry), 0, ry + Math.PI); out.seats.push({ p: [x, y, z], turn: ry, chair: true }); break; }
      case 'seat': out.seats.push({ p: [x, y, z], turn: ry }); break;
      case 'dial': { const face = new THREE.Group(); face.position.set(x, y, z); face.rotation.set(rx, ry, rz, 'YXZ'); group.add(face); const d = dialer(face, () => out.id, { shown: [0, .128, 0, .14, .042] }); (out.interact ??= []).push(d.offer({ x, y: y + .03, z: z + .02, box: [.18, .26, .06] })); break; }
      case 'solid': out.solids.push({ x0: x - a.w / 2, x1: x + a.w / 2, z0: z - a.d / 2, z1: z + a.d / 2, y0: y, y1: y + a.h }); break;
      case 'wall': drawnWall(b, group, M, a, out); break;
      case 'plate': drawnFloor(b, M, a, out); break;
      case 'floor': out.floors.push({ x0: x - a.w / 2, x1: x + a.w / 2, z0: z - a.d / 2, z1: z + a.d / 2, y0: y, y1: y + a.h }); break;
    }
  }
  still.flush(); for (const b of turning.values()) b.flush(false); return out;
}
/** Shapes and pictures leave the graphics card; the shared materials stay for the next one. */
export const discard = root => { root.traverse(o => { o.geometry?.dispose(); if (o.material?.userData?.single) { o.material.map?.dispose(); o.material.dispose(); } }); root.removeFromParent(); };

/** Models somebody made elsewhere, as .glb. Turned to a sensible size, standing on the floor. */
const files = new Map();
async function sculpture(file, when, zone) {
  const key = file + when;
  if (!files.has(key)) { files.set(key, (async () => { const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js'), { scene } = await new GLTFLoader().loadAsync(`library/models/${encodeURIComponent(file)}?${when}`), box = new THREE.Box3().setFromObject(scene), size = box.getSize(V()), most = Math.max(size.x, size.y, size.z) || 1, k = most > 8 || most < .05 ? 1 / most : 1, mid = box.getCenter(V()), g = new THREE.Group(); scene.position.sub(V(mid.x, box.min.y, mid.z)).multiplyScalar(k); scene.scale.multiplyScalar(k); g.add(scene); g.userData.size = size.multiplyScalar(k); return g; })()); files.get(key).catch(() => files.delete(key)); }
  const g = (await files.get(key)).clone(), size = (await files.get(key)).userData.size, twins = new Map();
  g.traverse(o => { if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; const one = m => { if (!twins.has(m)) { const c = m.clone(); if (c.transmission) { c.transmission = 0; c.transparent = true; c.opacity = Math.min(c.opacity, .3); } twins.set(m, c); } return twins.get(m); }; o.material = Array.isArray(o.material) ? o.material.map(one) : one(o.material); });
  return { group: g, size };
}

/* ---------------------------------------------------------------- What stands in the rooms */
const P = V();
export const matrixOf = i => new THREE.Matrix4().compose(V(...i.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...i.turn.map(v => v * RAD), 'YXZ')), V(...(i.size || [1, 1, 1])));

export class Level {
  /** `changed(zone)` is called when walls, seats or lamps may have moved. */
  constructor(rooms, { changed, say, sky, rehang }) { this.rehang = rehang; this.rooms = rooms; this.changed = changed; this.say = say; this.skied = sky; this.things = new Map(); this.lib = { models: {}, pictures: [], designs: [], when: {}, items: [], room: {} }; this.items = new Map(); this.fixed = new Map(); this.rules = new Map(); this.veil = new Set(); this.shifts = new Map(); this.can = false; this.ok = false; }
  async read() { const a = await fetch('api/library'); if (!a.ok) throw new Error('RowSix has to be restarted once for the level editor'); const l = await a.json(); this.ok = true; this.can = l.edit; const old = this.lib; this.lib = l; for (const p of l.problems) console.warn('Library:', p); return old; }
  /** After the rooms are built: remembers what is always there, and places the level. */
  open() {
    this.rooms.starship.print = this.rooms.starship.print || (name => this.poster(name)); this.rooms.starship.drift = p => this.drift(p); { const S = this.rooms.starship, G = this.rooms.surface; G.changed = () => this.landed(); S.ground = (k, own) => G.under(k, own); S.down = () => G.open && G.title2; } for (const l of this.rooms.drivein.lamps) if (l.kind === 'moon') l.first = [l.power, l.c.getHex()];
    for (const r of Object.values(this.rooms)) { const mine = k => new Set((r.pieces || []).flatMap(p => p[k])), rest = (l, k) => { const m = mine(k); return m.size ? l.filter(x => !m.has(x)) : l; }; r.always = { lamps: rest(r.lamps, 'lamps'), seats: rest(r.seats, 'seats'), interact: rest(r.interact, 'interact'), colliders: rest(r.colliders, 'solids') }; r.always.stations = r.stations || []; r.placed = { floors: [] }; for (const p of r.pieces || []) { p.zone = r.name; for (const s of p.seats) s.yaw ??= r.rot || 0; for (const s of p.seats) s.was ??= { x: s.x, y: s.y, z: s.z, yaw: s.yaw, exit: s.exit }; p.home = { at: p.at, turn: p.turn }; p.undo = matrixOf(p).invert(); this.fixed.set(p.id, p); this.things.set(p.id, { fixed: true, floors: [], spins: [], ...p }); } }
    for (const i of this.lib.items) this.put(i, true); for (const r of Object.values(this.rooms)) this.settle(r.name); this.ready = true;
  }
  /** The piece of the building behind an id, also behind a copy that has settings of its own. */
  piece(id) { return this.fixed.get(id) || this.things.get(id)?.own; }
  /** Whether there can be more than one. A route, or a thing that only an Easter egg brings out, stays where the egg looks for it. */
  copies(id) { const f = this.fixed.get(id); return !!f && !f.route && !/roll$|ducks|overtime|slime|clock-tower|banner-1955|pennants/.test(id); }
  /** What the library offers from the building: one of each kind, by room. */
  offers() {
    const out = new Map(), seen = new Set(); for (const f of this.fixed.values()) { if (!this.copies(f.id) || f.shy || f.shell && !/column|sign|banner|ticket-wall/.test(f.id)) continue; const key = f.zone + f.name.replace(/^Row .*/, 'Row').replace(/,? (left|right)$|, (low|high)|\d+/g, ''); if (seen.has(key)) continue; seen.add(key); if (!out.has(f.zone)) out.set(f.zone, []); out.get(f.zone).push(f); } return out;
  }
  /** Only the looks of a piece, for its little picture. */
  portrait(f) { const g = f.group.clone(true), own = new Map(); g.visible = true; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.set(1, 1, 1); for (const c of g.children) c.visible = true; g.traverse(o => { if (o.material?.isMeshStandardMaterial) { if (!own.has(o.material)) own.set(o.material, o.material.clone()); o.material = own.get(o.material); } }); return g; }
  /** Another one of something that belongs to the building. It shares its shapes, and everything that moves there moves here too. */
  twin(f, item, r) {
    const t = { twin: f, floors: [], spins: [], loads: [], leaves: [], shell: f.shell, lid: f.lid, about: f.about };
    if (f.fresh) { const own = f.fresh(item.id, item.zone, item.set); return Object.assign(t, own, { own, twin: { zone: f.zone } }); }
    const coat = f.coat; this.paint(f); const map = new Map(), pair = (a, b) => { map.set(a, b); a.children.forEach((c, i) => pair(c, b.children[i])); }, group = f.group.clone(true); pair(f.group, group); group.visible = true; for (const c of group.children) c.visible = true;
    for (const [a, b] of map) if (a.isInstancedMesh) { b.instanceMatrix = a.instanceMatrix; b.instanceColor = a.instanceColor; }
    if (f.zone !== item.zone) { const other = new Map(); for (const b of map.values()) if (b.material?.isMeshStandardMaterial && !Object.hasOwn(b.material, 'onBeforeCompile')) { if (!other.has(b.material)) other.set(b.material, b.material.clone()); b.material = other.get(b.material); } }
    this.paint(f, coat); const stations = [], interact = f.interact.filter(n => !n.pad).map(n => { if (!n.station?.twin) return n; const st = n.station.twin(map.get(n.station.root)), { station, act, label, ...place } = n; stations.push(st); n.station.root.traverse(o => { if (o !== n.station.root) map.delete(o); }); return offer(st, place); });
    map.delete(f.group); return Object.assign(t, { group, stations, interact, lamps: f.lamps, solids: f.solids, seats: f.seats, pairs: [...map].map(([a, b]) => [a, b, b.parent === group]) });
  }
  model(id) { const m = this.lib.models[id]; return m?.file ? { name: id.replace(/-/g, ' '), group: 'Your models', on: 'floor', ...m, options: { solid: { name: 'You bump into it', is: true } }, parts: [] } : m; }
  nameOf(i) { return i.name || ({ rule: 'Easter egg', planet: 'planet', stops: 'star chart', sky: 'sky', screen: 'film screen' })[i.model] || (this.fixed.get(i.id) || this.fixed.get(i.model))?.name || this.model(i.model)?.name || i.model; }
  /** Where a thing stands when no Easter egg is at it, and whether it is there: an egg can hide it for a while. */
  place(id) { return this.items.get(id) || this.fixed.get(id)?.home; }
  visible(id) { return !this.items.get(id)?.gone && !this.veil.has(id) && !this.elsewhere(id); }
  /** On the ground of a planet, most things belong to that planet. `where` is `*` for what stands on all of them. */
  elsewhere(id) { const i = this.items.get(id); return i?.zone === 'surface' && !!i.where && i.where !== '*' && i.where !== this.rooms.surface.at; }
  landed() { for (const [id, i] of this.items) { const t = i.zone === 'surface' && this.things.get(id); if (t) t.group.visible = this.visible(id); } if (this.ready) { const S = this.rooms.surface; S.always.colliders = [...S.always.colliders.filter(c => !c.rock), ...S.rocks]; this.settle('surface'); } }
  /** Places a thing, or changes it. The shapes are only made again if they have to be. */
  put(item, quiet) {
    const t = this.things.get(item.id), r = this.rooms[item.zone]; if (!r) return; if (item.model === 'rule') { const same = this.rules.has(item.id) && JSON.stringify(this.items.get(item.id)) === JSON.stringify(item); this.items.set(item.id, item); if (!same) this.rules.set(item.id, read(item)); return; }
    if (AIR.has(item.model)) { const same = JSON.stringify(this.items.get(item.id)) === JSON.stringify(item); this.items.set(item.id, item); if (!same) this.dress(item, item, quiet); return; }
    if (t?.fixed) { this.items.set(item.id, item); this.fixed.get(item.id).tune?.(item.set); this.recoat(t, item.set, item.zone, quiet); this.move(t, item); t.group.visible = this.visible(item.id); if (!quiet) this.settle(item.zone); return; }
    const key = this.keyOf(item); let zone = null;
    if (t && t.key === key) { this.move(t, item); if (item.zone === 'surface') { this.items.set(item.id, item); t.group.visible = this.visible(item.id); } } else {
      if (t) { zone = t.zone; this.drop(t); }
      const m = this.model(item.model), f = this.fixed.get(item.model); let n;
      if (f) n = this.twin(f, item, r);
      else if (m?.file) { n = { group: new THREE.Group(), lamps: [], seats: [], solids: [], floors: [], spins: [], loads: [] }; n.loads.push(sculpture(m.file, this.lib.when[m.file], item.zone).then(({ group, size }) => { if (this.things.get(item.id) !== n) return; n.group.add(group); group.traverse(o => { if (o.isMesh) for (const k of [o.material].flat()) belongs(k, r); }); if (item.set?.solid !== false) n.solids.push({ x0: -size.x / 2, x1: size.x / 2, z0: -size.z / 2, z1: size.z / 2, y0: 0, y1: size.y }); this.settle(item.zone); }, e => { this.say?.(`${m.file} could not be shown: ${e.message}`); })); }
      else try { n = build(m || LOST, m ? this.whole(item) : {}, item.zone, this.lib); } catch (e) { console.warn(item.model, e.message); this.say?.(`${this.nameOf(item)}: ${e.message}`); n = build(LOST, {}, item.zone, this.lib); }
      Object.assign(n, { id: item.id, zone: item.zone, key }); this.things.set(item.id, n); r.group.add(n.group); n.group.traverse(o => { o.userData.thing = item.id; if (o.material && (!f || f.zone !== item.zone)) for (const k of [o.material].flat()) belongs(k, r); }); this.move(n, item); if (f) this.recoat(n, item.set, item.zone, quiet); n.group.visible = !this.veil.has(item.id) && !(item.zone === 'surface' && item.where && item.where !== '*' && item.where !== this.rooms.surface.at);
    }
    this.items.set(item.id, item); if (!quiet) { this.settle(item.zone); if (zone && zone !== item.zone) this.settle(zone); }
  }
  /** A picture for a sky or a planet, twice as wide as it is high. */
  poster(name) { return print(name, this.lib.when[name] || 0, 2, 1); }
  /** What has no place in a room: a planet, the stops of the ship, or a sky. `now` is null when it is taken away. */
  dress(i, now, quiet) {
    if (i.model === 'screen') { const r = this.rooms[i.zone]; if (!HALLS[i.zone]) return; r.first ??= { ...r.screen }; Object.assign(r.screen, screenOf(r.first, now?.set)); this.rehang?.(r); return; }
    if (i.model !== 'sky') { this.rooms.starship.dress(i.id, now); if (i.model === 'planet') for (const s of [...this.items.values()]) if (s.model === 'sky' && s.set?.body === i.id) this.dress(s, s, quiet); return; }
    const r = this.rooms[i.zone]; if (!r.sky) return; const set = now?.set || {}, k = sky(now || { zone: i.zone }), p = this.items.get(k.body), at = dressSky(r.sky, k, set, p?.model === 'planet' ? planet(p) : null, n => this.poster(n)); let l = r.moonlight;
    if (i.zone === 'lobby') { MOON.copy(at); const rest = r.always.lamps.filter(q => !l.includes(q)); r.always.lamps = k.light > 1 ? [...rest, ...l] : rest; for (const q of l) q.power = (k.light - 1) * 420; } else { l = r.always.lamps.filter(q => q.first); for (const q of l) q.power = q.first[0] * k.light; }
    for (const q of l) q.c.setHex(set.lightc ? parseInt(k.lightc, 16) : q.first?.[1] ?? 0x9db8ff); r.lampKey = null; r.lamps = [...r.always.lamps]; if (!quiet || this.ready) this.settle(i.zone); this.skied?.(i.zone);
  }
  /** What floats around Deck Nine at one of your planets: models from the library, outside the windows or between the seats. */
  drift(p) {
    const S = this.rooms.starship, want = p?.float || '', key = want + JSON.stringify(floats(want).list.map(m => this.stamp({ model: m }))); if (this.adrift?.key === key) return;
    if (this.adrift) { for (const g of this.adrift.built) discard(g); S.mats = S.mats.filter(m => !this.adrift.shine.includes(m)); for (const m of this.adrift.shine) m.dispose(); this.adrift.group.removeFromParent(); this.adrift = null; S.open(false); } const { where, n, list } = floats(want), known = list.filter(m => this.lib.models[m]); if (!known.length) return;
    const group = new THREE.Group(), built = [], shine = [], bits = [], out = where === 'out', rough = k => { const q = Math.sin(k * 127.1 + 3.7) * 43758.5; return q - Math.floor(q); };
    this.adrift = { key, group, built, shine, bits, out }; S.group.add(group); S.open(out);
    const spread = (g, m) => {
      g.traverse(o => { if (o.material) for (const k of [o.material].flat()) belongs(k, S); o.castShadow = false; });
      // The lamps on board hardly reach outside, so it shines a little by itself.
      if (out) { const own = new Map(), lit = m => { if (!m.isMeshStandardMaterial) return m; if (!own.has(m)) { const c = m.clone(); if (!c.emissiveMap && !c.emissive.getHex()) { c.emissive.copy(c.color).multiplyScalar(.3); c.emissiveMap = c.map; } c.userData = {}; own.set(m, c); belongs(c, S); } return own.get(m); }; g.traverse(o => { if (o.material) o.material = Array.isArray(o.material) ? o.material.map(lit) : lit(o.material); }); shine.push(...own.values()); }
      const box = new THREE.Box3().setFromObject(g), size = box.getSize(V()), most = Math.max(size.x, size.y, size.z, .01), k = Math.min(out ? 2.6 : .9, Math.max(out ? 1.3 : .3, most)) / most, mid = box.getCenter(V());
      for (let i = m; i < n; i += known.length) { const c = i < known.length ? g : g.clone(true), h = new THREE.Group(), s = i % 2 ? 1 : -1; c.position.copy(mid).multiplyScalar(-k); c.scale.setScalar(k); h.add(c); group.add(h); const far = rough(i); bits.push({ h, i, at: out ? V(s * (S.W / 2 + 2.6 + far * 6), 2.7 + (rough(i + 50) - .5) * (2.2 + far * 3), -2 - 22 * ((i + rough(i + 9)) / n)) : V((rough(i + 20) - .5) * 11, 1.4 + rough(i + 30) * 2.6, -2.5 - 19 * ((i + rough(i + 9)) / n)) }); }
    };
    known.forEach((m, k) => { const home = this.adrift, l = this.lib.models[m]; if (l.file) sculpture(l.file, this.lib.when[l.file], 'starship').then(({ group: g }) => { if (this.adrift === home) spread(g, k); }, () => {}); else try { const g = build(l, {}, 'starship', this.lib).group; built.push(g); spread(g, k); } catch (e) { console.warn(m, e.message); } });
  }
  /** What a piece of the building is made of: one entry for each material that can be another one, always in the same order. */
  skins(p) {
    if (p.pick || p.own || p.tune) return []; p = this.fixed.get(p.id) || p; if (p.skins) return p.skins; const all = new Map();
    p.group.traverse(o => { const m = o.material; if (!m || Array.isArray(m) || !m.isMeshStandardMaterial || m.transparent || m.emissiveMap || o.geometry.type === 'PlaneGeometry') return; if (!all.has(m)) all.set(m, []); all.get(m).push(o); }); return p.skins = [...all].slice(0, 16).map(([m, meshes]) => ({ m, meshes }));
  }
  /** `coat` is { m1: "wood:4a2413", ... }; what is not in it is as it was built. */
  paint(p, coat) { if (!coat && !p.coat) return; p.coat = coat; this.skins(p).forEach(({ m, meshes }, n) => { const s = coat?.['m' + (n + 1)], now = s ? material(s, p.zone) : m; if (s) belongs(now, this.rooms[p.zone]); for (const o of meshes) o.material = now; }); }
  recoat(t, set, zone, quiet) { const p = this.fixed.get(t.id) || t, l = Object.entries(set || {}).filter(([k, v]) => /^m\d+$/.test(k) && COAT.test(v)), coat = l.length ? Object.fromEntries(l) : null; if (JSON.stringify(coat) === JSON.stringify(p.coat || null)) return; this.paint(p, coat); if (!quiet || this.ready) this.skied?.(zone); }
  /** The settings of a thing, and for a floor also the openings of the stairs that come up through it. */
  whole(i) { if (i.model !== PLATE) return i.set; const s = [...this.items.values()].filter(k => k.model === STAIRS && k.zone === i.zone && !k.gone); return { ...i.set, cuts: openings(i, s) }; }
  keyOf(i) { return JSON.stringify([i.model, i.zone, this.whole(i), this.stamp(i)]); }
  /** Changes when the model or the picture itself was changed on disk. */
  stamp(i) { const m = this.lib.models[i.model], set = { ...(m && !m.file ? defaults(m) : {}), ...i.set }; return [m?.file ? this.lib.when[m.file] : this.lib.when[i.model + '.json'], ...Object.values(set).map(v => this.lib.when[v]).filter(Boolean)]; }
  move(t, i) { t.group.position.set(...i.at); t.group.rotation.set(...i.turn.map(v => v * RAD), 'YXZ'); t.group.scale.set(...(i.size || [1, 1, 1])); t.group.updateMatrix(); }
  drop(t) { t.own?.end(); if (t.twin) t.group.removeFromParent(); else discard(t.group); this.things.delete(t.id); }
  remove(id, quiet) { const t = this.things.get(id), i = this.items.get(id); this.items.delete(id); this.rules.delete(id); if (AIR.has(i?.model)) return this.dress(i, null, quiet); if (!t) return; if (t.fixed) { const f = this.fixed.get(id); f.tune?.(); this.recoat(f, null, t.zone, quiet); this.move(t, f.home); t.group.visible = this.visible(id); } else this.drop(t); if (!quiet) this.settle(t.zone || i.zone); }
  /** The files changed: shows the level as it is there now. */
  async again() { const was = this.lib; await this.read(); const now = new Set(this.lib.items.map(i => i.id)); for (const id of [...this.items.keys()]) if (!now.has(id)) this.remove(id, true); for (const i of this.lib.items) this.put(i, true); for (const r of Object.values(this.rooms)) this.settle(r.name); return JSON.stringify(was.room) !== JSON.stringify(this.lib.room); }

  /** Works out for one room where everything ended up: seats, lamps, walls, floors, and what F does. */
  settle(zone) {
    const r = this.rooms[zone]; r.before?.(); for (const t of [...this.things.values()]) { const i = t.zone === zone && this.items.get(t.id); if (i?.model === PLATE && t.key !== this.keyOf(i)) this.put(i, true); } const add = { lamps: [], seats: [], interact: [], colliders: [], floors: [], stations: [] }; r.group.updateMatrixWorld(true); if (zone === 'lobby') r.dancer = null;
    for (const p of r.pieces || []) p.copies = 0; for (const t of this.things.values()) if (t.twin?.id && t.zone === zone && t.group.visible) t.twin.copies = 1;
    for (const t of this.things.values()) {
      if (t.zone !== zone || !t.group.visible) continue; const i = this.shifts.get(t.id)?.item || this.items.get(t.id) || t, f = this.fixed.get(t.id), at = matrixOf(i.at ? i : f.home); if (f || t.twin?.undo) at.multiply((f || t.twin).undo); if (t.stations) add.stations.push(...t.stations);
      const spot = (x, y, z) => V(x, y, z).applyMatrix4(at), e = at.elements, yaw = Math.atan2(e[8], e[10]);
      // A lamp of the building may change by itself, such as the one of the closet; its copy here follows it.
      for (const l of t.lamps) { const p = spot(...l.p), to = spot(l.p[0] + l.d[0], l.p[1] + l.d[1], l.p[2] + l.d[2]).sub(p); add.lamps.push(f || t.twin ? Object.assign(Object.create(l), { p: p.toArray(), d: to.toArray() }) : { ...l, p: p.toArray(), d: to.toArray() }); }
      t.seats.forEach((s, k) => {
        if (f) { if (!s.was) s.was = { x: s.x, y: s.y, z: s.z, yaw: s.yaw, exit: s.exit }; const w = s.was, p = spot(w.x, w.y, w.z), q = spot(w.exit.x, 0, w.exit.z); Object.assign(s, { x: p.x, y: p.y, z: p.z, yaw: w.yaw + yaw, exit: { x: q.x, z: q.z } }); s.world = r.group.localToWorld(p); add.seats.push(s); return; }
        if (t.twin) { const w = s.was || s, p = spot(w.x, w.y, w.z), q = spot(w.exit.x, 0, w.exit.z); add.seats.push({ ...s, id: `${zone}:${t.id}-${k}`, x: p.x, y: p.y, z: p.z, yaw: w.yaw - this.rooms[t.twin.zone].group.rotation.y + r.group.rotation.y + yaw, exit: { x: q.x, z: q.z }, world: r.group.localToWorld(p.clone()) }); return; }
        const p = spot(...s.p), turn = yaw + s.turn, q = V(Math.sin(turn), 0, Math.cos(turn)).multiplyScalar(.78).add(p);
        add.seats.push({ x: p.x, y: p.y, z: p.z, id: `${zone}:${t.id}-${k}`, label: s.chair ? `seat ${k + 1}` : `the ${this.nameOf(i).toLowerCase()}`, on: s.chair ? 'in' : 'on', eye: 1.18, exit: { x: q.x, z: q.z }, yaw: r.group.rotation.y + turn + Math.PI, world: r.group.localToWorld(p.clone()) });
      });
      for (const n of t.interact || []) { const p = spot(n.x, n.y, n.z); const c = Math.abs(Math.cos(yaw)), d = Math.abs(Math.sin(yaw)), m = n.box; add.interact.push({ ...n, x: p.x, y: p.y, z: p.z, ...(m && { box: [m[0] * c + m[2] * d, m[1], m[0] * d + m[2] * c] }) }); }
      const walls = (list, into) => { for (const c of list) {
        // Walls run along the axes, so a thing at an angle becomes a few small blocks that follow it.
        const skew = Math.abs(Math.sin(yaw * 2)) > .06, nx = skew ? Math.min(72, Math.ceil((c.x1 - c.x0) / .45)) : 1, nz = skew ? Math.min(24, Math.ceil((c.z1 - c.z0) / .45)) : 1;
        for (let a = 0; a < nx; a++) for (let b = 0; b < nz; b++) { const xs = [a, a + 1].map(k => c.x0 + (c.x1 - c.x0) * k / nx), zs = [b, b + 1].map(k => c.z0 + (c.z1 - c.z0) * k / nz), l = xs.flatMap(x => zs.flatMap(z => [spot(x, Math.max(-5, c.y0), z), spot(x, Math.min(12, c.y1), z)])), box = new THREE.Box3().setFromPoints(l); into.push({ x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, y0: box.min.y, y1: box.max.y }); }
      } };
      walls(t.solids, add.colliders); const inv = at.clone().invert(); for (const c of t.floors) { const top = spot(c.x0, c.y1, c.z0).y, low = spot(c.x0, c.y0, c.z0).y; add.floors.push({ inv, c, top, low }); }
      // The poster that starts the dance still does, wherever it hangs.
      if (zone === 'lobby' && i.set?.picture === 'dont-press-f.svg') r.dancer = spot(0, -.4, .1);
    }
    r.seats = [...r.always.seats, ...add.seats]; r.interact = [...r.always.interact, ...add.interact]; r.solid = [...r.always.colliders, ...add.colliders]; r.placed.floors = add.floors; r.stations = [...r.always.stations, ...add.stations];
    if (add.lamps.length || r.lamps !== r.always.lamps) { const key = JSON.stringify(add.lamps); if (key !== r.lampKey) { r.lampKey = key; r.lamps = [...r.always.lamps, ...add.lamps]; r.lampMap?.t.dispose(); r.lampMap = null; r.relit = true; } }
    this.changed?.(zone);
  }
  /** How high you stand at x, z of a room when you are at height y. Something you can walk under does not count. */
  floor(r, x, z, ground, y = ground) { // under a drawn floor you stay under it, also when you jump
    let top = ground; for (const { inv, c, top: t, low } of r.placed?.floors || []) { if (t <= top || low > y + (c.p ? .35 : 1.6)) continue; P.set(x, t, z).applyMatrix4(inv); if (P.x >= c.x0 && P.x <= c.x1 && P.z >= c.z0 && P.z <= c.z1 && (!c.p || within(c.p, P.x, P.z) && !c.gone.some(q => within(q, P.x, P.z)))) top = t; } return top; }
  /** The underside of the lowest drawn floor above a spot, or `high`. */
  over(r, x, z, y, high) { let least = high; for (const { inv, c, top, low } of r.placed?.floors || []) if (c.p && low > y - .05 && low < least) { P.set(x, top, z).applyMatrix4(inv); if (within(c.p, P.x, P.z) && !c.gone.some(q => within(q, P.x, P.z))) least = low; } return least; }
  /** `people` are the places where somebody stands: a drawn door opens for them. */
  update(dt, people = [], film = false) {
    const D = this.adrift, S = this.rooms.starship; if (D && S.group.visible) { this.clock = (this.clock || 0) + dt; const t = this.clock; D.group.visible = !S.warping(); for (const { h, i, at } of D.bits) { h.visible = D.out || !film || Math.abs(at.x) > 4; h.position.set(at.x + Math.sin(t * .21 + i) * .5, at.y + Math.sin(t * .33 + i * 2) * .3 + (D.out ? 0 : S.floor(at.x, at.z)), at.z + Math.cos(t * .17 + i * 3) * .8); h.rotation.set(Math.sin(t * .13 + i) * .8 + i, t * (.1 + i % 3 * .05) + i, Math.cos(t * .11 + i) * .6); } }
    for (const t of this.things.values()) {
      if (!t.spins?.length && !t.leaves?.length && !t.pairs || !this.rooms[t.zone].group.visible) continue;
      for (const [a, c, first] of t.pairs || []) { c.position.copy(a.position); c.quaternion.copy(a.quaternion); c.scale.copy(a.scale); if (!first) c.visible = a.visible; if (a.isInstancedMesh) c.count = a.count; }
      for (const [g, v] of t.spins) g.rotation.y += v * RAD * dt;
      for (const l of t.leaves || []) { t.group.localToWorld(P.set(...l.mid)); const near = people.some(p => Math.abs(p.y + 1 - P.y) < 1.2 && Math.hypot(p.x - P.x, p.z - P.z) < 1.7); l.open += ((near ? 1 : 0) - l.open) * Math.min(1, dt * 6); if (l.open < .001) l.open = 0; l.g.rotation.y = l.s * l.open * 1.5; }
    }
  }
}
const COAT = /^[a-z]+:[0-9a-f]{6}(:[0-9a-f.]+)?$/i;
const AIR = new Set(['planet', 'stops', 'sky', 'screen']);
const LOST = { name: 'Missing', parts: [['box', 'paint:ff2fd0', .4, .4, .4, 0, 0, 0]] };
