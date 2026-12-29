// Twelve keys that you really press, and a small display: on the telephone in the lobby and on the keypad from the library.
// What you type stays between you and the phone. rules.js knows which codes there are.
import * as THREE from 'three';
import { canvasTex, mat, plane } from './kit.js';

const KEYS = [...'123456789*0#'], hub = { codes: () => false, enter: () => null, sound: () => {} };
/** rules.js fills this in: codes(id), enter(id, digits, sure) and sound(name, key). */
export const connect = h => Object.assign(hub, h);
let faces = null; const looks = () => faces ??= KEYS.map(k => new THREE.MeshStandardMaterial({ color: 0x20242a, roughness: .4, emissive: 0xffffff, emissiveIntensity: .7, emissiveMap: canvasTex(96, 96, g => { g.fillStyle = '#17212b'; g.fillRect(0, 0, 96, 96); g.fillStyle = '#eef8ff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 62px Urbanist'; g.fillText(k, 48, k === '*' ? 62 : 51); }) }));

/** Puts the keys on `face`, around its middle: `step` is from key to key and `key` how large they are; `shown` is where the display goes: [x, y, z, width, height]. */
export function dialer(face, id, { step = [.045, .042], key = [.037, .033], z = 0, shown, open = () => true }) {
  const caps = KEYS.map((k, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(key[0], key[1], .012), looks()[i]); m.position.set((i % 3 - 1) * step[0], (1.5 - Math.floor(i / 3)) * step[1], z); face.add(m); return m; });
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * shown[4] / shown[3]); const g = c.getContext('2d'), map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; const glass = new THREE.MeshBasicMaterial({ map }); glass.color.setScalar(1.4); glass.userData.single = true; face.add(plane(glass, shown[3], shown[4], ...shown.slice(0, 3)));
  let typed = '', told = '', over = -1, quiet = 0; const ray = new THREE.Ray(), back = new THREE.Matrix4(), hit = new THREE.Vector3(), front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -z - .006);
  const draw = () => { g.fillStyle = '#04121c'; g.fillRect(0, 0, c.width, c.height); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = told === 'OK' ? '#7dffb0' : told ? '#ff6a5a' : '#bff3ff'; g.font = `700 ${c.height * .7}px Urbanist`; g.fillText(told || typed || '– – –', 256, c.height * .54, 490); map.needsUpdate = true; }; draw();
  const say = t => { told = t; typed = ''; draw(); clearTimeout(quiet); quiet = setTimeout(() => { told = ''; draw(); }, 1600); };
  const press = i => {
    const k = KEYS[i], cap = caps[i]; cap.position.z = z - .004; setTimeout(() => { cap.position.z = z; }, 130); hub.sound('key', k); told = ''; clearTimeout(quiet); if (k === '*') { typed = ''; return draw(); } if (k !== '#') typed += k; draw();
    const right = typed && hub.enter(id(), typed, k === '#' || typed.length >= 10); if (right) say(right === 'ok' ? 'OK' : 'NO'); else quiet = setTimeout(() => { typed = ''; draw(); }, 15000);
  };
  const ready = () => hub.codes(id()) && open();
  return { get over() { return ready() ? over : -1; }, station: { point(eye, dir) { over = -1; ray.set(eye, dir).applyMatrix4(back.copy(face.matrixWorld).invert()); if (ray.direction.z < 0 && ray.intersectPlane(front, hit)) over = KEYS.findIndex((_, i) => Math.abs(hit.x - caps[i].position.x) < step[0] / 2 && Math.abs(hit.y - caps[i].position.y) < step[1] / 2); } },
    offer(place) { return { ...place, reach: 2, station: this.station, pad: true, label: () => !ready() ? null : over < 0 ? 'Look at a key to press it' : `Press ${KEYS[over]}`, act: () => { if (over >= 0) press(over); }, type: k => press(KEYS.indexOf(k)) }; } };
}
