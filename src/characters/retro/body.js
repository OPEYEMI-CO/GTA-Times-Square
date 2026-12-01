// One retro person from a spec: a low-polygon body (torso, neck, head with a nose and ears, arms, mitten hands with a
// separate thumb, legs, shoes), the hair or hat, what they wear over it and what they carry, all mapped into one
// painted atlas. Lead: about 2,000 triangles; everybody else 700 to 1,200.
// Rest pose and skeleton: rig.js. Rings are horizontal (or across the foot), skinned rigidly or blended over two
// bones at a joint ring, so elbows and knees fold like the jointed figures of the time.
import * as THREE from 'three';
import { RB, warpU } from './build.js';
import { Atlas } from './atlas.js';
import { K, paintHead, paintHair, paintTorso, paintArm, paintLeg, paintHand, paintShoe, paintHat, HEAD_WARP } from './paint.js';
import { BONE_INDEX } from '../rig.js';
import { POSES, FBASE, FLEN, TBASE, TLEN, TDIR, fingerBoneName } from '../fingers.js';
import { UMB } from '../body.js';

const D = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const ring = (x, y, z, rx, rf, rb, w, e = 1) => ({ c: [x, y, z], rx, rf, rb, w, e });

// What a top is like: how far it stands off the body, where the sleeve ends, where it stops below.
const TOP = {
  tank: { ease: 0, arm: 0, sleeve: 1.6, waist: 0.985 }, tee: { ease: 0.005, arm: 0.004, sleeve: 1.3, waist: 0.985 }, striped: { ease: 0.006, arm: 0.004, sleeve: 0.95, waist: 0.97 },
  hoodie: { ease: 0.018, arm: 0.01, sleeve: 0.925, waist: 0.9, hem: 0.875 }, coat: { ease: 0.022, arm: 0.012, sleeve: 0.92, waist: 0.9, hem: 0.5 },
  parka: { ease: 0.034, arm: 0.018, sleeve: 0.92, waist: 0.9, hem: 0.74 }, raincoat: { ease: 0.02, arm: 0.012, sleeve: 0.92, waist: 0.9, hem: 0.62 },
  suit: { ease: 0.012, arm: 0.007, sleeve: 0.925, waist: 0.97, hem: 0.86 }, bomber: { ease: 0.02, arm: 0.012, sleeve: 0.925, waist: 0.9 },
  uniform: { ease: 0.008, arm: 0.005, sleeve: 0.93, waist: 0.985 }, hivis: { ease: 0.012, arm: 0.006, sleeve: 0.93, waist: 0.97 },
  leather: { ease: 0.016, arm: 0.011, sleeve: 0.925, waist: 0.9, hem: 0.88 },
};
export function outfit(spec) {
  const t = TOP[spec.top.type] || TOP.tee;
  return { top: spec.top, legs: spec.legs, shoes: spec.shoes, skin: K(spec.skin), belt: spec.lead || spec.belt ? true : t.waist > 0.95, beltColor: spec.beltColor,
    waist: t.waist, hem: t.hem, sleeve: spec.sleeve ?? t.sleeve, ease: t.ease, armEase: t.arm, badge: spec.top.badge, glove: spec.gloves, under: spec.top.under };
}

// ---- the torso ----------------------------------------------------------------------------------------
export function torso(B, A, spec, o, Q, minY = 0) {
  const g = spec.build.girth, sh = spec.build.shoulder ?? 1, fem = !!spec.fem, lead = !!spec.lead, e = o.ease;
  const R = A.reg('torso'), n = Q.torso;
  // y, rx, rf, rb, zc, weights
  const T = [
    [0.86, 0.105, 0.07, 0.075, 0.005, { hips: 1 }], [0.92, 0.15, 0.088, 0.096, 0, { hips: 1 }], [0.99, 0.157, 0.09, 0.1, 0, { hips: 1 }],
    [1.07, 0.147, 0.087, 0.092, -0.004, { hips: 0.5, spine1: 0.5 }], [1.15, 0.142, 0.09, 0.09, -0.01, { spine1: 0.5, spine2: 0.5 }],
    [1.24, 0.156, 0.1, 0.092, -0.012, { spine2: 1 }], [1.33, 0.172, 0.106, 0.098, -0.016, { spine2: 0.35, spine3: 0.65 }],
    [1.405, 0.186, 0.098, 0.1, -0.02, { spine3: 1 }], [1.46, 0.172, 0.08, 0.088, -0.022, { spine3: 1 }], [1.50, 0.105, 0.06, 0.068, -0.02, { spine3: 0.6, neck: 0.4 }],
  ].filter((r, i) => (!Q.lo || (i !== 3 && i !== 1)) && r[0] >= minY);
  const rings = T.map(([y, rx, rf, rb, zc, w]) => {
    let kx = 1 + (g - 1) * (y < 1.3 ? 0.9 : 0.6), kf = 1 + (g - 1) * (y > 0.98 && y < 1.3 ? 1.7 : 0.8);
    if (fem) { if (y > 1.36) kx *= 0.9; else if (y > 1.1 && y < 1.2) kx *= 0.86; else if (y < 1.0) kx *= 1.05; if (y > 1.25 && y < 1.4) kf *= 1.1; }
    if (lead) { if (y > 1.36) { kx *= 1.06; kf *= 1.06; } else if (y > 1.05 && y < 1.25) kx *= 0.95; }
    if (y > 1.36) kx *= sh;
    const ee = y < 1.48 ? e : e * 0.5;
    return ring(0, y, zc, rx * kx + ee, rf * kf + ee, rb * kx + ee, w, 0.9);
  });
  const top = K(spec.top.color), lg = K(spec.legs.color);
  const colAt = (p) => (p[1] < o.waist - 0.01 ? lg : spec.top.type === 'tank' ? mul(top, 0.9) : top);
  // the top of the shoulder rides partly on the upper arm, so a raised arm does not tear it
  const wfn = (p, w) => { const ax = Math.abs(p[0]), k = clamp((ax - 0.12) / 0.07, 0, 1) * clamp((p[1] - 1.35) / 0.07, 0, 1) * 0.55; if (!k) return w; return { spine3: 1 - k, ['upperarm' + (p[0] > 0 ? 'L' : 'R')]: k }; };
  if (minY > 0) rings.unshift({ ...rings[0], c: [0, minY - 0.02, rings[0].c[2]], rx: rings[0].rx + 0.004, rf: rings[0].rf + 0.004, rb: rings[0].rb + 0.004 });
  B.loft(rings, { n, reg: R, col: colAt, capA: minY > 0 ? null : {}, wfn });
  // a coat, raincoat or parka goes on below the waist as a skirt; its lower part follows the thighs a little
  if (o.hem !== undefined && o.hem < 0.84) {
    const hem = o.hem, st = [[1.0, 0.162, 0.094, 0.104], [0.88, 0.17, 0.104, 0.112], ...(Q.lo ? [] : [[lerp(0.88, hem, 0.5), 0.18, 0.112, 0.12]]), [hem, 0.178, 0.114, 0.124]];
    const sr = st.map(([y, rx, rf, rb]) => ring(0, y, 0, rx * (1 + (g - 1) * 0.8) + e, rf * (1 + (g - 1)) + e, rb * (1 + (g - 1) * 0.8) + e, { hips: 1 }, 0.92));
    B.loft(sr, { n, reg: R, col: top, wfn: (p) => { const k = 0.55 * clamp((0.92 - p[1]) / 0.4, 0, 1); return k ? { hips: 1 - k, ['thigh' + (p[0] >= 0 ? 'L' : 'R')]: k } : { hips: 1 }; } });
  }
}

