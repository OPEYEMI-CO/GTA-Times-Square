// Clothed body: trousers, footwear, the upper garment with sleeves, collar, seams, zips and pockets,
// and worn accessories. Everything is lofted in the rest pose (arms hanging) and skinned to rig.js.
import * as THREE from 'three';
import { resample, fbm, sstep, lerp, clamp, col, mulc } from './geo.js';

// Body under the clothes: [y, half-width, front depth, back depth]
const BODY = [
  [0.5, 0.15, 0.1, 0.11], [0.8, 0.168, 0.105, 0.122], [0.86, 0.172, 0.106, 0.126], [0.93, 0.172, 0.108, 0.122],
  [1.0, 0.16, 0.108, 0.105], [1.08, 0.15, 0.105, 0.095], [1.18, 0.16, 0.112, 0.1], [1.28, 0.176, 0.122, 0.11],
  [1.36, 0.186, 0.12, 0.116], [1.4, 0.19, 0.108, 0.11], [1.44, 0.191, 0.098, 0.104], [1.462, 0.184, 0.088, 0.098], [1.482, 0.158, 0.077, 0.09], [1.502, 0.118, 0.067, 0.081], [1.518, 0.088, 0.06, 0.072], [1.535, 0.066, 0.055, 0.064],
];
export function bodyAt(y, girth = 1) {
  let i = 0; while (i < BODY.length - 2 && BODY[i + 1][0] < y) i++;
  const a = BODY[i], b = BODY[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1);
  const belly = (girth - 1) * sstep(0.9, 1.1, y) * sstep(1.4, 1.2, y);
  const g = 1 + (girth - 1) * 0.55 * sstep(1.46, 1.36, y);
  return { rx: lerp(a[1], b[1], t) * g, f: lerp(a[2], b[2], t) * g + belly * 0.16, b: lerp(a[3], b[3], t) * g, cz: -0.018 * sstep(0.95, 1.35, y) };
}
function torsoW(y) {
  const K = [[0, 'hips'], [0.98, 'hips'], [1.09, 'spine1'], [1.21, 'spine2'], [1.35, 'spine3'], [3, 'spine3']];
  let i = 0; while (i < K.length - 2 && K[i + 1][0] < y) i++;
  const t = clamp((y - K[i][0]) / (K[i + 1][0] - K[i][0]), 0, 1), w = {};
  w[K[i][1]] = 1 - t; w[K[i + 1][1]] = (w[K[i + 1][1]] || 0) + t;
  return w;
}
const shade = (c, p, amp = 0.1, f = 7) => mulc(c, 1 + amp * 2 * fbm(p[0] * f + 3.1, p[1] * f, p[2] * f + 1.7, 3));
const folds = (amp, fx = 11, fy = 27, seed = 0) => (p) => amp * 2 * fbm(p[0] * fx + 7.3 + seed, p[1] * fy, p[2] * fx - seed, 3);
const hem = (r, th, up, w) => [{ ...r, hardIn: true }, { ...r, rx: r.rx - th, rz: r.rz - th, rzb: (r.rzb ?? r.rz) - th, hard: true, hardIn: true, w: w || r.w }, { ...r, c: [r.c[0] + up[0], r.c[1] + up[1], r.c[2] + up[2]], rx: r.rx - th, rz: r.rz - th, rzb: (r.rzb ?? r.rz) - th, hardIn: true, w: w || r.w }];
const ridge = (x) => { const s = 0.5 + 0.5 * Math.sin(x); return s * s * s - 0.3; };   // narrow raised folds between broad valleys
const sideName = (s) => (s > 0 ? 'L' : 'R');

