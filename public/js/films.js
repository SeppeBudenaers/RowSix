// Films from somebody's own computer: checking, sending and playing them.

/** Films this browser is sharing itself play straight from the disk. */
const mine = new Map(), names = new Map();
export const isFile = id => id?.[0] === '~';
/** How much of a film from a magnet link is in, in percent. */
export const reached = (id, done) => { const f = mine.get(id); if (f && !f.url) f.done = done; };
export const learn = list => { for (const id in list) names.set(id, list[id]); };
export const fileName = id => names.get(id) || 'A shared film';
const REEL = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180"><rect width="320" height="180" fill="#14256e"/><g fill="#ffb52a"><circle cx="160" cy="90" r="54"/></g><g fill="#14256e"><circle cx="160" cy="60" r="13"/><circle cx="160" cy="120" r="13"/><circle cx="130" cy="90" r="13"/><circle cx="190" cy="90" r="13"/><circle cx="160" cy="90" r="6"/></g></svg>');
export const still = (id, n = 'mqdefault') => isFile(id) ? REEL : `https://i.ytimg.com/vi/${id}/${n}.jpg`;

export const stem = f => f.name.replace(/\.[^.]+$/, '');
export const source = id => mine.get(id)?.url || `/media/${id}`, own = id => mine.has(id), here = id => !!mine.get(id) && (!!mine.get(id).url || mine.get(id).done >= 100), ownIds = () => [...mine.keys()];
/** Only whoever shares a film has the key to add subtitles to it. */
export async function sendSubs(id, label, text) { const r = await fetch(`/subs/${id}?label=${encodeURIComponent(label)}`, { method: 'PUT', headers: { 'X-Key': mine.get(id).key }, body: text }); if (!r.ok) throw new Error('The subtitles could not be added.'); }

/** A <video> that answers to the same calls as the YouTube player. */
export class FilePlayer {
  constructor(parent, { ended, error }) {
    const v = this.v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.hidden = true; parent.append(v);
    v.onended = ended; v.onerror = () => { if (this.id) error(v.error?.code === 2 ? 'the connection dropped' : 'this browser cannot play that kind of file'); };
    this.cued = false; this.lag = 0;
  }
  load(id, at, play) {
    this.id = id; this.cued = !play; this.v.src = source(id); this.v.currentTime = at || 0; if (play) this.playVideo(); else this.v.pause();
  }
  loadVideoById(id, at) { this.load(id, at, true); }
  cueVideoById(id, at) { this.load(id, at, false); }
  playVideo() { this.cued = false; this.v.play().catch(() => { /* the next sync tries again */ }); }
  pauseVideo() { this.v.pause(); }
  stop() { if (!this.id) return; this.id = null; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); }
  seekTo(t) { this.v.playbackRate = 1; this.v.currentTime = t; const from = performance.now(); this.v.addEventListener('canplay', () => { this.lag = Math.min(4, (performance.now() - from) / 1000); }, { once: true }); }
  /** Has the picture at second t, with enough behind it to go on. */
  has(t) { const v = this.v; return !v.seeking && v.readyState >= 3 && Math.abs(v.currentTime - t) < .7; }
  /** Closes a small gap by playing a touch faster or slower, which nobody notices. */
  drift(gap) { const r = Math.abs(gap) < .12 ? 1 : 1 + Math.max(-.08, Math.min(.08, gap * .08)); if (Math.abs(this.v.playbackRate - r) > .004) this.v.playbackRate = r; }
  getPlayerState() { const v = this.v; return v.ended ? 0 : this.cued ? 5 : v.paused ? 2 : v.readyState < 3 || v.seeking ? 3 : 1; }
  getCurrentTime() { return this.v.currentTime; }
  getDuration() { return Number.isFinite(this.v.duration) ? this.v.duration : 0; }
  setVolume(n) { this.v.volume = n / 100; }
  mute() { this.v.muted = true; }
  unMute() { this.v.muted = false; }
}

const KINDS = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', ogv: 'video/ogg' };
export const ACCEPT = 'video/*,' + Object.keys(KINDS).map(k => '.' + k).join() + ',.srt,.vtt';

/** Plays a second of the file, silently, to see whether browsers can show it. */
async function inspect(url, patience = 15000, stop) {
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url;
  const wait = (event, ms) => new Promise((ok, no) => { v.addEventListener(event, ok, { once: true }); v.addEventListener('error', () => no(new Error('kind')), { once: true }); stop?.addEventListener('abort', () => no(stop.reason), { once: true }); setTimeout(() => no(new Error('kind')), ms); });
  try {
    stop?.throwIfAborted();
    if (v.readyState < 1) await wait('loadedmetadata', patience);
    if (!v.videoWidth || !Number.isFinite(v.duration) || v.duration <= 0) throw new Error('kind');
    const seconds = v.duration; let silent = false;
    if (v.readyState < 3) await wait('canplay', patience);
    if ('webkitAudioDecodedByteCount' in v) { await v.play().catch(() => {}); await new Promise(r => setTimeout(r, 900)); silent = !v.webkitAudioDecodedByteCount; if (!v.webkitVideoDecodedByteCount) throw new Error('kind'); }
    return { seconds, silent };
  } finally { v.removeAttribute('src'); v.load(); }
}

