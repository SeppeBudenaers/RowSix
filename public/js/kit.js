// Shared building blocks: procedural textures, materials and a static-geometry builder.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rand, clamp, damp, recipes, cook } from './grain.js';
export { rand, clamp, damp };

// Adds light without touching canvas alpha, so it also glows over the video
// (the video sits behind a transparent hole in the canvas).
export const GLOW = {
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  transparent: true, depthWrite: false,
};
/** Writes fully transparent pixels: the video behind the canvas shows through, yet anything in front still covers it. */
export const holeMat = () => new THREE.ShaderMaterial({ blending: THREE.NoBlending, vertexShader: 'void main(){ gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.); }' });

/** While `on`, a picture leaves the computer's own memory as soon as the graphics card has it. That is for what never changes
 *  and is drawn by one renderer only: the building, not the clothes, which the character app draws as well. */
export const lean = { on: false };
function once(t) {
  if (lean.on) t.onUpdate = () => { t.onUpdate = null; const i = t.image; if (i.data) t.source.data = { data: null, width: i.width, height: i.height }; else i.width = i.height = 0; };
  return t;
}

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return once(t);
}

export const mat = (color, roughness = 0.8, metalness = 0, more = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...more });
export const glowMat = (color, k = 1) => {
  const m = new THREE.MeshBasicMaterial({ color });
  m.color.multiplyScalar(k);
  return m;
};
// kept for flat printed images
export const texMat = (map, roughness = 0.85, more = {}) =>
  new THREE.MeshStandardMaterial({ map, roughness, bumpMap: map, bumpScale: 1.2, ...more });

/** Laptop chips share the computer's own memory, so there every material gets half the detail: a quarter of the memory. */
export const detail = { half: false };
const crew = [], waiting = [], busy = new Map(), known = new Map(); let jobs = 0, alone = false, finished = () => {};
/** Resolves once all materials that were handed out are done. */
export const cooked = () => new Promise(done => { finished = () => { if (busy.size || waiting.length) return; for (const w of crew) w.terminate(); crew.length = 0; known.clear(); done(); }; finished(); });
const fill = (textures, made) => textures.forEach((t, i) => { const [w, d] = made[i]; t.image = { data: new Uint8Array(d.buffer), width: w, height: w }; t.needsUpdate = true; });
function next(worker) {
  const job = waiting.shift(); if (!job) return finished(); busy.set(job.id, job); worker.job = job; worker.postMessage([job.id, job.name, job.args, detail.half]);
}
function hire() {
  for (let i = Math.min(6, Math.max(1, (navigator.hardwareConcurrency || 4) - 1)); i > 0; i--) {
    const w = new Worker(new URL('./cook.js', import.meta.url), { type: 'module' }); crew.push(w);
    w.onmessage = ({ data: [id, made] }) => { fill(busy.get(id).textures, made); busy.delete(id); w.job = null; next(w); };
    // Where helpers are not allowed, the page does the work itself.
    w.onerror = () => { alone = true; const j = w.job; w.job = null; crew.splice(crew.indexOf(w), 1); w.terminate(); if (j) { fill(j.textures, cook(j.name, j.args, detail.half)); busy.delete(j.id); } if (!crew.length) while (waiting.length) { const q = waiting.shift(); fill(q.textures, cook(q.name, q.args, detail.half)); } finished(); };
  }
}
function material(name, args) {
  const { metres, metalness } = recipes[name](...args), key = name + JSON.stringify(args); let textures = lean.on && known.get(key);
  if (!textures) {
    textures = [0, 1, 2].map(i => {
      const t = new THREE.DataTexture(null, 1, 1); t.colorSpace = i ? THREE.NoColorSpace : THREE.SRGBColorSpace; t.flipY = true; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres);
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; return once(t);
    });
    if (!lean.on) fill(textures, cook(name, args, detail.half));
    else { known.set(key, textures); waiting.push({ id: ++jobs, name, args, textures }); if (!crew.length && !alone) hire(); const idle = crew.find(w => !w.job); if (idle) next(idle); else if (!crew.length) { waiting.pop(); fill(textures, cook(name, args, detail.half)); } }
  }
  return new THREE.MeshStandardMaterial({ map: textures[0], normalMap: textures[1], roughnessMap: textures[2], roughness: 1, metalness });
}
/** Every recipe in grain.js as a ready material: mats.wood(0x4a2413). */
export const mats = Object.fromEntries(Object.keys(recipes).map(name => [name, (...args) => material(name, args)]));

