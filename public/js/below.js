// Behind Row Six: look at an exit sign for too long and you fall through the floor, into the corridors nobody finished.
// It is a small world of its own, with its own picture, floor plan and way of walking; the room you fell out of simply waits.
import * as THREE from 'three';
import { canvasTex, clamp } from './kit.js';

const CELL = 4, H = 2.75, REACH = 8, THICK = .16, GAP = .85;
const NOISE = `float h(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q,q.yzx+33.33); return fract((q.x+q.y)*q.z); }
  float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }`;
// Everything is lit by the panels in the ceiling, one in the middle of every cell. Some are broken, one in many cannot decide.
const VERTEX = 'varying vec3 vP, vN, vC; void main(){ mat4 m = modelMatrix; vC = vec3(1.);\n#ifdef USE_INSTANCING\n m = modelMatrix*instanceMatrix;\n#endif\n#ifdef USE_INSTANCING_COLOR\n vC = instanceColor;\n#endif\n vec4 p = m*vec4(position,1.); vP = p.xyz; vN = normalize(mat3(m)*normal); gl_Position = projectionMatrix*viewMatrix*p; }';
const surface = (body, uniforms) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms, vertexShader: VERTEX, fragmentShader: `varying vec3 vP, vN, vC; uniform float uT, uSeed; uniform vec3 uSign; ${NOISE}
  float lampAt(vec2 c){ float k = h(c+uSeed); return k < .2 ? 0. : k > .94 ? step(.35,n(vec2(uT*9.,k*90.))) : 1.; }
  vec3 light(vec3 p, vec3 nn){ vec2 c = floor(p.xz/${CELL}.+.5); float s = 0.; for (int i=-1;i<=1;i++) for (int j=-1;j<=1;j++){ vec2 q = c+vec2(float(i),float(j)); vec3 l = vec3(q.x*${CELL}., ${H}, q.y*${CELL}.)-p; float d = dot(l,l); s += lampAt(q)*(.25+.75*clamp(dot(nn,normalize(l)),0.,1.))/(1.1+d*.55); }
    vec3 g = uSign-p; float e = dot(g,g); return vec3(1.,.9,.72)*(s*1.7+.035)+vec3(.1,1.,.35)*(.3+.7*clamp(dot(nn,normalize(g)),0.,1.))*1.5/(1.+e*.5); }
  void main(){ vec3 c = vec3(0.), nn = normalize(vN); ${body} float d = length(vP-cameraPosition); gl_FragColor = vec4(mix(c, vec3(.018,.026,.024), 1.-exp(-d*d*.0028)), 1.); }` });

