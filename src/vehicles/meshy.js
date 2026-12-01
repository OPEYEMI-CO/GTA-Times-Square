// Loader for imported car models (public/assets/vehicles/<car>/). This edition ships none.
//   loadMeshy(G, key)     -> the car as built: geometries for three levels of detail, its maps, its measured anchors
//   meshyModel(raw, M)    -> that with the materials of one vehicles module (what sys.model(type) hands out)
//   meshySpec(info, key)  -> the vehicle type table entry (sizes and anchors from the measured car; handling numbers are
//                            the supercar's, owned by physics.js)
//   buildMeshy(v, mdl, M) -> the meshes of one vehicle: body, two doors on their hinges with their window panes, canopy
//                            glass, four wheels each turning about its own centre with a caliper that steers but does not
//                            spin; a middle model and a far one-piece model
//   meshyLod(v, d2)       -> which of the three is drawn (hysteresis; the near model while a door is open)
//   meshyLamps(v)         -> the lamp state of vehicle.js (its lamp materials' levels) onto the body's lamp mask
// The body is drawn with the source's own maps: base colour (its words and badges painted out), its normal map, its
// roughness (G) and metal (B), a clear coat where the maps say the paint is (R), rain beads and road grime on the lacquer
// as on the other cars, and lamps lit through a mask (R the headlamp light blades, G the tail and brake strip).
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { GLSL_COMMON, RED_GUARD, hookWet } from './materials.js';

const BASE = (import.meta.env && import.meta.env.BASE_URL) || '/';
// invented names (no real make): the Orsini range of the game
export const MESHY_CARS = {
  car2: { name: 'Orsini Candore', mass: 1440, color: 1, canopy: 0.8 },   // canopy: the glass's opacity (car2's source paints it a glossy dark grey)
  car6: { name: 'Orsini Mare', mass: 1460, color: 4, canopy: 0.5 },
};

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);   // (the cars' glbs are meshopt-compressed)
const cache = new Map();

export function loadMeshy(G, key) {
  if (cache.has(key)) return cache.get(key);
  const dir = BASE + 'assets/vehicles/' + key + '/';
  const p = (async () => {
    const r = await fetch(dir + key + '.json'); if (!r.ok) throw new Error('no ' + key + '.json');
    const info = await r.json();
    const gltf = await loader.loadAsync(dir + key + '.glb');
    const geo = { hi: {}, mid: {}, far: null };
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld); g.computeBoundingSphere(); g.computeBoundingBox();
      const n = o.name.replace(/\.\d+$/, '');
      if (n === 'far') geo.far = g; else if (n.startsWith('hi_')) geo.hi[n.slice(3)] = g; else if (n.startsWith('mid_')) geo.mid[n.slice(4)] = g;
    });
    const tex = (f, srgb) => { const t = G.assets.texture(dir + f, { srgb, wrap: false, aniso: 8 }); t.flipY = false; return t; };
    const set = (pre) => ({ albedo: tex(pre + '_albedo.jpg', true), normal: tex(pre + '_normal.jpg', false), mr: tex(pre + '_mr.jpg', false), lamps: tex(pre + '_lamps.png', false) });
    // the near model's maps (2K) and the middle and far models' own (1K: they have their own uv layout)
    const maps = set(key); maps.mid = info.maps?.mid ? set(key + '_mid') : maps;
    const count = (g) => (g ? (g.index ? g.index.count : g.attributes.position.count) / 3 : 0);
    const sum = (o) => Object.values(o).reduce((a, g) => a + count(g), 0);
    return { key, info, geo, maps, meshy: key, anchors: anchorsOf(info), tris: { hi: sum(geo.hi), mid: sum(geo.mid), far: count(geo.far) } };
  })();
  cache.set(key, p);
  return p;
}

export function meshyModel(raw, G, M) { return { ...raw, mats: makeMats(G, M, raw.maps, raw.info) }; }

// a pair of lamp anchors made mirror images of each other (the source's two lamps are found separately, from the texels of
// each, and one side's centre can sit off its lamp where the mask found little of it)
const sym = (pr) => { const x = (Math.abs(pr[0][0]) + Math.abs(pr[1][0])) / 2, y = (pr[0][1] + pr[1][1]) / 2, z = (pr[0][2] + pr[1][2]) / 2; return [[x, y, z], [-x, y, z]]; };
// The anchors vehicle.js, doors.js and the game read (the same fields the built cars carry)
function anchorsOf(info) {
  const W = info.wheels, d = info.door;
  return {
    wheels: W.map((w) => ({ name: w.name, x: w.x, z: w.z, r: w.y - w.ground, front: w.front, width: w.width })),
    head: sym(info.head), tail: sym(info.tail), zF: info.zF, zR: info.zR, W2: info.W2, zBp: d.zRear, beltY: 0.8,
    seat: info.seat,
    door: { hinge: d.hinge, zHinge: d.zHinge, yHinge: d.yHinge, xHinge: d.xHinge, zRear: d.zRear, len: d.len, handle: d.handle, pull: d.pull },
    exhaust: info.exhaust, panes: info.panes,
  };
}

