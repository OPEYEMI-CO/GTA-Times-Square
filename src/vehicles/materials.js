// Vehicle materials: wet clear-coated paint (flake, rain beads, road grime), tinted glass with
// droplets, trim, lamps, number plates and livery lettering. All made here because no other
// module shares them, and because the world materials are world-space mapped (they would swim
// on a moving car).
import * as THREE from 'three';
import { COLORS } from './specs.js';

const ENV_PAINT = 1.5;   // (wave 6: the clear coat's Fresnel keeps face-on modest; with the colour limit below, a strong mirror is safe)
const ENV_PAINT_WAS = 1.0; // (was 1.3. Wave 3: no reflection gains above 1 on any car surface; the wet film's extra comes from its Fresnel)

export const GLSL_COMMON = /* glsl */`
float vh21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(vh21(i), vh21(i + vec2(1.0, 0.0)), f.x), mix(vh21(i + vec2(0.0, 1.0)), vh21(i + vec2(1.0, 1.0)), f.x), f.y); }
vec3 vh33(vec3 p){ p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
// one cell layer of water beads: xy = slope across the bead, z = coverage
vec3 vbead(vec2 uv, float density){
  vec2 id = floor(uv), f = fract(uv) - 0.5;
  float rnd = vh21(id);
  vec2 o = (vec2(vh21(id + 7.1), vh21(id + 3.7)) - 0.5) * 0.5;
  float r = 0.15 + 0.24 * vh21(id + 1.3);
  vec2 d = f - o; float l = length(d);
  float m = step(rnd, density) * smoothstep(r, r * 0.7, l);
  return vec3(d / r * m, m);
}
// rain on a surface: returns a view-space normal offset. opos: object position, onrm: object normal.
vec3 vwet(vec3 opos, vec3 onrm, vec3 vn, float dist, out float cover){
  float fade = smoothstep(13.0, 4.5, dist), fine = smoothstep(5.0, 2.0, dist), fadeFar = smoothstep(30.0, 6.0, dist);
  float top = smoothstep(0.3, 0.75, onrm.y);
  vec3 b1 = vbead(opos.xz * 58.0, 0.3), b2 = vbead(opos.xz * 127.0 + 17.0, 0.3);
  vec2 flt = b1.xy * fade + b2.xy * 0.7 * fine;
  // broad sheets of standing water: a slow wobble in the reflection that survives at chase-camera distance
  vec2 sh = vec2(vnoise(opos.xz * 6.0) - 0.5, vnoise(opos.xz * 6.0 + 31.7) - 0.5) + 0.4 * vec2(vnoise(opos.xz * 15.0 + 5.0) - 0.5, vnoise(opos.xz * 15.0 + 47.0) - 0.5);
  // on upright panels the drops run: long thin cells
  vec2 suv = vec2((opos.z + opos.x * 0.7) * 64.0, opos.y * 5.0 + vnoise(vec2((opos.z + opos.x) * 64.0, 0.0)) * 5.0);
  vec3 s1 = vbead(suv, 0.2), s2 = vbead(suv * vec2(1.9, 2.6) + 5.0, 0.16);
  vec3 upv = normalize(mat3(viewMatrix) * vec3(0.0, 1.0, 0.0));
  vec3 tang = normalize(cross(upv, vn) + 1e-4);
  vec3 offTop = mat3(viewMatrix) * vec3(flt.x, 0.0, flt.y);
  vec3 offSide = tang * (s1.x + s2.x * 0.7);
  float up = step(-0.25, onrm.y);
  cover = mix(max(s1.z, s2.z), max(b1.z, b2.z), top) * up * fade;
  // (kept gentle: the paint now mirrors real shop windows and signs, and a strong wobble shreds them)
  return (mix(offSide * 0.11 * fade, offTop * 0.42, top) + mat3(viewMatrix) * vec3(sh.x, 0.0, sh.y) * 0.022 * top * fadeFar) * up;
}`;

