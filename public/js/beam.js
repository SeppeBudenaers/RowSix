// The projector: a ray-marched shaft of smoky light, tinted by the film,
// plus dust drifting through it and the shadows of anyone who walks in front.
import * as THREE from 'three';
import { GLOW, dotTexture, rand } from './kit.js';

/* The smoke reads its randomness from a small block of numbers instead of working it out 576 times for every point of light.
 * The graphics card blends between eight neighbours by itself. The numbers are those the formula gave, so it is the same smoke. */
const BLOCK = [64, 64, 128], SHIFT = [32, 16, 100];
let block = null;
function smoke() {
  if (block) return block; const [X, Y, Z] = BLOCK, d = new Uint8Array(X * Y * Z), f = Math.fround, part = v => { v = f(f(f(v * f(.3183099)) + f(.1))); return f(f(v - Math.floor(v)) * 17); };
  const xs = Array.from({ length: X }, (_, i) => part(i - SHIFT[0])), ys = Array.from({ length: Y }, (_, i) => part(i - SHIFT[1])), zs = Array.from({ length: Z }, (_, i) => part(i - SHIFT[2]));
  for (let z = 0, i = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++, i++) { const a = xs[x], b = ys[y], c = zs[z], v = f(f(f(a * b) * c) * f(f(a + b) + c)); d[i] = (v - Math.floor(v)) * 255 + .5; }
  block = new THREE.Data3DTexture(d, X, Y, Z); block.format = THREE.RedFormat; block.minFilter = block.magFilter = THREE.LinearFilter; block.wrapS = block.wrapT = block.wrapR = THREE.RepeatWrapping; block.unpackAlignment = 1; block.needsUpdate = true; return block;
}

export class Beam {
  constructor(group, lens, screen, strength = 1) {
    this.lens = lens; this.screen = screen; this.strength = strength; this.level = 0;
    const { w, h, y, z } = screen, hw = w / 2, hh = h / 2;
    const L = [lens.x, lens.y, lens.z];
    const c = [[-hw, y - hh, z], [hw, y - hh, z], [hw, y + hh, z], [-hw, y + hh, z]].map(p => (p[2] += 0.04, p));
    const v = [];
    for (let i = 0; i < 4; i++) v.push(...L, ...c[(i + 1) % 4], ...c[i]);
    v.push(...c[0], ...c[1], ...c[2], ...c[0], ...c[2], ...c[3]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));