// ---- trousers ---------------------------------------------------------------------------------
export function buildLegs(B, spec) {
  const L = spec.legs, g = spec.build.girth, base = col(L.color), slot = 'cloth';
  const jeans = L.type !== 'slacks';
  for (const s of [1, -1]) {
    const n = sideName(s), T = 'thigh' + n, Sh = 'shin' + n, F = 'foot' + n;
    const k = (0.6 + 0.4 * g);
    const ctrl = [
      { c: [0.07 * s, 1.045, -0.005], rx: 0.108 * k, rz: 0.106 * g, rzb: 0.112, w: { hips: 1 } },
      { c: [0.082 * s, 0.94, -0.005], rx: 0.104 * k, rz: 0.108 * k, rzb: 0.126, w: { hips: 0.8, [T]: 0.2 } },
      { c: [0.09 * s, 0.86, 0], rx: 0.099 * k, rz: 0.104, rzb: 0.114, w: { hips: 0.45, [T]: 0.55 } },
      { c: [0.097 * s, 0.795, 0], rx: 0.092 * k, rz: 0.097, rzb: 0.098, w: { hips: 0.12, [T]: 0.88 } },
      { c: [0.1 * s, 0.7, 0.002], rx: 0.084 * k, rz: 0.089, rzb: 0.087, w: { [T]: 1 } },
      { c: [0.1 * s, 0.585, 0.004], rx: 0.073, rz: 0.077, rzb: 0.074, w: { [T]: 1 } },
      { c: [0.1 * s, 0.5, 0.006], rx: 0.067, rz: 0.071, rzb: 0.067, w: { [T]: 0.5, [Sh]: 0.5 } },
      { c: [0.1 * s, 0.42, 0.002], rx: 0.065, rz: 0.063, rzb: 0.071, w: { [Sh]: 1 } },
      { c: [0.1 * s, 0.33, 0], rx: 0.063, rz: 0.059, rzb: 0.073, w: { [Sh]: 1 } },
      { c: [0.1 * s, 0.2, -0.004], rx: 0.058, rz: 0.058, rzb: 0.062, w: { [Sh]: 1 } },
      { c: [0.1 * s, 0.115, -0.008], rx: 0.06, rz: 0.066, rzb: 0.064, w: { [Sh]: 0.85, [F]: 0.15 } },
    ];
    const last = { c: [0.1 * s, L.hemY ?? 0.075, -0.008], rx: 0.061, rz: 0.07, rzb: 0.065, w: { [Sh]: 0.8, [F]: 0.2 } };
    const rings = resample([...ctrl, ...hem(last, 0.005, [0, 0.03, 0])], 0.0205 / B.detail);
    const fd = folds(jeans ? 0.0045 : 0.003, 13, 30, s * 5);
    const Lf = B.loft(slot, rings, {
      n: 18, uv: [2, 5],
      disp: (p, a) => {
        const y = p[1];
        let d = fd(p) * (0.5 + sstep(0.9, 0.3, y));
        d += 0.009 * ridge(y * 105 + 4 * fbm(p[0] * 9, y * 6, p[2] * 9)) * sstep(0.27, 0.11, y) * (jeans ? 1 : 0.5); // stacking at the ankle
        d += (jeans ? 0.013 : 0.008) * ridge(y * 80 + a * 2) * sstep(0.14, 0, Math.abs(y - 0.5)) * (Math.sin(a) < 0 ? 1 : 0.35);      // behind the knee
        if (jeans) d += 0.006 * ridge(y * 38 + Math.cos(a) * 3 + 2 * fbm(p[0] * 7, y * 5, p[2] * 7)) * Math.max(0, -Math.sin(a)) * sstep(0.56, 0.64, y) * sstep(0.84, 0.76, y);   // drag folds under the seat
        d += 0.004 * ridge(y * 85 + Math.abs(p[0]) * 45) * Math.max(0, Math.sin(a)) * sstep(0.7, 0.78, y) * sstep(0.93, 0.85, y);  // creases at the hip
        d += 0.005 * Math.exp(-(((y - 0.5) / 0.035) ** 2)) * Math.max(0, Math.sin(a)) ** 2 - 0.006 * Math.exp(-(((y - 0.83) / 0.022) ** 2)) * Math.max(0, -Math.sin(a));   // kneecap, fold under the seat
        if (!jeans) d += 0.004 * Math.exp(-((Math.cos(a)) ** 2) * 60) * (Math.sin(a) > 0 ? 1 : 0) * sstep(0.85, 0.7, y); // pressed crease
        return d;
      },
      colorFn: (p, a) => {
        const y = p[1], front = Math.max(0, Math.sin(a)), back = Math.max(0, -Math.sin(a));
        let kf = 1 + (jeans ? 0.5 : 0.1) * front * (sstep(0.38, 0.52, y) * sstep(0.9, 0.6, y)) + (jeans ? 0.3 : 0) * back * sstep(0.8, 0.9, y) * sstep(1.02, 0.94, y);
        kf *= 1 - 0.45 * sstep(0.05, 0.0, Math.abs(p[0])) * sstep(0.6, 0.85, y);        // crotch occlusion
        kf *= 1 - 0.25 * sstep(0.16, 0.08, y);                                         // damp, dirty hems
        if (jeans) {
          // wear seen from behind: faded seat and calves, dark honeycomb creases behind the knee, the back pocket as its own panel
          kf *= 1 + 0.32 * back * sstep(0.2, 0.3, y) * sstep(0.46, 0.36, y) + 0.2 * back * sstep(0.56, 0.64, y) * sstep(0.8, 0.7, y);
          { const kn = back * sstep(0.14, 0.0, Math.abs(y - 0.5)), rk = ridge(y * 80 + a * 2) + 0.3; kf *= 1 - 0.42 * kn + 1.1 * kn * rk; }   // honeycomb behind the knee: dark valleys, faded ridges
          { const an = sstep(0.27, 0.11, y), ra = ridge(y * 105 + 4 * fbm(p[0] * 9, y * 6, p[2] * 9)) + 0.3; kf *= 1 - 0.2 * an + 0.6 * an * ra; }   // stacking at the ankle
          const px = Math.abs(p[0] - s * 0.096), py = y - 0.895, inP = back > 0.25 && px < 0.062 && py > -0.07 + px * 0.35 && py < 0.058;
          if (inP) kf *= 1.32 - 0.3 * sstep(0.05, 0.062, px) - 0.3 * sstep(0.046, 0.058, py) - 0.3 * sstep(-0.056 + px * 0.35, -0.07 + px * 0.35, py);
          else if (back > 0.25 && px < 0.074 && py > -0.084 + px * 0.35 && py < 0.068) kf *= 0.6;                 // shadow line round the pocket
          kf *= 1 - 0.3 * Math.exp(-(((y - 0.985) / 0.007) ** 2)) * back;                                             // yoke seam
          kf *= 1 + 0.25 * Math.exp(-((Math.cos(a) / 0.16) ** 2)) * sstep(0.2, 0.3, y) * sstep(0.95, 0.8, y);       // puckered, faded outseam
        }
        return shade(base, p, jeans ? 0.2 : 0.07, 9) .map((v) => v * kf);
      },
    });
    // seams: outseam, inseam, hem stitch; jeans get a back pocket and yoke
    const dk = mulc(base, 0.55), R = rings.length - 3;
    const line = (u, s0, s1, m = 14) => Array.from({ length: m + 1 }, (_, i) => [u, lerp(s0, s1, i / m)]);
    if (B.detail > 0.6) { B.strip(slot, Lf, line(s > 0 ? 0.25 : 0.75, 1, R), { w: 0.004, lift: 0.0025, color: dk }); B.strip(slot, Lf, line(s > 0 ? 0.75 : 0.25, R * 0.26, R), { w: 0.003, lift: 0.002, color: dk }); }
    if (jeans && B.detail > 0.6) {
      const ringAt = (y) => rings.findIndex((r) => r.c[1] <= y);
      const y0 = ringAt(0.95), y1 = ringAt(0.83), uc = s > 0 ? 0.085 : 0.915, hw = 0.062;
      const pk = [[uc - hw, y0], [uc + hw, y0], [uc + hw, lerp(y0, y1, 0.75)], [uc, y1], [uc - hw, lerp(y0, y1, 0.75)], [uc - hw, y0]];
      const dense = []; for (let i = 0; i < pk.length - 1; i++) for (let j = 0; j < 4; j++) dense.push([lerp(pk[i][0], pk[i + 1][0], j / 4), lerp(pk[i][1], pk[i + 1][1], j / 4)]); dense.push(pk[pk.length - 1]);
      B.strip(slot, Lf, dense, { w: 0.0035, lift: 0.003, color: mulc(base, 0.7), across: 's' });
      const yk = ringAt(0.985);
      B.strip(slot, Lf, Array.from({ length: 13 }, (_, i) => [lerp(s > 0 ? -0.02 : 1.02, s > 0 ? 0.26 : 0.74, i / 12), yk + (i / 12) * 1.2]), { w: 0.004, lift: 0.003, color: dk, across: 's' });
    }
  }
}

