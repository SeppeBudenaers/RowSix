// Your own Easter eggs: "when this happens, do that". One egg is one line in level.json, with "model": "rule". This file only
// knows how such a line reads; rules.js lets it happen and eggbook.js is its page in the editor. No pictures here, so
// check.mjs can use it too.
export const WHEN = { press: 'Somebody presses F on it', near: 'Somebody comes close to it', sit: 'Somebody sits down on it', say: 'Somebody says a word in the chat', time: 'By itself, now and then', after: 'Another Easter egg is over' };
export const ON = new Set(['press', 'near', 'sit']);
export const SOUNDS = { bell: 'Shop bell', chime: 'Chime', ring: 'Telephone', coin: 'Coin', award: 'Prize', pop: 'Pop', gulp: 'Gulp', quack: 'Duck', giggle: 'Giggle', moan: 'Ghost', fright: 'Fright', bot: 'Robot', cheer: 'Crowd', clap: 'Applause', creak: 'Creaking wood', door: 'Door', stone: 'Heavy stone', whoosh: 'Whoosh', splash: 'Splash', thud: 'Thud', snap: 'Snap of fingers', boom: 'Explosion', thunder: 'Thunder', power: 'Power up', warp: 'Warp', alarm: 'Alarm', horn: 'Horn' };
export const ROOMS = { lobby: 'Lobby', imax: 'IMAX', palace: 'The Palace', starship: 'Deck Nine', drivein: 'Starlite', studio: 'Room 5' };
/** What can happen. `thing`: to something in the room. `n`: numbers, each [name, normal, least, most, step]. `long`: how long it normally lasts; without it, it happens once. */
export const WHAT = {
  hop: { name: 'It hops', thing: true, long: 2, n: [['Height (m)', .4, .02, 5, .05]] },
  spin: { name: 'It spins', thing: true, long: 3, n: [['Turns', 2, -50, 50, 1]] },
  shake: { name: 'It shakes', thing: true, long: 2, n: [['How far (cm)', 3, .5, 50, .5]] },
  move: { name: 'It slides away and comes back', thing: true, long: 8, n: [['X (m)', 1, -40, 40, .1], ['Up (m)', 0, -10, 20, .1], ['Z (m)', 0, -40, 40, .1], ['Turn (°)', 0, -360, 360, 5]] },
  size: { name: 'It grows or shrinks', thing: true, long: 6, n: [['Times as large', 2, .05, 10, .05]] },
  hide: { name: 'It disappears for a while', thing: true, long: 10 },
  show: { name: 'It appears (hidden until then)', thing: true, long: 15 },
  sound: { name: 'You hear a sound', pick: SOUNDS },
  say: { name: 'Everybody reads a message', text: true },
  dark: { name: 'The light goes down', long: 6, n: [['Light left (%)', 15, 0, 100, 5]] },
  corn: { name: 'It rains popcorn', long: 5 },
  go: { name: 'Takes that person to another room', pick: ROOMS },
};
export const MOST = 8, ID = 26;
const num = (v, d, lo = -1e9, hi = 1e9) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

/** "hop:0:2:my-chair:0.4" is what it does, after how many seconds, for how many, and then what it needs. */
export function step(s) {
  const [what, at, long, ...rest] = String(s).split(':'), k = WHAT[what]; if (!k) return null; const out = { what, at: num(at, 0, 0, 600), long: k.long ? num(long, k.long, .2, 600) : 0 };
  if (k.thing) out.thing = rest.shift() || ''; if (k.pick) out.pick = Object.hasOwn(k.pick, rest[0]) ? rest[0] : Object.keys(k.pick)[0]; if (k.text) out.text = rest.join(':'); if (k.n) out.n = k.n.map(([, d, lo, hi], i) => num(rest[i], d, lo, hi)); return out;
}
export const line = s => { const k = WHAT[s.what]; return [s.what, s.at || 0, k.long ? s.long : 0, ...(k.thing ? [s.thing || ''] : []), ...(k.pick ? [s.pick] : []), ...(k.text ? [s.text || ''] : []), ...(k.n ? s.n : [])].join(':').slice(0, 200); };
/** A new step with its normal numbers. */
export const fresh = (what, thing = '') => step([what, 0, '', ...(WHAT[what].thing ? [thing] : [])].join(':'));

/** An egg as rules.js uses it. */
export function read(i) {
  const s = i.set || {}, steps = Object.keys(s).filter(k => /^do\d+$/.test(k)).sort((a, b) => a.slice(2) - b.slice(2)).map(k => step(s[k])).filter(Boolean);
  return { id: i.id, zone: i.zone, name: i.name || 'Easter egg', off: !!s.off, when: WHEN[s.when] ? s.when : 'press', on: String(s.on || ''), label: String(s.label || 'Press it'), word: String(s.word || ''), reach: num(s.reach, 2, .3, 20), every: num(s.every, 15, 1, 1440), after: String(s.after || ''), rest: num(s.rest, 5, 0, 86400), steps, long: Math.max(.1, ...steps.map(k => k.at + k.long)) };
}
/** Back to a line for level.json. */
export function write(i, r) {
  const set = { when: r.when }; if (r.off) set.off = true; if (ON.has(r.when)) set.on = r.on; if (r.when === 'press') set.label = r.label; if (r.when === 'say') set.word = r.word; if (r.when === 'near') set.reach = r.reach; if (r.when === 'time') set.every = r.every; if (r.when === 'after') set.after = r.after; set.rest = r.rest;
  r.steps.slice(0, MOST).forEach((s, k) => { set['do' + (k + 1)] = line(s); }); return { ...i, set };
}
const plain = s => ` ${s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Whether one of the words (split by commas) is said, as a whole word. */
export const said = (words, text) => { const t = plain(text); return words.split(',').map(plain).some(w => w.trim() && t.includes(w)); };
/** What still has to be filled in, in words. `has(id)` says whether a thing is there, `egg(id)` whether an egg is. */
export function missing(r, has, egg) {
  const out = []; if (r.id.length > ID) out.push(`the id may have ${ID} letters at most`);
  if (ON.has(r.when) && !has(r.on)) out.push(r.on ? `${r.on} is not in this room` : 'choose what starts it'); if (r.when === 'say' && !plain(r.word).trim()) out.push('fill in the word'); if (r.when === 'after' && (!egg(r.after) || r.after === r.id)) out.push('choose the other Easter egg');
  if (!r.steps.length) out.push('nothing happens yet'); r.steps.forEach((s, k) => { if (WHAT[s.what].thing && !has(s.thing)) out.push(`step ${k + 1}: ${s.thing ? s.thing + ' is not in this room' : 'choose the thing'}`); if (WHAT[s.what].text && !s.text.trim()) out.push(`step ${k + 1}: fill in the message`); }); return out;
}
