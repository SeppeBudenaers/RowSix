// Subtitles: files that come with a shared film, and the captions YouTube has itself.
// Everybody picks their own language, so they are drawn per viewer, on the screen in the room.
import { isFile, stem, here, source } from './films.js';
import { lineUp, through } from './lineup.js';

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
  constructor(show, store, send) {
    this.send = send; this.busy = null; this.listened = new Set(); this.asked = new Set(); this.show = show; this.store = store; this.pick = store.get('subs', null); this.size = store.get('subsize', 'normal'); this.files = new Map(); this.tracks = []; this.next = 0;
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
  get isOwn() { return isFile(this.id); }
  /** Lining up: time in the subtitles = film time * rate + shift, the same for everybody. */
  get timing() { const s = this.show.state?.syncs?.[this.id]?.[this.chosen]; return { text: s?.[0], rate: s?.[1] ?? 1, shift: s?.[2] ?? 0, anchor: s?.[3] ?? null, by: s?.[4] || '' }; }
  get film() { return this.show.file.getCurrentTime(); }
  get time() { const s = this.timing; return this.film * s.rate + s.shift; }
  /** How much earlier than in their file they show at this moment. */
  get moved() { return this.time - this.film; }
  sync(to, auto = false, of = this) { this.unsure = false; this.send('subsync', { id: of.id, label: of.chosen, text: of.timing.text, rate: to.rate, shift: to.shift, anchor: to.anchor ?? null, auto }); }
  nudge(by) { this.unsure = false; this.send('subsync', { id: this.id, label: this.chosen, text: this.timing.text, by }); }
  /** Somebody clicked the line that is being said. People need about a third of a second for that. */
  heard(cue) { const s = this.timing, film = Math.max(0, this.film - (this.show.state.playing ? .35 : 0)); this.sync(through(film, cue[0], s, s.by === 'auto' ? null : s.anchor)); }
  another() { const t = this.track; this.trouble = ''; if (t?.lang) this.send('subget', { id: this.id, lang: t.lang, label: t.label, another: true }); }
  /** Listening needs the film at hand, so whoever shares it does it for all. */
  get canListen() { return here(this.id) && this.show.file.getDuration() > 240; }
  async lineUp() {
    if (this.busy !== null || !this.canListen || !this.current?.length) return; const of = { id: this.id, chosen: this.chosen, timing: this.timing }, cues = this.current; this.busy = 0; this.unsure = false;
    try { const r = await lineUp(source(of.id), this.show.file.getDuration(), cues, p => { this.busy = p; }); this.heardAs = r; if (r.sure) this.sync(r, true, of); else if (this.id === of.id) this.unsure = true; }
    catch (e) { if (e.message === 'hidden') this.listened.delete(of.id + of.timing.text); else if (this.id === of.id) this.unsure = true; } finally { this.busy = null; }
  }
  choose(label) { this.trouble = ''; this.unsure = false; this.pick = label; this.store.set('subs', label); this.applied = null; this.next = 0; }
  resize(size) { this.size = SIZES[size] ? size : 'normal'; this.store.set('subsize', this.size); this.el.style.fontSize = SIZES[this.size] + 'px'; this.applied = null; }
  cues(id, label, version) {
    const key = [id, label, version].join('\n'); if (!this.files.has(key)) { this.files.set(key, []); fetch(`/subs/${id}?label=${encodeURIComponent(label)}`).then(r => r.ok ? r.text() : '').then(t => this.files.set(key, parse(t))).catch(() => { setTimeout(() => this.files.delete(key), 3000); }); }
    return this.files.get(key);
  }
  update(now) {
    if (now < this.next) return; this.next = now + 80;
    const { show } = this, id = show.id, own = isFile(id); if (id !== this.id) { this.id = id; this.unsure = false; this.current = null; this.tracks = []; this.applied = null; this.probe = 0; this.trouble = ''; }
    let say = ''; this.current = null;
    if (own) {
      const finds = show.state.finds?.[id], here = show.state.subs?.[id] || [], online = Object.entries(finds?.langs || {}).map(([lang, [count, exact, taken]]) => ({ label: nameOf(lang), lang, count, exact, taken }));
      this.tracks = [...here.map(label => { const o = online.find(k => k.label === label); return { label, ...(o?.taken != null && o) }; }), ...online.filter(o => !here.includes(o.label)).map(o => ({ ...o, online: true }))]; this.finds = finds;
      const label = this.chosen, t = this.track, ask = [id, finds?.title, label].join('\n');
      if (t?.online && !this.asked.has(ask)) { this.asked.add(ask); this.send('subget', { id, lang: t.lang, label: t.label, another: false }); }
      if (label && !t.online && show.position() >= 0 && show.loaded === id) {
        const s = this.timing, at = this.time, cues = this.current = this.cues(id, label, s.text), once = id + s.text; say = cues.filter(c => c[0] <= at && at < c[1]).map(c => c[2]).join('\n');
        if (cues.length > 40 && !s.by && !t.exact && this.busy === null && !this.listened.has(once) && document.visibilityState === 'visible' && this.canListen) { this.listened.add(once); this.lineUp(); }
      }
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
