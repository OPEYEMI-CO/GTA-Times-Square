// The weapons a person can hold: procedural models (original designs, no real make or model), and for each
// one how it is held. Every model is built in the gun frame the pistol already uses: +Z forward (muzzle),
// +Y up, +X left, with the pistol grip and trigger in the same place, so one right-hand grip fits them all.
import * as THREE from 'three';
import { BUILD, TONE } from './guns.js';

// how much a chamfered edge lightens toward bare metal, by material
const WEAR = { steel: 0.5, bright: 0.2, poly: 0.12, wood: 0, rubber: 0, blade: 0, glass: 0 }, WEAR_TO = [0.42, 0.43, 0.45];
// Join geometries into one: position, normal, colour (each part's tone, lightened on its worn edges) and a planar uv
// (so the grain and stipple maps have something to lie on).
const merge = (arr, mat) => {
  let n = 0; for (const g of arr) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), colr = new Float32Array(n * 3), uv = new Float32Array(n * 2); let o = 0;
  const wk = WEAR[mat] ?? 0;
  for (const g0 of arr) {
    const g = g0.index ? g0.toNonIndexed() : g0, P = g.attributes.position.array, t = g0.userData.tone || TONE.poly, w = g.attributes.wear;
    pos.set(P, o * 3); nrm.set(g.attributes.normal.array, o * 3);
    for (let i = 0; i < P.length / 3; i++) {
      const k = w ? w.array[i] * wk : 0, j = o + i;
      colr[j * 3] = t[0] + (WEAR_TO[0] - t[0]) * k; colr[j * 3 + 1] = t[1] + (WEAR_TO[1] - t[1]) * k; colr[j * 3 + 2] = t[2] + (WEAR_TO[2] - t[2]) * k;
      uv[j * 2] = (P[i * 3 + 2] + 0.41 * P[i * 3]) * 24; uv[j * 2 + 1] = (P[i * 3 + 1] + 0.33 * P[i * 3]) * 24;
    }
    o += P.length / 3;
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.BufferAttribute(colr, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return out;
};

const NODES = ['root', 'slide', 'mag', 'front_sight', 'rear_sight'];
const geoCache = new Map();
// { nodes: { root | slide | mag | front_sight | rear_sight: [{ mat, geometry }] }, sightsOn, muzzle, magDir }
export function weaponGeometry(id) {
  let g = geoCache.get(id);
  if (!g && BUILD[id]) {
    const b = BUILD[id](); g = { nodes: {}, sightsOn: b.sightsOn, muzzle: b.muzzle, magDir: b.magDir };
    for (const k of NODES) { g.nodes[k] = []; for (const mat in b.nodes[k]) if (b.nodes[k][mat].length) g.nodes[k].push({ mat, geometry: merge(b.nodes[k][mat], mat) }); }
    geoCache.set(id, g);
  }
  return g || null;
}
// small tiling maps made here: a fine grain for polymer, a stipple for rubber and grip panels, faint streaks in the finish of steel
function mapOf(size, fill) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas'); c.width = c.height = size; const x = c.getContext('2d'), im = x.createImageData(size, size);
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  fill(im.data, size, rnd); x.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t;
}
const bumpToNormal = (h, size, k) => (d) => {
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (h[y * size + (x + 1) % size] - h[y * size + (x + size - 1) % size]) * k, dy = (h[((y + 1) % size) * size + x] - h[((y + size - 1) % size) * size + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * size + x) * 4;
    d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
};
function heights(size, rnd, dots) {
  const h = new Float32Array(size * size);
  if (dots) for (let n = 0; n < dots; n++) { const cx = rnd() * size, cy = rnd() * size, r = 1.2 + rnd() * 1.2; for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { const q = 1 - Math.hypot(x, y) / r; if (q > 0) h[((Math.round(cy) + y + size) % size) * size + (Math.round(cx) + x + size) % size] += q; } }
  else { for (let i = 0; i < h.length; i++) h[i] = rnd(); const b = new Float32Array(h); for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) h[y * size + x] = (b[y * size + x] * 2 + b[y * size + (x + 1) % size] + b[((y + 1) % size) * size + x]) / 4; }
  return h;
}
let wmats = null;
export function weaponMats() {
  if (!wmats) {
    const M = (o, n) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, ...o }); m.name = n; return m; };
    const grain = mapOf(128, (d, s, r) => bumpToNormal(heights(s, r, 0), s, 1.4)(d)), stip = mapOf(128, (d, s, r) => bumpToNormal(heights(s, r, 1500), s, 1.6)(d));
    const streak = mapOf(128, (d, s, r) => { const row = new Float32Array(s); for (let y = 0; y < s; y++) row[y] = r(); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const v = 205 + 50 * (0.6 * row[y] + 0.4 * r()), i = (y * s + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; } });
    const ns = (k) => new THREE.Vector2(k, k);
    // roughness that wanders in soft blotches (scuffed, handled metal), and a matte blotch for polymer
    const blotchy = (lo, hi, sharp) => (d, s, r) => { const h = heights(s, r, 0), b = new Float32Array(h.length); for (let pass = 0; pass < 4; pass++) for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) b[y * s + x] = (h[y * s + x] * 4 + h[y * s + (x + 1) % s] + h[y * s + (x + s - 1) % s] + h[((y + 1) % s) * s + x] + h[((y + s - 1) % s) * s + x]) / 8, h[y * s + x] = b[y * s + x];
      let mn = 1, mx = 0; for (const q of h) { mn = Math.min(mn, q); mx = Math.max(mx, q); }
      for (let i = 0; i < h.length; i++) { let q = (h[i] - mn) / (mx - mn + 1e-6); q = Math.pow(q, sharp); if (r() < 0.004) q = 1; const v = (lo + (hi - lo) * q) * 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } };
    // fine scratches and handling wear on finished steel: a colour map at 0.55 with lighter lines (the material colour
    // lifts 0.55 back to 1, so only the scratches come out lighter), and the same lines a little glossier
    const scratchLines = (r, s) => { const L = []; for (let n = 0; n < 70; n++) { const x = r() * s, y = r() * s, a = (r() - 0.5) * 0.6 + (r() < 0.3 ? Math.PI / 2 : 0), l = 4 + r() * 22; L.push([x, y, Math.cos(a), Math.sin(a), l, 0.35 + 0.65 * r()]); } return L; };
    const scratchMap = mapOf(256, (d, s, r) => { const v = new Float32Array(s * s).fill(0.55); for (const [x, y, cx, cy, l, k] of scratchLines(r, s)) for (let t = 0; t < l; t += 0.5) { const px = Math.round(x + cx * t + s) % s, py = Math.round(y + cy * t + s) % s; v[py * s + px] = Math.max(v[py * s + px], 0.55 + 0.45 * k); } for (let i = 0; i < v.length; i++) { const q = v[i] * (0.96 + 0.08 * r()); d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = Math.min(255, q * 255); d[i * 4 + 3] = 255; } });
    const scuff = mapOf(128, blotchy(0.55, 1, 1.6)), blotch = mapOf(128, blotchy(0.82, 1, 1));
    // fine brushing along the gun (u runs along it)
    const brush = mapOf(128, (d, s, r) => { const h = new Float32Array(s * s), row = new Float32Array(s); for (let y = 0; y < s; y++) row[y] = r(); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) h[y * s + x] = row[y] * 0.8 + 0.2 * r(); bumpToNormal(h, s, 0.8)(d); });
    // wood: long grain lines with figure, light and dark bands (multiplies the part's brown tone)
    const woodMap = mapOf(256, (d, s, r) => { const ph = new Float32Array(s); for (let y = 0; y < s; y++) ph[y] = r(); for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) { const w = Math.sin((y + 6 * Math.sin(x / s * Math.PI * 2 * 2 + y * 0.05)) * 0.55) * 0.5 + 0.5, v = 0.42 + 0.5 * w * w + 0.12 * ph[y], i = (y * s + x) * 4; d[i] = 255 * Math.min(1, v * 1.02); d[i + 1] = 255 * v * 0.93; d[i + 2] = 255 * v * 0.86; d[i + 3] = 255; } });
    if (woodMap) woodMap.colorSpace = THREE.SRGBColorSpace;
    wmats = {
      // polymer is matte and textured, finished steel is a darker, glossier metal whose
      // roughness wanders (handling marks, scuffs), wood has a grain: three materials that read apart in one picture
      poly: M({ roughness: 0.78, metalness: 0, envMapIntensity: 0.6, normalMap: grain, normalScale: ns(0.55), roughnessMap: blotch }, 'ch_gun_frame'),
      rubber: M({ roughness: 0.92, metalness: 0, normalMap: stip, normalScale: ns(1.0) }, 'ch_gun_rubber'),
      steel: M({ roughness: 0.5, metalness: 0.7, envMapIntensity: 0.6, map: scratchMap, roughnessMap: scuff, normalMap: brush, normalScale: ns(0.12) }, 'ch_gun_slide'),
      bright: M({ roughness: 0.3, metalness: 0.92, roughnessMap: streak }, 'ch_gun_bright'),
      wood: M({ roughness: 0.5, metalness: 0, map: woodMap, normalMap: grain, normalScale: ns(0.25) }, 'ch_gun_wood'),
      blade: M({ roughness: 0.34, metalness: 0.8, side: THREE.DoubleSide }, 'ch_knife_blade'),
      glass: M({ roughness: 0.06, metalness: 1 }, 'ch_gun_lens'),
    };
    if (scratchMap) wmats.steel.color.setScalar(1 / 0.55);
  }
  return wmats;
}
// A model in the gun frame: a group of meshes. userData.slide is the part that moves when it is fired or cycled,
// userData.mag the part that leaves the gun in a reload (userData.magDir: the way it comes out), and the meshes named
// front_sight and rear_sight are what the eye is laid along in first person.
export function makeWeaponModel(id, mats) {
  const geo = weaponGeometry(id); if (!geo) return null;
  const wm = weaponMats(mats), g = new THREE.Group(); g.name = 'weapon_' + id;
  for (const k of NODES) {
    const parts = geo.nodes[k]; if (!parts.length) continue;
    let holder = g;
    if (k === 'slide' || k === 'mag') { holder = new THREE.Group(); holder.name = k; g.add(holder); g.userData[k] = holder; }
    else if (k !== 'root' && geo.sightsOn === 'slide' && g.userData.slide) holder = g.userData.slide;
    for (const p of parts) { const m = new THREE.Mesh(p.geometry, wm[p.mat]); m.castShadow = true; if (k.endsWith('_sight')) m.name = k; holder.add(m); }
  }
  g.userData.magDir = geo.magDir || null;
  return g;
}
// Side-on outline of a model for the HUD: triangles as flat [u, v, ...] pairs, u along the barrel, v up.
export function weaponOutline(id) {
  const geo = weaponGeometry(id); if (!geo) return null;
  const out = [];
  for (const k of NODES) for (const p of geo.nodes[k]) { const a = p.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) out.push(a[i + 2], a[i + 1]); }
  return out;
}