// ---- neck and head --------------------------------------------------------------------------------------
// The head is built at life size and then scaled up a little about the top of the neck (a slightly large head).
const HEAD = [   // y, rx, rf, rb, zc, e
  [1.548, 0.04, 0.045, 0.03, 0.022, 1], [1.566, 0.058, 0.074, 0.05, 0.012, 0.9], [1.6, 0.068, 0.087, 0.072, 0.004, 0.85], [1.64, 0.075, 0.09, 0.085, 0, 0.85],
  [1.68, 0.079, 0.088, 0.092, -0.004, 0.85], [1.718, 0.08, 0.091, 0.094, -0.006, 0.85], [1.762, 0.075, 0.074, 0.09, -0.01, 0.9], [1.803, 0.057, 0.05, 0.068, -0.014, 1], [1.826, 0.026, 0.02, 0.03, -0.016, 1],
];
export function headAt(y, jaw = 1) {   // the head's ring at a height (life size), interpolated
  let i = 0; while (i < HEAD.length - 2 && HEAD[i + 1][0] < y) i++;
  const a = HEAD[i], b = HEAD[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), r = a.map((v, k) => lerp(v, b[k], t));
  const jk = y < 1.62 ? lerp(1, jaw, clamp((1.62 - y) / 0.05, 0, 1)) : 1;
  return { y, rx: r[1] * jk, rf: r[2], rb: r[3], zc: r[4], e: r[5] };
}
const PIVOT = [0, 1.585, -0.005];
function head(B, A, spec, Q, HS) {
  const R = A.reg('head'), n = Q.head, jaw = spec.face?.jaw ?? 1, sk = K(spec.skin), v0 = B.P.length / 3;
  const scalp = spec.hair?.style === 'fade' || spec.hair?.style === 'buzz' || spec.hair?.style === 'short';
  const uOf = (a) => warpU(a, HEAD_WARP);
  const rings = HEAD.filter(([y], i) => !Q.lo || i !== 0).map(([y]) => { const h = headAt(y, jaw), up = scalp && y > 1.74 ? 0.004 : 0; return ring(0, y, h.zc, h.rx + up, h.rf + up, h.rb + up, { head: 1 }, h.e); });
  const hc = spec.hair ? K(spec.hair.color) : sk;
  B.loft(rings, { n, reg: R, uOf, col: (p) => (scalp && p[1] > 1.75 ? hc : sk), capA: {}, capB: {} });
  const uvH = (p) => { const h = headAt(clamp(p[1], 1.55, 1.82), jaw); return R.uv(clamp(uOf(Math.atan2(p[0], p[2] - h.zc)), 0.001, 0.999), R.t(p[1])); };
  const fz = (y) => { const h = headAt(y, jaw); return h.zc + h.rf; };
  // the nose: a five-point wedge
  const nk = spec.face?.nose ?? 1, f1 = fz(1.70), f2 = fz(1.645), f3 = fz(1.635);
  const T = [0, 1.698, f1 - 0.006], P = [0, 1.643, f2 + 0.017 * nk], L = [0.014 * nk, 1.633, f3 - 0.001], Rr = [-0.014 * nk, 1.633, f3 - 0.001], U = [0, 1.629, f3 + 0.009 * nk];
  B.mesh([T, P, L, Rr, U], [[0, 3, 1], [0, 1, 2], [3, 4, 1], [1, 4, 2]], { w: { head: 1 }, uvFn: uvH, col: sk, smooth: false });
  // ears: small blocks with the ear painted on
  for (const s of [-1, 1]) { const h = headAt(1.67, jaw); if (Q.lo) { const x = s * h.rx * 0.97, z = h.zc - 0.012; B.mesh([[x, 1.7, z + 0.004], [x, 1.638, z + 0.002], [s * (h.rx + 0.014), 1.676, z - 0.02], [x, 1.668, z - 0.03]], s > 0 ? [[0, 1, 2], [0, 2, 3], [1, 3, 2]] : [[0, 2, 1], [0, 3, 2], [1, 2, 3]], { w: { head: 1 }, uvFn: (p) => uvH([s * h.rx * 0.99, p[1], z]), col: sk, smooth: false }); continue; } B.box([s * (h.rx + 0.004), 1.668, h.zc - 0.014], [0.016, 0.056, 0.03], { w: { head: 1 }, uv: (p) => uvH([s * h.rx * 0.99, p[1], h.zc - 0.014]), col: sk, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s * 0.18) }); }
  // a robber's mask: a band standing just off the face (painted the same as the face under it)
  if (spec.mask) B.loft([1.66, 1.708].map((y) => { const h = headAt(y, jaw); return ring(0, y, h.zc, h.rx + 0.005, h.rf + 0.005, h.rb + 0.005, { head: 1 }, h.e); }), { n, reg: R, uOf, col: [0.01, 0.01, 0.012] });
  // glasses: the bar over each lens, the bridge and the arms back to the ears (the rims are painted)
  if (spec.glasses) {
    const sw = A.swatch([0.012, 0.012, 0.014]), w = { head: 1 }, z = fz(1.69) + 0.012, h = headAt(1.69, jaw);
    for (const s of [-1, 1]) { B.box([s * 0.03, 1.699, z - 0.002], [0.04, 0.006, 0.006], { w, uv: sw, col: [0.01, 0.01, 0.01] }); B.box([s * 0.03, 1.672, z - 0.004], [0.03, 0.003, 0.004], { w, uv: sw, col: [0.01, 0.01, 0.01] }); B.box([s * (h.rx + 0.004), 1.693, z - 0.06], [0.004, 0.005, 0.11], { w, uv: sw, col: [0.01, 0.01, 0.01] }); }
    B.box([0, 1.692, z], [0.022, 0.004, 0.004], { w, uv: sw, col: [0.01, 0.01, 0.01] });
  }
  hairShell(B, A, spec, Q, jaw);
  hat(B, A, spec, Q, jaw);
  // scale everything above the neck up about the top of the neck
  B.each(v0, (p) => { p.x = PIVOT[0] + (p.x - PIVOT[0]) * HS; p.y = PIVOT[1] + (p.y - PIVOT[1]) * HS; p.z = PIVOT[2] + (p.z - PIVOT[2]) * HS; });
}
function neck(B, A, spec, Q) {
  const R = A.reg('head'), sk = K(spec.skin), g = spec.build.girth;
  const r = (y, rad, w) => ring(0, y, -0.012, rad * (0.85 + 0.15 * g), rad * 1.02 * (0.85 + 0.15 * g), rad * 0.98, w, 1);
  B.loft([r(1.455, 0.066, { spine3: 1 }), r(1.52, 0.06, { neck: 1 }), r(1.59, 0.056, { head: 0.6, neck: 0.4 })], { n: Q.neck, reg: R, col: mul(sk, 0.85) });
}
function hairShell(B, A, spec, Q, jaw) {
  const st = spec.hair?.style; if (!st || !(st === 'medium' || st === 'long' || st === 'swept')) return;
  if (spec.headwear && spec.headwear !== 'peaked') return;
  const R = A.reg('hair'), hc = K(spec.hair.color), n = Q.head, swept = st === 'swept', line = swept ? 1.758 : 1.745;
  const ys = Q.lo ? [1.6, 1.68, 1.76, 1.805, 1.828] : [1.6, 1.64, 1.68, 1.72, 1.76, 1.8, 1.828];
  const rs = ys.map((y) => {
    const h = headAt(Math.min(y, 1.826), jaw), o = swept ? (y > 1.75 ? 0.016 : 0.007) : 0.012, front = y > line ? h.rf + o + (swept && y < 1.79 ? 0.012 : 0) : h.rf - 0.022;
    return ring(0, y + (swept && y > 1.79 ? 0.018 : 0), h.zc - (swept ? 0.004 : 0), h.rx + o, front, h.rb + o + (swept ? 0.004 : 0), { head: 1 }, h.e);
  });
  if (st === 'long') rs.unshift(ring(0, 1.43, -0.06, 0.085, 0.02, 0.06, { spine3: 0.7, neck: 0.3 }, 0.9), ...(Q.lo ? [] : [ring(0, 1.52, -0.05, 0.09, 0.03, 0.075, { neck: 0.6, head: 0.4 }, 0.9)]), ring(0, 1.58, -0.03, 0.092, 0.03, 0.085, { head: 1 }, 0.9));
  B.loft(rs, { n: Q.lo ? 7 : n, reg: R, col: hc, capB: {} });
}
function hat(B, A, spec, Q, jaw) {
  const hw = spec.headwear; if (!hw) return;
  const R = A.reg('hat'), c = K(spec.hatColor ?? spec.top?.color ?? 0x222222), n = Q.head, w = { head: 1 };
  const hr = (y, o, oy = 0, w2 = w) => { const h = headAt(Math.min(y, 1.826), jaw); return ring(0, y + oy, h.zc, h.rx + o, h.rf + o, h.rb + o, w2, h.e); };
  if (hw === 'beanie') B.loft([hr(1.695, 0.016), hr(1.732, 0.016), hr(1.736, 0.01), hr(1.78, 0.012), hr(1.815, 0.012, 0.012), { ...hr(1.826, 0.006, 0.03), rx: 0.03, rf: 0.026, rb: 0.03 }], { n, reg: R, col: c, capB: {} });
  if (hw === 'cap') {
    B.loft([hr(1.735, 0.009), hr(1.78, 0.01), hr(1.81, 0.008, 0.008), { ...hr(1.826, 0.005, 0.016), rx: 0.03, rf: 0.026, rb: 0.03 }], { n, reg: R, col: c, capB: {} });
    const h = headAt(1.74, jaw); B.box([0, 1.738, h.zc + h.rf + 0.045], [0.15, 0.012, 0.1], { w, uv: A.swatch(c, 0.8), col: c, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.12) });
  }
  if (hw === 'hardhat') {
    B.loft([hr(1.725, 0.026), hr(1.77, 0.028), hr(1.81, 0.022, 0.012), { ...hr(1.826, 0.01, 0.03), rx: 0.03, rf: 0.03, rb: 0.03 }], { n, reg: R, col: c, capB: {} });
    B.loft([hr(1.72, 0.022), hr(1.725, 0.06)], { n, reg: R, col: mul(c, 0.8), tOf: () => R.t(1.73) });
  }
  if (hw === 'peaked') {
    B.loft([hr(1.725, 0.01), hr(1.785, 0.012), { ...hr(1.785, 0.03), c: [0, 1.8, -0.02] }, { ...hr(1.785, 0.034), c: [0, 1.835, -0.025] }], { n, reg: R, col: c, capB: {} });
    const h = headAt(1.74, jaw); B.box([0, 1.735, h.zc + h.rf + 0.035], [0.15, 0.01, 0.07], { w, uv: A.swatch([0.01, 0.01, 0.012]), col: [0.01, 0.01, 0.012], q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), 0.32) });
  }
  if (hw === 'hood') {
    const ww = (y) => (y < 1.55 ? { spine3: 0.6, neck: 0.4 } : { head: 1 });
    const rs = [ring(0, 1.47, -0.035, 0.15, 0.06, 0.12, ww(1.47), 0.9), ring(0, 1.56, -0.025, 0.112, 0.1, 0.115, ww(1.56), 0.9), hr(1.64, 0.026), hr(1.72, 0.026), hr(1.78, 0.024), { ...hr(1.81, 0.02, 0.014), w }, { ...hr(1.826, 0.01, 0.03), rx: 0.04, rf: 0.035, rb: 0.05 }];
    // the face opening: no faces across the front between the chin and the brow
    B.loft(rs, { n, reg: R, col: c, capB: {}, skip: (k, i) => k >= 1 && k <= 3 && Math.abs(i / n - 0.5) < 0.17 });
  }
}

