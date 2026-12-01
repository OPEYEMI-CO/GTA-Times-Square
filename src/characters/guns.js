// The eight weapons as detailed models, built here in code (original, generic designs of each type: no real make,
// no markings). Every model is in the gun frame: +Z forward (muzzle), +Y up, +X left, with the pistol grip and the
// trigger in the same place on all of them, so one right-hand grip fits every one.
// A builder returns nodes: root (fixed parts), slide (what moves when it fires or is cycled), mag (what leaves the gun
// in a reload), front_sight and rear_sight (their own meshes, so the first-person view can lay its eye along them).
// Each node is { material name: [geometries] }; a geometry carries its colour in userData.tone (linear rgb) and may
// carry a per-vertex 'wear' attribute (1 on chamfered edges) that the merge turns into worn, lighter edges.
import * as THREE from 'three';

const C = (hex) => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
export const TONE = {
  poly: C(0x161719), poly2: C(0x222428), rubber: C(0x1a1a1c), alu: C(0x222428), alu2: C(0x3c3e45), steel: C(0x1d1e22), phos: C(0x3e4046), bare: C(0x7b7e84), bright: C(0xc4c8ce),
  dark: C(0x030303), brass: C(0xb08a3a), red: C(0x8c1a16), white: C(0xdcdcd0), od: C(0x39412c), od2: C(0x4b5536), tan: C(0x6b5a3e), wood: C(0x4e2c15), yellow: C(0xb89a1e), lens: C(0x1a1030),
};
const T = TONE;

// ---- primitives ------------------------------------------------------------------------------------
// mark the chamfer faces of an extrusion (neither along the extrusion nor square to it) as worn edges
function wearOf(g, axis) {
  const n = g.attributes.normal, w = new Float32Array(n.count);
  for (let i = 0; i < n.count; i++) { const a = Math.abs(axis === 'x' ? n.getX(i) : n.getZ(i)); w[i] = a > 0.12 && a < 0.96 ? 1 : 0; }
  g.setAttribute('wear', new THREE.BufferAttribute(w, 1)); return g;
}
const shape = (pts, holes) => {
  const sh = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y))); sh.closePath();
  for (const h of holes || []) { const p = new THREE.Path(); h.forEach(([x, y], i) => (i ? p.lineTo(x, y) : p.moveTo(x, y))); p.closePath(); sh.holes.push(p); }
  return sh;
};
// a side profile [[z, y], ...] extruded across the gun's width (X), centred on x = o.x. The outline is exact: the
// chamfer is cut into it, not added round it.
export function prof(pts, w, o = {}) {
  const bv = Math.min(o.bevel ?? 0.002, w / 2 - 0.0002), d = Math.max(0.0004, w - 2 * bv);
  const g = new THREE.ExtrudeGeometry(shape(pts, o.holes), { depth: d, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: o.seg ?? 2, curveSegments: 4 });
  g.translate(0, 0, -d / 2); wearOf(g, 'z'); g.rotateY(-Math.PI / 2);
  if (o.x) g.translate(o.x, 0, 0);
  return g;
}
// a cross-section [[x, y], ...] extruded along the barrel from z0 to z1
export function sect(pts, z0, z1, bv = 0.0012, seg = 1) {
  const d = Math.max(0.0004, z1 - z0 - 2 * bv);
  const g = new THREE.ExtrudeGeometry(shape(pts), { depth: d, bevelEnabled: bv > 0, bevelThickness: bv, bevelSize: bv, bevelOffset: -bv, bevelSegments: seg, curveSegments: 4 });
  g.translate(0, 0, z0 + bv); return wearOf(g, 'z');
}
export const box = (sx, sy, sz, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
// tubes along Z (r at the back, r1 at the front), X and Y
export const cyl = (r, z0, z1, y = 0, x = 0, seg = 18, r1 = r) => { const g = new THREE.CylinderGeometry(r1, r, z1 - z0, seg); g.rotateX(Math.PI / 2); g.translate(x, y, (z0 + z1) / 2); return g; };
export const cylX = (r, x0, x1, y, z, seg = 12) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, seg); g.rotateZ(Math.PI / 2); g.translate((x0 + x1) / 2, y, z); return g; };
export const cylY = (r, y0, y1, x, z, seg = 12, r1 = r) => { const g = new THREE.CylinderGeometry(r1, r, y1 - y0, seg); g.translate(x, (y0 + y1) / 2, z); return g; };
// a turned part: [[z, radius], ...] about the axis through (x, y), closed at both ends, faces outward whichever way three winds a lathe
export function lathe(pts, y = 0, x = 0, seg = 22) {
  const p = [[pts[0][0], 0], ...pts, [pts[pts.length - 1][0], 0]].map(([z, r]) => new THREE.Vector2(Math.max(r, 0), z));
  let g = new THREE.LatheGeometry(p, seg); g = g.toNonIndexed(); g.computeVertexNormals();
  const P = g.attributes.position, N = g.attributes.normal; let dot = 0;
  for (let i = 0; i < P.count; i++) dot += N.getX(i) * P.getX(i) + N.getZ(i) * P.getZ(i);
  if (dot < 0) { const a = P.array, na = N.array; for (let i = 0; i < a.length; i += 9) { for (let k = 0; k < 3; k++) { const t = a[i + 3 + k]; a[i + 3 + k] = a[i + 6 + k]; a[i + 6 + k] = t; } } for (let i = 0; i < na.length; i++) na[i] = -na[i]; g.computeVertexNormals(); }
  // smooth round the axis, hard along it: normals from the profile
  for (let i = 0; i < P.count; i++) { const px = P.getX(i), pz = P.getZ(i), r = Math.hypot(px, pz), ny = N.getY(i); if (r > 1e-6) { const k = Math.sqrt(Math.max(0, 1 - ny * ny)); N.setXYZ(i, px / r * k, ny, pz / r * k); } }
  g.rotateX(Math.PI / 2); g.translate(x, y, 0); return g;
}
export const torus = (R, r, x, y, z, seg = 24, tseg = 8) => { const g = new THREE.TorusGeometry(R, r, tseg, seg); g.translate(x, y, z); return g; };
export const sph = (r, x, y, z, sy = 1, sz = 1) => { const g = new THREE.SphereGeometry(r, 18, 12); g.scale(1, sy, sz); g.translate(x, y, z); return g; };
// turn a part about the barrel's axis (at height yb)
export const about = (g, yb, ang) => { g.translate(0, -yb, 0); g.rotateZ(ang); g.translate(0, yb, 0); return g; };
const tone = (t, ...gs) => { for (const g of gs.flat()) g.userData.tone = t; return gs.flat(); };
const oct = (hw, hh, cy, ch) => [[-hw + ch, cy - hh], [hw - ch, cy - hh], [hw, cy - hh + ch], [hw, cy + hh - ch], [hw - ch, cy + hh], [-hw + ch, cy + hh], [-hw, cy + hh - ch], [-hw, cy - hh + ch]];
// an accessory rail: a base and a row of cross lugs, its top 5.9 mm above y
export function rail(z0, z1, y) {
  const out = [sect([[-0.0078, y - 0.001], [0.0078, y - 0.001], [0.0078, y + 0.003], [-0.0078, y + 0.003]], z0, z1, 0)];
  for (let z = z0 + 0.0022; z + 0.0052 <= z1; z += 0.01) out.push(sect([[-0.0106, y + 0.0032], [-0.0086, y + 0.0012], [0.0086, y + 0.0012], [0.0106, y + 0.0032], [0.0106, y + 0.0046], [0.0093, y + 0.0059], [-0.0093, y + 0.0059], [-0.0106, y + 0.0046]], z, z + 0.0052, 0.0004));
  return out;
}
// a knurled or ribbed band on a tube along Z
const ribsZ = (r, z0, z1, y, n, x = 0, seg = 18) => { const out = [], st = (z1 - z0) / n; for (let i = 0; i < n; i++) out.push(cyl(r, z0 + st * i + st * 0.2, z0 + st * i + st * 0.8, y, x, seg)); return out; };
function kit() {
  const nodes = { root: {}, slide: {}, mag: {}, front_sight: {}, rear_sight: {} };
  const add = (node, mat, t, ...gs) => { const a = (nodes[node][mat] ||= []); for (const g of gs.flat(3)) { if (!g.userData.tone) g.userData.tone = t; a.push(g); } };
  return { nodes, add };
}

