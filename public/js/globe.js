// Draws the planets you make yourself, in the windows of Deck Nine and in the sky of Starlite or the lobby.
import * as THREE from 'three';

const INDEX = { gas: 0, rock: 1, ocean: 2, ice: 3, lava: 4, sun: 5, swirl: 6, picture: 7 }, blank = new THREE.DataTexture(new Uint8Array([120, 120, 130, 255]), 1, 1); blank.needsUpdate = true;
export const globeUniforms = () => ({ gKind: { value: 0 }, g1: { value: new THREE.Color() }, g2: { value: new THREE.Color() }, g3: { value: new THREE.Color() }, gR: { value: .5 }, gAt: { value: new THREE.Vector2() }, gRing: { value: 0 }, gRingC: { value: new THREE.Color() }, gMoons: { value: 0 }, gMoonC: { value: new THREE.Color() }, gAir: { value: new THREE.Color() }, gCloud: { value: 0 }, gLights: { value: 0 }, gSky: { value: new THREE.Color() }, gStars: { value: 1 }, gMap: { value: blank } });
/** Fills them in from what heavens.js says of a planet. `print(name)` gives { t }, a texture of one of the pictures. */
export function paintGlobe(u, p, print) {
  const [kind, pic] = p.kind.split(':'); u.gKind.value = INDEX[kind] ?? 0; for (const [k, v] of [['g1', p.c1], ['g2', p.c2], ['g3', p.c3], ['gRingC', p.ringc], ['gMoonC', p.moonc], ['gAir', p.air], ['gSky', p.sky]]) u[k].value.setHex(parseInt(v, 16));
  u.gR.value = p.size; u.gAt.value.set(p.x, p.y); u.gRing.value = +p.ring; u.gMoons.value = p.moons; u.gCloud.value = p.cloud; u.gLights.value = +p.lights; u.gStars.value = p.stars;
  if (kind === 'picture' && pic) { if (u.gMap.pic !== pic) { if (u.gMap.value !== blank) u.gMap.value.dispose(); u.gMap.pic = pic; const t = u.gMap.value = print(pic).t; t.wrapS = THREE.MirroredRepeatWrapping; } } else if (u.gMap.pic) { u.gMap.value.dispose(); u.gMap.value = blank; u.gMap.pic = null; }
}
/** Needs uT, n(vec2), h(vec2), fb(vec2) and day(vec3) around it. `u` is the place seen from the middle, `c` what is behind. */
export const GLOBE = `
  uniform int gKind, gMoons; uniform vec3 g1, g2, g3, gRingC, gMoonC, gAir, gSky; uniform vec2 gAt; uniform float gR, gRing, gCloud, gLights, gStars; uniform sampler2D gMap;
  vec3 gBall(vec2 u, float R){ return vec3(u,sqrt(max(R*R-dot(u,u),0.)))/R; }
  float gCrater(vec2 q){ vec2 i = floor(q), f = fract(q); float d = 1.; for(int a=-1;a<=1;a++) for(int b=-1;b<=1;b++){ vec2 g = vec2(a,b), o = vec2(h(i+g+3.1),h(i+g+7.7)); d = min(d,length(g+o-f)/(.25+.5*h(i+g+1.3))); } return d; }
  vec3 globe(vec2 u, float R, vec3 c){ float l = length(u); vec2 S = vec2(-.88,.47);
    if (l < R) { vec3 N = gBall(u,R); float a = day(N); vec2 q = vec2(atan(N.x,N.z)+uT*.01,asin(clamp(N.y,-1.,1.))); vec3 g;
      if (gKind == 0) { float band = fb(vec2(N.y*7.+fb(q*vec2(1.6,4.)+uT*.004)*1.3,2.)); g = mix(g1,g2,smoothstep(.2,.72,band))*(.75+.5*fb(vec2(q.x*2.,N.y*22.))); float spot = length((N.xy-vec2(.22,-.3))*vec2(1.,2.1)); g = mix(g,g3,smoothstep(.2,.12,spot+.03*fb(N.xy*20.))*step(0.,N.z)); }
      else if (gKind == 1) { float e = fb(q*4.+3.), k = gCrater(q*3.2), k2 = gCrater(q*8.+9.); g = mix(g1,g2,smoothstep(.25,.7,e)); g = mix(g,g3,smoothstep(.55,.75,fb(q*2.+11.))*.8); g *= 1.-.45*smoothstep(1.,.6,k)+.35*smoothstep(.16,.0,abs(k-1.))-.2*smoothstep(1.,.5,k2); }
      else if (gKind == 2) { float e = fb(q*2.6+1.7), land = smoothstep(.47,.5,e), beach = land*(1.-smoothstep(.5,.55,e)); g = mix(g1*(.55+.9*smoothstep(.25,.47,e)),mix(g2,g3,smoothstep(.5,.72,fb(q*7.)*.6+e*.5)),land)+beach*g3*.25; g += (1.-land)*vec3(1.)*pow(max(dot(N,normalize(vec3(-.45,.35,.8))),0.),60.)*.6; g = mix(g,vec3(.92,.96,1.),smoothstep(.86,.93,abs(N.y)+.1*fb(q*6.))); }
      else if (gKind == 3) { float e = fb(q*3.), k = abs(fb(q*5.+e*2.)-.47), k2 = abs(fb(q*11.+4.)-.47); g = mix(g1,g2,smoothstep(.3,.65,e)); g = mix(g,g3,smoothstep(.022,.0,k)*.85+smoothstep(.014,.0,k2)*.4); g += vec3(1.)*pow(max(dot(N,normalize(vec3(-.45,.35,.8))),0.),30.)*.25; }
      else if (gKind == 4) { float e = fb(q*5.+fb(q*3.)*2.), k = smoothstep(.09,.0,abs(e-.47)); g = mix(g1,g2,fb(q*14.))*.8; vec3 hot = g3*k*k*(2.6+1.2*sin(uT*.8+e*30.)); return g*a*1.2+hot+gAir*pow(1.-N.z,3.)*(a*.8+.1); }
      else if (gKind == 5) { float e = fb(q*6.+fb(q*9.-uT*.02)*1.6+uT*.02); return mix(g2,g1,smoothstep(.2,.7,e)*N.z)*(1.6+1.4*N.z)+g3*smoothstep(.62,.75,e)*2.; }
      else if (gKind == 6) { float w = atan(N.y,N.x)+(1.-N.z)*5.+uT*.05, s = fract(w/6.2832*6.)*3.; g = s < 1. ? g1 : s < 2. ? g2 : g3; float e = min(fract(s),1.-fract(s)); g *= .82+.18*smoothstep(.0,.05,e); g += vec3(1.)*pow(max(dot(N,normalize(vec3(-.45,.45,.77))),0.),50.)*.8; }
      else g = texture2D(gMap,vec2(q.x/6.2832*2.+.5,q.y/3.1416+.5)).rgb;
      float cl = smoothstep(.75-.5*gCloud,.98-.45*gCloud,fb(q*vec2(4.,7.)+vec2(uT*.006,4.))*1.15)*step(.01,gCloud); g = mix(g,vec3(.95),cl*.9);
      c = g*a*1.5+gAir*pow(1.-N.z,3.)*a*.9; if (gLights > .5) c += (1.-a)*(1.-cl)*step(.78,h(floor(q*vec2(60.,70.))))*smoothstep(.42,.6,fb(q*3.+1.7))*vec3(1.,.72,.35)*.8;
      // The ring throws its shadow.
      if (gRing > .5) c *= 1.-.5*smoothstep(.07,.0,abs(N.y*.94-N.x*.34-.16))*a;
    } else { float hot = gKind == 5 ? 1. : 0.; c += mix(gAir,g2,hot)*exp(-(l-R)/R*mix(12.,3.2,hot))*mix(.45*smoothstep(-.6,.5,dot(u/l,S)),1.1,hot); }
    if (gRing > .5) { vec2 v = vec2(u.x*.94+u.y*.34,(u.y*.94-u.x*.34)); float g = length(v*vec2(1.,5.))/R; if (g > 1.3 && g < 2.05 && (v.y < 0. || l > R)) c = mix(c,gRingC*(.3+.8*n(vec2(g*31.,1.))),.85*smoothstep(1.3,1.34,g)*smoothstep(2.05,2.,g)*smoothstep(.2,.45,n(vec2(g*13.,4.)))); }
    for (int i=0;i<4;i++) { if (i >= gMoons) break; float k = float(i), t = uT*(.03-.005*k)+k*2.1+.5; vec2 m = u-vec2(cos(t)*(1.65+k*.42),sin(t)*(.34+k*.1)+.12)*R; float r = R*(.15-.026*k); if (length(m) < r && (sin(t) < 0. || l > R)) { vec3 N = gBall(m,r); c = gMoonC*(.5+.7*fb(N.xy*4.+k*5.))*day(N)*1.4; } }
    return c; }`;
