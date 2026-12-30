// The Sky page of the level editor: your own planets for Deck Nine, and the sky at Starlite and outside the lobby.
import { PLANET, KINDS, SKY, SKIES, BODIES, PRESETS, STOPS, SECRET, STAR_CODE, planet, sky, stops, floats, wrong } from './heavens.js';

const copy = v => JSON.parse(JSON.stringify(v));
/** To begin with something nice. */
const WORLDS = {
  'Gas planet': ['Stormy', { ring: true, moons: 2 }], Moon: ['Dusty', { kind: 'rock', c1: '6e6a66', c2: 'a8a29a', c3: '3f3c3a', air: '20242c', size: .4 }], 'Water world': ['Splash', { kind: 'ocean', c1: '12509a', c2: '3a7a3c', c3: 'b09a5e', air: '5aa8ff', cloud: .55, lights: true, moons: 1, sky: '0a1840' }],
  'Ice planet': ['Brrr', { kind: 'ice', c1: '8fc4e0', c2: 'eef8ff', c3: '2f6ea8', air: '9adcff', ring: true, ringc: 'cfe8ff', sky: '0c2a4a' }], 'Lava planet': ['Ouch', { kind: 'lava', c1: '1c1210', c2: '3a2620', c3: 'ff5a14', air: 'ff5020', sky: '3a0c08' }],
  'Candy planet': ['Sugar Rush', { kind: 'swirl', c1: 'ff5aa8', c2: 'fff2f8', c3: '6ad8e8', air: 'ffa0d8', moons: 3, moonc: 'ffd24a', sky: '4a1450' }], Sun: ['Too Close', { kind: 'sun', c1: 'ffb03a', c2: 'ff5a14', c3: 'fff0b0', size: .7, sky: '3a1408' }],
};
const SHAPE = ['size', 'x', 'y', 'ring', 'ringc', 'moons', 'moonc', 'air', 'cloud', 'lights', 'sky', 'stars'], LOOK = ['top', 'glow', 'stars', 'clouds', 'cloudc', 'body', 'bodyc', 'size', 'round', 'high', 'aurora', 'auroc', 'shoot', 'picture', 'light', 'lightc'];

export class Skybook {
  constructor(e) { this.e = e; this.open = null; }
  get level() { return this.e.level; } get ship() { return this.e.rooms.starship; }
  planets() { return [...this.level.items.values()].filter(i => i.model === 'planet'); }
  /** The windows show the planet you are making, only to you, until you leave this page. */
  look() { const on = this.e.on && (this.e.tab === 'sky' || this.e.zone === 'surface') && (this.e.zone === 'starship' || this.e.zone === 'surface') && this.level.items.has(this.open); this.ship.preview(on ? this.open : undefined); }
  one(before, after, name) { this.e.commit([{ before, after }], null, false, name); }
  /** Changes one setting; what is as it always was is left out. */
  set(i, table, own, k, v, name) { const before = this.level.items.has(i.id) ? copy(i) : null, after = copy(i), set = { ...after.set, [k]: v }; if (v === (own[k] ?? table[k].is)) delete set[k]; if (Object.keys(set).length) after.set = set; else delete after.set; this.one(before, after, name); }
  add(kind) { const [name, set] = WORLDS[kind], names = this.planets().map(i => i.name), i = { id: 'planet-' + this.e.newId(), model: 'planet', zone: 'starship', at: [0, 0, 0], turn: [0, 0, 0], set }; let n = 1; i.name = name; while (names.includes(i.name)) i.name = `${name} ${++n}`; this.open = i.id; this.one(null, copy(i), `New planet`); this.window(); }
  /** Puts you in front of a window. */
  window() { if (this.e.zone !== 'starship') return; const e = this.e, g = this.ship.group; e.pos.copy(g.localToWorld(e.pos.clone().set(-this.ship.W / 2 + 3.6, 2.6 + this.ship.floor(-this.ship.W / 2 + 3.6, -9), -9))); e.yaw = g.rotation.y + Math.PI / 2; e.pitch = 0; e.moved = true; }
  up() { const e = this.e, z = e.zone, g = e.room.group, k = sky(this.item(z)), a = k.round * Math.PI / 180; e.pos.copy(g.localToWorld(e.pos.clone().set(0, z === 'lobby' ? 2.2 : 3, z === 'lobby' ? 5 : -14))); e.yaw = g.rotation.y - a; e.pitch = Math.min(1.2, Math.max(.1, k.high * Math.PI / 180 - .12)); e.moved = true; }
  item(zone) { return this.level.items.get('sky-' + zone) || { id: 'sky-' + zone, model: 'sky', zone, at: [0, 0, 0], turn: [0, 0, 0] }; }

