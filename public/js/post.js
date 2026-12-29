// The camera's "film stock": HDR rendering, contact shadows, glow and grading.
// The picture keeps a transparent hole where the video shows through from behind.
import * as THREE from 'three';
import { attach } from './lamps.js';

const quadVertex = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const shader = (fragmentShader, uniforms, more = {}) => new THREE.ShaderMaterial({ vertexShader: quadVertex, fragmentShader, uniforms, depthTest: false, depthWrite: false, blending: THREE.NoBlending, ...more });
const target = (type, format, extra) => new THREE.WebGLRenderTarget(4, 4, { type, format, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...extra });

export class Post {
  constructor(renderer) {
    this.r = renderer; this.quality = true;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
    this.main = target(THREE.HalfFloatType, THREE.RGBAFormat, { depthBuffer: true, samples: 4 });
    this.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.ao = target(THREE.UnsignedByteType, THREE.RGBAFormat); this.aoBlur = target(THREE.UnsignedByteType, THREE.RGBAFormat);
    this.levels = Array.from({ length: 6 }, () => target(THREE.HalfFloatType, THREE.RGBAFormat));

    this.aoMat = shader(`
      varying vec2 vUv; uniform sampler2D tDepth; uniform mat4 uInv, uProj; uniform vec2 uPx;
      vec3 at(vec2 uv){ uv = (floor(uv*2./uPx)+.5)*uPx*.5; vec4 p = uInv*vec4(vec3(uv, texture2D(tDepth,uv).r)*2.-1., 1.); return p.xyz/p.w; }
      void main(){
        float d = texture2D(tDepth,vUv).r; if (d > .99999) { gl_FragColor = vec4(1.); return; }
        vec3 p = at(vUv), l = at(vUv-vec2(uPx.x,0.)), r = at(vUv+vec2(uPx.x,0.)), b = at(vUv-vec2(0.,uPx.y)), t = at(vUv+vec2(0.,uPx.y));
        // Take the flatter neighbour on each side, so edges do not smear their normals.
        vec3 dx = abs(l.z-p.z) < abs(r.z-p.z) ? p-l : r-p, dy = abs(b.z-p.z) < abs(t.z-p.z) ? p-b : t-p;
        vec3 n = normalize(cross(dx,dy));
        float rad = .75, size = min(rad*uProj[1][1]*.5/-p.z, .22), a0 = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832, sum = 0.;
        for (int i=0;i<16;i++){
          float k = (float(i)+.5)/16., a = a0+float(i)*2.39996;
          vec2 o = vec2(cos(a)*uPx.y/uPx.x*.0+cos(a)*uProj[0][0]/uProj[1][1], sin(a))*size*k*k*1.0+vec2(cos(a),sin(a))*uPx*1.5;
          vec3 v = at(vUv+o)-p; float q = dot(v,v);
          sum += max(dot(v,n)-.012-.002*-p.z,0.)/(q+.04)*smoothstep(rad*rad,0.,q);
        }
        gl_FragColor = vec4(vec3(clamp(1.-sum*.16,0.,1.)),1.);
      }`, { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uProj: { value: new THREE.Matrix4() }, uPx: { value: new THREE.Vector2() } });
    this.blurMat = shader(`
      varying vec2 vUv; uniform sampler2D tAo, tDepth; uniform vec2 uPx; uniform float uNear, uFar;
      float z(vec2 uv){ float d = texture2D(tDepth,uv).r; return uNear*uFar/(uFar-d*(uFar-uNear)); }
      void main(){ float c = z(vUv), s = 0., w = 0.;
        for (int x=-2;x<=2;x++) for (int y=-2;y<=2;y++){ vec2 u = vUv+vec2(float(x),float(y))*uPx; float k = max(0.,1.-abs(z(u)-c)/(.04*c+.02))+1e-3; s += texture2D(tAo,u).r*k; w += k; }
        gl_FragColor = vec4(vec3(s/w),1.); }`, { tAo: { value: null }, tDepth: { value: null }, uPx: { value: new THREE.Vector2() }, uNear: { value: .1 }, uFar: { value: 100 } });
    this.downMat = shader(`
      varying vec2 vUv; uniform sampler2D tIn, tFilm; uniform vec2 uPx; uniform float uFirst, uFilm;
      vec3 get(vec2 u){ vec4 c = texture2D(tIn,u); vec3 v = c.rgb;
        if (uFirst > .5) { v = min(v, vec3(18.)); float m = max(v.r,max(v.g,v.b)); v *= smoothstep(.75,2.2,m); v /= 1.+m*.03;
          v += texture2D(tFilm, vUv).rgb*(1.-c.a)*uFilm; }
        return v; }
      void main(){ vec3 s = get(vUv)*4.;
        s += (get(vUv+uPx*vec2(-1.,-1.))+get(vUv+uPx*vec2(1.,-1.))+get(vUv+uPx*vec2(-1.,1.))+get(vUv+uPx*vec2(1.,1.)))*2.;
        s += get(vUv+uPx*vec2(-2.,0.))+get(vUv+uPx*vec2(2.,0.))+get(vUv+uPx*vec2(0.,-2.))+get(vUv+uPx*vec2(0.,2.));
        gl_FragColor = vec4(s/16.,1.); }`, { tIn: { value: null }, tFilm: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 }, uFilm: { value: 0 } });
    this.upMat = shader(`
      varying vec2 vUv; uniform sampler2D tIn; uniform vec2 uPx; uniform float uK;
      void main(){ vec3 s = texture2D(tIn,vUv).rgb*4.;
        s += (texture2D(tIn,vUv+uPx*vec2(1.,0.)).rgb+texture2D(tIn,vUv-uPx*vec2(1.,0.)).rgb+texture2D(tIn,vUv+uPx*vec2(0.,1.)).rgb+texture2D(tIn,vUv-uPx*vec2(0.,1.)).rgb)*2.;
        s += texture2D(tIn,vUv+uPx).rgb+texture2D(tIn,vUv-uPx).rgb+texture2D(tIn,vUv+uPx*vec2(1.,-1.)).rgb+texture2D(tIn,vUv+uPx*vec2(-1.,1.)).rgb;
        gl_FragColor = vec4(s/16.*uK,1.); }`, { tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uK: { value: 1 } },
      { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true });
    this.finalMat = shader(`
      varying vec2 vUv; uniform sampler2D tScene, tAo, tBloom; uniform vec2 uPx; uniform float uExposure, uBloom, uTime, uAo, uCode, uDuo, uYear, uFlash; uniform sampler2D tDepth; uniform mat4 uWorld; uniform vec4 uSplit;
      float hash(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
      vec3 aces(vec3 c){ c = mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*c;
        vec3 a = c*(c+.0245786)-.000090537, b = c*(.983729*c+.4329510)+.238081; c = a/b;
        return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.); }
      vec4 tone(vec2 u){ vec4 s = texture2D(tScene,u); s.rgb *= mix(1.,texture2D(tAo,u).r,uAo); s.rgb += texture2D(tBloom,u).rgb*uBloom*mix(.12,1.,s.a);
        vec3 c = aces(s.rgb*uExposure); c = mix(c*12.92, 1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055, step(.0031308,c)); return vec4(c,s.a); }
      float luma(vec3 c){ return dot(c,vec3(.299,.587,.114)); }
      void main(){
        // Bright lamps still show stairs after multisampling, so smooth what is left along the edge.
        vec4 m = tone(vUv); float n = luma(tone(vUv+vec2(0.,uPx.y)).rgb), s = luma(tone(vUv-vec2(0.,uPx.y)).rgb), e = luma(tone(vUv+vec2(uPx.x,0.)).rgb), w = luma(tone(vUv-vec2(uPx.x,0.)).rgb), c = luma(m.rgb);
        float range = max(max(n,s),max(e,w))-min(min(n,s),min(e,w));
        if (range > .09) { vec2 d = vec2(n-s, w-e); d /= max(abs(d.x),abs(d.y))+1e-4; vec4 x = tone(vUv+d*uPx*.5), y = tone(vUv-d*uPx*.5); m = mix(m,(x+y)*.5,.65); }
        vec2 v = vUv-.5; float vig = 1.-dot(v,v)*.42;
        float g = fract(sin(dot(gl_FragCoord.xy+fract(uTime)*61.,vec2(12.9898,78.233)))*43758.5453)-.5;
        // Secrets: half the room pink and half without colour, a very old summer, and green code all over the place.
        if (uDuo > 0.) { vec4 p = uWorld*vec4(vec3(vUv,texture2D(tDepth,vUv).r)*2.-1.,1.); float side = smoothstep(-.02,.02,dot(p.xyz/p.w,uSplit.xyz)+uSplit.w), l = luma(m.rgb); vec3 pink = mix(m.rgb, vec3(1.,.36,.68)*(l*1.15+.1)+vec3(.55)*l*l, .82), grey = vec3(pow(l,1.15)*1.1); m.rgb = mix(m.rgb, mix(grey,pink,side)*m.a, uDuo); }
        if (uYear > 0.) { float l = luma(m.rgb); m.rgb = mix(m.rgb, (mix(vec3(l),m.rgb,.62)*vec3(1.12,1.,.76)+vec3(.035,.022,.0))*m.a, uYear); }
        if (uCode > 0.) { vec2 z = vec2(.0075*uPx.x/uPx.y,.0145)/vec2(1.), q = vUv/z, k = floor(q), f = fract(q); float r = hash(vec2(k.x,3.)), ph = fract(uTime*(.12+.3*r)+k.y*.021+r*7.), b = pow(1.-ph,3.); vec2 d = floor(f*vec2(6.,8.)); float dot5 = step(.48,hash(d+k*7.+floor(uTime*(1.+r*4.)+r*9.)))*step(1.,d.x)*step(1.,d.y), l = luma(m.rgb);
          vec3 green = vec3(.12,1.,.34)*dot5*(b*.75+l*1.5)+vec3(.7,1.,.8)*dot5*smoothstep(.035,.0,ph)+vec3(.0,.09,.03)*l*3.; m.rgb = mix(m.rgb, green, uCode); m.a = mix(m.a,1.,uCode*.6); }
        m.rgb = mix(m.rgb, vec3(1.,.98,.94), uFlash); m.rgb = m.rgb*vig+g*.014*m.a; gl_FragColor = vec4(max(m.rgb,0.), m.a);
      }`, { tScene: { value: null }, tAo: { value: null }, tBloom: { value: null }, uPx: { value: new THREE.Vector2() }, uExposure: { value: 1 }, uBloom: { value: .11 }, uTime: { value: 0 }, uAo: { value: 1 }, uCode: { value: 0 }, uDuo: { value: 0 }, uYear: { value: 0 }, uFlash: { value: 0 }, tDepth: { value: null }, uWorld: { value: new THREE.Matrix4() }, uSplit: { value: new THREE.Vector4(1, 0, 0, 0) } });
    this.white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); this.white.needsUpdate = true;
  }
  resize(w, h) {
    w = Math.max(8, Math.floor(w)); h = Math.max(8, Math.floor(h)); this.w = w; this.h = h;
    this.main.setSize(w, h); this.ao.setSize(w >> 1, h >> 1); this.aoBlur.setSize(w >> 1, h >> 1);
    this.levels.forEach((l, i) => l.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
  }
  pass(material, to) { this.quad.material = material; this.r.setRenderTarget(to); this.r.render(this.quad, this.cam); }
  render(scene, camera, time, film, filmGlow) {
    const r = this.r, { w, h } = this; r.setRenderTarget(this.main); r.clear(); r.render(scene, camera);
    const auto = r.autoClear; r.autoClear = false;
    if (this.quality) {
      const a = this.aoMat.uniforms; a.tDepth.value = this.main.depthTexture; a.uInv.value.copy(camera.projectionMatrixInverse); a.uProj.value.copy(camera.projectionMatrix); a.uPx.value.set(2 / w, 2 / h); this.pass(this.aoMat, this.ao);
      const b = this.blurMat.uniforms; b.tAo.value = this.ao.texture; b.tDepth.value = this.main.depthTexture; b.uPx.value.set(2 / w, 2 / h); b.uNear.value = camera.near; b.uFar.value = camera.far; this.pass(this.blurMat, this.aoBlur);
    }
    let from = this.main; const d = this.downMat.uniforms, u = this.upMat.uniforms; d.tFilm.value = film; d.uFilm.value = filmGlow;
    this.levels.forEach((l, i) => { d.tIn.value = from.texture; d.uPx.value.set(1 / from.width, 1 / from.height); d.uFirst.value = i ? 0 : 1; this.pass(this.downMat, l); from = l; });
    for (let i = this.levels.length - 1; i > 0; i--) { const l = this.levels[i]; u.tIn.value = l.texture; u.uPx.value.set(1 / l.width, 1 / l.height); u.uK.value = .9; this.pass(this.upMat, this.levels[i - 1]); }
    const f = this.finalMat.uniforms; f.tScene.value = this.main.texture; f.tAo.value = this.quality ? this.aoBlur.texture : this.white; f.tBloom.value = this.levels[0].texture; f.uPx.value.set(1 / w, 1 / h); f.uTime.value = time; f.tDepth.value = this.main.depthTexture; f.uWorld.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    this.pass(this.finalMat, null); r.autoClear = auto;
  }
}