// The vehicle type table entry. Sizes from the measured car; the handling path is the supercar's (style 'supercar'),
// tuned in physics.js by the driving builder.
export function meshySpec(mdl) {
  const info = mdl.info, A = mdl.anchors, car = MESHY_CARS[mdl.key] || {};
  const F = A.wheels.filter((w) => w.front), R = A.wheels.filter((w) => !w.front);
  const zFA = F[0].z, zRA = R[0].z;
  return {
    type: mdl.key, style: 'supercar', meshy: mdl.key, name: car.name || mdl.key,
    L: info.L, W: 2 * info.W2, H: info.H, wb: zFA - zRA, fo: info.zF - zFA, wr: F[0].r, tw: F[0].width, yb: 0.1,
    wheelF: { wr: F[0].r, tw: F[0].width }, wheelR: { wr: R[0].r, tw: R[0].width },
    mass: car.mass || 1450, doors: 2, seats: 2, doorHinge: 'up', bPillarZ: info.door.zRear, fixedColor: car.color ?? 1,
    beam: { intensity: 1500, angle: 0.44, penumbra: 1, pitch: -0.065 }, bobMin: -0.03, visLock: 0.75,
    // what the other builders can use: exhaust outlets, door handle and hinge, seat (car frame, metres)
    exhaust: info.exhaust, seat: info.seat, door: info.door,
  };
}

// ---- materials ------------------------------------------------------------------------------------------------------------
function makeMats(G, M, mapsHi, info) {
  // the lamps' reach along the car: the headlamps ahead of a line 25 cm behind their nearest blade, the tail lamps behind one 25 cm ahead of theirs
  const lampZ = [Math.min(...info.head.map((p) => p[2])) - 0.25, Math.max(...info.tail.map((p) => p[2])) + 0.25];
  // u: the lamp levels of one vehicle, shared by the materials of its near and far models
  const body = (maps = mapsHi, u0 = null) => {
    const m = new THREE.MeshPhysicalMaterial({
      map: maps.albedo, normalMap: maps.normal, normalScale: new THREE.Vector2(1, 1),   // (with the exported MikkTSpace tangents: the baked map is in exactly that basis) roughnessMap: maps.mr, metalnessMap: maps.mr, roughness: 1, metalness: 1,
      clearcoat: 1, clearcoatMap: maps.mr, clearcoatRoughness: 0.05, specularIntensity: 0.5,
      emissive: 0xffffff, emissiveMap: maps.lamps, emissiveIntensity: 1, side: THREE.DoubleSide, envMap: M.env, envMapIntensity: 1.0,
    });
    m.name = 'carpaint_meshy';
    const u = m.userData.u = u0 || { uHead: { value: 0 }, uTail: { value: 0 }, uHeadCol: { value: new THREE.Color(1.0, 0.93, 0.84) }, uTailCol: { value: new THREE.Color(1.0, 0.06, 0.025) }, uLampZ: { value: new THREE.Vector2(lampZ[0], lampZ[1]) } };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vOPos; varying vec3 vONrm; varying vec3 vWPos2;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvOPos = position; vONrm = normal; vWPos2 = (modelMatrix * vec4(position, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vOPos; varying vec3 vONrm; varying vec3 vWPos2;
uniform float uHead; uniform float uTail; uniform vec3 uHeadCol; uniform vec3 uTailCol; uniform vec2 uLampZ;
float gGrime = 0.0; float gCover = 0.0;
${GLSL_COMMON}`)
        // the inside of a panel (seen through an open door, or a thin fin from behind) is dark, unlit trim
        .replace('#include <color_fragment>', `#include <color_fragment>
{
  float n = vnoise(vOPos.zy * vec2(5.0, 9.0) + vOPos.x * 3.0) * 0.6 + vnoise(vOPos.zy * 23.0) * 0.4;
  gGrime = smoothstep(0.42, 0.08, vWPos2.y + (n - 0.5) * 0.2) * (0.3 + 0.7 * n);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05, 0.044, 0.037), gGrime * 0.45);
  if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.05);
}`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = gl_FrontFacing ? roughnessFactor + gGrime * 0.3 : 0.85;`)
        .replace('#include <clearcoat_normal_fragment_maps>', `#include <clearcoat_normal_fragment_maps>
{
  vec3 off = vwet(vOPos, normalize(vONrm), clearcoatNormal, length(vViewPosition), gCover);
  clearcoatNormal = normalize(clearcoatNormal + off);
}`)
        .replace('#include <emissivemap_fragment>', `#ifdef USE_EMISSIVEMAP
{
  vec3 lmk = texture2D( emissiveMap, vEmissiveMapUv ).rgb;
  // (the mask is in the source's uv atlas, where a lamp's islands can sit next to the cabin's: the light is also held to
  // where the lamps are on the body, the nose corners and the tail)
  float hg = smoothstep( uLampZ.x - 0.06, uLampZ.x, vOPos.z ) * step( 0.25, abs( vOPos.x ) ), tg = smoothstep( uLampZ.y + 0.06, uLampZ.y, vOPos.z );
  totalEmissiveRadiance = gl_FrontFacing ? uHeadCol * ( lmk.r * uHead * hg ) + uTailCol * ( lmk.g * uTail * tg ) : vec3( 0.0 );
}
#endif`)
        .replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${RED_GUARD}`)
        // The paint keeps its own colour under coloured light: the light falling on it (not the paint) gives up most of its
        // hue, so a white car by a red neon sign or under green screens stays white with a tint, not pink or olive
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
{
  vec3 alb = max( diffuseColor.rgb, vec3( 0.03 ) ), lw = vec3( 0.2126, 0.7152, 0.0722 );
  vec3 ld = reflectedLight.directDiffuse / alb, li = reflectedLight.indirectDiffuse / alb;
  ld = mix( vec3( dot( ld, lw ) ), ld, 0.15 ); li = mix( vec3( dot( li, lw ) ), li, 0.3 );
  reflectedLight.directDiffuse = ld * alb; reflectedLight.indirectDiffuse = li * alb;
  // (the sheen of a coloured lamp on the lacquer keeps a little more of its colour, but not all of it)
  reflectedLight.directSpecular = mix( vec3( dot( reflectedLight.directSpecular, lw ) ), reflectedLight.directSpecular, 0.5 );
}`)
        .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