// ---- footwear ---------------------------------------------------------------------------------
export function buildShoes(B, spec) {
  const Sx = spec.shoes, upper = col(Sx.color), sole = col(Sx.sole ?? 0x0c0c0d), slot = Sx.slot || 'leather';
  const boot = Sx.type !== 'shoe';
  for (const s of [1, -1]) {
    const n = sideName(s), F = 'foot' + n, T = 'toe' + n, Sh = 'shin' + n, x = 0.1 * s, bx = [1, 0, 0], bz = [0, 1, 0];
    const fr = (z, cy, rx, up, dn, wt) => ({ c: [x + (z > 0.05 ? 0.004 * s : 0), cy, z - 0.012], rx, rz: up, rzb: dn, e: 0.62, ef: 1, bx, bz, w: wt });
    const ctrl = [
      fr(-0.092, 0.04, 0.012, 0.018, 0.02, { [F]: 1 }), fr(-0.086, 0.045, 0.034, 0.042, 0.04, { [F]: 1 }),
      fr(-0.05, 0.05, 0.043, boot ? 0.078 : 0.05, 0.046, { [F]: 1 }), fr(-0.005, 0.05, 0.047, boot ? 0.086 : 0.05, 0.046, { [F]: 1 }),
      fr(0.045, 0.046, 0.049, boot ? 0.062 : 0.046, 0.042, { [F]: 1 }), fr(0.095, 0.04, 0.052, 0.044, 0.036, { [F]: 0.75, [T]: 0.25 }),
      fr(0.14, 0.036, 0.052, 0.036, 0.032, { [T]: 1 }), fr(0.18, 0.033, 0.045, 0.03, 0.029, { [T]: 1 }),
      fr(0.2, 0.03, 0.03, 0.022, 0.024, { [T]: 1 }), fr(0.207, 0.028, 0.01, 0.01, 0.012, { [T]: 1 }),
    ];
    B.loft(slot, resample(ctrl, 0.014 / B.detail), {
      n: 16, capA: true, capB: true, uv: [1, 5],
      colorFn: (p) => (p[1] < 0.021 || (p[1] < 0.034 && p[2] < -0.045) ? sole : shade(upper, p, 0.18, 30).map((v) => v * (1 - 0.3 * sstep(0.06, 0.02, p[1])))),
      disp: (p) => (p[1] > 0.03 ? 0.0015 * Math.sin(p[2] * 260) * sstep(0.03, 0.07, p[2]) * sstep(0.13, 0.09, p[2]) : 0.002 * sstep(0.03, 0.012, p[1])),
    });
    // shaft around the ankle
    const sh = (y, rx, rz, rzb, w) => ({ c: [x, y, -0.014], rx, rz, rzb, w });
    const top = boot ? 0.165 : 0.1;
    const shaft = [sh(0.07, 0.044, 0.05, 0.048, { [F]: 1 }), sh(0.12, 0.045, 0.05, 0.05, { [F]: 0.6, [Sh]: 0.4 }), sh(top, 0.045, 0.048, 0.05, { [Sh]: 1 })];
    B.loft(slot, resample([...shaft, ...hem(sh(top + 0.004, 0.046, 0.049, 0.051, { [Sh]: 1 }), 0.006, [0, -0.02, 0])], 0.03 / B.detail), { n: 14, uv: [1, 5], colorFn: (p) => shade(upper, p, 0.18, 30) });
    if (B.detail > 0.6 && boot) for (let i = 0; i < 5; i++) B.box('leather', [x, 0.075 + i * 0.022 + 0.01, 0.036 - i * 0.004 - 0.012], [0.03, 0.004, 0.006], { color: mulc(sole, 2.5), w: { [F]: 1 } });
  }
}

// ---- upper garments ---------------------------------------------------------------------------
export const TOPS = {
  bomber: { hemY: 0.985, ease: 0.02, blouse: 0.03, rib: true, collar: 'rib', zip: true, pockets: 'slant', yoke: true, fold: 0.01 },
  hoodie: { hemY: 0.93, ease: 0.024, blouse: 0.016, rib: true, collar: 'hood', kangaroo: true, fold: 0.007 },
  uniform: { hemY: 0.985, ease: 0.008, blouse: 0.008, collar: 'shirt', placket: true, chest: true, fold: 0.003, tucked: true },
  coat: { hemY: 0.56, ease: 0.026, collar: 'coat', placket: true, pockets: 'flap', fold: 0.005 },
  suit: { hemY: 0.84, ease: 0.014, collar: 'lapel', pockets: 'flap', fold: 0.0025 },
  raincoat: { hemY: 0.64, ease: 0.03, collar: 'coat', zip: true, pockets: 'flap', fold: 0.006, slot: 'gloss' },
  hivis: { hemY: 0.9, ease: 0.026, blouse: 0.01, collar: 'shirt', zip: true, bands: true, fold: 0.005 },
  parka: { hemY: 0.78, ease: 0.034, collar: 'coat', zip: true, pockets: 'flap', fold: 0.008 },
};