export function textTex(text, font, color, { w = 1024, h = 256, bg = null, glow = 0, spacing = 0 } = {}) {
  return canvasTex(w, h, g => {
    if (bg) { g.fillStyle = bg; g.fillRect(0, 0, w, h); }
    g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle';
    if (spacing) g.letterSpacing = spacing + 'px';
    if (glow) { g.shadowColor = color; g.shadowBlur = glow; }
    g.fillStyle = color;
    const lines = text.split('\n');
    lines.forEach((l, i) => {
      for (let k = 0; k < (glow ? 2 : 1); k++) g.fillText(l, w / 2, h * (i + 0.5) / lines.length, w * 0.94);
    });
  });
}

const dotTexture = canvasTex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.25, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});
/** Bright enough to bloom: for lamps, signs and LED strips. */
export const neon = (hex, k = 4) => glowMat(hex, k);
/** A soft halo around a lamp. */
export function halo(color, size, opacity = 0.5) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, color, opacity, ...GLOW }));
  s.scale.setScalar(size);
  return s;
}
export { dotTexture };

export function plane(material, w, h, x, y, z, ry = 0, rx = 0) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0, 'YXZ');
  return m;
}

/** Collects static shapes and merges them into one mesh per material. */
export class Builder {
  constructor(group) { this.group = group; this.parts = new Map(); this.colliders = []; }

  geo(material, g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
    if (g.index) g = g.toNonIndexed(); else g = g.clone();
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')),
      Array.isArray(s) ? new THREE.Vector3(...s) : new THREE.Vector3(s, s, s));
    g.applyMatrix4(m);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!this.parts.has(material)) this.parts.set(material, []);
    this.parts.get(material).push(g);
    return this;
  }

  /** Box centred on x,z with its base at y. Texture tiles in metres. */
  box(material, w, h, d, x, y, z, { ry = 0, rx = 0, rz = 0, solid = false, round = 0 } = {}) {
    const g = round ? new RoundedBoxGeometry(w, h, d, 3, round) : new THREE.BoxGeometry(w, h, d);
    if (!round) {
      const uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < uv.count; i++) {
        const [a, b] = dims[i >> 2];
        uv.setXY(i, uv.getX(i) * a, uv.getY(i) * b);
      }
    }
    this.geo(material, g, x, y + h / 2, z, rx, ry, rz);
    if (solid) this.solid(x - w / 2, x + w / 2, z - d / 2, z + d / 2, y, y + h);
    return this;
  }

  cyl(material, r1, r2, h, x, y, z, { seg = 20, rx = 0, rz = 0, solid = false } = {}) {
    const g = new THREE.CylinderGeometry(r1, r2, h, seg), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * Math.max(r1, r2) * 6.283, uv.getY(i) * h);
    this.geo(material, g, x, y + h / 2, z, rx, 0, rz);
    if (solid) { const r = Math.max(r1, r2); this.solid(x - r, x + r, z - r, z + r, y, y + h); }
    return this;
  }

  solid(x0, x1, z0, z1, y0 = -9, y1 = 9) { this.colliders.push({ x0, x1, z0, z1, y0, y1 }); }

  flush(shadow = true) {
    for (const [material, list] of this.parts) {
      const mesh = new THREE.Mesh(mergeGeometries(list), material);
      mesh.receiveShadow = true;
      mesh.castShadow = shadow && !material.transparent && !material.isMeshBasicMaterial;
      this.group.add(mesh);
    }
    this.parts.clear();
  }
}

/** A band along the wall through [z, y] points. Ends are cut upright, so pieces meet exactly at every bend. */
export function strip(b, material, points, x, thick, high) {
  const s = new THREE.Shape([...points.map(([z, y]) => new THREE.Vector2(z, y + high / 2)), ...[...points].reverse().map(([z, y]) => new THREE.Vector2(z, y - high / 2))]);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(thick / 2, 0, 0);
  b.geo(material, g, x, 0, 0);
}

