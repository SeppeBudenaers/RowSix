// Lines subtitles up with a film by listening: somebody talks where there is a subtitle, mostly.
// It plays four pieces of the film silently at four times the speed, and looks for the shift, and
// the frame rate, at which the loud moments of the voice band fall under the subtitles.
const SPEED = 4, BIN = .1, REACH = 90;
/** Film and subtitles often come from versions at other frame rates: 23.976, 24 and 25 a second. */
export const RATES = [1, 25 / 23.976, 23.976 / 25, 25 / 24, 24 / 25];

/** Loudness of the voices, per tenth of a second of film: [first bin, values]. */
async function hear(ac, url, from, length, tell) {
  const el = new Audio(); el.preload = 'auto'; el.src = url; el.preservesPitch = false;
  const wait = event => new Promise((ok, no) => { el.addEventListener(event, ok, { once: true }); el.addEventListener('error', () => no(new Error('sound')), { once: true }); setTimeout(() => no(new Error('sound')), 20000); });
  const src = ac.createMediaElementSource(el), low = ac.createBiquadFilter(), high = ac.createBiquadFilter(), meter = ac.createAnalyser(), mute = ac.createGain(); let timer;
  low.type = 'highpass'; low.frequency.value = 300 * SPEED; high.type = 'lowpass'; high.frequency.value = 3000 * SPEED; meter.fftSize = 1024; mute.gain.value = 0;
  src.connect(low).connect(high).connect(meter).connect(mute).connect(ac.destination);
  try {
    if (el.readyState < 1) await wait('loadedmetadata'); if (from) { const there = wait('seeked'); el.currentTime = from; await there; }
    el.playbackRate = SPEED; await el.play();
    const n = Math.ceil(length / BIN), sum = new Float64Array(n), count = new Uint16Array(n), wave = new Float32Array(1024), began = performance.now();
    await new Promise((ok, no) => {
      timer = setInterval(() => {
        const at = el.currentTime - from, i = Math.floor(at / BIN); tell?.(Math.min(1, at / length));
        if (at >= length || el.ended) return ok(); if (performance.now() - began > (length / SPEED) * 3000 + 15000) return no(new Error('slow'));
        meter.getFloatTimeDomainData(wave); let e = 0; for (const v of wave) e += v * v; if (i >= 0 && i < n) { sum[i] += Math.log(1e-4 + Math.sqrt(e / 1024)); count[i]++; }
      }, 12);
    });
    if (count.reduce((a, c) => a + !!c, 0) < n * .5) throw new Error('hidden');      // a page in the background is only run now and then
    let last = 0; return Array.from(sum, (v, i) => { if (count[i]) last = v / count[i]; return last; });
  } finally { clearInterval(timer); el.pause(); el.removeAttribute('src'); el.load(); src.disconnect(); }
}
/** Loud compared with the half minute around it, on a scale where all pieces weigh the same. */
function level(v) {
  const r = 150, add = [0]; for (const x of v) add.push(add.at(-1) + x);
  const flat = v.map((x, i) => { const a = Math.max(0, i - r), b = Math.min(v.length, i + r); return x - (add[b] - add[a]) / (b - a); });
  const mean = flat.reduce((a, b) => a + b, 0) / v.length, dev = Math.sqrt(flat.reduce((a, b) => a + (b - mean) ** 2, 0) / v.length) || 1; return Float32Array.from(flat, x => Math.max(-2.5, Math.min(2.5, (x - mean) / dev)));
}
/** The best rate and shift, where time in the subtitles = film time * rate + shift. */
export async function match(pieces, cues, reach = REACH) {
  const end = Math.max(...cues.map(c => c[1])), mask = new Uint8Array(Math.ceil(end / BIN) + 2); for (const [a, b] of cues) mask.fill(1, Math.max(0, Math.round(a / BIN)), Math.max(0, Math.round(Math.min(b, a + 8) / BIN)));
  const all = [], K = Math.round(reach / BIN), mid = pieces.reduce((a, p) => a + p.from + p.v.length * BIN / 2, 0) / pieces.length, total = pieces.reduce((a, p) => a + p.v.length, 0);
  for (const rate of RATES) {
    const at = pieces.map(p => Int32Array.from(p.v, (_, i) => Math.round((p.from / BIN + i + .5) * rate)));
    for (let k = -K; k <= K; k++) {
      let num = 0, spread = 0;
      pieces.forEach((p, j) => { const v = p.v, t = at[j]; let on = 0, s = 0; for (let i = 0; i < v.length; i++) if (mask[t[i] + k]) { on++; s += v[i]; } num += s; spread += on * (1 - on / v.length); });
      all.push({ rate, shift: k * BIN, score: spread > total * .03 ? num / Math.sqrt(total * spread) : 0 });
    }
    await new Promise(r => setTimeout(r));
  }
  const best = all.reduce((a, b) => b.score > a.score ? b : a), where = q => mid * q.rate + q.shift, next = all.reduce((a, b) => Math.abs(where(b) - where(best)) > 4 && b.score > a ? b.score : a, 0);
  return { ...best, next, sure: best.score > .14 && best.score > next * 1.3 };
}
/** Beeps at known moments, to learn how far the meter runs behind the clock of the player. */
function beeps(times, seconds) {
  const hz = 16000, n = hz * seconds, b = new DataView(new ArrayBuffer(44 + n * 2)), put = (o, s) => [...s].forEach((c, i) => b.setUint8(o + i, c.charCodeAt(0)));
  put(0, 'RIFF'); b.setUint32(4, 36 + n * 2, true); put(8, 'WAVEfmt '); b.setUint32(16, 16, true); b.setUint16(20, 1, true); b.setUint16(22, 1, true); b.setUint32(24, hz, true); b.setUint32(28, hz * 2, true); b.setUint16(32, 2, true); b.setUint16(34, 16, true); put(36, 'data'); b.setUint32(40, n * 2, true);
  for (const t of times) for (let i = 0; i < hz * .6; i++) b.setInt16(44 + Math.floor(t * hz + i) * 2, Math.sin(i / hz * 2 * Math.PI * 800) * 20000, true);
  return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
}
export async function lineUp(url, duration, cues, tell) {
  const ac = new AudioContext(), times = [2, 3.5, 6, 9.2, 11, 14.1], tone = beeps(times, 17);
  try {
    await ac.resume(); const probe = level(await hear(ac, tone, 0, 16.5)); let late = 0, most = -Infinity;
    for (let d = -10; d <= 10; d++) { let s = 0; for (const t of times) for (let i = 0; i < 6; i++) s += probe[Math.round(t / BIN) + i + d] || 0; if (s > most) { most = s; late = d * BIN; } }
    const length = Math.min(180, duration / 4), done = [0, 0, 0, 0];
    const pieces = await Promise.all([.1, .36, .62, .88].map(async (k, i) => { const from = Math.max(0, k * duration - length / 2); return { from: from - late, v: level(await hear(ac, url, from, Math.min(length, duration - from - .5), p => { done[i] = p; tell?.((done[0] + done[1] + done[2] + done[3]) / 4); })) }; }));
    return { ...await match(pieces, cues), late, pieces };
  } finally { ac.close(); URL.revokeObjectURL(tone); }
}
/** Two moments far apart also tell the speed. Close to a usual frame rate, it is that one. */
export function through(film, cue, old, anchor) {
  let rate = old.rate;
  if (anchor !== null && Math.abs(film - anchor) > 300) { const r = (cue - (anchor * old.rate + old.shift)) / (film - anchor), usual = RATES.find(k => Math.abs(k - r) < .0025); rate = usual || (r > .93 && r < 1.07 ? r : old.rate); }
  return { rate, shift: cue - film * rate, anchor: film };
}