export function buildTop(B, spec) {
  const T = { ...TOPS[spec.top.type], ...spec.top }, g = spec.build.girth, slot = T.slot || 'cloth';
  const base = col(T.color), trim = col(T.trim ?? T.color), dk = mulc(base, 0.5), metal = col(0x8a8d90);
  const sh = spec.build.shoulder ?? 1;
  // torso
  const ys = [];
  for (let y = T.hemY; y < 1.34; y += 0.055) ys.push(y);
  ys.push(1.365, 1.4, 1.432, 1.456, 1.474, 1.49, 1.504, 1.518);
  const ring = (y, extra = 0) => {
    const b = bodyAt(y, g);
    const e = (T.ease + (T.blouse || 0) * sstep(T.hemY + 0.2, T.hemY + 0.02, y) + (T.hemY < 0.86 ? 0.06 * sstep(0.95, 0.6, y) : 0)) * sstep(1.53, 1.44, y) + 0.007 + extra;
    const w = torsoW(y); if (y > 1.47) { w.spine3 = 0.75; w.neck = 0.25; }
    return { c: [0, y, b.cz], rx: (b.rx + e) * (y > 1.3 ? lerp(1, sh, sstep(1.3, 1.42, y) * sstep(1.5, 1.44, y)) : 1), rz: b.f + e, rzb: b.b + e, e: 1, w };
  };
  const ctrl = [];
  const hemR = T.rib ? { ...ring(T.hemY - 0.05), rx: bodyAt(T.hemY - 0.05, g).rx + 0.01, rz: bodyAt(T.hemY - 0.05, g).f + 0.01, rzb: bodyAt(T.hemY - 0.05, g).b + 0.008 } : ring(T.hemY - 0.01);
  const hm = hem(hemR, 0.007, [0, 0.04, 0]);
  ctrl.push(hm[2], hm[1], hm[0]);
  if (T.rib) ctrl.push({ ...hemR, c: [0, T.hemY - 0.006, hemR.c[2]], rx: hemR.rx + 0.002, rz: hemR.rz + 0.002, rzb: hemR.rzb + 0.002 });
  for (const y of ys) ctrl.push(ring(y));
  const rings = resample(ctrl, 0.016 / B.detail);
  const fd = folds(T.fold, 9, 24, 2), anat = clamp(1 - (T.ease - 0.008) / 0.024, 0.3, 1), Gx = Math.exp;
  const foldK = clamp(T.fold / 0.009, 0.25, 1.1);   // how strongly this garment creases (a pressed suit hardly does, a leather bomber does)
  const skirtW = (p, w) => {
    const y = p[1];
    if (y > 1.36 && Math.abs(p[0]) > 0.12) { const k = sstep(0.12, 0.2, Math.abs(p[0])) * sstep(1.36, 1.43, y) * 0.5, n = p[0] > 0 ? 'clavL' : 'clavR'; for (const b in w) w[b] *= 1 - k; w[n] = (w[n] || 0) + k; }
    if (y < 0.96) { const k = sstep(0.96, 0.74, y) * 0.93, l = sstep(-0.05, 0.05, p[0]); for (const b in w) w[b] *= 1 - k; w.thighL = k * l; w.thighR = k * (1 - l); }
    return w;
  };
  const ribTop = T.hemY, isRib = (y) => T.rib && y < ribTop;
  const Lt = B.loft(slot, rings, {
    n: 30, uv: [5, 5], wfn: skirtW,
    disp: (p, a) => {
      const y = p[1];
      if (isRib(y)) return 0.0012 * Math.sin(a * 60);
      let d = fd(p) * (0.4 + 0.6 * sstep(1.45, 1.2, y));
      const ax = Math.abs(p[0]), fr = Math.max(0, Math.sin(a)), bk = Math.max(0, -Math.sin(a));
      d += anat * fr * (0.013 * Gx(-(((ax - 0.085) / 0.06) ** 2) - ((y - 1.3) / 0.06) ** 2) - 0.004 * Gx(-((p[0] / 0.02) ** 2)) * sstep(1.2, 1.3, y) * sstep(1.42, 1.34, y) + 0.006 * Gx(-(((y - 1.12) / 0.08) ** 2) - (p[0] / 0.1) ** 2)); // chest, sternum, belly
      d += anat * bk * (0.011 * Gx(-(((ax - 0.095) / 0.055) ** 2) - ((y - 1.33) / 0.07) ** 2) - 0.012 * Gx(-(((y - 1.1) / 0.08) ** 2) - (p[0] / 0.13) ** 2));                                          // shoulder blades, small of the back
      d += T.fold * 2.6 * ridge(y * 78 + 5 * fbm(p[0] * 6, y * 4, p[2] * 6)) * sstep(T.hemY + 0.2, T.hemY + 0.03, y) * (T.blouse ? 1 : 0.3); // blousing over the hem
      d += T.fold * 1.1 * ridge(y * 42 + Math.abs(p[0]) * 55 + 2 * fbm(p[0] * 5, y * 5, 3)) * (Math.sin(a) < 0.2 ? 1 : 0.5) * sstep(1.08, 1.18, y) * sstep(1.4, 1.3, y);   // drag folds from the shoulders
      if (T.hemY < 0.9) d += 0.012 * ridge(a * 9 + 3 * fbm(p[0] * 4, y * 3, p[2] * 4)) * sstep(0.98, 0.72, y);                                             // drape of a long skirt
      d -= 0.006 * Math.exp(-((Math.abs(p[0]) - 0.02) ** 2) * 900) * (Math.sin(a) < 0 ? 1 : 0) * sstep(1.12, 1.3, y) * sstep(1.44, 1.36, y) * 0;
      d -= 0.008 * sstep(0.05, 0.0, Math.abs(p[0])) * (Math.sin(a) < 0 ? 1 : 0) * sstep(1.05, 1.25, y) * sstep(1.42, 1.3, y);            // spine valley between the shoulder blades
      return d;
    },
    colorFn: (p, a) => {
      const y = p[1];
      if (isRib(y)) return shade(trim, p, 0.08, 20);
      let k = 1 - 0.4 * sstep(0.13, 0.21, Math.abs(p[0])) * sstep(1.42, 1.32, y) * sstep(0.98, 1.12, y);   // under the arms
      k *= 1 - 0.2 * sstep(T.hemY + 0.06, T.hemY, y);
      if (T.collar === 'lapel' && Math.sin(a) > 0) { // shirt and tie showing in the V of a suit jacket
        const v = sstep(1.22, 1.46, y) * 0.05 - Math.abs(p[0]);
        if (v > 0 && y > 1.22) return Math.abs(p[0]) < 0.014 && y < 1.455 ? col(T.tie ?? 0x5a1418) : shade(col(0xd9d6cf), p, 0.04, 30);
      }
      // shaded folds: the cloth bunched over the hem and across the small of the back, and the drag lines from the shoulders
      const bl = sstep(T.hemY + 0.2, T.hemY + 0.03, y) * (T.blouse ? 1 : 0.3) * foldK, rb = ridge(y * 78 + 5 * fbm(p[0] * 6, y * 4, p[2] * 6)) + 0.3;
      const dg = sstep(1.08, 1.18, y) * sstep(1.4, 1.3, y) * (Math.sin(a) < 0.2 ? 1 : 0.5) * foldK * 0.5, rd = ridge(y * 42 + Math.abs(p[0]) * 55 + 2 * fbm(p[0] * 5, y * 5, 3)) + 0.3;
      k *= (1 - 0.32 * bl + 0.65 * bl * rb) * (1 - 0.28 * dg + 0.6 * dg * rd);
      return shade(base, p, T.slot === 'gloss' ? 0.05 : 0.12, 8).map((v) => v * k);
    },
  });
  // sleeves
  const sleeves = {};
  for (const s of [1, -1]) {
    const n = sideName(s), U = 'upperarm' + n, Fo = 'forearm' + n, Cl = 'clav' + n, H = 'hand' + n;
    const e = T.ease * 0.5 + (g - 1) * 0.02, sx = (0.19 * sh - 0.19) * s;
    const r = (x, y, z, rx, rz, w) => ({ c: [x * s + sx, y, z], rx: rx + e, rz: rz + e, w });
    const c = [
      r(0.15, 1.463, -0.02, 0.008, 0.016, { [Cl]: 0.5, [U]: 0.5 }), r(0.172, 1.457, -0.02, 0.027, 0.043, { [Cl]: 0.35, [U]: 0.65 }),
      r(0.191, 1.436, -0.02, 0.041, 0.054, { [U]: 1 }), r(0.199, 1.385, -0.02, 0.046, 0.057, { [U]: 1 }), r(0.203, 1.33, -0.02, 0.046, 0.055, { [U]: 1 }),
      r(0.206, 1.26, -0.021, 0.044, 0.05, { [U]: 1 }), r(0.21, 1.2, -0.024, 0.041, 0.045, { [U]: 1 }),
      r(0.212, 1.155, -0.025, 0.04, 0.043, { [U]: 0.5, [Fo]: 0.5 }), r(0.215, 1.1, -0.021, 0.04, 0.042, { [Fo]: 1 }),
      r(0.221, 1.0, -0.01, 0.036, 0.037, { [Fo]: 1 }), r(0.226, 0.94, -0.004, 0.032 + (T.rib ? 0.006 : 0), 0.032 + (T.rib ? 0.006 : 0), { [Fo]: 1 }),
    ];
    const cuffE = T.rib ? -e + 0.004 : 0;
    const cuff = { ...r(0.228, 0.905, -0.001, 0.03 + cuffE, 0.031 + cuffE, { [Fo]: 0.8, [H]: 0.2 }) };
    if (T.rib) c.push({ ...r(0.2275, 0.925, -0.002, 0.03 + cuffE, 0.031 + cuffE, { [Fo]: 1 }), hardIn: true });
    const sr = resample([...c, ...hem(cuff, 0.005, [0, 0.03, 0])], 0.0145 / B.detail);
    const sfd = folds(T.fold * 0.8, 14, 30, 11 * s);
    sleeves[n] = B.loft(slot, sr, {
      n: 18, uv: [2, 5], capA: true,
      disp: (p, a) => {
        const y = p[1];
        if (T.rib && y < 0.926) return 0.001 * Math.sin(a * 30);
        return sfd(p) + T.fold * 2.6 * ridge(y * 84 + 3 * fbm(p[0] * 8, y * 5, p[2] * 8) + a) * sstep(0.17, 0.0, Math.abs(y - 1.15)) + T.fold * 1.3 * ridge(y * 105 + a * 1.5) * sstep(1.06, 0.97, y) * sstep(0.925, 0.945, y) + T.fold * 0.8 * ridge(y * 60 - a) * sstep(1.2, 1.3, y) * sstep(1.42, 1.36, y);
      },
      colorFn: (p, a) => {
        const y = p[1];
        if (T.rib && y < 0.926) return shade(trim, p, 0.08, 20);
        const inner = sstep(0.215, 0.165, Math.abs(p[0])) * sstep(1.45, 1.38, y);
        // the folds bunched at the elbow carry their own shading (dark valleys, worn ridges), so they still read when the arm is a dozen pixels wide
        const eb = sstep(0.17, 0.0, Math.abs(y - 1.15)) * foldK, rg = ridge(y * 84 + 3 * fbm(p[0] * 8, y * 5, p[2] * 8) + a) + 0.3;
        return shade(base, p, T.slot === 'gloss' ? 0.05 : 0.12, 8).map((v) => v * (1 - 0.4 * inner) * (1 - 0.32 * eb + 0.6 * eb * rg));
      },
    });
    // shoulder seam where the sleeve is set in, and a seam down the back of the sleeve
    const nR = sr.length;
    if (B.detail > 0.6) {
      B.strip(slot, sleeves[n], Array.from({ length: 21 }, (_, i) => [i / 20, 2.2 + 1.2 * Math.sin(i / 20 * Math.PI * 2 + (s > 0 ? 2.2 : 0.9))]), { w: 0.004, lift: 0.003, color: dk, across: 's' });
      B.strip(slot, sleeves[n], Array.from({ length: 41 }, (_, i) => [s > 0 ? 0.12 : 0.88, lerp(3, nR - 5, i / 40)]), { w: 0.003, lift: 0.0025, color: dk });
    }
  }
  if (B.detail > 0.6) topDetails(B, T, Lt, rings, { base, trim, dk, metal, slot, g });
  buildCollar(B, T, { base, trim, dk, slot });
  return { Lt, rings, sleeves };
}

