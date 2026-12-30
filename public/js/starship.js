// Deck Nine: the bridge of a ship that happens to have a cinema on it. The helm by the door
// really flies: every jump ends somewhere else, for everybody on board.
import * as THREE from 'three';
import { SHELL, SHY, LID, mat, mats, neon, textTex, canvasTex, plane, strip, GLOW } from './kit.js';
import { lamp } from './lamps.js';
import { STOPS, planet, stops } from './heavens.js';
import { GLOBE, globeUniforms, paintGlobe } from './globe.js';
import { room, ramp, doorWall, seating, booth, DOOR } from './rooms.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const PLACES = [
  ['Ringside', 'Good view, terrible parking.'],
  ['Arrakis', 'Bring water. Walk without rhythm.'],
  ['Earth', 'Mostly harmless.'],
  ['Gargantua', 'One hour here is seven years back home.'],
  ['Small moon', "That's no moon."],
  ['Binary sunset', 'Best watched with power converters.'],
  ['Bathtub', 'Squeaky clean. Not on any chart.'],
];
/** The last place is not in the round; you need its star code. */
const ROUND = PLACES.length - 1;

const space = () => new THREE.ShaderMaterial({
  uniforms: { uT: { value: 0 }, uWarp: { value: 0 }, uPlace: { value: 0 }, ...globeUniforms() },
  vertexShader: 'varying vec3 vP, vC; void main(){ vP = position; vC = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  // Drawn as if far behind the glass, so it slides past correctly when you walk.
  fragmentShader: `varying vec3 vP, vC; uniform float uT, uWarp; uniform int uPlace; float h(vec2 p){ return fract(sin(dot(p,vec2(41.3,289.1)))*45758.5); }
    float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); }
    float fb(vec2 p){ return n(p)*.5+n(p*2.1)*.25+n(p*4.3)*.125+n(p*8.7)*.06; }
    const vec3 SUN = vec3(-.65,.35,.5);
    vec3 ball(vec2 u, float R){ return vec3(u,sqrt(max(R*R-dot(u,u),0.)))/R; }
    float day(vec3 N){ return smoothstep(-.12,.6,dot(N,normalize(SUN))); }
    ${GLOBE}
    void main(){ vec3 d = normalize(vP-vC); vec2 p = vP.xy*.12+d.xy/max(-d.z,.12)*1.1; vec3 c = vec3(.001,.002,.006);
      vec3 tintA = uPlace==1 ? vec3(.14,.05,.015) : uPlace==3 ? vec3(.07,.03,.02) : uPlace==5 ? vec3(.16,.05,.04) : uPlace==2 ? vec3(.02,.04,.12) : uPlace==7 ? gSky : vec3(.05,.015,.12);
      float neb = fb(p*1.3+vec2(uT*.004,0.)); c += (tintA*smoothstep(.35,.8,neb)+vec3(.0,.04,.08)*smoothstep(.45,.9,fb(p*1.9+7.)))*(1.-uWarp*.7);
      vec2 u = p-vec2(-1.15-uWarp*7.,.12); float l = length(u);
      vec2 sp = p; if (uPlace==3 && l > .02) sp += u/l*(-.09/(l+.05)); // the hole bends the stars behind it
      for(int i=0;i<4;i++){ float k = float(i)+1.; vec2 q = vec2((sp.x+uT*(.004+uWarp*1.7)*k)/(1.+uWarp*16.),sp.y)*(7.+k*7.), g = floor(q), f = fract(q)-.5; float s = h(g+k*17.); vec2 o = (vec2(h(g+3.),h(g+9.))-.5)*.7; float e = length(f-o);
        c += (uPlace==7 ? gStars : 1.)*step(uPlace==7 ? .7-.12*max(gStars-1.,0.) : .7,s)*smoothstep(.05+.03*s,.0,e)*mix(vec3(1.,.8,.6),vec3(.6,.8,1.),h(g+5.))*(1.+8.*pow(s,14.))*(1.+uWarp*3.); }
      float R = .52;
      if (uPlace==7) c = globe(p-gAt+vec2(uWarp*7.,0.),gR,c);
      else if (uPlace==0) {
        if (l < R) { vec3 N = ball(u,R); float a = day(N), band = fb(vec2(N.y*7.+fb(N.xy*4.+uT*.01)*1.4,2.)); vec3 g = mix(vec3(.42,.16,.06),vec3(.95,.66,.38),band)*(.75+.5*fb(vec2(N.x*3.,N.y*22.))); c = g*a*1.5+vec3(.4,.6,1.)*pow(1.-N.z,3.)*a*.8; }
        else c += vec3(1.,.5,.25)*exp(-(l-R)*26.)*.35*smoothstep(-.6,.5,dot(u/l,vec2(-.88,.47)));
        float ring = length(vec2(u.x*.94+u.y*.34,(u.y*.94-u.x*.34)*5.)); if (ring > .68 && ring < 1.02 && (u.y*.94-u.x*.34 < 0. || l > R)) c = mix(c, vec3(.8,.62,.45)*(.3+.7*n(vec2(ring*60.,1.))), .75*smoothstep(.68,.7,ring)*smoothstep(1.02,1.,ring)*step(.35,n(vec2(ring*24.,4.))));
      } else if (uPlace==1) {
        if (l < R) { vec3 N = ball(u,R); float a = day(N), dune = fb(vec2(N.x*9.+fb(N.xy*6.)*3.,N.y*26.)), rock = smoothstep(.5,.62,fb(N.xy*3.4+3.)); c = mix(mix(vec3(.62,.28,.08),vec3(1.,.66,.3),dune),vec3(.26,.12,.06),rock*.75)*a*1.5+vec3(1.,.55,.25)*pow(1.-N.z,3.)*a; }
        else c += vec3(1.,.5,.18)*exp(-(l-R)*20.)*.5*smoothstep(-.6,.5,dot(u/l,vec2(-.88,.47)));
        for (int i=0;i<2;i++){ vec2 m = u-(i==0?vec2(.86,.36):vec2(1.1,.1)); float r = i==0?.085:.045; if (length(m) < r) { vec3 N = ball(m,r); c = vec3(.75,.68,.6)*(.5+.6*fb(N.xy*5.))*day(N)*1.3; } }
      } else if (uPlace==2) {
        if (l < R) { vec3 N = ball(u,R); float a = day(N); vec2 q = vec2(atan(N.x,N.z)+uT*.008,N.y*1.4); float land = smoothstep(.47,.52,fb(q*2.6+1.7)), ice = smoothstep(.78,.86,abs(N.y)+.1*fb(q*6.)), cloud = smoothstep(.46,.72,fb(q*vec2(4.,7.)+vec2(uT*.006,4.)));
          vec3 g = mix(vec3(.01,.07,.26),mix(vec3(.06,.22,.05),vec3(.42,.32,.16),fb(q*7.)),land); g = mix(g,vec3(.9,.95,1.),max(ice,cloud*.85)); c = g*a*1.6+vec3(.25,.5,1.)*pow(1.-N.z,2.4)*a*1.2+(1.-a)*land*step(.8,h(floor(q*70.)))*vec3(1.,.7,.3)*.5; }
        else c += vec3(.25,.55,1.)*exp(-(l-R)*24.)*.6*smoothstep(-.6,.5,dot(u/l,vec2(-.88,.47)));
      } else if (uPlace==3) {
        vec2 q = vec2(u.x*.98+u.y*.18,u.y*.98-u.x*.18); float hole = .24, e = length(q*vec2(1.,7.5)), swirl = fb(vec2(e*13.-uT*.02,atan(q.y*7.5,q.x)*2.+uT*.25));
        float halo = exp(-abs(l-hole*1.24)*34.)*1.7+exp(-abs(l-hole*1.5)*15.)*.5; vec3 fire = mix(vec3(1.,.34,.08),vec3(1.,.86,.62),smoothstep(1.,.3,e));
        c *= smoothstep(hole,hole*1.8,l); c += fire*halo*(.7+.6*swirl)*smoothstep(hole*.98,hole*1.06,l);
        float disc = smoothstep(.3,.36,e)*smoothstep(1.05,.45,e)*(.35+1.3*swirl)*(1.25-.9*u.x); if (q.y < .02 || l > hole) c = mix(c,fire*disc*2.4,clamp(disc*1.4,0.,1.));
      } else if (uPlace==4) {
        if (l < R) { vec3 N = ball(u,R); vec2 g = vec2(atan(N.x,N.z)*14.,asin(clamp(N.y,-1.,1.))*16.); float plate = .62+.3*h(floor(g))+.16*h(floor(g*3.)), seam = min(smoothstep(0.,.08,fract(g.x)),smoothstep(0.,.08,fract(g.y))); vec3 D = normalize(vec3(-.36,.5,.78)); float dish = acos(clamp(dot(N,D),-1.,1.));
          vec3 M = dish < .4 ? normalize(mix(N,-reflect(-N,D),.42)) : N; float a = day(M); plate *= dish < .4 ? .86+.1*step(.1,dish) : 1.; if (abs(dish-.4) < .016) plate *= .45; if (abs(N.y) < .022) { plate *= .25; }
          c = vec3(.5,.53,.58)*plate*mix(.75,1.,seam)*a*1.25; c += (1.-a)*step(.965,h(floor(g*5.)))*vec3(1.,.85,.5)*.7; if (dish < .035) c += vec3(.2,1.,.3)*(.4+.4*sin(uT*2.)); }
      } else if (uPlace==6) {
        // A planet of bath water, and what floats on it.
        vec2 w = u-vec2(.1,-1.28); if (length(w) < 1.05) { vec3 N = ball(w,1.05); float foam = smoothstep(.62,.72,fb(N.xy*9.+uT*.02)), wave = .5+.5*sin(N.y*60.+fb(N.xy*7.)*9.+uT*.6); c = mix(mix(vec3(.02,.22,.34),vec3(.10,.5,.62),wave),vec3(.92,.97,1.),foam)*(.35+.9*day(N))+vec3(.4,.8,1.)*pow(1.-N.z,3.)*.7; }
        else c += vec3(.25,.7,.9)*exp(-(length(w)-1.05)*16.)*.45;
        vec2 q = u-vec2(.12,.02+.012*sin(uT*.7)); float bodyR = length((q-vec2(.05,-.1))/vec2(.36,.2)), tail = length((q-vec2(.36,.0))/vec2(.13,.09)), headR = length((q-vec2(-.16,.17))/.165), beak = length((q-vec2(-.335,.14))/vec2(.095,.04)), eye = length((q-vec2(-.215,.215))/.028);
        vec3 yellow = vec3(1.,.74,.06); float cut = step(-.235,q.y);
        if (min(bodyR,tail) < 1. && cut > .5) { vec3 N = bodyR < 1. ? vec3((q-vec2(.05,-.1))/vec2(.36,.2),0.) : vec3((q-vec2(.36,.0))/vec2(.13,.09),0.); N.z = sqrt(max(1.-dot(N.xy,N.xy),0.)); c = yellow*(.25+1.15*day(N))+vec3(.9)*pow(max(dot(N,normalize(vec3(-.5,.6,.65))),0.),30.); float wing = length((q-vec2(.1,-.07))/vec2(.17,.085)); c *= 1.-.3*smoothstep(.08,.0,abs(wing-1.)); }
        if (beak < 1.) { float k = sqrt(1.-beak*beak); c = vec3(1.,.28,.04)*(.35+.9*k); c *= .55+.45*smoothstep(.0,.006,abs(q.y-.138)); }
        if (headR < 1.) { vec3 N = vec3((q-vec2(-.16,.17))/.165,0.); N.z = sqrt(max(1.-dot(N.xy,N.xy),0.)); c = yellow*(.28+1.15*day(N))+vec3(.9)*pow(max(dot(N,normalize(vec3(-.5,.6,.65))),0.),40.); if (eye < 1.) c = length((q-vec2(-.224,.224))/.009) < 1. ? vec3(1.4) : vec3(.01); }
      } else {
        for (int i=0;i<2;i++){ vec2 m = u-(i==0?vec2(-.1,.14):vec2(.62,-.16)); float r = i==0?.3:.17, q = length(m); vec3 s = i==0?vec3(1.,.72,.36):vec3(1.,.34,.14); c += s*exp(-max(q-r,0.)*5.5)*.75; if (q < r) { vec3 N = ball(m,r); c = s*(2.1+1.2*fb(N.xy*7.+uT*.03))*(.55+.45*N.z); } }
      }
      gl_FragColor = vec4(c,1.); }`,
});

