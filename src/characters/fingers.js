// Finger skeleton: joint positions and poses, shared by the rig, the sculpted hand and the animation.
// Canonical right hand: origin at the wrist, fingers along -Y, palm facing +X, thumb on the +Z side.
// The left hand is the mirror image in X.
import * as THREE from 'three';

const D = Math.PI / 180;
export const FBASE = [[0.001, -0.1, 0.031], [0, -0.104, 0.0105], [0, -0.1, -0.0095], [0.001, -0.092, -0.028]];
export const FLEN = [[0.042, 0.026, 0.022], [0.046, 0.029, 0.023], [0.042, 0.027, 0.022], [0.033, 0.02, 0.019]];
export const FRAD = [0.0088, 0.009, 0.0085, 0.0075], FSPREAD = [7, 1, -4, -10];
export const TBASE = [0.008, -0.03, 0.033], TLEN = [0.04, 0.032, 0.027], TRAD = 0.0112, TDIR = [0.3, -0.5, 0.8];
// finger curls per pose: [index, middle, ring, pinky] each [mcp, pip, dip] in degrees, then thumb direction + curls
export const POSES = {
  relaxed: { f: [[14, 24, 12], [20, 30, 15], [26, 34, 17], [32, 38, 19]], td: [0.42, -0.66, 0.62], tc: [8, 14, 14], sp: 0.8 },
  open: { f: [[4, 8, 5], [3, 8, 5], [5, 9, 6], [9, 12, 8]], td: [0.3, -0.5, 0.8], tc: [2, 6, 6], sp: 1 },
  grip: { f: [[50, 50, 16], [80, 96, 34], [82, 98, 36], [84, 100, 40]], td: [0.6, -0.76, 0.25], tc: [4, 12, 10], sp: 0.15 },
  fist: { f: [[72, 88, 40], [74, 90, 42], [76, 92, 42], [78, 94, 44]], td: [0.66, -0.6, 0.45], tc: [20, 30, 30], sp: 0.15 },
  support: { f: [[46, 66, 28], [50, 70, 28], [54, 72, 30], [58, 76, 32]], td: [0.5, -0.8, 0.33], tc: [4, 8, 8], sp: 0.15 },
  wheel: { f: [[58, 70, 30], [62, 74, 32], [64, 76, 34], [66, 78, 36]], td: [0.62, -0.7, 0.36], tc: [10, 18, 16], sp: 0.2 },
};
const fdir = (i, k = 1) => { const a = FSPREAD[i] * D * k; return new THREE.Vector3(0, -Math.cos(a), Math.sin(a)); };
const tdir = (td = TDIR) => new THREE.Vector3(...td).normalize();
const taxis = (td) => new THREE.Vector3().crossVectors(tdir(td), new THREE.Vector3(1, 0, 0)).normalize();

// Joint centres of the bind pose (fingers straight and a little spread) in the canonical frame.
// Returns [{ j: [mcp, pip, dip, tip], d, r, len }] for index..pinky then the thumb.
export function fingerChains() {
  const out = [];
  for (let i = 0; i < 5; i++) {
    const thumb = i === 4, d = thumb ? tdir() : fdir(i), len = thumb ? TLEN : FLEN[i], p = new THREE.Vector3(...(thumb ? TBASE : FBASE[i])), j = [p.clone()];
    for (let k = 0; k < 3; k++) { p.addScaledVector(d, len[k]); j.push(p.clone()); }
    out.push({ j, d, r: thumb ? TRAD : FRAD[i], len, thumb });
  }
  return out;
}
const FN = ['f0', 'f1', 'f2', 'f3', 't'];
export const fingerBoneName = (n, i, k) => (i === 4 ? 't' : 'f') + n + (i === 4 ? '' : i) + k;
// rows for rig.js: [name, parent, x, y, z] in character space; org is the wrist, s = +1 left / -1 right
export function fingerBoneDefs(s, n, org) {
  const rows = [];
  fingerChains().forEach((c, i) => { for (let k = 0; k < 3; k++) { const p = c.j[k]; rows.push([fingerBoneName(n, i, k), k ? fingerBoneName(n, i, k - 1) : 'hand' + n, org[0] - p.x * s, org[1] + p.y, org[2] + p.z]); } });
  return rows;
}
// Local rotations of the fifteen finger bones (index mcp, pip, dip, ... thumb 0, 1, 2) for a pose.
export function fingerQuats(name, s) {
  const P = POSES[name], out = [], q = () => new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  for (let i = 0; i < 4; i++) {
    const c = P.f[i];
    out.push(q().setFromAxisAngle(Z, c[0] * D).multiply(q().setFromAxisAngle(X, FSPREAD[i] * D * (1 - P.sp))), q().setFromAxisAngle(Z, c[1] * D), q().setFromAxisAngle(Z, c[2] * D));
  }
  const fb = new THREE.Matrix4().makeBasis(taxis(TDIR), tdir(TDIR), new THREE.Vector3().crossVectors(taxis(TDIR), tdir(TDIR)));
  const fp = new THREE.Matrix4().makeBasis(taxis(P.td), tdir(P.td), new THREE.Vector3().crossVectors(taxis(P.td), tdir(P.td)));
  const base = q().setFromRotationMatrix(fp.multiply(fb.invert()));
  out.push(q().setFromAxisAngle(taxis(P.td), P.tc[0] * D).multiply(base), q().setFromAxisAngle(taxis(TDIR), P.tc[1] * D), q().setFromAxisAngle(taxis(TDIR), P.tc[2] * D));
  if (s > 0) for (const o of out) { o.y = -o.y; o.z = -o.z; }
  return out;
}
export const FINGER_ORDER = FN;
