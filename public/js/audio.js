// Every sound besides the film itself, synthesised on the spot. Only the car horns and the cheering crowd are recordings.
let ac, master, noise;
const loops = {};

export function startAudio() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  for (const model in VOICES) tape(model); record('crowd');
  // Projector: a filtered whir chopped 24 times a second.
  loops.projector = loop([['bandpass', 1500, 1.2]], 24, 0.75);
  loops.lobby = loop([['lowpass', 420, 0.4], ['highpass', 110, 0.3]], 0.23, 0.35);
  loops.imax = loop([['lowpass', 130, 0.7]], 0.07, 0.25);
  loops.starship = loop([['lowpass', 95, 2]], 0.4, 0.2);
  loops.drivein = loop([['bandpass', 4300, 22]], 15, 0.95);
  loops.palace = loop([['lowpass', 180, 0.5]], 0.1, 0.2);
}

function loop(filters, rate, depth) {
  const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
  let node = src;
  for (const [type, f, q] of filters) {
    const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q;
    node.connect(b); node = b;
  }
  const trem = ac.createGain(), lfo = ac.createOscillator(), lg = ac.createGain(), out = ac.createGain();
  trem.gain.value = 1 - depth / 2; lfo.frequency.value = rate; lg.gain.value = depth / 2;
  lfo.connect(lg).connect(trem.gain); lfo.start();
  out.gain.value = 0;
  node.connect(trem).connect(out).connect(master); src.start();
  return out.gain;
}

export function setLevel(v) { if (master) master.gain.value = v; }

export function ambience(levels) {
  if (ac) for (const k in loops) loops[k].setTargetAtTime(levels[k] || 0, ac.currentTime, 0.4);
}

function hiss(dur, vol, type, f0, f1 = f0, q = 1, delay = 0) {
  const t = ac.currentTime + delay, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; b.type = type; b.Q.value = q;
  b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(.01, dur / 4)); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  s.connect(b).connect(g).connect(master); s.start(t, Math.random() * 2, dur + .05);
}
/** Noise that holds on before it fades. */
function breath(dur, vol, f0, f1, q) {
  const t = ac.currentTime, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q;
  b.frequency.setValueAtTime(f0, t); b.frequency.linearRampToValueAtTime(f1, t + dur * .25); b.frequency.linearRampToValueAtTime(f0 * .92, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .06); g.gain.linearRampToValueAtTime(vol * .8, t + dur * .65); g.gain.linearRampToValueAtTime(0, t + dur);
  s.connect(b).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + .02);
}
function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
}

/** Real car horns, recorded in the street (public/sounds/README.md says by whom). In every file: the horn, then its echo.
 *  Here: where the part that can go round starts and ends, and where the echo starts, in seconds. */