// ---- the pistol grip, trigger and guard every long gun shares ---------------------------------------
const GRIP = [[-0.071, -0.004], [-0.002, -0.004], [-0.0032, -0.038], [-0.0075, -0.049], [-0.0115, -0.066], [-0.0275, -0.118], [-0.032, -0.1265], [-0.04, -0.129], [-0.083, -0.1175], [-0.0855, -0.108], [-0.0748, -0.052], [-0.0722, -0.03], [-0.076, -0.016], [-0.0765, -0.006]];
const PANEL = [[-0.066, -0.03], [-0.012, -0.03], [-0.0165, -0.062], [-0.033, -0.112], [-0.078, -0.1], [-0.0705, -0.052]];
const GUARD = [[-0.01, -0.004], [0.062, -0.004], [0.062, -0.034], [0.05, -0.0495], [0.002, -0.0495], [-0.01, -0.04]];
const GUARD_HOLE = [[0.0555, -0.0095], [0.004, -0.0095], [0.002, -0.034], [0.01, -0.0445], [0.046, -0.0445], [0.0555, -0.033]];
const TRIGGER = [[0.013, -0.008], [0.023, -0.008], [0.0255, -0.02], [0.0235, -0.031], [0.019, -0.039], [0.0155, -0.0375], [0.019, -0.03], [0.0195, -0.02]];
function grip(add, t = T.poly, guardMat = 'poly', guardTone = t) {
  add('root', 'poly', t, prof(GRIP, 0.0275, { bevel: 0.0055, seg: 3 }));
  add('root', 'rubber', T.rubber, prof(PANEL, 0.0318, { bevel: 0.0016 }));
  for (let i = 0; i < 7; i++) add('root', 'rubber', T.rubber, box(0.02, 0.0026, 0.004, 0, -0.046 - i * 0.0098, -0.0052 - i * 0.00305, 0.3));   // front-strap grooves
  add('root', 'poly', T.poly2, prof([[-0.0835, -0.1185], [-0.0395, -0.1302], [-0.0385, -0.1345], [-0.0845, -0.1225]], 0.0285, { bevel: 0.0012 }));           // grip cap
  add('root', 'steel', T.steel, cylY(0.0035, -0.1335, -0.1295, 0, -0.062, 10));
  add('root', guardMat, guardTone, prof(GUARD, 0.0125, { holes: [GUARD_HOLE], bevel: 0.0022 }));
  add('root', 'steel', T.phos, prof(TRIGGER, 0.0068, { bevel: 0.0016 }));
}