function topDetails(B, T, Lt, rings, { base, trim, dk, metal, slot }) {
  const ringAt = (y) => { let i = rings.findIndex((r) => r.c[1] >= y); if (i < 0) i = rings.length - 1; return i; };
  const line = (u0, s0, u1, s1, m = 16) => Array.from({ length: m + 1 }, (_, i) => [lerp(u0, u1, i / m), lerp(s0, s1, i / m)]);
  const hemS = ringAt(T.hemY - (T.rib ? 0.045 : 0)), top = ringAt(1.47);
  // front closure
  if (T.zip) {
    B.strip(slot, Lt, line(0.5, hemS, 0.5, top, 30), { w: 0.011, lift: 0.0035, color: dk, flat: true });
    B.strip('metal', Lt, line(0.5, hemS, 0.5, top, 30), { w: 0.0035, lift: 0.0055, color: metal });
    B.box('metal', (() => { const q = B.surf(rings, Lt.o, 0.5, top - 3); return [q.p[0], q.p[1], q.p[2] + 0.006]; })(), [0.007, 0.02, 0.004], { color: metal, w: { spine3: 1 } });
  }
  if (T.placket) {
    B.strip(slot, Lt, line(0.5, hemS, 0.5, top, 30), { w: 0.016, lift: 0.003, color: mulc(base, 0.85), flat: true });
    const n = T.hemY < 0.7 ? 5 : 6;
    for (let i = 0; i < n; i++) { const q = B.surf(rings, Lt.o, 0.5, lerp(ringAt(T.hemY < 0.7 ? 0.9 : T.hemY + 0.04), top - 2, i / (n - 1))); B.box(T.type === 'uniform' ? 'metal' : 'leather', [q.p[0], q.p[1], q.p[2] + 0.005], [0.014, 0.014, 0.004], { color: T.type === 'uniform' ? col(0x9c8a52) : mulc(base, 0.4), w: q.w }); }
  }
  // side seams and back yoke
  B.strip(slot, Lt, line(0.25, hemS + 1, 0.25, ringAt(1.3)), { w: 0.003, lift: 0.002, color: dk });
  B.strip(slot, Lt, line(0.75, hemS + 1, 0.75, ringAt(1.3)), { w: 0.003, lift: 0.002, color: dk });
  if (T.yoke) {
    const ys = ringAt(1.385);
    const pw = T.panels ? 2 : 1, sc = T.panels ? mulc(base, 0.32) : dk;
    B.strip(slot, Lt, Array.from({ length: 25 }, (_, i) => { const u = lerp(-0.2, 0.2, i / 24); return [u, ys - 3 * Math.cos(u * Math.PI * 2.5)]; }), { w: 0.004 * pw, lift: 0.003, color: sc, across: 's' });
    for (const u of [-0.085, 0.085]) B.strip(slot, Lt, line(u, hemS + 1, u * 1.15, ys - 3), { w: 0.003 * pw, lift: 0.0022, color: sc });
    if (T.panels) { // centre back seam, and the worn, paler edge that leather gets beside every seam
      B.strip(slot, Lt, line(0, hemS + 1, 0, ys - 6), { w: 0.005, lift: 0.0022, color: sc });
      B.strip(slot, Lt, Array.from({ length: 25 }, (_, i) => { const u = lerp(-0.2, 0.2, i / 24); return [u, ys + 1.2 - 3 * Math.cos(u * Math.PI * 2.5)]; }), { w: 0.006, lift: 0.0026, color: mulc(base, 1.5), across: 's', flat: true });
    }
  }
  // pockets
  if (T.pockets === 'slant') for (const sg of [1, -1]) B.strip(slot, Lt, line(0.5 - sg * 0.085, ringAt(1.16), 0.5 - sg * 0.125, ringAt(1.04), 10), { w: 0.007, lift: 0.004, color: mulc(base, 0.6) });
  if (T.pockets === 'flap') for (const sg of [1, -1]) { const s0 = ringAt(T.hemY < 0.7 ? 0.98 : 1.0); B.strip(slot, Lt, line(0.5 - sg * 0.07, s0, 0.5 - sg * 0.17, s0, 10), { w: 0.02, lift: 0.004, color: mulc(base, 0.82), across: 's', flat: true }); }
  if (T.kangaroo) {
    const a = ringAt(1.0), b = ringAt(1.14);
    const pts = [[0.39, a], [0.61, a], [0.585, b], [0.415, b], [0.39, a]], d = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) d.push([lerp(pts[i][0], pts[i + 1][0], j / 5), lerp(pts[i][1], pts[i + 1][1], j / 5)]); d.push(pts[4]);
    B.strip(slot, Lt, d, { w: 0.005, lift: 0.004, color: dk, across: 's' });
    for (const sg of [1, -1]) B.strip('leather', Lt, line(0.5 + sg * 0.035, ringAt(1.43), 0.5 + sg * 0.03, ringAt(1.3), 8), { w: 0.003, lift: 0.006, color: col(0xb9b3a6) }); // drawstrings
  }
  if (T.chest) for (const sg of [1, -1]) {
    const s0 = ringAt(1.335);
    B.strip(slot, Lt, line(0.5 - sg * 0.055, s0, 0.5 - sg * 0.135, s0, 8), { w: 0.016, lift: 0.004, color: mulc(base, 0.8), across: 's', flat: true });
    B.strip(slot, Lt, line(0.5 - sg * 0.055, s0 - 4, 0.5 - sg * 0.135, s0 - 4, 8), { w: 0.003, lift: 0.003, color: dk, across: 's' });
    // epaulette
    B.strip(slot, Lt, line(0.25 + (sg > 0 ? 0 : 0.5), ringAt(1.452), 0.25 + (sg > 0 ? 0 : 0.5), ringAt(1.485), 4), { w: 0.02, lift: 0.004, color: mulc(base, 0.8), flat: true });
  }
  if (T.bands) {
    const silver = col(0xc9cdd0);
    for (const y of [1.1, 1.25]) B.strip('gloss', Lt, Array.from({ length: 41 }, (_, i) => [i / 40, ringAt(y)]), { w: 0.024, lift: 0.0035, color: silver, across: 's', flat: true });
    for (const u of [0.38, 0.62, 0.12, 0.88]) B.strip('gloss', Lt, line(u, ringAt(1.27), u < 0.5 ? (u < 0.25 ? 0.1 : 0.4) : (u > 0.75 ? 0.9 : 0.6), ringAt(1.47), 12), { w: 0.022, lift: 0.0035, color: silver, flat: true });
  }
  if (T.badge) { // plain shield, left chest
    const s0 = ringAt(1.365), u0 = 0.5 - 0.1, gold = col(0xb89a4a);
    B.patch('metal', 4, 5, (u, v) => { const hw = v < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.5) / 0.5) ** 2)); const q = B.surf(rings, Lt.o, u0 + (u - 0.5) * 0.034 * hw, s0 - v * 3.6); return { p: [q.p[0] + q.d[0] * 0.005, q.p[1], q.p[2] + q.d[2] * 0.005 + 0.002 * Math.sin(u * Math.PI)], w: q.w }; }, { color: gold, out: [0.3, 0, 1] });
  }
}

