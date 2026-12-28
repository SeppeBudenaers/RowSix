// Pictures along the timeline, to see where you are going while you scrub.
import { isFile, own, source } from './films.js';

const sheets = new Map(), W = 214;
const sheet = id => { if (!sheets.has(id)) sheets.set(id, fetch('/api/youtube?frames=' + id).then(r => r.ok ? r.json() : Promise.reject()).catch(() => { setTimeout(() => sheets.delete(id), 15000); return { count: 0 }; })); return sheets.get(id); };
/** Fetch the list ahead of time, so the first picture is there when the mouse is. */
export const ready = id => { if (id && !isFile(id)) sheet(id); };

/** A small window in `box`; `show(id, t)` puts the picture at second t in it. */
export function peek(box) {
  let last = 0, video = null, want = null; const hide = () => { box.hidden = true; };
  function frame() { if (want === null || video.seeking || video.readyState < 1) return; const t = want; want = null; if (Math.abs(video.currentTime - t) > .3) video.currentTime = t; }
  function film(id, t) {
    if (video?.dataset.id !== id) { stop(); video = Object.assign(document.createElement('video'), { muted: true, preload: 'auto', src: source(id) }); video.dataset.id = id; video.onseeked = () => { box.hidden = false; frame(); }; video.onloadedmetadata = frame; box.style.cssText = `width:${W}px;height:${W * 9 / 16}px`; box.replaceChildren(video); }
    want = t; frame();
  }
  function stop() { if (video) { video.removeAttribute('src'); video.load(); video = null; } want = null; box.replaceChildren(); hide(); }
  return {
    stop,
    async show(id, t, complete) {
      const mine = ++last; if (isFile(id)) { if (complete || own(id)) film(id, t); else stop(); return; }
      if (video) stop(); const s = await sheet(id); if (mine !== last) return; if (!s.count) return hide();
      const i = Math.min(s.count - 1, Math.floor(t / s.every)), per = s.cols * s.rows, n = Math.floor(i / per), at = i % per, k = Math.min(W / s.w, 150 / s.h), w = s.w * k, h = s.h * k, url = s.url.replace('$M', n);
      const im = new Image(); im.src = url; try { await im.decode(); } catch { if (mine === last) hide(); return; } if (mine !== last) return;
      // The last sheet can hold fewer rows, so its own height counts.
      box.style.cssText = `width:${w}px;height:${h}px;background:url("${url}") ${-(at % s.cols) * w}px ${-Math.floor(at / s.cols) * h}px / ${im.naturalWidth * k}px ${im.naturalHeight * k}px`; box.hidden = false;
    },
  };
}