// ---- pistol ------------------------------------------------------------------------------------------
function pistol() {
  const { nodes, add } = kit();
  const FR = [[0.108, 0.012], [0.108, -0.0035], [0.1, -0.0085], [-0.002, -0.0085], [-0.0045, -0.041], [-0.0275, -0.118], [-0.032, -0.1265], [-0.04, -0.129], [-0.083, -0.1175], [-0.0855, -0.108], [-0.0745, -0.052], [-0.0705, -0.022], [-0.0745, -0.004], [-0.089, 0.004], [-0.086, 0.012]];
  const HOLE = [[0.051, -0.0125], [0.0045, -0.0125], [0.001, -0.034], [0.009, -0.0435], [0.044, -0.0435], [0.0525, -0.034]];
  add('root', 'poly', T.poly, prof(FR, 0.0292, { bevel: 0.0048, seg: 3 }));
  add('root', 'poly', T.poly, prof([[-0.01, -0.006], [0.0595, -0.006], [0.0595, -0.036], [0.0475, -0.0495], [0.002, -0.0495], [-0.01, -0.04]], 0.0135, { holes: [HOLE], bevel: 0.0024 }));
  add('root', 'rubber', T.rubber, prof([[-0.064, -0.04], [-0.018, -0.046], [-0.034, -0.104], [-0.074, -0.094], [-0.0685, -0.056]], 0.0312, { bevel: 0.0012 }));
  for (let i = 0; i < 6; i++) add('root', 'rubber', T.rubber, box(0.021, 0.0026, 0.004, 0, -0.056 - i * 0.0098, -0.0092 - i * 0.00305, 0.3));
  for (let i = 0; i < 5; i++) add('root', 'rubber', T.rubber, box(0.02, 0.0026, 0.0035, 0, -0.04 - i * 0.0128, -0.0745 - i * 0.00212, -0.17));
  // accessory rail under the dust cover, the takedown tabs, the slide stop, the magazine catch
  add('root', 'poly', T.poly, sect([[-0.0105, -0.0105], [0.0105, -0.0105], [0.0125, -0.0085], [-0.0125, -0.0085]], 0.06, 0.104, 0.0006));
  for (let i = 0; i < 3; i++) add('root', 'poly', T.dark, box(0.0256, 0.0026, 0.0034, 0, -0.0098, 0.07 + i * 0.012));
  add('root', 'steel', T.phos, box(0.031, 0.0036, 0.0075, 0, 0.0035, 0.033), box(0.0016, 0.0052, 0.03, 0.0153, 0.0078, -0.02), box(0.0026, 0.0052, 0.009, 0.0156, 0.0078, -0.032));
  add('root', 'poly', T.poly2, cylX(0.0042, -0.0158, 0.0158, -0.0215, -0.0125, 12));
  add('root', 'steel', T.phos, prof(TRIGGER, 0.0072, { bevel: 0.0016 }), prof([[0.0182, -0.014], [0.0208, -0.014], [0.0222, -0.034], [0.0196, -0.035]], 0.0026, { bevel: 0.0006 }));
  for (const sx of [-1, 1]) for (let i = 0; i < 2; i++) add('root', 'steel', T.bare, cylX(0.0016, sx * 0.0148, sx * 0.0156, -0.003 + i * 0.0125, -0.006 - i * 0.045, 8));
  // the magazine: its body up inside the grip, its floor plate under it
  add('mag', 'steel', T.phos, prof([[-0.0745, -0.11], [-0.0425, -0.1185], [-0.019, -0.014], [-0.051, -0.006]], 0.0205, { bevel: 0.002 }));
  add('mag', 'poly', T.poly2, prof([[-0.0865, -0.1175], [-0.0315, -0.1322], [-0.03, -0.1405], [-0.0885, -0.125]], 0.0286, { bevel: 0.0022 }));
  add('mag', 'steel', T.brass, cyl(0.0048, -0.046, -0.022, -0.007, 0, 10));
  // the slide: flat sides, chamfered top, cocking serrations front and rear, the ejection port with the barrel's hood in it
  const SL = [[-0.0126, 0.0122], [0.0126, 0.0122], [0.0126, 0.035], [0.0088, 0.0432], [-0.0088, 0.0432], [-0.0126, 0.035]];
  add('slide', 'steel', T.steel, sect(SL, -0.086, 0.116, 0.0014));
  for (const sx of [-1, 1]) { for (let i = 0; i < 8; i++) add('slide', 'steel', T.dark, box(0.0008, 0.0185, 0.0017, sx * 0.0125, 0.0245 - 0.0005, -0.078 + i * 0.0042, 0.16)); for (let i = 0; i < 5; i++) add('slide', 'steel', T.dark, box(0.0008, 0.0185, 0.0017, sx * 0.0125, 0.024, 0.078 + i * 0.0042, 0.16)); }
  add('slide', 'steel', T.dark, box(0.0118, 0.0105, 0.035, -0.0072, 0.0372, 0.011), box(0.0009, 0.004, 0.02, -0.0124, 0.027, -0.022));
  add('slide', 'bright', T.bare, box(0.0108, 0.009, 0.032, -0.0068, 0.0368, 0.0118));
  add('slide', 'steel', T.phos, box(0.0124, 0.0118, 0.0012, 0, 0.0285, -0.0864), cyl(0.0034, -0.0872, -0.086, 0.0285, 0, 10));
  add('slide', 'steel', T.phos, lathe([[0.1155, 0.0071], [0.1182, 0.0071], [0.1188, 0.0062]], 0.0292, 0, 16)); add('slide', 'steel', T.dark, cyl(0.0046, 0.1186, 0.1192, 0.0292, 0, 12));
  add('slide', 'steel', T.phos, cyl(0.0036, 0.1155, 0.1172, 0.017, 0, 10));
  // sights: a post with a dot, a square notch with two
  add('front_sight', 'steel', T.steel, box(0.0034, 0.0056, 0.0062, 0, 0.046, 0.106));
  add('slide', 'poly', T.white, cyl(0.0011, 0.1027, 0.1029, 0.0468, 0, 8));
  add('rear_sight', 'steel', T.steel, box(0.021, 0.0018, 0.0105, 0, 0.0441, -0.0745), box(0.0072, 0.0038, 0.0085, -0.0069, 0.0469, -0.0745), box(0.0072, 0.0038, 0.0085, 0.0069, 0.0469, -0.0745));
  for (const sx of [-1, 1]) add('slide', 'poly', T.white, cyl(0.0011, -0.0789, -0.0787, 0.0468, sx * 0.0069, 8));
  return { nodes, sightsOn: 'slide', muzzle: [0, 0.0292, 0.119], magDir: [0, -0.971, -0.238] };
}

// ---- shoulder launcher --------------------------------------------------------------------------------
function launcher() {
  const { nodes, add } = kit();
  const y = 0.074;
  grip(add);
  add('root', 'steel', T.phos, cyl(.045, -.38, .45, y, 0, 24));
  add('root', 'wood', T.wood, cyl(.051, -.27, -.025, y, 0, 24));
  add('root', 'rubber', T.rubber, cyl(.06, -.41, -.37, y), ribsZ(.054, -.24, -.05, y, 9));
  add('root', 'steel', T.alu2, cyl(.061, -.48, -.40, y, 0, 24, .044), cyl(.051, .405, .46, y));
  add('root', 'poly', T.dark, cyl(.049, -.482, -.479, y), cyl(.042, .46, .462, y));
  add('root', 'wood', T.tan, box(.043, .086, .053, 0, -.001, .14, -.16));
  add('root', 'steel', T.alu, box(.031, .08, .11, 0, .027, -.012));
  add('root', 'steel', T.brass, cyl(.047, .32, .332, y));
  for (const z of [-.12, .28]) {
    add('root', 'steel', T.phos, box(.013, .051, .018, .019, .136, z));
    add(z < 0 ? 'rear_sight' : 'front_sight', 'steel', T.bare, torus(.013, .003, .019, .164, z, 16, 6));
  }
  // The olive projectile is a separate render node so it disappears when fired and returns with the reload.
  add('mag', 'steel', T.od2, cyl(.03, .441, .505, y), cyl(.031, .505, .603, y, 0, 20, .074),
    cyl(.074, .603, .69, y, 0, 20, .047), cyl(.047, .69, .785, y, 0, 20, .005));
  add('mag', 'steel', T.yellow, cyl(.071, .602, .613, y));
  return { nodes, sightsOn: 'root', muzzle: [0, y, .79], magDir: [0, .1, 1] };
}

