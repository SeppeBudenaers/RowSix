// The Overtime: a time machine somebody built in a shed, from half a rocket. Some evenings it stands at the drive-in, between the ordinary cars.
import * as THREE from 'three';
import { glowMat, textTex, plane, clamp, movable } from './kit.js';
import { MODELS } from './garage.js';
import { Kit, carMaterial, bolt } from './cars.js';
import { voiceOf } from './audio.js';
import { lamp } from './lamps.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };
/** Free places on the lot: in the middle aisle and along the fences. */
const SPOTS = [[0, -21], [0, -29], [13.75, -17], [-13.75, -25]], FIRST = 48;
/** Every slot it comes half of the time, and then it stays five minutes. The same for everybody. */
const SLOT = 420, STAY = 300;

export function overtime(D, { now, luck, seated, eye, editing, ghost }) {
  const g = new THREE.Group(), M = MODELS.overtime(); g.visible = false; D.group.add(g); const solid = carMaterial(), hull = new THREE.Mesh(M.kit.bake(), solid); g.add(hull);
  // The bubble, the lamps on the fins, and the little planet on the back.
  const lid = new THREE.Group(), glass = new THREE.MeshStandardMaterial({ color: 0xa9b6c8, transparent: true, opacity: .13, roughness: .03, metalness: .2, depthWrite: false, side: THREE.DoubleSide }), pane = new THREE.Mesh(M.pane, glass); pane.renderOrder = 3; lid.add(pane, new THREE.Mesh(M.lid.bake(), solid)); lid.position.copy(M.hinge); for (const m of lid.children) m.position.copy(M.hinge).negate(); g.add(lid);
  const bulbs = M.bulbs.map(p => { const m = new THREE.Mesh(new THREE.SphereGeometry(.026, 16, 10), glowMat(0x7dffcf, 1)); m.position.copy(p); g.add(m); return m; }), DIM = new THREE.Color(.1, .3, .24), LIT = new THREE.Color(1.4, 4.4, 3.2);
  const orb = new THREE.Group(); orb.position.set(...M.ball); { const k = new Kit(); k.add('chrome', bolt(V(0, -.05, 0), V(0, .1, 0), .011, .006)).add('plum', new THREE.SphereGeometry(.082, 28, 20), 0, .17, 0).add('chrome', new THREE.TorusGeometry(.142, .011, 8, 44).scale(1, 1, .45).rotateX(Math.PI / 2 - .42), 0, .17, 0).add('mint', new THREE.SphereGeometry(.017, 12, 10), .142, .17, 0); orb.add(new THREE.Mesh(k.bake(), solid)); } g.add(orb);
  { const [py, pz] = M.plate, plate = textTex('B4 NOW', '900 84px Urbanist', '#2b1a3a', { w: 512, h: 134, bg: '#f6ecd2' }); g.add(plane(new THREE.MeshStandardMaterial({ map: plate, roughness: .4 }), .42, .11, 0, py, pz + .004)); }
  g.traverse(o => { if (o.isMesh && o.material !== glass) o.castShadow = o.receiveShadow = true; });
  // Fire in the engines, longer with the speed. Added on top of what is behind it, so black is nothing.
  const plumes = M.jets.map(([x, y, z, r]) => { const q = new THREE.ConeGeometry(r, 1, 20, 6, true).rotateX(Math.PI / 2).translate(0, 0, .5), c = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < q.attributes.position.count; i++) { const f = (1 - q.attributes.position.getZ(i)) ** 1.6; c.set([f * .35, f * 1.9, f * 1.3], i * 3); } q.setAttribute('color', new THREE.BufferAttribute(c, 3)); const m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ vertexColors: true, ...ADD })); m.position.set(x, y, z); g.add(m); return m; });
  const trail = wake(M.jets); D.group.add(trail.group);
  const light = lamp(0, -5, 0, 0x7dffcf, 0, { reach: 6, kind: 'accent', roams: true }); D.lamps.push(light);

  // Where it may stand. In the level editor there is a ghost of it at every place, whether it is there or not.
  const ghosts = [], bays = SPOTS.map(([x, z]) => { const p = new THREE.Group(), m = new THREE.Mesh(hull.geometry, ghost); m.visible = false; ghosts.push(m); p.add(m); p.position.set(x, 0, z); p.updateMatrix(); D.group.add(p); return p; });
  const O = { group: g, spot: -1, force: null, doors: SPOTS.map(() => ({ open: 1 })) }, on = k => O.spot === k;
  SPOTS.forEach(([x, z], s) => { const from = D.seats.length; M.seats.forEach((q, k) => D.seats.push({ id: `drivein:${FIRST + s * 2 + k}`, x: x + q.x, y: q.y, z: z + q.z, label: k ? 'the Overtime, passenger' : 'the Overtime, driver', eye: q.eye, horn: k ? null : 'horn' + (12 + s), flux: !k, get taken() { return !on(s); }, exit: { x: x + (q.x < 0 ? -1.5 : 1.5), z: z + q.z } })); movable(D, `drivein-overtime-${s + 1}`, `The Overtime, place ${s + 1}`, bays[s], { egg: true, on: 'floor', seats: D.seats.slice(from), about: 'One of the places where the time machine can turn up. Hide a place and it never stands there.' }); });
  SPOTS.forEach((_, s) => { voiceOf['horn' + (12 + s)] = 'overtime'; D.props['horn' + (12 + s)] = play => play('honk:overtime'); });
  O.at = s => bays[clamp(Math.floor(s) || 0, 0, SPOTS.length - 1)];
  /** Boxes to walk against, in the world. They count only where the car stands. */
  O.walls = () => { D.group.updateMatrixWorld(true); return bays.map((bay, s) => { const l = [[-1, -2.7], [1, -2.7], [-1, 2.4], [1, 2.4]].map(([x, z]) => bay.localToWorld(V(x, 0, z))), xs = l.map(p => p.x), zs = l.map(p => p.z); return { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), y0: 0, y1: 1.4, door: O.doors[s] }; }); };
  const due = () => { if (O.force !== null) return O.force; const free = bays.flatMap((b, i) => b.visible ? [i] : []), T = now(), n = Math.floor(T / SLOT), t = T - n * SLOT - luck(n, 21) * (SLOT - STAY); return free.length && luck(n, 22) < .5 && t >= 0 && t < STAY ? free[Math.floor(luck(n, 23) * free.length)] : -1; };
  const at = V(0, 0, 0), taken = () => O.spot >= 0 && seated(id => { const k = +id.split(':')[1] - FIRST; return id.startsWith('drivein:') && k >= 0 && k >> 1 === O.spot; }); let lift = 0;
  /** It was at 88: what comes out of the engines stays behind the car for a while. */
  O.go = i => trail.start(O.at(i));
  /** `mph` is how fast it goes, for whoever drives. Tells when it comes and goes. */
  O.update = (dt, t, mph, change) => {
    trail.update(dt, t); const want = due(); if (want !== O.spot && !taken()) { O.spot = want; O.doors.forEach((d, i) => { d.open = i === want ? 0 : 1; }); change(want >= 0); }
    const edit = editing(); for (const m of ghosts) m.visible = edit; g.visible = O.spot >= 0 && !edit; light.power = 0; if (!g.visible) return; const bay = bays[O.spot]; g.position.copy(bay.position); g.quaternion.copy(bay.quaternion); g.scale.copy(bay.scale); const k = clamp(mph / 88), n = k ? k * 6 : (t * 1.5) % 9; bulbs.forEach((m, i) => { const h = i >> 1; m.material.color.copy(k ? (h < n ? LIT : DIM) : Math.abs(h - n + .5) < .7 ? LIT : DIM); });
    // The bubble opens for whoever comes near, and closes over whoever sits in it.
    const near = eye && g.worldToLocal(at.copy(eye)), wide = near && Math.hypot(near.x, near.z) < 3.6 && !taken() ? 1 : 0; lift += (wide - lift) * Math.min(1, dt * 2.4); lid.rotation.x = lift * .82;
    light.p = V(0, .9, 2.9).applyMatrix4(bay.matrix).toArray(); light.power = 2 + k * 16 + Math.sin(t * 9) * .4; plumes.forEach((m, i) => { const f = .1 + k * 1.5; m.scale.set(1, 1, f * (.85 + .15 * Math.sin(t * 41 + i * 2.1))); m.material.opacity = .35 + k * .65; });
    orb.rotation.y = t * (.5 + k * 9); g.position.y = bay.position.y + (k > .3 ? Math.random() * .01 * k : 0);
  };
  return O;
}