// ---- arms and hands ---------------------------------------------------------------------------------------
const ARM_J = [[0.19, 1.445, -0.02], [0.212, 1.155, -0.025], [0.228, 0.895, 0]];
const armAt = (y) => { const [a, b, c] = ARM_J; if (y >= b[1]) { const t = (a[1] - y) / (a[1] - b[1]); return [lerp(a[0], b[0], t), lerp(a[2], b[2], t)]; } const t = (b[1] - y) / (b[1] - c[1]); return [lerp(b[0], c[0], t), lerp(b[2], c[2], t)]; };
export function arm(B, A, spec, o, Q, s, sleeveOnly = false) {
  const n = s > 0 ? 'L' : 'R', U = 'upperarm' + n, F = 'forearm' + n, H = 'hand' + n, R = A.reg('arm'), lead = !!spec.lead, e = o.armEase, g = (0.85 + 0.15 * spec.build.girth) * (lead ? 1.08 : 1.14);
  const rows = lead
    ? [[1.478, 0.03, { [U]: 1 }], [1.455, 0.05, { [U]: 1 }], [1.43, 0.06, { [U]: 1 }], [1.36, 0.058, { [U]: 1 }], [1.28, 0.05, { [U]: 1 }], [1.2, 0.045, { [U]: 0.8, [F]: 0.2 }], [1.16, 0.043, { [U]: 0.5, [F]: 0.5 }], [1.122, 0.044, { [U]: 0.2, [F]: 0.8 }], [1.06, 0.047, { [F]: 1 }], [0.98, 0.038, { [F]: 1 }], [0.918, 0.031, { [F]: 0.85, [H]: 0.15 }], [0.888, 0.024, { [F]: 0.5, [H]: 0.5 }]]
    : [[1.472, 0.032, { [U]: 1 }], [1.448, 0.05, { [U]: 1 }], ...(Q.lo ? [] : [[1.39, 0.052, { [U]: 1 }]]), [1.27, 0.046, { [U]: 1 }], [1.19, 0.043, { [U]: 0.75, [F]: 0.25 }], [1.155, 0.042, { [U]: 0.5, [F]: 0.5 }], [1.12, 0.042, { [U]: 0.25, [F]: 0.75 }], [1.02, 0.04, { [F]: 1 }], [0.9, 0.028, { [F]: 0.6, [H]: 0.4 }]];
  const sk = o.skin, cl = K(spec.top.color);
  if (sleeveOnly) { const i = rows.findIndex((r) => r[0] < o.sleeve); rows.splice(i, rows.length - i, [o.sleeve - 0.004, rows[i][1] + 0.004, rows[i][2]]); }
  const rings = rows.map(([y, r, w]) => { const [x, z] = armAt(y), sleeve = y > o.sleeve - 0.01 ? e : 0, rr = r * g + sleeve + (sleeve && y < o.sleeve + 0.05 && o.sleeve < 1.1 ? 0.005 : 0); return ring(s * x, y, z, rr, rr * (lead && y > 1.3 && y < 1.4 ? 1.08 : 1), rr, w, 1); });
  B.loft(rings, { n: Q.arm, reg: R, mirror: s < 0, col: (p) => (p[1] > o.sleeve ? cl : sk), capA: {} });
}
// A mitten: the four fingers as one block in three segments (curled like the middle finger), a separate thumb.
// Canonical right hand (fingers.js): origin at the wrist, fingers along -Y, palm toward +X, thumb toward +Z.
// lead: skinned to the finger bones, straight (the animation curls it); otherwise posed now and rigid to the hand.
export function mitten(B, A, { side: s, pose = 'relaxed', lead = false, color, origin, Q, bone }) {
  const n = s > 0 ? 'L' : 'R', H = bone || 'hand' + n, R = A.reg('hand'), P = POSES[pose] || POSES.relaxed, org = origin;
  const T = (x, y, z) => [org[0] - x * s, org[1] + y, org[2] + z], V = (v) => [-v[0] * s, v[1], v[2]];
  const W = 1.16, ns = Q.hand;
  const uZ = (a) => 0.5 + Math.sign(a) * 0.25 * (1 - Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.7));
  // palm: from the wrist to the knuckles
  const pr = (y, rx, rz, t, w) => ({ c: T(0.001, y, 0.002), rx: rx * W, rf: rz * W, rb: rz * W * 0.95, e: 0.6, w, t, ax: V([1, 0, 0]), az: [0, 0, 1] });
  const fw = (k) => (lead ? { [fingerBoneName(n, 1, k)]: 1 } : { [H]: 1 });
  B.loft([pr(0.034, 0.017, 0.024, 0.0, { [H]: 1 }), ...(Q.lo ? [] : [pr(0.008, 0.019, 0.027, 0.04, { [H]: 1 })]), ...(Q.lo ? [] : [pr(-0.035, 0.021, 0.036, 0.25, { [H]: 1 })]), pr(-0.08, 0.019, 0.041, 0.48, { [H]: 1 }), pr(-0.108, 0.0155, 0.039, 0.56, lead ? { [H]: 0.4, [fingerBoneName(n, 1, 0)]: 0.6 } : { [H]: 1 })],
    { n: ns, reg: R, uOf: uZ, col: color, capA: {} });
  // the finger block: joints along the middle finger, each segment turned by that finger's curl
  const curl = lead ? [0, 0, 0] : P.f[1], base = [0, -0.094, 0.002], len = FLEN[1].map((l) => l * 1.06);
  let th = 0; const J = [base.slice()], dirs = [];
  for (let k = 0; k < 3; k++) { th += curl[k] * D; const d = [Math.sin(th), -Math.cos(th), 0]; dirs.push(d); const p = J[k]; J.push([p[0] + d[0] * len[k], p[1] + d[1] * len[k], p[2]]); }
  const fr = [];
  const fring = (p, d, th2, ft, ff, t, w) => ({ c: T(p[0] + d[0] * 0, p[1], p[2]), rx: ft * W, rf: ff * W, rb: ff * W * 0.95, e: 0.6, w, t, ax: V([Math.cos(th2), Math.sin(th2), 0]), az: [0, 0, 1] });
  let a0 = 0;
  for (let k = 0; k < 3; k++) {
    const a1 = a0 + curl[k] * D, mid = [(J[k][0] + J[k + 1][0]) / 2, (J[k][1] + J[k + 1][1]) / 2, J[k][2]];
    if (!Q.lo || k !== 2) fr.push(fring(J[k], dirs[k], (a0 + a1) / 2, 0.0155 - k * 0.0012, 0.04 - k * 0.002, 0.56 + k * 0.14, k === 0 ? fw(0) : lead ? { [fingerBoneName(n, 1, k - 1)]: 0.5, [fingerBoneName(n, 1, k)]: 0.5 } : { [H]: 1 }));
    if (!Q.lo || k === 1) fr.push(fring(mid, dirs[k], a1, 0.0145 - k * 0.0012, 0.04 - k * 0.002, 0.63 + k * 0.14, fw(k)));
    a0 = a1;
  }
  const tip = J[3], dl = dirs[2];
  fr.push(fring(tip, dl, a0, 0.012, 0.036, 0.97, fw(2)));
  B.loft(fr, { n: ns, reg: R, uOf: uZ, col: color, capB: { p: T(tip[0] + dl[0] * 0.008, tip[1] + dl[1] * 0.008, tip[2]), uv: R.uv(0.5, 1) } });
  // the thumb: three segments from the heel of the hand
  const td = new THREE.Vector3(...(lead ? TDIR : P.td)).normalize(), tb = new THREE.Vector3(...TBASE), tl = TLEN.map((l) => l * 0.86);
  const ta = new THREE.Vector3().crossVectors(td, new THREE.Vector3(1, 0, 0)).normalize(), tz = new THREE.Vector3().crossVectors(ta, td).normalize();
  const tw = (k) => (lead ? { [fingerBoneName(n, 4, k)]: 1 } : { [H]: 1 }), tr = [];
  const tcurl = lead ? [0, 0, 0] : P.tc;
  let p = tb.clone(), d = td.clone(); const q = new THREE.Quaternion();
  for (let k = 0; k < 3; k++) {
    const r = (0.0145 - k * 0.0012) * W;
    if (!Q.lo || k !== 1) tr.push({ c: T(p.x, p.y, p.z), rx: r, rf: r * 0.9, rb: r * 0.9, e: 0.8, w: tw(k), t: 0.18 + k * 0.08, ax: V(ta.toArray()), az: V(tz.toArray()) });
    d.applyQuaternion(q.setFromAxisAngle(ta, tcurl[k] * D * 0.7)); p = p.clone().addScaledVector(d, tl[k]);
  }
  tr.push({ c: T(p.x, p.y, p.z), rx: 0.009 * W, rf: 0.008 * W, rb: 0.008 * W, e: 0.8, w: tw(2), t: 0.42, ax: V(ta.toArray()), az: V(tz.toArray()) });
  B.loft(tr, { n: Math.max(4, ns - 1), reg: R, col: color, uOf: () => 0.25, capB: { p: T(p.x + d.x * 0.008, p.y + d.y * 0.008, p.z + d.z * 0.008), uv: R.uv(0.6, 0.45) } });
}

