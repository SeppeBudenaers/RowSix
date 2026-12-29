// Dozens of spotlights per room without a cost per light in draw calls: every
// standard material loops over one shared list in its own shader.
import * as THREE from 'three';

export const MAX = 124; // the foyer and IMAX together, with a door open between them
const blank = () => Array.from({ length: MAX }, () => new THREE.Vector4());
export const lampUniforms = { uLampP: { value: blank() }, uLampD: { value: blank() }, uLampC: { value: blank() }, uLampN: { value: 0 }, uLampL: { value: 0 }, uOutside: { value: 1 } };

THREE.ShaderChunk.lights_pars_begin += `
#ifndef LAMPS
#define LAMPS
uniform vec4 uLampP[${MAX}]; uniform vec4 uLampD[${MAX}]; uniform vec4 uLampC[${MAX}]; uniform int uLampN, uLampL; uniform float uOutside;
#endif`;
THREE.ShaderChunk.lights_fragment_end = `
#if defined( RE_Direct ) && defined( STANDARD )
{
  vec3 lampAt = cameraPosition + ( vec4( geometryPosition, 0. ) * viewMatrix ).xyz;
  vec3 lampN = ( vec4( geometryNormal, 0. ) * viewMatrix ).xyz;
  IncidentLight lamp; lamp.visible = true;
  // The foyer's lamps come first in the list; walls between rooms stop light without tracing it.
  bool foyer = ( abs( lampAt.x ) < 18.3 && ( lampAt.z > -9.3 || abs( lampAt.x ) < 3.75 ) ) || ( lampAt.z > 9.1 && uOutside > .5 );
  int last = foyer ? uLampL : uLampN;
  for ( int i = foyer ? 0 : uLampL; i < last; i ++ ) {
    vec3 l = uLampP[i].xyz - lampAt; float d2 = dot( l, l ), reach = uLampC[i].w;
    if ( d2 > reach * reach ) continue;
    l *= inversesqrt( d2 );
    float cone = smoothstep( uLampP[i].w, uLampD[i].w, dot( -l, uLampD[i].xyz ) );
    if ( cone <= 0. || dot( l, lampN ) <= 0. ) continue;
    float edge = 1. - d2 * d2 / ( reach * reach * reach * reach );
    lamp.color = uLampC[i].rgb * ( cone * edge * edge / max( d2, .02 ) );
    lamp.direction = ( viewMatrix * vec4( l, 0. ) ).xyz;
    RE_Direct( lamp, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
  }
}
#endif
` + THREE.ShaderChunk.lights_fragment_end;
export const attach = shader => { Object.assign(shader.uniforms, lampUniforms); };
THREE.Material.prototype.onBeforeCompile = attach;

const cos = d => Math.cos(d * Math.PI / 180), v = new THREE.Vector3(), q = new THREE.Quaternion();
/** Shorthand for a room's lamp list. cone: [soft inner, outer] in degrees; none means a bare bulb. */
export const lamp = (x, y, z, color, power, { to = null, cone = null, reach = 14, kind = 'house' } = {}) => ({ p: [x, y, z], d: to ? [to[0] - x, to[1] - y, to[2] - z] : [0, -1, 0], c: new THREE.Color(color), power, cone, reach, kind });

const GAIN = 4;
let loaded = [];
/** Puts the lamps of the visible rooms in the shared list, the foyer first. */
export function useLamps(foyer, room) {
  const U = lampUniforms; loaded = []; let n = 0;
  for (const r of [foyer, room]) {
    if (r) {
      r.group.updateMatrixWorld(true); r.group.getWorldQuaternion(q);
      for (const l of r.lamps) {
        if (n >= MAX) { console.warn('Too many lamps'); break; }
        v.set(...l.p).applyMatrix4(r.group.matrixWorld); U.uLampP.value[n].set(v.x, v.y, v.z, l.cone ? cos(l.cone[1]) : -3);
        v.set(...l.d).normalize().applyQuaternion(q); U.uLampD.value[n].set(v.x, v.y, v.z, l.cone ? cos(l.cone[0]) : -2);
        loaded.push([r, l]); n++;
      }
    }
    if (r === foyer) U.uLampL.value = n;
  }
  U.uLampN.value = n;
}
/** level(room, kind) is the dimmer position, 0 to 1. */
export function dimLamps(level) {
  const C = lampUniforms.uLampC.value;
  loaded.forEach(([r, l], i) => { const w = r.wrath || 0, k = l.power * GAIN * level(r, l.kind) * (1 - w * (l.kind === 'accent' ? .8 : .55)), red = l.kind !== 'accent' ? Math.max(r.pulse || 0, w * .22) : 0, keep = 1 - Math.max(red, w * .95); C[i].set((l.c.r + l.c.g * w * .4 + l.c.b * w * .3) * k + red * 30, l.c.g * k * keep, l.c.b * k * keep, k + red > 0.0005 ? l.reach : 0); });
}
