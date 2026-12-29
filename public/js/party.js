// "party" in the chat, as the whole message: the whole room throws its arms up, claps, yells and throws popcorn, like in the ads.
import * as THREE from 'three';
import { clamp } from './kit.js';

export const isParty = text => /^\/?\s*party[\s!.🎉🥳🍿]*$/iu.test(text), LONG = 6.5;
/** Seconds between two parties in one room. The open lobbies are full of strangers who came for the film. */
const REST = { own: 15, open: 120 }, SMOOTH = t => t * t * (3 - 2 * t);
/** What is written over the picture: [moment, text, kind]. The places are in style.css. */
const WORDS = [[0, 'PARTY!', 'a'], [1.1, 'RAAAH', 'b'], [2, 'RAAAAAH', 'c'], [3.3, 'POPCORN!', 'd']];

/** `w.throwAll(cheer)` lets the popcorn fly, `w.arm()` gives your own skin and sleeve, `w.here()` the others in your room. */
export function party(w) {
  const last = {}, root = document.getElementById('party'), arms = new THREE.Group(), pair = []; let t = LONG, zone = null, todo = [];
  function build() {
    const { skin, sleeve } = w.arm(), put = (g, geo, m, x, y, z, rx = 0, rz = 0) => { const k = new THREE.Mesh(geo, m); k.position.set(x, y, z); k.rotation.set(rx, 0, rz); g.add(k); };
    // Wrist and palm are one piece: round where it leaves the sleeve, flat where the fingers start.
    const palm = new THREE.LatheGeometry(new THREE.CatmullRomCurve3([[.026, -.03], [.026, .012], [.032, .036], [.0425, .064], [.0445, .088], [.038, .109], [.02, .121], [0, .123]].map(([x, y]) => new THREE.Vector3(x, y, 0))).getPoints(40).map(p => new THREE.Vector2(Math.max(0, p.x), p.y)), 36), at = palm.attributes.position;
    for (let i = 0; i < at.count; i++) at.setZ(i, at.getZ(i) * (1 - .52 * SMOOTH(clamp((at.getY(i) - .005) / .075)))); palm.computeVertexNormals();
    for (const s of [-1, 1]) {
      // An open hand with the palm to the front. The origin is the wrist; the sleeve runs down out of sight.
      const g = new THREE.Group(); put(g, new THREE.CylinderGeometry(.037, .064, .5, 28), sleeve, 0, -.25, 0); put(g, new THREE.TorusGeometry(.036, .009, 10, 28), sleeve, 0, 0, 0, Math.PI / 2);
      put(g, palm, skin, 0, 0, 0);
      [[-.031, .1, .046, .2], [-.0105, .11, .056, .06], [.0105, .11, .053, -.06], [.031, .1, .04, -.2]].forEach(([x, y, l, a]) => put(g, new THREE.CapsuleGeometry(.0112, l, 6, 14).translate(0, l / 2, 0), skin, x * s, y, 0, -.12, a * s));
      put(g, new THREE.CapsuleGeometry(.0125, .042, 6, 14).translate(0, .021, 0), skin, -s * .036, .048, 0, -.15, s * .85);
      g.traverse(o => { o.castShadow = false; }); arms.add(g); pair.push([g, s]);
    }
    arms.visible = false; w.camera.add(arms);
  }
  const word = ([, text, kind]) => { const b = document.createElement('b'); b.className = kind; b.textContent = text; root.append(b); setTimeout(() => b.remove(), 1900); };
  const P = {
    /** Seconds until this room can have its next one. */
    wait: (room, at) => Math.max(0, Math.ceil((last[room] ?? -1e9) + (w.open() ? REST.open : REST.own) - at)),
    /** Somebody asked for one. False when the room had one just now. */
    heard(room, at) { if (P.wait(room, at) > 0) return false; last[room] = at; return true; },
    start(from) {
      if (!pair.length) build(); zone = w.zone(); t = 0; root.replaceChildren(); w.throwAll(LONG); w.sound();
      todo = WORDS.map(l => [l[0], () => word(l)]); from?.say('PARTY!');
      for (const p of w.here()) for (let at = p === from ? 2 : .2 + Math.random() * .8; at < LONG - 1; at += 2.5) todo.push([at, () => p.quiet.k || p.say('👏', true)]);
    },
    get on() { return t < LONG; },
    /** `free` tells which of your hands can go up: 2 both, 1 only the left, 0 none. */
    update(dt, free) {
      if (t >= LONG) return; t += dt; if (w.zone() !== zone) { t = LONG; root.replaceChildren(); }
      todo = todo.filter(([at, act]) => at > t || act()); const up = SMOOTH(clamp(Math.min(t / .35, (LONG - t) / .5)));
      arms.visible = t < LONG && free > 0;
      for (const [g, s] of pair) { g.visible = free > 1 || s < 0; const beat = Math.sin(t * 13 + s); g.position.set(s * (.36 + beat * .018), -.62 + up * .44 + Math.abs(beat) * .03, -.62); g.rotation.set(-.12, 0, -s * (.16 + beat * .1)); }
    },
  };
  return P;
}
