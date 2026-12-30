// Your own Easter eggs: "when this happens, do that". One egg is one line in level.json, with "model": "rule". This file only
// knows how such a line reads; rules.js lets it happen and eggbook.js is its page in the editor. No pictures here, so
// check.mjs can use it too.
/** What can set an egg off. `thing`: with a thing in the room. One `alone` cannot be linked to others. The rest is what else it needs. */
export const WHEN = {
  press: { name: 'Presses F on a thing', thing: true, text: ['label', 'What F says', 'Press it'] },
  code: { name: 'Enters a code', thing: true, text: ['code', 'The code (numbers)', ''] },
  keys: { name: 'Presses keys on the keyboard', maybe: true, text: ['keys', 'The keys', ''] },
  sit: { name: 'Sits down on a thing', thing: true },
  near: { name: 'Comes close to a thing', thing: true, n: ['reach', 'How close (m)', 2, .3, 20, .1] },
  hold: { name: 'Holds a snack', pick: { popcorn: 'Popcorn', soda: 'A drink', shake: 'A milkshake', nachos: 'Nachos', sweets: 'Sweets', worm: 'The sandworm bucket' } },
  say: { name: 'Says a word in the chat', text: ['word', 'The word, or more with commas', ''] },
  time: { name: 'By itself, now and then', alone: true, n: ['every', 'About every (minutes)', 15, 1, 1440, 1] },
  after: { name: 'Another Easter egg is over', alone: true, text: ['after', 'After', ''] },
};
export const JOIN = { then: 'After that', with: 'Together with somebody else', also: 'Together, the same person may' };
export const ORDER = { row: 'In this order', any: 'In any order' }, WHO = { all: 'Everybody can help', one: 'One person does it all' }, MISS = { start: 'Back to the start', stay: 'Stay at that step' };
export const SOUNDS = { bell: 'Shop bell', chime: 'Chime', ring: 'Telephone', coin: 'Coin', award: 'Prize', pop: 'Pop', gulp: 'Gulp', quack: 'Duck', giggle: 'Giggle', moan: 'Ghost', fright: 'Fright', bot: 'Robot', cheer: 'Crowd', clap: 'Applause', creak: 'Creaking wood', door: 'Door', stone: 'Heavy stone', whoosh: 'Whoosh', splash: 'Splash', thud: 'Thud', snap: 'Snap of fingers', boom: 'Explosion', thunder: 'Thunder', power: 'Power up', warp: 'Warp', alarm: 'Alarm', horn: 'Horn' };
export const ROOMS = { lobby: 'Lobby', imax: 'IMAX', palace: 'The Palace', starship: 'Deck Nine', drivein: 'Starlite', studio: 'Room 5', surface: 'The planet where Deck Nine is' };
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
  fly: { name: 'Deck Nine flies to a planet', dest: true },
};
export const MOST = 8, INPUTS = 6, ID = 40, STAR = 'fixed-starship-phone', TAKEN = ['t', 'enter', 'l', 'escape', 'tab'];
const num = (v, d, lo = -1e9, hi = 1e9) => { const n = parseFloat(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };

/** "hop:0:2:my-chair:0.4" is what it does, after how many seconds, for how many, and then what it needs. */
export function step(s) {
  const [what, at, long, ...rest] = String(s).split(':'), k = WHAT[what]; if (!k) return null; const out = { what, at: num(at, 0, 0, 600), long: k.long ? num(long, k.long, .2, 600) : 0 };
  if (k.thing) out.thing = rest.shift() || ''; if (k.pick) out.pick = Object.hasOwn(k.pick, rest[0]) ? rest[0] : Object.keys(k.pick)[0]; if (k.dest) out.dest = /^[a-z0-9-]{1,25}$/.test(rest[0] || '') ? rest[0] : '0'; if (k.text) out.text = rest.join(':'); if (k.n) out.n = k.n.map(([, d, lo, hi], i) => num(rest[i], d, lo, hi)); return out;
}
export const line = s => { const k = WHAT[s.what]; return [s.what, s.at || 0, k.long ? s.long : 0, ...(k.thing ? [s.thing || ''] : []), ...(k.pick ? [s.pick] : []), ...(k.dest ? [s.dest] : []), ...(k.text ? [s.text || ''] : []), ...(k.n ? s.n : [])].join(':').slice(0, 200); };
/** A new step with its normal numbers. */
export const fresh = (what, thing = '') => step([what, 0, '', ...(WHAT[what].thing ? [thing] : [])].join(':'));

/** "press:then:0:1:1.5:my-button:Press it" is one input: how it joins the one before, within how many seconds (0 is no limit),
 *  how many people, the leeway in seconds, and then what it needs. */
export function input(s) {
  const [what, join, limit, people, leeway, ...rest] = String(s).split(':'), k = WHEN[what]; if (!k) return null;
  const out = { what, join: JOIN[join] ? join : 'then', limit: num(limit, 0, 0, 86400), people: Math.round(num(people, 1, 1, 20)), leeway: num(leeway, 1.5, .1, 60) }; if (k.thing || k.maybe) out.thing = rest.shift() || '';
  if (k.pick) out.pick = Object.hasOwn(k.pick, rest[0]) ? rest[0] : Object.keys(k.pick)[0]; if (k.n) out[k.n[0]] = num(rest[0], k.n[2], k.n[3], k.n[4]); if (k.text) out[k.text[0]] = rest.join(':') || k.text[2]; return out;
}
export const link = i => { const k = WHEN[i.what]; return [i.what, i.join, i.limit, i.people, i.leeway, ...(k.thing || k.maybe ? [i.thing || ''] : []), ...(k.pick ? [i.pick] : []), ...(k.n ? [i[k.n[0]]] : []), ...(k.text ? [i[k.text[0]] || ''] : [])].join(':').slice(0, 200); };
export const newInput = (what, thing = '') => input([what, '', '', '', '', ...(WHEN[what].thing ? [thing] : [])].join(':'));
/** Inputs that belong together, as lists of their numbers. */
export const groups = ins => ins.reduce((l, i, n) => { if (n && i.join !== 'then') l.at(-1).push(n); else l.push([n]); return l; }, []);
const answer = (s, sound, light) => { const [a, b, ...c] = String(s ?? '').split(':'); return { sound: a === '' && s !== undefined ? '' : SOUNDS[a] ? a : sound, light: b === undefined ? light : b === '1', text: c.join(':') }; };

/** An egg as rules.js uses it. */
export function read(i) {
  const s = i.set || {}, list = (key, f) => Object.keys(s).filter(k => new RegExp(`^${key}\\d+$`).test(k)).sort((a, b) => a.slice(2) - b.slice(2)).map(k => f(s[k])).filter(Boolean), steps = list('do', step); let ins = list('in', input);
  // Eggs from before there were chains had one `when`.
  if (!ins.length) { const w = WHEN[s.when] ? s.when : 'press', k = WHEN[w], one = newInput(w, String(s.on || '')); if (k.text && s[k.text[0]] !== undefined) one[k.text[0]] = String(s[k.text[0]]); if (k.n) one[k.n[0]] = num(s[k.n[0]], k.n[2], k.n[3], k.n[4]); ins = [one]; }
  ins[0].join = 'then'; const [order, who, miss] = String(s.chain || '').split(':');
  return { id: i.id, zone: i.zone, name: i.name || 'Easter egg', off: !!s.off, old: !list('in', input).length, ins, order: ORDER[order] ? order : 'row', who: WHO[who] ? who : 'all', miss: MISS[miss] ? miss : 'start', good: answer(s.good, 'chime', true), wrong: answer(s.wrong, 'thud', true), on: ins.find(k => k.thing)?.thing || '', rest: num(s.rest, 5, 0, 86400), steps, long: Math.max(.1, ...steps.map(k => k.at + k.long)) };
}
/** Back to a line for level.json. */
export function write(i, r) {
  const set = {}, tell = a => [a.sound, +a.light, a.text].join(':').slice(0, 200); r.ins.slice(0, INPUTS).forEach((k, n) => { set['in' + (n + 1)] = link(k); });
  if (r.ins.length > 1) set.chain = [r.order, r.who, r.miss].join(':'); if (r.ins.length > 1 || r.ins[0].what === 'code') Object.assign(set, { good: tell(r.good), wrong: tell(r.wrong) }); if (r.off) set.off = true; set.rest = r.rest;
  r.steps.slice(0, MOST).forEach((s, k) => { set['do' + (k + 1)] = line(s); }); return { ...i, set };
}
const plain = s => ` ${s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `;
/** Whether one of the words (split by commas) is said, as a whole word. */
export const said = (words, text) => { const t = plain(text); return words.split(',').map(plain).some(w => w.trim() && t.includes(w)); };
/** What still has to be filled in, in words. `has(id)` says whether a thing is there, `egg(id)` whether an egg is, `planet(id)` whether Deck Nine can fly there. */
export function missing(r, has, egg, planet = () => true) {
  const out = []; r.ins.forEach((k, n) => {
    const w = WHEN[k.what], at = r.ins.length > 1 ? `input ${n + 1}: ` : ''; if ((w.thing || k.thing) && !has(k.thing)) out.push(at + (k.thing ? `${k.thing} is not in this room` : 'choose the thing')); if (w.alone && r.ins.length > 1) out.push(`${at}this one cannot be linked to others`);
    if (k.what === 'code' && !(k.thing === STAR ? /^\d{4}$/ : /^\d{1,10}$/).test(k.code)) out.push(at + (k.thing === STAR ? 'the star phone takes 4 numbers' : 'fill in a code of 1 to 10 numbers')); if (k.what === 'keys' && !k.keys.trim()) out.push(at + 'record the keys');
    const no = k.what === 'keys' && k.keys.split(/[ +]/).find(q => TAKEN.includes(q)); if (no) out.push(`${at}the key ${no} already does something else`); if (k.what === 'say' && !plain(k.word).trim()) out.push(at + 'fill in the word'); if (k.what === 'after' && (!egg(k.after) || k.after === r.id)) out.push('choose the other Easter egg');
    if (r.who === 'one' && r.ins.length > 1 && (k.join === 'with' || k.people > 1)) out.push(at + 'one person does it all, so nobody can do it together');
  });
  if (!r.steps.length) out.push('nothing happens yet'); r.steps.forEach((s, k) => { if (WHAT[s.what].thing && !has(s.thing)) out.push(`step ${k + 1}: ${s.thing ? s.thing + ' is not in this room' : 'choose the thing'}`); if (WHAT[s.what].dest && !planet(s.dest)) out.push(`step ${k + 1}: that planet is gone, choose another`); if (WHAT[s.what].text && !s.text.trim()) out.push(`step ${k + 1}: fill in the message`); }); return out;
}