  shelf() {
    const { make } = this.e, z = this.e.zone, b = (t, act, more = {}) => make('button', { type: 'button', textContent: t, onclick: act, ...more }), quiet = t => make('p', { className: 'quiet', textContent: t });
    this.look(); const out = z === 'starship' || z === 'surface' ? this.space(make, b, quiet) : SKIES[z] ? this.heaven(make, b, quiet) : [quiet('This room has no sky. These do:'), ...[['starship', 'Deck Nine: planets'], ['drivein', 'Starlite'], ['lobby', 'Outside the lobby']].map(([id, t]) => b(t, () => this.e.go(id), { className: 'design' }))]; this.look(); return out;
  }
  field(label, value, o, done) { const f = this.e.option(label, value, o, done); f.querySelector('input,select')?.setAttribute('aria-label', label); return f; }
  picture(label, value, done, none) { return this.field(label, value, { is: '', pick: [...(none ? [''] : []), ...this.level.lib.pictures], names: [...(none ? [none] : []), ...this.level.lib.pictures.map(n => n.replace(/\.\w+$/, '').replace(/-/g, ' '))] }, done); }

  space(make, b, quiet) {
    const mine = this.planets(), i = mine.find(q => q.id === this.open), others = mine.filter(q => q !== i).map(q => q.set?.code).filter(Boolean), about = { models: m => !!this.level.lib.models[m], pictures: n => this.level.lib.pictures.includes(n) };
    if (!i) {
      this.open = null; const line = this.level.items.get('stops'), off = stops(line), flip = k => { const s = new Set(off); if (!s.delete(k)) s.add(k); const i = { id: 'stops', model: 'stops', zone: 'starship', at: [0, 0, 0], turn: [0, 0, 0], set: { off: [...s].sort().join(',') } }; this.one(line ? copy(line) : null, s.size ? i : null, s.has(k) ? 'Skipped a stop' : 'A stop is back'); };
      return [quiet('Your own planets for Deck Nine. Everybody sees them through the windows, and an Easter egg can fly the ship there.'), make('b', { textContent: 'New planet' }), make('div', { className: 'quick' }, ...Object.keys(WORLDS).map(k => b(k, () => this.add(k)))),
        ...mine.map(q => { const p = planet(q), bad = wrong(q, { ...about, codes: mine.filter(o => o !== q).map(o => o.set?.code).filter(Boolean) }); return make('button', { type: 'button', className: 'design egg', onclick: () => { this.open = q.id; this.e.shelf(); this.window(); } }, make('b', { textContent: p.name }), make('small', { textContent: bad.length ? `Not ready: ${bad[0]}` : [p.round ? 'On the star chart' : 'Secret', p.code && `code ${p.code}`].filter(Boolean).join(', ') })); }),
        make('b', { textContent: 'The star chart stops at' }), ...STOPS.map((n, k) => k === SECRET ? null : make('label', { className: 'tick' }, make('input', { type: 'checkbox', checked: !off.has(k), onchange: () => flip(k) }), n)).filter(Boolean), quiet(`${STOPS[SECRET]} is only reached with the star code ${STAR_CODE}.`)];
    }
    const p = planet(i), set = (k, v, name) => this.set(i, PLANET, {}, k, v, name || `Changed ${p.name}`), f = k => this.field(PLANET[k].name, p[k], PLANET[k], v => set(k, v)), bad = wrong(i, { ...about, codes: others }), [kind, pic] = p.kind.split(':'), fl = floats(p.float), drift = (l, n = fl.n, where = fl.where) => set('float', l.length ? [where, n, l.join(',')].join(':').slice(0, 200) : '');
    const models = Object.keys(this.level.lib.models).filter(m => !/^drawn-|^stairs$|^wall$/.test(m) && !fl.list.includes(m)).map(m => [m, this.level.model(m).name]).sort((a, c) => a[1].localeCompare(c[1]));
    return [make('div', { className: 'row' }, b('All planets', () => { this.open = null; this.e.shelf(); }), ...(this.e.zone === 'starship' && this.ship.down?.() ? [b('Go down', () => { this.e.go('surface'); }, { title: 'Look at the ground' })] : []), b('Fly there now', () => { if (!this.ship.busy()) { this.open = null; this.e.shelf(); this.e.fly2(i.id); } }, { className: 'main', title: 'For everybody on board' })),
      make('input', { className: 'title', value: p.name, maxLength: 30, ariaLabel: 'Name', onchange: e => { const v = e.target.value.trim(); if (v) this.one(copy(i), { ...copy(i), name: v }, 'Named a planet'); else this.e.shelf(); } }), ...(bad.length ? [make('p', { className: 'quiet', role: 'status', textContent: `Not ready: ${bad.join('; ')}.` })] : []),
      f('line'), this.field(PLANET.kind.name, kind, { is: 'gas', pick: Object.keys(KINDS), names: Object.values(KINDS) }, v => set('kind', v === 'picture' ? `picture:${this.level.lib.pictures[0] || ''}` : v)), ...(kind === 'picture' ? [this.picture('Which picture', pic, v => set('kind', 'picture:' + v))] : ['c1', 'c2', 'c3'].map(f)),
      ...SHAPE.filter(k => !(k === 'ringc' && !p.ring || k === 'moonc' && !p.moons || k === 'lights' && kind === 'sun')).map(f),
      make('b', { textContent: PLANET.float.name }), ...fl.list.map(m => make('div', { className: 'row' }, make('span', { textContent: this.level.model(m)?.name || m }), b('Remove', () => drift(fl.list.filter(q => q !== m)), { ariaLabel: `Remove ${this.level.model(m)?.name || m}` }))),
      ...(fl.list.length < 5 ? [this.field('Add one', '', { is: '', pick: ['', ...models.map(m => m[0])], names: ['Choose a model', ...models.map(m => m[1])] }, v => v && drift([...fl.list, v]))] : []), ...(fl.list.length ? [this.field('How many', fl.n, { is: 6, min: 1, max: 24, step: 1 }, v => drift(fl.list, v)), this.field('Where', fl.where, { is: 'out', pick: ['out', 'in'], names: ['Outside the windows', 'Between the seats'] }, v => drift(fl.list, fl.n, v))] : []),
      make('b', { textContent: 'How you get there' }), f('round'), this.field(PLANET.code.name, p.code, PLANET.code, v => set('code', v.replace(/\D/g, '').slice(0, 4))), quiet('Dial the code on the star phone, then press the red button. Or let an Easter egg fly there: “Deck Nine flies to a planet”.'),
      b('Delete this planet', () => { this.open = null; this.one(copy(i), null, 'Deleted a planet'); })];
  }

