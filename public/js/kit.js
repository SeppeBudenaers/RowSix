// Shared building blocks: procedural textures, materials and a static-geometry builder.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const rand = (seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
})(66);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Adds light without touching canvas alpha, so it also glows over the video
// (the video sits behind a transparent hole in the canvas).
export const GLOW = {
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
  blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
  transparent: true, depthWrite: false,
};

export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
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

/* Surfaces: height, colour and roughness computed together, so light reacts to the relief. */
const table = Float32Array.from({ length: 65536 }, rand);
const cell = (x, y, p) => table[((x % p + p) % p) + (((y % p + p) % p) << 8) & 65535];
/** Tileable value noise; period p in cells across the texture (at most 256). */
export function noise(u, v, p) {
  const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  const a = cell(i, j, p), b = cell(i + 1, j, p), c = cell(i, j + 1, p), d = cell(i + 1, j + 1, p);
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
}
export const fbm = (u, v, p, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n && p <= 256; i++) { s += a * noise(u, v, p); t += a; a *= .5; p *= 2; } return s / t; };

/**
 * size px; metres covered by one tile; f(u, v) returns [height in mm, r, g, b, roughness], colours 0..255 sRGB.
 */
/** Laptop chips share the computer's own memory, so there every material gets half the detail: a quarter of the memory. */
export const detail = { half: false };
export function surface(size, metres, f, { metalness = 0, normal = 1, ...more } = {}) {
  if (detail.half && size > 256) size /= 2;
  const H = new Float32Array(size * size), C = new ImageData(size, size), N = new ImageData(size, size), R = new ImageData(size, size);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const s = f(x / size, y / size); H[i] = s[0]; C.data[i * 4] = s[1]; C.data[i * 4 + 1] = s[2]; C.data[i * 4 + 2] = s[3]; C.data[i * 4 + 3] = 255;
    R.data[i * 4 + 1] = s[4] * 255; R.data[i * 4 + 2] = (s[5] ?? 1) * 255; R.data[i * 4 + 3] = 255;
  }
  const k = normal * size / (metres * 1000) / 2;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const dx = (H[y * size + (x + 1) % size] - H[y * size + (x + size - 1) % size]) * k, dy = (H[((y + 1) % size) * size + x] - H[((y + size - 1) % size) * size + x]) * k, l = 127.5 / Math.hypot(dx, dy, 1);
    N.data[i * 4] = 127.5 - dx * l; N.data[i * 4 + 1] = 127.5 + dy * l; N.data[i * 4 + 2] = 127.5 + l; N.data[i * 4 + 3] = 255;
  }
  // How rough a spot is needs no more than half the resolution.
  const make = (d, srgb, less = 1) => { const t = canvasTex(size / less, size / less, g => { if (less === 1) return g.putImageData(d, 0, 0); const c = document.createElement('canvas'); c.width = c.height = size; c.getContext('2d').putImageData(d, 0, 0); g.drawImage(c, 0, 0, size / less, size / less); }, [1 / metres, 1 / metres]); if (!srgb) t.colorSpace = THREE.NoColorSpace; return t; };
  return new THREE.MeshStandardMaterial({ map: make(C, true), normalMap: make(N), roughnessMap: make(R, false, size > 256 ? 2 : 1), roughness: 1, metalness, ...more });
}
const mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/** Distance in metres to the nearest joint of an n by m grid on a tile of `metres`. */
const joint = (u, n, metres) => { const x = u * n % 1; return Math.min(x, 1 - x) * metres / n; };

