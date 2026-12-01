// The lead character, built as one person rather than from the shared wardrobe: sculpted skin (lead_sculpt.js),
// hair, eyes and nails here, clothes in lead_wear.js.
import { polygonise, sstep } from './sdf.js';
import { leadSculpt, toArm, WR, EYE, EYE_R } from './lead_sculpt.js';
import { fingerBoneName } from './fingers.js';
import { buildTank, tankCover, buildJeans, buildBelt, buildShoes } from './lead_wear.js';
import { col, fbm, lerp, clamp } from './geo.js';


// Turn a polygonised surface into vertices of a builder slot. attr(p, n, out) may move p and n (to the rest pose)
// and fills out.w (weights), out.c (colour), out.uv, out.aux.
export function emit(B, slot, M, attr) {
  const { pos, nrm, quads, n } = M, idx = [], map = new Int32Array(n).fill(-1);
  const P = [], N = [], UV = [], C = [], W = [], AUX = [], p = [0, 0, 0], nn = [0, 0, 0], out = { w: null, c: [1, 1, 1], uv: [0.04, 0.04], aux: [0, 0, 0, 0] };
  const use = (v) => {
    if (map[v] >= 0) return map[v];
    p[0] = pos[v * 3]; p[1] = pos[v * 3 + 1]; p[2] = pos[v * 3 + 2]; nn[0] = nrm[v * 3]; nn[1] = nrm[v * 3 + 1]; nn[2] = nrm[v * 3 + 2];
    out.c = [1, 1, 1]; out.uv = [0.04, 0.04]; out.aux = [0, 0, 0, 0];
    attr(p, nn, out);
    P.push(p[0], p[1], p[2]); N.push(nn[0], nn[1], nn[2]); UV.push(out.uv[0], out.uv[1]); C.push(out.c[0], out.c[1], out.c[2]); W.push(out.w); AUX.push(out.aux[0], out.aux[1], out.aux[2], out.aux[3]);
    return (map[v] = P.length / 3 - 1);
  };
  for (let i = 0; i < quads.length; i += 4) {
    let a = quads[i], b = quads[i + 1], c = quads[i + 2], d = quads[i + 3];
    const ux = pos[c * 3] - pos[a * 3], uy = pos[c * 3 + 1] - pos[a * 3 + 1], uz = pos[c * 3 + 2] - pos[a * 3 + 2], vx = pos[d * 3] - pos[b * 3], vy = pos[d * 3 + 1] - pos[b * 3 + 1], vz = pos[d * 3 + 2] - pos[b * 3 + 2];
    const gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx;
    if (gx * (nrm[a * 3] + nrm[c * 3]) + gy * (nrm[a * 3 + 1] + nrm[c * 3 + 1]) + gz * (nrm[a * 3 + 2] + nrm[c * 3 + 2]) < 0) { const t = b; b = d; d = t; }
    const A = use(a), Bq = use(b), Cq = use(c), Dq = use(d);
    if (ux * ux + uy * uy + uz * uz <= vx * vx + vy * vy + vz * vz) idx.push(A, Bq, Cq, A, Cq, Dq); else idx.push(A, Bq, Dq, Bq, Cq, Dq);
  }
  return B.raw(slot, { pos: P, nrm: N, uv: UV, col: C, w: W, idx, aux: AUX });
}