// ---- pump shotgun --------------------------------------------------------------------------------------
function shotgun() {
  const { nodes, add } = kit(), yb = 0.04, yt = 0.012;
  grip(add);
  // receiver: rounded top, flat sides; ejection port and bolt on the right, loading port underneath
  const RC = [[-0.018, -0.0125], [0.018, -0.0125], [0.018, 0.041], [0.0135, 0.0525], [0.0055, 0.058], [-0.0055, 0.058], [-0.0135, 0.0525], [-0.018, 0.041]];
  add('root', 'steel', T.alu, sect(RC, -0.108, 0.162, 0.003, 2));
  add('root', 'steel', T.dark, box(0.0012, 0.021, 0.072, -0.0177, 0.036, 0.074), box(0.022, 0.0012, 0.078, 0, -0.0122, 0.112));
  add('root', 'bright', T.bare, box(0.0014, 0.0155, 0.05, -0.0177, 0.0362, 0.085)); add('root', 'steel', T.steel, box(0.0018, 0.0052, 0.012, -0.018, 0.0345, 0.063));
  for (const sx of [-1, 1]) for (const [y, z] of [[0.004, -0.02], [0.006, 0.07]]) add('root', 'steel', T.bare, cylX(0.0026, sx * 0.0176, sx * 0.0186, y, z, 10));
  add('root', 'steel', T.phos, cylX(0.004, -0.0135, 0.0135, -0.024, -0.0045, 10));
  // barrel over the magazine tube, a clamp between them, the magazine cap and sling stud
  add('root', 'steel', T.steel, cyl(0.0122, 0.16, 0.62, yb, 0, 20), lathe([[0.607, 0.0122], [0.609, 0.0134], [0.62, 0.0134]], yb)); add('root', 'steel', T.dark, cyl(0.0094, 0.6198, 0.6204, yb, 0, 14));
  add('root', 'steel', T.steel, cyl(0.0124, 0.16, 0.548, yt, 0, 20), lathe([[0.545, 0.0124], [0.547, 0.0142], [0.572, 0.0142], [0.576, 0.0115], [0.582, 0.0115]], yt), ribsZ(0.0147, 0.549, 0.571, yt, 6));
  add('root', 'steel', T.phos, sect([[-0.0155, yt - 0.006], [0.0155, yt - 0.006], [0.0165, yt + 0.004], [0.016, yb + 0.006], [0.0075, yb + 0.0155], [-0.0075, yb + 0.0155], [-0.016, yb + 0.006], [-0.0165, yt + 0.004]], 0.492, 0.512, 0.002), cylX(0.004, -0.004, 0.004, yt - 0.0155, 0.586, 10), cylX(0.0022, -0.0195, 0.0195, 0.026, 0.502, 8));
  // perforated heat shield over the barrel
  const HS = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * (0.02 + 0.96 * i / 8); HS.push([Math.cos(a) * 0.0168, yb + Math.sin(a) * 0.0168]); } for (let i = 8; i >= 0; i--) { const a = Math.PI * (0.02 + 0.96 * i / 8); HS.push([Math.cos(a) * 0.0152, yb + Math.sin(a) * 0.0152]); }
  add('root', 'steel', T.phos, sect(HS, 0.175, 0.48, 0.0006));
  for (const sx of [-1, 1]) for (let i = 0; i < 12; i++) for (const a of [0.42, 0.95]) add('root', 'steel', T.dark, about(cylX(0.0031, 0.0158, 0.0171, yb, 0.196 + i * 0.024, 10), yb, sx > 0 ? a : Math.PI - a));
  // sights: a ramped blade at the muzzle, a ghost ring on the receiver
  const ys = 0.076;
  add('root', 'steel', T.phos, prof([[0.578, yb + 0.012], [0.612, yb + 0.012], [0.606, yb + 0.02], [0.586, yb + 0.02]], 0.0085, { bevel: 0.001 }));
  add('front_sight', 'steel', T.steel, prof([[0.586, yb + 0.019], [0.606, yb + 0.019], [0.604, ys], [0.592, ys]], 0.0024, { bevel: 0.0005 }));
  add('root', 'poly', T.white, box(0.0026, 0.004, 0.0006, 0, ys - 0.0028, 0.5925));
  add('root', 'steel', T.phos, box(0.02, 0.0065, 0.026, 0, 0.0605, -0.07)); for (const sx of [-1, 1]) add('root', 'steel', T.phos, prof([[-0.082, 0.063], [-0.058, 0.063], [-0.064, 0.087], [-0.076, 0.087]], 0.0024, { bevel: 0.0006, x: sx * 0.0098 }));
  add('rear_sight', 'steel', T.steel, torus(0.0064, 0.0018, 0, ys, -0.07, 20, 8)); add('root', 'steel', T.steel, box(0.004, 0.006, 0.003, 0, 0.0665, -0.07));
  // the pump: a ribbed fore-end on the magazine tube, with the two action bars that run back into the receiver
  const PF = [[0.2, 0.018]]; PF.push([0.204, 0.0252]); for (let i = 0; i < 9; i++) { const z = 0.21 + i * 0.0142; PF.push([z, 0.0262], [z + 0.008, 0.0262], [z + 0.0095, 0.0244], [z + 0.0128, 0.0244]); } PF.push([0.339, 0.0252], [0.343, 0.019]);
  const pump = lathe(PF, yt, 0, 22); pump.scale(0.94, 1, 1);
  add('slide', 'wood', T.wood, pump); for (const sx of [-1, 1]) add('slide', 'steel', T.phos, box(0.003, 0.0065, 0.075, sx * 0.0142, yt + 0.006, 0.166));
  // stock with a pistol grip, a ribbed rubber butt pad, sling stud
  add('root', 'wood', T.wood, prof([[-0.1, 0.0485], [-0.1, -0.008], [-0.15, -0.019], [-0.2, -0.03], [-0.352, -0.074], [-0.366, -0.074], [-0.366, 0.03], [-0.2, 0.052]], 0.035, { bevel: 0.0075, seg: 3 }));
  add('root', 'rubber', T.rubber, prof([[-0.366, -0.078], [-0.366, 0.034], [-0.384, 0.03], [-0.386, -0.022], [-0.384, -0.074]], 0.0375, { bevel: 0.005 })); add('root', 'poly', T.poly2, prof([[-0.362, -0.076], [-0.362, 0.032], [-0.3665, 0.032], [-0.3665, -0.076]], 0.0362, { bevel: 0.001 }));
  add('root', 'steel', T.phos, cylY(0.0036, -0.07, -0.058, 0, -0.3, 10));
  // a carrier of five spare shells on the left of the receiver
  // (a backing plate as tall as the shells and two loops round them, so they are held, not hung beside the gun)
  add('root', 'poly', T.poly2, box(0.0045, 0.056, 0.13, 0.0202, 0.018, 0.044));
  add('root', 'rubber', T.rubber, box(0.0245, 0.008, 0.13, 0.031, 0.002, 0.044), box(0.0245, 0.008, 0.13, 0.031, 0.026, 0.044));
  for (let i = 0; i < 5; i++) { const z = -0.006 + i * 0.025; add('root', 'poly', T.red, cylY(0.0101, -0.014, 0.036, 0.0318, z, 14)); add('root', 'bright', T.brass, cylY(0.0104, 0.036, 0.0465, 0.0318, z, 14), cylY(0.0113, 0.0465, 0.0485, 0.0318, z, 14)); }
  // the shell that goes in at a reload: it rests inside the loading port
  add('mag', 'poly', T.red, cyl(0.0101, 0.088, 0.136, 0.0, 0, 14)); add('mag', 'bright', T.brass, cyl(0.0104, 0.076, 0.088, 0.0, 0, 14), cyl(0.0113, 0.074, 0.076, 0.0, 0, 14));
  return { nodes, sightsOn: 'root', muzzle: [0, yb, 0.62], magDir: [0.25, -0.95, -0.2] };
}