/** What the engines leave: three ribbons that start at the back of the car and run away from it, and popping sparks. */
function wake(jets) {
  const group = new THREE.Group(); group.visible = false; const uni = { t: { value: 0 }, k: { value: 0 }, age: { value: 0 } }, L = 15;
  const ribbon = new THREE.ShaderMaterial({ ...ADD, uniforms: uni, vertexShader: `varying vec2 u; uniform float t; void main(){ u = uv; vec3 p = position; float s = uv.x; p.y += sin(s*13.-t*5.+position.x*9.)*.09*s-s*.22*step(.3,position.y); p.x += sin(s*9.-t*3.7+position.x*5.)*.13*s; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
    fragmentShader: `varying vec2 u; uniform float t, k, age; void main(){ float y = abs(u.y-.5)*2., run = smoothstep(u.x-.02, u.x+.1, age*1.7), far = pow(1.-u.x, 2.6), thin = 1.-smoothstep(0., 1., y), beat = .72+.28*sin(u.x*46.-t*17.); vec3 c = mix(vec3(.75,.1,1.3), vec3(.05,1.2,.72), smoothstep(.35,.85,thin)); c = mix(c, vec3(1.6,2.6,2.3), pow(thin, 9.)*pow(1.-u.x, 5.)); gl_FragColor = vec4(c*thin*far*beat*run*k*1.15, 1.); }` });
  for (const [x, y, , r] of jets) for (const flat of [0, 1]) { const q = new THREE.PlaneGeometry(L, r * 2.6, 60, 1); if (flat) q.rotateX(-Math.PI / 2); q.rotateY(-Math.PI / 2); q.translate(x, y, L / 2); const m = new THREE.Mesh(q, ribbon); m.frustumCulled = false; group.add(m); }
  const N = 210, p = new Float32Array(N * 3), seed = new Float32Array(N * 4); for (let i = 0; i < N; i++) { const [x, y] = jets[i % 3]; p.set([x, y, 0], i * 3); seed.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4); }
  const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.BufferAttribute(p, 3)); dots.setAttribute('seed', new THREE.BufferAttribute(seed, 4)); const sparks = new THREE.Points(dots, new THREE.ShaderMaterial({ ...ADD, uniforms: uni, vertexShader: `attribute vec4 seed; varying vec3 c; uniform float t, k, age; void main(){ float f = fract(seed.x+t*(.12+seed.y*.16)); vec3 p = position; p.z += f*13.; p.x += (seed.z-.5)*(.1+f*1.5); p.y = mix(p.y,.06,min(1.,f*1.6))+abs(sin(f*(14.+seed.w*16.)+seed.w*6.))*.42*(1.-f); float pop = pow(abs(sin(t*(3.+seed.y*5.)+seed.z*40.)),6.); c = mix(seed.w < .5 ? vec3(.2,1.5,1.) : vec3(1.5,.95,.3), vec3(2.2), pop)*(1.-f)*k*step(f,age*1.7); vec4 q = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*q; gl_PointSize = clamp((26.+44.*pop)/-q.z, 1., 40.); }`,
    fragmentShader: 'varying vec3 c; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(c*pow(max(0.,1.-d),1.6),1.); }' })); sparks.frustumCulled = false; group.add(sparks);
  let left = 0; return { group, start(bay) { group.quaternion.copy(bay.quaternion); group.position.set(0, 0, jets[0][2]).applyQuaternion(bay.quaternion).add(bay.position); left = 14; uni.age.value = 0; }, update(dt, t) { left = Math.max(0, left - dt); group.visible = left > 0; uni.t.value = t; uni.age.value += dt; uni.k.value = Math.min(1, left / 5); } };
}