export const mats = {
  /** Contract carpet: tight loops with darker and lighter yarn. */
  carpet: (hex, fleck, amount = .16) => { const a = rgb(hex), b = rgb(fleck); return surface(512, 1, (u, v) => {
    const loop = noise(u, v, 128), big = fbm(u, v, 5, 3), f = noise(v + .37, u + .11, 64) > 1 - amount ? .75 : 0, k = .55 + loop * .7 + (big - .5) * .3, c = a.map((x, i) => mix(x, b[i], f) * k);
    return [loop * 3 + noise(u, v, 256) * 1.4, ...c, .97]; }); },
  /** Large polished porcelain tiles. */
  tile: (hex, n = 2, metres = 1.8) => { const a = rgb(hex); return surface(1024, metres, (u, v) => {
    const g = Math.min(joint(u, n, metres), joint(v, n, metres)), t = step(.0015, .004, g), id = cell(Math.floor(u * n), Math.floor(v * n) + 40, 256), m = fbm(u, v, 6, 5), k = (.84 + id * .12 + m * .3) * mix(.4, 1, t);
    return [t * 1.2 + noise(u, v, 7) * .3, ...shade(a, k), mix(.85, .13 + m * .2 + noise(u, v, 90) * .05, t)]; }); },
  concrete: (hex, metres = 2.6) => { const a = rgb(hex); return surface(1024, metres, (u, v) => {
    const f = fbm(u, v, 4, 6), pore = noise(u, v, 200) * noise(v, u, 120), p = pore > .74 ? 1 : 0, seam = step(.002, .006, joint(v, 2, metres)), k = (.72 + f * .5) * mix(.75, 1, seam) * (p ? .6 : 1);
    return [f * 1.6 - p * 2 + seam * 1.5, ...shade(a, k), .78 + f * .15]; }); },
  /** Acoustic wall: woven fabric stretched over panels. */
  fabric: (hex, panel = 1.2, weave = 128) => { const a = rgb(hex); return surface(1024, panel, (u, v) => {
    const x = Math.sin(u * weave * 6.2832) * Math.cos(v * weave * 3.1416 * 2), s = step(.003, .02, Math.min(joint(u, 1, panel), joint(v, 1, panel))), k = (.8 + x * .12 + noise(u, v, 160) * .3) * mix(.35, 1, s);
    return [x * .35 + s * 7 + noise(u, v, 128) * .3, ...shade(a, k), .95]; }); },
  /** Suspended mineral ceiling, 60 cm grid. */
  ceiling: (hex, metres = 1.2) => { const a = rgb(hex); return surface(1024, metres, (u, v) => {
    const g = Math.min(joint(u, 2, metres), joint(v, 2, metres)), rail = 1 - step(.008, .012, g), pit = noise(u, v, 210) > .8 ? 1 : 0, k = (rail ? 1.5 : .9 + noise(u, v, 40) * .15) * (pit && !rail ? .55 : 1);
    return [rail * 4 - pit * 1.2, ...shade(a, k), rail ? .5 : .95]; }); },
  wood: (hex, metres = 1.6) => { const a = rgb(hex); return surface(1024, metres, (u, v) => {
    const n = 8, i = Math.floor(u * n), o = cell(i, 9, 256), g = joint(u, n, metres), t = step(.0008, .003, g), wave = fbm(u, v * .5 + o, 8, 3), ring = Math.sin((u * n * 5 + wave * 9 + o * 20) * 2), fib = noise(u, v * .06 + o, 256), k = (.72 + o * .3 + ring * .07 + fib * .22) * mix(.3, 1, t);
    return [t * 1.4 + fib * .25, ...shade(a, k), .34 + fib * .25]; }); },
  /** Upright battens with dark gaps, as on the walls of any new foyer. */
  slats: (hex) => { const a = rgb(hex); return surface(1024, .96, (u, v) => { const n = 12, i = Math.floor(u * n), x = u * n % 1, o = cell(i, 5, 256), t = step(.06, .13, x) * (1 - step(.67, .74, x)), fib = noise(u * 1.0, v * .05 + o, 256), wave = fbm(u, v * .25 + o, 8, 3), k = (.74 + o * .26 + fib * .26 + Math.sin((wave * 11 + u * 60) * 2) * .06) * mix(.1, 1, t); return [t * 16 + fib * .2, ...shade(a, k), mix(.95, .45 + fib * .2, t)]; }); },
  /** Pile fabric for seats and curtains. */
  velvet: (hex) => { const a = rgb(hex); return surface(512, .5, (u, v) => { const n = noise(u, v, 256), m = fbm(u, v, 6, 4), k = .72 + m * .45 + n * .12; return [n * .5 + m, ...shade(a, k), .82 + n * .15]; }, { }); },
  upholstery: (hex) => { const a = rgb(hex); return surface(512, .25, (u, v) => { const w = Math.sin(u * 402.12) * Math.sin(v * 402.12), k = .82 + w * .16 + noise(u, v, 128) * .3; return [w * .22, ...shade(a, k), .9]; }); },
  leather: (hex) => { const a = rgb(hex); return surface(512, .3, (u, v) => { const c = fbm(u, v, 48, 3), f = Math.abs(c - .5) * 2, k = .8 + f * .3 + noise(u, v, 8) * .1; return [f * .7, ...shade(a, k), .42 + (1 - f) * .2]; }); },
  plaster: (hex) => { const a = rgb(hex); return surface(512, 2.4, (u, v) => { const f = fbm(u, v, 12, 5); return [f * .8, ...shade(a, .93 + f * .13), .88]; }); },
  /** Printed wallpaper over a slightly raised pattern. */
  damask: (hex, ink, gloss = .5) => { const a = rgb(hex), b = rgb(ink); const art = canvasTex(512, 512, (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round';
      const motif = (x, y) => { for (const s of [1, -1]) { g.save(); g.translate(x, y); g.scale(s, 1);
        g.beginPath(); g.moveTo(0, -112); g.bezierCurveTo(30, -84, 22, -62, 0, -48); g.fill(); g.beginPath(); g.moveTo(4, -40); g.bezierCurveTo(74, -70, 92, -8, 40, 6); g.bezierCurveTo(70, -14, 54, -42, 4, -22); g.fill();
        g.beginPath(); g.moveTo(4, 0); g.bezierCurveTo(60, 14, 104, 34, 78, 74); g.bezierCurveTo(78, 44, 40, 34, 4, 26); g.fill(); g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(30, 54, 26, 92, 0, 118); g.fill();
        g.beginPath(); g.arc(88, -34, 7, 0, 7); g.fill(); g.beginPath(); g.arc(98, 44, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(20, -90); g.quadraticCurveTo(62, -100, 60, -74); g.stroke(); g.beginPath(); g.moveTo(22, 96); g.quadraticCurveTo(64, 118, 72, 92); g.stroke(); g.restore(); } };
      motif(128, 128); motif(384, 384); }).image.getContext('2d').getImageData(0, 0, 512, 512).data;
    return surface(1024, .9, (u, v) => { const i = ((v * 512 | 0) * 512 + (u * 512 | 0)) * 4, t = art[i] / 255, n = noise(u, v, 256), l = Math.sin(v * 2412) * .04, k = .86 + n * .16 + l; return [t * 1.1 + n * .15, ...a.map((x, j) => mix(x, b[j], t) * k), mix(.92, gloss, t)]; }); },
  /** Brushed or painted metal. */
  metal: (hex, rough = .32, metres = .6) => { const a = rgb(hex); return surface(512, metres, (u, v) => { const l = noise(u * .02, v, 256), s = fbm(u, v, 6, 4); return [l * .02, ...shade(a, .95 + l * .05), rough + l * .05 + s * .08]; }, { metalness: 1 }); },
  /** Spaceship plating with recessed joints and vents. */
  hull: (hex) => { const a = rgb(hex); const P = [[0, 0, .62, .5], [.62, 0, .38, .25], [.62, .25, .38, .25], [0, .5, .37, .5], [.37, .5, .63, .33], [.37, .83, .63, .17]];
    return surface(1024, 2.6, (u, v) => { const j = P.findIndex(p => u >= p[0] && u < p[0] + p[2] && v >= p[1] && v < p[1] + p[3]), p = P[j] || P[0], x = Math.min(u - p[0], p[0] + p[2] - u) * 2.6, y = Math.min(v - p[1], p[1] + p[3] - v) * 2.6, e = Math.min(x, y), t = step(.004, .014, e), bolt = Math.hypot(x - .07, y - .07) < .012 ? 1 : 0, vent = j === 4 && u > .5 && u < .72 && v > .58 && v < .74 ? (Math.sin(v * 330) > 0 ? 1 : 0) : 0, n = fbm(u, v, 8, 5), scratch = noise(u * .1, v, 256);
      const k = (.78 + j * .045 + n * .22) * mix(.35, 1, t) * (vent ? .35 : 1) * (bolt ? .6 : 1); return [t * 5 - vent * 6 - bolt * 1.5 + n * .2, ...shade(a, k), .36 + n * .25 + scratch * .08]; }, { metalness: .55 }); },
  asphalt: () => surface(1024, 4, (u, v) => { const s = noise(u, v, 256), l = noise(v + .3, u, 200), b = fbm(u, v, 3, 5), wet = 1 - step(.38, .5, b), k = (.6 + s * .6 + (l > .9 ? .7 : 0)) * mix(1, .45, wet); return [mix(s * 5 + l * 3, .3, wet), 86 * k, 88 * k, 95 * k, mix(.93, .06, wet)]; }),
  grass: () => surface(512, 2, (u, v) => { const s = noise(u, v, 200), b = fbm(u, v, 5, 4); return [s * 12, 26 + s * 26 + b * 12, 38 + s * 38 + b * 16, 20 + s * 14, .97]; }),
};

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

export function instanced(geometry, material, spots, shadow = true) {
  const m = new THREE.InstancedMesh(geometry, material, spots.length), o = new THREE.Object3D();
  spots.forEach((s, i) => { o.position.set(s.x, s.y, s.z); o.rotation.set(s.rx || 0, s.ry || 0, s.rz || 0); o.scale.setScalar(s.s || 1); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.castShadow = shadow; m.receiveShadow = shadow;
  m.computeBoundingSphere();
  return m;
}
