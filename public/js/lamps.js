// Dozens of spotlights per room without a cost per light in draw calls: every
// standard material loops over one shared list in its own shader.
import * as THREE from 'three';

const MAX = 256; // the foyer and one other room together
export const PER = 128; // in one room: as many as its map has bits
/* The list is a small picture, three rows of numbers: place, direction, colour. As plain uniforms it had to be sent along again
 * with every change of material, hundreds of times for every frame. */
const rows = new Float32Array(MAX * 3 * 4), list = new THREE.DataTexture(rows, MAX, 3, THREE.RGBAFormat, THREE.FloatType); list.needsUpdate = true;
const slot = row => (n, x, y, z, w) => { const i = (row * MAX + n) * 4; rows[i] = x; rows[i + 1] = y; rows[i + 2] = z; rows[i + 3] = w; }, setP = slot(0), setD = slot(1), setC = slot(2), at = (row, n) => { const i = (row * MAX + n) * 4; return { x: rows[i], y: rows[i + 1], z: rows[i + 2] }; };
export const lampUniforms = { tLamps: { value: list }, uLampL: { value: 0 }, uOutside: { value: 1 } };

/* Most lamps are too far from any one spot to light it, so every room has a coarse 3D map that says which lamps can reach a
 * cube of air, one bit for each. The shader only visits those; the light it adds up is exactly the same. */
const CELLS = [56, 14, 56], blankMap = () => { const t = new THREE.Data3DTexture(new Uint32Array(4), 1, 1, 1); t.format = THREE.RGBAIntegerFormat; t.type = THREE.UnsignedIntType; t.internalFormat = 'RGBA32UI'; t.needsUpdate = true; return t; };
Object.assign(lampUniforms, { tLampA: { value: blankMap() }, tLampB: { value: blankMap() }, uLampA0: { value: new THREE.Vector3() }, uLampA1: { value: new THREE.Vector3() }, uLampB0: { value: new THREE.Vector3() }, uLampB1: { value: new THREE.Vector3() } });

THREE.ShaderChunk.lights_pars_begin += `
#ifndef LAMPS
#define LAMPS
uniform highp sampler2D tLamps; uniform int uLampL; uniform float uOutside;
uniform highp usampler3D tLampA, tLampB; uniform vec3 uLampA0, uLampA1, uLampB0, uLampB1;
#endif`;
THREE.ShaderChunk.lights_fragment_end = `
#if defined( RE_Direct ) && defined( STANDARD )
{
  vec3 lampAt = cameraPosition + ( vec4( geometryPosition, 0. ) * viewMatrix ).xyz;
  vec3 lampN = ( vec4( geometryNormal, 0. ) * viewMatrix ).xyz;
  IncidentLight lamp; lamp.visible = true;
  // The foyer's lamps come first in the list; walls between rooms stop light without tracing it.
  bool foyer = ( abs( lampAt.x ) < 18.3 && ( lampAt.z > -9.3 || ( lampAt.z > -40. && abs( lampAt.x ) < 3.75 ) ) ) || ( lampAt.z > 9.1 && uOutside > .5 );
  ivec3 lampCell = ivec3( floor( foyer ? ( lampAt - uLampA0 ) * uLampA1 : ( lampAt - uLampB0 ) * uLampB1 ) ), lampSize = foyer ? textureSize( tLampA, 0 ) : textureSize( tLampB, 0 );
  uvec4 lampBits = all( greaterThanEqual( lampCell, ivec3( 0 ) ) ) && all( lessThan( lampCell, lampSize ) ) ? ( foyer ? texelFetch( tLampA, lampCell, 0 ) : texelFetch( tLampB, lampCell, 0 ) ) : uvec4( 0u );
  int lampBase = foyer ? 0 : uLampL;
  for ( int w = 0; w < 4; w ++ ) for ( uint bits = lampBits[w]; bits != 0u; bits &= bits - 1u ) {
    int i = lampBase + w * 32 + int( floatBitsToUint( float( bits & ( ~bits + 1u ) ) ) >> 23 ) - 127;
    vec4 lampP = texelFetch( tLamps, ivec2( i, 0 ), 0 ), lampC = texelFetch( tLamps, ivec2( i, 2 ), 0 );
    vec3 l = lampP.xyz - lampAt; float d2 = dot( l, l ), reach = lampC.w;
    if ( d2 > reach * reach || dot( l, lampN ) <= 0. ) continue;
    vec4 lampD = texelFetch( tLamps, ivec2( i, 1 ), 0 );
    l *= inversesqrt( d2 );
    float cone = smoothstep( lampP.w, lampD.w, dot( -l, lampD.xyz ) );
    if ( cone <= 0. ) continue;
    float edge = 1. - d2 * d2 / ( reach * reach * reach * reach );
    lamp.color = lampC.rgb * ( cone * edge * edge / max( d2, .02 ) );
    lamp.direction = ( viewMatrix * vec4( l, 0. ) ).xyz;
    RE_Direct( lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}
#endif
` + THREE.ShaderChunk.lights_fragment_end;
export const attach = shader => { Object.assign(shader.uniforms, lampUniforms); };
THREE.Material.prototype.onBeforeCompile = attach;

// A surface that faces away from the screen gets none of its light, so there is no need to look up the shadow there.
{ const old = 'directLight.color *= ( directLight.visible && receiveShadow ) ?', c = THREE.ShaderChunk.lights_fragment_begin; THREE.ShaderChunk.lights_fragment_begin = c.replaceAll(old, 'directLight.color *= ( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > 0. ) ?'); }

