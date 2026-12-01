// Hands with separate fingers and a thumb, and the pistol.
// Canonical right hand: origin at the wrist, fingers along -Y, palm facing +X (toward the body
// when the arm hangs), thumb on the +Z side. The left hand is the mirror image in X.
import * as THREE from 'three';
import { resample, fbm, sstep, lerp, col, mulc } from './geo.js';

const D = Math.PI / 180;
// finger curls per pose: [index, middle, ring, pinky] each [mcp, pip, dip] in degrees, then thumb dir + curls
const POSES = {
  relaxed: { f: [[16, 26, 12], [22, 32, 16], [28, 36, 18], [34, 40, 20]], td: [0.42, -0.66, 0.62], tc: [8, 14, 14] },
  open: { f: [[4, 8, 5], [3, 8, 5], [5, 9, 6], [9, 12, 8]], td: [0.3, -0.5, 0.8], tc: [2, 6, 6] },
  grip: { f: [[50, 50, 16], [80, 96, 34], [82, 98, 36], [84, 100, 40]], td: [0.6, -0.76, 0.25], tc: [4, 12, 10] },
  fist: { f: [[72, 88, 40], [74, 90, 42], [76, 92, 42], [78, 94, 44]], td: [0.66, -0.6, 0.45], tc: [20, 30, 30] },
  support: { f: [[46, 66, 28], [50, 70, 28], [54, 72, 30], [58, 76, 32]], td: [0.5, -0.8, 0.33], tc: [4, 8, 8] },
};