function buildCollar(B, T, { base, trim, dk, slot }) {
  const w = { spine3: 0.55, neck: 0.45 }, cz = -0.02;
  const r = (y, rx, rz, rzb, ww = w) => ({ c: [0, y, cz], rx, rz, rzb, w: ww });
  if (T.collar === 'rib') {
    const top = r(1.548, 0.068, 0.062, 0.073);
    B.loft(slot, resample([r(1.478, 0.088, 0.07, 0.084), r(1.505, 0.074, 0.066, 0.078), ...hem(top, 0.007, [0, -0.03, 0])], 0.012 / B.detail), { n: 28, uv: [3, 5], disp: (p, a) => 0.0012 * Math.sin(a * 48), colorFn: (p) => shade(trim, p, 0.08, 20) });
  } else if (T.collar === 'shirt') {
    B.loft(slot, [r(1.49, 0.097, 0.068, 0.084), r(1.546, 0.068, 0.06, 0.07), { ...r(1.55, 0.072, 0.064, 0.074), hard: true }, r(1.514, 0.096, 0.08, 0.088), r(1.514, 0.092, 0.076, 0.084)], { n: 28, uv: [3, 5], colorFn: (p) => shade(base, p, 0.08, 20).map((v) => v * (p[1] < 1.52 ? 0.8 : 1)), disp: (p, a, k) => (k >= 3 ? 0.012 * Math.exp(-((a - Math.PI / 2) ** 2) * 14) - 0.01 * Math.exp(-((a - Math.PI / 2) ** 2) * 220) : 0) });
  } else if (T.collar === 'coat' || T.collar === 'lapel') {
    const h = T.collar === 'coat' ? 1.545 : 1.525;
    B.loft(slot, [r(1.48, 0.09, 0.07, 0.084), r(h, 0.07, 0.062, 0.078), { ...r(h + 0.004, 0.076, 0.066, 0.084), hard: true }, r(1.49, 0.1, 0.07, 0.096), r(1.488, 0.096, 0.066, 0.092)], { n: 28, uv: [3, 5], colorFn: (p) => shade(T.collar === 'lapel' ? base : mulc(base, 0.9), p, 0.08, 14), skip: (p) => p[2] > 0.028 && Math.abs(p[0]) < 0.05 });
  } else if (T.collar === 'hood' && !T.hoodUp) {
    B.loft(slot, resample([r(1.47, 0.1, 0.066, 0.1), r(1.5, 0.098, 0.066, 0.125), r(1.53, 0.08, 0.062, 0.105), r(1.535, 0.066, 0.058, 0.074), r(1.5, 0.062, 0.056, 0.068)], 0.012), { n: 24, uv: [3, 5], colorFn: (p) => shade(base, p, 0.12, 12), disp: folds(0.006, 14, 30, 4) });
  }
}

// ---- hood (worn up), accessories --------------------------------------------------------------
export function buildHoodUp(B, color, slot = 'cloth') {
  const base = col(color), bx = [1, 0, 0], bz = [0, 1, 0];
  const r = (z, cy, rx, up, dn, w = { head: 0.85, neck: 0.15 }) => ({ c: [0, cy, z], rx, rz: up, rzb: dn, bx, bz, w, ef: 0.9 });
  const front = r(0.082, 1.68, 0.089, 0.128, 0.128);
  const hm = hem(front, 0.012, [0, 0, -0.03]);
  const lower = { head: 0.45, neck: 0.3, spine3: 0.25 };
  const ctrl = [hm[2], hm[1], hm[0], r(0.055, 1.682, 0.098, 0.136, 0.15), r(0.01, 1.682, 0.106, 0.14, 0.18, lower), r(-0.05, 1.676, 0.108, 0.136, 0.19, lower), r(-0.095, 1.668, 0.088, 0.108, 0.17, lower), r(-0.122, 1.655, 0.05, 0.062, 0.12, lower), r(-0.132, 1.645, 0.012, 0.016, 0.03, lower)];
  B.loft(slot, resample(ctrl, 0.016 / B.detail), {
    n: 30, capB: true, uv: [4, 5],
    disp: (p) => 0.014 * fbm(p[0] * 9, p[1] * 9, p[2] * 9 + 3, 3) + 0.006 * Math.sin(p[2] * 60 + p[1] * 25) * sstep(1.62, 1.52, p[1]),
    colorFn: (p) => shade(base, p, 0.12, 9).map((v) => v * (p[2] > 0.05 && Math.hypot(p[0], p[1] - 1.68) < 0.11 ? 0.45 : 1)),
    wfn: (p, w) => { if (p[1] < 1.56) { const k = sstep(1.56, 1.48, p[1]); for (const b in w) w[b] *= 1 - k; w.spine3 = (w.spine3 || 0) + k; } return w; },
  });
}

