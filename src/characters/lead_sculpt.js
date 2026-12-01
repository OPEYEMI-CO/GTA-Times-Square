// The lead's anatomy as implicit solids. Two sculpts: the trunk (torso, neck, head) in character space, and the
// left arm with its hand in the skeleton's rest pose. The arm is joined to the trunk lifted BETA further out than the
// skeleton rests it, so the armpit is an open fold when the surface is meshed; vertices are then carried back to
// the rest pose by undoing the skinning (toBind). The right side is the mirror image.
import { Sculpt, profile, placer, smin, sstep } from './sdf.js';
import { fingerChains, fingerBoneName } from './fingers.js';

export const SH = [0.19, 1.445, -0.02], EL = [0.212, 1.155, -0.025], WR = [0.228, 0.895, 0];
export const BETA = 13 * Math.PI / 180;
const CB = Math.cos(BETA), SB = Math.sin(BETA);
export function toArm(x, y, z, out) { const dx = x - SH[0], dy = y - SH[1]; out[0] = SH[0] + CB * dx + SB * dy; out[1] = SH[1] - SB * dx + CB * dy; out[2] = z; return out; }
export const EYE = [0.0325, 1.6765, 0.0705], EYE_R = 0.0122;

// ---- trunk and head ----------------------------------------------------------------------------
export const TORSO = [ // [y, half-width, front, back, centre z]
  [0.9, 0.168, 0.1, 0.118, 0], [0.96, 0.165, 0.1, 0.115, -0.001], [1.02, 0.154, 0.099, 0.102, -0.003], [1.08, 0.146, 0.098, 0.092, -0.006],
  [1.14, 0.147, 0.1, 0.092, -0.009], [1.2, 0.153, 0.104, 0.097, -0.013], [1.26, 0.16, 0.107, 0.103, -0.016], [1.32, 0.164, 0.106, 0.108, -0.018],
  [1.38, 0.16, 0.098, 0.108, -0.018], [1.42, 0.146, 0.088, 0.102, -0.018], [1.45, 0.122, 0.076, 0.092, -0.018], [1.475, 0.092, 0.064, 0.08, -0.018], [1.5, 0.066, 0.056, 0.068, -0.016],
];
function eyeGap(x, y, z) { // negative in the opening between the lids (left eye)
  const u = x - EYE[0], v = y - EYE[1] - 0.07 * u, hw = 0.0147, t = u / hw, s = Math.max(0, 1 - t * t);
  const o = Math.max(v - 0.0049 * Math.pow(s, 0.7), -0.004 * Math.pow(s, 0.8) - v);
  return Math.max(o * 0.9, EYE[2] + 0.0035 - z, Math.abs(u) - hw);
}
function makeTrunk() {
  const T = new Sculpt({ mid: 0.05, kMid: 0.012 });
  T.fn(profile(TORSO, 2.25), [0, 1.2, 0], 0.6, 0);
  // neck and its muscles
  T.cap([0, 1.47, -0.027], [0, 1.6, -0.014], 0.056, 0.054, 0.035);
  T.cap([0.03, 1.5, -0.066], [0.031, 1.615, -0.052], 0.025, 0.023, 0.02).km = 0.014;              // the two columns at the nape
  T.chain([[0.064, 1.618, -0.03], [0.045, 1.54, 0.01], [0.02, 1.468, 0.047]], [0.011, 0.0105, 0.0095], 0.022);   // sternomastoid
  T.ell([0, 1.535, 0.038], [0.014, 0.02, 0.014], 0.016);                                           // larynx
  T.ell([0, 1.494, -0.079], [0.015, 0.012, 0.012], 0.014);                                         // seventh cervical vertebra
  // shoulder girdle
  T.chain([[0.03, 1.535, -0.05], [0.085, 1.48, -0.044], [0.155, 1.456, -0.034]], [0.028, 0.027, 0.02], 0.03);       // upper trapezius: the slope from neck to shoulder
  T.chain([[0.02, 1.452, 0.06], [0.09, 1.462, 0.046], [0.168, 1.47, -0.012]], [0.0105, 0.0095, 0.0105], 0.011);    // collarbone
  T.ell([0.172, 1.468, -0.018], [0.02, 0.012, 0.024], 0.014);                                      // acromion
  T.cap([0.045, 1.468, -0.008], [0.152, 1.45, -0.012], 0.03, 0.027, 0.016);                        // the mass of the shoulder girdle under them (no hollow inside)
  // chest
  T.ell([0.08, 1.33, 0.07], [0.082, 0.06, 0.034], 0.024, [0, -0.3, 0.3]).km = 0.008;               // pectoral
  T.cap([0.11, 1.365, 0.066], [0.165, 1.405, 0.026], 0.03, 0.022, 0.022);                          // its tail running under the deltoid
  T.ell([0.085, 1.425, 0.042], [0.064, 0.038, 0.031], 0.024);                                      // its upper part, below the collarbone
  T.chain([[0.036, 1.04, 0.062], [0.04, 1.14, 0.068], [0.042, 1.25, 0.068]], [0.03, 0.031, 0.03], 0.03).P.at(-1).km = 0.006;   // abdominal wall
  // back
  T.ell([0.062, 1.41, -0.1], [0.07, 0.085, 0.022], 0.03, [0.1, 0.25, 0]).km = 0.01;                // middle trapezius
  T.ell([0.098, 1.345, -0.108], [0.06, 0.074, 0.024], 0.026, [0, 0.3, -0.15]);                     // shoulder blade and the muscle over it
  T.ell([0.1, 1.395, -0.08], [0.064, 0.078, 0.032], 0.022);                                        // the ribs' back wall under the blade
  T.cap([0.055, 1.408, -0.116], [0.158, 1.455, -0.058], 0.012, 0.012, 0.02);                       // spine of the shoulder blade
  T.ell([0.088, 1.278, -0.112], [0.022, 0.024, 0.016], 0.02);                                      // its lower corner
  T.ell([0.126, 1.26, -0.06], [0.05, 0.13, 0.058], 0.03, [0, 0, -0.16]);                           // latissimus
  T.cap([0.104, 1.3, -0.1], [0.166, 1.39, -0.05], 0.025, 0.022, 0.02);                             // teres: the back wall of the armpit
  T.chain([[0.034, 1.0, -0.082], [0.036, 1.2, -0.092], [0.036, 1.35, -0.106]], [0.026, 0.026, 0.02], 0.026);   // the columns either side of the spine
  for (const p of T.P.slice(-2)) p.km = 0.01;
  // ---- head ----
  T.ell([0, 1.705, -0.008], [0.0775, 0.097, 0.1], 0.03);                                           // cranium
  T.ell([0, 1.722, 0.044], [0.064, 0.05, 0.046], 0.03);                                            // forehead
  T.ell([0, 1.64, 0.04], [0.055, 0.056, 0.05], 0.03);                                              // middle of the face
  T.ell([0, 1.588, 0.03], [0.04, 0.023, 0.044], 0.022);                                            // floor of the mouth
  T.ell([0, 1.579, 0.067], [0.027, 0.019, 0.021], 0.02);                                           // chin
  T.cap([0.02, 1.576, 0.064], [0.049, 1.596, 0.002], 0.0155, 0.013, 0.02);                         // body of the jaw
  T.cap([0.05, 1.597, 0.0], [0.06, 1.655, -0.01], 0.013, 0.0115, 0.02);                            // its upright part
  T.ell([0.053, 1.624, 0.012], [0.0105, 0.028, 0.02], 0.02);                                       // chewing muscle
  T.ell([0.05, 1.654, 0.05], [0.0215, 0.0135, 0.024], 0.02, [0, -0.5, 0]);                         // cheekbone
  T.ell([0.036, 1.628, 0.06], [0.021, 0.026, 0.02], 0.026);                                        // cheek
  T.cap([0.012, 1.7, 0.086], [0.052, 1.7025, 0.066], 0.0115, 0.009, 0.016);                        // brow ridge
  T.ell([0, 1.7, 0.087], [0.015, 0.011, 0.009], 0.014);
  // muzzle and lips
  T.ell([0, 1.606, 0.081], [0.03, 0.025, 0.022], 0.022);
  T.ell([0, 1.6105, 0.0985], [0.0245, 0.0068, 0.0085], 0.006);                                     // upper lip
  T.ell([0, 1.6082, 0.104], [0.0075, 0.005, 0.0046], 0.005);
  T.ell([0, 1.5958, 0.0985], [0.0212, 0.0082, 0.0092], 0.006);                                     // lower lip
  // nose: a low bridge widening to a broad, rounded tip
  T.cap([0, 1.693, 0.089], [0, 1.652, 0.106], 0.0078, 0.0095, 0.014);
  T.ell([0, 1.6385, 0.113], [0.0122, 0.0104, 0.0114], 0.009);                                      // tip
  T.ell([0.0148, 1.6338, 0.1], [0.0078, 0.0082, 0.0104], 0.007);                                   // wings
  T.cap([0, 1.6285, 0.108], [0, 1.6262, 0.0975], 0.0042, 0.0042, 0.003);
  // eyes: a hollow, then a ball with the lids on it, then the opening between the lids
  T.ell([0.0335, 1.678, 0.086], [0.021, 0.0145, 0.016], 0.012, null, -1);
  T.ell([EYE[0], EYE[1], EYE[2]], [EYE_R + 0.0017, EYE_R + 0.0017, EYE_R + 0.0017], 0.006);
  T.ell([0.0335, 1.6915, 0.076], [0.02, 0.006, 0.01], 0.008);                                      // the fold of flesh above the upper lid
  T.fn(eyeGap, [EYE[0], EYE[1], EYE[2] + 0.012], 0.02, 0.0009, -1);
  // cuts: nostrils, the line of the mouth and its corners, the groove under the nose and under the lip
  T.cap([0.0088, 1.6242, 0.104], [0.0066, 1.6345, 0.099], 0.0042, 0.003, 0.002, -1);
  T.cap([0, 1.6026, 0.11], [0.0262, 1.6036, 0.0935], 0.0014, 0.0014, 0.0024, -1);
  T.ell([0.0275, 1.6034, 0.0905], [0.004, 0.0034, 0.004], 0.004, null, -1);
  T.cap([0, 1.6225, 0.1035], [0, 1.6145, 0.107], 0.002, 0.002, 0.006, -1);
  T.ell([0, 1.5868, 0.0985], [0.016, 0.0042, 0.006], 0.006, null, -1);
  // ear
  const ec = [0.0792, 1.661, -0.016], er = [-0.17, -0.42, 0], E = placer(ec, er);
  T.ell(ec, [0.0034, 0.031, 0.0165], 0.004, er);
  T.ell([0.073, 1.66, -0.008], [0.008, 0.02, 0.01], 0.006);
  const rim = [], rr = [], anti = [];
  for (let i = 0; i <= 9; i++) { const a = (40 + i * 23) * Math.PI / 180; rim.push(E(0.0028, 0.0292 * Math.sin(a), 0.0152 * Math.cos(a))); rr.push(0.0027 - 0.0005 * i / 9); }
  T.chain(rim, rr, 0.0025);
  for (let i = 0; i <= 5; i++) { const a = (95 + i * 30) * Math.PI / 180; anti.push(E(0.0026, 0.004 + 0.0165 * Math.sin(a), -0.001 + 0.0082 * Math.cos(a))); }
  T.chain(anti, anti.map(() => 0.0021), 0.0025);
  T.ell(E(0.0015, -0.0275, 0.003), [0.0036, 0.0082, 0.0072], 0.004, er);                           // lobe
  T.ell(E(0.0022, -0.002, 0.0142), [0.0032, 0.0046, 0.0032], 0.003);                               // tragus
  T.ell(E(0.004, -0.003, 0.0052), [0.0042, 0.0105, 0.0062], 0.003, er, -1);                        // the bowl of the ear
  return T;
}