// ---- how each one is held ------------------------------------------------------------------------
// where the support (left) hand sits relative to the pistol: left-hand frame -> gun frame
export const LEFT_IN_GUN = new THREE.Matrix4().makeBasis(new THREE.Vector3(0.955, 0, -0.296), new THREE.Vector3(-0.287, 0.25, -0.924), new THREE.Vector3(0.074, 0.968, 0.239)).setPosition(0.0262, -0.055, -0.0995);
// The left hand under a fore-end whose underside is at height y, z metres ahead of the grip: palm up and
// turned a little toward the gun, fingers wrapping up the far side, forearm coming from below, behind and outside.
function underGrip(z, y, clear = 0.008) {
  const yh = new THREE.Vector3(0.5, -0.45, -0.74).normalize();                 // wrist -> elbow
  const pn = new THREE.Vector3(-0.42, 0.9, 0.1); pn.addScaledVector(yh, -pn.dot(yh)).normalize();   // the palm faces this way
  const xh = pn.clone().negate(), zh = new THREE.Vector3().crossVectors(xh, yh);
  const wrist = new THREE.Vector3(0, y, z).addScaledVector(pn, -0.02 - clear).addScaledVector(yh, 0.062);
  return new THREE.Matrix4().makeBasis(xh, yh, zh).setPosition(wrist);
}
// firearm: it shoots.  two: carried and fired in both hands.  left: left-hand frame in the gun frame.
// aim: [forward, up, sideways] of the grip from the eye when aimed.  kick: recoil of the pose.
// slide: [start s, length s, travel m] of the moving part after a shot.  scopeY: height of a telescopic sight's axis.
// bladed: (long guns) how far the left shoulder stands ahead of the right when aimed, radians, set per gun so the
// support arm reaches its fore-end with the elbow bent about 40 degrees (review rifle arm)
// the support hand's clearance off each fore-end (third argument) is set from the measured
// depth its fingers sank in (9 to 22 mm), so they rest on the surface
export const HOLDS = {
  fists: { id: 'fists', melee: true },
  knife: { id: 'knife', melee: true, blade: true },
  pistol: { id: 'pistol', firearm: true, two: false, left: LEFT_IN_GUN, muzzle: [0, 0.0292, 0.119], aim: [0.5, -0.048, 0], kick: 1, slide: [0, 0.09, 0.03], mag: [0.03, -0.16, -0.06] },
  launcher: { id: 'launcher', firearm: true, two: true, bladed: .7, left: underGrip(.14, -.004, .025), muzzle: [0, .074, .79], butt: [0, -.024, -.17], aim: [.22, -.10, -.12], kick: 1.65, mag: [.025, .075, .34] },
  shotgun: { id: 'shotgun', firearm: true, two: true, bladed: 0.8, left: underGrip(0.272, -0.0142, 0.012), muzzle: [0, 0.04, 0.62], aim: [0.25, -0.105, -0.1], kick: 2.4, slide: [0.2, 0.42, 0.07], pump: true, mag: [0.045, -0.07, 0.05] },
  rifle: { id: 'rifle', firearm: true, two: true, bladed: 0.72, left: underGrip(0.275, 0.0128, 0.015), muzzle: [0, 0.034, 0.641], aim: [0.225, -0.125, -0.1], kick: 0.6, slide: [0, 0.06, 0.03], mag: [0.045, -0.2, 0.1] },
  sniper: { id: 'sniper', firearm: true, two: true, bladed: 0.75, left: underGrip(0.25, -0.037, 0.022), muzzle: [0, 0.028, 0.862], aim: [0.27, -0.125, -0.1], kick: 2.8, slide: [0.3, 0.6, 0.06], scopeY: 0.092, mag: [0.045, -0.11, 0.09] },
  grenade: { id: 'grenade', thrown: true },
};
export const WEAPON_IDS = Object.keys(HOLDS);
// The middle of a gun's butt plate in the gun frame, read off the model: the rearmost 12 mm of it.
export function buttOf(id) {
  const geo = weaponGeometry(id); let zmin = 1e9; const c = [0, 0, 0]; let n = 0;
  if (!geo) return [0, 0, -0.3];
  for (const p of geo.nodes.root) { const a = p.geometry.attributes.position.array; for (let i = 2; i < a.length; i += 3) if (a[i] < zmin) zmin = a[i]; }
  for (const p of geo.nodes.root) { const a = p.geometry.attributes.position.array; for (let i = 0; i < a.length; i += 3) if (a[i + 2] <= zmin + 0.012) { c[0] += a[i]; c[1] += a[i + 1]; n++; } }
  return [c[0] / n, c[1] / n, zmin];
}