    this.uniforms = {
      uSmoke: { value: smoke() }, uFilm: { value: null }, uCam: { value: new THREE.Vector3() }, uLens: { value: lens },
      uScreen: { value: new THREE.Vector4(hw, hh, y, z) }, uTime: { value: 0 }, uLevel: { value: 0 },
    };
    const vertex = `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`;
    const fragment = `
      varying vec3 vP; uniform sampler2D uFilm; uniform vec3 uCam, uLens; uniform vec4 uScreen; uniform float uTime, uLevel;
      uniform highp sampler3D uSmoke;
      float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f); return texture(uSmoke, (i+f+vec3(32.5,16.5,100.5))/vec3(64.,64.,128.)).r; }
      float along(vec3 p){ return (uLens.z-p.z)/(uLens.z-uScreen.w); }
      // Signed distances to the six planes of the light pyramid: all positive means inside.
      void planes(vec3 p, out vec4 a, out vec2 b){
        float s = along(p), dx = p.x-uLens.x*(1.-s), dy = p.y-mix(uLens.y,uScreen.z,s);
        a = vec4(uScreen.x*s-dx, uScreen.x*s+dx, uScreen.y*s-dy, uScreen.y*s+dy); b = vec2(s,1.-s); }
      void main(){
        vec4 a0,a1; vec2 b0,b1; planes(uCam,a0,b0); planes(vP,a1,b1);
        float t0 = 0.;
        for(int i=0;i<4;i++) if(a0[i]<0.) t0 = max(t0, a0[i]/(a0[i]-max(a1[i],0.)));
        for(int i=0;i<2;i++) if(b0[i]<0.) t0 = max(t0, b0[i]/(b0[i]-max(b1[i],0.)));
        vec3 ray = vP-uCam; float len = length(ray); vec3 dir = ray/len;
        float stepT = (1.-t0)/24.;
        float jitter = fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);
        vec3 sum = vec3(0.);
        for(int i=0;i<24;i++){
          vec3 p = uCam+ray*(t0+(float(i)+jitter)*stepT);
          float s = max(along(p),.004);
          vec2 q = vec2((p.x-uLens.x*(1.-s))/(uScreen.x*s), (p.y-mix(uLens.y,uScreen.z,s))/(uScreen.y*s));
          vec3 film = texture2D(uFilm, q*.5+.5).rgb;
          float smoke = noise(p*.55+vec3(uTime*.05,-uTime*.07,uTime*.03))*.65+noise(p*1.7-vec3(0.,uTime*.12,uTime*.05))*.45;
          float edge = smoothstep(1.02,.9,max(abs(q.x),abs(q.y)));
          // Rays fan out from the lens, moving slowly as the picture changes.
          float rays = .35+1.5*pow(noise(vec3(q*vec2(9.,6.),uTime*.35)),2.);
          sum += (film*1.2+.14)*rays*smoothstep(.2,.95,smoke)*edge*(1.-.75*smoothstep(.6,1.,s))/(.06+s*1.6);
        }
        // Dust scatters mostly forwards: the beam blazes when you look back at the booth.
        float facing = dot(dir, normalize(uLens-vP*.5-uCam*.5));
        float phase = .16+.75*(1.-facing*facing)+2.6*pow(max(facing,0.),4.);
        vec3 col = sum*stepT*len*phase*uLevel*.34;
        gl_FragColor = vec4(col*.2,1.);
      }`;
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      ...GLOW, uniforms: this.uniforms, side: THREE.DoubleSide, vertexShader: vertex, fragmentShader: fragment,
    }));
    // Only the far side of the hull is drawn; the winding is mixed, so make it consistent.
    this.mesh.material.side = THREE.BackSide;
    this.fixWinding(g, L, c);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 20;
    group.add(this.mesh);

    // Dust motes live inside the pyramid.
    const n = 420, pos = new Float32Array(n * 3), seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = rand() * 2 - 1; pos[i * 3 + 1] = rand() * 2 - 1; pos[i * 3 + 2] = Math.pow(rand(), .7); seed[i] = rand() * 100;
    }
    const dg = new THREE.BufferGeometry();
    dg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); dg.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
    this.dust = new THREE.Points(dg, new THREE.ShaderMaterial({
      ...GLOW, uniforms: { ...this.uniforms, uDot: { value: dotTexture } },
      vertexShader: `attribute float seed; uniform vec3 uLens; uniform vec4 uScreen; uniform float uTime; uniform sampler2D uFilm; varying vec3 vC;
        void main(){ vec3 q = position; float s = .03+.95*fract(q.z+uTime*.002*sin(seed));
          q.x = sin(q.x*3.+uTime*.05+seed); q.y = sin(q.y*3.-uTime*.04+seed*2.);
          vec3 p = vec3(uLens.x*(1.-s)+q.x*uScreen.x*s, mix(uLens.y,uScreen.z,s)+q.y*uScreen.y*s, mix(uLens.z,uScreen.w,s));
          vC = (texture2D(uFilm,q.xy*.5+.5).rgb+.12)*(.5+.5*sin(uTime*1.3+seed*7.))/(.3+s);
          vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = min(26./-mv.z, 9.)+1.2; gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `uniform sampler2D uDot; uniform float uLevel; varying vec3 vC;
        void main(){ gl_FragColor = vec4(vC*uLevel*.55, texture2D(uDot,gl_PointCoord).a); }`,
    }));
    this.dust.frustumCulled = false; this.dust.renderOrder = 21;
    group.add(this.dust);

    // Flare on the lens itself.
    this.flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTexture, color: new THREE.Color(5, 5, 5.4), ...GLOW }));
    this.flare.position.copy(lens); this.flare.renderOrder = 22;
    group.add(this.flare);

    // Shadows on the screen.
    this.shadows = [];
    const sg = new THREE.ShapeGeometry(personShape(), 10);
    for (let i = 0; i < 8; i++) {
      const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .93, depthWrite: false }));
      m.visible = false; m.renderOrder = 10; group.add(m); this.shadows.push(m);
    }
    // Keep shadows on the screen: clip them to its rectangle.
    this.clip = [new THREE.Plane(), new THREE.Plane(), new THREE.Plane(), new THREE.Plane()];
    for (const m of this.shadows) m.material.clippingPlanes = this.clip;
    this.group = group;
  }

  fixWinding(g, L, c) {
    const p = g.attributes.position, a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    const mid = new THREE.Vector3(...L);
    c.forEach(k => mid.add(new THREE.Vector3(...k))); mid.multiplyScalar(1 / 5);
    for (let i = 0; i < p.count; i += 3) {
      a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
      const n = b.clone().sub(a).cross(d.clone().sub(a));
      if (n.dot(a.clone().sub(mid)) < 0) { p.setXYZ(i + 1, d.x, d.y, d.z); p.setXYZ(i + 2, b.x, b.y, b.z); }
    }
  }

  placeClip() {
    const { w, h, y, z } = this.screen, m = this.group.matrixWorld;
    [[1, 0, w / 2], [-1, 0, w / 2], [0, 1, h / 2 - y], [0, -1, h / 2 + y]].forEach(([a, b, k], i) =>
      this.clip[i].set(new THREE.Vector3(a, b, 0), k).applyMatrix4(m));
  }

  /** people: feet positions in this room's own coordinates. */
  update(time, dt, level, film, brightness, camLocal, people) {
    this.level += (level - this.level) * Math.min(1, dt * 3);
    const on = this.level > 0.01;
    this.mesh.visible = this.dust.visible = this.flare.visible = on;
    const u = this.uniforms;
    u.uTime.value = time; u.uFilm.value = film; u.uCam.value.copy(camLocal);
    // A lamp and a 24 fps shutter never burn perfectly steady.
    const shutter = 0.94 + 0.06 * Math.sin(time * 75) * Math.sin(time * 7.3);
    u.uLevel.value = this.level * this.strength * shutter;
    this.flare.scale.setScalar(this.level * (0.8 + brightness * 1.6));
    let i = 0;
    if (on) for (const p of people) {
      if (i >= this.shadows.length) break;
      const s = (this.lens.z - p.z) / (this.lens.z - this.screen.z);
      if (s < 0.05 || s > 0.995) continue;
      const m = this.shadows[i++], k = 1 / s;
      m.position.set(p.x * k, this.lens.y + (p.y - this.lens.y) * k, this.screen.z + 0.07);
      m.scale.set(k, k * (p.height || 1.7) / 1.7, 1);
    }
    this.shadows.forEach((m, j) => { m.visible = j < i; });
  }
}

function personShape() {
  const s = new THREE.Shape();
  s.moveTo(-.2, 0); s.lineTo(-.24, .8); s.lineTo(-.27, 1.2); s.quadraticCurveTo(-.27, 1.4, -.08, 1.42);
  s.absarc(0, 1.57, .145, Math.PI * 1.25, -Math.PI * .25, true);
  s.quadraticCurveTo(.27, 1.4, .27, 1.2); s.lineTo(.24, .8); s.lineTo(.2, 0);
  return s;
}
