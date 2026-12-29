// How every material is made: carpet, wood, concrete and the rest, worked out dot by dot. No drawing here, so that
// several processor cores can do this at the same time (cook.js); kit.js turns the result into materials.
export const rand = (seed => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
})(66);
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

/* Surfaces: height, colour and roughness computed together, so light reacts to the relief. */
const table = Float32Array.from({ length: 65536 }, rand);
const cell = (x, y, p) => table[((x % p + p) % p) + (((y % p + p) % p) << 8) & 65535];
/** Tileable value noise; period p in cells across the texture (at most 256). */
export function noise(u, v, p) {
  const x = u * p, y = v * p, i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  let i0 = i % p, j0 = j % p; if (i0 < 0) i0 += p; if (j0 < 0) j0 += p; const i1 = i0 + 1 === p ? 0 : i0 + 1, j1 = (j0 + 1 === p ? 0 : j0 + 1) << 8; j0 <<= 8;
  const a = table[i0 + j0 & 65535], b = table[i1 + j0 & 65535], c = table[i0 + j1 & 65535], d = table[i1 + j1 & 65535];
  return a + (b - a) * f + (c - a) * g + (a - b - c + d) * f * g;
}
export const fbm = (u, v, p, n = 4) => { let s = 0, a = .5, t = 0; for (let i = 0; i < n && p <= 256; i++) { s += a * noise(u, v, p); t += a; a *= .5; p *= 2; } return s / t; };

const mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const rgb = hex => [hex >> 16 & 255, hex >> 8 & 255, hex & 255];
const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
/** Distance in metres to the nearest joint of an n by m grid on a tile of `metres`. */
const joint = (u, n, metres) => { const x = u * n % 1; return Math.min(x, 1 - x) * metres / n; };

/** size px; metres covered by one tile; f(u, v) returns [height in mm, r, g, b, roughness], colours 0..255 sRGB. */
const surface = (size, metres, f, { metalness = 0, normal = 1 } = {}) => ({ size, metres, f, metalness, normal });

