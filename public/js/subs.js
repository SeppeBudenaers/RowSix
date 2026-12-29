// Subtitles: files that come with a shared film, and the captions YouTube has itself.
// Everybody picks their own language, so they are drawn per viewer, on the screen in the room.
import { isFile, stem } from './films.js';

/** Subtitle files come in every encoding there is; the older ones are Windows text. */
function decode(bytes) {
  const b = new Uint8Array(bytes);
  if ((b[0] === 0xff && b[1] === 0xfe) || (b[0] === 0xfe && b[1] === 0xff)) return new TextDecoder(b[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(b);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(b); } catch { return new TextDecoder('windows-1252').decode(b); }
}
const TIME = /(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})\s*-->\s*(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})/;
/** SRT and WebVTT to [start, end, text], in order. */
export function parse(text) {
  const cues = [];
  for (const block of text.replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    const lines = block.trim().split('\n'), i = lines.findIndex(l => TIME.test(l)); if (i < 0) continue;
    const m = TIME.exec(lines[i]), at = k => (+m[k] || 0) * 3600 + +m[k + 1] * 60 + +m[k + 2] + +m[k + 3].padEnd(3, '0') / 1000;
    const say = lines.slice(i + 1).join('\n').replace(/<[^>]*>|\{\\[^}]*\}/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').trim();
    if (say) cues.push([at(1), at(5), say]);
  }
  return cues.sort((a, b) => a[0] - b[0]);
}
export const isSubs = f => /\.(srt|vtt)$/i.test(f.name);
export async function readSubs(file) {
  if (file.size > 2 * 1024 * 1024) throw new Error(`${file.name} is too big for subtitles.`);
  const text = decode(await file.arrayBuffer()); if (!parse(text).length) throw new Error(`There are no subtitles in ${file.name}.`);
  return text;
}
/** "Film.nl.srt" beside "Film.mp4" is called Dutch. */
export function labelOf(file, film) {
  const name = stem(file), rest = name.toLowerCase().startsWith(film.toLowerCase()) ? name.slice(film.length).replace(/^[\s._-]+/, '') : name;
  try { const l = /^[a-z]{2,3}$/i.test(rest) && new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' }).of(rest.toLowerCase()); if (l) return l; } catch { /* no language */ }
  return rest.slice(0, 40) || 'Subtitles';
}

/** The name of a language, the same for everybody, because it is also what the subtitles are called. */
const tongues = new Intl.DisplayNames(['en'], { type: 'language' });
const nameOf = lang => { try { return tongues.of(lang); } catch { return lang; } };

const SIZES = { small: 34, normal: 46, large: 62 };
export class Subtitles {
  constructor(show, store, fetchOne) {
    this.fetchOne = fetchOne; this.asked = new Set(); this.show = show; this.store = store; this.pick = store.get('subs', null); this.size = store.get('subsize', 'normal'); this.shift = 0; this.files = new Map(); this.tracks = []; this.next = 0;
    this.el = document.createElement('div'); this.el.className = 'subs'; this.line = document.createElement('span'); this.el.append(this.line); show.wrap.append(this.el); this.resize(this.size);
  }
  /** What can be chosen for the film on screen. */
  get options() { return this.tracks.map(t => t.label); }
  /** The track in use, with what else there is online in that language. */
  get track() { return this.tracks.find(t => t.label === this.chosen); }
  /** Subtitles somebody added to a film show by themselves; those of YouTube only when asked for. */
  get chosen() {
    if (this.pick === '' || !this.tracks.length || (this.pick === null && !isFile(this.show.id))) return '';
    return (this.tracks.find(t => t.label === this.pick) || this.tracks.find(t => !t.online))?.label || '';
  }
  /** Tells why subtitles did not come, and lets them be asked for again. */
  failed(id, label, why) { if (id === this.id) this.trouble = why; this.asked.clear(); if (this.pick === label && !this.show.state?.subs?.[id]?.includes(label)) this.pick = null; }
  choose(label) { this.trouble = ''; this.pick = label; this.store.set('subs', label); this.applied = null; this.next = 0; }
  resize(size) { this.size = SIZES[size] ? size : 'normal'; this.store.set('subsize', this.size); this.el.style.fontSize = SIZES[this.size] + 'px'; this.applied = null; }
  cues(id, label, version) {
    const key = [id, label, version].join('\n'); if (!this.files.has(key)) { this.files.set(key, []); fetch(`/subs/${id}?label=${encodeURIComponent(label)}`).then(r => r.ok ? r.text() : '').then(t => this.files.set(key, parse(t))).catch(() => { setTimeout(() => this.files.delete(key), 3000); }); }
    return this.files.get(key);
  }
  update(now) {
    if (now < this.next) return; this.next = now + 80;
    const { show } = this, id = show.id, own = isFile(id); if (id !== this.id) { this.id = id; this.shift = 0; this.tracks = []; this.applied = null; this.probe = 0; this.trouble = ''; }
    let say = '';
    if (own) {
      const finds = show.state.finds?.[id], here = show.state.subs?.[id] || [], online = Object.entries(finds?.langs || {}).map(([lang, [count, exact, taken]]) => ({ label: nameOf(lang), lang, count, exact, taken }));
      this.tracks = [...here.map(label => { const o = online.find(k => k.label === label); return { label, ...(o?.taken != null && o) }; }), ...online.filter(o => !here.includes(o.label)).map(o => ({ ...o, online: true }))]; this.finds = finds;
      const label = this.chosen, t = this.track, ask = [id, finds?.title, label].join('\n');
      if (t?.online && !this.asked.has(ask)) { this.asked.add(ask); this.fetchOne(id, t, false); }
      if (label && !t.online && show.position() >= 0 && show.loaded === id) { const at = show.file.getCurrentTime() + this.shift; say = this.cues(id, label, `${finds?.title} ${t.taken}`).filter(c => c[0] <= at && at < c[1]).map(c => c[2]).join('\n'); }
    } else { this.finds = null; if (id && show.loaded === id && show.tubeReady) this.tube(now); }
    if (say !== this.said) { this.said = say; this.line.textContent = say; this.line.hidden = !say; }
  }
  /** The player has captions as a module of its own, which has to be asked again for every video. */
  tube(now) {
    const yt = show => { try { return show.yt; } catch { return null; } }, p = yt(this.show); if (!p?.loadModule || p.getPlayerState?.() !== 1) return;
    try {
      if (!this.tracks.length) {
        if (now < this.probe) return; this.probe = now + 1500; this.probes = (this.probes || 0) + 1; p.loadModule('captions');
        this.tracks = (p.getOption('captions', 'tracklist', { includeAsr: true }) || []).map(t => ({ label: t.displayName || t.languageName, track: t }));
      }
      const label = this.chosen, key = label + this.size; if (!this.tracks.length || this.applied === key) return; this.applied = key;
      const t = this.tracks.find(k => k.label === label); p.setOption('captions', 'track', t ? t.track : {}); if (t) p.setOption('captions', 'fontSize', { small: 0, normal: 1, large: 3 }[this.size]);
    } catch { /* this video has none */ }
  }
}