// ---- assault rifle -------------------------------------------------------------------------------------
function rifle() {
  const { nodes, add } = kit(), yb = 0.034;
  grip(add, T.poly, 'steel', T.alu);
  // upper receiver with a flat top, lower receiver with a flared magazine well
  add('root', 'steel', T.alu, sect([[-0.0162, 0.0125], [0.0162, 0.0125], [0.0162, 0.045], [0.0108, 0.0535], [-0.0108, 0.0535], [-0.0162, 0.045]], -0.118, 0.202, 0.002));
  add('root', 'steel', T.alu, prof([[-0.118, 0.0135], [0.202, 0.0135], [0.202, -0.004], [0.128, -0.031], [0.0605, -0.037], [0.0615, -0.012], [-0.098, -0.012], [-0.118, 0.0]], 0.0305, { bevel: 0.0035 }));
  add('root', 'steel', T.dark, box(0.0225, 0.002, 0.055, 0, -0.0345, 0.094, -0.09), box(0.033, 0.0008, 0.3, 0, 0.0131, 0.042));
  add('root', 'steel', T.alu2, rail(-0.114, 0.198, 0.0527));
  // right side: ejection port with the bolt carrier in it, the open dust cover, the case deflector, the forward assist
  add('root', 'steel', T.dark, box(0.0012, 0.0145, 0.068, -0.0159, 0.0365, 0.067));
  add('slide', 'bright', T.bare, box(0.0016, 0.0118, 0.064, -0.0157, 0.0365, 0.069)); add('slide', 'steel', T.dark, box(0.0018, 0.0052, 0.02, -0.0158, 0.0365, 0.06));
  add('root', 'steel', T.alu, box(0.0022, 0.0155, 0.07, -0.0178, 0.0205, 0.067), prof([[0.012, 0.029], [0.028, 0.029], [0.028, 0.044], [0.018, 0.044]], 0.006, { bevel: 0.0012, x: -0.0178 }), cyl(0.0052, -0.024, 0.006, 0.0375, -0.0205, 12), cyl(0.0064, -0.031, -0.024, 0.0375, -0.0205, 12));
  // left side: bolt catch, selector; both sides: receiver pins, magazine catch
  add('root', 'steel', T.phos, prof([[0.062, 0.006], [0.072, 0.006], [0.073, 0.03], [0.063, 0.03]], 0.0028, { bevel: 0.0008, x: 0.0166 }), cylX(0.0046, 0.015, 0.0178, 0.0035, -0.04, 12), box(0.0026, 0.0046, 0.018, 0.0178, 0.0035, -0.031), cylX(0.0042, -0.0182, -0.015, 0.001, 0.072, 12));
  for (const sx of [-1, 1]) for (const z of [-0.1, 0.176]) add('root', 'steel', T.phos, cylX(0.0036, sx * 0.0148, sx * 0.0162, 0.0055, z, 10));
  // charging handle at the back of the receiver
  add('root', 'steel', T.phos, box(0.036, 0.0058, 0.016, 0, 0.0498, -0.124), box(0.011, 0.005, 0.03, 0, 0.0498, -0.107), box(0.007, 0.0062, 0.012, 0.0185, 0.0498, -0.127));
  // receiver extension with its lock nut, and a sliding stock on it
  add('root', 'steel', T.alu, cyl(0.0146, -0.318, -0.118, yb, 0, 18), cyl(0.0192, -0.134, -0.122, yb, 0, 16), ribsZ(0.0202, -0.133, -0.123, yb, 3), box(0.03, 0.036, 0.004, 0, 0.026, -0.12));
  add('root', 'poly', T.poly, prof([[-0.196, 0.0545], [-0.196, 0.016], [-0.226, 0.011], [-0.262, -0.02], [-0.318, -0.07], [-0.338, -0.073], [-0.338, 0.05], [-0.322, 0.0565]], 0.0375, { bevel: 0.0065, seg: 3, holes: [[[-0.246, 0.009], [-0.3, -0.037], [-0.322, -0.047], [-0.322, 0.009]]] }));
  add('root', 'poly', T.poly2, prof([[-0.226, 0.011], [-0.2, 0.014], [-0.204, 0.003], [-0.236, -0.003]], 0.014, { bevel: 0.002 }));
  add('root', 'rubber', T.rubber, prof([[-0.338, -0.077], [-0.338, 0.054], [-0.352, 0.05], [-0.352, -0.073]], 0.039, { bevel: 0.004 })); for (let i = 0; i < 7; i++) add('root', 'rubber', T.dark, box(0.04, 0.0022, 0.0012, 0, -0.058 + i * 0.016, -0.3523));
  // free-floating handguard: eight-sided, slotted, the rail carried along its top
  add('root', 'steel', T.alu, sect(oct(0.0212, 0.0212, yb, 0.0088), 0.202, 0.468, 0.002), cyl(0.0232, 0.202, 0.214, yb, 0, 16));
  add('root', 'steel', T.alu2, rail(0.206, 0.464, 0.0541));
  for (let i = 0; i < 4; i++) { const z = 0.25 + i * 0.056; for (const a of [-Math.PI / 2, Math.PI / 2, Math.PI, -Math.PI * 0.75, Math.PI * 0.75]) add('root', 'steel', T.dark, about(box(0.0068, 0.0012, 0.034, 0, yb + 0.0209, z), yb, a)); for (const a of [-Math.PI / 4, Math.PI / 4]) add('root', 'steel', T.dark, about(cylY(0.0034, yb + 0.0204, yb + 0.0214, 0, z + 0.028, 10), yb, a)); }
  // barrel, gas block inside the guard, a slotted flash hider
  add('root', 'steel', T.phos, cyl(0.0088, 0.2, 0.596, yb, 0, 16), lathe([[0.586, 0.0088], [0.588, 0.0112], [0.6, 0.0112], [0.603, 0.0098], [0.612, 0.011], [0.638, 0.011], [0.641, 0.0095]], yb));
  for (let i = 0; i < 5; i++) add('root', 'steel', T.dark, about(box(0.0026, 0.002, 0.02, 0, yb + 0.0102, 0.624), yb, (i - 2) * Math.PI / 3.4)); add('root', 'steel', T.dark, cyl(0.0042, 0.6408, 0.6414, yb, 0, 12));
  // magazine: curved, ribbed, with a floor plate
  const MG = [[0.065, -0.008], [0.1205, -0.008], [0.1225, -0.06], [0.131, -0.118], [0.15, -0.186], [0.098, -0.201], [0.0795, -0.132], [0.068, -0.062]];
  add('mag', 'poly', T.poly2, prof(MG, 0.0222, { bevel: 0.003 }));
  add('mag', 'poly', T.poly, prof([[0.076, -0.045], [0.112, -0.045], [0.1135, -0.062], [0.122, -0.118], [0.139, -0.182], [0.109, -0.191], [0.0895, -0.13], [0.0785, -0.064]], 0.0238, { bevel: 0.0008 }));
  add('mag', 'poly', T.poly, prof([[0.1535, -0.1835], [0.0955, -0.2], [0.0935, -0.2085], [0.1555, -0.1915]], 0.0252, { bevel: 0.0025 })); add('mag', 'bright', T.brass, cyl(0.0042, 0.078, 0.112, -0.0045, 0, 10));
  // sights: folding post in protective ears, folding aperture
  const ys = 0.0875;
  add('root', 'steel', T.phos, box(0.0212, 0.0065, 0.026, 0, 0.0632, 0.438), box(0.0212, 0.0065, 0.026, 0, 0.0632, -0.094));
  for (const sx of [-1, 1]) add('root', 'steel', T.phos, prof([[0.428, 0.066], [0.448, 0.066], [0.444, 0.094], [0.438, 0.097], [0.432, 0.094]], 0.0024, { bevel: 0.0006, x: sx * 0.0082 }), prof([[-0.104, 0.066], [-0.084, 0.066], [-0.088, 0.097], [-0.1, 0.097]], 0.0026, { bevel: 0.0006, x: sx * 0.0094 }));
  add('front_sight', 'steel', T.steel, box(0.0018, ys - 0.066, 0.002, 0, (ys + 0.066) / 2, 0.438));
  add('rear_sight', 'steel', T.steel, torus(0.0054, 0.0017, 0, ys, -0.094, 20, 8)); add('root', 'steel', T.steel, box(0.0046, 0.0125, 0.003, 0, 0.0755, -0.094));
  // sling loop at the back of the receiver
  add('root', 'steel', T.phos, torus(0.0065, 0.0015, 0, 0, 0, 14, 6).rotateY(Math.PI / 2).translate(0.0172, 0.002, -0.108));
  return { nodes, sightsOn: 'root', muzzle: [0, yb, 0.641], magDir: [0, -0.985, 0.17] };
}

