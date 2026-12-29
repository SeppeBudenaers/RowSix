// The Character app on the tablet: your figure on a turntable, with everything it can wear beside it.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { COLORS, SKIN, HAIR_COLORS, OUTFITS, HAIRS, BEARDS, HATS, GLASSES, HOUSES, houseOf, figure, wear, surprise } from './looks.js';

const named = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.name || v]));
// swatches: [slot, { value: css colour }, title]; cards: [slot, { value: name }, close-up of the head]
const TABS = {
  Outfit: { swatches: ['color', Object.fromEntries(Object.keys(COLORS).map(c => [c, c])), 'Colour'], cards: [['outfit', named(OUTFITS), false]] },
  Hair: { swatches: ['tint', HAIR_COLORS, 'Hair colour'], cards: [['hair', HAIRS, true]] },
  Face: { swatches: ['skin', SKIN, 'Skin'], cards: [['beard', BEARDS, true], ['glasses', GLASSES, true]] },
  Hats: { swatches: ['color', Object.fromEntries(Object.keys(COLORS).map(c => [c, c])), 'Colour'], cards: [['hat', HATS, true]] },
};
const label = (slot, k) => slot === 'color' ? COLORS[k] : k[0].toUpperCase() + k.slice(1);

export function characterApp(root, { get, set }) {
  const canvas = root.querySelector('canvas'), chips = root.querySelector('.chips'), box = root.querySelector('.options'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // Far above the cinema, where none of its lamps reach.
  const HIGH = 500, SHOT = 176; let tab = 'Outfit', gl, scene, table, camera, small, disc, fig, shown = '', turn = .35, spin = 0, drag = null, last = 0, running = false, queue = [], pop = 0;

  function open() {
    gl = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = .8;
    scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(gl).fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .55;
    const lamp = (c, k, x, y, z) => { const l = new THREE.DirectionalLight(c, k); l.position.set(x, HIGH + y, z); l.target.position.set(0, HIGH + 1, 0); scene.add(l, l.target); };
    lamp(0xfff0dc, 2.4, -2, 3.2, 3); lamp(0x9db8ff, 1.5, 3, 2, -2.5); lamp(0xffffff, .6, 2, 1, 3);
    table = new THREE.Group(); table.position.y = HIGH; scene.add(table);
    disc = new THREE.Mesh(new THREE.CylinderGeometry(.52, .56, .05, 64), new THREE.MeshStandardMaterial({ color: 0x2a3a86, roughness: .5 })); disc.position.y = HIGH - .03; scene.add(disc);
    camera = new THREE.PerspectiveCamera(27, 1, .1, 20); small = new THREE.PerspectiveCamera(24, 1, .1, 20);
  }
  function rebuild() {
    const look = get(), key = JSON.stringify(look); if (key === shown) return; if (shown) pop = 1; shown = key;
    if (fig) table.remove(fig.root); fig = figure(look); fig.sit(false); table.add(fig.root); idle(0);
  }
  /** Breathing, and arms that hang a little loose. */
  function idle(t) { const b = Math.sin(t * 1.6); fig.arms.forEach((a, i) => { a.rotation.x = .04 + b * .03 * (i ? 1 : -1); a.lower.rotation.x = .2; }); fig.head.rotation.set(b * .015, Math.sin(t * .5) * .12, 0); }

  function frame(ms) {
    if (root.hidden) { running = false; return; } requestAnimationFrame(frame); const dt = Math.min(.1, (ms - last) / 1000); last = ms;
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    const r = Math.min(devicePixelRatio, 2); if (canvas.width !== Math.round(w * r) || canvas.height !== Math.round(h * r)) { gl.setPixelRatio(r); gl.setSize(w, h, false); }
    for (let i = 0; i < 2 && queue.length; i++) shoot(queue.shift());
    if (drag === null) { turn += spin * dt; spin *= Math.exp(-3 * dt); }
    pop = Math.max(0, pop - dt * 4); fig.root.scale.setScalar(still ? 1 : 1 + Math.sin(pop * Math.PI) * .03); if (!still) idle(ms / 1000);
    table.rotation.y = Math.PI + turn; camera.aspect = w / h; const up = Math.max(0, fig.tall - .4), far = Math.max(5.1, 3.0 / camera.aspect) + up * 2.9; camera.position.set(0, HIGH + 1.2 + up * .5, far); camera.lookAt(0, HIGH + .93 + up * .62, 0); camera.updateProjectionMatrix(); gl.render(scene, camera);
  }
  /** One small picture on a card, made with the same renderer between two frames. */
  function shoot({ canvas: c, look, close, key }) {
    if (!c.isConnected) return; c.parentNode.shot = key; const f = figure(look), r = gl.getPixelRatio(), side = Math.min(SHOT / r, canvas.width / r, canvas.height / r), px = side * r; f.sit(false); for (const a of f.arms) a.lower.rotation.x = .2; fig.root.visible = disc.visible = false; table.add(f.root); table.rotation.y = Math.PI + .45;
    const up = Math.max(0, f.tall - .4); small.position.set(0, HIGH + (close ? 1.75 : 1.2) + up * .5, (close ? 1.75 : 4.9) + up * 3.2); small.lookAt(0, HIGH + (close ? 1.69 : 1.02) + up * .5, 0); 
    // In a corner of the big picture, which is drawn over it before anybody sees: resizing the canvas for each card would take far longer.
    gl.setViewport(0, 0, side, side); gl.setScissor(0, 0, side, side); gl.setScissorTest(true); gl.render(scene, small); gl.setScissorTest(false); gl.setViewport(0, 0, canvas.width / r, canvas.height / r);
    const g = c.getContext('2d'); g.clearRect(0, 0, SHOT, SHOT); g.drawImage(canvas, 0, canvas.height - px, px, px, 0, 0, SHOT, SHOT); table.remove(f.root); fig.root.visible = disc.visible = true;
  }

  const dressed = (look, slot, k) => slot === 'outfit' ? wear(look, k) : { ...look, [slot]: k };
  function choose(look) { set(look); rebuild(); if (tab === 'Outfit' && houses !== (look.outfit === 'school')) row().scrollIntoView({ block: 'nearest' }); mark(); }
  function mark() { const look = get(); for (const b of box.querySelectorAll('[data-slot]')) b.setAttribute('aria-pressed', (houses && b.dataset.slot === 'color' ? houseOf(look.color) : look[b.dataset.slot]) === b.dataset.value); pictures(); }
  /** Cards show the choice on you, so they are taken again when the rest of you changes. */
  function pictures() {
    const look = get(); queue = [];
    for (const b of box.querySelectorAll('.card')) {
      const { slot, value } = b.dataset, close = b.dataset.close === 'true'; let l = dressed(look, slot, value); if (slot === 'hair') l = { ...l, hat: 'none', glasses: 'none' }; if (slot === 'beard') l = { ...l, hat: 'none' }; if (slot === 'glasses') l = { ...l, hat: 'none' };
      const key = JSON.stringify(l); if (b.shot !== key) queue.push({ canvas: b.firstChild, look: l, close, key });
    }
  }
  const button = (s, v, cls) => { const b = document.createElement('button'); b.type = 'button'; b.className = cls; b.dataset.slot = s; b.dataset.value = v; b.onclick = () => choose(dressed(get(), s, v)); return b; };
  /** The colours above the cards. In the school uniform they are its four houses, by name. */
  let houses = false;
  function row() {
    houses = tab === 'Outfit' && get().outfit === 'school'; const [slot, colors, title] = houses ? ['color', Object.fromEntries(Object.entries(HOUSES).map(([k, h]) => [k, h[1]])), 'House'] : TABS[tab].swatches, el = document.createElement('div'); el.className = 'swatches'; el.role = 'group'; el.ariaLabel = title;
    el.append(...Object.entries(colors).map(([k, css]) => { const b = button(slot, k, houses ? 'house' : 'swatch'); b.style.setProperty('--c', css); if (houses) { b.style.setProperty('--d', HOUSES[k][2]); b.textContent = HOUSES[k][0]; } else b.title = b.ariaLabel = label(slot, k); return b; }));
    const old = box.querySelector('.swatches'); if (old) old.replaceWith(el); return el;
  }
  function build() {
    const { cards } = TABS[tab]; for (const c of chips.children) c.setAttribute('aria-pressed', c.textContent === tab);
    const grids = cards.map(([s, names, close]) => { const g = document.createElement('div'); g.className = 'wear'; g.append(...Object.entries(names).map(([k, name]) => { const b = button(s, k, 'card'), c = document.createElement('canvas'); c.width = c.height = SHOT; b.dataset.close = close; b.append(c, name); return b; })); return g; });
    box.replaceChildren(); box.append(row(), ...grids); box.scrollTop = 0; mark();
  }

  chips.replaceChildren(...Object.keys(TABS).map(t => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.onclick = () => { tab = t; build(); }; return b; }));
  root.querySelector('#c-surprise').onclick = () => choose(surprise(get()));
  canvas.onpointerdown = e => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); };
  canvas.onpointermove = e => { if (drag === null) return; const by = (e.clientX - drag) * .012; drag = e.clientX; turn += by; spin = by * 40; };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  return { show() { if (!gl) open(); rebuild(); pop = 0; build(); if (!running) { running = true; last = performance.now(); requestAnimationFrame(frame); } } };
}