// The probe is one point at the car's centre, so the low part of it (the road right beside and
// behind the car, lit red by tail lamps) comes back on the doors and wheels as a sheet of pure red
// that no real car shows. Cap how far red may exceed the other channels in the mirrored light.
// Wave 3: and a soft ceiling on everything the car mirrors. The probe holds the screens at their full emitted
// level, and a lacquer, a rim or a window mirroring a lime screen came back as a hard block of flat colour brighter
// than the paint under white light (a camouflage car, neon-green spokes). Past about the level of a
// lit facade the mirrored light rolls off and gives up some of its chroma, so the city shows in the car as soft
// colour and the car stays its own colour; small, brighter highlights (lamps) still come through.
const capGLSL = (v) => `{
  float cm = max( ${v}.r, max( ${v}.g, ${v}.b ) ), cl = dot( ${v}, vec3( 0.2126, 0.7152, 0.0722 ) );
  // (wave 6: limit the colour of what is mirrored, not its brightness. A bright screen gives up most of its chroma, so
  // it glides over the body as soft bright light instead of a flat block of its colour; only far-over-white light rolls off)
  ${v} = mix( vec3( cl ), ${v}, 1.0 / ( 1.0 + 1.4 * max( cm - 0.15, 0.0 ) ) );
  ${v} *= 1.0 / ( 1.0 + max( cm - 1.6, 0.0 ) * 0.45 );
}`;
export const RED_GUARD = /* glsl */`
#if defined( RE_IndirectSpecular )
  radiance.r = min( radiance.r, max( radiance.g, radiance.b ) * 1.6 + 0.02 );
  ${capGLSL('radiance')}
  #ifdef USE_CLEARCOAT
  clearcoatRadiance.r = min( clearcoatRadiance.r, max( clearcoatRadiance.g, clearcoatRadiance.b ) * 1.6 + 0.02 );
  ${capGLSL('clearcoatRadiance')}
  #endif
#endif`;

export function hookWet(m, kind) {
  m.onBeforeCompile = (sh) => {
    if (m.userData.uFlake) sh.uniforms.uFlake = m.userData.uFlake;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
varying vec3 vOPos; varying vec3 vONrm; varying vec3 vWPos2; varying float vFlake;
uniform float uFlake;
#ifdef USE_INSTANCING
attribute float aFlake;
#endif`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vOPos = position; vONrm = normal;
#ifdef USE_INSTANCING
vFlake = aFlake; vWPos2 = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xyz;
#else
vFlake = uFlake; vWPos2 = (modelMatrix * vec4(position, 1.0)).xyz;
#endif`);
    let fs = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOPos; varying vec3 vONrm; varying vec3 vWPos2; varying float vFlake;
float gGrime = 0.0; float gCover = 0.0;
${GLSL_COMMON}`);
    if (kind === 'paint') {
      fs = fs.replace('#include <color_fragment>', `#include <color_fragment>
{
  float n = vnoise(vOPos.zy * vec2(5.0, 9.0) + vOPos.x * 3.0) * 0.6 + vnoise(vOPos.zy * 23.0) * 0.4;
  gGrime = smoothstep(0.5, 0.1, vWPos2.y + (n - 0.5) * 0.22) * (0.3 + 0.7 * n);
  // road film thrown up along the sills and behind the wheels
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.044, 0.037), gGrime * 0.5);
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(0.44, 0.3, vFlake) + gGrime * 0.35;`)
        .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
metalnessFactor = 0.35 * vFlake * (1.0 - gGrime);   // (wave 6, was 0.6: less metal, so the red's own diffuse colour comes through bright in sun)`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  float vd = length(vViewPosition);
  vec3 fl = vh33(floor(vOPos * 800.0)) - 0.5;
  normal = normalize(normal + fl * 0.06 * vFlake * smoothstep(5.0, 1.0, vd));
}`)
        .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
{
  vec3 off = vwet(vOPos, normalize(vONrm), clearcoatNormal, length(vViewPosition), gCover);
  clearcoatNormal = normalize(clearcoatNormal + off);
}`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${RED_GUARD}`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
// lacquer under a film of rain water mirrors more than dry lacquer does: shop windows and street
// lamps must read on the flanks even square-on
#ifdef CANDY_PAINT
material.clearcoatF0 = vec3( 0.05 );   // (lacquer, n 1.5, plus a polished film. A deep candy colour must stay its own colour under a bright open sky)
#else
material.clearcoatF0 = vec3( 0.045 );   // (was 0.085, twice what lacquer reflects facing the camera; a rain film adds Fresnel, not F0)
#endif
material.clearcoat *= 1.0 - 0.75 * gGrime;
material.clearcoatRoughness = max(material.clearcoatRoughness, gGrime * 0.45);`);
    } else {
      fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{
  vec3 off = vwet(vOPos, normalize(vONrm), normal, length(vViewPosition), gCover);
  normal = normalize(normal + off * 0.8);
}`)
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  float n = vnoise(vOPos.zy * vec2(6.0, 11.0) + vOPos.x * 3.0);
  gGrime = smoothstep(0.7, 0.2, vWPos2.y) * n;
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor += gGrime * 0.3;`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${RED_GUARD}`)
        // tinted glass is see-through where it is dark, but a bright reflection covers what is behind it
        .replace('#include <opaque_fragment>', `diffuseColor.a = clamp(max(diffuseColor.a, dot(totalSpecular, vec3(0.3, 0.6, 0.1)) * 2.2), 0.0, 1.0);
#include <opaque_fragment>`);
    }
    sh.fragmentShader = fs;
  };
  m.customProgramCacheKey = () => 'runoff-veh-' + kind;
  return m;
}