// ---- legs and shoes -------------------------------------------------------------------------------------
const LEG_J = [[0.092, 0.93, 0], [0.098, 0.5, 0.004], [0.1, 0.085, -0.012]];
const legAt = (y) => { const [a, b, c] = LEG_J; if (y >= b[1]) { const t = (a[1] - y) / (a[1] - b[1]); return [lerp(a[0], b[0], t), lerp(a[2], b[2], t)]; } const t = (b[1] - y) / (b[1] - c[1]); return [lerp(b[0], c[0], t), lerp(b[2], c[2], t)]; };
function leg(B, A, spec, o, Q, s) {
  const n = s > 0 ? 'L' : 'R', TH = 'thigh' + n, SH = 'shin' + n, FT = 'foot' + n, R = A.reg('leg'), g = (0.8 + 0.2 * spec.build.girth) * 1.07, loose = spec.legs.type === 'jeans' ? 0.004 : 0.007, fem = spec.fem ? -0.004 : 0;
  const rows = [[0.995, 0.08, 0.085, 0.09, { hips: 0.5, [TH]: 0.5 }], [0.9, 0.083, 0.083, 0.092, { [TH]: 1 }], [0.75, 0.073, 0.072, 0.08, { [TH]: 1 }], [0.6, 0.061, 0.062, 0.064, { [TH]: 1 }],
    [0.535, 0.056, 0.056, 0.056, { [TH]: 0.75, [SH]: 0.25 }], [0.5, 0.055, 0.057, 0.054, { [TH]: 0.5, [SH]: 0.5 }], [0.462, 0.054, 0.054, 0.056, { [TH]: 0.2, [SH]: 0.8 }],
    [0.36, 0.055, 0.05, 0.064, { [SH]: 1 }], [0.22, 0.046, 0.044, 0.05, { [SH]: 1 }], [0.12, 0.044, 0.044, 0.046, { [SH]: 0.85, [FT]: 0.15 }], [0.07, 0.05, 0.056, 0.05, { [SH]: 0.7, [FT]: 0.3 }]]
    .filter((r, i) => !Q.lo || (i !== 2 && i !== 3 && i !== 8));
  const rings = rows.map(([y, rx, rf, rb, w]) => { const [x, z] = legAt(y), k = g * (y > 0.7 ? 1 : 0.92 + 0.08 * g); return ring(s * x, y, z, rx * k + loose + fem, rf * k + loose + fem, rb * k + loose + fem, w, 0.95); });
  B.loft(rings, { n: Q.leg, reg: R, mirror: s < 0, col: K(spec.legs.color), capA: {} });
}
function shoe(B, A, spec, Q, s) {
  const n = s > 0 ? 'L' : 'R', FT = 'foot' + n, TO = 'toe' + n, R = A.reg('shoe'), boot = spec.shoes.type === 'boot', c = K(spec.shoes.color), x = s * 0.1;
  const rows = [[-0.095, 0.058, 0.038, 0.045, 0.053, { [FT]: 1 }], [-0.07, 0.06, 0.046, 0.054, 0.06, { [FT]: 1 }], [0.0, 0.056, 0.05, boot ? 0.07 : 0.048, 0.056, { [FT]: 1 }],
    [0.075, 0.04, 0.053, 0.036, 0.04, { [FT]: 0.5, [TO]: 0.5 }], [0.145, 0.032, 0.048, 0.026, 0.032, { [TO]: 1 }], [0.18, 0.03, 0.036, 0.018, 0.03, { [TO]: 1 }]];
  if (Q.lo) rows.splice(1, 1);
  if (boot) rows.splice(1, 0, [-0.08, 0.1, 0.044, 0.05, 0.1, { [FT]: 1 }]);
  const rings = rows.map(([z, cy, rx, rt, rbt, w]) => ({ c: [x + s * (z > 0.05 ? 0.004 : 0), cy, z - 0.012], rx: rx * (boot ? 1.06 : 1), rf: rt, rb: rbt, e: 0.72, w }));
  B.loft(rings, { n: Q.shoe, reg: R, ax: [1, 0, 0], az: [0, 1, 0], mirror: s < 0, col: c, tOf: (p) => R.t(p[2]), capA: {}, capB: {} });
}

