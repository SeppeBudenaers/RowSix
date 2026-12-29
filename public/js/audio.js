// Every sound besides the film itself, synthesised on the spot.
let ac, master, noise;
const loops = {};

export function startAudio() {
  if (ac) return ac.resume();
  ac = new AudioContext();
  master = ac.createGain(); master.gain.value = 0.6; master.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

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
function tone(f0, f1, dur, vol, type = 'sine', delay = 0) {
  const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  o.connect(g).connect(master); o.start(t); o.stop(t + dur + .05);
}

const HORN = .135;
/** Starts a car horn that sounds for this many seconds. Call what comes back to make it end earlier or later. */
function blast(seconds) {
  const t = ac.currentTime, out = ac.createGain(), chain = [['highpass', 330, .7, 0], ['peaking', 1250, 1.1, 5], ['peaking', 2700, 1.3, 9], ['lowpass', 6200, .7, 0]].map(([type, f, q, db]) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; b.gain.value = db; return b; }), discs = [];
  out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(HORN, t + .006);
  for (const f of [415, 522]) for (const [type, k] of [['sawtooth', .6], ['square', .4]]) { const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f * .985, t); o.frequency.linearRampToValueAtTime(f, t + .02); g.gain.value = k; o.connect(g).connect(chain[0]); o.start(t); discs.push(o); }
  chain.reduce((a, b) => (a.connect(b), b)).connect(out).connect(master);
  const last = s => {
    const from = Math.max(ac.currentTime, t + .007), end = Math.max(from, ac.currentTime + s, t + .16);
    out.gain.cancelScheduledValues(from); out.gain.setValueAtTime(HORN, end); out.gain.exponentialRampToValueAtTime(.0005, end + .045);
    for (const o of discs) o.stop(end + .08);
    return end;
  };
  last(seconds); return last;
}
const horns = {};
/** A horn somebody holds down: sounds for this many seconds more. 0 lets go. */
export function horn(id, seconds) {
  if (!ac) return;
  const h = horns[id];
  if (h && ac.currentTime < h.end) { h.end = h.last(seconds); if (!seconds) delete horns[id]; }
  else if (seconds) horns[id] = { last: blast(seconds), end: ac.currentTime + seconds };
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
  // A car horn: two steel discs a third apart, on and off at once, with the nasal edge of a small trumpet behind a grille.
  honk: () => blast(.42),
  // A whole room going wild: a roar that swells and fades, whistles, clapping, and popcorn coming down everywhere.
  riot: () => {
    for (let i = 0; i < 9; i++) hiss(1.5 + Math.random(), .15, 'bandpass', 420 + Math.random() * 500, 620 + Math.random() * 700, 1.4, i * .4); for (let i = 0; i < 14; i++) { const f = 170 + Math.random() * 260; tone(f, f * (1.15 + Math.random() * .5), .5 + Math.random() * .6, .025, 'sawtooth', Math.random() * 2.6); }
    for (const d of [.3, 1.3, 2.5]) { tone(1500, 2500, .22, .05, 'sine', d); tone(2500, 1700, .3, .05, 'sine', d + .2); } for (let i = 0; i < 90; i++) hiss(.035, .1 + Math.random() * .1, 'bandpass', 1300 + Math.random() * 2600, 1000, 2.2, .5 + Math.random() ** 1.3 * 4.8); for (let i = 0; i < 34; i++) hiss(.05, .12, 'bandpass', 1000 + Math.random() * 800, 900, 1.2, .2 + i * .1 + Math.random() * .06);
  },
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
  chime: () => { tone(660, 658, 1.1, .1); tone(880, 878, 1.1, .08, 'sine', .28); tone(1320, 1316, 1.6, .07, 'sine', .56); },
  pop: () => tone(520, 880, .09, .08),
};
/** near: 0..1 loudness, for things friends do further away. */
export function play(name, near = 1, arg) {
  if (!ac || near < 0.03) return;
  const real = master;
  if (near < 1) { master = ac.createGain(); master.gain.value = near; master.connect(real); }
  sounds[name]?.(arg);
  master = real;
}
