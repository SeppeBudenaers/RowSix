// What hangs on the walls: posters of what is really on, and films that never quite got made.
import * as THREE from 'three';
import { canvasTex, rand } from './kit.js';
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

/** One long sock on a washing line. */
const sock = g => { g.beginPath(); g.moveTo(226, 160); g.lineTo(366, 160); g.lineTo(384, 500); g.quadraticCurveTo(396, 556, 470, 572); g.quadraticCurveTo(560, 592, 552, 650); g.quadraticCurveTo(544, 690, 470, 688); g.lineTo(290, 680); g.quadraticCurveTo(206, 668, 214, 560); g.closePath(); };

const ART = {
  worm(g, k) {
    k.sky('#2a0f0a', '#a33d12', '#f2a03c', '#ffd98a'); k.disc(560, 210, 62, '#fff1c8'); k.disc(660, 300, 26, '#ffe3a6');
    for (let i = 0; i < 4; i++) { g.fillStyle = ['#c96a22', '#ae5218', '#8a3d12', '#5e270d'][i]; g.beginPath(); g.moveTo(0, 620 + i * 80); for (let x = 0; x <= W; x += 20) g.lineTo(x, 610 + i * 78 + Math.sin(x / (150 - i * 14) + i * 2) * 34); g.lineTo(W, H); g.lineTo(0, H); g.fill(); }
    // The bucket, the size of a mountain.
    g.save(); g.translate(330, 420); const b = g.createLinearGradient(-170, 0, 170, 0); b.addColorStop(0, '#3b2115'); b.addColorStop(.4, '#a5714a'); b.addColorStop(1, '#2c160d'); g.fillStyle = b; g.beginPath(); g.moveTo(-165, -90); g.quadraticCurveTo(-190, 150, -120, 330); g.lineTo(120, 330); g.quadraticCurveTo(190, 150, 165, -90); g.fill(); g.strokeStyle = '#25120a88'; g.lineWidth = 9; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(0, -40 + i * 52, 172 - i * 7, 30, 0, .1, 3.04); g.stroke(); }
    g.fillStyle = '#7d4c31'; g.beginPath(); g.ellipse(0, -90, 180, 88, 0, 0, 7); g.fill(); g.fillStyle = '#1a0805'; g.beginPath(); g.ellipse(0, -92, 128, 58, 0, 0, 7); g.fill(); g.strokeStyle = '#fbe9c9'; g.lineWidth = 5; for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283; g.beginPath(); g.moveTo(Math.cos(a) * 130, -92 + Math.sin(a) * 60); g.lineTo(Math.cos(a) * 66, -92 + Math.sin(a) * 28); g.stroke(); } g.restore();
    g.fillStyle = '#1b0a05'; g.fillRect(596, 690, 12, 46); k.disc(602, 684, 9, '#1b0a05');
    k.title('SAND', '900 190px Urbanist', '#fff3d6', 890, 40); k.sub('Part two of a bucket', '700 44px Urbanist', '#ffd98a', 950); k.foot('You know the one. Stop giggling.');
  },
  door(g, k) {
    k.sky('#030818', '#0b2350', '#2f5f8f'); for (let i = 0; i < 160; i++) k.disc(rand() * W, rand() * 420, rand() * 2.2, '#ffffffcc');
    g.fillStyle = '#060c1c'; g.beginPath(); g.moveTo(40, 470); g.lineTo(560, 330); g.lineTo(640, 360); g.lineTo(580, 520); g.lineTo(60, 520); g.fill(); g.fillStyle = '#ffca6b'; for (let i = 0; i < 26; i++) g.fillRect(110 + i * 17, 458 - i * 4.4, 7, 7); for (let i = 0; i < 4; i++) { g.save(); g.translate(230 + i * 80, 410 - i * 21); g.rotate(-.2); g.fillStyle = '#0a1226'; g.fillRect(0, -84, 40, 90); g.fillStyle = '#b1562a'; g.fillRect(0, -84, 40, 26); g.restore(); }
    const s = g.createLinearGradient(0, 515, 0, H); s.addColorStop(0, '#0f3357'); s.addColorStop(1, '#020812'); g.fillStyle = s; g.fillRect(0, 515, W, H); g.strokeStyle = '#8fc3e833'; g.lineWidth = 3; for (let i = 0; i < 60; i++) { const y = 525 + rand() * 520, x = rand() * W; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 30 + rand() * 90, y); g.stroke(); }
    g.save(); g.translate(370, 690); g.rotate(-.06); g.transform(1, 0, -.35, .5, 0, 0); g.fillStyle = '#6b3d1f'; g.fillRect(-250, -130, 500, 260); g.strokeStyle = '#3d1f0e'; g.lineWidth = 12; for (const x of [-222, -62, 98]) for (const y of [-106, 12]) g.strokeRect(x, y, 128, 94); g.restore();
    for (const x of [270, 330, 415, 475]) { k.disc(x, 632, 20, '#e8b792'); g.fillStyle = ['#c44', '#eee', '#4a7', '#fc6'][(x / 60 | 0) % 4]; g.beginPath(); g.ellipse(x, 672, 26, 30, 0, 0, 7); g.fill(); }
    k.title('ROOM FOR\nFOUR', '900 118px Urbanist', '#fff', 850, 104); k.foot('It was a very big door. We measured.');
  },
  bomb(g, k) {
    g.fillStyle = '#ff4fa3'; g.fillRect(0, 0, W, H); g.save(); g.beginPath(); g.moveTo(W, 0); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.clip(); k.sky('#1a0d06', '#b34a12', '#120805'); g.restore();
    for (let i = 0; i < 12; i++) { g.save(); g.translate(190, 270); g.rotate(i * Math.PI / 6); g.fillStyle = '#ffffff30'; g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -420); g.lineTo(40, -420); g.fill(); g.restore(); }
    g.fillStyle = '#fff'; g.strokeStyle = '#d61c7c'; g.lineWidth = 10; g.beginPath(); g.roundRect(70, 260, 270, 86, 40); g.fill(); g.stroke(); g.fillStyle = '#ffd1e8'; g.beginPath(); g.moveTo(130, 262); g.lineTo(168, 196); g.lineTo(262, 196); g.lineTo(292, 262); g.fill(); g.stroke(); for (const x of [130, 282]) { k.disc(x, 346, 32, '#26262b'); k.disc(x, 346, 15, '#fff'); }
    const y = 540; k.disc(545, y - 90, 120, '#ffb347'); k.disc(545, y - 100, 88, '#ffe9a8'); for (const [x, d, r] of [[450, -60, 62], [640, -60, 62], [500, -150, 60], [596, -150, 60], [545, -180, 56]]) k.disc(x, y + d, r, '#ff8a2c99'); g.fillStyle = '#ffb347'; g.beginPath(); g.moveTo(505, y - 10); g.quadraticCurveTo(540, y + 90, 480, y + 190); g.lineTo(620, y + 190); g.quadraticCurveTo(556, y + 90, 588, y - 10); g.fill();
    k.title('PINK\n& BOOM', '900 150px Urbanist', '#fff', 830, 130); k.foot('One ticket. Five hours. Two very different moods.');
  },
  bat(g, k) {
    k.sky('#04060c', '#10233a', '#30546e'); k.disc(370, 330, 200, '#d8e6ee'); k.disc(430, 290, 34, '#c3d3dd'); k.disc(300, 400, 46, '#c3d3dd');
    g.fillStyle = '#05070d'; g.beginPath(); g.moveTo(370, 250); g.lineTo(392, 290); g.lineTo(420, 240); g.lineTo(424, 318); g.quadraticCurveTo(560, 250, 700, 300); g.quadraticCurveTo(640, 340, 628, 420); g.quadraticCurveTo(560, 372, 520, 440); g.quadraticCurveTo(450, 402, 370, 520); g.quadraticCurveTo(290, 402, 220, 440); g.quadraticCurveTo(180, 372, 112, 420); g.quadraticCurveTo(100, 340, 40, 300); g.quadraticCurveTo(180, 250, 316, 318); g.lineTo(320, 240); g.lineTo(348, 290); g.fill(); k.disc(352, 330, 8, '#e33'); k.disc(388, 330, 8, '#e33');
    g.save(); g.translate(560, 610); g.rotate(-.16); g.strokeStyle = '#e8483a'; g.lineWidth = 9; g.strokeRect(-150, -62, 300, 118); g.fillStyle = '#e8483a'; g.textAlign = 'center'; g.font = '900 46px Urbanist'; g.fillText('BACK AGAIN', 0, -8); g.font = '800 34px Urbanist'; g.fillText('nobody asked', 0, 36); g.restore();
    k.title("IT'S BAT\nTIME", '900 140px Urbanist', '#e9f4ff', 800, 124); k.foot('Seen by one person. Twice.');
  },
  block(g, k) {
    const s = 37, px = (x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x * s, y * s, w * s + 1, h * s + 1); }; for (let y = 0; y < 30; y++) for (let x = 0; x < 20; x++) px(x, y, y < 16 ? `hsl(205 70% ${72 - y * 1.3 + rand() * 1.5}%)` : y < 17 ? `hsl(105 45% ${36 + rand() * 9}%)` : `hsl(26 38% ${26 + rand() * 9}%)`);
    px(2, 2, '#fff', 4); px(1, 3, '#fff', 6); px(13, 4, '#fff', 5); px(12, 5, '#fff', 4);
    px(7, 9, '#f4f4ef', 6, 5); px(12, 7, '#f4f4ef', 3, 4); px(15, 8, '#f0a92b', 1, 1); px(14, 9, '#d9302c'); px(13, 8, '#17171a'); px(6, 10, '#dcdcd4', 1, 3); px(8, 14, '#f0a92b', 1, 2); px(11, 14, '#f0a92b', 1, 2);
    px(8, 6, '#2f8f8a', 3, 3); px(8, 3, '#5f9a4a', 3, 3); px(8, 4, '#17301a'); px(10, 4, '#17301a'); px(9, 5, '#17301a'); px(11, 6, '#5f9a4a', 2, 1);
    for (let i = 0; i < 26; i++) px(Math.floor(rand() * 20), Math.floor(rand() * 14), '#fff4cf', .45, .45);
    k.title('SQUARE\nCHICKEN', '900 142px Urbanist', '#fff', 760, 128); k.foot('Say his name in the chat. Hold on to your popcorn.');
  },
  dance(g, k) {
    k.sky('#1b2350', '#3d4f96', '#c9a27a'); g.strokeStyle = '#ffffff26'; g.lineWidth = 26; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(W / 2, 640, 150 + i * 90, Math.PI, 0); g.stroke(); }
    g.save(); g.translate(W / 2, 700); g.scale(3.1, 3.1); dancer(g, .35); g.restore();
    k.title("DON'T\nPRESS F", '900 140px Urbanist', '#fff', 850, 124); k.foot('We are not strangers to posters.');
  },
  sock(g, k) {
    k.sky('#0c0a1c', '#2a1c4a', '#5b2f57'); g.fillStyle = '#ffeec022'; g.beginPath(); g.moveTo(330, 0); g.lineTo(410, 0); g.lineTo(650, 720); g.lineTo(90, 720); g.fill(); g.fillStyle = '#160f2a'; g.fillRect(0, 690, W, H); g.fillStyle = '#ffe9b433'; g.beginPath(); g.ellipse(W / 2, 712, 290, 46, 0, 0, 7); g.fill();
    g.strokeStyle = '#d9d2ea'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 118); g.quadraticCurveTo(W / 2, 176, W, 118); g.stroke(); g.fillStyle = '#c99a5b'; for (const x of [236, 330]) { g.beginPath(); g.roundRect(x, 126, 17, 62, 6); g.fill(); } g.strokeStyle = '#ffffff55'; g.lineWidth = 4; g.setLineDash([14, 13]);  g.setLineDash([]);
    g.save(); g.beginPath(); sock(g); g.fillStyle = '#ff6f4e'; g.fill(); g.clip(); for (let i = 0; i < 11; i++) { g.fillStyle = i % 2 ? '#fff4dc' : '#ff6f4e'; g.fillRect(0, 160 + i * 40, W, 40); } g.fillStyle = '#2f9e96'; g.fillRect(200, 150, 190, 52); g.beginPath(); g.arc(258, 606, 74, 0, 7); g.arc(500, 640, 78, 0, 7); g.fill(); g.restore(); k.disc(300, 420, 15, '#fff'); k.disc(350, 420, 15, '#fff'); k.disc(303, 425, 7, '#1a1026'); k.disc(353, 425, 7, '#1a1026'); g.strokeStyle = '#1a1026'; g.lineWidth = 6; g.beginPath(); g.arc(327, 476, 20, 3.6, 5.8); g.stroke(); k.disc(292, 448, 7, '#8fd8ff');
    k.title('SOCK 2', '900 160px Urbanist', '#fff', 868, 40); k.sub('The other one', '700 60px Urbanist', '#ffb59f', 944); k.foot('He went into the dryer as a pair.');
  },
  buffer(g, k) {
    k.sky('#2b1140', '#a3315a', '#ff8a4c', '#ffd68a'); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.strokeStyle = `rgba(255,255,255,${.12 + i / 11 * .88})`; g.lineWidth = 34; g.lineCap = 'round'; g.beginPath(); g.moveTo(W / 2 + Math.cos(a) * 104, 372 + Math.sin(a) * 104); g.lineTo(W / 2 + Math.cos(a) * 190, 372 + Math.sin(a) * 190); g.stroke(); }
    g.fillStyle = '#7a2a3a'; g.beginPath(); g.moveTo(0, 520); for (const [x, y] of [[90, 520], [110, 440], [230, 436], [250, 530], [520, 540], [540, 470], [640, 466], [668, 520], [W, 524]]) g.lineTo(x, y); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.fillStyle = '#3a1226'; g.beginPath(); g.moveTo(0, 636); g.quadraticCurveTo(W / 2, 590, W, 640); g.lineTo(W, H); g.lineTo(0, H); g.fill();
    g.strokeStyle = '#1d0915'; g.lineWidth = 30; g.beginPath(); g.moveTo(622, 660); g.lineTo(622, 470); g.moveTo(622, 580); g.lineTo(568, 580); g.lineTo(568, 520); g.moveTo(622, 550); g.lineTo(676, 550); g.lineTo(676, 500); g.stroke();
    g.fillStyle = '#1d0915'; g.beginPath(); g.ellipse(300, 478, 66, 13, 0, 0, 7); g.roundRect(268, 436, 64, 42, 14); g.fill(); k.disc(300, 496, 25, '#1d0915'); g.beginPath(); g.moveTo(262, 520); g.lineTo(338, 520); g.lineTo(352, 624); g.lineTo(248, 624); g.fill(); g.lineWidth = 20; g.beginPath(); g.moveTo(280, 610); g.lineTo(266, 706); g.moveTo(320, 610); g.lineTo(334, 706); g.moveTo(264, 536); g.lineTo(234, 590); g.lineTo(262, 610); g.moveTo(336, 536); g.lineTo(366, 590); g.lineTo(338, 610); g.stroke();
    g.fillStyle = '#ffffff44'; g.beginPath(); g.roundRect(80, 762, 580, 16, 8); g.fill(); g.fillStyle = '#ff4a3d'; g.beginPath(); g.roundRect(80, 762, 548, 16, 8); g.fill(); k.disc(628, 770, 17, '#ff4a3d');
    k.title('BUFFERING', '900 124px Urbanist', '#fff', 900, 40); k.sub('A very slow western', '700 50px Urbanist', '#ffd68a', 962); k.foot('99% finished. It has been 99% for years.');
  },
  park(g, k) {
    // A car park without an end: every line runs to one point, and every pillar looks like the last one.
    k.sky('#0a1f24', '#12464a', '#0d2a30'); const X = 370, Y = 400; g.fillStyle = '#17595a'; g.beginPath(); g.moveTo(0, Y + 330); g.lineTo(X - 14, Y); g.lineTo(X + 14, Y); g.lineTo(W, Y + 330); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.fillStyle = '#071519'; g.beginPath(); g.moveTo(0, 0); g.lineTo(X - 14, Y - 8); g.lineTo(X + 14, Y - 8); g.lineTo(W, 0); g.fill();
    g.strokeStyle = '#f4e27a'; for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { const d = 1.62 ** -i, x = X + s * 175 * d, y = Y + 330 * d; g.lineWidth = 11 * d; g.beginPath(); g.moveTo(x, y); g.lineTo(x + s * 230 * d, y); g.stroke(); }
    for (let i = 7; i >= 0; i--) { const d = 1.5 ** -i, w = 74 * d, h = 360 * d; for (const s of [-1, 1]) { const x = X + s * 300 * d; g.fillStyle = `hsl(182 38% ${9 + i * 3.4}%)`; g.fillRect(x - w / 2, Y - h * .96, w, h * 1.86); g.fillStyle = '#ff7a3d'; g.fillRect(x - w / 2, Y - h * .02, w, h * .3); g.fillStyle = '#fff'; g.font = `900 ${Math.max(2, 62 * d)}px Urbanist`; g.textAlign = 'center'; g.fillText('7', x, Y + h * .2); } g.fillStyle = '#e9fff2'; g.shadowColor = '#9dffd0'; g.shadowBlur = 40 * d; g.fillRect(X - 52 * d, Y - 372 * d, 104 * d, 12 * d); g.shadowBlur = 0; }
    // Somebody holds up a key, and somewhere far away nothing answers.
    g.fillStyle = '#05090c'; g.beginPath(); g.ellipse(X, 706, 76, 13, 0, 0, 7); g.fill(); k.disc(X, 498, 25, '#0b0f14'); g.beginPath(); g.moveTo(X - 40, 528); g.lineTo(X + 40, 528); g.lineTo(X + 34, 632); g.lineTo(X - 34, 632); g.fill(); g.strokeStyle = '#0b0f14'; g.lineCap = 'round'; g.lineWidth = 21; g.beginPath(); g.moveTo(X - 18, 626); g.lineTo(X - 24, 700); g.moveTo(X + 18, 626); g.lineTo(X + 24, 700); g.moveTo(X + 32, 540); g.lineTo(X + 76, 506); g.lineTo(X + 74, 452); g.moveTo(X - 33, 540); g.lineTo(X - 52, 600); g.stroke(); g.fillStyle = '#ffd23c'; g.beginPath(); g.roundRect(X + 64, 424, 20, 32, 6); g.fill(); g.strokeStyle = '#ffd23c'; g.lineWidth = 5; for (const r of [28, 46, 64]) { g.beginPath(); g.arc(X + 74, 424, r, -2.2, -.95); g.stroke(); }
    k.title('LEVEL 7', '900 156px Urbanist', '#fff', 858, 40); k.sub('Or was it level 6?', '700 56px Urbanist', '#ffb08a', 936); k.foot('They only wanted to go home.');
  },
  shark(g, k) {
    k.sky('#bfe6f5', '#5fb4d6', '#0d5f8c', '#04203a'); g.fillStyle = '#e9f7fc'; g.fillRect(0, 288, W, 6); g.fillStyle = '#c8452f'; g.beginPath(); g.moveTo(310, 262); g.lineTo(430, 262); g.lineTo(412, 294); g.lineTo(328, 294); g.fill(); g.fillStyle = '#fff'; g.fillRect(352, 236, 30, 26); k.disc(396, 250, 9, '#e8b792');
    g.fillStyle = '#5d6f7c'; g.beginPath(); g.moveTo(370, 380); g.bezierCurveTo(520, 480, 640, 700, 660, H); g.lineTo(80, H); g.bezierCurveTo(100, 700, 220, 480, 370, 380); g.fill(); g.fillStyle = '#eef3f5'; g.beginPath(); g.moveTo(370, 560); g.bezierCurveTo(480, 600, 540, 760, 550, H); g.lineTo(190, H); g.bezierCurveTo(200, 760, 260, 600, 370, 560); g.fill();
    g.fillStyle = '#5a0f14'; g.beginPath(); g.moveTo(230, 690); g.quadraticCurveTo(370, 520, 510, 690); g.quadraticCurveTo(370, 770, 230, 690); g.fill(); g.fillStyle = '#fff'; for (let i = 0; i < 11; i++) { const x = 246 + i * 23.5, t = (i - 5) / 5; g.beginPath(); g.moveTo(x, 672 - (1 - t * t) * 64); g.lineTo(x + 24, 672 - (1 - t * t) * 64); g.lineTo(x + 12, 712 - (1 - t * t) * 64); g.fill(); } k.disc(268, 575, 15, '#0b1116'); k.disc(472, 575, 15, '#0b1116');
    k.title('BIGGER\nSCREEN', '900 150px Urbanist', '#fff', 850, 132); k.foot("You're going to need one. Room 1 has it.");
  },
};
/** These hang in a row around the corner, next to what is on in room 1, and these on the other side, next to room 4. */
export const ROW = ['sock', 'dance'], FAR = ['buffer', 'park'];
export const COMING = Object.keys(ART).filter(k => !ROW.includes(k) && !FAR.includes(k));
export const fakePoster = kind => canvasTex(W, H, g => {
  const k = {
    sky: (...c) => { const s = g.createLinearGradient(0, 0, 0, H); c.forEach((q, i) => s.addColorStop(i / (c.length - 1), q)); g.fillStyle = s; g.fillRect(0, 0, W, H); },
    disc: (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); },
    title: (t, font, color, y, step) => { g.textAlign = 'center'; g.font = font; g.shadowColor = '#000a'; g.shadowBlur = 24; g.fillStyle = color; t.split('\n').forEach((l, i) => g.fillText(l, W / 2, y + i * step, W * .9)); g.shadowBlur = 0; },
    sub: (t, font, color, y) => { g.font = font; g.fillStyle = color; g.fillText(t, W / 2, y, W * .9); },
    foot: t => { g.fillStyle = '#000000a0'; g.fillRect(0, H - 88, W, 88); g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '700 32px Urbanist'; g.fillText(t, W / 2, H - 34, W * .92); },
  };
  ART[kind](g, k);
});
