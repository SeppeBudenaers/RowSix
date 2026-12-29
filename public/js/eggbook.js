// The Eggs page of the level editor: your own Easter eggs as "when this happens, do that".
import { WHEN, JOIN, ORDER, WHO, MISS, WHAT, SOUNDS, MOST, INPUTS, TAKEN, read, write, fresh, newInput, groups, missing } from './rulebook.js';

const copy = v => JSON.parse(JSON.stringify(v));
export class Eggbook {
  constructor(e) { this.e = e; this.open = null; this.asking = null; }
  get level() { return this.e.level; } get ship() { return this.e.rooms.starship; }
  has(id) { return !!id && this.level.things.get(id)?.zone === this.e.zone; }
  name(id) { const i = this.e.item(id); return i ? this.level.nameOf(i) : id; }
  /** Asks for a thing: the next one you click, in the room or in the list, is it. */
  ask(done) { this.e.mason.stop(); this.e.cancel(); this.e.pick([]); this.asking = done; this.e.hint(); this.e.shelf(); }
  answer(id) { const done = this.asking; this.asking = null; this.e.hint(); done(id); }
  forget() { if (!this.asking) return false; this.asking = null; this.e.hint(); this.e.shelf(); return true; }
  save(change, name) { const i = this.level.items.get(this.open), r = read(i); change(r); const after = write(copy(i), r); if (JSON.stringify(after) !== JSON.stringify(i)) this.e.commit([{ before: copy(i), after }], null, false, name); else this.e.shelf(); }
  add() {
    const on = this.e.picked.find(id => this.has(id)) || '', i = { id: 'egg-' + this.e.newId(), model: 'rule', zone: this.e.zone, at: [0, 0, 0], turn: [0, 0, 0] }, r = { ...read(i), ins: [newInput('press', on)], steps: [fresh('hop', on), fresh('sound')] };
    this.open = i.id; this.e.commit([{ before: null, after: write(i, r) }], null, false, 'New Easter egg');
  }
  /** Listens to the keyboard and writes down what you press. */
  record(k, set) {
    const { make } = this.e, words = s => s.trim().split(/ +/).filter(Boolean).map(q => q.replace('arrow', '').split('+').map(c => c.length > 1 ? c[0].toUpperCase() + c.slice(1) : c.toUpperCase()).join(' + ')).join(', '), b = make('button', { type: 'button', className: 'thing', textContent: k.keys ? words(k.keys) : 'Record the keys', title: 'Click, press the keys, and click again. Keys you hold down together count as one.' });
    let got = null, down = new Set(), most = []; const end = () => { if (most.length) got.push(most.join('+')); most = []; }, name = e => e.key === ' ' ? 'space' : e.key.toLowerCase();
    const press = e => { e.preventDefault(); e.stopImmediatePropagation(); if (e.repeat) return; const c = name(e); if (c === 'escape') return stop(false); if (TAKEN.includes(c) || c === '+' || c === ':') return this.e.note(`${c.toUpperCase()} already does something else.`); if (!down.size) end(); down.add(c); if (!most.includes(c)) most.push(c); b.textContent = words([...got, most.join('+')].join(' ')) + ' … click when done'; }, lift = e => { e.stopImmediatePropagation(); down.delete(name(e)); };
    const stop = keep => { removeEventListener('keydown', press, true); removeEventListener('keyup', lift, true); removeEventListener('pointerdown', away, true); if (keep) end(); const all = keep ? got.join(' ') : ''; got = null; if (all && all !== k.keys) set(q => { q.keys = all.slice(0, 150); }, 'Recorded the keys'); else this.e.shelf(); }, away = e => { if (e.target !== b) stop(true); };
    b.onclick = () => { if (got) return stop(true); got = []; b.textContent = 'Press the keys, then click here'; b.blur(); addEventListener('keydown', press, true); addEventListener('keyup', lift, true); addEventListener('pointerdown', away, true); }; return b;
  }
  shelf() {
    const { make } = this.e, b = (t, act, more = {}) => make('button', { type: 'button', textContent: t, onclick: act, ...more }), quiet = t => make('p', { className: 'quiet', textContent: t });
    const mine = [...this.level.rules.values()].filter(r => r.zone === this.e.zone), r = mine.find(q => q.id === this.open), egg = id => mine.some(q => q.id === id);
    if (!r) {
      this.open = null; return [quiet('Your own Easter eggs in this room: when this happens, do that. Everybody in the room sees them, and everything goes back by itself. Only the ship stays where it flew.'), b('New Easter egg', () => this.add(), { className: 'main' }),
        ...mine.map(q => { const k = missing(q, id => this.has(id), egg, id => id in this.ship.places()), l = make('button', { type: 'button', className: 'design egg', onclick: () => { this.open = q.id; this.e.shelf(); } }, make('b', { textContent: q.name }), make('small', { textContent: q.off ? 'Off' : k.length ? `Not ready: ${k[0]}` : q.ins.length > 1 ? `${q.ins.length} linked inputs` : WHEN[q.ins[0].what].name + (this.has(q.on) ? `: ${this.name(q.on)}` : q.ins[0].word ? `: ${q.ins[0].word}` : '') })); return l; })];
    }
    const i = this.level.items.get(r.id), pick = (label, value, all, done) => { const s = make('select', { onchange: () => done(s.value) }, ...Object.entries(all).map(([v, t]) => make('option', { value: v, textContent: t, selected: v === value }))); s.ariaLabel = label; return s; };
    const field = (label, value, done, more) => { const number = typeof value === 'number', f = make('input', { type: number ? 'number' : 'text', value, ...more, onchange: () => { if (!number) return done(f.value.trim()); let v = parseFloat(f.value); if (!Number.isFinite(v)) return this.e.shelf(); if (f.min !== '') v = Math.max(+f.min, v); if (f.max !== '') v = Math.min(+f.max, v); done(v); } }); f.ariaLabel = label; return make('label', {}, make('small', { textContent: label }), f); };
    const thing = (id, done) => { const waits = this.asking?.of === done.of; return make('button', { type: 'button', className: 'thing', textContent: waits ? 'Now click a thing in the room' : this.has(id) ? this.name(id) : id ? 'It is gone. Choose another' : 'Choose a thing', title: 'Choose a thing in the room, or in the list on the right', onclick: () => { if (this.forget()) return; const ask = v => done(v); ask.of = done.of; this.ask(ask); } }); };
    const tag = (of, f) => Object.assign(f, { of }), wide = (...k) => { for (const e of k) e.classList.add('wide'); return k; };
    const linked = r.ins.length > 1, sets = groups(r.ins), inputs = r.ins.map((k, n) => {
      const w = WHEN[k.what], set = (change, name) => this.save(q => change(q.ins[n], q), name || 'Changed an input'), first = sets.some(g => g[0] === n), group = sets.find(g => g.includes(n)), box = make('div', { className: 'hole' }, make('b', { textContent: n ? 'And when' : 'When somebody' }));
      if (linked) box.append(b('Remove', () => this.save(q => { q.ins.splice(n, 1); }, 'Removed an input'), { ariaLabel: `Remove input ${n + 1}` })); else box.append(make('span'));
      if (n) box.append(...wide(pick(`Input ${n + 1}: how it is linked`, k.join, JOIN, v => set(q => { q.join = v; }))));
      box.append(...wide(pick(`Input ${n + 1}`, k.what, Object.fromEntries(Object.entries(WHEN).filter(([, q]) => !linked || !q.alone).map(([id, q]) => [id, q.name])), v => this.save(q => { const o = q.ins[n]; q.ins[n] = { ...newInput(v, o.thing || ''), join: o.join, limit: o.limit, people: o.people, leeway: o.leeway }; }, 'Changed an input'))));
      if (w.thing) box.append(...wide(thing(k.thing, tag('in' + n, v => this.save(q => { if (!q.ins[n].thing) for (const s of q.steps) if (WHAT[s.what].thing && !s.thing) s.thing = v; q.ins[n].thing = v; }, 'Chose what starts it')))));
      if (w.pick) box.append(...wide(pick('Snack', k.pick, w.pick, v => set(q => { q.pick = v; }))));
      if (k.what === 'code') box.append(...wide(field('The code (numbers)', k.code, v => set(q => { q.code = v.replace(/\D/g, '').slice(0, 10); }), { inputMode: 'numeric', maxLength: 10 }), quiet('On the telephone in the lobby, the star phone on Deck Nine, or a keypad from Models.')));
      else if (k.what === 'after') box.append(...wide(pick('After', k.after, { '': 'Choose one', ...Object.fromEntries(mine.filter(q => q.id !== r.id).map(q => [q.id, q.name])) }, v => set(q => { q.after = v; }))));
      else if (k.what === 'keys') box.append(...wide(this.record(k, set)), ...wide(k.thing ? b(`Only near: ${this.has(k.thing) ? this.name(k.thing) : 'something that is gone'}. Click for the whole room`, () => set(q => { q.thing = ''; }), { className: 'thing' }) : make('button', { type: 'button', className: 'thing', textContent: this.asking?.of === 'near' + n ? 'Now click a thing in the room' : 'Works in the whole room. Click to tie it to a thing', onclick: () => { if (this.forget()) return; this.ask(tag('near' + n, v => set(q => { q.thing = v; }))); } })));
      else if (w.text) box.append(...wide(field(w.text[1], k[w.text[0]], v => set(q => { q[w.text[0]] = v || w.text[2]; }), { maxLength: k.what === 'press' ? 60 : 160 })));
      if (w.n) box.append(field(w.n[1], k[w.n[0]], v => set(q => { q[w.n[0]] = v; }), { min: w.n[3], max: w.n[4], step: w.n[5] }));
      if (!w.alone) box.append(field('How many people', k.people, v => set(q => { q.people = Math.round(v); }), { min: 1, max: 20, step: 1 }));
      if (first && n) box.append(field('Within (s), 0 is no limit', k.limit, v => set(q => { q.limit = v; }), { min: 0, max: 86400, step: 1, title: 'Counted from the step before' }));
      if (first && (group.length > 1 || k.people > 1)) box.append(field('Leeway (s)', k.leeway, v => set(q => { q.leeway = v; }), { min: .1, max: 60, step: .1, title: 'How far apart in time still counts as together' })); return box;
    });
    const say = (title, key) => { const a = r[key], light = make('input', { type: 'checkbox', checked: a.light, onchange: () => this.save(q => { q[key].light = light.checked; }) }); return [...wide(make('b', { textContent: title })), ...wide(pick(title + ': sound', a.sound, { '': 'No sound', ...SOUNDS }, v => { this.e.sfx?.play(v); this.save(q => { q[key].sound = v; }); }), field(title + ': message', a.text, v => this.save(q => { q[key].text = v; }), { maxLength: 150 }), make('label', { className: 'tick' }, light, key === 'good' ? 'The light flares up' : 'The light dips'))]; };
    const chain = [make('div', { className: 'hole' }, ...(linked ? wide(pick('Order', r.order, ORDER, v => this.save(q => { q.order = v; })), pick('Who', r.who, WHO, v => this.save(q => { q.who = v; })), pick('When it goes wrong', r.miss, MISS, v => this.save(q => { q.miss = v; }))) : []), field('Works again after (s)', r.rest, v => this.save(q => { q.rest = v; }), { min: 0, max: 86400, step: 1, title: 'Counted from the end of everything below' }), ...(linked ? say('After a right step', 'good') : []), ...(linked || r.ins[0].what === 'code' ? say('When it is wrong', 'wrong') : []))];
    const steps = r.steps.map((s, n) => {
      const k = WHAT[s.what], set = change => this.save(q => change(q.steps[n], q)), box = make('div', { className: 'hole' }, make('b', { textContent: n ? 'And' : 'Then do' }), b('Remove', () => this.save(q => { q.steps.splice(n, 1); }, 'Removed a step'), { ariaLabel: `Remove step ${n + 1}` }), ...wide(pick(`Step ${n + 1}`, s.what, Object.fromEntries(Object.entries(WHAT).map(([id, w]) => [id, w.name])), v => this.save(q => { q.steps[n] = { ...fresh(v, s.thing || r.on), at: s.at }; }, 'Changed a step'))));
      if (k.thing) box.append(...wide(thing(s.thing, tag('do' + n, v => set(q => { q.thing = v; })))));
      if (k.pick) box.append(...wide(pick(k.name, s.pick, k.pick, v => { if (s.what === 'sound') this.e.sfx?.play(v); set(q => { q.pick = v; }); })));
      if (k.dest) box.append(...wide(pick('Planet', s.dest, { ...(this.ship.places()[s.dest] ? {} : { [s.dest]: 'It is gone. Choose another' }), ...this.ship.places() }, v => set(q => { q.dest = v; }))));
      if (k.text) box.append(...wide(field('Message', s.text, v => set(q => { q.text = v; }), { maxLength: 170 })));
      (k.n || []).forEach(([label, , min, max, step], a) => box.append(field(label, s.n[a], v => set(q => { q.n[a] = v; }), { min, max, step })));
      box.append(field('Starts after (s)', s.at, v => set(q => { q.at = v; }), { min: 0, max: 600, step: .5 })); if (k.long) box.append(field('Lasts (s)', s.long, v => set(q => { q.long = v; }), { min: .2, max: 600, step: .5 })); return box;
    });
    const todo = missing(r, id => this.has(id), egg, id => id in this.ship.places()), on = make('input', { type: 'checkbox', checked: !r.off, onchange: () => this.save(q => { q.off = !on.checked; }, on.checked ? 'Turned an egg on' : 'Turned an egg off') });
    return [make('div', { className: 'row' }, b('All eggs', () => { this.forget(); this.open = null; this.e.shelf(); }), b('Try it', () => this.e.own.trial(r.id), { className: 'main', title: 'Only you see it', disabled: !r.steps.length })),
      make('input', { className: 'title', value: r.name, maxLength: 40, ariaLabel: 'Name', onchange: e => { const v = e.target.value.trim(), after = copy(i); if (v) after.name = v; else delete after.name; this.e.commit([{ before: copy(i), after }], null, false, 'Named an egg'); } }),
      ...(todo.length ? [make('p', { className: 'quiet', role: 'status', textContent: `Not ready: ${todo.join('; ')}.` })] : []), ...inputs, ...(r.ins.length < INPUTS && !WHEN[r.ins[0].what].alone ? [b('Link another input', () => this.save(q => { q.ins.push(newInput('press')); }, 'Linked an input'))] : []), ...chain, ...steps, ...(r.steps.length < MOST ? [b('Add something', () => this.save(q => { q.steps.push(fresh('sound')); }, 'Added a step'))] : []),
      make('label', { className: 'tick' }, on, 'On'), b('Delete this egg', () => { this.open = null; this.e.commit([{ before: copy(i), after: null }], null, false, 'Deleted an egg'); })];
  }
}