/** `w`: camera, sfx, note, keys, me. */
export function below({ camera, sfx, note, keys, me, found }) {
  const scene = new THREE.Scene(), U = { uT: { value: 0 }, uSeed: { value: 0 }, uSign: { value: new THREE.Vector3(0, -99, 0) } }; scene.background = new THREE.Color(.018, .026, .024); scene.matrixWorldAutoUpdate = true;
  // Faded green paper with cream stripes and a little ticket in between, brown wainscot, a red carpet that has seen every premiere.
  const paper = surface(`float u = abs(nn.x) > .5 ? vP.z : vP.x, y = vP.y; vec2 k = vec2(floor(u/.5), floor(y/.42)), f = vec2(fract(u/.5)-.5, fract(y/.42+mod(k.x,2.)*.5)-.5); c = mix(vec3(.17,.29,.22), vec3(.52,.5,.36), smoothstep(.40,.42,abs(f.x)));
    float t = step(abs(f.x),.13)*step(abs(f.y),.13)*step(.035,length(vec2(abs(f.x)-.13,f.y))); c = mix(c, vec3(.42,.42,.3), t*.7); c *= .8+.3*n(vec2(u*2.,y*1.3)); c = mix(c, vec3(.13,.1,.05), smoothstep(.62,.95,n(vec2(u*.7,y*.5+uSeed)))*.6);
    if (y < .85) { c = vec3(.17,.085,.045)*(.7+.5*n(vec2(u*30.,y*1.5))); c *= .55+.45*smoothstep(.0,.03,abs(fract(u/.8)-.5)); } if (y > .82 && y < .88) c = vec3(.3,.17,.08); if (y < .13) c = vec3(.07,.035,.02); c *= light(vP,nn)*(.6+.4*smoothstep(0.,.35,y))*(.65+.35*smoothstep(0.,.3,${H}-y));`, U);
  const carpet = surface(`vec2 q = vP.xz; vec2 f = abs(fract(q/1.3)-.5); float r = f.x+f.y; c = mix(vec3(.3,.045,.05), vec3(.42,.26,.09), smoothstep(.02,.0,abs(r-.42))+.7*smoothstep(.05,.03,r)); c *= .62+.5*n(q*60.)*n(q*13.)+.25*n(q*1.1+uSeed); c = mix(c, c*.35, smoothstep(.6,.85,n(q*.6+uSeed*3.))); c *= light(vP,vec3(0.,1.,0.))*1.25;`, U);
  const tiles = surface(`vec2 q = vP.xz, cell = floor(q/${CELL}.+.5), m = q-cell*${CELL}.; vec2 f = abs(fract(q/.6667)-.5); c = vec3(.46,.44,.37)*(.75+.35*n(q*18.))*(.5+.5*smoothstep(.0,.02,.5-max(f.x,f.y))); c = mix(c, vec3(.2,.14,.07), smoothstep(.66,.9,n(q*.8+uSeed))*.8); c *= .22+light(vP-vec3(0.,.5,0.),vec3(0.,1.,0.))*.5; if (abs(m.x) < .98 && abs(m.y) < .31) { float on = lampAt(cell); c = mix(vec3(.05,.05,.045), vec3(2.6,2.35,1.85), on)*(.85+.15*step(.04,abs(m.y))); }`, U);
  const plain = surface(`c = vC*(.75+.4*n(vP.xy*9.+vP.z*7.))*light(vP,nn)*1.5;`, U);
  const N = (2 * REACH + 2) ** 2 * 4, box = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), walls = new THREE.InstancedMesh(box, paper, N), flat = m => { const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).scale(CELL * REACH * 2.6, 1, CELL * REACH * 2.6), m); q.frustumCulled = false; scene.add(q); return q; }; walls.frustumCulled = false; scene.add(walls);
  const floor = flat(carpet), roof = flat(tiles); roof.position.y = H;
  // What people left behind: single seats, always facing a wall, and the popcorn that shows the way.
  const seats = new THREE.InstancedMesh(box, plain, 60 * 5), corn = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.035, 1), plain, 700); for (const m of [seats, corn]) { m.frustumCulled = false; scene.add(m); }
  const sign = new THREE.Group(), text = canvasTex(512, 176, g => { g.fillStyle = '#07602f'; g.fillRect(0, 0, 512, 176); g.fillStyle = '#eafff0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 104px Urbanist'; g.fillText('this way', 256, 92, 470); }), lit = new THREE.MeshBasicMaterial({ map: text }); lit.color.setScalar(2.2);
  const door = new THREE.Mesh(new THREE.BoxGeometry(1.25, 2.12, .1), plain), slab = (x, y, a, b) => { const m = new THREE.Mesh(new THREE.BoxGeometry(a, b, .16), plain); m.position.set(x, y, 0); sign.add(m); }; door.position.y = 1.06; sign.add(door); slab(-.69, 1.1, .13, 2.2); slab(.69, 1.1, .13, 2.2); slab(0, 2.17, 1.51, .12); const bar = new THREE.Mesh(new THREE.BoxGeometry(.9, .06, .08), lit.clone()); bar.material.map = null; bar.material.color.set(0x9aa0a8); bar.position.set(0, 1.05, .09); sign.add(bar); const s = new THREE.Mesh(new THREE.PlaneGeometry(.78, .268), lit); s.position.set(0, 2.42, .1); sign.add(s); scene.add(sign);
  for (const m of sign.children) if (m.material === plain) { const n = m.geometry.attributes.position.count; m.geometry.setAttribute('instanceColor', new THREE.Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); }

  const o = new THREE.Object3D(), pos = new THREE.Vector3(), v = { x: 0, y: 0, z: 0 }, col = new THREE.Color(); let seed = 1, open = new Set(), shut = new Set(), here = '', solids = [], trail = [], end = [0, 0], t = 0, bob = 0, hum = 0, phase = '', clock = 0, told = 0;
  const rnd = (x, z, k) => { let q = Math.imul(x + 4096, 374761393) + Math.imul(z + 4096, 668265263) + Math.imul(k + seed, 1274126177) | 0; q = Math.imul(q ^ q >>> 13, 1274126177); return ((q ^ q >>> 16) >>> 0) / 4294967296; };
  /** The wall on the east (k 0) or south (k 1) side of a cell: 0 none, 1 closed, 2 with an opening. */
  const wall = (x, z, k) => { const id = `${x},${z},${k}`, r = rnd(x, z, k); if (shut.has(id)) return 1; if (open.has(id)) return r < .45 ? 2 : 0; return r < .3 ? 1 : r < .56 ? 2 : 0; };
  /** A route that always exists, away from where you land, ending at a door. */
  function plan() {
    seed = 1 + Math.floor(Math.random() * 1e6); U.uSeed.value = seed % 97; open = new Set(); shut = new Set(); trail = [[0, 0]]; let x = 0, z = 0, dx = Math.random() < .5 ? 1 : -1, been = new Set(['0,0']);
    for (let i = 0; i < 10; i++) { const side = i % 3 === 1 || Math.random() < .3, [a, b] = side ? [dx, 0] : [0, -1]; if (been.has(`${x + a},${z + b}`)) continue; open.add(a ? `${Math.min(x, x + a)},${z},0` : `${x},${z - 1},1`); x += a; z += b; been.add(`${x},${z}`); trail.push([x, z]); if (side && Math.random() < .4) dx = -dx; }
    end = [x, z]; shut.add(`${x},${z - 1},1`); sign.position.set(x * CELL, 0, (z - .5) * CELL + THICK / 2 + .03); U.uSign.value.set(x * CELL, 2.3, (z - .5) * CELL + .5);
    let n = 0; for (let i = 0; i < trail.length - 1; i++) for (let k = 0; k < 24; k++) { const f = k / 24, a = trail[i], b = trail[i + 1]; o.position.set((a[0] + (b[0] - a[0]) * f) * CELL + (Math.random() - .5) * .5, .025, (a[1] + (b[1] - a[1]) * f) * CELL + (Math.random() - .5) * .5); o.rotation.set(k, i, 0); o.scale.setScalar(.8 + Math.random() * .5); o.updateMatrix(); corn.setMatrixAt(n, o.matrix); corn.setColorAt(n++, col.setRGB(1.5, 1.35, .95)); } corn.count = n; corn.instanceMatrix.needsUpdate = corn.instanceColor.needsUpdate = true;
    pos.set(0, 0, 0); here = '';
  }
  /** Only what is near you exists. */
  function build() {
    const cx = Math.round(pos.x / CELL), cz = Math.round(pos.z / CELL), key = cx + ',' + cz; if (key === here) return; here = key; let n = 0, m = 0; solids = [];
    const put = (x, z, w, d, h = H, y = 0) => { if (n >= N) return; o.position.set(x, y, z); o.rotation.set(0, 0, 0); o.scale.set(w, h, d); o.updateMatrix(); walls.setMatrixAt(n++, o.matrix); if (!y && Math.abs(x - pos.x) < 10 && Math.abs(z - pos.z) < 10) solids.push([x - w / 2, x + w / 2, z - d / 2, z + d / 2]); };
    for (let x = cx - REACH; x <= cx + REACH; x++) for (let z = cz - REACH; z <= cz + REACH; z++) {
      for (const k of [0, 1]) { const kind = wall(x, z, k); if (!kind) continue; const px = (x + (k ? 0 : .5)) * CELL, pz = (z + (k ? .5 : 0)) * CELL, L = CELL + THICK, seg = (off, len, y, h) => k ? put(px + off, pz, len, THICK, h, y) : put(px, pz + off, THICK, len, h, y); if (kind === 1) seg(0, L); else { const len = L / 2 - GAP; seg(-(GAP + len / 2), len); seg(GAP + len / 2, len); seg(0, GAP * 2, 2.2, H - 2.2); } }
      if (m < 60 && rnd(x, z, 9) < .13 && !trail.some(q => q[0] === x && q[1] === z)) { const a = Math.floor(rnd(x, z, 10) * 4) * Math.PI / 2, bx = x * CELL + 1.1, bz = z * CELL + 1.1; [[0, .38, 0, .52, .1, .5, 0], [0, .46, .23, .5, .62, .1, 0], [-.3, .0, .02, .07, .66, .5, 1], [.3, .0, .02, .07, .66, .5, 1], [0, 0, .1, .1, .38, .2, 1]].forEach(([ax, y, az, w, h, d, dark], i) => { o.position.set(bx + Math.cos(a) * ax + Math.sin(a) * az, y, bz - Math.sin(a) * ax + Math.cos(a) * az); o.rotation.set(0, a, 0); o.scale.set(w, h, d); o.updateMatrix(); seats.setMatrixAt(m * 5 + i, o.matrix); seats.setColorAt(m * 5 + i, dark ? col.setRGB(.06, .055, .05) : col.setRGB(.42, .05, .07)); }); m++; if (Math.abs(bx - pos.x) < 10 && Math.abs(bz - pos.z) < 10) solids.push([bx - .33, bx + .33, bz - .33, bz + .33]); }
    }
    walls.count = n; seats.count = m * 5; walls.instanceMatrix.needsUpdate = seats.instanceMatrix.needsUpdate = true; if (seats.instanceColor) seats.instanceColor.needsUpdate = true; floor.position.set(cx * CELL, 0, cz * CELL); roof.position.set(cx * CELL, H, cz * CELL);
  }
  const collide = () => { const R = .3; for (let k = 0; k < 2; k++) for (const [x0, x1, z0, z1] of solids) { const dx = pos.x - clamp(pos.x, x0, x1), dz = pos.z - clamp(pos.z, z0, z1), d = Math.hypot(dx, dz); if (d < R && d > 1e-5) { pos.x += dx / d * (R - d); pos.z += dz / d * (R - d); } } };
  const atDoor = () => Math.hypot(pos.x - sign.position.x, pos.z - sign.position.z) < 1.9, B = { scene, pos, dim: 1, get on() { return phase === 'in' || phase === 'out'; }, get falling() { return phase === 'fall'; }, get trail() { return trail.map(([x, z]) => [x * CELL, z * CELL]); } };
  let was = null;
  B.fall = () => { if (phase) return; phase = 'fall'; clock = 0; was = { yaw: me.yaw, pitch: me.pitch }; sfx.play('fall'); };
  /** Back to the room, at once. For the door, and for when you leave some other way. */
  B.leave = () => { if (!phase) return; phase = ''; B.dim = 1; if (was) { me.yaw = was.yaw; me.pitch = 0; } };
  B.use = () => { if (phase === 'in' && atDoor()) { phase = 'out'; clock = 0; sfx.play('creak'); } };
  B.label = () => phase === 'in' && atDoor() ? 'Go back to the film' : null;
  /** Runs while you fall and while you are there. How far the camera has dropped through the old floor is in `drop`. */
  B.update = (dt, walking) => {
    clock += dt; t += dt; U.uT.value = t; B.drop = 0;
    if (phase === 'fall') { B.drop = clock * clock * 4.6; B.dim = 1 - clamp((clock - .35) / .5); if (clock > .95) { phase = 'in'; clock = 0; plan(); pos.y = 3.6; v.x = v.y = v.z = 0; me.yaw = 0; me.pitch = -.12; build(); } return; }
    if (phase === 'out') { B.dim = 1 - clamp(clock / .6); if (clock > .65) { B.leave(); found(); note('You walk back in as if nothing happened. The film did not notice.'); } } else B.dim = clamp(clock / .5);
    const on = walking && phase === 'in' && pos.y < .05, f = on ? +keys.has('f') - +keys.has('b') : 0, s2 = on ? +keys.has('r') - +keys.has('l') : 0, run = keys.has('run') ? 5.2 : 2.9, len = Math.hypot(f, s2) || 1, sn = Math.sin(me.yaw), cs = Math.cos(me.yaw), k = 1 - Math.exp(-11 * dt);
    v.x += ((-sn * f + cs * s2) / len * run - v.x) * k; v.z += ((-cs * f - sn * s2) / len * run - v.z) * k; const steps = Math.max(1, Math.ceil(Math.hypot(v.x, v.z) * dt / .1)); for (let i = 0; i < steps; i++) { pos.x += v.x * dt / steps; pos.z += v.z * dt / steps; collide(); }
    if (pos.y > 0) { v.y -= 11 * dt; pos.y = Math.max(0, pos.y + v.y * dt); if (!pos.y) { v.y = 0; sfx.play('boom', .35); note('You fell out of the building. This is not on the floor plan.'); told = t; } } if (told && t - told > 6) { told = 0; note('Somebody dropped popcorn here. A whole trail of it.'); }
    const speed = Math.hypot(v.x, v.z); if (speed > .5) { const b = bob; bob += speed * dt * 2.1; if (Math.floor(b / Math.PI) !== Math.floor(bob / Math.PI)) sfx.play('step', .8, false); }
    if ((hum -= dt) < 0) { hum = 3.6; sfx.play('hum'); if (Math.random() < .16) sfx.play('thud', .15); } build();
    camera.position.set(pos.x, pos.y + 1.62 + Math.abs(Math.sin(bob)) * .035 * clamp(speed / 3), pos.z); camera.rotation.set(me.pitch, me.yaw, 0); camera.updateMatrixWorld();
  };
  plan(); build();
  return B;
}