// ---- bolt-action sniper rifle ------------------------------------------------------------------------------
function sniper() {
  const { nodes, add } = kit(), yb = 0.028, ysc = 0.092;
  grip(add, T.od);
  // stock: a fore-end the barrel floats above, a bridge under the action, a butt with a raised cheek piece and a thick pad
  add('root', 'poly', T.od, prof([[0.06, -0.037], [0.06, 0.0075], [0.44, 0.0075], [0.452, -0.004], [0.44, -0.02], [0.4, -0.037]], 0.05, { bevel: 0.009, seg: 3 }));
  add('root', 'poly', T.dark, box(0.03, 0.0012, 0.36, 0, 0.0078, 0.26));
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) add('root', 'poly', T.dark, box(0.0012, 0.008, 0.04, sx * 0.0252, -0.012, 0.2 + i * 0.07));
  add('root', 'poly', T.od, prof([[-0.118, -0.012], [-0.122, 0.011], [0.064, 0.011], [0.064, -0.037], [0.058, -0.037], [0.058, -0.012]], 0.044, { bevel: 0.006, seg: 2 }));
  add('root', 'poly', T.od, prof([[-0.116, 0.034], [-0.116, -0.008], [-0.16, -0.018], [-0.2, -0.026], [-0.378, -0.09], [-0.392, -0.09], [-0.392, 0.036], [-0.3, 0.042], [-0.2, 0.042]], 0.04, { bevel: 0.009, seg: 3 }));
  add('root', 'poly', T.od2, prof([[-0.33, 0.046], [-0.2, 0.046], [-0.2, 0.064], [-0.214, 0.0705], [-0.318, 0.0705], [-0.33, 0.064]], 0.036, { bevel: 0.0075, seg: 3 }));
  for (const z of [-0.3, -0.232]) add('root', 'steel', T.bare, cylY(0.0035, 0.04, 0.048, 0, z, 10)); add('root', 'steel', T.phos, cylX(0.006, -0.0215, -0.0185, 0.03, -0.265, 12));
  add('root', 'poly', T.poly2, prof([[-0.389, -0.092], [-0.389, 0.038], [-0.396, 0.038], [-0.396, -0.092]], 0.0412, { bevel: 0.001 }));
  add('root', 'rubber', T.rubber, prof([[-0.396, -0.094], [-0.396, 0.04], [-0.418, 0.035], [-0.42, -0.026], [-0.418, -0.089]], 0.042, { bevel: 0.006 }));
  add('root', 'steel', T.phos, cylY(0.0036, -0.086, -0.074, 0, -0.33, 10), cylY(0.0036, -0.049, -0.037, 0, 0.36, 10));
  // action: a round receiver, the port on the right, a rail along the top
  add('root', 'steel', T.steel, cyl(0.0166, -0.116, 0.204, yb, 0, 20), box(0.0285, 0.016, 0.31, 0, 0.0165, 0.044), lathe([[0.204, 0.0166], [0.208, 0.0178], [0.222, 0.0178], [0.226, 0.015]], yb));
  add('root', 'steel', T.dark, about(box(0.014, 0.0012, 0.078, 0, yb + 0.0162, 0.07), yb, -Math.PI / 2.6));
  add('root', 'steel', T.alu2, rail(-0.088, 0.172, 0.0438));
  // the bolt: body in the port, shroud behind the receiver, a turned-down handle with a ball
  add('slide', 'bright', T.bright, about(box(0.012, 0.0014, 0.07, 0, yb + 0.0162, 0.072), yb, -Math.PI / 2.6), cyl(0.0098, -0.128, -0.116, yb, 0, 14));
  add('slide', 'steel', T.steel, lathe([[-0.152, 0.0075], [-0.15, 0.0115], [-0.13, 0.012], [-0.128, 0.0098]], yb));
  const bh = cylX(0.0046, -0.036, 0, 0, 0, 10); bh.rotateZ(0.62); bh.translate(-0.0155, 0.031, -0.097); add('slide', 'bright', T.bare, bh, sph(0.0102, -0.0155 - 0.04 * Math.cos(0.62), 0.031 - 0.04 * Math.sin(0.62), -0.097));
  // heavy barrel with flutes and a ported brake
  add('root', 'steel', T.steel, lathe([[0.2, 0.0146], [0.27, 0.0136], [0.8, 0.0104], [0.802, 0.0104]], yb, 0, 24));
  for (let i = 0; i < 6; i++) add('root', 'steel', T.dark, about(box(0.0038, 0.0012, 0.36, 0, yb + 0.0118, 0.5, -0.006), yb, i * Math.PI / 3 + Math.PI / 6));
  add('root', 'steel', T.phos, sect(oct(0.0155, 0.0125, yb, 0.0055), 0.8, 0.862, 0.0025), cyl(0.0118, 0.792, 0.802, yb, 0, 14));
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) add('root', 'steel', T.dark, box(0.0012, 0.0125, 0.0105, sx * 0.0152, yb, 0.816 + i * 0.016)); add('root', 'steel', T.dark, cyl(0.0048, 0.8618, 0.8624, yb, 0, 12));
  // magazine box ahead of the guard, its catch behind it
  add('mag', 'steel', T.phos, prof([[0.068, -0.012], [0.12, -0.012], [0.123, -0.092], [0.071, -0.097]], 0.0262, { bevel: 0.003 })); add('mag', 'poly', T.poly2, prof([[0.0685, -0.0945], [0.1255, -0.089], [0.126, -0.098], [0.069, -0.1035]], 0.029, { bevel: 0.0025 }));
  add('mag', 'steel', T.steel, box(0.0268, 0.03, 0.002, 0, -0.06, 0.0825)); add('root', 'steel', T.phos, box(0.008, 0.016, 0.004, 0, -0.046, 0.0645));
  // telescopic sight: eyepiece, tube, turret saddle with three turrets, objective bell; two rings clamp it to the rail
  add('root', 'steel', T.alu, lathe([[-0.152, 0.0218], [-0.146, 0.023], [-0.134, 0.023], [-0.13, 0.0212], [-0.078, 0.0212], [-0.07, 0.0195], [-0.058, 0.0195], [-0.048, 0.015], [0.168, 0.015], [0.236, 0.0268], [0.306, 0.0268], [0.31, 0.0258]], ysc, 0, 28), ribsZ(0.0222, -0.076, -0.058, ysc, 7, 0, 24));
  add('root', 'steel', T.alu, sect(oct(0.0178, 0.0178, ysc, 0.006), 0.036, 0.074, 0.003));
  add('root', 'steel', T.alu2, cylY(0.0118, ysc + 0.016, ysc + 0.037, 0, 0.055, 20), cylX(0.0118, -0.039, -0.016, ysc, 0.055, 20), cylX(0.0135, 0.016, 0.034, ysc, 0.055, 20));
  for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7; add('root', 'steel', T.alu, box(0.0018, 0.012, 0.0018, Math.cos(a) * 0.0118, ysc + 0.03, 0.055 + Math.sin(a) * 0.0118), box(0.012, 0.0018, 0.0018, -0.033, ysc + Math.cos(a) * 0.0118, 0.055 + Math.sin(a) * 0.0118)); }
  add('root', 'poly', T.white, box(0.0006, 0.004, 0.0006, 0, ysc + 0.019, 0.0432));
  add('root', 'glass', T.lens, cyl(0.0246, 0.3035, 0.304, ysc, 0, 28), cyl(0.0192, -0.1495, -0.149, ysc, 0, 24)); add('root', 'steel', T.dark, cyl(0.0256, 0.3, 0.3035, ysc, 0, 28), cyl(0.0202, -0.149, -0.146, ysc, 0, 24));
  for (const z of [-0.022, 0.126]) { add('root', 'steel', T.alu2, cyl(0.019, z - 0.0085, z + 0.0085, ysc, 0, 20), box(0.0225, 0.03, 0.017, 0, 0.0625, z), box(0.0265, 0.008, 0.017, 0, 0.053, z)); for (const sx of [-1, 1]) add('root', 'steel', T.bare, cylY(0.0021, ysc + 0.0182, ysc + 0.0198, sx * 0.0068, z, 8), cylX(0.0028, sx * 0.0128, sx * 0.0142, 0.053, z, 8)); }
  // bipod folded forward under the fore-end
  add('root', 'steel', T.phos, box(0.044, 0.012, 0.03, 0, -0.0425, 0.405), cylX(0.0045, -0.026, 0.026, -0.045, 0.412, 10));
  for (const sx of [-1, 1]) { add('root', 'steel', T.alu, cyl(0.0056, 0.412, 0.53, -0.047, sx * 0.022, 12), cyl(0.0044, 0.53, 0.618, -0.047, sx * 0.022, 12), ribsZ(0.0062, 0.5, 0.53, -0.047, 4, sx * 0.022, 12)); add('root', 'rubber', T.rubber, cyl(0.0072, 0.612, 0.636, -0.047, sx * 0.022, 12)); }
  return { nodes, sightsOn: 'root', muzzle: [0, yb, 0.862], magDir: [0, -0.998, -0.06] };
}