material.clearcoatF0 = vec3( 0.045 );
material.clearcoat *= ( 1.0 - 0.75 * gGrime ) * ( gl_FrontFacing ? 1.0 : 0.0 );
material.clearcoatRoughness = max( material.clearcoatRoughness, gGrime * 0.45 );`);
    };
    m.customProgramCacheKey = () => 'runoff-meshy-body';
    M.extra.set(m, 1.0);
    return m;
  };
  // the canopy: the source paints it a glossy dark grey; it is drawn with that colour as tinted glass that lets the cabin
  // show through a little and mirrors the street (shared by every vehicle of the model: it has no per-car state)
  const glassOf = (maps) => {
    const g = hookWet(new THREE.MeshPhysicalMaterial({ map: maps.albedo, color: 0xffffff, metalness: 0, roughness: 0.03, transparent: true, opacity: MESHY_CARS[info.car]?.canopy ?? 0.8, depthWrite: false, specularIntensity: 1, ior: 1.6, envMap: M.env, envMapIntensity: 1.0 }), 'glass');
    g.name = 'car_glass_meshy'; M.extra.set(g, 1.0); return g;
  };
  const canopy = glassOf(mapsHi), canopyMid = glassOf(mapsHi.mid);
  return { body, canopy, canopyMid, mid: mapsHi.mid };
}

// ---- one vehicle's meshes ---------------------------------------------------------------------------------------------------
export function buildMeshy(v, mdl, M) {
  const g = mdl.geo, mat = v.meshyMat = mdl.mats.body(), A = mdl.anchors;
  v.meshy = mdl.key;
  const mk = (geom, m, name, shadow = true, order = 0) => { const o = new THREE.Mesh(geom, m); o.name = name; o.castShadow = shadow; o.receiveShadow = true; o.renderOrder = order; return o; };
  v.chassis = new THREE.Group(); v.hi = new THREE.Group(); v.mid = new THREE.Group(); v.ex = {};
  v.hi.name = 'meshy_hi'; v.mid.name = 'meshy_mid';
  v.hi.add(mk(g.hi.body, mat, 'paint'));
  if (g.hi.glass) v.hi.add(mk(g.hi.glass, mdl.mats.canopy, 'glass', false, 2));
  const matMid = v.meshyMatMid = mdl.mats.mid === mdl.maps ? mat : mdl.mats.body(mdl.mats.mid, mat.userData.u);
  // doors: each turns about its hinge line at its front top corner (vehicle.doorRot), its window pane with it
  const D = A.door; v.doorG = {};
  for (const side of ['L', 'R']) {
    const sg = side === 'L' ? 1 : -1, pivot = new THREE.Group(), inner = new THREE.Group(); pivot.name = 'door_' + side;
    pivot.position.set(sg * D.xHinge, D.yHinge, D.zHinge); inner.position.set(-sg * D.xHinge, -D.yHinge, -D.zHinge); pivot.add(inner);
    if (g.hi['door_' + side]) inner.add(mk(g.hi['door_' + side], mat, 'paint'));
    if (g.hi['pane_' + side]) inner.add(mk(g.hi['pane_' + side], M.glassHi, 'glass', false, 2));
    v.hi.add(pivot); v.doorG[side] = pivot;
  }
  v.doorsSplit = false;
  // The near model's shadow is cast by the middle model's body (23k triangles, not 150k: every shadow cascade draws it
  // again); the near body itself casts none. A shadow at that size cannot tell the two apart.
  if (v.sys.G.params?.meshyshadow !== 'hi') {
    for (const o of v.hi.children) if (o.isMesh) o.castShadow = false;
    for (const sd of ['L', 'R']) v.doorG[sd].traverse((o) => { if (o.isMesh) o.castShadow = false; });   // (the middle body has its doors shut in it)
    const caster = new THREE.Mesh(g.mid.body, shadowOnly()); caster.name = 'shadow_caster'; caster.castShadow = true; caster.receiveShadow = false; v.hi.add(caster);
  }
  v.mid.add(mk(g.mid.body, matMid, 'paint')); if (g.mid.glass) v.mid.add(mk(g.mid.glass, mdl.mats.canopyMid, 'glass', false, 2));
  v.lo = mk(g.far, matMid, 'far'); v.lo.visible = false; v.mid.visible = false;
  v.chassis.add(v.hi, v.mid, v.lo);
  v.wheels = [];
  for (const a of A.wheels) {
    const pivot = new THREE.Group(), spin = new THREE.Group(); pivot.name = 'wheel_' + a.name;
    const hiW = mk(g.hi['wheel_' + a.name], mat, 'tyre'), midW = mk(g.mid['wheel_' + a.name], matMid, 'tyre'); midW.visible = false;
    spin.add(hiW, midW); pivot.add(spin); pivot.position.set(a.x, a.r, a.z);
    let cal = null;
    if (g.hi['caliper_' + a.name]) { cal = mk(g.hi['caliper_' + a.name], mat, 'caliper', false); pivot.add(cal); }   // steers with the wheel, does not spin
    // (each wheel is its own corner's geometry about its own centre, so none is turned round: base 0, the same spin sign)
    v.wheels.push({ pivot, spin, base: 0, front: a.front, sign: 1, x: a.x, z: a.z, r: a.r, hiW, midW, cal });
    v.group.add(pivot);
  }
  v.group.add(v.chassis);
  v.meshyLevel = 2;
}

// a material that draws nothing in the picture (no colour, no depth) but casts a shadow like any other
let _shadowOnly = null;
const shadowOnly = () => _shadowOnly || (_shadowOnly = Object.assign(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }), { name: 'meshy_shadow_only' }));

// near within 24 m (26 m to come back down), the middle model to 70 m (75 m), the one-piece model beyond; the near model
// whenever a door is open
export function meshyLod(v, d2) {
  if (v.lodHold) return v.meshyLevel;   // (a test may hold a level to compare two)
  const was = v.meshyLevel ?? 2, d = Math.sqrt(d2), open = !!(v.doorA && (v.doorA.L > 1e-3 || v.doorA.R > 1e-3));
  const lv = open || d < (was === 2 ? 26 : 24) ? 2 : d < (was >= 1 ? 75 : 70) ? 1 : 0;
  // (set every frame: the traffic code swaps a car's hi and lo models itself; index.js runs this again after it)
  v.meshyLevel = lv;
  v.hi.visible = lv === 2; v.mid.visible = lv === 1; v.lo.visible = lv === 0;
  for (const w of v.wheels) { w.pivot.visible = lv > 0; w.hiW.visible = lv === 2; w.midW.visible = lv === 1; if (w.cal) w.cal.visible = lv === 2; }
  return lv;
}

// vehicle.js sets its lamp materials' levels (lamp_head, lamp_drl, lamp_tail, lamp_brake; flicker included): the same
// levels light the body's lamp mask
export function meshyLamps(v) {
  const lm = v.lampMats, u = v.meshyMat?.userData.u; if (!u) return;
  u.uHead.value = lm.lamp_head.emissiveIntensity * 0.55 + lm.lamp_drl.emissiveIntensity * 1.4;
  u.uTail.value = Math.max(lm.lamp_tail.emissiveIntensity * 1.1, lm.lamp_brake.emissiveIntensity * 0.75);
}