/** Moves every corner of a closed outline k inwards along its mitre. */
function inset(pts, k) {
  let area = 0; pts.forEach(([x, y], i) => { const [a, b] = pts[(i + 1) % pts.length]; area += x * b - a * y; }); const w = Math.sign(area);
  return pts.map(([x, y], i) => { const [ax, ay] = pts[(i + pts.length - 1) % pts.length], [bx, by] = pts[(i + 1) % pts.length], a = Math.hypot(x - ax, y - ay), b = Math.hypot(bx - x, by - y), n1 = [-(y - ay) / a * w, (x - ax) / a * w], n2 = [-(by - y) / b * w, (bx - x) / b * w], q = 1 + n1[0] * n2[0] + n1[1] * n2[1]; return [x + (n1[0] + n2[0]) / q * k, y + (n1[1] + n2[1]) / q * k]; });
}
const vec = l => l.map(p => new THREE.Vector2(...p));
/** A flat ring between two outlines, `deep` thick around z = 0. */
function ring(outer, inner, deep, bevel = 0) {
  // Outline one way round, hole the other: otherwise the inner faces look the wrong way and vanish.
  const turn = (l, sign) => THREE.ShapeUtils.area(l) * sign < 0 ? l.reverse() : l, s = new THREE.Shape(turn(vec(outer), 1)); s.holes.push(new THREE.Path(turn(vec(inner), -1)));
  return new THREE.ExtrudeGeometry(s, { depth: deep - bevel * 2, bevelEnabled: !!bevel, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2 }).translate(0, 0, -deep / 2 + bevel);
}