export function buildBelt(B, spec, duty) {
  const g = spec.build.girth, lc = col(0x0d0d0e), w = { hips: 0.7, spine1: 0.3 };
  const r = (y) => { const b = bodyAt(y, g); return { c: [0, y, b.cz], rx: b.rx + 0.017, rz: b.f + 0.017, rzb: b.b + 0.015, w }; };
  const h = duty ? 0.052 : 0.034, y0 = duty ? 0.975 : 1.0;
  B.loft('leather', [{ ...r(y0), rx: r(y0).rx - 0.012, rz: r(y0).rz - 0.012 }, r(y0), r(y0 + h), { ...r(y0 + h), rx: r(y0 + h).rx - 0.012, rz: r(y0 + h).rz - 0.012 }], { n: 30, colorFn: (p) => shade(lc, p, 0.2, 40), uv: [1, 1] });
  const b0 = bodyAt(y0 + h / 2, g);
  B.box('metal', [0, y0 + h / 2, b0.cz + b0.f + 0.02], [0.05, h * 0.9, 0.006], { color: col(duty ? 0x6f7175 : 0x8f8a78), w });
  if (!duty) return;
  const qy = (a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
  const at = (ang, out) => { const rr = r(y0 + h / 2); const rz = Math.sin(ang) >= 0 ? rr.rz : rr.rzb; return [Math.cos(ang) * (rr.rx + out), y0 + h / 2, rr.c[2] + Math.sin(ang) * (rz + out)]; };
  // holster on the right hip with the pistol grip showing, pouches, cuffs case, radio
  const hw = { hips: 0.6, thighR: 0.4 };
  const hp = at(Math.PI * 1.02, 0.03);
  B.box('leather', [hp[0], hp[1] - 0.085, hp[2]], [0.045, 0.19, 0.085], { color: lc, w: hw, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.12) });
  B.box('leather', [hp[0] - 0.004, hp[1] + 0.04, hp[2] - 0.022], [0.03, 0.075, 0.05], { color: col(0x18191b), w: hw, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.3) });
  for (const [ang, sz] of [[0.32 * Math.PI, [0.03, 0.085, 0.055]], [0.68 * Math.PI, [0.03, 0.085, 0.055]], [1.72 * Math.PI, [0.036, 0.1, 0.07]], [1.3 * Math.PI, [0.03, 0.075, 0.075]], [-0.04 * Math.PI, [0.04, 0.12, 0.06]]]) {
    const p = at(ang, 0.018);
    B.box('leather', [p[0], p[1] - 0.012, p[2]], sz, { color: mulc(lc, 1.3), w, q: qy(Math.PI / 2 - ang) });
  }
}

// carried things, rigid to a hand bone. Hand rest position: (±0.228, 0.895, 0)
export function buildCarry(B, spec) {
  const c = spec.carry; if (!c) return;
  const s = c.side === 'R' ? -1 : 1, H = 'hand' + (s > 0 ? 'L' : 'R'), w = { [H]: 1 };
  const hx = 0.238 * s, hy = 0.815; // grip point inside the curled fingers
  if (c.type === 'duffel') {
    const base = col(c.color ?? 0x1a1c20), bx = [1, 0, 0], bz = [0, 1, 0], cy = hy - 0.3;
    const r = (z, rad) => ({ c: [hx + 0.03 * s, cy, z], rx: rad * 0.9, rz: rad, rzb: rad * 1.05, e: 0.8, bx, bz, w });
    const rings = resample([r(-0.3, 0.004), r(-0.292, 0.1), r(-0.2, 0.128), r(0, 0.135), r(0.2, 0.128), r(0.292, 0.1), r(0.3, 0.004)], 0.03 / B.detail);
    const Ld = B.loft('cloth', rings, { n: 18, capA: true, capB: true, uv: [3, 5], disp: (p) => 0.02 * fbm(p[0] * 7, p[1] * 7, p[2] * 7, 3) - 0.02 * sstep(cy + 0.05, cy + 0.13, p[1]), colorFn: (p) => shade(base, p, 0.15, 10) });
    B.strip('metal', Ld, Array.from({ length: 13 }, (_, i) => [0.5, lerp(2, rings.length - 3, i / 12)]), { w: 0.004, lift: 0.004, color: col(0x777a7d) });
    for (const z of [-0.11, 0.11]) for (const sx of [-1, 1]) B.patch('cloth', 1, 6, (u, v) => ({ p: [hx + 0.03 * s + sx * 0.085 * (1 - v) * (1 - v) + (u - 0.5) * 0.004, lerp(cy + 0.1, hy, v), lerp(z, z * 0.12, v * v) + (u - 0.5) * 0.03], w }), { color: mulc(base, 0.7), double: true, out: [sx, 0, 0] });
  } else if (c.type === 'case') {
    const base = col(c.color ?? 0x2a1f16);
    B.box('leather', [hx + 0.01 * s, hy - 0.2, 0.01], [0.085, 0.29, 0.4], { color: base, w });
    B.box('leather', [hx + 0.01 * s, hy - 0.035, 0.01], [0.02, 0.05, 0.13], { color: mulc(base, 0.6), w });
    B.box('metal', [hx + 0.055 * s, hy - 0.09, 0.01], [0.006, 0.03, 0.05], { color: col(0x9a8a58), w });
  } else if (c.type === 'umbrella') {
    const base = col(c.color ?? 0x15161a), d = new THREE.Vector3(0.05 * s, -1, 0.12).normalize();
    const u = new THREE.Vector3(1, 0, 0), v = new THREE.Vector3().crossVectors(d, u).normalize(); u.crossVectors(v, d).normalize();
    const r = (t, rad) => ({ c: [hx + d.x * t, hy + 0.03 + d.y * t, d.z * t], rx: rad, rz: rad, bx: u.toArray(), bz: v.toArray(), w });
    B.loft('cloth', resample([r(-0.02, 0.005), r(0.02, 0.024), r(0.3, 0.02), r(0.62, 0.011), r(0.7, 0.005)], 0.05), { n: 12, capA: true, capB: true, uv: [1, 5], disp: (p, a) => 0.005 * Math.sin(a * 8), colorFn: (p) => shade(base, p, 0.1, 30) });
    B.loft('leather', resample([r(-0.16, 0.009), r(-0.02, 0.009)], 0.05), { n: 8, capA: true, color: col(0x3a2a1c) });
    B.loft('metal', [r(0.7, 0.004), r(0.76, 0.003)], { n: 6, capB: true, color: col(0x888b8e) });
  } else if (c.type === 'bag') { // paper or plastic shopping bag hanging from the fist
    const base = col(c.color ?? 0xc9c2b2);
    B.box('cloth', [hx + 0.02 * s, hy - 0.27, 0.0], [0.11, 0.33, 0.27], { color: base, w });
    B.box('cloth', [hx + 0.02 * s, hy - 0.1, 0.0], [0.112, 0.012, 0.272], { color: mulc(base, 0.7), w });
    for (const z of [-0.055, 0.055]) B.box('cloth', [hx + 0.012 * s, hy - 0.05, z], [0.006, 0.11, 0.006], { color: mulc(base, 0.45), w, q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), z * 5) });
  } else if (c.type === 'umbrella_open') {
    // Open umbrella. It is rigid to the chest (spine3), and anim.js brings the hand to the handle (UMB), so it
    // stays upright over the head however the arm would otherwise swing.
    const base = col(c.color ?? 0x101114), uw = { spine3: 1 }, V3 = THREE.Vector3, low = B.detail < 0.6;
    const G0 = new V3(s * UMB.x, UMB.y, UMB.z), dir = new V3(-s * 0.08, 1, -0.13).normalize(), apex = G0.clone().addScaledVector(dir, 0.76);
    const e1 = new V3(1, 0, 0).addScaledVector(dir, -dir.x).normalize(), e2 = new V3().crossVectors(dir, e1).normalize();
    const R = 0.55, dep = 0.19, nu = low ? 16 : 32, nv = low ? 2 : 4, K = 1.25;
    B.patch('gloss', nu, nv, (u, v, sideK) => {
      const th = u * Math.PI * 2, rib = Math.abs(Math.cos(u * 8 * Math.PI));          // 1 on a rib, 0 in the middle of a panel
      const rr = R * Math.sin(v * K) / Math.sin(K) * (1 - 0.075 * v * v * (1 - rib)), h = dep * (1 - Math.cos(v * K)) / (1 - Math.cos(K)) + 0.035 * v * (1 - v) * 4 * (1 - rib) * 0.4;
      const p = apex.clone().addScaledVector(dir, -h).addScaledVector(e1, Math.cos(th) * rr).addScaledVector(e2, Math.sin(th) * rr);
      // the canopy is a dull dyed nylon: darker toward the rim where it is wettest, panels a little uneven, and the
      // underside (which sees neither the sky nor the lamps) much darker than the top
      const pan = 0.86 + 0.14 * ((Math.floor(u * 8 + 0.5) * 5) % 3) / 2, under = sideK < 0 ? 0.3 : 1;
      return { p: p.toArray(), w: uw, c: mulc(base, (c.stripe && Math.floor(u * 8 + 0.001) % 2 ? 0.4 : 1) * (0.62 + 0.3 * rib) * pan * (1 - 0.25 * v * v) * under) };
    }, { double: true, outFn: (p) => [p[0] - apex.x + dir.x * 0.5, p[1] - apex.y + dir.y * 0.5 + 0.25, p[2] - apex.z + dir.z * 0.5] });
    const ring = (t, rad) => ({ c: G0.clone().addScaledVector(dir, t).toArray(), rx: rad, rz: rad, bx: e1.toArray(), bz: e2.toArray(), w: uw });
    B.loft('metal', [ring(0, 0.0055), ring(0.76, 0.005), ring(0.82, 0.003)], { n: 5, fixed: true, capB: true, color: col(0x9a9da0) });
    B.loft('leather', [ring(-0.14, 0.004), ring(-0.132, 0.012), ring(-0.03, 0.011), ring(0.035, 0.011), ring(0.04, 0.004)], { n: 6, fixed: true, color: col(0x24180f) });
  }
}
export const UMB = { x: 0.17, y: 1.3, z: 0.2 };   // where the umbrella handle is gripped, in rest-pose character space (x is mirrored for the right hand)