/** What a polished floor sees: the scene from below, rendered small and blurred. */
export class Mirror {
  constructor() {
    this.rt = new THREE.WebGLRenderTarget(512, 512, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, samples: 0 });
    this.cam = new THREE.PerspectiveCamera(); this.uniforms = { tMirror: { value: this.rt.texture }, uMirror: { value: new THREE.Matrix4() }, uMirrorOn: { value: 1 } };
  }
  resize(w, h, k = .4) { this.rt.setSize(Math.max(8, w * k | 0), Math.max(8, h * k | 0)); }
  render(renderer, scene, camera) {
    const c = this.cam, e = camera.matrixWorld.elements; if (e[13] < .05) return;
    // Mirror the camera in the floor plane y = 0 and flip its image upright.
    const at = new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld), look = new THREE.Vector3(0, 0, -1).transformDirection(camera.matrixWorld), up = new THREE.Vector3(0, 1, 0).transformDirection(camera.matrixWorld);
    at.y *= -1; look.y *= -1; up.y *= -1;
    c.position.copy(at); c.up.copy(up); c.lookAt(look.add(at)); c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
    this.uniforms.uMirror.value.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // Clip everything under the floor (oblique near plane, after Lengyel).
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -.01).applyMatrix4(c.matrixWorldInverse), v = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), m = c.projectionMatrix.elements;
    const q = new THREE.Vector4((Math.sign(v.x) + m[8]) / m[0], (Math.sign(v.y) + m[9]) / m[5], -1, (1 + m[10]) / m[14]); v.multiplyScalar(2 / v.dot(q));
    m[2] = v.x; m[6] = v.y; m[10] = v.z + 1; m[14] = v.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const due = renderer.shadowMap.needsUpdate; renderer.shadowMap.needsUpdate = false; renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(null); renderer.shadowMap.needsUpdate = due;
  }
}

