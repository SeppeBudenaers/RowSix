// Room 5: four walls, a floor, a ceiling and a screen in the sizes and materials you choose in the level editor.
// Everything else in it comes from public/library/level.json.
import * as THREE from 'three';
import { Builder, mat, neon } from './kit.js';
import { DOOR, doorWall, room } from './rooms.js';
import { lamp } from './lamps.js';
import { material } from './level.js';

/** What you can set, for the editor: [from, to, step], or materials. */
export const SHAPE = {
  w: ['Width', 14, 5, 28, .5], d: ['Length', 20, 7, 34, .5], h: ['Height', 6, 2.8, 10, .1],
  screen: ['Screen width', 10, 1.5, 24, .1], up: ['Screen height from the floor', 1, .1, 5, .05],
  walls: ['Walls', 'fabric:3a2f3c'], floor: ['Floor', 'carpet:2b2530:7a5a66'], ceiling: ['Ceiling', 'plaster:2a272c'],
  light: ['Light', 'ffd2a0'], power: ['Brightness', 1, 0, 3, .05], strip: ['Light strip', '37e08a'],
};
const value = (o, k) => { const [, d, lo, hi] = SHAPE[k], v = o?.[k] ?? d; return typeof d === 'number' ? Math.min(hi, Math.max(lo, +v || 0)) : String(v); };

export function studio(options) {
  const { r, group } = room('studio', 14, 20, { w: 10, h: 5.625, y: 4, z: -19.9 }, new THREE.Vector3(0, 5, -.7), { floor: () => 0, haze: .7 });
  const { colliders, lamps, interact } = r; let shell = null, house = null; r.key = 1.1; r.level = (kind, h) => h; r.update = (dt, t, c) => house.set(c.house);
  /** Builds the shell again. The things that stand in the room stay where they are. */
  r.shape = o => {
    if (shell) { shell.traverse(m => m.geometry?.dispose()); group.remove(shell); }
    shell = new THREE.Group(); group.add(shell); const S = Object.fromEntries(Object.keys(SHAPE).map(k => [k, value(o, k)])), { w: W, d: D, h: H } = S, b = new Builder(shell), dark = mat(0x121216, .55);
    const sw = Math.min(S.screen, W - .4, (H - S.up - .15) * 16 / 9), sh = sw * 9 / 16; Object.assign(r, { W, D, H, envAt: [0, Math.min(2, H * .45), -D / 2], shell }); colliders.length = lamps.length = interact.length = 0; b.colliders = colliders;
    Object.assign(r.screen, { w: sw, h: sh, y: S.up + sh / 2, z: -D + .12 }); r.lens.set(0, Math.min(H - .35, S.up + sh * .85), -.75);
    const wall = material(S.walls, 'studio'), floor = material(S.floor, 'studio'), top = material(S.ceiling, 'studio'), led = neon(parseInt(S.strip, 16) || 0, 2.4);
    b.box(floor, W, .2, D + .3, 0, -.2, -D / 2 + .15).box(top, W, .2, D + .3, 0, H, -D / 2 + .15).box(wall, W, H, .3, 0, 0, -D - .15, { solid: true }); for (const s of [-1, 1]) b.box(wall, .3, H, D + .3, s * (W / 2 + .15), 0, -D / 2 + .15, { solid: true });
    doorWall(b, wall, W, 0, H, -.14); b.solid(-W / 2, W / 2, -.28, .4);
    // The doors, their frame, and the hole for the projector above them.
    for (const s of [-1, 1]) b.box(dark, .16, DOOR.h + .16, .1, s * (DOOR.w / 2 + .08), 0, -.33).box(dark, DOOR.w / 2 - .01, DOOR.h, .06, s * DOOR.w / 4, 0, -.2).box(material('metal:9a9da3', 'studio'), .03, .8, .03, s * .12, .8, -.27, { round: .012 }); b.box(dark, DOOR.w, .16, .1, 0, DOOR.h, -.33);
    if (r.lens.y > DOOR.h + .5) b.box(dark, .7, .4, .06, 0, r.lens.y - .2, -.3);
    // Lamps in the ceiling: enough of them for any size, and a strip of light along the floor.
    const nx = Math.max(1, Math.min(5, Math.round(W / 4))), nz = Math.max(1, Math.min(6, Math.round(D / 4.5))), lens = neon(parseInt(S.light, 16) || 0xffffff, 8), full = lens.color.clone();
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) { const x = (i + .5) * W / nx - W / 2, z = -(k + .5) * D / nz; if (S.power) lamps.push(lamp(x, H - .04, z, parseInt(S.light, 16) || 0xffffff, S.power * (2.2 + H * H * .32), { cone: [28, 62], reach: H + 7 })); b.geo(lens, new THREE.CircleGeometry(.07, 20), x, H - .012, z, Math.PI / 2).geo(dark, new THREE.TorusGeometry(.085, .014, 6, 24), x, H - .008, z, Math.PI / 2); }
    if (S.strip !== '000000') for (const s of [-1, 1]) b.box(led, .02, .02, D - .5, s * (W / 2 - .015), .1, -D / 2);
    interact.push({ x: 0, y: 1.4, z: -.3, box: [2, 2.2, .2], reach: 2.6, label: () => 'Back to the lobby', act: c => c.go('lobby') });
    b.flush(); house = { set: k => lens.color.copy(full).multiplyScalar(S.power ? .02 + .98 * k : 0) }; r.lampMap = r.lampKey = null; r.relit = true;
  };
  r.shape(options); return r;
}
