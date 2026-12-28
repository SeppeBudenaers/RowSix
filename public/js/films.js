// Films from somebody's own computer: checking, sending and playing them.

/** Films this browser is sharing itself play straight from the disk. */
const mine = new Map(), names = new Map();
export const isFile = id => id?.[0] === '~';
export const learn = list => { for (const id in list) names.set(id, list[id]); };
export const fileName = id => names.get(id) || 'A shared film';
const REEL = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180"><rect width="320" height="180" fill="#14256e"/><g fill="#ffb52a"><circle cx="160" cy="90" r="54"/></g><g fill="#14256e"><circle cx="160" cy="60" r="13"/><circle cx="160" cy="120" r="13"/><circle cx="130" cy="90" r="13"/><circle cx="190" cy="90" r="13"/><circle cx="160" cy="90" r="6"/></g></svg>');
export const still = (id, n = 'mqdefault') => isFile(id) ? REEL : `https://i.ytimg.com/vi/${id}/${n}.jpg`;

export const source = id => mine.get(id)?.url || `/media/${id}`, own = id => mine.has(id);

/** A <video> that answers to the same calls as the YouTube player. */
export class FilePlayer {
  constructor(parent, { ended, error }) {
    const v = this.v = document.createElement('video'); v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true; v.hidden = true; parent.append(v);
    v.onended = ended; v.onerror = () => { if (this.id) error(v.error?.code === 2 ? 'the connection dropped' : 'this browser cannot play that kind of file'); };
    this.cued = false;
  }
  load(id, at, play) {
    this.id = id; this.cued = !play; this.v.src = source(id); this.v.currentTime = at || 0; if (play) this.playVideo(); else this.v.pause();
  }
  loadVideoById(id, at) { this.load(id, at, true); }
  cueVideoById(id, at) { this.load(id, at, false); }
  playVideo() { this.cued = false; this.v.play().catch(() => { /* the next sync tries again */ }); }
  pauseVideo() { this.v.pause(); }
  stop() { if (!this.id) return; this.id = null; this.v.pause(); this.v.removeAttribute('src'); this.v.load(); }
  seekTo(t) { this.v.currentTime = t; }
  getPlayerState() { const v = this.v; return v.ended ? 0 : this.cued ? 5 : v.paused ? 2 : v.readyState < 3 || v.seeking ? 3 : 1; }
  getCurrentTime() { return this.v.currentTime; }
  getDuration() { return Number.isFinite(this.v.duration) ? this.v.duration : 0; }
  setVolume(n) { this.v.volume = n / 100; }
  mute() { this.v.muted = true; }
  unMute() { this.v.muted = false; }
}

const KINDS = { mp4: 'video/mp4', m4v: 'video/mp4', mov: 'video/mp4', webm: 'video/webm', mkv: 'video/x-matroska', ogv: 'video/ogg' };
export const ACCEPT = 'video/*,' + Object.keys(KINDS).map(k => '.' + k).join();

/** Plays a second of the file, silently, to see whether browsers can show it. */
async function inspect(url) {
  const v = document.createElement('video'); v.muted = true; v.preload = 'auto'; v.src = url;
  const wait = (event, ms) => new Promise((ok, no) => { v.addEventListener(event, ok, { once: true }); v.addEventListener('error', () => no(new Error('kind')), { once: true }); setTimeout(() => no(new Error('kind')), ms); });
  try {
    if (v.readyState < 1) await wait('loadedmetadata', 15000);
    if (!v.videoWidth || !Number.isFinite(v.duration) || v.duration <= 0) throw new Error('kind');
    const seconds = v.duration; let silent = false;
    if (v.readyState < 3) await wait('canplay', 15000);
    if ('webkitAudioDecodedByteCount' in v) { await v.play().catch(() => {}); await new Promise(r => setTimeout(r, 900)); silent = !v.webkitAudioDecodedByteCount; if (!v.webkitVideoDecodedByteCount) throw new Error('kind'); }
    return { seconds, silent };
  } finally { v.removeAttribute('src'); v.load(); }
}

/** Shares one file. `ask` requests a place on the server, `tell` reports how it goes. */
export async function shareFile(file, ask, added, tell) {
  const kind = KINDS[file.name.split('.').pop().toLowerCase()]; if (!kind) throw new Error('Choose a video file, for example an .mp4.');
  tell({ stage: 'check' }); const url = URL.createObjectURL(file); let info;
  try { info = await inspect(url); } catch { URL.revokeObjectURL(url); throw new Error('Browsers cannot play this file. Convert it to .mp4 with H.264 video and AAC sound, for example with HandBrake.'); }
  let spot; try { spot = await ask({ name: file.name.replace(/\.[^.]+$/, ''), size: file.size, kind, duration: info.seconds }); } catch (e) { URL.revokeObjectURL(url); throw e; }
  mine.set(spot.id, { url, done: 0 }); added(spot.id);

  const count = Math.ceil(file.size / spot.part), todo = new Set(Array.from({ length: count }, (_, i) => i)), sent = [], started = performance.now(); let want = [0, count - 1], bytes = 0, next = 0, stopped = null;
  const leaving = e => { e.preventDefault(); }; addEventListener('beforeunload', leaving);
  const pick = () => { for (const p of want) if (todo.has(p)) return p; while (next < count && !todo.has(next)) next++; return next < count ? next : undefined; };
  const worker = async () => {
    for (let part; !stopped && (part = pick()) !== undefined;) {
      todo.delete(part); const blob = file.slice(part * spot.part, (part + 1) * spot.part);
      for (let tries = 0; ; tries++) {
        try {
          const r = await fetch(`/media/${spot.id}?part=${part}`, { method: 'PUT', headers: { 'X-Key': spot.key, 'Content-Type': 'application/octet-stream' }, body: blob });
          if (r.status === 404) { stopped = 'removed'; return; }
          if (!r.ok) throw new Error('retry'); want = (await r.json()).want; break;
        } catch (e) { if (e.name === 'NotReadableError' || tries > 7) { stopped = 'failed'; return; } await new Promise(r => setTimeout(r, Math.min(8000, 500 * 2 ** tries))); }
      }
      bytes += blob.size; sent.push([performance.now(), blob.size]); while (sent.length > 12) sent.shift();
      const speed = bytes / ((performance.now() - started) / 1000), left = (file.size - bytes) / speed;
      mine.get(spot.id).done = bytes / file.size; tell({ stage: 'send', done: bytes / file.size, left, soon: Math.max(0, left - info.seconds), silent: info.silent, rate: file.size * 8 / info.seconds / 1e6 });
    }
  };
  try { await Promise.all([worker(), worker(), worker()]); } finally { removeEventListener('beforeunload', leaving); }
  if (stopped === 'failed') throw new Error('The connection dropped too often, so sharing stopped.');
  tell({ stage: stopped ? 'removed' : 'done', silent: info.silent });
}