// ---- left arm and hand, in the skeleton's rest pose ----------------------------------------------
const H = (hx, hy, hz) => [WR[0] - hx, WR[1] + hy, WR[2] + hz];   // canonical hand frame -> left arm space
function makeArm() {
  const A = new Sculpt({ mid: 0 });
  A.cap([0.196, 1.4, -0.022], EL, 0.04, 0.032, 0);
  A.ell([0.2, 1.405, -0.022], [0.0545, 0.075, 0.064], 0.02, [0, 0, 0.1]);                          // deltoid
  A.cap([0.214, 1.36, -0.02], [0.223, 1.283, -0.022], 0.04, 0.025, 0.02);                          // where it runs out on the bone
  A.ell([0.203, 1.285, 0.01], [0.034, 0.09, 0.034], 0.018);                                        // biceps
  A.ell([0.224, 1.3, -0.05], [0.027, 0.075, 0.028], 0.018);                                        // triceps, outer head
  A.ell([0.192, 1.295, -0.052], [0.03, 0.085, 0.028], 0.018);                                      // triceps, long head
  A.ell([0.212, 1.16, -0.057], [0.016, 0.022, 0.014], 0.012);                                      // point of the elbow
  A.ell([0.181, 1.166, -0.03], [0.012, 0.014, 0.014], 0.01);
  A.ell([0.242, 1.17, -0.022], [0.011, 0.014, 0.014], 0.01);
  A.cap(EL, [0.219, 1.03, -0.008], 0.034, 0.03, 0.018);
  A.ell([0.228, 1.085, 0.006], [0.03, 0.095, 0.034], 0.02);                                        // the muscles on the thumb side of the forearm
  A.ell([0.203, 1.07, -0.018], [0.03, 0.1, 0.036], 0.02);                                          // and on the little-finger side
  A.cap([0.219, 1.03, -0.008], [0.227, 0.912, 0], 0.03, 0.0235, 0.018);
  A.ell([0.228, 0.906, 0], [0.0215, 0.03, 0.029], 0.012);                                          // wrist
  A.ell([0.2435, 0.918, -0.02], [0.008, 0.01, 0.009], 0.008);                                      // knob of the wrist
  // hand
  A.box(H(0.001, -0.055, 0.003), [0.0125, 0.052, 0.04], 0.0095, 0.012);
  A.ell(H(0.0105, -0.038, 0.025), [0.013, 0.03, 0.017], 0.012);                                    // ball of the thumb
  A.ell(H(0.0085, -0.052, -0.03), [0.011, 0.034, 0.012], 0.01);                                    // heel of the hand
  const ch = fingerChains();
  for (const c of ch) {
    const P = (v) => H(v.x, v.y, v.z), at = (k, t) => c.j[k].clone().lerp(c.j[k + 1], t), r = c.r;
    if (c.thumb) {
      A.cap(P(c.j[0].clone().addScaledVector(c.d, -0.006)), P(c.j[1]), r * 1.18, r * 1.02, 0.01);
      A.cap(P(c.j[1]), P(c.j[2]), r * 1.0, r * 0.92, 0.004);
      A.cap(P(c.j[2]), P(at(2, 0.72)), r * 0.9, r * 0.76, 0.003);
      A.ell(P(c.j[1]), [r * 1.08, r * 1.08, r * 1.08], 0.003); A.ell(P(c.j[2]), [r * 0.98, r * 0.98, r * 0.98], 0.003);
      continue;
    }
    A.ell(P(c.j[0].clone().add({ x: -0.0085, y: 0.004, z: 0 })), [0.0072, 0.0105, 0.0088], 0.006);   // knuckle on the back of the hand
    A.cap(P(c.j[0].clone().addScaledVector(c.d, -0.014)), P(c.j[1]), r * 1.02, r * 0.95, 0.0055);
    A.cap(P(c.j[1]), P(c.j[2]), r * 0.93, r * 0.87, 0.003);
    A.cap(P(c.j[2]), P(at(2, 0.7)), r * 0.86, r * 0.72, 0.003);
    A.ell(P(c.j[1]), [r * 1.04, r * 1.04, r * 1.04], 0.003); A.ell(P(c.j[2]), [r * 0.95, r * 0.95, r * 0.95], 0.003);
  }
  return A;
}