function plateAtlas(G) {
  // 64 plates, each 512 x 256 px for 30 cm of plate (drawn in a 256 x 128 layout, scaled 2x), so the
  // registration still reads sharply when the player walks up to a car on a high-density display
  const c = document.createElement('canvas'); c.width = 4096; c.height = 2048;
  const g = c.getContext('2d'), r = G.rng.fork('veh-plates'); g.scale(2, 2);
  const L = 'ABCDEFGHJKLMNPRSTUVWXYZ';
  for (let i = 0; i < 64; i++) {
    const x = (i % 8) * 256, y = Math.floor(i / 8) * 128;
    const tone = r.pick(['#e9e6da', '#e4e7ea', '#ece8d2', '#dfe3dc']);
    g.fillStyle = tone; g.fillRect(x, y, 256, 128);
    g.strokeStyle = '#1b2a44'; g.lineWidth = 5; g.strokeRect(x + 7, y + 7, 242, 114);
    g.fillStyle = '#1b2a44'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 17px Helvetica, Arial, sans-serif'; g.fillText('PORT  MERIDIAN', x + 128, y + 24);
    let t = '' + r.int(1, 9) + r.pick(L) + r.pick(L) + r.pick(L) + ' ' + r.int(0, 9) + r.int(0, 9) + r.int(0, 9);
    g.font = 'bold 62px "Arial Narrow", Helvetica, Arial, sans-serif'; g.fillText(t, x + 128, y + 72);
    g.font = '11px Helvetica, Arial, sans-serif'; g.fillText('HARBOR STATE', x + 128, y + 110);
    // road film
    g.fillStyle = 'rgba(60,50,40,' + r.range(0.05, 0.3).toFixed(2) + ')'; g.fillRect(x, y + 70, 256, 58);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
}

function decalAtlas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512;
  const g = c.getContext('2d'); g.clearRect(0, 0, 1024, 512);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#0b1736'; g.font = 'italic 900 200px "Arial Black", Helvetica, Arial, sans-serif';
  g.save(); g.translate(512, 118); g.scale(1.25, 1); g.fillText('POLICE', 0, 0); g.restore();
  g.fillStyle = '#b8902a'; g.fillRect(60, 226, 904, 12);
  g.fillStyle = '#0b1736'; g.font = '700 74px Helvetica, Arial, sans-serif'; g.fillText('PORT MERIDIAN', 317, 322);
  g.fillStyle = '#d7a520'; g.font = '900 110px Helvetica, Arial, sans-serif'; g.fillText('214', 829, 322);
  g.fillStyle = '#101010'; g.font = '800 62px Helvetica, Arial, sans-serif'; g.fillText('MERIDIAN CAB 47', 317, 450);
  g.font = '900 100px Helvetica, Arial, sans-serif'; g.fillText('TAXI', 829, 452);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// The supercar's own marks: the ORSINI wordmark (lower half) and a shield (upper half), bright metal on clear.
// An invented make: the name, the lettering and the shield are drawn here and copy nobody's.
function badgeTexture() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d');
  g.clearRect(0, 0, 1024, 512); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#e8eaee';
  g.font = '700 150px "Helvetica Neue", Helvetica, Arial, sans-serif';
  const word = 'ORSINI'; let x = 112; for (const ch of word) { g.fillText(ch, x, 392); x += 160; }
  g.fillRect(40, 492, 944, 10);
  // shield: a pointed shield with three raked bars
  g.save(); g.translate(512, 128);
  g.beginPath(); g.moveTo(-104, -112); g.lineTo(104, -112); g.lineTo(104, 10); g.quadraticCurveTo(96, 86, 0, 120); g.quadraticCurveTo(-96, 86, -104, 10); g.closePath();
  g.fillStyle = '#e8eaee'; g.fill(); g.clip();
  g.fillStyle = '#16171a'; g.fillRect(-90, -98, 180, 210);
  g.fillStyle = '#c8121c'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(-70 + i * 52, 70); g.lineTo(-38 + i * 52, 70); g.lineTo(2 + i * 52, -70); g.lineTo(-30 + i * 52, -70); g.closePath(); g.fill(); }
  g.restore();
  // upper left: the FURIA script for the cam covers (a slanted, joined hand of our own); upper right: the V12 plate
  g.save(); g.translate(192, 128); g.transform(1, 0, -0.32, 1, 0, 0); g.fillStyle = '#f2f0ea';
  g.font = 'italic 800 104px "Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif'; g.fillText('Furia', 0, 4);
  g.fillRect(-150, 64, 300, 8); g.restore();
  g.save(); g.translate(832, 128); g.fillStyle = '#e8eaee'; g.beginPath(); g.roundRect(-170, -78, 340, 156, 26); g.fill();
  g.fillStyle = '#16171a'; g.beginPath(); g.roundRect(-156, -64, 312, 128, 18); g.fill();
  g.fillStyle = '#e8eaee'; g.font = '800 112px "Avenir Next Condensed", "Helvetica Neue", Arial, sans-serif'; g.fillText('V12', 0, 6); g.restore();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