const cos = d => Math.cos(d * Math.PI / 180), v = new THREE.Vector3(), q = new THREE.Quaternion();
/** Shorthand for a room's lamp list. cone: [soft inner, outer] in degrees; none means a bare bulb. */
export const lamp = (x, y, z, color, power, { to = null, cone = null, reach = 14, kind = 'house', roams = false } = {}) => ({ p: [x, y, z], d: to ? [to[0] - x, to[1] - y, to[2] - z] : [0, -1, 0], c: new THREE.Color(color), power, cone, reach, kind, roams });

const GAIN = 4;
let loaded = [], roaming = [];
/** Puts a lamp's place and direction in slot n of the shared list. */
function place(n, r, l) {
  v.set(...l.p).applyMatrix4(r.group.matrixWorld); setP(n, v.x, v.y, v.z, l.cone ? cos(l.cone[1]) : -3);
  v.set(...l.d).normalize().applyQuaternion(q); setD(n, v.x, v.y, v.z, l.cone ? cos(l.cone[0]) : -2);
}
/** The map of one room, made once. Generous at every edge: a lamp too many costs a little time, a lamp too few would show. */
function mapOf(r, first) {
  if (r.lampMap) return r.lampMap;
  const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  const ps = r.lamps.slice(0, PER).map((l, i) => { const p = at(0, first + i), d = at(1, first + i), c = l.cone && !l.roams ? Math.min(180, l.cone[1]) * Math.PI / 180 : Math.PI; return { p: [p.x, p.y, p.z], d: [d.x, d.y, d.z], reach: l.reach + .02, sin: Math.sin(c), cos: Math.cos(c), cone: c < 1.5, roams: l.roams }; });
  for (const l of ps) for (let k = 0; k < 3; k++) { const far = l.roams ? 0 : l.reach; lo[k] = Math.min(lo[k], l.p[k] - far); hi[k] = Math.max(hi[k], l.p[k] + far); }
  // Nothing solid lies far under the floors or high above the roofs, but everything the lamps reach is covered anyway.
  const [X, Y, Z] = CELLS, size = [X, Y, Z].map((n, k) => (hi[k] - lo[k]) / n), h = size.map(s => s / 2), round = Math.hypot(...h) + .02, bits = new Uint32Array(X * Y * Z * 4);
  ps.forEach((l, i) => {
    const w = i >> 5, bit = (1 << (i & 31)) >>> 0, a = [0, 1, 2].map(k => l.roams ? 0 : Math.max(0, Math.floor((l.p[k] - l.reach - lo[k]) / size[k]))), b = [0, 1, 2].map(k => l.roams ? CELLS[k] - 1 : Math.min(CELLS[k] - 1, Math.floor((l.p[k] + l.reach - lo[k]) / size[k])));
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
      if (!l.roams) {
        const vx = lo[0] + (x + .5) * size[0] - l.p[0], vy = lo[1] + (y + .5) * size[1] - l.p[1], vz = lo[2] + (z + .5) * size[2] - l.p[2];
        const nx = Math.max(0, Math.abs(vx) - h[0]), ny = Math.max(0, Math.abs(vy) - h[1]), nz = Math.max(0, Math.abs(vz) - h[2]); if (nx * nx + ny * ny + nz * nz > l.reach * l.reach) continue;
        // The ball around the cube against the cone.
        if (l.cone) { const along = vx * l.d[0] + vy * l.d[1] + vz * l.d[2], off = Math.sqrt(Math.max(0, vx * vx + vy * vy + vz * vz - along * along)); if (off * l.cos - along * l.sin > round || along < -round) continue; }
      }
      bits[(x + X * (y + Y * z)) * 4 + w] |= bit;
    }
  });
  const t = new THREE.Data3DTexture(bits, X, Y, Z); t.format = THREE.RGBAIntegerFormat; t.type = THREE.UnsignedIntType; t.internalFormat = 'RGBA32UI'; t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true;
  return r.lampMap = { t, lo: new THREE.Vector3(...lo), per: new THREE.Vector3(...size.map(s => 1 / s)) };
}
/** Puts the lamps of the visible rooms in the shared list, the foyer first. */
export function useLamps(foyer, room) {
  const U = lampUniforms; loaded = []; roaming = []; let n = 0;
  for (const r of [foyer, room]) {
    if (r) {
      r.group.updateMatrixWorld(true); r.group.getWorldQuaternion(q); const first = n;
      for (const l of r.lamps) {
        if (n - first >= PER) { console.warn('Too many lamps'); break; }
        place(n, r, l); if (l.roams) roaming.push([n, r, l]); loaded.push([r, l]); n++;
      }
      const m = mapOf(r, first), k = r === foyer ? 'A' : 'B'; U['tLamp' + k].value = m.t; U[`uLamp${k}0`].value.copy(m.lo); U[`uLamp${k}1`].value.copy(m.per);
    }
    if (r === foyer) U.uLampL.value = n;
  }
}
/** level(room, kind) is the dimmer position, 0 to 1. */
export function dimLamps(level) {
  list.needsUpdate = true; for (const [n, r, l] of roaming) { r.group.getWorldQuaternion(q); place(n, r, l); }
  loaded.forEach(([r, l], i) => { const w = r.wrath || 0, k = l.power * GAIN * level(r, l.kind) * (1 - w * (l.kind === 'accent' ? .8 : .55)), red = l.kind !== 'accent' ? Math.max(r.pulse || 0, w * .22) : 0, keep = 1 - Math.max(red, w * .95); setC(i, (l.c.r + l.c.g * w * .4 + l.c.b * w * .3) * k + red * 30, l.c.g * k * keep, l.c.b * k * keep, k + red > 0.0005 ? l.reach : 0); });
}