/** A stuffed cushion: rounded box whose large faces bulge outwards. */
export function cushion(w, h, d, r, puff = 0, n = 7) {
  const dn = 5, g = new THREE.BoxGeometry(w, h, d, n, n, dn), p = g.attributes.position, uv = g.attributes.uv, nr = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), f = new THREE.Vector3(), H = [w / 2, h / 2, d / 2], thin = H.indexOf(Math.min(...H));
  // Gather grid lines at the rounded rims, where the detail is.
  const line = (x, H, k) => { const i = Math.round((x / H / 2 + .5) * k), j = Math.min(i, k - i), t = j < 3 ? -H + r * [0, .4, 1][j] : -H + r + (H * 2 - r * 2) * (j - 2) / (k - 4); return i * 2 > k ? -t : t; };
  for (let i = 0; i < p.count; i++) p.setXYZ(i, line(p.getX(i), H[0], n), line(p.getY(i), H[1], n), line(p.getZ(i), H[2], dn));
  for (let i = 0; i < p.count; i++) {
    a.fromBufferAttribute(p, i); f.fromBufferAttribute(nr, i);
    uv.setXY(i, Math.abs(f.x) > .5 ? a.z : a.x, Math.abs(f.y) > .5 ? a.z : a.y);
    b.set(clamp(a.x, -H[0] + r, H[0] - r), clamp(a.y, -H[1] + r, H[1] - r), clamp(a.z, -H[2] + r, H[2] - r)); const k = a.clone().sub(b); if (k.lengthSq() > 1e-12) k.normalize(); else k.copy(f);
    a.copy(b).addScaledVector(k, r);
    const o = [0, 1, 2].filter(j => j !== thin), q = [a.x, a.y, a.z], e = o.reduce((m, j) => m * (1 - (q[j] / H[j]) ** 4), 1); q[thin] += Math.sign(q[thin]) * puff * Math.max(0, e); p.setXYZ(i, ...q);
  }
  // Average normals over coincident corners so the seams of the box disappear.
  g.computeVertexNormals(); const sum = new Map(), key = i => [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * 1e4)).join();
  for (let i = 0; i < p.count; i++) { const k = key(i), v = sum.get(k) || new THREE.Vector3(); v.add(a.fromBufferAttribute(nr, i)); sum.set(k, v); }
  for (let i = 0; i < p.count; i++) { a.copy(sum.get(key(i))).normalize(); nr.setXYZ(i, a.x, a.y, a.z); }
  return g;
}

/** Theatre seats as { cloth, frame, ... } geometries; origin on the floor, facing -z. Neighbours share the
 *  armrest between them, so `arm` is separate: it stands halfway two seats. */