/** Lets a floor material show the mirror image, sharper where it is smoother. */
export function polish(material, mirror) {
  material.onBeforeCompile = shader => {
    attach(shader); Object.assign(shader.uniforms, mirror.uniforms);
    shader.fragmentShader = shader.fragmentShader.replace('void main() {', 'uniform sampler2D tMirror; uniform mat4 uMirror; uniform float uMirrorOn;\nvoid main() {').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
      if (uMirrorOn > .5) {
        vec3 mAt = cameraPosition + (vec4(geometryPosition,0.)*viewMatrix).xyz, mN = (vec4(normal,0.)*viewMatrix).xyz;
        vec4 mP = uMirror*vec4(mAt,1.); vec2 mUv = mP.xy/mP.w + mN.xz*.035;
        float mF = .04+.96*pow(1.-clamp(dot(normal,geometryViewDir),0.,1.),5.), mK = smoothstep(.62,.12,roughnessFactor);
        vec3 mC = min(textureLod(tMirror, mUv, clamp(roughnessFactor*9.,0.,5.)).rgb, vec3(12.));
        reflectedLight.indirectSpecular = mix(reflectedLight.indirectSpecular, mC*mF, mK);
      }`);
  };
  material.customProgramCacheKey = () => 'polish'; material.needsUpdate = true;
}