// Carbon fibre: a 2x2 twill of tows, each tow a soft gradient so the weave catches the light as it turns.
function carbonTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), n = 16, s = 256 / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const warp = ((i + j) >> 1) % 2 === 0, gr = warp ? g.createLinearGradient(i * s, 0, i * s + s, 0) : g.createLinearGradient(0, j * s, 0, j * s + s);
    gr.addColorStop(0, '#101114'); gr.addColorStop(0.5, warp ? '#3a3d44' : '#202226'); gr.addColorStop(1, '#101114');
    g.fillStyle = gr; g.fillRect(i * s, j * s, s, s);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}

function carbonMat() {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x5a5a5a, map: carbonTexture(), roughness: 0.5, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.3, vertexColors: true });
  m.name = 'car_carbon';
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCP = position * 28.0; vCN = abs(normal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vCP; varying vec3 vCN;')
      .replace('#include <map_fragment>', `vec3 wq = pow(vCN, vec3(4.0)); wq /= (wq.x + wq.y + wq.z);
vec4 cw = texture2D(map, vCP.yz) * wq.x + texture2D(map, vCP.xz) * wq.y + texture2D(map, vCP.xy) * wq.z;
diffuseColor *= cw;`);
  };
  m.customProgramCacheKey = () => 'car_carbon';
  return m;
}

function aoTexture() {
  const c = document.createElement('canvas'); c.width = 128; c.height = 256; const g = c.getContext('2d');
  g.clearRect(0, 0, 128, 256); g.filter = 'blur(13px)'; g.fillStyle = '#fff';
  g.beginPath(); g.roundRect(26, 30, 76, 196, 22); g.fill();
  const t = new THREE.CanvasTexture(c); return t;
}