export function seatParts(style, pitch) {
  const c = (w, h, d, r, puff, x, y, z, rx = 0, n = 7) => cushion(w, h, d, r, puff, n).rotateX(rx).translate(x, y, z).toNonIndexed();
  const s = (w, h, d, r, x, y, z, rx = 0) => { const g = new RoundedBoxGeometry(w, h, d, 2, r); g.rotateX(rx).translate(x, y, z); return g.index ? g.toNonIndexed() : g; }, join = (...g) => mergeGeometries(g);
  if (style === 'pod') return {
    cloth: join(c(.5, .13, .54, .05, .018, 0, .47, -.03), c(.48, .5, .1, .045, .02, 0, .78, .24, .2), c(.44, .26, .11, .05, .02, 0, 1.17, .325, .2)),
    frame: join(s(.58, .09, .64, .04, 0, .375, 0), s(.58, 1, .06, .028, 0, .87, .335, .2)),
    metal: join(s(.12, .34, .3, .03, 0, .17, .02), s(pitch, .04, .1, .015, 0, .3, .02)),
    shell: join(s(.46, .62, .02, .008, 0, .93, .378, .2), s(.3, .05, .03, .01, 0, .52, .3, .2)),
    glow: join(s(.3, .014, .012, .004, 0, 1.19, .444, .2)),
    arm: { frame: join(s(.1, .08, .5, .035, 0, .66, 0), s(.06, .34, .18, .025, 0, .48, .12)), shell: join(s(.06, .012, .3, .005, 0, .7, -.06)) },
  };
  if (style === 'velvet') return {
    cloth: join(c(.48, .14, .5, .06, .03, 0, .45, -.04), c(.5, .3, .13, .06, .025, 0, .68, .2, .15), c(.5, .34, .13, .06, .025, 0, .98, .245, .15)),
    frame: join(s(.54, .76, .035, .015, 0, .83, .315, .15), s(.56, .05, .06, .02, 0, 1.2, .355, .15), s(pitch, .05, .05, .01, 0, .33, .14)),
    arm: { cloth: join(s(.075, .05, .36, .024, 0, .665, -.02)), frame: join(s(.055, .64, .42, .015, 0, .32, .06)), metal: join(s(.064, .02, .43, .005, 0, .01, .06)) },
  };
  // The modern multiplex seat: tall back, separate head pillow, wide arms with a real cup holder sunk into them.
  const W = .065, L = .25, R = .03, top = new THREE.Shape(); top.moveTo(-W + R, -L); top.lineTo(W - R, -L); top.quadraticCurveTo(W, -L, W, -L + R); top.lineTo(W, L - R); top.quadraticCurveTo(W, L, W - R, L); top.lineTo(-W + R, L); top.quadraticCurveTo(-W, L, -W, L - R); top.lineTo(-W, -L + R); top.quadraticCurveTo(-W, -L, -W + R, -L);
  const hole = new THREE.Path(); hole.absarc(0, .15, .042, 0, Math.PI * 2, true); top.holes.push(hole);
  const rest = new THREE.ExtrudeGeometry(top, { depth: .05, bevelSize: .006, bevelThickness: .008, bevelSegments: 3, curveSegments: 18 }).rotateX(-Math.PI / 2).translate(0, .625, -.04), well = new THREE.LatheGeometry([[.036, 0], [.036, -.1], [0, -.1]].map(p => new THREE.Vector2(...p)), 24).translate(0, .678, -.19).toNonIndexed();
  return {
    cloth: join(c(.5, .15, .54, .06, .025, 0, .45, -.05), c(.5, .46, .14, .06, .028, 0, .76, .215, .17), c(.46, .24, .13, .06, .03, 0, 1.13, .28, .17)),
    frame: join(s(.54, 1.0, .05, .024, 0, .8, .325, .17)), metal: join(s(pitch, .03, .08, .01, 0, .3, .1)),
    arm: { frame: join(rest, s(.07, .62, .3, .02, 0, .31, .06), s(.09, .1, .11, .03, 0, .59, -.19)), metal: join(new THREE.TorusGeometry(.039, .0045, 8, 28).rotateX(Math.PI / 2).translate(0, .6835, -.19).toNonIndexed()), well },
  };
}

/** Welds the loose parts under `root` that share a material into one mesh each, so the graphics card gets one order instead
 *  of dozens. Whatever is in `keep` stays its own object, because it moves or disappears; its own parts are welded too. */
export function weld(root, keep = []) {
  const hold = new Set(keep), m = new THREE.Matrix4(), lists = new Map();
  const walk = (o, at) => {
    for (const c of [...o.children]) {
      if (hold.has(c)) { if (!c.isMesh) weld(c, keep); continue; }
      c.updateMatrix(); const here = m.clone().multiplyMatrices(at, c.matrix); if (!c.visible) continue;
      if (c.isMesh && !c.isInstancedMesh && !c.children.length && !Array.isArray(c.material) && !c.material.transparent && c.renderOrder === 0 && here.determinant() > 0) {
        const g = c.geometry, key = [c.material.uuid, c.castShadow, c.receiveShadow, !!g.index, ...Object.entries(g.attributes).map(([k, a]) => k + a.itemSize + a.array.constructor.name + a.normalized).sort()].join();
        if (!lists.has(key)) lists.set(key, []); lists.get(key).push([c, here]);
      } else walk(c, here);
    }
  };
  walk(root, new THREE.Matrix4());
  for (const list of lists.values()) {
    if (list.length < 2) continue; const [first] = list[0], mesh = new THREE.Mesh(mergeGeometries(list.map(([c, at]) => c.geometry.clone().applyMatrix4(at))), first.material);
    mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.userData.welded = true; root.add(mesh); for (const [c] of list) c.parent.remove(c);
  }
  return root;
}
/** Splits instances into blocks of a few metres, so that those behind your back are not drawn. */
export function blocks(spots, size = 7) {
  const cells = new Map(); for (const s of spots) { const k = Math.floor(s.x / size) + ',' + Math.floor(s.z / size); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(s); } return [...cells.values()];
}

