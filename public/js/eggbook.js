// The Eggs page of the level editor: your own Easter eggs as "when this happens, do that".
import { WHEN, ON, WHAT, MOST, read, write, fresh, missing } from './rulebook.js';

const copy = v => JSON.parse(JSON.stringify(v));
export class Eggbook {
  constructor(e) { this.e = e; this.open = null; this.asking = null; }
  get level() { return this.e.level; }
  has(id) { return !!id && this.level.things.get(id)?.zone === this.e.zone; }
  name(id) { const i = this.e.item(id); return i ? this.level.nameOf(i) : id; }
  /** Asks for a thing: the next one you click, in the room or in the list, is it. */
  ask(done) { this.e.mason.stop(); this.e.cancel(); this.e.pick([]); this.asking = done; this.e.hint(); this.e.shelf(); }
  answer(id) { const done = this.asking; this.asking = null; this.e.hint(); done(id); }
  forget() { if (!this.asking) return false; this.asking = null; this.e.hint(); this.e.shelf(); return true; }
  save(change, name) { const i = this.level.items.get(this.open), r = read(i); change(r); const after = write(copy(i), r); if (JSON.stringify(after) !== JSON.stringify(i)) this.e.commit([{ before: copy(i), after }], null, false, name); else this.e.shelf(); }
  add() {
    const on = this.e.picked.find(id => this.has(id)) || '', i = { id: 'egg-' + this.e.newId(), model: 'rule', zone: this.e.zone, at: [0, 0, 0], turn: [0, 0, 0] }, r = { ...read(i), on, steps: [fresh('hop', on), fresh('sound')] };
    this.open = i.id; this.e.commit([{ before: null, after: write(i, r) }], null, false, 'New Easter egg');
  }
  shelf() {
    const { make } = this.e, b = (t, act, more = {}) => make('button', { type: 'button', textContent: t, onclick: act, ...more }), quiet = t => make('p', { className: 'quiet', textContent: t });
    const mine = [...this.level.rules.values()].filter(r => r.zone === this.e.zone), r = mine.find(q => q.id === this.open), egg = id => mine.some(q => q.id === id);
    if (!r) {
      this.open = null; return [quiet('Your own Easter eggs in this room: when this happens, do that. Everybody in the room sees them, and everything goes back by itself.'), b('New Easter egg', () => this.add(), { className: 'main' }),
        ...mine.map(q => { const k = missing(q, id => this.has(id), egg), l = make('button', { type: 'button', className: 'design egg', onclick: () => { this.open = q.id; this.e.shelf(); } }, make('b', { textContent: q.name }), make('small', { textContent: q.off ? 'Off' : k.length ? `Not ready: ${k[0]}` : WHEN[q.when] + (this.has(q.on) && ON.has(q.when) ? `: ${this.name(q.on)}` : q.when === 'say' ? `: ${q.word}` : '') })); return l; })];
    }
    const i = this.level.items.get(r.id), pick = (label, value, all, done) => { const s = make('select', { onchange: () => done(s.value) }, ...Object.entries(all).map(([v, t]) => make('option', { value: v, textContent: t, selected: v === value }))); s.ariaLabel = label; return s; };
    const field = (label, value, done, more) => { const number = typeof value === 'number', f = make('input', { type: number ? 'number' : 'text', value, ...more, onchange: () => { if (!number) return done(f.value.trim()); let v = parseFloat(f.value); if (!Number.isFinite(v)) return this.e.shelf(); if (f.min !== '') v = Math.max(+f.min, v); if (f.max !== '') v = Math.min(+f.max, v); done(v); } }); f.ariaLabel = label; return make('label', {}, make('small', { textContent: label }), f); };
    const thing = (id, done) => { const waits = this.asking?.of === done.of; return make('button', { type: 'button', className: 'thing', textContent: waits ? 'Now click a thing in the room' : this.has(id) ? this.name(id) : id ? 'It is gone. Choose another' : 'Choose a thing', title: 'Choose a thing in the room, or in the list on the right', onclick: () => { if (this.forget()) return; const ask = v => done(v); ask.of = done.of; this.ask(ask); } }); };
    const tag = (of, f) => Object.assign(f, { of }), wide = (...k) => { for (const e of k) e.classList.add('wide'); return k; };
    const when = make('div', { className: 'hole' }, make('h3', { textContent: 'When' }), ...wide(pick('When', r.when, WHEN, v => this.save(q => { q.when = v; }, 'Changed when'))));
    if (ON.has(r.when)) when.append(...wide(thing(r.on, tag('on', v => this.save(q => { if (!q.on) for (const s of q.steps) if (WHAT[s.what].thing && !s.thing) s.thing = v; q.on = v; }, 'Chose what starts it')))));
    if (r.when === 'press') when.append(...wide(field('What F says', r.label, v => this.save(q => { q.label = v || 'Press it'; }), { maxLength: 60 })));
    if (r.when === 'say') when.append(...wide(field('The word, or more with commas', r.word, v => this.save(q => { q.word = v; }), { maxLength: 200 })));
    if (r.when === 'near') when.append(field('How close (m)', r.reach, v => this.save(q => { q.reach = v; }), { min: .3, max: 20, step: .1 }));
    if (r.when === 'time') when.append(field('About every (minutes)', r.every, v => this.save(q => { q.every = v; }), { min: 1, max: 1440, step: 1 }));
    if (r.when === 'after') when.append(...wide(pick('After', r.after, { '': 'Choose one', ...Object.fromEntries(mine.filter(q => q.id !== r.id).map(q => [q.id, q.name])) }, v => this.save(q => { q.after = v; }))));
    when.append(field('Then wait (seconds)', r.rest, v => this.save(q => { q.rest = v; }), { min: 0, max: 86400, step: 1, title: 'How long before it works again' }));
    const steps = r.steps.map((s, n) => {
      const k = WHAT[s.what], set = change => this.save(q => change(q.steps[n], q)), box = make('div', { className: 'hole' }, make('b', { textContent: n ? 'And' : 'Do' }), b('Remove', () => this.save(q => { q.steps.splice(n, 1); }, 'Removed a step'), { ariaLabel: `Remove step ${n + 1}` }), ...wide(pick(`Step ${n + 1}`, s.what, Object.fromEntries(Object.entries(WHAT).map(([id, w]) => [id, w.name])), v => this.save(q => { q.steps[n] = { ...fresh(v, s.thing || r.on), at: s.at }; }, 'Changed a step'))));
      if (k.thing) box.append(...wide(thing(s.thing, tag('do' + n, v => set(q => { q.thing = v; })))));
      if (k.pick) box.append(...wide(pick(k.name, s.pick, k.pick, v => { if (s.what === 'sound') this.e.sfx?.play(v); set(q => { q.pick = v; }); })));
      if (k.text) box.append(...wide(field('Message', s.text, v => set(q => { q.text = v; }), { maxLength: 170 })));
      (k.n || []).forEach(([label, , min, max, step], a) => box.append(field(label, s.n[a], v => set(q => { q.n[a] = v; }), { min, max, step })));
      box.append(field('Starts after (s)', s.at, v => set(q => { q.at = v; }), { min: 0, max: 600, step: .5 })); if (k.long) box.append(field('Lasts (s)', s.long, v => set(q => { q.long = v; }), { min: .2, max: 600, step: .5 })); return box;
    });
    const todo = missing(r, id => this.has(id), egg), on = make('input', { type: 'checkbox', checked: !r.off, onchange: () => this.save(q => { q.off = !on.checked; }, on.checked ? 'Turned an egg on' : 'Turned an egg off') });
    return [make('div', { className: 'row' }, b('All eggs', () => { this.forget(); this.open = null; this.e.shelf(); }), b('Try it', () => this.e.own.trial(r.id), { className: 'main', title: 'Only you see it', disabled: !r.steps.length })),
      make('input', { className: 'title', value: r.name, maxLength: 40, ariaLabel: 'Name', onchange: e => { const v = e.target.value.trim(), after = copy(i); if (v) after.name = v; else delete after.name; this.e.commit([{ before: copy(i), after }], null, false, 'Named an egg'); } }),
      ...(todo.length ? [make('p', { className: 'quiet', role: 'status', textContent: `Not ready: ${todo.join('; ')}.` })] : []), when, ...steps, ...(r.steps.length < MOST ? [b('Add something', () => this.save(q => { q.steps.push(fresh('sound')); }, 'Added a step'))] : []),
      make('label', { className: 'tick' }, on, 'On'), b('Delete this egg', () => { this.open = null; this.e.commit([{ before: copy(i), after: null }], null, false, 'Deleted an egg'); })];
  }
}