export function makeMaterials(G) {
  const paints = new Map();
  const M = {
    // per-colour paint for individual vehicles
    paint(ci) {
      if (paints.has(ci)) return paints.get(ci);
      const c = COLORS[ci] || COLORS[0];
      const m = new THREE.MeshPhysicalMaterial({ color: c.hex, vertexColors: true, metalness: 0.5, roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.07, specularIntensity: 0.35 });   // (wave 6: 0.07) // (0.03 mirrored every screen edge sharp; a real clear coat has orange peel)
      m.userData.uFlake = { value: c.flake }; m.name = 'carpaint_' + c.name;
      if (c.candy) { m.clearcoatRoughness = 0.055; m.specularIntensity = 0.6;   // (a touch of orange peel: the lacquer mirrors a city as soft light, not as hard bars of colour)
      m.defines = { ...m.defines, CANDY_PAINT: 1 }; }   // a deeper, glassier lacquer over the flake
      if (M.env) { m.envMap = M.env; m.envMapIntensity = ENV_PAINT; }
      paints.set(ci, hookWet(m, 'paint')); return m;
    },
    // one white paint for all instanced parked cars: colour and flake come from instance attributes
    paintInstanced: hookWet(Object.assign(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, metalness: 0.5, roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.07, specularIntensity: 0.35 }), { name: 'carpaint_inst' }), 'paint'),
    glass: hookWet(new THREE.MeshPhysicalMaterial({ color: 0x070b0d, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.8, depthWrite: false, envMapIntensity: 1.0, specularIntensity: 1, ior: 1.7 }), 'glass'),
    // glass of the detailed model (it has a cabin behind it): tinted, but clear enough to show the seats
    glassHi: hookWet(new THREE.MeshPhysicalMaterial({ color: 0x0a1012, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.46, depthWrite: false, envMapIntensity: 1.0, specularIntensity: 1, ior: 1.7 }), 'glass'),
    // the supercar's glass: darker and more mirror-like, so a steeply raked screen reads as glass in daylight
    glassDeep: hookWet(new THREE.MeshPhysicalMaterial({ color: 0x05080a, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.66, depthWrite: false, envMapIntensity: 1.0, specularIntensity: 1, ior: 1.9 }), 'glass'),
    trim: new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.32, metalness: 0.0, vertexColors: true }),
    // carbon fibre under a gloss lacquer: the weave is mapped by a triplanar lookup in object space (no UVs needed)
    carbon: carbonMat(),
    // the supercar's glass: dark-tinted and mirror-like, so reflection and tint dominate and the cabin shows only as a hint
    tint: hookWet(new THREE.MeshPhysicalMaterial({ color: 0x0b0e12, metalness: 0, roughness: 0.035, transparent: true, opacity: 0.985, specularIntensity: 1, ior: 1.9, clearcoat: 1, clearcoatRoughness: 0.03 }), 'glass'),   // (seen from inside it is a back face and so not drawn)
    // the supercar's gloss-black roof, pillars and buttresses: black lacquer
    roof: new THREE.MeshPhysicalMaterial({ color: 0x050506, roughness: 0.3, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.08, vertexColors: true }),
    // the supercar's brake calipers: lacquered yellow
    caliper: new THREE.MeshPhysicalMaterial({ color: 0xe8a908, roughness: 0.35, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1, vertexColors: true }),
    matte: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82, metalness: 0.0, vertexColors: true }),
    metal: new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28, metalness: 1.0, vertexColors: true }),   // (0.16: each spoke a sharp line of the nearest screen)
    lampsOff: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0.0, vertexColors: true, clearcoat: 1, clearcoatRoughness: 0.05 }),
    plate: new THREE.MeshStandardMaterial({ map: plateAtlas(G), roughness: 0.42, metalness: 0.1 }),
    ao: new THREE.MeshBasicMaterial({ map: aoTexture(), color: 0x000000, transparent: true, opacity: 0.82, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, fog: false }),
    // a clear cover (headlamp glass): nearly invisible square-on, mirrors the street at a glancing angle
    clear: hookWet(new THREE.MeshPhysicalMaterial({ color: 0xffffff, metalness: 0, roughness: 0.02, transparent: true, opacity: 0.03, depthWrite: false, specularIntensity: 0.6, ior: 1.5 }), 'glass'),
    badge: new THREE.MeshStandardMaterial({ map: badgeTexture(), transparent: true, alphaTest: 0.4, roughness: 0.3, metalness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
    decal: new THREE.MeshStandardMaterial({ map: decalAtlas(), transparent: true, alphaTest: 0.3, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  M.paintInstanced.userData.uFlake = { value: 0.5 };
  M.metal.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${RED_GUARD}`); };
  M.metal.customProgramCacheKey = () => 'runoff-veh-metal';
  // The street reflection probe (probe.js) hands its filtered cube map to every glossy vehicle material.
  M.env = null;
  M.setEnv = (tex) => {
    M.env = tex;
    for (const [m, k] of [[M.paintInstanced, ENV_PAINT], [M.glass, 1.0], [M.glassHi, 1.0], [M.glassDeep, 1.0], [M.trim, 1.0], [M.carbon, 0.45], [M.roof, 0.9], [M.tint, 1.6], [M.metal, 1.0], [M.lampsOff, 1.0], [M.plate, 1.0], [M.clear, 0.55], [M.badge, 1.0]]) { m.envMap = tex; m.envMapIntensity = k; }
    for (const m of paints.values()) { m.envMap = tex; m.envMapIntensity = ENV_PAINT; }
    for (const [m, k] of M.extra) { m.envMap = tex; m.envMapIntensity = k; }   // (the Meshy cars' own materials, meshy.js)
  };
  M.extra = new Map();   // material -> its reflection strength, handed the probe's cube map with the rest
  M.glass.name = 'car_glass'; M.glassHi.name = 'car_glass_hi'; M.trim.name = 'car_trim'; M.matte.name = 'car_matte'; M.metal.name = 'car_metal';
  // the instanced plate picks its number by a per-instance atlas offset
  M.plateInstanced = M.plate.clone();
  M.plateInstanced.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aPlate;')
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n#ifdef USE_MAP\nvMapUv += aPlate;\n#endif');
  };
  M.plateInstanced.customProgramCacheKey = () => 'runoff-veh-plate';
  // per-vehicle rear plate, lit by the licence-plate lamp when the car's lights are on
  M.plateLit = () => { const m = M.plate.clone(); m.emissive = new THREE.Color(0xffe6c0); m.emissiveMap = m.map; m.emissiveIntensity = 0; return m; };
  // per-vehicle lamp set (each vehicle owns its emissive state)
  M.lampSet = () => {
    // vertex colour shapes the light inside a lamp: a hot core, a dimmer reflector round it
    const lens = (color, em) => {
      const m = new THREE.MeshPhysicalMaterial({ color, roughness: 0.1, metalness: 0, emissive: em, emissiveIntensity: 0, clearcoat: 1, clearcoatRoughness: 0.04, vertexColors: true });
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\ntotalEmissiveRadiance *= vColor.rgb;\n#endif'); };
      m.customProgramCacheKey = () => 'runoff-veh-lamp';
      return m;
    };
    return {
      lamp_head: lens(0xb9bec4, 0xfff0d8), lamp_drl: lens(0xc9ced6, 0xeaf1ff), lamp_tail: lens(0x3a0305, 0xff1206), lamp_brake: lens(0x420406, 0xff1a08),
      lamp_rev: lens(0xb8b8b8, 0xffffff), lamp_ind: lens(0x8a4a08, 0xff8a00), lb_red: lens(0x5a0808, 0xff1208), lb_blue: lens(0x08185a, 0x0c2cff),
      lb_red2: lens(0x5a0808, 0xff1208), lb_blue2: lens(0x08185a, 0x0c2cff), lb_white: lens(0xb8bcc2, 0xf2f6ff), lamp_plate: lens(0xb8bcc2, 0xfff0d6),
      // exhaust headers and tail pipes: bare steel that glows dull orange after hard driving (vehicle.js drives the level)
      hot: Object.assign(new THREE.MeshStandardMaterial({ color: 0x6e645a, roughness: 0.34, metalness: 0.8, emissive: 0xff3c08, emissiveIntensity: 0, vertexColors: true, envMap: M.env, envMapIntensity: 1.0 }), { name: 'car_headers' }),
      taxi_sign: lens(0xd8c890, 0xffd870), glow: new THREE.MeshBasicMaterial({ color: 0x6f8fb4, vertexColors: true, toneMapped: true }),
    };
  };
  return M;
}

// Colours used when lamps are baked into the unlit "lampsOff" part of an instanced parked car.
export const LAMP_OFF = {
  hot: [0.34, 0.31, 0.28], lamp_head: [0.62, 0.64, 0.67], lamp_drl: [0.7, 0.71, 0.74], lamp_tail: [0.2, 0.008, 0.012], lamp_brake: [0.24, 0.01, 0.014], lamp_rev: [0.6, 0.6, 0.6],
  lamp_ind: [0.5, 0.24, 0.03], lb_red: [0.3, 0.02, 0.02], lb_blue: [0.02, 0.05, 0.3], taxi_sign: [0.7, 0.62, 0.36], glow: [0.01, 0.012, 0.016],
  lb_red2: [0.3, 0.02, 0.02], lb_blue2: [0.02, 0.05, 0.3], lb_white: [0.6, 0.61, 0.63], lamp_plate: [0.6, 0.6, 0.6],
};