  heaven(make, b, quiet) {
    const z = this.e.zone, own = SKIES[z].set, i = this.item(z), k = sky(i), there = this.level.items.has(i.id), worlds = this.planets(), set = (key, v) => this.set(i, SKY, own, key, v, `Changed the sky`);
    const preset = n => { const keep = Object.fromEntries(['round'].filter(q => i.set?.[q] !== undefined).map(q => [q, i.set[q]])), s = { ...keep, ...PRESETS[n] }; this.one(there ? copy(i) : null, Object.keys(s).length ? { ...copy(i), set: s } : null, `Sky: ${n}`); };
    const f = key => key === 'body' ? this.field(SKY.body.name, k.body, { is: 'moon', pick: [...Object.keys(BODIES), ...worlds.map(p => p.id)], names: [...Object.values(BODIES), ...worlds.map(p => p.name)] }, v => set('body', v)) : key === 'picture' ? this.picture(SKY.picture.name, k.picture, v => set('picture', v), 'None') : key === 'cloudc' ? this.field(SKY.cloudc.name, k.cloudc || '1c1822', { is: '000000' }, v => set('cloudc', v)) : this.field(SKY[key].name, k[key], SKY[key], v => set(key, v)), planetary = worlds.some(p => p.id === k.body);
    return [quiet(`The sky ${z === 'lobby' ? 'you see through the doors of the lobby' : 'over Starlite'}. Everybody sees it.`), make('div', { className: 'quick' }, ...Object.keys(PRESETS).map(n => b(n, () => preset(n)))), b('Look at it', () => this.up(), { className: 'main' }),
      ...LOOK.filter(q => !(q === 'auroc' && !k.aurora || q === 'cloudc' && !k.clouds || k.body === 'none' && ['bodyc', 'size', 'round', 'high'].includes(q) || planetary && q === 'bodyc')).map(f), ...(there ? [b('As it was at first', () => this.one(copy(i), null, 'The first sky'))] : [])];
  }
}