// o: { side: +1 left / -1 right, pose, origin [x,y,z], bone, slot, color, n, forearm: bool }
export function buildHand(B, o) {
  const s = o.side, P = POSES[o.pose || 'relaxed'], org = o.origin, slot = o.slot || 'skin';
  const base = slot === 'skin' && B.skinMul ? [1, 1, 1] : col(o.color), w = { [o.bone]: 1 }, n = o.n || 7, uvFn = () => [0.04, 0.04];
  const T = (x, y, z) => [org[0] - x * s, org[1] + y, org[2] + z];           // canonical right hand has palm +X; mirror for the left
  const V = (v) => [-v[0] * s, v[1], v[2]];
  const cf = (p) => mulc(base, 1 + 0.14 * fbm(p[0] * 60, p[1] * 60, p[2] * 60));
  // palm
  const bx = V([1, 0, 0]), bz = [0, 0, 1];
  const pr = (y, rx, rz, cz = 0, cx = 0, e = 0.92) => ({ c: T(cx, y, cz), rx, rz, bx, bz, e, w });
  const palm = [pr(0.035, 0.021, 0.027, 0, 0, 1), pr(0.0, 0.0175, 0.0275, 0, 0, 1), pr(-0.022, 0.0165, 0.036, 0.004, 0.002), pr(-0.05, 0.0155, 0.043, 0.003, 0.002, 0.86), pr(-0.08, 0.0135, 0.0435, 0.001, 0.001, 0.8), pr(-0.097, 0.0115, 0.042, 0.001, 0, 0.78), pr(-0.106, 0.007, 0.039, 0.001, 0, 0.8)];
  if (o.forearmW) palm[0].w = o.forearmW;
  const kz = [0.031, 0.0105, -0.0095, -0.028];
  B.loft(slot, resample(palm, o.low ? 0.03 : 0.008), { n: o.low ? 6 : Math.max(14, n + 6), fixed: true, capB: true, uvFn, colorFn: cf, disp: (p) => {
    const x = -(p[0] - org[0]) * s, y = p[1] - org[1], z = p[2] - org[2];
    if (x > 0) return 0.0065 * Math.exp(-(((z - 0.026) / 0.015) ** 2) - ((y + 0.034) / 0.022) ** 2) + 0.003 * Math.exp(-(((z + 0.026) / 0.012) ** 2) - ((y + 0.05) / 0.03) ** 2);
    let d = 0; for (const k of kz) d += 0.0034 * Math.exp(-(((z - k) / 0.0058) ** 2) - ((y + 0.097) / 0.008) ** 2) + 0.0012 * Math.exp(-(((z - k * 0.8) / 0.004) ** 2)) * sstep(-0.095, -0.06, y) * sstep(-0.01, -0.03, y);
    return d; } });
  // fingers
  const bases = [[0.001, -0.1, 0.031], [0, -0.104, 0.0105], [0, -0.1, -0.0095], [0.001, -0.092, -0.028]];
  const lens = [[0.042, 0.026, 0.022], [0.046, 0.029, 0.023], [0.042, 0.027, 0.022], [0.033, 0.02, 0.019]];
  const rad = [0.0088, 0.009, 0.0085, 0.0075], spread = [5, 1, -3, -8];
  const tube = (b0, dir, axis, ln, r0, curls, wide = 1) => {
    const d = new THREE.Vector3(...dir).normalize(), ax = new THREE.Vector3(...axis).normalize(), pos = new THREE.Vector3(...b0), rings = [];
    const ring = (p, dd, r) => { const b2 = new THREE.Vector3().crossVectors(dd, ax).normalize(); rings.push({ c: T(p.x, p.y, p.z), rx: r * wide, rz: r * 0.92, bx: V(ax.toArray()), bz: V(b2.toArray()), w, e: wide > 1 ? 0.7 : 1 }); };
    const q = new THREE.Quaternion(), tmp = new THREE.Vector3();
    ring(tmp.copy(pos).addScaledVector(d, -0.017), d, r0 * 0.5);
    ring(tmp.copy(pos).addScaledVector(d, -0.008), d, r0 * 0.9);
    for (let j = 0; j < 3; j++) {
      const half = d.clone().applyQuaternion(q.setFromAxisAngle(ax, curls[j] * D * 0.5));
      const rj = r0 * (1 - j * 0.09);
      ring(pos, half, rj * 1.11);                                                         // knuckle
      d.applyQuaternion(q.setFromAxisAngle(ax, curls[j] * D));
      ring(tmp.copy(pos).addScaledVector(d, ln[j] * 0.3), d, rj * 0.96);
      ring(tmp.copy(pos).addScaledVector(d, ln[j] * 0.72), d, rj * 0.94);
      pos.addScaledVector(d, ln[j]);
    }
    ring(tmp.copy(pos).addScaledVector(d, -0.004), d, r0 * 0.74);
    ring(tmp.copy(pos).addScaledVector(d, 0.002), d, r0 * 0.52);
    ring(tmp.copy(pos).addScaledVector(d, 0.0048), d, r0 * 0.22);
    if (!o.low && slot === 'skin') { // fingernail on the back of the last joint
      const b2 = new THREE.Vector3().crossVectors(d, ax).normalize(), c = pos.clone().addScaledVector(d, -0.0075).addScaledVector(b2, r0 * 0.6);
      const vx = new THREE.Vector3(...V(ax.toArray())), vy = new THREE.Vector3(...V(b2.toArray())), vz = new THREE.Vector3().crossVectors(vx, vy);
      B.box(slot, T(c.x, c.y, c.z), [r0 * 1.0 * wide, 0.0012, 0.009], { q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(vx, vy, vz)), color: B.skinMul ? [1.05, 0.98, 0.96] : mulc(base, 1.05), w, uv: [0.04, 0.04] });
    }
    B.loft(slot, o.low ? rings.filter((_, i) => i % 2 === 0 || i === rings.length - 1) : rings, { n: o.low ? 5 : n, fixed: true, capA: true, capB: true, uvFn, colorFn: o.low ? cf : (pp, a, k) => { const c = cf(pp); return k === 2 || k === 5 || k === 8 ? [c[0] * 0.9, c[1] * 0.82, c[2] * 0.8] : c; } });
  };
  if (o.low) tube([0, -0.1, 0.001], [0, -1, 0], [0, 0, 1], lens[1], rad[1], P.f[1], 4.2);   // distant version: one mitt
  else for (let i = 0; i < 4; i++) {
    const sp = spread[i] * D * (o.pose === 'grip' || o.pose === 'fist' || o.pose === 'support' ? 0.2 : 1);
    tube(bases[i], [0, -Math.cos(sp), Math.sin(sp)], [0, 0, 1], lens[i], rad[i], P.f[i]);
  }
  const td = new THREE.Vector3(...P.td).normalize(), tax = new THREE.Vector3().crossVectors(td, new THREE.Vector3(1, 0, 0)).normalize();
  tube([0.008, -0.03, 0.033], td.toArray(), tax.toArray(), [0.04, 0.032, 0.027], 0.0112, P.tc);
}

// Where the pistol sits in a gripping right hand (canonical hand frame -> see top of file).
// Gun frame: +Z forward (muzzle), +Y up, +X left.  hand: gun X = hand X, gun Y = hand Z, gun Z = hand -Y.
export const GUN_IN_HAND = { pos: [0.027, -0.113, 0.06], muzzleZ: 0.118, muzzleY: 0.027 };
export function gunMatrixForHand(s = -1) {
  // canonical (right) hand -> bone space: x' = -x*s. For s = -1 (right hand) it is the identity.
  // hand axes expressed in the gun frame: the hand is turned 17 degrees about the grip so the web of the thumb sits behind the backstrap
  const m = new THREE.Matrix4();
  m.makeBasis(new THREE.Vector3(0.955, 0, 0.296), new THREE.Vector3(0.296, 0, -0.955), new THREE.Vector3(0, 1, 0)).setPosition(0.0048, -0.054, -0.1281);
  return m.invert();
}