// ---- skin ----------------------------------------------------------------------------------------
// Tone map of the body. Darker where skin is thicker or shaded by the body itself (knuckles, elbows, the folds of
// the armpit and the neck), lighter and pinker where it carries less pigment (palms, the pads of the fingers).
const PALM = [1.75, 1.95, 2.25];
function handTint(x, y, z, nx, c, aux) {
  const s = x < 0 ? -1 : 1, hx = WR[0] - Math.abs(x), hy = y - WR[1], hz = z - WR[2], pn = -nx * s;   // pn: how far the surface faces the palm side
  const palm = sstep(-0.05, 0.55, pn) * sstep(0.02, -0.012, hy);
  for (let i = 0; i < 3; i++) c[i] *= lerp(1, PALM[i], palm * 0.8);
  aux[0] = Math.max(aux[0], 0.5 * palm);
  return { hx, hy, hz, palm };
}
function skinAttr(L, spec, single, part) {
  const base = single ? col(spec.skin) : [1, 1, 1], q = [0, 0, 0];
  return (p, n, out) => {
    let al = 0;
    if (part === 'body') { al = L.armness(p[0], p[1], p[2]); L.toBind(p, n, al); } else if (part === 'arm' || part === 'hand') al = 1;
    const x = p[0], y = p[1], z = p[2], ax = Math.abs(x), c = out.c, aux = out.aux;
    out.w = L.weights(x, y, z, al);
    let k = 1;
    if (part === 'arm' || part === 'body') {
      k *= 1 - 0.13 * Math.exp(-(((y - 1.158) / 0.03) ** 2)) * sstep(-0.02, -0.06, z) * al;                 // elbow
      k *= 1 - 0.22 * sstep(1.4, 1.34, y) * sstep(0.2, 0.15, ax) * sstep(1.26, 1.33, y) * sstep(0.1, 0.14, ax);   // armpit
      if (al > 0.5 && y < 1.21) aux[0] = 0.4 * Math.exp(-(((y - 1.158) / 0.024) ** 2)) * sstep(-0.02, -0.06, z);
    }
    if (part === 'hand' || (part === 'arm' && y < 0.95)) {
      const h = handTint(x, y, z, n[0], c, aux);
      // knuckles: darker and creased on the back of each joint
      let kn = 0;
      for (let i = 0; i < 5; i++) { const ch = L.chains[i]; for (let j = ch.thumb ? 1 : 0; j < 3; j++) { const J = ch.j[j], d = Math.hypot(h.hx - J.x, h.hy - J.y, h.hz - J.z); kn = Math.max(kn, sstep(ch.r * 1.9, ch.r * 0.9, d)); } }
      kn *= 1 - h.palm;
      k *= 1 - 0.2 * kn; aux[0] = Math.max(aux[0], kn);
    }
    if (part === 'head' || part === 'body') {
      k *= 1 - 0.14 * sstep(1.6, 1.56, y) * sstep(0.02, 0.06, z) * sstep(1.5, 1.54, y);   // under the jaw
      if (part === 'head') { out.uv = [0.5 + x / 0.24, (y - 1.44) / 0.4]; aux[2] = sstep(-0.004, 0.03, z) * sstep(1.535, 1.555, y); aux[3] = 1;
        aux[1] = 0.2 * sstep(0.02, 0.06, z) * Math.max(Math.exp(-((x / 0.04) ** 2) - ((y - 1.728) / 0.022) ** 2), Math.exp(-((x / 0.012) ** 2) - ((y - 1.652) / 0.022) ** 2)); }   // the only skin left with a little shine: forehead and the ridge of the nose
    }
    k *= 1 + 0.07 * fbm(x * 9, y * 9, z * 9, 3);
    c[0] *= base[0] * k; c[1] *= base[1] * k; c[2] *= base[2] * k;
  };
}
export function buildSkin(B, spec, single) {
  const L = leadSculpt(), d = B.detail, q = [0, 0, 0];
  const hA = 0.0054 / d, hH = single ? 0.006 : 0.0023, hF = single ? 0.007 : 0.0019;
  // trunk, shoulders, upper arms (in the lifted pose)
  const cover = tankCover;
  emit(B, 'skin', polygonise(L.body, [0, 1.19, -0.17, 0.37, 1.55, 0.14], hA, { mirror: true, keep: (x, y, z) => {
    if (L.armness(x, y, z) > 0.5) { toArm(Math.abs(x), y, z, q); return q[1] > 1.262; }
    return y < 1.544 && cover(x, y, z) < 0.022;
  } }), skinAttr(L, spec, single, 'body'));
  // arms from mid upper arm to the wrist, then the hands, in the rest pose; mirrored by hand
  const mirrorArm = (M) => { const n = M.n, pos = new Float32Array(n * 6), nrm = new Float32Array(n * 6); pos.set(M.pos); nrm.set(M.nrm); for (let i = 0; i < n; i++) { pos[(n + i) * 3] = -M.pos[i * 3]; pos[(n + i) * 3 + 1] = M.pos[i * 3 + 1]; pos[(n + i) * 3 + 2] = M.pos[i * 3 + 2]; nrm[(n + i) * 3] = -M.nrm[i * 3]; nrm[(n + i) * 3 + 1] = M.nrm[i * 3 + 1]; nrm[(n + i) * 3 + 2] = M.nrm[i * 3 + 2]; } const Q = M.quads.slice(); for (let i = 0; i < M.quads.length; i++) Q.push(M.quads[i] + n); return { pos, nrm, quads: Q, n: n * 2 }; };
  emit(B, 'skin', mirrorArm(polygonise(L.armF, [0.14, 0.9, -0.1, 0.29, 1.29, 0.07], hA, { keep: (x, y) => y <= 1.268 && y > 0.927 })), skinAttr(L, spec, single, 'arm'));
  emit(B, 'skin', mirrorArm(polygonise(L.armF, [0.168, 0.684, -0.052, 0.262, 0.945, 0.138], hH, { keep: (x, y) => y <= 0.931 })), skinAttr(L, spec, single, 'hand'));
  // head: the face and ears finely, the rest of the skull at half the density
  if (single) { emit(B, 'skin', polygonise(L.headF, [0, 1.53, -0.125, 0.1, 1.812, 0.13], hF, { mirror: true, keep: (x, y) => y >= 1.538 }), skinAttr(L, spec, single, 'head')); return; }
  const fine = (y, z) => z > -0.046 && y < 1.752 && y > 1.588 - 0.15 * z;   // (the join runs under the jaw and behind the ear, where it is not seen)
  emit(B, 'skin', polygonise(L.headF, [0, 1.53, -0.05, 0.1, 1.76, 0.13], hF, { mirror: true, keep: (x, y, z) => y >= 1.538 && fine(y, z) }), skinAttr(L, spec, single, 'head'));
  // the coarser part runs a few millimetres under the edge of the fine part and sits a quarter of a millimetre lower, so the join has neither a crack nor two surfaces fighting
  const Mc = polygonise(L.headF, [0, 1.53, -0.125, 0.1, 1.812, 0.11], hF * 2, { mirror: true, keep: (x, y, z) => y >= 1.538 && !fine(y + (y > 1.7 ? 0.007 : -0.007), z - 0.007) });
  for (let i = 0; i < Mc.pos.length; i++) Mc.pos[i] -= Mc.nrm[i] * 0.00025;
  emit(B, 'skin', Mc, skinAttr(L, spec, single, 'head'));
}