export const recipes = {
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
  damask: (hex, ink, gloss = .5) => { const a = rgb(hex), b = rgb(ink); let art = null; const draw = (g, w, h) => {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round';
      const motif = (x, y) => { for (const s of [1, -1]) { g.save(); g.translate(x, y); g.scale(s, 1);
        g.beginPath(); g.moveTo(0, -112); g.bezierCurveTo(30, -84, 22, -62, 0, -48); g.fill(); g.beginPath(); g.moveTo(4, -40); g.bezierCurveTo(74, -70, 92, -8, 40, 6); g.bezierCurveTo(70, -14, 54, -42, 4, -22); g.fill();
        g.beginPath(); g.moveTo(4, 0); g.bezierCurveTo(60, 14, 104, 34, 78, 74); g.bezierCurveTo(78, 44, 40, 34, 4, 26); g.fill(); g.beginPath(); g.moveTo(0, 34); g.bezierCurveTo(30, 54, 26, 92, 0, 118); g.fill();
        g.beginPath(); g.arc(88, -34, 7, 0, 7); g.fill(); g.beginPath(); g.arc(98, 44, 5, 0, 7); g.fill(); g.beginPath(); g.moveTo(20, -90); g.quadraticCurveTo(62, -100, 60, -74); g.stroke(); g.beginPath(); g.moveTo(22, 96); g.quadraticCurveTo(64, 118, 72, 92); g.stroke(); g.restore(); } };
      motif(128, 128); motif(384, 384); };
    return surface(1024, .9, (u, v) => { if (!art) { const g = new OffscreenCanvas(512, 512).getContext('2d'); draw(g, 512, 512); art = g.getImageData(0, 0, 512, 512).data; } const i = ((v * 512 | 0) * 512 + (u * 512 | 0)) * 4, t = art[i] / 255, n = noise(u, v, 256), l = Math.sin(v * 2412) * .04, k = .86 + n * .16 + l; return [t * 1.1 + n * .15, ...a.map((x, j) => mix(x, b[j], t) * k), mix(.92, gloss, t)]; }); },
  /** Brushed or painted metal. */
  metal: (hex, rough = .32, metres = .6) => { const a = rgb(hex); return surface(512, metres, (u, v) => { const l = noise(u * .02, v, 256), s = fbm(u, v, 6, 4); return [l * .02, ...shade(a, .95 + l * .05), rough + l * .05 + s * .08]; }, { metalness: 1 }); },
  /** Spaceship plating with recessed joints and vents. */
  hull: (hex) => { const a = rgb(hex); const P = [[0, 0, .62, .5], [.62, 0, .38, .25], [.62, .25, .38, .25], [0, .5, .37, .5], [.37, .5, .63, .33], [.37, .83, .63, .17]];
    return surface(1024, 2.6, (u, v) => { const j = P.findIndex(p => u >= p[0] && u < p[0] + p[2] && v >= p[1] && v < p[1] + p[3]), p = P[j] || P[0], x = Math.min(u - p[0], p[0] + p[2] - u) * 2.6, y = Math.min(v - p[1], p[1] + p[3] - v) * 2.6, e = Math.min(x, y), t = step(.004, .014, e), bolt = Math.hypot(x - .07, y - .07) < .012 ? 1 : 0, vent = j === 4 && u > .5 && u < .72 && v > .58 && v < .74 ? (Math.sin(v * 330) > 0 ? 1 : 0) : 0, n = fbm(u, v, 8, 5), scratch = noise(u * .1, v, 256);
      const k = (.78 + j * .045 + n * .22) * mix(.35, 1, t) * (vent ? .35 : 1) * (bolt ? .6 : 1); return [t * 5 - vent * 6 - bolt * 1.5 + n * .2, ...shade(a, k), .36 + n * .25 + scratch * .08]; }, { metalness: .55 }); },
  asphalt: () => surface(1024, 4, (u, v) => { const s = noise(u, v, 256), l = noise(v + .3, u, 200), b = fbm(u, v, 3, 5), wet = 1 - step(.38, .5, b), k = (.6 + s * .6 + (l > .9 ? .7 : 0)) * mix(1, .45, wet); return [mix(s * 5 + l * 3, .3, wet), 86 * k, 88 * k, 95 * k, mix(.93, .06, wet)]; }),
  grass: () => surface(512, 2, (u, v) => { const s = noise(u, v, 200), b = fbm(u, v, 5, 4); return [s * 12, 26 + s * 26 + b * 12, 38 + s * 38 + b * 16, 20 + s * 14, .97]; }),
};

/** Works one out: colour, relief and roughness, each as [width, bytes]. */
export function cook(name, args, half) {
  let { size, metres, f, normal } = recipes[name](...args); if (half && size > 256) size /= 2;
  const n = size * size, H = new Float32Array(n), C = new Uint8ClampedArray(n * 4), N = new Uint8ClampedArray(n * 4), R = new Uint8ClampedArray(n * 4);
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i++) {
    const s = f(x / size, y / size), k = i * 4; H[i] = s[0]; C[k] = s[1]; C[k + 1] = s[2]; C[k + 2] = s[3]; C[k + 3] = 255;
    R[k + 1] = s[4] * 255; R[k + 2] = (s[5] ?? 1) * 255; R[k + 3] = 255;
  }
  const k = normal * size / (metres * 1000) / 2;
  for (let y = 0, i = 0; y < size; y++) {
    const row = y * size, down = (y + 1) % size * size, up = (y + size - 1) % size * size;
    for (let x = 0; x < size; x++, i++) {
      const dx = (H[row + (x + 1) % size] - H[row + (x + size - 1) % size]) * k, dy = (H[down + x] - H[up + x]) * k, l = 127.5 / Math.sqrt(dx * dx + dy * dy + 1), q = i * 4;
      N[q] = 127.5 - dx * l; N[q + 1] = 127.5 + dy * l; N[q + 2] = 127.5 + l; N[q + 3] = 255;
    }
  }
  if (size <= 256) return [[size, C], [size, N], [size, R]];
  // How rough a spot is needs no more than half the resolution.
  const w = size / 2, S = new Uint8ClampedArray(w * w * 4);
  for (let y = 0, o = 0; y < w; y++) for (let x = 0; x < w; x++) for (let c = 0, i = (y * 2 * size + x * 2) * 4; c < 4; c++, i++, o++) S[o] = (R[i] + R[i + 4] + R[i + size * 4] + R[i + size * 4 + 4]) / 4;
  return [[size, C], [size, N], [w, S]];
}