// Generic semi-automatic pistol, original design. Returns { frame: BufferGeometry, slide: BufferGeometry }.
export function buildPistolGeometry() {
  const fix = (g) => { g.rotateY(-Math.PI / 2); return g; };   // shape X -> gun Z, extrude depth -> gun X
  const sh = new THREE.Shape();
  const P = [[0.108, 0.012], [0.108, -0.004], [0.056, -0.008], [0.058, -0.036], [0.046, -0.047], [0.004, -0.047], [-0.006, -0.04], [-0.03, -0.118], [-0.036, -0.124], [-0.082, -0.112], [-0.064, -0.02], [-0.07, 0.0], [-0.086, 0.006], [-0.08, 0.012]];
  sh.moveTo(P[0][0], P[0][1]); for (let i = 1; i < P.length; i++) sh.lineTo(P[i][0], P[i][1]); sh.closePath();
  const hole = new THREE.Path(); const Hh = [[0.048, -0.012], [0.004, -0.012], [0.0, -0.034], [0.008, -0.041], [0.042, -0.041], [0.05, -0.034]];
  hole.moveTo(Hh[0][0], Hh[0][1]); for (let i = 1; i < Hh.length; i++) hole.lineTo(Hh[i][0], Hh[i][1]); hole.closePath(); sh.holes.push(hole);
  const frame = new THREE.ExtrudeGeometry(sh, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 2, curveSegments: 4 });
  frame.translate(0, 0, -0.011);
  const parts = [fix(frame)];
  const box = (sx, sy, sz, x, y, z, rx = 0) => { const g = new THREE.BoxGeometry(sx, sy, sz); if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
  parts.push(box(0.008, 0.02, 0.006, 0, -0.024, 0.02, 0.35));                                  // trigger
  for (let i = 0; i < 9; i++) for (const sx of [-1, 1]) parts.push(box(0.003, 0.0035, 0.034, sx * 0.0155, -0.036 - i * 0.0085, -0.049 - i * 0.0026, 0.3)); // grip texture
  for (let i = 0; i < 6; i++) parts.push(box(0.03, 0.003, 0.003, 0, -0.05 - i * 0.011, -0.012 - i * 0.0034, 0.3));                                       // front-strap grooves
  parts.push(box(0.012, 0.004, 0.02, 0, -0.012, 0.085));                                       // accessory rail
  const ss = new THREE.Shape();
  const Q = [[-0.084, 0.012], [0.112, 0.012], [0.116, 0.018], [0.116, 0.04], [0.112, 0.043], [-0.08, 0.043], [-0.086, 0.036]];
  ss.moveTo(Q[0][0], Q[0][1]); for (let i = 1; i < Q.length; i++) ss.lineTo(Q[i][0], Q[i][1]); ss.closePath();
  const slide = new THREE.ExtrudeGeometry(ss, { depth: 0.021, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 2 });
  slide.translate(0, 0, -0.0105);
  const sp = [fix(slide)];
  sp.push(box(0.004, 0.006, 0.006, 0, 0.046, 0.106));                                          // front sight
  for (const sx of [-1, 1]) sp.push(box(0.005, 0.006, 0.008, sx * 0.0065, 0.046, -0.074));     // rear sight
  for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) sp.push(box(0.002, 0.022, 0.0025, sx * 0.0142, 0.027, -0.076 + i * 0.0055)); // serrations
  sp.push(box(0.0285, 0.012, 0.036, 0.0008, 0.034, 0.02));                                     // ejection port block (barrel hood)
  const muz = new THREE.CylinderGeometry(0.0062, 0.0062, 0.004, 12); muz.rotateX(Math.PI / 2); muz.translate(0, 0.028, 0.1165); sp.push(muz);
  const merge = (arr) => {
    let n = 0; for (const g of arr) n += (g.index ? g.index.count : g.attributes.position.count);
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3); let o = 0;
    for (const g0 of arr) { const g = g0.index ? g0.toNonIndexed() : g0; pos.set(g.attributes.position.array, o); nrm.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
    const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    return out;
  };
  return { frame: merge(parts), slide: merge(sp) };
}
