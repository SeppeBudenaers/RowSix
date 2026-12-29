// Models as small text files: what is in public/library/models/*.json. This part knows nothing of three.js, so that
// public/library/check.mjs can read every file without a browser. How to write one: public/library/README.md.
import { holes, outline, cuts } from './plan.js';

/** Sums in a model: numbers, names, + - * / % ( ) and < > ==, and sin, cos (degrees) and floor. Never runs code. */
export function sum(text, vars) {
  const parts = String(text).match(/\d*\.?\d+|[a-zA-Z_]\w*|==|\S/g) || []; let i = 0;
  const atom = () => {
    const t = parts[i++]; if (t === undefined) throw new Error(`"${text}" stops too early`);
    if (t === '-') return -atom();
    if (t === '(') { const v = low(); if (parts[i++] !== ')') throw new Error(`"${text}" misses a )`); return v; }
    if (/^[\d.]/.test(t)) return +t;
    if (/^[a-zA-Z_]/.test(t)) {
      if (['sin', 'cos', 'floor'].includes(t) && parts[i] === '(') { const v = atom(); return t === 'floor' ? Math.floor(v) : Math[t](v * Math.PI / 180); }
      if (!Object.hasOwn(vars, t)) throw new Error(`"${t}" in "${text}" is not known here`);
      return +vars[t];
    }
    throw new Error(`"${t}" in "${text}" does not belong there`);
  };
  const high = () => { let v = atom(); while (['*', '/', '%'].includes(parts[i])) { const o = parts[i++], w = atom(); v = o === '*' ? v * w : o === '/' ? v / w : v % w; } return v; };
  const mid = () => { let v = high(); while (parts[i] === '+' || parts[i] === '-') v = parts[i++] === '+' ? v + high() : v - high(); return v; };
  const low = () => { const v = mid(), o = parts[i]; if (!['<', '>', '=='].includes(o)) return v; i++; const w = mid(); return +(o === '<' ? v < w : o === '>' ? v > w : Math.abs(v - w) < 1e-9); };
  const v = low();
  if (i < parts.length) throw new Error(`"${parts[i]}" in "${text}" does not belong there`);
  if (!Number.isFinite(v)) throw new Error(`"${text}" is not a number`);
  return v;
}

export const MATERIALS = ['paint', 'gloss', 'matte', 'glow', 'glass', 'metal', 'wood', 'slats', 'velvet', 'upholstery', 'leather', 'carpet', 'plaster', 'concrete', 'tile', 'fabric', 'damask', 'hull', 'grass'];
/** The values every part needs, in order. m and n are materials, p a list of points, t and s texts, c and e colours. */
export const PARTS = {
  box: 'm w h d x y z', cyl: 'm top bottom h x y z', ball: 'm r x y z', cushion: 'm w h d x y z', ring: 'm R r x y z',
  lathe: 'm p x y z', tube: 'm r p', slab: 'm depth p x y z', picture: 't w h x y z', text: 't w h x y z',
  lamp: 'c power x y z', dial: 'x y z', halo: 'c size x y z', chair: 't m x y z', seat: 'x y z', solid: 'w h d x y z', floor: 'w h d x y z',
  wall: 'm n w h d t c e x y z', plate: 'm n w d h t s x y z',
};
const MOST = 4000;

/** What the settings of a model are when nobody changed them. */
export const defaults = model => Object.fromEntries(Object.entries(model.options || {}).map(([k, o]) => [k, o.is]));

/** Writes a model out as plain parts: [{ part, a: {name: value}, o: {...}, spin }]. */
export function expand(model, set = {}) {
  const chosen = { ...defaults(model), ...set }, out = [];
  for (const [k, o] of Object.entries(model.options || {})) {
    if (typeof o.is === 'number') { let v = +chosen[k]; if (!Number.isFinite(v)) v = o.is; v = Math.min(o.max ?? 1e4, Math.max(o.min ?? -1e4, v)); chosen[k] = o.step >= 1 ? Math.round(v) : v; }
    else if (typeof o.is === 'boolean') chosen[k] = +!!chosen[k];
  }
  const words = (s, vars) => String(s).replace(/\$(\w+)/g, (_, k) => { if (!Object.hasOwn(vars, k)) throw new Error(`$${k} is not an option`); return vars[k]; });
  const num = (v, vars) => { if (typeof v === 'number' && Number.isFinite(v)) return v; if (typeof v === 'string') return sum(v, vars); throw new Error(`${JSON.stringify(v)} should be a number`); };
  const deep = (v, vars) => Array.isArray(v) ? v.map(k => deep(k, vars)) : num(v, vars);
  const extras = (o, vars) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Array.isArray(v) ? deep(v, vars) : typeof v !== 'string' ? v : v[0] === '=' ? num(v.slice(1), vars) : words(v, vars)]));
  const one = (p, vars, spin) => {
    const [kind, ...r] = p;
    if (kind === 'repeat') { const n = num(r[0], vars); if (n > 400) throw new Error('repeats too often'); for (let i = 0; i < n; i++) walk(r[2], { ...vars, [r[1]]: i }, spin); return; }
    if (kind === 'let') return walk(r[2], { ...vars, [r[0]]: num(r[1], vars) }, spin);
    if (kind === 'if') { if (num(r[0], vars)) walk(r[1], vars, spin); else if (r[2]) walk(r[2], vars, spin); return; }
    if (kind === 'spin') return walk(r[1], vars, num(r[0], vars));
    if (!Object.hasOwn(PARTS, kind)) throw new Error('there is no such part');
    const want = PARTS[kind].split(' '), last = r.at(-1), o = last && typeof last === 'object' && !Array.isArray(last) ? r.pop() : {}, a = {};
    if (r.length !== want.length) throw new Error(`needs ${want.length} values (${want.join(' ')}), got ${r.length}`);
    want.forEach((w, i) => { a[w] = 'mntsce'.includes(w) ? words(r[i], vars) : w === 'p' ? deep(r[i], vars) : num(r[i], vars); });
    for (const k of ['m', 'n']) if (k in a && !MATERIALS.includes(a[k].split(':')[0])) throw new Error(`there is no material called "${a[k]}"`);
    if (kind === 'wall') holes(a.t); if (kind === 'plate') { outline(a.t, a.w, a.d); cuts(a.s); }
    out.push({ part: kind, a, o: extras(o, vars), spin });
    if (out.length > MOST) throw new Error(`more than ${MOST} parts`);
  };
  const walk = (list, vars, spin) => {
    if (!Array.isArray(list)) throw new Error('parts should be a list');
    for (const p of list) try { one(p, vars, spin); } catch (e) { throw e.told ? e : Object.assign(new Error(`${Array.isArray(p) ? JSON.stringify(p).slice(0, 70) : p}: ${e.message}`), { told: true }); }
  };
  walk(model.parts, chosen, 0); return out;
}