// ---- worn over the clothes, carried ---------------------------------------------------------------------
function extras(B, A, spec, o) {
  const q = (ax, a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(...ax), a);
  if (spec.belt === 'duty') { // a black duty belt with a holster, cuffs and a radio
    const R = A.reg('torso'), bk = [0.012, 0.012, 0.013], sw = A.swatch(bk), w = { hips: 0.6, spine1: 0.4 };
    B.loft([0.965, 1.015].map((y) => ring(0, y, 0, 0.162 + o.ease, 0.098 + o.ease, 0.105 + o.ease, w, 0.9)), { n: 10, reg: R, col: bk, uOf: () => 0.03, tOf: () => R.t(0.99) });
    B.box([-0.17, 0.92, 0.0], [0.05, 0.16, 0.08], { w: { hips: 1 }, uv: sw, col: bk, q: q([0, 0, 1], -0.1) });
    B.box([0.16, 0.98, -0.06], [0.04, 0.06, 0.08], { w: { hips: 1 }, uv: sw, col: bk });
    B.box([-0.12, 1.41, 0.09], [0.035, 0.05, 0.02], { w: { spine3: 1 }, uv: sw, col: bk });   // radio on the chest
  }
  if (spec.pack) { const c = K(spec.pack.color), k = spec.pack.size ?? 1, sw = A.swatch(c), w = { spine2: 0.5, spine3: 0.5 }, z = -0.1 - o.ease - 0.07 * k;
    B.box([0, 1.25, z], [0.29 * k, 0.36 * k, 0.13 * k], { w, uv: sw, col: c, q: q([1, 0, 0], -0.08) }); B.box([0, 1.15, z - 0.07 * k], [0.22 * k, 0.13 * k, 0.04], { w, uv: A.swatch(c, 0.8), col: mul(c, 0.8) });
    for (const s of [-1, 1]) B.box([s * 0.085, 1.43, -0.005], [0.04, 0.012, 0.21], { w: { spine3: 1 }, uv: A.swatch(c, 0.7), col: mul(c, 0.7), q: q([1, 0, 0], 0.15) }); }
  if (spec.scarf) { const c = K(spec.scarf), sw = A.swatch(c), R = A.reg('torso'), w = { spine3: 0.5, neck: 0.5 };
    B.loft([ring(0, 1.46, -0.012, 0.1, 0.1, 0.095, w), ring(0, 1.535, -0.012, 0.085, 0.09, 0.08, w)], { n: 8, reg: R, col: c, uOf: () => 0.03, tOf: () => R.t(1.0) });
    B.box([0.04, 1.33, 0.11 + o.ease], [0.07, 0.22, 0.02], { w: { spine3: 1 }, uv: sw, col: mul(c, 0.9), q: q([0, 0, 1], 0.08) }); }
  const c = spec.carry; if (!c) return;
  const s = c.side === 'R' ? -1 : 1, H = 'hand' + (s > 0 ? 'L' : 'R'), w = { [H]: 1 }, hx = 0.238 * s, hy = 0.815, cc = K(c.color ?? 0x15161a), sw = A.swatch(cc), swd = A.swatch(cc, 0.7);
  if (c.type === 'bag') { B.box([hx + 0.02 * s, hy - 0.27, 0], [0.11, 0.33, 0.27], { w, uv: sw, col: cc }); B.box([hx + 0.012 * s, hy - 0.06, 0], [0.012, 0.13, 0.12], { w, uv: swd, col: mul(cc, 0.7) }); }
  else if (c.type === 'case') { B.box([hx + 0.01 * s, hy - 0.2, 0.01], [0.085, 0.29, 0.4], { w, uv: sw, col: cc }); B.box([hx + 0.01 * s, hy - 0.035, 0.01], [0.022, 0.05, 0.13], { w, uv: A.swatch([0.02, 0.02, 0.02]), col: [0.02, 0.02, 0.02] }); B.box([hx + 0.056 * s, hy - 0.09, 0.01], [0.006, 0.03, 0.05], { w, uv: A.swatch([0.45, 0.38, 0.18]), col: [0.45, 0.38, 0.18] }); }
  else if (c.type === 'duffel') { const R = A.reg('extra'); B.loft([-0.3, -0.2, 0.2, 0.3].map((z, i) => ({ c: [hx + 0.03 * s, hy - 0.3, z], rx: i % 3 ? 0.12 : 0.08, rf: i % 3 ? 0.13 : 0.09, rb: i % 3 ? 0.13 : 0.09, e: 0.85, w })), { n: 6, reg: R, ax: [1, 0, 0], az: [0, 1, 0], col: cc, uOf: () => 0.9, tOf: () => 0.9, capA: {}, capB: {} }); }
  else if (c.type === 'umbrella') { const d = new THREE.Vector3(0.05 * s, -1, 0.12).normalize(), qq = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); B.box([hx + d.x * 0.33, hy + 0.03 + d.y * 0.33, d.z * 0.33], [0.04, 0.7, 0.04], { w, uv: sw, col: cc, q: qq }); B.box([hx, hy + 0.08, 0], [0.025, 0.14, 0.025], { w, uv: A.swatch([0.1, 0.06, 0.03]), col: [0.1, 0.06, 0.03] }); }
  else if (c.type === 'umbrella_open') {
    // the canopy is rigid to the chest (anim.js brings the hand to the handle at UMB): eight flat panels, a darker underside
    const V3 = THREE.Vector3, uw = { spine3: 1 }, G0 = new V3(s * UMB.x, UMB.y, UMB.z), dir = new V3(-s * 0.08, 1, -0.13).normalize(), apex = G0.clone().addScaledVector(dir, 0.76);
    const e1 = new V3(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), e2 = new V3().crossVectors(dir, e1).normalize(), N = 8, pts = [apex.toArray()];
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pts.push(apex.clone().addScaledVector(dir, -0.07).addScaledVector(e1, Math.cos(a) * 0.3).addScaledVector(e2, Math.sin(a) * 0.3).toArray()); }
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pts.push(apex.clone().addScaledVector(dir, -0.2).addScaledVector(e1, Math.cos(a) * 0.56).addScaledVector(e2, Math.sin(a) * 0.56).toArray()); }
    const top = [], under = [];
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, m0 = 1 + i, m1 = 1 + j, r0 = 1 + N + i, r1 = 1 + N + j; top.push([0, m1, m0], [m0, m1, r1], [m0, r1, r0]); under.push([0, m0, m1], [m0, r1, m1], [m0, r0, r1]); }
    const lit = c.stripe ? [sw, swd] : [sw, A.swatch(cc, 0.86)];
    for (let i = 0; i < N; i++) B.mesh(pts, top.slice(i * 3, i * 3 + 3), { w: uw, uvFn: () => lit[i % 2], col: cc, smooth: false });
    const fan = []; for (let i = 0; i < N; i++) fan.push([0, 1 + N + i, 1 + N + (i + 1) % N]);
    B.mesh(pts, fan, { w: uw, uvFn: () => A.swatch(cc, 0.3), col: mul(cc, 0.3), smooth: false });
    const mid = G0.clone().addScaledVector(dir, 0.38);
    B.box(mid.toArray(), [0.012, 0.8, 0.012], { w: uw, uv: A.swatch([0.3, 0.3, 0.3]), col: [0.3, 0.3, 0.3], q: new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir) });
    B.box(G0.clone().addScaledVector(dir, -0.05).toArray(), [0.024, 0.12, 0.024], { w: uw, uv: A.swatch([0.1, 0.06, 0.03]), col: [0.1, 0.06, 0.03], q: new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), dir) });
  }
}

