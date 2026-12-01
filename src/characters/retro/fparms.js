// The first-person arms in the retro style: a mitten and the forearm (the lead's bare arm, or the sleeve of the
// leather jacket when he wears it), built in the canonical hand frame fprig.js places them in.
import * as THREE from 'three';
import { RB } from './build.js';
import { Atlas } from './atlas.js';
import { paintArm, paintHand } from './paint.js';
import { mitten, outfit, QUALITY } from './body.js';
import { retroMaterial } from './mat.js';

const mats = {};
function material(spec, jacket) {
  const k = jacket ? 'j' : 'b';
  if (!mats[k]) {
    const A = new Atlas(128, 7), sp = jacket ? { ...spec, top: { type: 'leather', color: 0x0e0e10, trim: 0x111113 } } : spec, o = outfit(sp);
    paintArm(A.reg('arm'), o); paintHand(A.reg('hand'), o);
    mats[k] = { A, mat: retroMaterial(A.texture(), { name: 'ch_fp_arm_' + k }) };
  }
  return mats[k];
}
// side: +1 left, -1 right; elbowDir: the forearm's direction from the wrist (hand frame); pose: the mitten's pose
export function retroArm(spec, side, elbowDir, pose, jacket = false) {
  const { A, mat } = material(spec, jacket), B = new RB({ x: 0 }), Q = QUALITY.lead;
  mitten(B, A, { side, pose: pose || (side < 0 ? 'grip' : 'support'), origin: [0, 0, 0], bone: 'x', color: (outfit(spec).skin), Q });
  const d = new THREE.Vector3(...elbowDir).normalize(), u = new THREE.Vector3(1, 0, 0).addScaledVector(d, -d.x).normalize(), v = new THREE.Vector3().crossVectors(d, u).normalize();
  const R = A.reg('arm'), r = (t, rad, k = 1) => ({ c: [d.x * t, d.y * t + 0.004, d.z * t], rx: rad * k, rf: rad * 1.04 * k, rb: rad * k, e: 1, w: { x: 1 }, t: R.t(0.918 + t * 0.9), ax: u.toArray(), az: v.toArray() });
  const rings = jacket ? [r(0.03, 0.044), r(0.045, 0.05), r(0.16, 0.056), r(0.3, 0.06), r(0.46, 0.062)] : [r(-0.005, 0.03), r(0.07, 0.04), r(0.16, 0.047), r(0.3, 0.046), r(0.46, 0.05)];
  B.loft(rings, { n: 8, reg: R, col: [0.3, 0.2, 0.15] });
  const g = B.build(false), m = new THREE.Mesh(g.geometry, mat);
  m.userData.tris = g.tris; m.name = jacket ? 'fp_arm_jacket' : 'fp_arm';
  return m;
}