/** Where an MP4 keeps its table of contents: often at the very end. Players need it first. */
async function contents(file) {
  for (let at = 0, n = 0; at + 16 <= file.size && n < 200; n++) {
    const v = new DataView(await file.slice(at, at + 16).arrayBuffer()), type = v.getUint32(4); let size = v.getUint32(0);
    if (size === 1) size = Number(v.getBigUint64(8)); else if (size === 0) size = file.size - at;
    if (type === 0x6d6f6f76) return [at, Math.min(file.size, at + size) - 1];
    if (size < 8) break; at += size;
  }
}

/** A film from a magnet link: the server fetches it, this browser only looks whether it plays. `stop` is the signal of the cancel button. */
export async function magnetFilm(spot, tell, stop) {
  const url = `/media/${spot.id}`; mine.set(spot.id, { done: 0, key: spot.key });
  const far = { size: spot.size, slice: (a, b) => ({ arrayBuffer: async () => (await fetch(url, { headers: { Range: `bytes=${a}-${b - 1}` }, signal: stop })).arrayBuffer() }) };
  try {
    const table = spot.kind === 'video/mp4' ? await contents(far).catch(() => undefined) : undefined; if (table) tell({ id: spot.id, key: spot.key, table });
    const info = await inspect(url, 240000, stop); stop?.throwIfAborted(); tell({ id: spot.id, key: spot.key, table, duration: info.seconds }); return info;
  } catch { mine.delete(spot.id); tell({ id: spot.id, key: spot.key, drop: true }); stop?.throwIfAborted(); throw new Error('This film came in too slowly, or browsers cannot play it. An .mp4 with H.264 video and AAC sound works best.'); }
}

/** Shares one file. `ask` requests a place on the server, `tell` reports how it goes. */
export async function shareFile(file, ask, added, tell) {
  const kind = KINDS[file.name.split('.').pop().toLowerCase()]; if (!kind) throw new Error('Choose a video file, for example an .mp4.');
  tell({ stage: 'check' }); const url = URL.createObjectURL(file); let info;
  try { info = await inspect(url); } catch { URL.revokeObjectURL(url); throw new Error('Browsers cannot play this file. Convert it to .mp4 with H.264 video and AAC sound, for example with HandBrake.'); }
  const table = kind === 'video/mp4' ? await contents(file).catch(() => undefined) : undefined;
  let spot; try { spot = await ask({ table, name: stem(file), size: file.size, kind, duration: info.seconds }); } catch (e) { URL.revokeObjectURL(url); throw e; }
  mine.set(spot.id, { url, done: 0, key: spot.key }); added(spot.id);

  const count = Math.ceil(file.size / spot.part), todo = new Set(Array.from({ length: count }, (_, i) => i)), started = performance.now(); let want = [0], bytes = 0, next = 0, stopped = null;
  if (table) for (let p = Math.floor(table[0] / spot.part); p <= table[1] / spot.part; p++) want.push(p); want.push(count - 1);
  const leaving = e => { e.preventDefault(); }; addEventListener('beforeunload', leaving);
  const pick = () => { for (const p of want) if (todo.has(p)) return p; while (next < count && !todo.has(next)) next++; return next < count ? next : undefined; };
  const worker = async () => {
    for (let part; !stopped && (part = pick()) !== undefined;) {
      todo.delete(part); const blob = file.slice(part * spot.part, (part + 1) * spot.part);
      for (let tries = 0; ; tries++) {
        try {
          const r = await fetch(`/media/${spot.id}?part=${part}`, { method: 'PUT', headers: { 'X-Key': spot.key, 'Content-Type': 'application/octet-stream' }, body: blob, signal: AbortSignal.timeout(150000) });
          if (r.status === 404) { stopped = 'removed'; return; }
          if (!r.ok) throw new Error('retry'); want = (await r.json()).want; break;
        } catch (e) { if (e.name === 'NotReadableError' || tries > 7) { stopped = 'failed'; return; } await new Promise(r => setTimeout(r, Math.min(8000, 500 * 2 ** tries))); }
      }
      bytes += blob.size;
      const speed = bytes / ((performance.now() - started) / 1000), left = (file.size - bytes) / speed;
      mine.get(spot.id).done = bytes / file.size; tell({ stage: 'send', done: bytes / file.size, left, soon: Math.max(0, left - info.seconds), silent: info.silent, rate: file.size * 8 / info.seconds / 1e6 });
    }
  };
  try { await Promise.all(Array.from({ length: 6 }, worker)); } finally { removeEventListener('beforeunload', leaving); }
  if (stopped === 'failed') throw new Error('The connection dropped too often, so sharing stopped.');
  tell({ stage: stopped ? 'removed' : 'done', silent: info.silent });
}
