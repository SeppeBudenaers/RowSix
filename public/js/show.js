// The film: one YouTube player, hung behind a hole in the 3D picture, kept in step
// with the server's clock. Also works out what colour the light in the room should be.
import * as THREE from 'three';
import { FilePlayer, isFile, fileName, learn, still } from './films.js';
import { CSS3DRenderer, CSS3DObject } from 'three/addons/renderers/CSS3DRenderer.js';

const PX = 1280;
let api;
function loadApi() {
  return api ??= new Promise((ok, fail) => {
    window.onYouTubeIframeAPIReady = () => ok(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { api = null; fail(new Error('offline')); };
    document.head.append(s);
  });
}

const VARS = { controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, playsinline: 1, rel: 0, origin: location.origin };

/** The video and list ids in a YouTube link. */
function parts(text) {
  text = text.trim(); let list = null, video = null;
  if (/^[\w-]{11}$/.test(text)) video = text;
  else if (/^(PL|UU|FL|OL)[\w-]{10,}$/.test(text)) list = text;
  else {
    let u; try { u = new URL(/^https?:/.test(text) ? text : 'https://' + text); } catch { throw new Error('That is not a YouTube link.'); }
    if (!/(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/.test(u.hostname)) throw new Error('That is not a YouTube link.');
    list = u.searchParams.get('list');
    video = u.searchParams.get('v') || (u.pathname.match(/^\/(?:shorts|live|embed)\/([\w-]{11})/) || [])[1] || (u.hostname.endsWith('youtu.be') ? u.pathname.slice(1, 12) : null);
    if (list && !/^[\w-]+$/.test(list)) list = null;
    if (video && !/^[\w-]{11}$/.test(video)) video = null;
  }
  return { list, video };
}
export const videoIn = text => parts(text).video;

/** Turn any YouTube link into video ids. Playlists are read by a second, silent player. */
export async function resolveLink(text) {
  let { list, video } = parts(text);
  if (!list) { if (!video) throw new Error('No video or playlist in that link.'); return { ids: [video], index: 0 }; }
  // Mixes (RD...) only exist on YouTube's own page; ordinary lists open faster through the player.
  const mix = /^RD(?!CLAK)/.test(list);
  if (mix && !video) video = /^RD(?:MM|AMVM)?([\w-]{11})$/.exec(list)?.[1] || null;
  const ways = mix ? [() => fromPage(list, video)] : [() => readPlaylist(list), () => fromPage(list, null), () => fromPage(list, video)];
  let ids = [], problem;
  for (const way of ways) { try { ids = await way(); } catch (e) { problem = e; } if (ids.length > 1) break; }
  if (!ids.length) {
    if (problem?.message === 'offline') throw problem;
    if (!video) throw new Error(PRIVATE);
    return { ids: [video], index: 0, partial: mix ? 'mix' : 'private' };
  }
  if (video && !ids.includes(video)) ids.unshift(video);
  return { ids, index: Math.max(0, ids.indexOf(video)), list };
}
const PRIVATE = 'That playlist would not open. Watch later, liked videos and private lists are only visible to you: set the list to unlisted on YouTube and try again.';
async function fromPage(list, video) {
  const r = await fetch(`/api/playlist?list=${list}${video ? '&v=' + video : ''}`);
  return r.ok ? r.json() : [];
}
async function readPlaylist(list) {
  const YT = await loadApi(), holder = document.createElement('div'), inner = document.createElement('div');
  holder.className = 'reader'; holder.append(inner); document.body.append(holder);
  let player, timer;
  try {
    return await new Promise((ok, fail) => {
      const until = Date.now() + 7000;
      player = new YT.Player(inner, { width: 320, height: 200, playerVars: VARS, events: {
        onReady: e => { e.target.mute(); e.target.cuePlaylist({ list, listType: 'playlist' }); },
        onError: () => fail(new Error(PRIVATE)),
      } });
      timer = setInterval(() => {
        const ids = player.getPlaylist?.();
        if (ids?.length) ok(ids.slice(0, 200));
        else if (Date.now() > until) fail(new Error(PRIVATE));
      }, 250);
    });
  } finally { clearInterval(timer); try { player?.destroy(); } catch { /* already gone */ } holder.remove(); }
}

const titles = new Map();
export function title(id) {
  if (isFile(id)) return Promise.resolve(fileName(id));
  if (!titles.has(id)) titles.set(id, fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/watch?v=${id}`)
    .then(r => r.ok ? r.json() : null).then(j => j?.title || 'Untitled film').catch(() => { setTimeout(() => titles.delete(id), 5000); return 'Untitled film'; }));   // a dropped connection may be tried again
  return titles.get(id);
}

export class Show {
  constructor(layer, camera, { now, ended, loaded, notice }) {
    Object.assign(this, { camera, now, onEnded: ended, onLoaded: loaded, notice });
    this.css = new CSS3DRenderer(); layer.append(this.css.domElement);
    this.scene = new THREE.Scene();
    this.wrap = document.createElement('div'); this.wrap.className = 'film';
    this.wrap.style.width = PX + 'px'; this.wrap.style.height = PX * 9 / 16 + 'px';
    this.slot = document.createElement('div'); this.wrap.append(this.slot);
    this.file = new FilePlayer(this.wrap, { ended: () => this.finish(), error: why => this.fail(why) });
    this.object = new CSS3DObject(this.wrap); this.scene.add(this.object);
    this.layer = layer; this.state = null; this.room = null; this.loaded = null; this.errors = 0; this.failed = null;
    this.lastSeek = this.lastPoke = 0; this.volume = 0;

    // Light: small stills of the film, recoloured shot by shot.
    this.canvas = document.createElement('canvas'); this.canvas.width = 32; this.canvas.height = 18;
    this.g = this.canvas.getContext('2d', { willReadFrequently: true });
    this.film = new THREE.CanvasTexture(this.canvas); this.film.colorSpace = THREE.NoColorSpace;
    this.color = new THREE.Color(1, 1, 1); this.brightness = 0; this.stills = new Map(); this.nextPaint = 0;
  }
  /** Whichever player the current film needs. */
  get player() { return isFile(this.id) ? this.file : this.yt; }
  get ready() { return isFile(this.id) || this.tubeReady; }
  async open() {
    const YT = await loadApi();
    await new Promise(ok => {
      this.yt = new YT.Player(this.slot, {
        width: PX, height: PX * 9 / 16, playerVars: { ...VARS, autoplay: 0 },
        events: {
          onReady: () => { this.tubeReady = true; this.volume = -1; ok(); },
          onStateChange: e => { if (isFile(this.id)) return; if (e.data === 1) this.errors = 0; if (e.data === 0) this.finish(); },
          onError: e => { if (!isFile(this.id)) this.fail([101, 150].includes(e.data) ? 'its owner does not allow it to play outside YouTube' : e.data === 100 ? 'it was removed or is private' : `YouTube reported error ${e.data}`); },
        },
      });
    });
  }
  fail(why) {
    if (this.state?.clip) return this.state.clip.fail();
    if (!this.state?.playing || this.failed === this.state.rev) return;
    // One browser that cannot show a shared file must not end it for everybody else.
    if (isFile(this.id)) { this.failed = this.state.rev; this.stuck = this.state.rev; this.notice(`Could not show this film here: ${why}.`); return; }
    this.failed = this.state.rev; this.errors++;
    const last = this.errors >= this.state.ids.length;
    this.notice(`Could not show this film: ${why}.${last ? ' Nothing else in this programme plays either.' : ' Skipping to the next.'}`);
    if (last) this.stuck = this.state.rev; else setTimeout(() => this.finish(), 2500);
  }
  finish() { if (this.state?.clip) return this.state.clip.end(); if (this.state?.playing && this.position() > 0) this.onEnded(this.room, this.state.rev); }
  position() { const s = this.state; return s ? s.t + (s.playing ? this.now() - s.stamp : 0) : 0; }
  get id() { return this.state?.ids[this.state.index]; }

  /** Hang the film in a room; screen matrix comes from the 3D scene. */
  enter(room, state, screen, group) {
    if (this.room !== room) {
      this.room = room; this.errors = 0; this.stuck = null;
      group.updateMatrixWorld(true);
      const m = new THREE.Matrix4().makeTranslation(0, screen.y, screen.z).premultiply(group.matrixWorld);
      m.decompose(this.object.position, this.object.quaternion, this.object.scale);
      this.object.scale.setScalar(screen.w / PX);
    }
    this.setState(state);
  }
  setState(state) {
    // Queue changes leave the film alone; only a new revision may move it.
    this.told = null; learn(state.names); const old = this.state, moved = !old || old.rev !== state.rev; this.state = state;
    if (this.stuck === state.rev && old && state.ids.length > old.ids.length) { this.stuck = null; this.errors = 0; this.finish(); }
    this.sync(moved);
  }
  leave() { this.room = null; this.state = null; if (isFile(this.loaded)) this.loaded = null; this.file.stop(); if (this.tubeReady) this.yt.pauseVideo(); }

  sync(force) {
    if (!this.ready || !this.state) return;
    const s = this.state, pos = this.position(), t = performance.now(), p = this.player;
    if (this.loaded !== this.id) {
      this.loaded = this.id; this.lastPoke = t; this.lastSeek = t; this.volume = -1;
      const own = isFile(this.id); this.file.v.hidden = !own; (this.wrap.querySelector('iframe') || this.slot).hidden = own;
      if (own) { if (this.tubeReady) this.yt.pauseVideo(); } else this.file.stop();
      if (s.playing && pos >= 0) p.loadVideoById(this.id, Math.max(0, pos)); else p.cueVideoById(this.id, Math.max(0, pos));
      return;
    }
    const st = p.getPlayerState?.(), own = isFile(this.id);
    if (own && s.waiting && this.told !== s.rev && p.has(Math.max(0, pos))) { this.told = s.rev; this.onLoaded(this.room, s.rev); }
    if (!s.playing || pos < 0) { if (st === 1 || st === 3) p.pauseVideo(); if (force && !s.playing && s.started && (st !== 5 || own)) p.seekTo(Math.max(0, pos), true); return; }
    if (this.stuck === s.rev) return;
    if (st !== 1 && st !== 3 && st !== 0 && t - this.lastPoke > 1500) { this.lastPoke = t; p.playVideo(); }
    const dur = p.getDuration?.() || 0;
    if (st === 0 && dur && pos < dur - 3) { p.seekTo(pos, true); p.playVideo(); return; }
    if (dur && pos > dur + 1.5) return this.finish();
    // Somebody moved the film: follow at once, however soon after the last time.
    if (force && dur && (st === 1 || st === 3) && Math.abs(p.getCurrentTime() - pos) > .7) { this.lastSeek = t; p.seekTo(pos, true); return; }
    if (own && st === 1) {
      const gap = pos - p.getCurrentTime();
      if (Math.abs(gap) < 4) p.drift(gap); else if (t - this.lastSeek > 8000) { this.lastSeek = t; p.seekTo(pos + p.lag, true); }
      return;
    }
    // Otherwise seeking costs a rebuffer, so only do it when clearly out of step.
    if (st === 1 && dur && Math.abs(p.getCurrentTime() - pos) > 1.6 && t - this.lastSeek > 5000) { this.lastSeek = t; p.seekTo(pos, true); }
  }
  setVolume(v) {
    v = Math.round(v); if (!this.state || !this.ready || v === this.volume) return;
    this.volume = v; this.player.setVolume(v); if (v) this.player.unMute(); else this.player.mute();
  }

  paint(time) {
    if (time < this.nextPaint) return; this.nextPaint = time + .08;
    const id = this.id, g = this.g, pos = Math.max(0, this.position());
    if (id && !this.stills.has(id)) {
      this.stills.set(id, ['mqdefault', '1', '2', '3'].map(n => { const i = new Image(); i.crossOrigin = 'anonymous'; i.src = still(id, n); return i; }));
    }
    // A new "shot" every few seconds, the same for everybody because it depends on film time only.
    const shot = Math.floor(pos / 3.7), r = n => { const v = Math.sin(shot * 127.1 + n * 311.7) * 43758.5; return v - Math.floor(v); };
    g.globalAlpha = .3; g.fillStyle = '#8a8f98'; g.fillRect(0, 0, 32, 18);
    if (!this.state?.started || this.position() < 0) { g.globalAlpha = .5; g.fillStyle = '#d9c39a'; g.fillRect(0, 0, 32, 18); }
    if (isFile(id) && this.file.v.readyState > 1 && this.position() >= 0) {
      // A shared film may be looked at directly, so the room gets its real light.
      const v = this.file.v; g.globalAlpha = .55; g.fillStyle = '#000'; g.fillRect(0, 0, 32, 18); g.globalAlpha = .8; const h = Math.min(18, 32 * v.videoHeight / v.videoWidth); g.drawImage(v, 0, (18 - h) / 2, 32, h);
    }
    const im = !isFile(id) && this.state?.started && this.position() >= 0 && this.stills.get(id)?.[Math.floor(r(1) * 4)];
    if (im?.complete && im.naturalWidth) {
      const crop = im.naturalWidth / im.naturalHeight < 1.5 ? im.naturalHeight * .125 : 0, pan = Math.sin(pos * .5) * 1.5;
      g.globalAlpha = .35; g.drawImage(im, 0, crop, im.naturalWidth, im.naturalHeight - crop * 2, -2 + pan, -1, 36, 20);
      g.globalAlpha = .05 + r(2) * .06; g.fillStyle = r(3) > .5 ? '#fff' : '#000'; g.fillRect(0, 0, 32, 18);
    }
    this.film.needsUpdate = true;
    try {
      const d = g.getImageData(0, 0, 32, 18).data; let a = 0, b = 0, c = 0;
      for (let i = 0; i < d.length; i += 4) { a += d[i]; b += d[i + 1]; c += d[i + 2]; }
      const n = d.length / 4 * 255; this.color.setRGB(a / n, b / n, c / n, THREE.SRGBColorSpace); this.brightness = (a + b + c) / n / 3;
    } catch { this.brightness = .4; }
  }
  resize(w, h) { this.css.setSize(w, h); }
  render(visible) {
    this.layer.style.visibility = visible ? 'visible' : 'hidden';
    if (visible) this.css.render(this.scene, this.camera);
  }
}
