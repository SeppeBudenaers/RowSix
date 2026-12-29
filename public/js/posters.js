// Posters of what is really on. All others are SVG files in public/library/pictures.
import * as THREE from 'three';
import { still } from './films.js';

const W = 740, H = 1090;
const fit = (g, text, width, lines) => { // wraps, and ends in an ellipsis if it has to
  const out = []; let line = ''; for (const w of text.split(/\s+/)) { if (line && g.measureText(line + ' ' + w).width > width) { out.push(line); line = w; } else line = line ? line + ' ' + w : w; } out.push(line);
  if (out.length > lines) { out.length = lines; while (g.measureText(out[lines - 1] + '…').width > width) out[lines - 1] = out[lines - 1].slice(0, -1); out[lines - 1] += '…'; } return out;
};
/** A frame beside a door. draw({ id, title, playing }) paints the film that is on, or next. */
export function livePoster(venue, next) {
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; let key = '', want = null, image = null;
  const hex = venue.color, paint = s => {
    const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#16225e'); bg.addColorStop(1, '#070b20'); g.fillStyle = bg; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'alphabetic';
    const top = 660; g.save(); g.beginPath(); g.rect(0, 0, W, top); g.clip();
    if (image?.complete && image.naturalWidth) { const k = Math.max(W / image.naturalWidth, top / image.naturalHeight) * 1.04, w = image.naturalWidth * k, h = image.naturalHeight * k; g.drawImage(image, (W - w) / 2, (top - h) / 2, w, h); }
    else { g.fillStyle = hex + '26'; g.beginPath(); g.arc(W / 2, 330, 250, 0, 7); g.fill(); g.fillStyle = hex; g.textAlign = 'center'; g.font = '900 360px Urbanist'; g.fillText(venue.no, W / 2, 455); g.textAlign = 'left'; }
    const f = g.createLinearGradient(0, top - 260, 0, top); f.addColorStop(0, '#0b123500'); f.addColorStop(1, '#0b1235'); g.fillStyle = f; g.fillRect(0, top - 260, W, 260); g.restore(); g.fillStyle = '#0b1235'; g.fillRect(0, top - 1, W, H);
    g.fillStyle = next ? '#ffffff' : '#ffb52a'; g.fillRect(0, 0, W, 78); g.fillStyle = '#0b1235'; g.font = '900 46px Urbanist'; g.fillText(next ? 'Up next' : s.playing ? 'Now showing' : 'Showing here', 36, 55);
    g.textAlign = 'right'; g.fillText(`Room ${venue.no}`, W - 36, 55); g.textAlign = 'left';
    g.fillStyle = '#fff'; g.font = '900 66px Urbanist'; fit(g, s.title || (s.id ? 'A surprise' : 'Pick something'), W - 72, 4).forEach((l, i) => g.fillText(l, 36, 708 + i * 70));
    g.fillStyle = hex; g.font = venue.font.replace(/\d+px/, '54px'); g.fillText(venue.title, 36, H - 44); g.fillStyle = '#aab4dc'; g.font = '700 32px Urbanist'; g.textAlign = 'right'; g.fillText(next ? (s.id ? 'after this film' : 'the queue is open') : s.playing ? 'walk in quietly' : 'seats free', W - 36, H - 46);
    t.needsUpdate = true;
  };
  return { map: t, draw(s) { const k = [s.id, s.title, s.playing].join('|'); if (k === key) return; key = k; if (s.id !== want) { want = s.id; image = null; if (s.id) { const im = image = new Image(); im.crossOrigin = 'anonymous'; im.onload = () => { if (im === image) { key = ''; paint(s); } }; im.src = still(s.id); } } paint(s); } };
}

/** A man in a long coat who cannot stand still. Feet at the origin, about 150 high; `t` counts beats. */
export function dancer(g, t) {
  const s = Math.sin(t * Math.PI), sway = s * 9, dip = Math.abs(Math.cos(t * Math.PI)) * 5, line = (w, c, ...p) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
  g.lineCap = g.lineJoin = 'round'; const hip = [sway, -68 + dip], neck = [sway * 1.35, -118 + dip];
  line(11, '#17181d', [hip[0] - 7, hip[1]], [-10 + sway * .2 - (s < 0 ? 7 : 0), -34], [-16 + (s < 0 ? -10 : 2), 0]); line(11, '#17181d', [hip[0] + 7, hip[1]], [10 + sway * .2 + (s > 0 ? 7 : 0), -34], [16 + (s > 0 ? 10 : -2), 0]);
  g.fillStyle = '#c8a877'; g.beginPath(); g.moveTo(neck[0] - 20, neck[1] + 4); g.lineTo(neck[0] + 20, neck[1] + 4); g.lineTo(hip[0] + 24 + s * 6, hip[1] + 34); g.lineTo(hip[0] - 24 + s * 6, hip[1] + 34); g.fill();
  g.fillStyle = '#17181d'; g.beginPath(); g.moveTo(neck[0] - 7, neck[1] + 2); g.lineTo(neck[0] + 7, neck[1] + 2); g.lineTo(hip[0] + 2, hip[1] + 4); g.lineTo(hip[0] - 2, hip[1] + 4); g.fill(); line(4, '#8d6f42', [hip[0] - 21, hip[1] + 1], [hip[0] + 21, hip[1] + 1]);
  line(10, '#b99763', [neck[0] - 18, neck[1] + 8], [neck[0] - 34, neck[1] + 28 - s * 8], [neck[0] - 20 - s * 14, neck[1] + 40 - s * 24]); line(10, '#b99763', [neck[0] + 18, neck[1] + 8], [neck[0] + 34, neck[1] + 28 + s * 8], [neck[0] + 20 - s * 14, neck[1] + 40 + s * 24]);
  g.fillStyle = '#eec6a4'; g.beginPath(); g.ellipse(neck[0], neck[1] - 14, 12, 15, s * .12, 0, 7); g.fill(); g.fillStyle = '#a4512a'; g.beginPath(); g.ellipse(neck[0] + 1, neck[1] - 27, 14, 8, -.2 + s * .1, 0, 7); g.fill(); g.fillStyle = '#20242c'; for (const x of [-4, 4]) g.fillRect(neck[0] + x - 1, neck[1] - 15, 2.4, 2.4); line(1.6, '#8d4b3c', [neck[0] - 3, neck[1] - 6], [neck[0] + 4, neck[1] - 7]);
}
