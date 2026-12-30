// What there is to choose about a planet and about a sky. Both are one line in level.json: "model": "planet" (for Deck Nine),
// "model": "sky" (Starlite and outside the lobby) and "model": "stops" (which of the ship's own planets are in the round).
// No pictures here, so that check.mjs can read it too; globe.js draws them and skybook.js is their page in the editor.
export const STOPS = ['Ringside', 'Arrakis', 'Earth', 'Gargantua', 'Small moon', 'Binary sunset', 'Bathtub'], SECRET = 6, STAR_CODE = '3825', ID = 25;
export const KINDS = { gas: 'Gas, with stripes', rock: 'Rock, with craters', ocean: 'Seas and land', ice: 'Ice, with cracks', lava: 'Lava', sun: 'A sun', swirl: 'Candy swirl', picture: 'One of your pictures' };
/** Each: the name in the editor, and what it is when nobody chose. A colour is six digits. */
export const PLANET = {
  line: { name: 'Text under the name', is: '' }, kind: { name: 'What it is', is: 'gas' },
  c1: { name: 'Colour 1', is: 'b8652e' }, c2: { name: 'Colour 2', is: 'f2c690' }, c3: { name: 'Colour 3', is: '8c2f1c' },
  size: { name: 'Size', is: .52, min: .08, max: 1.4, step: .02 }, x: { name: 'Left or right', is: -1.15, min: -2.6, max: 2.6, step: .05 }, y: { name: 'Down or up', is: .12, min: -1.6, max: 1.6, step: .02 },
  ring: { name: 'A ring', is: false }, ringc: { name: 'Colour of the ring', is: 'e0c4a0' }, moons: { name: 'Moons', is: 0, min: 0, max: 4, step: 1 }, moonc: { name: 'Colour of the moons', is: 'c9c2b8' },
  air: { name: 'Glow around it', is: 'ff9a5a' }, cloud: { name: 'Clouds', is: 0, min: 0, max: 1, step: .05 }, lights: { name: 'Cities at night', is: false },
  sky: { name: 'Mist in space', is: '40205c' }, stars: { name: 'Stars', is: 1, min: 0, max: 3, step: .1 },
  round: { name: 'The star chart stops here', is: true }, code: { name: 'Star code (4 numbers)', is: '' }, float: { name: 'Things that float', is: '' },
};
export const BODIES = { moon: 'The moon', sun: 'A sun', none: 'Nothing' };
export const SKY = {
  top: { name: 'High up', is: '080d20' }, glow: { name: 'At the horizon', is: '3f2f45' }, stars: { name: 'Stars', is: 1, min: 0, max: 4, step: .1 }, clouds: { name: 'Clouds', is: .7, min: 0, max: 1, step: .05 }, cloudc: { name: 'Colour of the clouds', is: '' },
  body: { name: 'What hangs there', is: 'moon' }, bodyc: { name: 'Its colour', is: 'fffaf0' }, size: { name: 'Its size', is: 1, min: .3, max: 12, step: .1 }, round: { name: 'Direction (°)', is: 0, min: -180, max: 180, step: 1 }, high: { name: 'Height (°)', is: 38, min: -5, max: 90, step: 1 },
  aurora: { name: 'Northern lights', is: 0, min: 0, max: 1, step: .05 }, auroc: { name: 'Their colour', is: '3cff9a' }, shoot: { name: 'Shooting stars', is: 0, min: 0, max: 1, step: .05 }, light: { name: 'Light on the ground', is: 1, min: 0, max: 8, step: .1 }, lightc: { name: 'Colour of that light', is: '9db8ff' }, picture: { name: 'A picture all around', is: '' },
};
/** The two skies are not alike when nobody changed them. */
export const SKIES = { drivein: { name: 'Starlite', set: { round: -45, high: 39 } }, lobby: { name: 'Outside the lobby', set: { glow: '4a3c42', round: 167, high: 22 } } };
/** The film screen of a hall: how wide, how high its middle hangs, and how far it stands from the wall it hangs on. Room 5 has its own in `room`. */
export const HALLS = { imax: 'IMAX', palace: 'The Palace', starship: 'Deck Nine', drivein: 'Starlite', surface: 'The surface' };
export const screenOf = (first, set = {}) => { const n = (k, d, lo, hi) => Number.isFinite(+set[k]) && set[k] !== '' && set[k] !== undefined ? Math.min(hi, Math.max(lo, +set[k])) : d, w = n('w', first.w, 2, 40); return { w, h: w === first.w ? first.h : w * 9 / 16, y: n('y', first.y, -6, 20), z: first.z + n('out', 0, 0, 30) }; };
export const PRESETS = {
  Night: {}, Dusk: { top: '1a1c3c', glow: 'e0704a', stars: .4, cloudc: 'b0506a', light: 1.6, lightc: 'ffab7a' }, Dawn: { top: '35507a', glow: 'f0b48c', stars: .1, cloudc: 'e89a8c', body: 'sun', bodyc: 'ffd9a0', high: 6, light: 3, lightc: 'ffd0a0' },
  Day: { top: '2f6cb8', glow: 'a8cdea', stars: 0, cloudc: 'f2f6fa', body: 'sun', bodyc: 'fff4d8', high: 55, light: 6, lightc: 'fff2dc' }, 'Northern lights': { top: '050a18', glow: '14303a', stars: 1.6, clouds: .15, aurora: .8, shoot: .3, light: 1.4, lightc: '8cffc8' },
  Storm: { top: '0c0f14', glow: '2a3038', stars: 0, clouds: 1, cloudc: '1c2228', body: 'none', light: .6 }, 'Outer space': { top: '030208', glow: '1c0c30', stars: 3, clouds: .3, cloudc: '3a1450', size: 5, shoot: .5 }, 'Red planet': { top: '2a0f0a', glow: 'c8683a', stars: .5, clouds: .5, cloudc: '9a4a2a', bodyc: 'ffd0b0', light: 2, lightc: 'ff9a6a' },
};
const fits = (o, v) => typeof o.is === 'number' ? (Number.isFinite(+v) ? Math.min(o.max, Math.max(o.min, +v)) : o.is) : typeof o.is === 'boolean' ? !!v : /^[0-9a-f]{6}$/.test(o.is) ? /^[0-9a-f]{6}$/i.test(v) ? v : o.is : String(v);
export const fill = (table, set = {}, own = {}) => Object.fromEntries(Object.entries(table).map(([k, o]) => [k, fits(o, set[k] ?? own[k] ?? o.is)]));
/** "out:8:rug,disco-ball" is eight things, of these models, outside the windows; "in" is between the seats. */
export const floats = s => { const [where, n, ...l] = String(s || '').split(':'), list = l.join(':').split(',').filter(Boolean); return { where: where === 'in' ? 'in' : 'out', n: Math.min(24, Math.max(1, Math.round(+n) || 6)), list }; };
export const planet = i => ({ id: i.id, name: i.name || 'New planet', ...fill(PLANET, i.set) });
export const sky = i => fill(SKY, i?.set, SKIES[i.zone]?.set);
export const stops = i => new Set(String(i?.set?.off ?? '').split(',').filter(k => /^[0-5]$/.test(k)).map(Number));
/** What is wrong with one, in words. `codes` are those of the other planets. */
export function wrong(i, { models = () => true, pictures = () => true, codes = [] } = {}) {
  const out = [], table = { planet: PLANET, sky: SKY, stops: { off: 1 }, screen: { w: 1, y: 1, out: 1 } }[i.model]; for (const k of Object.keys(i.set || {})) if (!table[k]) out.push(`there is no setting ${k}`);
  if (i.model === 'sky') { if (!SKIES[i.zone]) out.push('only drivein and lobby have a sky'); else if (i.id !== 'sky-' + i.zone) out.push(`the id has to be sky-${i.zone}`); if (i.set?.picture && !pictures(i.set.picture)) out.push(`there is no picture ${i.set.picture}`); }
  if (i.model === 'screen' && (!HALLS[i.zone] || i.id !== 'screen-' + i.zone)) out.push('a screen is called screen-imax, screen-palace, screen-starship, screen-drivein or screen-surface');
  if (i.model === 'planet') { const p = planet(i); if (i.zone !== 'starship') out.push('a planet belongs to starship'); if (i.id.length > ID) out.push(`the id may have ${ID} letters at most`); if (/^\d+$/.test(i.id)) out.push('the id needs a letter'); if (p.code && !/^\d{4}$/.test(p.code)) out.push('a star code has 4 numbers'); if (p.code === STAR_CODE || p.code && codes.includes(p.code)) out.push(`the code ${p.code} is taken`); const [kind, pic] = p.kind.split(':'); if (!KINDS[kind]) out.push(`there is no kind ${kind}`); if (kind === 'picture' && !pictures(pic)) out.push(pic ? `there is no picture ${pic}` : 'choose the picture'); for (const m of floats(p.float).list) if (!models(m)) out.push(`there is no model ${m}`); }
  return out;
}