export function instanced(geometry, material, spots, shadow = true) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0); o.scale.setScalar(s.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = shadow; m.receiveShadow = shadow;
  m.computeBoundingSphere();
  return m;
}

/** A number from 0 to 1 that is the same for everybody: number `n` of draw `k`. */
export const luck = (n, k) => { let h = Math.imul(n | 0, 374761393) + Math.imul(k, 668265263) | 0; h = Math.imul(h ^ h >>> 13, 1274126177); return ((h ^ h >>> 16) >>> 0) / 4294967296; };

/** For the level editor: everything built between `open` and the function it returns hangs together and can be moved, with its
 * shapes, lamps, seats, walls and what you can do there. `piece` does the same for one function. */
/* `shell` is a wall, floor or ceiling of the building: other things may still be put against it. `shy` ones you pick from the list,
 * not by clicking, and `lid` is what hides the room from above. */
export const SHELL = { shell: true, on: 'air' }, SHY = { ...SHELL, shy: true }, LID = { ...SHY, lid: true };
export function pieces(r, b, group, prefix = '') {
  const all = r.pieces ??= [], open = (id, name, x, z, ry = 0, { y = 0, on, lift, ...flags } = {}) => {
    const parts = b.parts, into = b.group, was = new Set(group.children), lists = [['lamps', r.lamps], ['solids', b.colliders], ['interact', r.interact], ['seats', r.seats ??= []]], from = lists.map(([, l]) => l.length), inner = new THREE.Group(), pivot = new THREE.Group(); b.parts = new Map(); b.group = inner;
    return () => {
      b.flush(); b.parts = parts; b.group = into; for (const c of [...group.children]) if (!was.has(c)) inner.add(c);
      pivot.position.set(x, y, z); pivot.rotation.set(0, ry, 0, 'YXZ'); pivot.updateMatrix(); inner.matrix.copy(pivot.matrix).invert(); inner.matrix.decompose(inner.position, inner.quaternion, inner.scale); pivot.add(inner); group.add(pivot);
      const turn = Math.round(ry * 18000 / Math.PI) / 100; all.push({ id: `fixed-${prefix}${id}`, name, at: [x, y, z].map(v => Math.round(v * 1e3) / 1e3 + 0), turn: [0, turn, 0], on, lift, ...flags, group: pivot, ...Object.fromEntries(lists.map(([k, l], i) => [k, l.slice(from[i])])) });
    };
  };
  const piece = (id, name, x, z, ry, build, more) => { const close = open(id, name, x, z, ry, more); build(); close(); }; piece.open = open; return piece;
}
/** The same for something that is already made: `group` hangs in the room and moves as a whole. `more` says what comes along. */
export function movable(r, id, name, group, more = {}) {
  (r.pieces ??= []).push({ id: `fixed-${id}`, name, at: group.position.toArray().map(v => Math.round(v * 1e3) / 1e3 + 0), turn: [0, Math.round(group.rotation.y * 18000 / Math.PI) / 100 + 0, 0], group, lamps: [], solids: [], interact: [], seats: [], ...more }); return group;
}
/** A place to turn and move around, for things made in the measures of the room: what goes into `inner` stays where it was. */
export function hung(parent, x, y, z, ry = 0) {
  const pivot = new THREE.Group(), inner = new THREE.Group(); pivot.position.set(x, y, z); pivot.rotation.set(0, ry, 0, 'YXZ'); pivot.updateMatrix(); inner.matrix.copy(pivot.matrix).invert(); inner.matrix.decompose(inner.position, inner.quaternion, inner.scale); pivot.add(inner); parent.add(pivot); return { pivot, inner };
}