// ---- knife ---------------------------------------------------------------------------------------------------
// Held like a hammer: the handle lies where a pistol's grip would be, the blade stands out of the top of the fist.
function knife() {
  const { nodes, add } = kit();
  const place = (g) => { g.rotateX(0.222); g.translate(0, -0.066, -0.047); return g; };
  // the blade, station by station: [height, z of the spine, z of the edge, thickness]: a clip point, a flat grind
  const st = [[0.066, -0.0135, 0.0135, 0.0042], [0.078, -0.0135, 0.016, 0.0042], [0.15, -0.0135, 0.0168, 0.004], [0.186, -0.0132, 0.0165, 0.0036], [0.2, -0.0105, 0.0152, 0.003], [0.214, -0.0058, 0.0126, 0.0024], [0.228, 0.0002, 0.0086, 0.0016], [0.238, 0.0046, 0.0052, 0.0006]];
  const flat = [], bev = [], quad = (arr, a, b, c, d) => arr.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < st.length - 1; i++) {
    const [y0, s0, e0, t0] = st[i], [y1, s1, e1, t1] = st[i + 1], g0 = s0 + (e0 - s0) * 0.42, g1 = s1 + (e1 - s1) * 0.42;
    for (const sx of [-1, 1]) { quad(flat, [sx * t0 / 2, y0, s0], [sx * t0 / 2, y0, g0], [sx * t1 / 2, y1, g1], [sx * t1 / 2, y1, s1]); quad(bev, [sx * t0 / 2, y0, g0], [0, y0, e0], [0, y1, e1], [sx * t1 / 2, y1, g1]); }
    quad(flat, [-t0 / 2, y0, s0], [t0 / 2, y0, s0], [t1 / 2, y1, s1], [-t1 / 2, y1, s1]);
  }
  const geo = (arr) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(arr), 3)); g.computeVertexNormals(); return g; };
  add('root', 'blade', T.bare, place(geo(flat))); add('root', 'blade', T.bright, place(geo(bev)));
  // a fuller down each flat
  for (const sx of [-1, 1]) add('root', 'blade', T.phos, place(box(0.0006, 0.088, 0.0034, sx * 0.0021, 0.128, -0.0065)));
  // oval guard, a handle of stacked rings swelling in the middle, a steel pommel
  const guard = new THREE.CylinderGeometry(0.027, 0.027, 0.0065, 20); guard.scale(0.34, 1, 1); guard.translate(0, 0.0625, 0.001); add('root', 'steel', T.phos, place(guard));
  const HP = [[-0.058, 0.0118]]; for (let i = 0; i < 9; i++) { const y = -0.056 + i * 0.0127, r = 0.0122 + 0.0019 * Math.sin(Math.PI * (i + 0.5) / 9); HP.push([y, r], [y + 0.0102, r], [y + 0.0112, r - 0.0011], [y + 0.012, r - 0.0011]); } HP.push([0.059, 0.012]);
  const handle = lathe(HP, 0, 0, 18); handle.rotateX(-Math.PI / 2); handle.scale(0.82, 1, 1.22); add('root', 'rubber', T.tan, place(handle));
  const pommel = new THREE.CylinderGeometry(0.0135, 0.0128, 0.011, 16); pommel.scale(0.84, 1, 1.22); pommel.translate(0, -0.0645, 0); add('root', 'steel', T.phos, place(pommel));
  add('root', 'steel', T.dark, place(cylX(0.0022, -0.0118, 0.0118, -0.0645, 0, 8)));
  return { nodes, sightsOn: 'root' };
}