// ---- eyes ----------------------------------------------------------------------------------------
function buildEyes(B, spec) {
  for (const s of [1, -1]) {
    const c = [EYE[0] * s, EYE[1], EYE[2]], R = EYE_R, w = { head: 1 }, es = B.slot('eye'), v0 = es.pos.length / 3;
    B.patch('eye', 14, 10, (u, v) => { const th = lerp(-0.75, 0.75, v), ps = lerp(-1.3, 1.3, u); return { p: [c[0] + R * Math.sin(ps) * Math.cos(th), c[1] + R * Math.sin(th), c[2] + R * Math.cos(ps) * Math.cos(th)], w }; }, { outFn: (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]], uv: [1, 1] });
    // the iris is drawn on a front projection; each eye is turned a touch inward and down, as eyes at rest are
    for (let i = v0; i < es.pos.length / 3; i++) { es.uv[i * 2] = 0.5 + (es.pos[i * 3] - c[0] + s * 0.0006) / (2 * R); es.uv[i * 2 + 1] = 0.5 + (es.pos[i * 3 + 1] - c[1] + 0.0004) / (2 * R); }
  }
}

// ---- nails: a thin curved plate on the back of each fingertip, rigid with the last finger bone ----
function buildNails(B, spec) {
  const L = leadSculpt(), sk = col(spec.skin), V3 = (a) => ({ x: a.x, y: a.y, z: a.z });
  for (const s of [1, -1]) {
    const n = s > 0 ? 'L' : 'R';
    L.chains.forEach((c, i) => {
      const d = c.d, ax = c.thumb ? { x: 0, y: 0.848, z: 0.53 } : { x: 0, y: 0, z: 1 };
      const f = { x: ax.y * d.z - ax.z * d.y, y: ax.z * d.x - ax.x * d.z, z: ax.x * d.y - ax.y * d.x }, fl = Math.hypot(f.x, f.y, f.z), nr = { x: -f.x / fl, y: -f.y / fl, z: -f.z / fl };   // the back of the finger
      const b = { x: d.y * nr.z - d.z * nr.y, y: d.z * nr.x - d.x * nr.z, z: d.x * nr.y - d.y * nr.x }, j = c.j[2], Ld = c.len[2], r = c.r, w = { [fingerBoneName(n, i, 2)]: 1 };
      const t0 = 0.36 * Ld, t1 = 0.7 * Ld + 0.5 * 0.72 * r;
      B.patch('nail', 4, 4, (u, v) => {
        const t = lerp(t0, t1, v), rho = lerp(0.86, 0.72, Math.min(1, t / (0.7 * Ld))) * r + 0.0006 - 0.0009 * v * v, th = (u - 0.5) * 1.9 * (1 - 0.25 * v * v), cs = Math.cos(th) * rho, sn = Math.sin(th) * rho;
        const hx = j.x + d.x * t + nr.x * cs + b.x * sn, hy = j.y + d.y * t + nr.y * cs + b.y * sn, hz = j.z + d.z * t + nr.z * cs + b.z * sn, k = v > 0.86 ? 2.4 : 1.25 + 0.25 * (1 - v), e = 1 - 0.25 * Math.abs(u - 0.5);
        return { p: [(WR[0] - hx) * s, WR[1] + hy, WR[2] + hz], w, c: [Math.min(0.6, sk[0] * k * e), Math.min(0.55, sk[1] * k * 1.06 * e), Math.min(0.5, sk[2] * k * 1.12 * e)] };
      }, { outFn: () => [-nr.x * s, nr.y, nr.z], uv: [0, 0] });
    });
  }
}