// ---- things worn over the clothes: backpack, scarf --------------------------------------------
function ribbon(B, slot, pts, width, color, wfn, lift = 0.007) {
  const n = pts.length - 1, V3 = THREE.Vector3, P = pts.map((p) => new V3(p[0], p[1], p[2]));
  B.patch(slot, 1, n, (u, v) => {
    const i = Math.round(v * n), p = P[i], t = new V3().subVectors(P[Math.min(n, i + 1)], P[Math.max(0, i - 1)]).normalize();
    const o = new V3(p.x, 0, p.z + 0.02).normalize(), sd = new V3().crossVectors(t, o).normalize();
    const q = p.clone().addScaledVector(sd, (u - 0.5) * width).addScaledVector(o, lift);
    return { p: q.toArray(), w: wfn(q.y) };
  }, { color, double: true, outFn: (p) => [p[0], 0, p[2] + 0.02] });
}
export function buildExtras(B, spec) {
  if (!spec.pack && !spec.scarf) return;
  const g = spec.build.girth, T = { ...TOPS[spec.top.type], ...spec.top }, ease = T.ease + 0.014;
  const backZ = (y) => { const b = bodyAt(y, g); return b.cz - b.b - ease; }, frontZ = (y) => { const b = bodyAt(y, g); return b.cz + b.f + ease; };
  if (spec.pack) {
    const c = col(spec.pack.color ?? 0x1c2330), k = spec.pack.size ?? 1, w = { spine2: 0.45, spine3: 0.55 }, z0 = backZ(1.3);
    const r = (y, rx, rz) => ({ c: [0, y, z0 - rz * k * 0.92 + 0.012], rx: rx * k, rz: rz * k, e: 0.6, w });
    const rings = resample([r(1.045, 0.02, 0.015), r(1.06, 0.125, 0.075), r(1.15, 0.15, 0.095), r(1.3, 0.145, 0.09), r(1.42, 0.13, 0.072), r(1.475, 0.095, 0.05), r(1.49, 0.02, 0.012)], 0.035 / B.detail);
    B.loft('cloth', rings, { n: 16, capA: true, capB: true, uv: [3, 5], disp: (p) => 0.014 * fbm(p[0] * 9, p[1] * 9, p[2] * 9, 2), colorFn: (p, a) => { const zip = Math.sin(a) < -0.2 && (Math.abs(p[1] - 1.36) < 0.007 || Math.abs(p[1] - 1.2) < 0.006) ? 0.45 : 1, pocket = Math.sin(a) < -0.5 && p[1] < 1.2 ? 0.82 : 1; return shade(c, p, 0.16, 12).map((v) => v * zip * pocket); } });
    for (const s of [1, -1]) ribbon(B, 'cloth', [[s * 0.085, 1.455, z0 - 0.02], [s * 0.1, 1.515, -0.045], [s * 0.108, 1.508, 0.02], [s * 0.112, 1.43, frontZ(1.43) - 0.008], [s * 0.122, 1.3, frontZ(1.3)], [s * 0.15, 1.17, frontZ(1.17) - 0.03], [s * 0.168, 1.1, -0.01], [s * 0.13, 1.08, z0]], 0.038, mulc(c, 0.75), torsoW);
  }
  if (spec.scarf) {
    const c = col(spec.scarf), w = { spine3: 0.6, neck: 0.4 };
    const r = (y, k) => ({ c: [0, y, -0.016], rx: 0.066 + 0.05 * k, rz: 0.06 + 0.048 * k, rzb: 0.068 + 0.05 * k, w });
    B.loft('cloth', resample([r(1.45, 0.3), r(1.475, 0.9), r(1.51, 1), r(1.545, 0.85), r(1.572, 0.35), r(1.578, 0.05)], 0.016 / B.detail), { n: 20, uv: [4, 8], disp: (p, a) => 0.014 * fbm(a * 3, p[1] * 40, 2, 2) + 0.005 * Math.sin(p[1] * 170 + a * 2), colorFn: (p) => shade(c, p, 0.22, 25) });
    ribbon(B, 'cloth', [[0.05, 1.5, frontZ(1.46) + 0.03], [0.055, 1.42, frontZ(1.42) + 0.012], [0.06, 1.32, frontZ(1.32) + 0.01], [0.062, 1.22, frontZ(1.22) + 0.012], [0.06, 1.13, frontZ(1.13) + 0.014]], 0.085, mulc(c, 0.88), torsoW, 0.012);
  }
}