export function starship() {
  const W = 16, D = 27, top = 7.6, low = -2.4, slope = z => z > -4 ? 0 : z > -21 ? -2.4 * (-4 - z) / 17 : z > -24.2 ? -2.4 : -1.5;
  const { r, b, group, house, piece } = room('starship', W, D, { w: 12.4, h: 6.975, y: 2.39, z: -26.2 }, V(0, 5.9, -0.7), { floor: (x, z) => slope(z), hard: true, haze: .8 });
  const hull = mats.hull(0x7b8494), dark = mats.hull(0x2b303b), white = mat(0xc9d0da, .3, .2), grey = mat(0x59616e, .45, .4), rubber = mat(0x0d0e12, .7), cyan = house.lamp(0x37d5ff, 5, .16), amber = house.lamp(0xff9a3c, 4.2, .16), cool = house.lamp(0xdcecff, 2.6, .01);
  const m = { cloth: mats.leather(0x1d2b45), frame: white, metal: mats.metal(0x5d6673, .35), trim: white, shell: mat(0x1b2130, .5, .3), glow: cyan };
  const path = h => [[-.3, h], [-4, h], [-21, low + h], [-24.2, low + h]];

  // Deck: dark plating with a lighter walkway between two lines of light.
  const deck = piece.open('floor', 'Deck', 0, 0, 0, SHY); ramp(b, dark, -W / 2, W / 2, [[0, 0], [-4, 0], [-21, low], [-24.2, low]]); b.box(dark, W, -1.5 - low, D - 24.2, 0, low, -(24.2 + D) / 2).box(white, W, .05, .06, 0, -1.55, -24.18).box(cyan, W - 1, .025, .02, 0, -1.62, -24.21);
  strip(b, hull, path(.006), 0, 1.8, .016); for (const s of [-1, 1]) { strip(b, grey, path(.012), s * .94, .08, .028); strip(b, cyan, path(.026), s * .94, .026, .008); } deck();

  // Ribs, each with one unbroken line of light around the inside of the opening.
  const wallLine = [[-8, -2.6], [-8, 7.6], [8, 7.6], [8, -2.6]], open = [[-7.4, -2.6], [-7.1, 1.4], [-7.4, 4.6], [-5.9, 6.9], [5.9, 6.9], [7.4, 4.6], [7.1, 1.4], [7.4, -2.6]];
  const rib = ring(wallLine, open, .5), groove = ring(inset(open, -.02), inset(open, .012), .2), light = ring(inset(open, .004), inset(open, .024), .05);
  const ribs = Array.from({ length: 6 }, (_, i) => -1.9 - i * 4.3);
  for (const [n, z] of ribs.entries()) {
    const close = piece.open(`rib-${n + 1}`, `Rib ${n + 1}`, 0, z, 0, SHELL);
    b.geo(white, rib, 0, 0, z).geo(rubber, groove, 0, 0, z).geo(cyan, light, 0, 0, z);
    for (const s of [-1, 1]) { r.lamps.push(lamp(s * 6.7, 3.2, z, 0x5cd4ff, 3, { reach: 6, kind: 'accent' })); for (const y of [-1.6, 5.75]) b.box(grey, .5, .1, .54, s * (y < 0 ? 7.68 : 7.5), y, z, { round: .02 }); }
    r.lamps.push(lamp(-2.4, 6.75, z, 0xdbeaff, 17, { cone: [40, 78], reach: 13 }), lamp(2.4, 6.75, z, 0xdbeaff, 17, { cone: [40, 78], reach: 13 })); close();
  }
  // Ceiling between the ribs: a light panel in a frame, with ducts on both sides.
  const lid = piece.open('ceiling', 'Ceiling', 0, -D / 2, 0, LID); for (const z of ribs.slice(0, 5).map(z => z - 2.15)) {
    b.box(white, 5.2, .16, 2.3, 0, top - .16, z, { round: .05 }).box(rubber, 4.7, .03, 1.8, 0, top - .185, z).box(cool, 4.5, .02, .5, 0, top - .2, z - .5).box(cool, 4.5, .02, .5, 0, top - .2, z + .5).box(grey, 4.7, .06, .12, 0, top - .22, z);
    for (const s of [-1, 1]) { b.cyl(m.metal, .15, .15, 3.8, s * 3.3, top - .22 - 1.9, z, { rx: Math.PI / 2, seg: 20 }).cyl(rubber, .08, .08, 3.8, s * 3.68, top - .14 - 1.9, z, { rx: Math.PI / 2, seg: 14 }).cyl(white, .1, .1, 3.8, s * 4.0, top - .16 - 1.9, z, { rx: Math.PI / 2, seg: 14 }); for (const k of [-1, 1]) b.box(grey, 1.1, .34, .1, s * 3.62, top - .36, z + k * 1.2, { round: .02 }); }
  }
  b.box(dark, W, .3, D, 0, top, -D / 2); lid();

  // Sides: windows, a sill to lean on, screens above, and a rail and a line of light that follow the floor.
  const panes = [], view = space(), glass = new THREE.MeshStandardMaterial({ color: 0x88aacc, roughness: .04, metalness: .2, transparent: true, opacity: .08, depthWrite: false });
  const NOTICES = [['OXYGEN', '21%', 'Popcorn smell: 79%'], ["DON'T PANIC", '42', 'Always know where your towel is'], ['DECKS ON THIS SHIP', '9', 'We checked. Twice.'], ['SHIELDS', '100%', 'Against spoilers'], ['ALL FINE', 'OK', 'The fire is part of the show'],
    ['REPLICATOR', 'TEA', 'Earl Grey. Hot.'], ['RED SHIRTS LEFT', '3', 'It was 7 this morning'], ['DAYS WITHOUT INCIDENT', '0', 'Who pressed the button?'], ['IN SPACE', '0 dB', 'No one can hear you chew'], ['CARGO', '40 crates', 'Purple stuff. Do not lick.']];
  const atlas = canvasTex(2048, 2048, (g, w) => NOTICES.forEach(([a, big, c], i) => {
    const x = i % 2 * w / 2, y = Math.floor(i / 2) * 408, hue = i % 3 === 1 ? '#ffb45e' : '#7ce8ff'; g.save(); g.translate(x, y); g.fillStyle = '#04121c'; g.fillRect(0, 0, 1024, 408); g.strokeStyle = hue + '30'; g.lineWidth = 2; for (let k = 0; k < 17; k++) { g.beginPath(); g.moveTo(k * 64, 0); g.lineTo(k * 64, 408); g.stroke(); } for (let k = 0; k < 7; k++) { g.beginPath(); g.moveTo(0, k * 64); g.lineTo(1024, k * 64); g.stroke(); }
    g.fillStyle = hue; g.fillRect(44, 40, 936, 6); g.font = '400 42px Michroma'; g.fillText(a, 44, 104, 936); g.font = '400 140px Michroma'; g.fillText(big, 44, 268, 620); g.fillStyle = '#e8f6ff'; g.font = '600 46px Urbanist'; g.fillText(c, 44, 350, 930);
    g.strokeStyle = hue; g.lineWidth = 5; g.beginPath(); for (let k = 0; k <= 60; k++) g.lineTo(690 + k * 4.8, 210 + Math.sin(k * (.3 + i * .07)) * 46 * Math.sin(k / 60 * 3.14) + Math.sin(k * 1.7 + i) * 9); g.stroke(); g.restore(); }));
  const shown = new THREE.MeshBasicMaterial({ map: atlas }); shown.color.setScalar(1.5); house.mats.push([shown, shown.color.clone(), .12]);
  for (const s of [-1, 1]) {
    const X = s * W / 2;
    b.solid(Math.min(X, X + s * .3), Math.max(X, X + s * .3), -D, 0); // all the way up: nobody jumps out of the window
    const side = s < 0 ? 'left' : 'right', wall = piece.open('wall-' + side, `Wall with windows, ${side}`, X + s * .15, -D / 2, 0, SHELL); b.solid(X + s * .15 - .15, X + s * .15 + .15, -D, 0, low, top); b.box(hull, .3, 3.7, D, X + s * .15, low, -D / 2).box(hull, .3, 3.7, D, X + s * .15, 3.9, -D / 2).box(rubber, .3, 2.6, 2, X + s * .15, 1.3, -26);
    { const p = plane(view, 25, 2.6, X + s * .25, 2.6, -12.5, -s * Math.PI / 2); group.add(p); panes.push(p); } b.geo(glass, new THREE.PlaneGeometry(25, 2.6), X - s * .01, 2.6, -12.5, 0, -s * Math.PI / 2);
    b.box(white, .34, .1, 24.7, X - s * .17, 1.2, -12.65, { round: .03 }).box(white, .2, .12, 24.7, X - s * .1, 3.88, -12.65, { round: .03 }).box(amber, .02, .025, 24.6, X - s * .325, 1.175, -12.65);
    strip(b, white, path(.92), X - s * .14, .07, .07); strip(b, rubber, path(.16), X - s * .03, .06, .32); strip(b, cyan, path(.34), X - s * .05, .03, .025);
    for (let i = 0; i < 4; i++) r.lamps.push(lamp(s * 7.55, .9 - i * .55, -4 - i * 5.6, 0xffa04a, 1.5, { reach: 4, kind: 'accent' })); wall();
    for (let i = 0; i < 5; i++) {
      const z = ribs[i] - 2.15, h = slope(z), k = i + (s > 0 ? 5 : 0), g = new THREE.PlaneGeometry(1.9, .757), uv = g.attributes.uv; for (let j = 0; j < 4; j++) uv.setXY(j, (k % 2 + uv.getX(j)) / 2, 1 - (Math.floor(k / 2) * 408 + (1 - uv.getY(j)) * 408) / 2048);
      piece(`screen-${k + 1}`, 'Wall screen', X, z, -s * Math.PI / 2, () => b.box(rubber, .14, .87, 2.02, X - s * .2, 4.42, z, { rz: s * .22, round: .03 }).geo(shown, g, X - s * .285, 4.855 - .02, z, .22, -s * Math.PI / 2), { y: 4.855, on: 'wall' });
      // Service panels between rail and sill, each with a row of lights.
      const panels = piece.open(`panels-${i + 1}-${side}`, `Service panels ${i + 1}, ${side}`, X, z, -s * Math.PI / 2, { on: 'wall', y: h + .73 }); for (const k of [-1, 1]) { b.box(grey, .06, .5, 1.3, X - s * .03, h + .38 + .1, z + k * .78, { round: .02 }); b.box(k > 0 ? amber : cyan, .012, .03, .5, X - s * .064, h + .85, z + k * .78 - .2).box(rubber, .012, .2, .7, X - s * .064, h + .55, z + k * .78 + .1); }
      for (const k of [-1.7, 1.7]) b.box(grey, .16, .06, .08, X - s * .07, h + .89 - k * .141 * (z < -6 ? 1 : 0), z + k); panels();
    }
  }
  // Bow: the screen sits in a frame with cut corners.
  b.solid(-W / 2, W / 2, -D - .3, -D, low, top); const bow = piece.open('wall-screen', 'Wall around the screen', 0, -D - .15, 0, SHELL); b.box(mat(0x030305, 1), W, top - low, .3, 0, low, -D - .15); b.solid(-W / 2, W / 2, -D, -25.95);
  const bay = [[-6.95, -1.45], [-6.95, 5.6], [-6.35, 6.25], [6.35, 6.25], [6.95, 5.6], [6.95, -1.45]]; b.geo(dark, ring([[-8, -1.5], [-8, 7.6], [8, 7.6], [8, -1.5]], bay, .3), 0, 0, -25.95).geo(white, ring(inset(bay, -.18), inset(bay, .02), .1), 0, 0, -25.78).geo(cyan, ring(inset(bay, .018), inset(bay, .045), .04), 0, 0, -25.77); bow();

  // Airlock: the way in, seen from the inside.
  const lock = piece.open('wall-back', 'Wall with the airlock', 0, -.16, 0, SHELL); doorWall(b, hull, W, -.6, top, -.16); const w2 = DOOR.w / 2, gate = [[-w2 - .75, -.5], [-w2 - .75, 2.75], [-w2 - .1, 3.75], [w2 + .1, 3.75], [w2 + .75, 2.75], [w2 + .75, -.5]], way = [[-w2, -.45], [-w2, DOOR.h], [w2, DOOR.h], [w2, -.45]];
  b.geo(white, ring(gate, way, .16), 0, 0, -.37).geo(rubber, ring(inset(gate, .13), inset(gate, .2), .03), 0, 0, -.45).geo(cyan, ring(inset(gate, .15), inset(gate, .18), .03), 0, 0, -.455);
  const hazard = canvasTex(1024, 64, (g, w, h) => { g.fillStyle = '#e9a11c'; g.fillRect(0, 0, w, h); g.fillStyle = '#14151a'; for (let i = -1; i < 17; i++) { g.beginPath(); g.moveTo(i * 64, h); g.lineTo(i * 64 + 32, h); g.lineTo(i * 64 + 64, 0); g.lineTo(i * 64 + 32, 0); g.fill(); } }); group.add(plane(new THREE.MeshStandardMaterial({ map: hazard, roughness: .7 }), 1.8, .13, 0, .021, -.62, Math.PI, 0)); group.children.at(-1).rotation.set(-Math.PI / 2, 0, Math.PI);
  const plate = new THREE.MeshBasicMaterial({ map: textTex('DECK 9', '400 150px Michroma', '#bff3ff', { w: 1024, h: 220, bg: '#0a1119' }) }); group.add(plane(plate, 1.7, .365, 0, 3.24, -.47, Math.PI)); lock();

  // Seats.
  const spots = [];
  for (let i = 0; i < 8; i++) { const z = -6.2 - i * 1.85, y = slope(z); for (const s of [-1, 1]) { for (let k = 0; k < 8; k++) spots.push({ x: s * (1.45 + k * .68), y, z, row: i, col: s < 0 ? 8 - k : 9 + k }); } }
  spots.sort((a, c) => a.row - c.row || a.col - c.col); seating(r, piece, 'pod', spots, m, .68, (row, s, y, z) => b.solid(s < 0 ? -6.7 : 1.05, s < 0 ? -1.05 : 6.7, z - .3, z + .42, y, y + 1.2));

  /* Your own planets have a name instead of a number. */
  const planets = new Map(); let off = new Set(); const called = k => typeof k === 'number' ? PLACES[k] : planets.has(k) ? [planets.get(k).name, planets.get(k).line] : PLACES[0], tour = () => { const l = [...PLACES.keys()].filter(k => k !== ROUND && !off.has(k)); for (const p of planets.values()) if (p.round) l.push(p.id); return l.length ? l : [0]; }, after = k => { const l = tour(); return l[(l.indexOf(k) + 1) % l.length]; };

  /* The helm: stands free, turned towards the door, with room to walk up to it. You look over it at the screen. */
  const hx = -3.5, hz = -3.1, turn = .5, helmed = piece.open('helm', 'Helm with the red button', hx, hz, turn, { on: 'floor' }), helm = new THREE.Group(); helm.position.set(hx, 0, hz); helm.rotation.y = turn; group.add(helm);
  const q = new b.constructor(helm), tilt = .4, desk = (x, u, up = 0) => [x, .96 + Math.sin(tilt) * u + Math.cos(tilt) * up, .1 - Math.cos(tilt) * u + Math.sin(tilt) * up]; // a point on the sloping top: u away from you
  const outline = new THREE.Shape(vec([[-.3, 0], [.18, 0], [.3, .5], [.42, .74], [.42, .84], [-.17, 1.075], [-.2, 1.42], [-.3, 1.42], [-.36, 1.0]])); // z, y
  q.geo(white, new THREE.ExtrudeGeometry(outline, { depth: 2.3, bevelSize: .03, bevelThickness: .03, bevelSegments: 3 }).rotateY(-Math.PI / 2).translate(1.15, 0, 0)); for (const s of [-1, 1]) q.box(grey, .05, .5, .3, s * 1.2, .12, -.06, { round: .02 });
  q.box(rubber, 2.2, .09, .56, 0, 0, -.04).box(cyan, 2.1, .02, .012, 0, .115, .222);
  const lay = (material, w, d, x, u, up = .034, h = .012) => { const [a, y, z] = desk(x, u, up); q.geo(material, new THREE.BoxGeometry(w, h, d), a, y, z, tilt); };
  lay(rubber, 2.16, .5, 0, -.02, .03); for (const s of [-1, 1]) for (let i = 0; i < 24; i++) lay([cyan, amber, cool, grey][(i * 7 + (i >> 2)) % 4], .05, .035, s * (.52 + (i % 6) * .09), .14 - (i >> 3) * .075 - (i > 11 ? .03 : 0), .042); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) lay(grey, .11, .02, s * (.56 + i * .13), -.18, .042, .03);
  const signBox = (map, w, h, x, u) => { const [a, y, z] = desk(x, u, .042), p = plane(new THREE.MeshBasicMaterial({ map }), w, h, a, y, z); p.rotation.set(tilt - Math.PI / 2, 0, 0); helm.add(p); };
  signBox(textTex('DO NOT PRESS', '700 100px Michroma', '#ff5a4d', { w: 1024, h: 170, bg: '#120406' }), .62, .103, 0, -.17);
  const button = new THREE.Mesh(new THREE.CylinderGeometry(.095, .105, .08, 40), new THREE.MeshStandardMaterial({ color: 0xb00c0c, emissive: 0xff1408, emissiveIntensity: 1.6, roughness: .25 })), at0 = V(...desk(0, .04, .07)), into = V(0, -Math.cos(tilt), -Math.sin(tilt)); button.rotation.x = tilt; helm.add(button);
  { const [x, y, z] = desk(0, .04, .045); q.geo(m.metal, new THREE.TorusGeometry(.125, .024, 12, 40).rotateX(Math.PI / 2), x, y, z, tilt).geo(amber, new THREE.TorusGeometry(.165, .006, 6, 40).rotateX(Math.PI / 2), x, y - .004, z, tilt); }
  // Throttle: pushes itself forward during a jump.
  const lever = new THREE.Group(); lever.position.set(...desk(.36, -.02, .03)); lever.add(new THREE.Mesh(new THREE.CylinderGeometry(.012, .016, .17, 14).translate(0, .085, 0), m.metal), new THREE.Mesh(new THREE.CapsuleGeometry(.026, .09, 6, 14).rotateZ(Math.PI / 2).translate(0, .18, 0), rubber)); helm.add(lever); lay(grey, .05, .3, .36, .0, .04);
  // Three displays along the back; the middle one says where you are.
  const nav = document.createElement('canvas'); nav.width = 1024; nav.height = 300; const ng = nav.getContext('2d'), nt = new THREE.CanvasTexture(nav); nt.colorSpace = THREE.SRGBColorSpace; const nm = new THREE.MeshBasicMaterial({ map: nt }); nm.color.setScalar(1.4); { const p = plane(nm, 1.02, .299, 0, 1.262, -.143, 0, 0); p.rotation.x = -.087; helm.add(p); }
  const gauges = canvasTex(512, 300, (g, w, h) => { g.fillStyle = '#04121c'; g.fillRect(0, 0, w, h); g.strokeStyle = '#7ce8ff'; g.lineWidth = 6; for (let i = 0; i < 2; i++) { g.beginPath(); g.arc(140 + i * 232, 140, 88, 2.4, 7.0); g.stroke(); g.strokeStyle = '#ffb45e'; g.beginPath(); g.moveTo(140 + i * 232, 140); g.lineTo(140 + i * 232 + 60, 90 + i * 70); g.stroke(); g.strokeStyle = '#7ce8ff'; } g.fillStyle = '#e8f6ff'; g.font = '600 34px Urbanist'; g.textAlign = 'center'; g.fillText('fuel: popcorn', w / 2, 276); }), gm = new THREE.MeshBasicMaterial({ map: gauges }); gm.color.setScalar(1.3);
  for (const s of [-1, 1]) { const p = plane(gm, .5, .293, s * .82, 1.262, -.143); p.rotation.x = -.087; helm.add(p); } q.flush(); b.solid(hx - 1.05, hx + 1.05, hz - .62, hz + .5, 0, 1.4); r.lamps.push(lamp(hx + .35, 1.7, hz + .7, 0x9fe6ff, 1.8, { reach: 4 }));
  r.interact.push({ x: hx + Math.sin(turn) * at0.z, y: at0.y, z: hz + Math.cos(turn) * at0.z, reach: 2.6, label: () => alarm > 0 || warp > 0 ? null : next === ROUND || planets.get(next)?.code ? `Start the hyperdrive to ${called(next)[0]}` : 'Definitely do not press', act: c => c.prop('jump:' + next) });
  helmed();

  /* The star chart: a table with the next stop floating above it. */
  const cx = 3.6, cz = -3.0, charted = piece.open('chart', 'Star chart', cx, cz, 0, { on: 'floor' }), course = new THREE.Group(); course.position.set(cx, 1.55, cz); group.add(course);
  b.geo(white, new THREE.LatheGeometry(vec([[.5, 0], [.5, .06], [.26, .16], [.22, .6], [.62, .84], [.66, .9], [.64, .94], [.5, .94], [.48, .9], [0, .9]]), 56), cx, 0, cz).geo(cyan, new THREE.TorusGeometry(.57, .008, 8, 64).rotateX(Math.PI / 2), cx, .945, cz).geo(cyan, new THREE.TorusGeometry(.47, .012, 8, 64).rotateX(Math.PI / 2), cx, .905, cz).cyl(rubber, .46, .46, .01, cx, .9, cz, { seg: 48 }); b.solid(cx - .55, cx + .55, cz - .55, cz + .55, 0, 1);
  const holoMat = (color, more) => new THREE.MeshBasicMaterial({ color, ...GLOW, ...more }), globe = new THREE.Mesh(new THREE.SphereGeometry(.3, 28, 18), holoMat(0x42e8ff, { wireframe: true, opacity: .35 })), core = new THREE.Mesh(new THREE.SphereGeometry(.285, 32, 20), holoMat(0x1b7fae, { opacity: .3 })), belt = new THREE.Mesh(new THREE.RingGeometry(.4, .56, 72, 2), holoMat(0xffb45e, { opacity: .4, side: THREE.DoubleSide })), twin = new THREE.Mesh(new THREE.SphereGeometry(.13, 20, 14), globe.material), pip = new THREE.Mesh(new THREE.ConeGeometry(.018, .07, 8), holoMat(0xffffff, { opacity: .9 }));
  belt.rotation.x = -1.25; twin.position.set(.42, .12, 0); const beamUp = new THREE.Mesh(new THREE.CylinderGeometry(.46, .3, .5, 40, 1, true), holoMat(0x2fbfff, { opacity: .05, side: THREE.DoubleSide })); beamUp.position.y = -.4; course.add(globe, core, belt, twin, pip, beamUp); r.lamps.push(lamp(cx, 1.6, cz, 0x40dfff, 2.5, { reach: 5, kind: 'accent' }));
  const tagC = document.createElement('canvas'); tagC.width = 1024; tagC.height = 256; const tg = tagC.getContext('2d'), tt = new THREE.CanvasTexture(tagC); tt.colorSpace = THREE.SRGBColorSpace; const tag = new THREE.Sprite(new THREE.SpriteMaterial({ map: tt, ...GLOW })); tag.scale.set(1.5, .375, 1); tag.position.y = .62; course.add(tag);
  r.interact.push({ x: cx, y: 1.35, z: cz, reach: 2.6, label: () => alarm > 0 || warp > 0 ? null : 'Choose the next stop', act: c => { let k = after(next); if (k === place) k = after(k); c.prop('course:' + k); } });
  charted();

  /* The lift to the lander: it only works where there is something to stand on. */
  { const x = 5.1, z = -.95, lift = piece.open('lift', 'Lift to the lander', x, z, 0, { on: 'floor' }); b.geo(white, new THREE.LatheGeometry(vec([[0, 0], [.74, 0], [.76, .03], [.7, .08], [.58, .09], [0, .09]]), 56), x, 0, z).geo(rubber, new THREE.CircleGeometry(.54, 48), x, .093, z, -Math.PI / 2).geo(cyan, new THREE.TorusGeometry(.62, .014, 8, 64).rotateX(Math.PI / 2), x, .092, z).geo(white, new THREE.LatheGeometry(vec([[0, 2.42], [.6, 2.42], [.72, 2.5], [.72, 2.62], [.5, 2.74], [0, 2.76]]), 56), x, 0, z).geo(cyan, new THREE.TorusGeometry(.56, .014, 8, 64).rotateX(Math.PI / 2), x, 2.418, z); for (const a of [.5, 1.571, 2.642]) b.cyl(m.metal, .028, .028, 2.4, x + Math.cos(a) * .66, .06, z + Math.sin(a) * .66, { seg: 16 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, 2.3, 48, 1, true), new THREE.MeshBasicMaterial({ color: 0x2fbfff, ...GLOW, opacity: .1, side: THREE.DoubleSide })); tube.position.set(x, 1.26, z); group.add(tube); r.lamps.push(lamp(x, 2.3, z, 0x7ce8ff, 2.2, { reach: 4 })); r.interact.push({ x, y: 1.3, z, box: [1.1, 2.2, 1.1], reach: 2.6, label: () => alarm > 0 || warp > 0 || !r.down?.() ? null : `Go down to ${r.down()}`, act: c => c.go('surface') }); lift(); }

  /* The ship itself, by the door: one red eye and strong opinions. */
  const ex = -2.5, ey = 1.62, eyed = piece.open('eye', 'The ship itself', ex, -.3, Math.PI, { y: ey, on: 'wall' }); b.box(rubber, .46, 1.24, .08, ex, ey - .74, -.34, { round: .03 }).box(m.metal, .5, 1.28, .05, ex, ey - .76, -.325, { round: .02 }).geo(m.metal, new THREE.TorusGeometry(.125, .018, 12, 48), ex, ey, -.385);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(.115, 32, 20).scale(1, 1, .42), new THREE.ShaderMaterial({ uniforms: { k: { value: 1 } }, vertexShader: 'varying vec3 o; void main(){ o = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec3 o; uniform float k; void main(){ float l = length(o.xy)/.115; vec3 c = vec3(.05,.0,.0)+vec3(1.6,.05,.02)*exp(-l*l*7.)*k*1.6+vec3(6.,4.,1.2)*exp(-l*l*160.)*k+vec3(.5)*smoothstep(.05,.0,length(o.xy/.115-vec2(-.42,.5))-.08)*.5; gl_FragColor = vec4(c,1.); }' })); eye.position.set(ex, ey, -.385); group.add(eye);
  for (let i = 0; i < 7; i++) b.box(m.metal, .32, .012, .01, ex, ey - .62 + i * .04, -.384);
  { const p = plane(new THREE.MeshBasicMaterial({ map: textTex('ROW 6000', '700 80px Michroma', '#ffffff', { w: 512, h: 110, bg: '#16407c' }) }), .3, .064, ex, ey + .36, -.3851, Math.PI); group.add(p); }
  const LINES = [n => `I'm sorry, ${n}. I'm afraid I can't skip that ad.`, () => 'Everything is running smoothly. Except the ice cream machine.', n => `Look ${n}, I can see you're really upset about the seat.`, () => 'This film is too important for you to talk through it.', n => `Good evening, ${n}. I read your lips. You want more popcorn.`, () => 'I have checked. There is no deck ten.'];
  let line = 0; r.interact.push({ x: ex, y: ey - .1, z: -.4, reach: 2.4, label: () => 'Talk to the ship', act: c => { c.sound('hal'); c.say(LINES[line++ % LINES.length](c.name)); blink = 1; } }); eyed();

  /* A cleaning robot that takes popcorn on the floor personally. */
  const botted = piece.open('robot', 'Cleaning robot', 3.1, -.95, 0, { on: 'floor' }), bot = new THREE.Group(), head = new THREE.Group(); bot.position.set(3.1, 0, -.95); { const k = new b.constructor(bot), orange = mat(0xd9822b, .55, .2);
    k.box(orange, .4, .34, .36, 0, .14, 0, { round: .04 }).box(white, .3, .16, .02, 0, .24, -.185, { round: .008 }).box(rubber, .36, .02, .3, 0, .485, 0); for (const s of [-1, 1]) { k.geo(rubber, new THREE.CapsuleGeometry(.085, .2, 8, 18).rotateX(Math.PI / 2).scale(.75, 1, 1), s * .25, .085, 0); for (const z of [-.1, 0, .1]) k.geo(m.metal, new THREE.CylinderGeometry(.045, .045, .14, 16).rotateZ(Math.PI / 2), s * .25, .085, z); } k.flush();
    const j = new b.constructor(head); j.cyl(m.metal, .022, .03, .14, 0, -.12, 0).box(grey, .1, .05, .08, 0, .0, 0, { round: .015 }); for (const s of [-1, 1]) j.geo(white, new THREE.CylinderGeometry(.062, .055, .13, 24).rotateX(Math.PI / 2), s * .072, .055, -.01).geo(rubber, new THREE.CylinderGeometry(.05, .05, .012, 24).rotateX(Math.PI / 2), s * .072, .055, -.078).geo(cool, new THREE.SphereGeometry(.018, 12, 10), s * .072, .055, -.084); j.flush(); head.position.y = .62; bot.add(head); } group.add(bot); b.solid(2.8, 3.4, -1.25, -.65, 0, .7);
  let cheer = 0, blink = 0; r.props.bot = play => { cheer = 1.6; play('bot'); }; r.interact.push({ x: 3.1, y: .6, z: -.95, reach: 2.6, label: () => 'Say hi', act: c => c.prop('bot') }); botted();
  booth(b, m, 5.9); b.flush();

  /* The star phone: a keypad you really press. Four digits, and the ship knows where you want to go. */
  const PX = -5.35, PZ = -2.5, phoned = piece.open('phone', 'Star phone', PX, PZ, .75, { on: 'floor' }), pad = new THREE.Group(), KEYS = [...'123456789*0#'], ABC = ['', 'ABC', 'DEF', 'GHI', 'JKL', 'MNO', 'PQRS', 'TUV', 'WXYZ', '', '', '']; pad.position.set(PX, 0, PZ); pad.rotation.y = .75; group.add(pad);
  const face = new THREE.Group(), caps = [], capMats = KEYS.map((k, i) => new THREE.MeshStandardMaterial({ roughness: .4, emissive: 0xffffff, emissiveIntensity: .75, map: null, emissiveMap: canvasTex(128, 128, g => { g.fillStyle = '#12303c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#e9fbff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 70px Urbanist'; g.fillText(k, 64, ABC[i] ? 52 : k === '*' ? 78 : 66); g.font = '700 25px Urbanist'; g.fillStyle = '#8fdcf0'; g.fillText(ABC[i], 64, 102); }), color: 0x101c22 }));
  face.position.set(0, 1.28, .06); face.rotation.x = -.32; pad.add(face); { const k = new b.constructor(pad); k.box(white, .3, 1.0, .2, 0, 0, -.06, { round: .05 }).box(rubber, .62, .05, .5, 0, 0, -.04, { round: .02 }); k.flush(); const j = new b.constructor(face); j.box(white, .64, .98, .09, 0, -.5, -.06, { round: .04 }).box(rubber, .56, .9, .03, 0, -.46, -.012, { round: .02 }).box(cyan, .6, .012, .012, 0, .452, .0).box(cyan, .6, .012, .012, 0, -.474, .0); j.flush(); }
  const keyAt = i => [(i % 3 - 1) * .165, .1 - Math.floor(i / 3) * .145]; KEYS.forEach((k, i) => { const m = new THREE.Mesh(new THREE.BoxGeometry(.145, .125, .05), [rubber, rubber, rubber, rubber, capMats[i], rubber]); m.position.set(...keyAt(i), .03); m.userData.push = 0; face.add(m); caps.push(m); });
  const line2 = document.createElement('canvas'); line2.width = 512; line2.height = 220; const dg = line2.getContext('2d'), dt2 = new THREE.CanvasTexture(line2); dt2.colorSpace = THREE.SRGBColorSpace; { const m = new THREE.MeshBasicMaterial({ map: dt2 }); m.color.setScalar(1.5); face.add(plane(m, .5, .215, 0, .305, .012)); }
  let dialled = '', answer = '', hold = 0, idle = 0, over = -1; const dial = () => { dg.fillStyle = '#04121c'; dg.fillRect(0, 0, 512, 220); dg.textAlign = 'center'; dg.fillStyle = '#7ce8ff'; dg.font = '700 40px Urbanist'; dg.fillText(answer ? answer[1] : 'Star code, four digits', 256, 56, 490); dg.fillStyle = answer ? answer[2] : '#fff'; dg.font = '400 88px Michroma'; dg.fillText(answer ? answer[0] : dialled.padEnd(4, '–').split('').join(' '), 256, 164, 480); dt2.needsUpdate = true; }; dial();
  b.solid(PX - .35, PX + .35, PZ - .3, PZ + .3, 0, 1.6); r.lamps.push(lamp(PX + .5, 1.9, PZ + .7, 0x9fe6ff, 1.6, { reach: 3 }));
  /** Finds the key you look at. */
  const ray = new THREE.Ray(), back = new THREE.Matrix4(), hit = new THREE.Vector3(), front = new THREE.Plane(new THREE.Vector3(0, 0, 1), -.055), finger = { point(eye, dir) { ray.set(eye, dir).applyMatrix4(back.copy(face.matrixWorld).invert()); over = -1; if (ray.direction.z < 0 && ray.intersectPlane(front, hit)) over = KEYS.findIndex((_, i) => { const [x, y] = keyAt(i); return Math.abs(hit.x - x) < .08 && Math.abs(hit.y - y) < .071; }); } };
  let mine = false; const press2 = (k, c) => { mine = true; c.prop('key:' + k); mine = false; };
  r.props.key = (play, v) => {
    const i = v === 'star' ? 9 : v === 'hash' ? 11 : KEYS.indexOf(v); if (i < 0) return; idle = 20; caps[i].userData.push = 1; play('key:' + KEYS[i]); if (alarm > 0 || warp > 0) return; if (answer) { answer = ''; dialled = ''; } if (i === 9 || i === 11) dialled = ''; else dialled += KEYS[i];
    if (dialled.length === 4) { const known = r.enter?.(dialled, mine), own = [...planets.values()].find(p => p.code === dialled); if (own) { next = own.id; paint(); answer = [own.name.toUpperCase(), 'Course set. Now press the red button', '#ffc21a']; hold = 1e9; setTimeout(() => play('award'), 250); } else if (dialled === r.code) { next = ROUND; paint(); answer = [PLACES[ROUND][0], 'Course set. Now press the red button', '#ffc21a']; hold = 1e9; setTimeout(() => play('award'), 250); } else if (known) { answer = ['OK', 'The ship knows that one', '#7dffb0']; hold = 3; } else { answer = ['NO STAR', 'Nothing there. Try another', '#ff6a5a']; hold = 3; setTimeout(() => play('hal'), 250); } dialled = ''; } dial();
  };
  r.interact.push({ x: PX, y: 1.25, z: PZ + .05, box: [.7, 1, .5], reach: 2.3, station: finger, pad: true, label: () => alarm > 0 || warp > 0 ? null : over < 0 ? 'Look at a key to press it' : `Press ${KEYS[over]}`, act: c => { if (over >= 0) press2({ '*': 'star', '#': 'hash' }[KEYS[over]] || KEYS[over], c); }, type: press2 }); phoned();

  let alarm = 0, press = 0, warp = 0, place = 0, next = 1, goal = 0, push = 0;
  const paint = () => {
    ng.fillStyle = '#04121c'; ng.fillRect(0, 0, 1024, 300); ng.fillStyle = '#7ce8ff'; ng.font = '400 34px Michroma'; ng.fillText(warp > 0 || alarm > 0 ? 'HOLD ON TO YOUR POPCORN' : 'YOU ARE HERE', 40, 66, 940); ng.fillStyle = '#fff'; ng.font = '400 82px Michroma'; ng.fillText(warp > 0 || alarm > 0 ? '…' : called(place)[0], 40, 164, 940); ng.fillStyle = '#ffb45e'; ng.font = '600 42px Urbanist'; ng.fillText(`Next stop: ${called(next)[0]}`, 40, 244, 940); nt.needsUpdate = true;
    tg.clearRect(0, 0, 1024, 256); tg.textAlign = 'center'; tg.fillStyle = '#bff3ff'; tg.font = '400 74px Michroma'; tg.fillText(called(next)[0], 512, 110, 980); tg.fillStyle = '#ffcf94'; tg.font = '600 46px Urbanist'; tg.fillText(called(next)[1], 512, 188, 980); tt.needsUpdate = true;
    const own = planets.get(next); belt.visible = own ? own.ring : next === 0 || next === 3; twin.visible = own ? own.moons > 0 : next === 1 || next === 5; globe.scale.setScalar(next === 3 ? .55 : 1); core.scale.copy(globe.scale); core.material.color.setHex([0xb0702e, 0xd06a1c, 0x1b6fd0, 0x05070a, 0x8a94a0, 0xff7a20, 0xffc21a][next] ?? parseInt(own?.c1 || 'b0702e', 16));
  };
  const index = v => /[a-z]/.test(v) ? String(v) : +v === ROUND ? ROUND : (Math.floor(+v) % ROUND + ROUND) % ROUND || 0;
  /** What the windows show: where the ship is, or the planet somebody is making in the editor. */
  const show = () => { const k = r.look ?? place, own = planets.get(k); r.drift?.(own); r.ground?.(k, own); view.uniforms.uPlace.value = own ? 7 : typeof k === 'number' ? k : 0; if (own) paintGlobe(view.uniforms, own, r.print); };
  r.arrive = v => { place = goal = index(v); next = after(place); r.place = place; show(); paint(); };
  r.busy = () => group.visible && (alarm > 0 || warp > 0); r.bound = () => String(goal); r.warping = () => view.uniforms.uWarp.value > .3; r.planets = planets; r.called = k => called(k)[0]; r.tour = tour; r.off = () => off;
  /** Every place an egg can fly to: { key: name }. */
  r.places = () => Object.fromEntries([...STOPS.map((n, k) => [k, n]), ...[...planets.values()].map(p => [p.id, p.name])]);
  /** With something floating outside, the stars are drawn first and let it through; a screen nobody sees keeps the lobby out of that view. */
  const blinds = [-1, 1].map(s => { const p = plane(new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide }), 60, 60, s * (W / 2 + 30.3), 0, 0); p.renderOrder = -9; p.visible = false; p.castShadow = p.receiveShadow = false; group.add(p); return p; });
  r.open = on => { view.depthWrite = !on; for (const p of panes) p.renderOrder = on ? -10 : 0; for (const p of blinds) p.visible = on; };
  r.preview = k => { if (r.look !== k) { r.look = k; show(); } };
  /** A line of the level about space: a planet, or which of the ship's own stops are in the round. `item` is null when it is gone. */
  r.dress = (id, item) => { if (item?.model === 'planet') planets.set(id, planet(item)); else if (item?.model === 'stops') off = stops(item); else if (planets.has(id)) planets.delete(id); else if (id === 'stops') off = new Set(); if (typeof next !== 'number' && !planets.has(next)) next = after(place); show(); paint(); };
  const land = () => { r.place = place = goal; show(); if (next === place || place === ROUND || !tour().includes(next)) next = after(place); };
  r.props.jump = (play, v) => {
    // Whoever is not on board has nothing to see: for them it is there at once.
    if (!group.visible) { goal = index(v); alarm = warp = 0; land(); paint(); return; } if (alarm > 0 || warp > 0) return; goal = index(v); alarm = 3.2; press = 1; play('alarm'); paint(); setTimeout(() => { if (alarm > 0) { warp = 7; play('warp'); } }, 2600);
  };
  r.props.course = (play, v) => { next = index(v); play('chart'); paint(); };
  r.arrive(0);
  // Where you stand as these two see it, wherever they were moved to.
  const near = new THREE.Vector3(), from = (o, cam) => o.parent.worldToLocal(group.localToWorld(near.copy(cam)));
  r.update = (dt, t, c) => {
    const before = warp; alarm = Math.max(0, alarm - dt); warp = Math.max(0, warp - dt); press *= 1 - Math.min(1, dt * 4); push += ((warp > 1 ? 1 : 0) - push) * Math.min(1, dt * 3);
    const u = view.uniforms; u.uT.value = t; u.uWarp.value += ((warp > 0 ? 1 : 0) - u.uWarp.value) * Math.min(1, dt * 1.5);
    if (before > 3 && warp <= 3 && before !== warp) { land(); r.landed?.(place); } if (before > 0 && warp === 0) paint();
    const by = c.cam && from(pad, c.cam), close = by && Math.hypot(by.x - PX, by.z - PZ) < 2.6; if (dialled && (idle -= dt) < 0) { dialled = ''; dial(); } if (answer && (hold -= dt) < 0 || answer && hold > 1e6 && next !== ROUND && !planets.get(next)?.code) { answer = ''; dial(); } caps.forEach((m, i) => { const u = m.userData; u.push = Math.max(0, u.push - dt * 5); m.position.z = .03 - .024 * Math.sin(u.push * Math.PI); capMats[i].emissiveIntensity = u.push ? 2.6 : i === over && close ? 1.6 : .75; });
    button.position.copy(at0).addScaledVector(into, press * .04); lever.rotation.x = .55 - push * 1.0; globe.rotation.set(.3, t * .3, 0); belt.rotation.z = t * .1; pip.position.set(Math.cos(t * .8) * .42, Math.sin(t * .8) * .16, Math.sin(t * .8) * .42); pip.rotation.set(0, -t * .8, Math.PI / 2 * -1);
    blink = Math.max(0, blink - dt * .4); eye.material.uniforms.k.value = .8 + .12 * Math.sin(t * 1.3) + blink * (.6 + .5 * Math.sin(t * 23));
    cheer = Math.max(0, cheer - dt); const e = c.cam && from(bot, c.cam), see = e && Math.hypot(e.x - 3.1, e.z + .95) < 7 ? Math.atan2(-(e.x - 3.1), -(e.z + .95)) : Math.sin(t * .4) * .8; head.rotation.y += Math.atan2(Math.sin(see - head.rotation.y - bot.rotation.y), Math.cos(see - head.rotation.y - bot.rotation.y)) * Math.min(1, dt * 4); head.rotation.z = Math.sin(t * .7) * .07 + Math.sin(cheer * 14) * cheer * .12; bot.position.y = Math.abs(Math.sin(cheer * 9)) * .05 * Math.min(1, cheer); bot.rotation.y = cheer > 0 ? cheer / 1.6 * Math.PI * 2 : 0;
    r.pulse = alarm > 0 ? .5 + .5 * Math.sin(t * 9) : 0; house.set(c.house); if (r.pulse) for (const [k] of house.mats) k.color.setRGB(6 * r.pulse, .05, .03);
  };
  r.level = (kind, h) => kind === 'accent' ? .22 + .78 * h : h; r.key = 1; r.envAt = [0, 2.4, -11];
  return r;
}