// ---- a whole person ----------------------------------------------------------------------------------------
export const QUALITY = { lead: { torso: 14, head: 16, neck: 10, arm: 10, leg: 10, hand: 6, shoe: 10 }, ped: { torso: 10, head: 10, neck: 6, arm: 6, leg: 6, hand: 4, shoe: 5, lo: true } };
QUALITY.hero = QUALITY.ped;
export function paintPerson(A, spec, o) {
  const f = { skin: o.skin, hair: spec.hair ? K(spec.hair.color) : null, eyes: K(spec.eyes ?? 0x2c1c12), style: spec.hair?.style, beard: spec.face?.beard, stubble: spec.face?.stubble || 0, fem: spec.fem, age: spec.hair?.style === 'balding' || spec.age, brow: spec.face?.brow, mask: spec.mask, glasses: spec.glasses, smile: spec.face?.smile };
  if (spec.headwear === 'beanie' || spec.headwear === 'hood' || spec.headwear === 'hardhat') f.style = spec.hair?.style === 'long' ? 'long' : 'buzz';
  paintHead(A.reg('head'), f);
  if (spec.hair && (spec.hair.style === 'medium' || spec.hair.style === 'long' || spec.hair.style === 'swept')) paintHair(A.reg('hair'), { hair: f.hair, swept: spec.hair.style === 'swept' });
  if (spec.headwear) paintHat(A.reg('hat'), spec);
  A.setSpan('torso', 1.56, Math.min(0.84, (o.hem ?? 0.84) - 0.02));
  paintTorso(A.reg('torso'), o); paintArm(A.reg('arm'), o); paintLeg(A.reg('leg'), o); paintHand(A.reg('hand'), o); paintShoe(A.reg('shoe'), o);
}
// -> { geometry, atlas, tris }
export function buildPerson(spec, opts = {}) {
  spec = { ...spec, fem: spec.fem ?? (spec.face?.jaw ?? 1) < 0.8 };
  const Q = QUALITY[opts.quality || (spec.lead ? 'lead' : 'ped')], A = new Atlas(opts.tex || (spec.lead ? 256 : 128), 1), B = new RB(BONE_INDEX), o = outfit(spec);
  paintPerson(A, spec, o);
  torso(B, A, spec, o, Q); neck(B, A, spec, Q);
  head(B, A, spec, Q, spec.headScale ?? (spec.lead ? 1.09 : 1.14));
  for (const s of [1, -1]) {
    arm(B, A, spec, o, Q, s); leg(B, A, spec, o, Q, s); shoe(B, A, spec, Q, s);
    const n = s > 0 ? 'L' : 'R';
    mitten(B, A, { side: s, pose: spec['hand' + n] || 'relaxed', lead: !!spec.lead, color: spec.gloves ? K(spec.gloves) : o.skin, origin: [0.228 * s, 0.895, 0], Q });
  }
  extras(B, A, spec, o);
  const { geometry, tris } = B.build(true);
  return { geometry, atlas: A, tris };
}