// ---- hair: short tight coils, cut as a low fade with a squared line across the forehead; a close beard ----
// Returns [density 0..1, length in metres] at a point on the head.
export function hairAt(x, y, z) {
  const ax = Math.abs(x), a = Math.atan2(ax, z) * 180 / Math.PI;
  let edge, d, len;
  if (a < 50) { edge = 1.7535 - 0.0045 * (a / 50) ** 2; d = sstep(edge - 0.003, edge + 0.004, y) * lerp(0.16, 1, sstep(edge, edge + 0.016, y)); len = (0.0012 + 0.0078 * sstep(edge + 0.002, edge + 0.034, y)) * 1.28; }
  else {
    if (a < 74) edge = lerp(1.749, 1.706, Math.pow((a - 50) / 24, 0.8));
    else if (a < 78) edge = lerp(1.706, 1.667, sstep(74, 78, a));
    else if (a < 92) edge = 1.667;
    else if (a < 112) edge = lerp(1.667, 1.703, sstep(92, 104, a));
    else if (a < 138) edge = lerp(1.703, 1.618, sstep(112, 138, a));
    else edge = 1.618 - 0.004 * sstep(150, 180, a);
    const crisp = a < 76 ? 1 : 0, fd = a < 76 ? 0.02 : a > 112 ? 0.055 : 0.03;
    d = sstep(edge - (crisp ? 0.003 : 0.0015), edge + (crisp ? 0.005 : 0.006), y) * lerp(crisp ? 0.16 : 0.1, 1, sstep(edge, edge + fd, y));
    len = (0.0012 + 0.0078 * sstep(edge + 0.004, edge + 0.065, y)) * 1.28;
  }
  return [d, len];
}
function buildHair(B, spec, single) {
  const L = leadSculpt(), M = polygonise(L.headF, [0, 1.53, -0.125, 0.1, 1.812, 0.13], single ? 0.008 : 0.0056, { mirror: true });
  const n = M.n, hd = new Float32Array(n * 2), hc = single ? col(spec.hair.color) : [1, 1, 1];
  for (let i = 0; i < n; i++) { const h = hairAt(M.pos[i * 3], M.pos[i * 3 + 1], M.pos[i * 3 + 2]); hd[i * 2] = h[0]; hd[i * 2 + 1] = h[1]; }
  const SP = 0.0014, NS = single ? 1 : 7;
  for (let sIdx = 0; sIdx < NS; sIdx++) {
    const hgt = single ? 0.004 : 0.0004 + sIdx * SP, quads = [];
    for (let q = 0; q < M.quads.length; q += 4) { let dm = 0, lm = 0; for (let k = 0; k < 4; k++) { const v = M.quads[q + k]; dm = Math.max(dm, hd[v * 2]); lm = Math.max(lm, hd[v * 2 + 1]); } if (dm > 0.03 && lm + 0.0006 > hgt) quads.push(M.quads[q], M.quads[q + 1], M.quads[q + 2], M.quads[q + 3]); }
    const pos = new Float32Array(M.pos.length); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) pos[i * 3 + k] = M.pos[i * 3 + k] + M.nrm[i * 3 + k] * hgt;
    let vi = 0; const order = [];
    emit(B, single ? 'hair' : 'shell', { pos, nrm: M.nrm, quads, n }, (p, nn, out) => {
      // (emit visits vertices in first-use order; find this one's density by position)
      const h = hairAt(p[0] - nn[0] * hgt, p[1] - nn[1] * hgt, p[2] - nn[2] * hgt), t = Math.min(1, hgt / Math.max(h[1], 1e-4));
      out.w = { head: 1 }; out.uv = [h[0], hgt]; const k = single ? 0.6 * h[0] : 1; out.c = [hc[0] * k, hc[1] * k, hc[2] * k];
    });
  }
}

export function buildLead(B, spec, single) {
  const t0 = performance.now();
  buildJeans(B, spec, single); const tj = B.tris; buildBelt(B, spec, single); buildShoes(B, spec, single); const t0b = B.tris;
  buildSkin(B, spec, single); const t1 = B.tris;
  if (!single) { buildEyes(B, spec); buildNails(B, spec); }
  buildHair(B, spec, single); const t2 = B.tris;
  buildTank(B, spec, single);
  if (!single) globalThis.__leadStats = { ms: Math.round(performance.now() - t0), jeans: tj, beltShoes: t0b - tj, skin: t1 - t0b, hair: t2 - t1, tank: B.tris - t2, total: B.tris };
  if (!single) console.log('[characters] lead built in ' + (performance.now() - t0).toFixed(0) + ' ms, ' + Math.round(B.tris) + ' tris');
}