const VOICES = {
  comet: [0.37, 1.59888, 1.59888], // two big discs, low
  hauler: [0.42, 1.58697, 1.58697], // a truck: far below the rest, and rough
  ranger: [0.10509, 0.2225, 0.2225], // an ordinary family car
  roadie: [0.32, 0.96284, 0.96284], // one deep horn behind a flat face
  minnow: [0.42, 0.90597, 0.90597], // sharp and bright
  overtime: [0.37, 0.92966, 0.92966], // a car horn with something much bigger under it
}, taped = {}, HORN = .9;
const tape = async model => { try { const r = await fetch(`/sounds/horn-${model}.wav`); if (r.ok) taped[model] = await ac.decodeAudioData(await r.arrayBuffer()); } catch { /* then this car has no horn today */ } };
/** Which horn sounds like which model; filled in where the cars are parked. */
export const voiceOf = {};
/** Starts a car horn that sounds for this many seconds. Call what comes back to make it end earlier or later. */
function blast(seconds, model) {
  if (!VOICES[model]) model = 'comet'; if (!taped[model]) return null;
  const [from, to, echo] = VOICES[model], t = ac.currentTime, buffer = taped[model], body = ac.createBufferSource(), out = ac.createGain(); let tail;
  body.buffer = buffer; body.loop = true; body.loopStart = from; body.loopEnd = to; out.gain.value = HORN; body.connect(out).connect(master); body.start(t);
  const last = s => {
    const end = Math.max(ac.currentTime + .005, t + .16, ac.currentTime + s); tail?.disconnect();
    out.gain.cancelScheduledValues(0); out.gain.setValueAtTime(HORN, end); out.gain.linearRampToValueAtTime(0, end + .02); body.stop(end + .03);
    const g = ac.createGain(); tail = ac.createBufferSource(); tail.buffer = buffer; g.gain.setValueAtTime(0, end); g.gain.linearRampToValueAtTime(HORN, end + .02); tail.connect(g).connect(master); tail.start(end, echo);
    return end;
  };
  last(seconds); return last;
}
/** Two blades of light that hit each other: a crack, then a hard electric buzz that spits and dies away. No two sound the same. */
let bite;
function clash() {
  const t = ac.currentTime, long = .62 + Math.random() * .25, f = 82 + Math.random() * 26, out = ac.createGain(), body = ac.createGain(), spit = ac.createGain(), hard = ac.createWaveShaper(), high = ac.createBiquadFilter(), voice = ac.createBiquadFilter();
  bite ??= Float32Array.from({ length: 1024 }, (_, i) => Math.tanh((i / 511.5 - 1) * 7)); hard.curve = bite; high.type = 'highpass'; high.frequency.value = 150; voice.type = 'peaking'; voice.Q.value = 1.4; voice.gain.value = 13; voice.frequency.setValueAtTime(2900, t); voice.frequency.exponentialRampToValueAtTime(620, t + long);
  for (const [k, vol] of [[1, .5], [1.013, .5], [2.98, .22], [7.03, .12]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * k * 1.7, t); o.frequency.exponentialRampToValueAtTime(f * k, t + .09); g.gain.value = vol; o.connect(g).connect(body); o.start(t); o.stop(t + long + .05); }
  const n = ac.createBufferSource(), ng = ac.createGain(); n.buffer = noise; ng.gain.value = .16; n.connect(ng).connect(body); n.start(t, Math.random() * 2, long + .05);
  // It spits: the loudness jumps about, some sixty times a second.
  for (let i = 0, at = 0; at < long; i++, at += .009 + Math.random() * .016) spit.gain.setValueAtTime(at < .05 ? 1 : Math.random() < .3 ? .15 : .45 + Math.random() * .55, t + at);
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(.2, t + .004); out.gain.exponentialRampToValueAtTime(.11, t + long * .55); out.gain.exponentialRampToValueAtTime(.0005, t + long);
  body.connect(hard).connect(high).connect(voice).connect(spit).connect(out).connect(master);
  hiss(.05, .38, 'highpass', 2600, 5200); hiss(.3, .13, 'bandpass', 5200, 1500, 1.2); tone(190, 52, .2, .3);
}
/** Other recordings, by name. */
const taken = {}, record = async name => { try { const r = await fetch(`/sounds/${name}.wav`); if (r.ok) taken[name] = await ac.decodeAudioData(await r.arrayBuffer()); } catch { /* then it stays quiet */ } };
function replay(name, vol, delay = 0) { if (!taken[name]) return false; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = taken[name]; g.gain.value = vol; s.connect(g).connect(master); s.start(ac.currentTime + delay); return true; }
const horns = {};
/** A horn somebody holds down: sounds for this many seconds more. 0 lets go. */
export function horn(id, seconds) {
  if (!ac) return;
  const h = horns[id];
  if (h && ac.currentTime < h.end) { h.end = h.last(seconds); if (!seconds) delete horns[id]; }
  else if (seconds) { const last = blast(seconds, voiceOf[id]); if (last) horns[id] = { last, end: ac.currentTime + seconds }; }
}
export const hush = () => { for (const id in horns) horn(id, 0); };
const sounds = {
  step: hard => hiss(.09, hard ? .16 : .09, 'lowpass', hard ? 900 : 420, 160),
  door: () => { tone(140, 95, .5, .07, 'sawtooth'); hiss(.5, .1, 'bandpass', 500, 260, 3); hiss(.12, .3, 'lowpass', 300, 90, 1, .5); },
  sit: () => { hiss(.25, .2, 'lowpass', 500, 120); tone(320, 240, .12, .03, 'triangle', .05); },
  popcorn: () => { for (let i = 0; i < 7; i++) hiss(.04, .22, 'bandpass', 1400 + Math.random() * 1600, 900, 2, i * .06 + Math.random() * .03); },
  crunch: () => { for (let i = 0; i < 4; i++) hiss(.05, .3, 'bandpass', 1900 + Math.random() * 900, 800, 1.5, i * .09); },
  sip: () => { for (let i = 0; i < 9; i++) hiss(.05, .12, 'bandpass', 700 + i * 130, 900 + i * 130, 7, i * .055); },
  pour: () => { hiss(1.1, .13, 'bandpass', 900, 2300, 2); for (let i = 0; i < 4; i++) tone(1900 + Math.random() * 900, 1500, .06, .05, 'triangle', i * .08); },
  ticket: () => { hiss(.18, .25, 'highpass', 3000, 5000); tone(880, 880, .12, .06, 'triangle', .2); tone(1320, 1320, .3, .06, 'triangle', .32); },
  rustle: () => { for (let i = 0; i < 6; i++) hiss(.07, .16, 'highpass', 2600 + Math.random() * 1800, 4200, 1, i * .07); },
  chew: () => { for (let i = 0; i < 4; i++) hiss(.07, .16, 'lowpass', 900, 300, 2, i * .13); },
  scatter: () => { for (let i = 0; i < 16; i++) hiss(.03, .13 * (1 - i / 20), 'bandpass', 1500 + Math.random() * 2400, 1100, 2.5, i * .028 + Math.random() * .03); },
  whoosh: () => hiss(.28, .24, 'bandpass', 420, 1900, 1.2),
  throw: () => hiss(.16, .13, 'bandpass', 700, 1500, 1),
  thud: () => { hiss(.09, .3, 'lowpass', 700, 120); hiss(.07, .12, 'bandpass', 1500, 700, 1.5); },
  splash: () => hiss(.4, .2, 'bandpass', 1500, 500, .8),
  beep: () => tone(1000, 1000, .09, .13),
  horn: () => { tone(392, 390, .55, .1, 'sawtooth'); tone(494, 491, .55, .1, 'sawtooth'); },
  // A car horn, a short one. Which one depends on the car.
  honk: model => blast(.42, model),
  // A whole room going wild: a roar that swells and fades, whistles, clapping, and popcorn coming down everywhere.
  riot: () => {
    for (let i = 0; i < 9; i++) hiss(1.5 + Math.random(), .15, 'bandpass', 420 + Math.random() * 500, 620 + Math.random() * 700, 1.4, i * .4); for (let i = 0; i < 14; i++) { const f = 170 + Math.random() * 260; tone(f, f * (1.15 + Math.random() * .5), .5 + Math.random() * .6, .025, 'sawtooth', Math.random() * 2.6); }
    for (const d of [.3, 1.3, 2.5]) { tone(1500, 2500, .22, .05, 'sine', d); tone(2500, 1700, .3, .05, 'sine', d + .2); } for (let i = 0; i < 90; i++) hiss(.035, .1 + Math.random() * .1, 'bandpass', 1300 + Math.random() * 2600, 1000, 2.2, .5 + Math.random() ** 1.3 * 4.8); for (let i = 0; i < 34; i++) hiss(.05, .12, 'bandpass', 1000 + Math.random() * 800, 900, 1.2, .2 + i * .1 + Math.random() * .06);
  },
  // The party in the chat: people who really cheer, and popcorn all over the place.
  cheer: () => { if (!replay('crowd', .6)) return sounds.riot(); for (let i = 0; i < 70; i++) hiss(.035, .08 + Math.random() * .08, 'bandpass', 1300 + Math.random() * 2600, 1000, 2.2, .5 + Math.random() ** 1.3 * 5); },
  giggle: () => { for (let i = 0; i < 7; i++) tone(620 + i % 2 * 160 + i * 25, 900 + i * 30, .09, .09, 'triangle', i * .105); },
  creak: () => { for (let i = 0; i < 9; i++) tone(210 + Math.random() * 90, 260 + i * 18, .06, .035, 'sawtooth', i * .055); hiss(.3, .12, 'lowpass', 400, 130); },
  power: () => { tone(80, 640, 1.3, .12, 'sawtooth'); tone(523, 523, .5, .09, 'triangle', 1.1); tone(784, 784, .9, .09, 'triangle', 1.25); },
  alarm: () => { for (let i = 0; i < 5; i++) tone(330, 660, .5, .09, 'square', i * .6); },
  warp: () => { tone(50, 420, 2.2, .18, 'sawtooth'); hiss(2.6, .2, 'bandpass', 200, 3500, 1.5); },
  hal: () => { tone(196, 190, .7, .07); tone(98, 96, .9, .08); },
  chart: () => { tone(740, 990, .12, .05, 'triangle'); tone(1240, 1480, .16, .04, 'triangle', .1); },
  bot: () => { for (let i = 0; i < 6; i++) { const f = 500 + Math.random() * 1300; tone(f, f * (Math.random() > .5 ? 1.6 : .6), .09, .07, 'triangle', i * .11); } },
  coin: () => { tone(988, 988, .08, .1, 'square'); tone(1319, 1319, .35, .1, 'square', .08); },
  clap: () => { for (let i = 0; i < 12; i++) hiss(.05, .16, 'bandpass', 1100 + Math.random() * 700, 900, 1.2, i * .11 + Math.random() * .05); },
  // "Shhh": breath through the teeth. From a hint to the whole row turning round.
  shush: (n = 0) => { const d = [.5, .85, 1.3][n], v = [.34, .56, .82][n]; breath(d, v, 2500, 3300, 1.1); breath(d * .94, v * .5, 5200, 6000, .8); },
  ring: () => { for (const d of [0, .55]) for (let i = 0; i < 9; i++) { tone(1180, 1180, .04, .06, 'triangle', d + i * .042); tone(1480, 1480, .04, .05, 'triangle', d + i * .042 + .02); } },
  line: () => { tone(425, 425, 1.4, .05); },
  award: () => { [0, 4, 7, 12].forEach((n, i) => tone(hz(15 + n), hz(15 + n), i > 2 ? .9 : .16, .07, 'triangle', i * .09)); },
  snap: () => { hiss(.05, .7, 'bandpass', 2300, 1500, 2); hiss(.2, .16, 'bandpass', 1300, 700, 1, .03); tone(62, 34, 2.6, .34, 'sine', .25); },
  dust: () => hiss(2.6, .11, 'highpass', 2600, 5200, .7),
  ignite: () => { tone(60, 132, .5, .11, 'sawtooth'); hiss(.4, .2, 'bandpass', 500, 2600, 1.5); tone(98, 98, 5, .035, 'sawtooth', .35); tone(101, 100, 5, .035, 'sawtooth', .35); },
  clash,
  swish: () => { tone(96, 150, .16, .15, 'sawtooth'); tone(150, 92, .24, .14, 'sawtooth', .14); },
  patter: () => { for (let i = 0; i < 26; i++) tone(330 + i % 2 * 60, 230, .05, .05, 'square', i * .16); for (let i = 0; i < 5; i++) { const f = 700 + Math.random() * 500; tone(f, f * 1.5, .12, .07, 'triangle', i * .8); } },
  fall: () => { tone(620, 70, 1.1, .12, 'triangle'); hiss(1.1, .2, 'bandpass', 2400, 180, 1); },
  hum: () => { tone(120, 119, 4.4, .035, 'sawtooth'); tone(240, 239, 4.4, .012, 'square'); },
  buzz: () => { for (let i = 0; i < 6; i++) hiss(.04, .13, 'highpass', 3200, 2600, 1, i * .07 + Math.random() * .05); tone(100, 100, .5, .05, 'sawtooth'); },
  // The two tones of a telephone key.
  key: k => { const i = '123456789*0#'.indexOf(k); if (i < 0) return; tone([697, 770, 852, 941][i / 3 | 0], [697, 770, 852, 941][i / 3 | 0], .17, .08); tone([1209, 1336, 1477][i % 3], [1209, 1336, 1477][i % 3], .17, .07); hiss(.015, .2, 'highpass', 2600, 1800); },
  bell: () => { for (const d of [0, .22, .9, 1.12]) { tone(2350, 2340, .5, .07, 'sine', d); tone(3530, 3510, .35, .035, 'sine', d); } },
  // A language of one. The pitch of the sentence goes up, down, or giggles.
  gibber: (k = 0) => { const n = 9; for (let i = 0; i < n; i++) { const f = [430 + i * 32, 720 - i * 38, 620 + i % 2 * 260][k] * (.92 + Math.random() * .16), d = i * .125 + (i % 3 === 0 ? .03 : 0); tone(f, f * (i % 2 ? 1.28 : .8), .1, .1, 'sawtooth', d); tone(f * 2, f * 2.1, .08, .04, 'triangle', d); hiss(.025, .12, 'bandpass', 1700, 900, 2, d); } },
  gulp: () => { tone(260, 90, .22, .2); hiss(.18, .2, 'lowpass', 900, 200, 1, .1); },
  boom: () => { hiss(1.4, .5, 'lowpass', 2600, 60, .8); tone(120, 28, 1.3, .4); for (let i = 0; i < 9; i++) hiss(.04, .3, 'highpass', 3000, 5000, 1, i * .05 + Math.random() * .04); },
  thunder: () => { hiss(2.6, .3, 'lowpass', 700, 50, .7); hiss(.12, .3, 'highpass', 1500, 900); },
  quack: () => { for (const d of [0, .24]) { tone(560, 330, .17, .1, 'sawtooth', d); tone(1130, 650, .15, .05, 'square', d); } },
  moan: () => { tone(210, 320, .9, .06, 'triangle'); tone(320, 180, 1.1, .06, 'triangle', .8); },
  fright: () => { tone(420, 1500, .5, .12, 'triangle'); tone(1500, 500, .9, .09, 'triangle', .45); hiss(.8, .1, 'bandpass', 700, 2500, 2); },
  drop: () => { tone(95, 60, .1, .18); hiss(.07, .16, 'lowpass', 900, 200); },
  stone: () => { hiss(1.5, .28, 'lowpass', 260, 130, 1); tone(48, 44, 1.4, .12); },
  chime: () => { tone(660, 658, 1.1, .1); tone(880, 878, 1.1, .08, 'sine', .28); tone(1320, 1316, 1.6, .07, 'sine', .56); },
  pop: () => tone(520, 880, .09, .08),
};
/* Music for the secrets, made up here: [beats from the start, note in half tones above A3, beats long]. */
const hz = n => 220 * 2 ** (n / 12);
let song = null;
/** Starts a piece, or stops what plays with null. Bars are written out one by one, so stopping costs nothing. */
export function music(name) {
  if (song) { clearTimeout(song.timer); song.gain.gain.setTargetAtTime(0, ac.currentTime, .15); const old = song; setTimeout(() => old.gain.disconnect(), 900); song = null; }
  if (!ac || !name) return; const { beat, bars, play: bar } = SONGS[name], me = song = { gain: ac.createGain() }, t0 = ac.currentTime + .08; me.gain.connect(master);
  const next = i => { if (song !== me || i >= bars) return; const real = master; master = me.gain; bar(i, (at, n, len, vol, type = 'triangle') => tone(hz(n), hz(n), len * beat, vol, type, Math.max(0, t0 + (i * 4 + at) * beat - ac.currentTime)), (at, vol, f) => hiss(.09, vol, 'highpass', f, f, 1, Math.max(0, t0 + (i * 4 + at) * beat - ac.currentTime))); master = real; me.timer = setTimeout(next, Math.max(0, (t0 + ((i + 1) * 4 - 1) * beat - ac.currentTime) * 1000), i + 1); };
  next(0);
}
const SONGS = {
  // A slow dance for a summer night long ago.
  slow: { beat: .78, bars: 18, play(i, n, h) {
    const root = [3, 0, -4, -2][i % 4], third = i % 4 === 1 ? 3 : 4; n(0, root - 12, .9, .2); n(2, root - 5, .8, .16); for (let k = 0; k < 12; k++) for (const c of [0, third, 7]) n(k / 3, root + c, .3, .028);
    const tune = [[[0, 15, 1.4], [2, 12, .6], [3, 10, .9]], [[0, 12, 2], [2.67, 7, .6], [3.33, 10, .6]], [[0, 8, 1.4], [2, 12, .6], [3, 15, .9]], [[0, 14, 2.4], [3, 10, .8]]][i % 4]; for (const [at, k, len] of tune) n(at, k + (i % 8 > 3 && at === 0 ? 5 : 0), len, .1, 'sine'); for (const k of [1, 3]) h(k, .05, 2500);
  } },
  // Something to dance to in a trench coat.
  dance: { beat: .53, bars: 8, play(i, n, h) {
    const root = [3, 10, 0, 8][i % 4], minor = i % 4 === 2; for (let k = 0; k < 8; k++) n(k / 2, root - 24 + (k % 2 ? 12 : 0), .4, .16, 'sawtooth'); for (const at of [.5, 1.5, 2.25, 3.5]) for (const c of [0, minor ? 3 : 4, 7]) n(at, root + c, .22, .04, 'square');
    for (const k of [0, 1, 2, 3]) { h(k + .5, .06, 7000); if (k % 2) h(k, .2, 1400); n(k, -31, .14, .3, 'sine'); }
    const tune = [[[0, 19, .4], [.5, 17, .4], [1, 15, .9], [2.5, 12, .4], [3, 15, .8]], [[0, 14, .9], [1.5, 17, .4], [2, 22, 1.4]], [[0, 19, .4], [.5, 19, .4], [1.5, 15, .4], [2, 12, 1.2]], [[0, 12, .4], [1, 15, .4], [2, 20, .9], [3, 17, .8]]][i % 4]; for (const [at, k, len] of tune) n(at, k, len, .075, 'square');
  } },
  // Low, slow, and coming closer.
  deep: { beat: .5, bars: 16, play(i, n) { const loud = .05 + i * .016, step = i < 5 ? 2 : i < 10 ? 1 : .5; for (let at = 0; at < 4; at += step) { const k = Math.round(at / step) % 2; n(at, k ? -26 : -29, Math.min(.8, step * .8), loud * 2, 'triangle'); n(at, k ? -14 : -17, Math.min(.7, step * .7), loud * .5, 'sawtooth'); } } },
  win: { beat: .36, bars: 2, play(i, n) { (i ? [[0, 20, .8], [0, 15, .8], [1, 22, .8], [1, 17, .8], [2, 24, 2], [2, 19, 2], [2, 15, 2]] : [[0, 12, .3], [.5, 12, .3], [1, 15, .3], [1.5, 12, .3], [2, 17, .6], [3, 19, .6]]).forEach(([at, k, len]) => n(at, k, len, .07, 'square')); } },
};
let motor = null;
/** The engine of a parked car: 0 is off, 1 is as fast as it goes. */
export function engine(v) {
  if (!ac || (!v && !motor)) return;
  if (!motor) { const o = ac.createOscillator(), q = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain(); o.type = 'sawtooth'; q.type = 'square'; f.type = 'lowpass'; g.gain.value = 0; o.connect(f); q.connect(f); f.connect(g).connect(master); o.start(); q.start(); motor = { o, q, f, g }; }
  const t = ac.currentTime; motor.o.frequency.setTargetAtTime(38 + v * 150, t, .06); motor.q.frequency.setTargetAtTime(19 + v * 76, t, .06); motor.f.frequency.setTargetAtTime(300 + v * 1500, t, .06); motor.g.gain.setTargetAtTime(v ? .06 + v * .12 : 0, t, .1);
  if (!v) { const m = motor; motor = null; setTimeout(() => { m.o.stop(); m.q.stop(); m.g.disconnect(); }, 900); }
}
/** near: 0..1 loudness, for things friends do further away. */
export function play(name, near = 1, arg) {
  if (!ac || near < 0.03) return;
  const real = master;
  if (near < 1) { master = ac.createGain(); master.gain.value = near; master.connect(real); }
  sounds[name]?.(arg);
  master = real;
}
