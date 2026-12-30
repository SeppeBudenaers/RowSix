// node public/library/check.mjs   reads every model, the level and the designs, and says what is wrong with them.
import fs from 'fs';
import { expand, defaults } from '../js/recipe.js';
import { read, step, input, missing } from '../js/rulebook.js';
import { wrong } from '../js/heavens.js';

const here = new URL('.', import.meta.url), list = d => fs.existsSync(new URL(d, here)) ? fs.readdirSync(new URL(d, here)) : [], load = f => JSON.parse(fs.readFileSync(new URL(f, here), 'utf8'));
const pictures = new Set(list('pictures/')), names = new Set(), models = {}; let bad = 0, items = 0;
const ZONES = ['lobby', 'imax', 'palace', 'starship', 'drivein', 'studio', 'surface'];
const CARS = ['comet', 'hauler', 'ranger', 'roadie', 'minnow', 'empty'];
const say = t => { bad++; console.log(t); };

for (const f of list('models/')) {
  const id = f.replace(/\.\w+$/, ''); names.add(id); if (!f.endsWith('.json')) continue;
  try {
    const m = models[id] = load('models/' + f);
    if (!m.name || !m.group || !['floor', 'wall', 'ceiling'].includes(m.on)) say(`${f}: needs name, group, and on: floor, wall or ceiling`);
    expand(m);
    for (const [k, o] of Object.entries(m.options || {})) for (const v of o.min !== undefined ? [o.min, o.max] : o.pick || []) expand(m, { [k]: v });
    for (const v of Object.values(defaults(m))) if (/\.(svg|png|jpg|webp)$/.test(v) && !pictures.has(v)) say(`${f}: there is no picture ${v}`);
  } catch (e) { say(`${f}: ${e.message}`); }
}
for (const f of ['level.json', ...list('designs/').map(f => 'designs/' + f)]) {
  if (!fs.existsSync(new URL(f, here))) continue;
  try {
    const seen = new Set();
    for (const i of load(f).items) {
      if (i.where !== undefined && (i.zone !== 'surface' || i.where !== '*' && !/^stop-[1245]$/.test(i.where) && !load(f).items.some(q => q.id === i.where && q.model === 'planet'))) say(`${f}: ${i.id}: where is ${i.where}, which is not * or a planet, or it is not in the zone surface`);
      items++; if (seen.has(i.id)) say(`${f}: two things are called ${i.id}`); seen.add(i.id); if (!/^[a-z0-9-]{1,40}$/.test(i.id)) say(`${f}: the id ${i.id} may only have a-z, 0-9 and -`); if (!ZONES.includes(i.zone)) say(`${f}: ${i.id} is in ${i.zone}, which is not one of ${ZONES.join(', ')}`); if (![i.at, i.turn].every(v => v?.length === 3 && v.every(Number.isFinite))) say(`${f}: ${i.id} needs at and turn, three numbers each`);
      if (i.set?.models !== undefined) for (const k of String(i.set.models).split(',')) if (!/^fixed-(drivein|outside)-car-\d+$/.test(i.id) && !/^fixed-(drivein|outside)-car-\d+$/.test(i.model) || !CARS.includes(k) && !(k === 'plain' && /fixed-outside-car/.test(i.id + i.model))) say(`${f}: ${i.id} cannot have ${k}; a parking place takes ${CARS.join(', ')}`);
      if (i.model === 'rule') {
        const all = load(f).items, near = k => all.some(q => q.id === k && q.zone === i.zone && q.model !== 'rule'); for (const [k, v] of Object.entries(i.set || {})) if (/^do/.test(k) && !step(v) || /^in\d/.test(k) && !input(v)) say(`${f}: ${i.id}: ${k} starts with something that does not exist: ${v}`);
        for (const m of missing(read(i), k => k.startsWith('fixed-') || near(k), k => all.some(q => q.id === k && q.model === 'rule' && q.zone === i.zone), k => /^[0-6]$/.test(k) || all.some(q => q.id === k && q.model === 'planet'))) say(`${f}: ${i.id}: ${m}`); continue;
      }
      if (['planet', 'sky', 'stops', 'screen'].includes(i.model)) { const all = load(f).items; for (const m of wrong(i, { models: m => names.has(m), pictures: p => pictures.has(p), codes: all.filter(q => q.model === 'planet' && q.id !== i.id).map(q => q.set?.code).filter(Boolean) })) say(`${f}: ${i.id}: ${m}`); if (i.model === 'sky' && i.set?.body && !['moon', 'sun', 'none'].includes(i.set.body) && !all.some(q => q.id === i.set.body && q.model === 'planet')) say(`${f}: ${i.id}: there is no planet ${i.set.body}`); continue; }
      if (/^fixed-/.test(i.id) || /^fixed-/.test(i.model)) for (const [k, v] of Object.entries(i.set || {})) if (/^m\d/.test(k) && !/^[a-z]+:[0-9a-f]{6}(:[0-9a-f.]+)?$/i.test(v)) say(`${f}: ${i.id}: ${k} is not a material: ${v}`);
      if (i.id.startsWith('fixed-')) continue;
      if (/^fixed-/.test(i.model)) continue;
      if (!names.has(i.model)) say(`${f}: ${i.id} uses ${i.model}, which is not in models`);
      if (models[i.model]) try { expand(models[i.model], i.set); } catch (e) { say(`${f}: ${i.id}: ${e.message}`); }
      if (i.set?.picture && !pictures.has(i.set.picture)) say(`${f}: ${i.id} uses a missing picture, ${i.set.picture}`);
      for (const k of Object.keys(i.set || {})) if (models[i.model] && !models[i.model].options?.[k]) say(`${f}: ${i.id} sets ${k}, which ${i.model} does not have`);
    }
  } catch (e) { say(`${f}: ${e.message}`); }
}
console.log(bad ? `${bad} to fix` : `All well: ${names.size} models, ${pictures.size} pictures, ${items} things placed`);
process.exit(bad ? 1 : 0);