// ---- hand grenade ----------------------------------------------------------------------------------------------
function grenade() {
  const { nodes, add } = kit();
  const place = (g) => { g.translate(0.004, -0.062, -0.04); return g; };
  // a smooth steel ball with a seam round its middle, a yellow band, a flat foot
  const BP = []; for (let i = 0; i <= 14; i++) { const a = -Math.PI / 2 + Math.PI * i / 14; BP.push([Math.sin(a) * 0.0335 * (a < 0 ? 0.94 : 1), Math.cos(a) * 0.031]); }
  const body = lathe(BP, 0, 0, 24); body.rotateX(-Math.PI / 2); add('root', 'poly', T.od2, place(body));
  const seam = torus(0.0312, 0.0011, 0, 0, 0, 28, 6); seam.rotateX(Math.PI / 2); add('root', 'poly', T.od, place(seam));
  const bandIn = lathe([[0.019, 0.0262], [0.0235, 0.0226]], 0, 0, 24); bandIn.rotateX(-Math.PI / 2); add('root', 'poly', T.yellow, place(bandIn));
  // fuze: threaded neck, body, striker housing; the lever bent down over the ball; the pin and its ring
  const neck = lathe([[0.03, 0.0128], [0.034, 0.0132], [0.04, 0.0132], [0.041, 0.0112], [0.052, 0.0112], [0.053, 0.0098], [0.0605, 0.0098], [0.0615, 0.0082]], 0, 0, 16); neck.rotateX(-Math.PI / 2); add('root', 'steel', T.phos, place(neck));
  for (let i = 0; i < 3; i++) { const r = new THREE.CylinderGeometry(0.0138, 0.0138, 0.0011, 16); r.translate(0, 0.0352 + i * 0.002, 0); add('root', 'steel', T.steel, place(r)); }
  add('root', 'steel', T.phos, place(box(0.0125, 0.0115, 0.017, 0, 0.0585, -0.002)));
  const lever = []; const LA = [[0.0635, 0.006], [0.0645, -0.014], [0.057, -0.0235], [0.036, -0.0318], [0.014, -0.036], [-0.008, -0.0352]];
  for (let i = 0; i < LA.length - 1; i++) { const [y0, z0] = LA[i], [y1, z1] = LA[i + 1], len = Math.hypot(y1 - y0, z1 - z0), g = new THREE.BoxGeometry(0.0128 - i * 0.0006, 0.0016, len + 0.0012); g.rotateX(-Math.atan2(y1 - y0, z1 - z0)); g.translate(0, (y0 + y1) / 2, (z0 + z1) / 2); lever.push(g); }
  add('root', 'steel', T.alu2, lever.map(place));
  add('root', 'steel', T.bare, place(cylX(0.0013, -0.012, 0.019, 0.0585, 0.003, 8)));
  const ring = torus(0.0115, 0.0013, 0, 0, 0, 22, 6); ring.rotateY(0.25); ring.translate(0.0295, 0.056, 0.006); add('root', 'steel', T.bare, place(ring));
  return { nodes, sightsOn: 'root' };
}

export const BUILD = { pistol, launcher, shotgun, rifle, sniper, knife, grenade };