// ---- the fields the mesher samples, and how a surface point is bound to the skeleton -------------
export function makeLead() {
  const trunk = makeTrunk(), arm = makeArm(), q = [0, 0, 0], chains = fingerChains();
  const kSh = (y) => 0.006 + 0.022 * sstep(1.37, 1.44, y);
  const body = { // trunk and the lifted left arm
    prep(cx, cy, cz, r) { toArm(cx, cy, cz, q); return { t: trunk.subset(cx, cy, cz, r), a: arm.subset(q[0], q[1], q[2], r) }; },
    at(c, x, y, z) { const dT = trunk.at(c ? c.t : trunk.P, x, y, z); toArm(Math.abs(x), y, z, q); return smin(dT, arm.at(c ? c.a : arm.P, q[0], q[1], q[2]), kSh(y)); },
  };
  const armF = { prep: (cx, cy, cz, r) => arm.subset(cx, cy, cz, r), at: (c, x, y, z) => arm.at(c || arm.P, x, y, z) };
  const headF = { prep: (cx, cy, cz, r) => trunk.subset(cx, cy, cz, r), at: (c, x, y, z) => trunk.at(c || trunk.P, x, y, z) };
  // how much of a point (in the lifted pose) belongs to the arm: 0 trunk, 1 arm, a soft band where they meet
  const armness = (x, y, z) => {
    const dT = trunk.at(trunk.P, x, y, z); toArm(Math.abs(x), y, z, q); const dA = arm.at(arm.P, q[0], q[1], q[2]), r = 0.006 + 0.03 * sstep(1.33, 1.43, y);
    return sstep(-r, r, dT - dA);
  };
  // lifted pose -> rest pose, in place: p [x, y, z] and optional normal n
  const toBind = (p, n, al) => {
    if (al <= 0) return;
    const s = p[0] < 0 ? -1 : 1, dx = Math.abs(p[0]) - SH[0], dy = p[1] - SH[1], a = 1 - al + al * CB, b = al * SB, det = a * a + b * b;
    p[0] = s * (SH[0] + (a * dx + b * dy) / det); p[1] = SH[1] + (-b * dx + a * dy) / det;
    if (n) { const nx = n[0] * s, ny = n[1], l = Math.hypot(a * nx + b * ny, -b * nx + a * ny, n[2]) || 1; n[0] = s * (a * nx + b * ny) / l; n[1] = (-b * nx + a * ny) / l; n[2] /= l; }
  };
  const SP = [[0, 'hips'], [0.98, 'hips'], [1.09, 'spine1'], [1.21, 'spine2'], [1.35, 'spine3'], [3, 'spine3']];
  // weights of a rest-pose point; al = how much of it is arm
  const weights = (x, y, z, al = 0) => {
    const n = x >= 0 ? 'L' : 'R', ax = Math.abs(x), w = {};
    if (al > 0.002) {
      const fo = sstep(1.19, 1.12, y), ha = sstep(0.925, 0.872, y);
      w['upperarm' + n] = al * (1 - fo); if (fo > 0) { w['forearm' + n] = al * fo * (1 - ha); if (ha > 0) handW(w, n, x, y, z, al * fo * ha); }
    }
    const rest = 1 - al; if (rest < 0.002) return w;
    const cl = sstep(0.06, 0.15, ax) * sstep(1.385, 1.45, y) * 0.6, r2 = rest * (1 - cl);
    if (cl > 0) w['clav' + n] = rest * cl;
    const hd = sstep(-0.035, 0.012, y - (1.585 - 0.22 * z)), nk = sstep(1.455, 1.51, y) * sstep(0.13, 0.07, ax) * (1 - hd), bd = r2 * (1 - hd - nk);
    if (hd > 0) w.head = r2 * hd; if (nk > 0) w.neck = r2 * nk;
    if (bd > 0) { let i = 0; while (i < SP.length - 2 && SP[i + 1][0] < y) i++; const t = Math.min(1, Math.max(0, (y - SP[i][0]) / (SP[i + 1][0] - SP[i][0]))); w[SP[i][1]] = (w[SP[i][1]] || 0) + bd * (1 - t); w[SP[i + 1][1]] = (w[SP[i + 1][1]] || 0) + bd * t; }
    return w;
  };
  // share `tot` of the weight between the hand and the finger bones
  function handW(w, n, x, y, z, tot) {
    const hx = WR[0] - Math.abs(x), hy = y - WR[1], hz = z - WR[2];
    let best = -1, bs = 1e9, bt = 0;
    for (let i = 0; i < 5; i++) { const c = chains[i], vx = hx - c.j[0].x, vy = hy - c.j[0].y, vz = hz - c.j[0].z, t = vx * c.d.x + vy * c.d.y + vz * c.d.z, s = Math.hypot(vx - t * c.d.x, vy - t * c.d.y, vz - t * c.d.z) - c.r; if (t > -0.014 && s < bs) { bs = s; best = i; bt = t; } }
    let m = 0;
    if (best >= 0) { const c = chains[best]; m = sstep(0.007, 0.0015, bs) * (c.thumb ? sstep(-0.006, 0.02, bt) : sstep(-0.013, 0.004, bt)); }
    w['hand' + n] = (w['hand' + n] || 0) + tot * (1 - m);
    if (m > 0) { const c = chains[best], s1 = sstep(c.len[0] - 0.006, c.len[0] + 0.006, bt), s2 = sstep(c.len[0] + c.len[1] - 0.005, c.len[0] + c.len[1] + 0.005, bt); w[fingerBoneName(n, best, 0)] = tot * m * (1 - s1); w[fingerBoneName(n, best, 1)] = tot * m * s1 * (1 - s2); w[fingerBoneName(n, best, 2)] = tot * m * s1 * s2; }
  }
  return { trunk, arm, body, armF, headF, armness, toBind, weights, chains };
}

let LEAD = null;
export const leadSculpt = () => LEAD || (LEAD = makeLead());
// centre line of the trunk (z) at a height
export function torsoCz(y) { let i = 0; while (i < TORSO.length - 2 && TORSO[i + 1][0] < y) i++; const t = Math.min(1, Math.max(0, (y - TORSO[i][0]) / (TORSO[i + 1][0] - TORSO[i][0]))); return TORSO[i][4] + (TORSO[i + 1][4] - TORSO[i][4]) * t; }
