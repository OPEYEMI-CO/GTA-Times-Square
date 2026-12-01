// What the lead wears: a white ribbed tank top fitted over the sculpted torso and tucked in, blue jeans,
// a brown leather belt, white low-top trainers. Garment surfaces are grids with real cut edges (not skipped quads),
// so armholes, necklines and hems are clean curves that take a binding.
import { sstep } from './sdf.js';
import { leadSculpt, torsoCz } from './lead_sculpt.js';
import { fbm, lerp, clamp } from './geo.js';

const ridge = (x) => { const s = 0.5 + 0.5 * Math.sin(x); return s * s * s - 0.3; };
const qe = (t) => { t = clamp(t, 0, 1); return Math.sqrt(1 - (1 - t) * (1 - t)); };
const WHITE = [0.7, 0.695, 0.665];

// ---- shared shape of the waist: the inside of the jeans' waistband, which the tucked top must stay within ----
const WP = 2.25;
export const PELVIS = [ // [y, half-width, front, back, centre z]
  [1.054, 0.1565, 0.1045, 0.1035, -0.0047], [1.03, 0.1585, 0.1045, 0.105, -0.0035], [1.005, 0.161, 0.1045, 0.108, -0.0022], [0.96, 0.17, 0.104, 0.118, -0.001],
  [0.92, 0.176, 0.102, 0.126, 0], [0.875, 0.177, 0.099, 0.125, 0], [0.83, 0.176, 0.096, 0.112, 0],
];
export function pelvisAt(y) {
  let i = 0; while (i < PELVIS.length - 2 && PELVIS[i + 1][0] > y) i++;
  const a = PELVIS[i], b = PELVIS[i + 1], t = clamp((y - a[0]) / (b[0] - a[0]), 0, 1), s = t * t * (3 - 2 * t) * 0.5 + t * 0.5;
  return { rx: lerp(a[1], b[1], s), f: lerp(a[2], b[2], s), b: lerp(a[3], b[3], s), cz: lerp(a[4], b[4], s) };
}
// distance from the trunk's axis to the waistband along a horizontal ray at angle a (a = PI/2 is the front)
export function waistR(a, y) { const P = pelvisAt(y), c = Math.abs(Math.cos(a)), s = Math.sin(a); return Math.pow(Math.pow(c / P.rx, WP) + Math.pow(Math.abs(s) / (s > 0 ? P.f : P.b), WP), -1 / WP); }

// ---- tank top ------------------------------------------------------------------------------------
const ZR = -0.022, XN = 0.086, XA = 0.13, RIBS = 232, Y0 = 1.03, YP = 1.4;
// > 0 where a point of the trunk is under the cloth (about how far in from the nearest edge), < 0 in an opening
export function tankCover(x, y, z) {
  const ax = Math.abs(x), front = z > ZR, yN = front ? 1.37 : 1.378, tN = front ? 1.452 : 1.462;
  const hN = Math.max(ax - XN * Math.pow(qe((y - yN) / (tN - yN)), 0.9), yN - y);
  let A = 0.3; if (y > 1.295) A = XA + (0.178 - XA) * Math.pow(1 - clamp((y - 1.295) / 0.135, 0, 1), front ? 3.0 : 4.2) - (front ? 0 : 0.008 * Math.sin(Math.PI * clamp((y - 1.31) / 0.14, 0, 1)));
  return Math.min(hN, A - ax);
}

// Mesh a parametric surface P(u, v) over a grid, keeping only where R >= 0; cells that straddle the edge are cut
// exactly along it. Returns { V: [{u, v, p}], idx, edges: [[a, b], ...] } (edges: the cut boundary, as vertex pairs).
function trimGrid(nu, nv, P, R) {
  const V = [], val = new Float32Array((nu + 1) * (nv + 1)), id = new Int32Array((nu + 1) * (nv + 1)).fill(-1), idx = [], edges = [], cross = new Map();
  const node = (i, j) => i + (nu + 1) * j;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = P(u, v), r = R(p, u, v); val[node(i, j)] = r; if (r >= 0) { id[node(i, j)] = V.length; V.push({ u, v, p }); } }
  const cut = (i0, j0, i1, j1) => {
    const k = node(i0, j0) < node(i1, j1) ? node(i0, j0) + '_' + node(i1, j1) : node(i1, j1) + '_' + node(i0, j0);
    if (cross.has(k)) return cross.get(k);
    let a = 0, b = 1, ra = val[node(i0, j0)], rb = val[node(i1, j1)], t = ra / (ra - rb), p = null, u = 0, v = 0;
    for (let it = 0; it < 4; it++) { // refine the crossing on the true surface
      u = lerp(i0, i1, t) / nu; v = lerp(j0, j1, t) / nv; p = P(u, v); const r = R(p, u, v);
      if ((r >= 0) === (ra >= 0)) { a = t; ra = r; } else { b = t; rb = r; }
      t = a + (b - a) * ra / (ra - rb);
    }
    V.push({ u, v, p }); cross.set(k, V.length - 1); return V.length - 1;
  };
  const C = [[0, 0], [1, 0], [1, 1], [0, 1]];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const poly = [], cuts = [];
    for (let c = 0; c < 4; c++) {
      const i0 = i + C[c][0], j0 = j + C[c][1], i1 = i + C[(c + 1) % 4][0], j1 = j + C[(c + 1) % 4][1], in0 = val[node(i0, j0)] >= 0, in1 = val[node(i1, j1)] >= 0;
      if (in0) poly.push(id[node(i0, j0)]);
      if (in0 !== in1) { const x = cut(i0, j0, i1, j1); poly.push(x); cuts.push(x); }
    }
    for (let k = 1; k < poly.length - 1; k++) idx.push(poly[0], poly[k], poly[k + 1]);
    if (cuts.length === 2) edges.push(cuts);
  }
  return { V, idx, edges };
}
// join edge segments into polylines (vertices matched by position, so a seam in the grid does not break a line)
function chainEdges(V, edges) {
  const key = (i) => { const p = V[i].p; return Math.round(p[0] * 2e4) + '_' + Math.round(p[1] * 2e4) + '_' + Math.round(p[2] * 2e4); };
  const adj = new Map(), rep = new Map();
  for (const [a, b] of edges) { const ka = key(a), kb = key(b); if (ka === kb) continue; rep.set(ka, a); rep.set(kb, b); (adj.get(ka) || adj.set(ka, []).get(ka)).push(kb); (adj.get(kb) || adj.set(kb, []).get(kb)).push(ka); }
  const seen = new Set(), lines = [];
  const walk = (start) => { const line = [start]; seen.add(start); let cur = start; for (;;) { const nx = (adj.get(cur) || []).find((k) => !seen.has(k)); if (!nx) break; seen.add(nx); line.push(nx); cur = nx; } return line; };
  for (const [k, n] of adj) if (n.length === 1 && !seen.has(k)) lines.push(walk(k));
  for (const k of adj.keys()) if (!seen.has(k)) { const l = walk(k); l.closed = true; lines.push(l); }
  return lines.map((l) => { const o = l.map((k) => rep.get(k)); o.closed = l.closed; return o; });
}
// smooth vertex normals of a triangle soup, oriented away from `inside(p)`
function meshNormals(V, idx, outward) {
  const N = new Float32Array(V.length * 3);
  for (let t = 0; t < idx.length; t += 3) {
    const a = V[idx[t]].p, b = V[idx[t + 1]].p, c = V[idx[t + 2]].p, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const o = outward(a);
    if (nx * o[0] + ny * o[1] + nz * o[2] < 0) { nx = -nx; ny = -ny; nz = -nz; const s = idx[t + 1]; idx[t + 1] = idx[t + 2]; idx[t + 2] = s; }
    for (const q of [idx[t], idx[t + 1], idx[t + 2]]) { N[q * 3] += nx; N[q * 3 + 1] += ny; N[q * 3 + 2] += nz; }
  }
  for (let i = 0; i < V.length; i++) { const l = Math.hypot(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]) || 1; N[i * 3] /= l; N[i * 3 + 1] /= l; N[i * 3 + 2] /= l; }
  return N;
}
// vertices welded by position share one normal (the seam column of a closed grid)
function weldNormals(V, N) {
  const m = new Map();
  for (let i = 0; i < V.length; i++) { const p = V[i].p, k = Math.round(p[0] * 2e4) + '_' + Math.round(p[1] * 2e4) + '_' + Math.round(p[2] * 2e4); (m.get(k) || m.set(k, []).get(k)).push(i); }
  for (const g of m.values()) if (g.length > 1) { let x = 0, y = 0, z = 0; for (const i of g) { x += N[i * 3]; y += N[i * 3 + 1]; z += N[i * 3 + 2]; } const l = Math.hypot(x, y, z) || 1; for (const i of g) { N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l; } }
}
// push sculpt-space vertices (cloth on the trunk) into a builder slot, bound like the skin under them
function emitCloth(B, slot, V, N, idx, attr, wfix) {
  const L = leadSculpt(), pos = [], nrm = [], uv = [], colr = [], W = [], p = [0, 0, 0], n = [0, 0, 0];
  for (let i = 0; i < V.length; i++) {
    p[0] = V[i].p[0]; p[1] = V[i].p[1]; p[2] = V[i].p[2]; n[0] = N[i * 3]; n[1] = N[i * 3 + 1]; n[2] = N[i * 3 + 2];
    const al = p[1] > 1.33 ? L.armness(p[0], p[1], p[2]) * sstep(1.33, 1.4, p[1]) : 0; L.toBind(p, n, al);   // below the armpit cloth stays with the ribs, whatever the arm does
    const a = attr(V[i], i);
    pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); uv.push(a.uv[0], a.uv[1]); colr.push(a.c[0], a.c[1], a.c[2]); const w = L.weights(p[0], p[1], p[2], al); W.push(wfix ? wfix(p, w) : w);
  }
  B.raw(slot, { pos, nrm, uv, col: colr, w: W, idx });
}

export function buildTank(B, spec, single) {
  const L = leadSculpt(), T = L.trunk, d = single ? 0.4 : 1, base = WHITE;
  const nu = Math.round(168 * d / 4) * 4, nT = Math.round(68 * d), nA = Math.round(24 * d), nv = nT + nA, v1 = nT / nv;
  const subT = T.subset(0, 1.2, 0, 0.32), ctxA = L.body.prep(0.1, 1.42, 0, 0.3), BF = (x, y, z) => L.body.at(ctxA, x, y, z);
  const ang = (u) => 2 * Math.PI * (u - 0.5) + Math.PI / 2;
  // how far the body reaches from its axis, on a grid of angle x height
  const rb = new Float32Array((nu + 1) * (nT + 1));
  for (let j = 0; j <= nT; j++) { const y = lerp(Y0, YP, j / nT), cz = torsoCz(y); for (let i = 0; i < nu; i++) { const a = ang(i / nu), ca = Math.cos(a), sa = Math.sin(a); let lo = 0.03, hi = 0.26; for (let it = 0; it < 15; it++) { const m = (lo + hi) / 2; if (T.at(subT, ca * m, y, cz + sa * m) < 0) lo = m; else hi = m; }
      let r = (lo + hi) / 2;
      if (y > 1.3) { // above the armpit's floor the arm's flesh runs into the chest: take the first surface outward of the bare trunk
        let p0 = r - 0.004, p1 = -1; for (let q = r - 0.002; q < r + 0.031; q += 0.002) { if (BF(ca * q, y, cz + sa * q) > 0) { p1 = q; break; } p0 = q; }
        if (p1 < 0) r += 0.03; else { for (let it = 0; it < 8; it++) { const m = (p0 + p1) / 2; if (BF(ca * m, y, cz + sa * m) < 0) p0 = m; else p1 = m; } r = (p0 + p1) / 2; }
      }
      rb[i + (nu + 1) * j] = r; } rb[nu + (nu + 1) * j] = rb[(nu + 1) * j]; }
  // cloth does not follow hollows: it spans from high point to high point (a soft maximum over a hand's width), then relaxes
  const rc = new Float32Array(rb.length), wu = Math.max(2, Math.round(0.04 / (2 * Math.PI * 0.14 / nu))), wv = Math.max(2, Math.round(0.03 / ((YP - Y0) / nT)));
  for (let j = 0; j <= nT; j++) for (let i = 0; i <= nu; i++) {
    let s = 0, n = 0;
    for (let dj = -wv; dj <= wv; dj++) for (let di = -wu; di <= wu; di++) { const jj = clamp(j + dj, 0, nT), ii = ((i + di) % nu + nu) % nu, k = 1 - Math.max(Math.abs(di) / (wu + 1), Math.abs(dj) / (wv + 1)); s += k * Math.pow(rb[ii + (nu + 1) * jj], 10); n += k; }
    const y = lerp(Y0, YP, j / nT);
    rc[i + (nu + 1) * j] = Math.max(rb[i + (nu + 1) * j], lerp(rb[i + (nu + 1) * j], Math.pow(s / n, 0.1), Math.sin(ang(i / nu)) < 0 ? 0.5 : 0.85));
  }
  // Round the front and back of the armpit the body folds back on itself; cloth cannot, it spans the hollow. So along
  // every row the cloth only ever moves outward from the centre line to the side seam (which also keeps the ribs in order).
  for (let j = 0; j <= nT; j++) {
    const o = (nu + 1) * j, q = nu / 4; let xp = 0;
    for (let i = nu / 2 - 1; i >= q; i--) { const c = Math.max(0.05, Math.cos(ang(i / nu))); if (rc[o + i] * c < xp + 0.0003) rc[o + i] = Math.min(rb[o + i] + 0.045, (xp + 0.0003) / c); xp = rc[o + i] * c; }
    xp = 0; for (let i = 1; i <= q; i++) { const c = Math.max(0.05, Math.cos(ang(i / nu))); if (rc[o + i] * c < xp + 0.0003) rc[o + i] = Math.min(rb[o + i] + 0.045, (xp + 0.0003) / c); xp = rc[o + i] * c; }
    rc[o + q] = Math.max(rc[o + q], rc[o + q + 1] * Math.cos(ang((q + 1) / nu)), rc[o + q - 1] * Math.cos(ang((q - 1) / nu)));
    for (let i = 0; i < nu / 2; i++) rc[o + nu - i] = rc[o + i];
  }
  const rAt = (u, t) => { // bilinear, periodic in u; t in [0, 1] up the tube
    const fu = ((u % 1) + 1) % 1 * nu, i = Math.min(nu - 1, Math.floor(fu)), a = fu - i, fj = clamp(t, 0, 1) * nT, j = Math.min(nT - 1, Math.floor(fj)), b = fj - j, o = i + (nu + 1) * j;
    return (rc[o] * (1 - a) + rc[o + 1] * a) * (1 - b) + (rc[o + nu + 1] * (1 - a) + rc[o + nu + 2] * a) * b;
  };
  const tube = (u, t) => {
    const a = ang(u), y = lerp(Y0, YP, t), cz = torsoCz(y), side = Math.abs(Math.cos(a));
    let r = rAt(u, t) + 0.0028 + 0.003 * sstep(1.3, 1.12, y);
    r += 0.0105 * Math.exp(-(((y - 1.083) / 0.024) ** 2)) * (0.6 + 0.8 * (0.5 + fbm(a * 2.2, 3.1, 0.7, 2)));                                   // bloused over the belt
    r += 0.0042 * ridge(a * 24 + 5 * fbm(a * 2.5, y * 7, 1.3, 2)) * sstep(1.2, 1.085, y) * sstep(1.05, 1.07, y);                              // folds gathered into the tuck
    r += 0.0028 * ridge(y * 95 + 4 * fbm(a * 3, y * 5, 4.1, 2) + a * 3) * side * side * sstep(1.26, 1.14, y) * sstep(1.06, 1.1, y);            // creases at the sides of the waist
    r += 0.0016 * ridge(y * 60 - Math.abs(Math.cos(a)) * 9 + 3 * fbm(a * 2, y * 4, 9.3, 2)) * sstep(1.2, 1.27, y) * sstep(1.33, 1.29, y) * (Math.sin(a) < 0 ? 1 : 0.5);   // slight drag across the back and chest
    r = lerp(Math.min(r, waistR(a, y) - 0.0035), r, sstep(1.05, 1.072, y));
    return [Math.cos(a) * r, y, cz + Math.sin(a) * r];
  };
  const F = BF;
  // Over the shoulder the cloth is found by casting rays from a pivot inside the chest, in the plane of each rib:
  // forward at the height where the tube ends, straight up at the shoulder seam. It spans hollows (the dip behind
  // the collarbone) instead of following them.
  const cast = (x, th) => {
    const dy = Math.sin(th), dz = Math.cos(th); let p0 = 0.04, p1 = -1;
    for (let q = 0.05; q < 0.21; q += 0.005) { if (F(x, YP + dy * q, ZR + dz * q) > 0) { p1 = q; break; } p0 = q; }
    if (p1 < 0) return 0.2;
    for (let it = 0; it < 8; it++) { const m = (p0 + p1) / 2; if (F(x, YP + dy * m, ZR + dz * m) < 0) p0 = m; else p1 = m; }
    return (p0 + p1) / 2;
  };
  const D = Math.PI / 2 / nA, colCache = new Map();
  const topY = (x) => YP + cast(x, Math.PI / 2) + 0.003;
  const P = (u, v) => {
    if (v <= v1) return tube(u, v / v1);
    let c = colCache.get(u); if (!c) { const b = tube(u, 1); c = { b, front: b[2] > ZR, m: new Map() }; if (colCache.size < 6000) colCache.set(u, c); }
    const x = c.b[0], ph = (v - v1) / (1 - v1) * Math.PI / 2;
    const rho = (p) => { p = clamp(p, 0, Math.PI / 2); const k = Math.round(p / D * 64); let r = c.m.get(k); if (r === undefined) { r = cast(x, c.front ? p : Math.PI - p); c.m.set(k, r); } return r; };
    const span = (p) => { const r0 = rho(p); return lerp(Math.max(r0, 0.5 * (rho(p - 2 * D) + rho(p + 2 * D)), 0.5 * (rho(p - 4 * D) + rho(p + 4 * D))), r0, sstep(1.05, 1.57, p)); };
    if (c.r0 === undefined) c.r0 = span(0);
    const r = span(ph) + 0.003 + (Math.abs(c.b[2] - ZR) - c.r0 - 0.003) * (1 - sstep(0, 0.7, ph)), th = c.front ? ph : Math.PI - ph;
    return [x, YP + Math.sin(th) * r, ZR + Math.cos(th) * r];
  };
  const G = trimGrid(nu, nv, P, (p) => tankCover(p[0], p[1], p[2]));
  const out = (p) => [p[0], p[1] > 1.4 ? 0.6 : 0, p[2] - torsoCz(p[1])];
  const N = meshNormals(G.V, G.idx, out); weldNormals(G.V, N);
  const vLen = (v) => (v <= v1 ? (YP - Y0) * v / v1 : (YP - Y0) + (v - v1) / (1 - v1) * 0.14);
  const shade = (p) => { const k = 1 - 0.1 * sstep(1.1, 1.055, p[1]) - 0.12 * sstep(0.02, 0.0, tankCover(p[0], p[1], p[2])); return [base[0] * k, base[1] * k, base[2] * k]; };
  // where it is tucked in, the cloth moves with the waistband and nothing else
  const tuck = (p, w) => { const k = sstep(1.105, 1.06, p[1]); if (k <= 0) return w; const o = { hips: k }; for (const b in w) o[b] = (o[b] || 0) + w[b] * (1 - k); return o; };
  emitCloth(B, single ? 'cloth' : 'rib', G.V, N, G.idx, (q) => ({ uv: [q.u * RIBS, vLen(q.v)], c: shade(q.p) }), tuck);
  if (single) return;
  // bindings: a folded band of the same rib sewn round the neck and each armhole, with its own thickness
  const lines = chainEdges(G.V, G.edges), R = (u, v) => { const p = P(u, clamp(v, 0, 1)); return tankCover(p[0], p[1], p[2]); };
  for (const line of lines) {
    if (line.length < 4) continue;
    const BV = [], bidx = [], BN = [], prof = [[0.0098, 0.0003, 0.82], [0.0088, 0.0014, 1], [0.0046, 0.0017, 1.04], [0.0006, 0.0016, 1], [-0.0007, 0.0006, 0.9], [-0.0002, -0.0016, 0.7]];
    let s = 0;
    line.forEach((vi, k) => {
      const q = G.V[vi], e = 0.006;
      if (k) { const a = G.V[line[k - 1]].p; s += Math.hypot(q.p[0] - a[0], q.p[1] - a[1], q.p[2] - a[2]); }
      let gu = R(q.u + e, q.v) - R(q.u - e, q.v), gv = R(q.u, q.v + e) - R(q.u, q.v - e); const gl = Math.hypot(gu, gv) || 1; gu /= gl; gv /= gl;
      const q1 = P(q.u + gu * e, clamp(q.v + gv * e, 0, 1)), dl = Math.hypot(q1[0] - q.p[0], q1[1] - q.p[1], q1[2] - q.p[2]) || 1e-3, ti = [(q1[0] - q.p[0]) / dl, (q1[1] - q.p[1]) / dl, (q1[2] - q.p[2]) / dl];
      const n = [N[vi * 3], N[vi * 3 + 1], N[vi * 3 + 2]];
      for (const [w, lift, kc] of prof) {
        let p;
        if (w > 0.001) { const f = w / dl * e; p = P(q.u + gu * f, clamp(q.v + gv * f, 0, 1)).slice(); } else p = [q.p[0] + ti[0] * w, q.p[1] + ti[1] * w, q.p[2] + ti[2] * w];
        BV.push({ p: [p[0] + n[0] * lift, p[1] + n[1] * lift, p[2] + n[2] * lift], uv: [s / 0.0021, w], k: kc });
      }
      if (k) { const a = (k - 1) * prof.length, b = k * prof.length; for (let j = 0; j < prof.length - 1; j++) bidx.push(a + j, b + j, b + j + 1, a + j, b + j + 1, a + j + 1); }
    });
    const bn = meshNormals(BV, bidx, out);
    emitCloth(B, 'rib', BV, bn, bidx, (q) => ({ uv: q.uv, c: [base[0] * q.k, base[1] * q.k, base[2] * q.k] }));
  }
  // seams: across the top of each shoulder, and down each side
  const seam = (pts, w, lift) => {
    const SV = [], sidx = [];
    pts.forEach(([p, t], k) => { const l = Math.hypot(t[0], t[1], t[2]) || 1; for (const [o, h, kc] of [[-1, 0.0002, 0.84], [0, 1, 0.98], [1, 0.0002, 0.84]]) SV.push({ p: [p[0] + t[0] / l * o * w, p[1] + t[1] / l * o * w + (h === 1 ? lift : h), p[2] + t[2] / l * o * w], k: kc, uv: [k * 0.6, 0] }); if (k) { const a = (k - 1) * 3, b = k * 3; for (let j = 0; j < 2; j++) sidx.push(a + j, b + j, b + j + 1, a + j, b + j + 1, a + j + 1); } });
    emitCloth(B, 'rib', SV, meshNormals(SV, sidx, out), sidx, (q) => ({ uv: q.uv, c: [base[0] * q.k, base[1] * q.k, base[2] * q.k] }));
  };
  for (const sg of [1, -1]) {
    const top = []; for (let k = 0; k <= 10; k++) { const x = sg * lerp(XN + 0.001, XA - 0.001, k / 10), y = topY(x); top.push([[x, y, ZR], [0, 0, 1]]); } seam(top, 0.0022, 0.0012);
    const side = [], u = sg > 0 ? 0.25 : 0.75; for (let k = 0; k <= 40; k++) { const t = lerp(0.08, 0.72, k / 40), p = tube(u, t); side.push([[p[0] * 1.006, p[1], p[2]], [0, 0, 1]]); } seam(side, 0.002, 0);
  }
}

// ---- generic grid surface in the rest pose ---------------------------------------------------------
// fn(i, j) -> { p, w, c, uv }; returns the builder's first vertex index. Normals are smooth and welded where vertices coincide.
function gridSurf(B, slot, nu, nv, fn, out, { weld = true, aux = null } = {}) {
  const V = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) V.push(fn(i, j));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = i + (nu + 1) * j, b = a + nu + 1; idx.push(a, b, b + 1, a, b + 1, a + 1); }
  const N = meshNormals(V, idx, out); if (weld) weldNormals(V, N);
  const pos = [], uv = [], colr = [], W = [];
  for (const v of V) { pos.push(v.p[0], v.p[1], v.p[2]); uv.push(v.uv ? v.uv[0] : 0, v.uv ? v.uv[1] : 0); const c = v.c || [1, 1, 1]; colr.push(c[0], c[1], c[2]); W.push(v.w); }
  return B.raw(slot, { pos, nrm: N, uv, col: colr, w: W, idx, aux: aux ? new Float32Array(V.length * 4).map((_, k) => aux[k % 4]) : null });
}
const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
function tableAt(T, y) { // rows sorted by descending y; Catmull-Rom on every column after the first
  let i = 0; while (i < T.length - 2 && T[i + 1][0] > y) i++;
  const a = T[Math.max(0, i - 1)], b = T[i], c = T[i + 1], d = T[Math.min(T.length - 1, i + 2)], t = clamp((y - b[0]) / (c[0] - b[0]), 0, 1), o = [y];
  for (let k = 1; k < b.length; k++) { const lo = Math.min(b[k], c[k]), hi = Math.max(b[k], c[k]); o.push(clamp(cr(a[k], b[k], c[k], d[k], t), lo - (hi - lo) * 0.1, hi + (hi - lo) * 0.1)); }
  return o;
}

// ---- jeans -----------------------------------------------------------------------------------------
// Each leg is one surface from waistband to hem. Above the crotch its outer side follows half the pelvis and its
// inner side is the flat plane between the legs, so the two legs meet exactly on the centre seams.
const LEG = [ // [y, centre x, centre z, rx, rz front, rz back] of the left leg (a relaxed fit: room in the thigh, straight from the knee)
  [0.94, 0.082, -0.005, 0.104, 0.108, 0.126], [0.86, 0.09, 0, 0.1, 0.105, 0.115], [0.795, 0.098, 0, 0.096, 0.101, 0.103], [0.7, 0.102, 0.002, 0.093, 0.097, 0.096],
  [0.585, 0.102, 0.004, 0.085, 0.088, 0.086], [0.5, 0.102, 0.006, 0.08, 0.083, 0.08], [0.42, 0.102, 0.002, 0.078, 0.077, 0.082], [0.33, 0.102, 0, 0.077, 0.074, 0.082],
  [0.2, 0.102, -0.004, 0.075, 0.075, 0.077], [0.115, 0.102, -0.008, 0.076, 0.081, 0.078], [0.066, 0.102, -0.008, 0.078, 0.086, 0.08],
];
export const JEANS = {
  UO: 0.66, TOP: 1.054, HEM: 0.066, V0: 0.04, VH: 1.03,
  // atlas: the left leg's outer side fills u 0..0.43 of the left half, its inner side the rest; same for the right leg in the right half
  uv(k, u, y) { const U = u < this.UO ? 0.86 * u / this.UO : 0.86 + 0.14 * (u - this.UO) / (1 - this.UO); return [(k + 0.004 + 0.992 * U) / 2, (y - this.V0) / this.VH]; },
  yoke: (s) => lerp(0.953, 0.992, clamp(s / 0.5, 0, 1)),
  // back pocket: 1 inside, 0 outside, soft over `e`
  pocket(s, y, e = 0.004) {
    const cs = 0.19, top = 0.948 + (s - cs) * 0.03, half = 0.132 * lerp(0.9, 1, clamp((y - 0.83) / 0.12, 0, 1)), ds = half - Math.abs(s - cs);
    const bot = 0.797 + Math.abs(s - cs) / 0.132 * 0.03;
    return sstep(0, e * 2, ds * 0.5) * sstep(0, e, top - y) * sstep(0, e, y - bot);
  },
  flyEdge: (y) => (y > 0.878 ? 0.925 : y > 0.846 ? 0.925 + 0.075 * (1 - Math.sqrt(Math.max(0, 1 - ((0.878 - y) / 0.032) ** 2))) : 2),
  scoop: (y) => (y > 1.006 || y < 0.9 ? -1 : 0.5 + 0.3 * Math.pow((y - 0.9) / 0.106, 1.7)),   // the front pocket opening: s of its edge at height y
  loops: [0.3, 0.56, 0.86],   // belt loops, as s along each leg's outer side (plus one on the centre back)
};
function legRing(u, y) { // left leg: point of the ring at parameter u, and the outward direction there
  const UO = JEANS.UO, P = pelvisAt(Math.max(y, 0.83)), Lr = tableAt(LEG, Math.min(y, 0.94)), m = sstep(0.87, 0.775, y), e = 2 / WP;
  let px, pz, lx, lz, s = -1;
  if (u <= UO) {
    s = u / UO; const a = -Math.PI / 2 + Math.PI * s, c = Math.cos(a), sn = Math.sin(a);
    px = P.rx * Math.pow(Math.max(0, c), e); pz = P.cz + (sn > 0 ? P.f : -P.b) * Math.pow(Math.abs(sn), e);
    lx = Lr[1] + Lr[3] * c; lz = Lr[2] + (sn > 0 ? Lr[4] : Lr[5]) * sn;
  } else {
    const t = (u - UO) / (1 - UO), a = Math.PI / 2 + Math.PI * t, c = Math.cos(a), sn = Math.sin(a);
    px = 0; pz = P.cz + lerp(P.f, -P.b, t * t * (3 - 2 * t));
    lx = Lr[1] + Lr[3] * c; lz = Lr[2] + (sn > 0 ? Lr[4] : Lr[5]) * sn;
  }
  const x = lerp(px, lx, m), z = lerp(pz, lz, m), cx = lerp(0.07, Lr[1], m), cz = lerp(P.cz, Lr[2], m);
  let ox = x - cx, oz = z - cz; if (s < 0 && m < 0.05) { ox = -1; oz = 0; } const l = Math.hypot(ox, oz) || 1;
  return { x, z, ox: ox / l, oz: oz / l, s, m };
}
function legWeights(n, x, y) {
  const T = 'thigh' + n, S = 'shin' + n, F = 'foot' + n;
  let th = y > 1.045 ? 0 : y > 0.94 ? lerp(0, 0.2, (1.045 - y) / 0.105) : y > 0.86 ? lerp(0.2, 0.55, (0.94 - y) / 0.08) : y > 0.795 ? lerp(0.55, 0.88, (0.86 - y) / 0.065) : y > 0.7 ? lerp(0.88, 1, (0.795 - y) / 0.095) : 1;
  th *= lerp(1, sstep(0.003, 0.08, Math.abs(x)), sstep(0.8, 0.845, y));
  if (y > 0.585) return { hips: 1 - th, [T]: th };
  const sh = y > 0.5 ? lerp(0, 0.5, (0.585 - y) / 0.085) : y > 0.42 ? lerp(0.5, 1, (0.5 - y) / 0.08) : 1, ft = 0.2 * sstep(0.2, 0.07, y);
  return { [T]: 1 - sh, [S]: sh * (1 - ft), [F]: sh * ft };
}
export function buildJeans(B, spec, single) {
  const d = single ? 0.35 : 1, nO = Math.round(54 * d), nM = Math.round(16 * d), nu = nO + nM, ys = [];
  for (let y = JEANS.TOP; y > 0.3; y -= 0.0095 / d) ys.push(y);
  for (let y = 0.3; y > JEANS.HEM + 0.002; y -= 0.005 / d) ys.push(y);
  ys.push(JEANS.HEM, JEANS.HEM - 0.0005, JEANS.HEM + 0.012);   // the hem turns under
  const nv = ys.length - 1, base = single ? [0.016, 0.024, 0.045] : [1, 1, 1];
  for (const sg of [1, -1]) {
    const n = sg > 0 ? 'L' : 'R', k = sg > 0 ? 0 : 1;
    gridSurf(B, single ? 'cloth' : 'denim', nu, nv, (i, j) => {
      const u = i <= nO ? JEANS.UO * i / nO : JEANS.UO + (1 - JEANS.UO) * (i - nO) / nM, y = ys[j], under = j >= nv - 1, R = legRing(u, y), s = R.s;
      const front = Math.max(0, R.oz), back = Math.max(0, -R.oz), a = Math.atan2(R.oz, R.ox), px = R.x * sg;
      let dd = 0;
      if (s >= 0 || R.m > 0.5) {
        dd += 0.009 * fbm(px * 13 + 7.3 + sg * 5, y * 30, R.z * 13 - sg * 5, 3) * (0.5 + sstep(0.9, 0.3, y)) * sstep(1.0, 0.965, y);
        dd += 0.0085 * ridge(y * 105 + 4 * fbm(px * 9, y * 6, R.z * 9, 2)) * sstep(0.26, 0.1, y);                                                    // stacking over the shoe
        dd += 0.012 * ridge(y * 80 + a * 2) * sstep(0.14, 0, Math.abs(y - 0.5)) * (R.oz < 0 ? 1 : 0.3);                                            // behind the knee
        dd += 0.006 * ridge(y * 38 + Math.cos(a) * 3 + 2 * fbm(px * 7, y * 5, R.z * 7, 2)) * back * sstep(0.56, 0.64, y) * sstep(0.84, 0.76, y);   // drag under the seat
        dd += 0.0036 * ridge((y - 0.83) * 95 - Math.abs(R.x) * 70 + 2 * fbm(px * 6, y * 6, 1.7, 2)) * front * sstep(0.74, 0.8, y) * sstep(0.95, 0.87, y) * sstep(0.02, 0.07, Math.abs(R.x));   // whiskers at the hip
        dd += 0.005 * Math.exp(-(((y - 0.5) / 0.035) ** 2)) * front * front - 0.006 * Math.exp(-(((y - 0.832) / 0.02) ** 2)) * back * sstep(0.02, 0.08, Math.abs(R.x));
      }
      if (s >= 0 && !single) { // construction: waistband, yoke, pocket, outseam, fly, front pocket edge
        dd += 0.0016 * sstep(1.004, 1.007, y);
        if (s < 0.52) dd += 0.0012 * Math.exp(-(((y - JEANS.yoke(s)) / 0.003) ** 2)) * sstep(1.004, 0.998, y);
        dd += 0.0012 * JEANS.pocket(s, y);
        dd += 0.0011 * Math.exp(-(((s - 0.5) * 0.5 / 0.0045) ** 2)) * sstep(1.004, 0.998, y);
        if (sg > 0 && y < 1.004 && s > JEANS.flyEdge(y)) dd += 0.0011;
        const sc = JEANS.scoop(y); if (sc > 0 && s > 0.5 && s < sc) dd -= 0.0013 * sstep(sc, sc - 0.012, s);
        dd += 0.0008 * sstep(JEANS.HEM + 0.014, JEANS.HEM + 0.011, y);
      }
      if (under) dd -= 0.005;
      const pin = s < 0 ? 1 - R.m : sstep(0.012, 0, R.x) * (1 - R.m);   // nothing moves the centre seams
      dd *= 1 - pin * 0.9;
      const p = [(R.x + R.ox * dd) * sg, y, R.z + R.oz * dd];
      const ao = (1 - 0.4 * sstep(0.05, 0.0, Math.abs(R.x)) * sstep(0.7, 0.84, y) * sstep(0.96, 0.86, y)) * (1 - 0.22 * sstep(0.16, 0.07, y)) * (under ? 0.5 : 1);
      return { p, w: legWeights(n, p[0], y), c: [base[0] * ao, base[1] * ao, base[2] * ao], uv: JEANS.uv(k, u, y) };
    }, (p) => { const R = tableAt(LEG, clamp(p[1], 0.07, 0.94)); return [p[0] - sg * (p[1] > 0.84 ? 0.02 : R[1]), 0, p[2] - R[2]]; });
  }
  if (single) return;
  // belt loops: a strip of denim from under the waistband, over the belt, back to its top edge
  const loop = (a, yaw) => {
    const hw = 0.0055, pts = [[1.0035, 0.0022], [1.006, 0.0075], [1.016, 0.0088], [1.04, 0.0088], [1.05, 0.0075], [1.0535, 0.0025]];
    gridSurf(B, 'denim', 2, pts.length - 1, (i, j) => {
      const [y, o] = pts[j], r = waistR(a, y) + o - (i === 1 ? 0 : 0.0008), P = pelvisAt(y), t = (i - 1) * hw, ca = Math.cos(a), sa = Math.sin(a);
      return { p: [ca * r - sa * t, y, P.cz + sa * r + ca * t], w: { hips: 1 }, c: i === 1 ? [1, 1, 1] : [0.75, 0.75, 0.75], uv: [0.432 + 0.0125 * i, 0.945 + 0.048 * j / (pts.length - 1)] };
    }, (p) => [p[0], 0, p[2]], { weld: false });
  };
  for (const sg of [1, -1]) for (const s of JEANS.loops) loop(sg > 0 ? -Math.PI / 2 + Math.PI * s : -Math.PI / 2 - Math.PI * s);
  loop(-Math.PI / 2);
}

// ---- belt ------------------------------------------------------------------------------------------
export const BELT = { Y0: 1.0085, Y1: 1.0465, TH: 0.0042, TAIL: 0.135 };
export function buildBelt(B, spec, single) {
  const { Y0, Y1, TH } = BELT, w = { hips: 1 }, nu = single ? 24 : 132, base = single ? [0.05, 0.026, 0.012] : [1, 1, 1];
  const prof = [[0.0004, 0.0012, 0.02], [TH * 0.8, 0, 0.06], [TH, 0.0022, 0.14], [TH, 0.5, 0.5], [TH, 0.9978, 0.86], [TH * 0.8, 1, 0.94], [0.0004, 0.9988, 0.98]];   // [out from the waistband, across (0..1), texture v]
  const band = (a0, a1, n, lift, vOff, taper) => gridSurf(B, single ? 'leather' : 'belt', n, prof.length - 1, (i, j) => {
    const t = i / n, a = lerp(a0, a1, t), [o, f, tv] = prof[j], tp = taper ? sstep(1, 0.9, t) : 1, fy = 0.5 + (f - 0.5) * lerp(0.25, 1, tp), y = lerp(Y0, Y1, fy);
    const r = waistR(a, y) + 0.0022 + lift + o * (taper ? lerp(0.5, 1, tp) : 1), P = pelvisAt(y), arc = (a - Math.PI / 2) * 0.158;
    return { p: [Math.cos(a) * r, y, P.cz + Math.sin(a) * r], w, c: base, uv: [arc / 0.25, vOff + tv * 0.5] };
  }, (p) => [p[0], 0, p[2]], { weld: !taper });
  band(Math.PI / 2 - 2 * Math.PI, Math.PI / 2, nu, 0, 0.5, false);
  if (single) return;
  band(Math.PI / 2 - 0.11, Math.PI / 2 - 0.11 - BELT.TAIL / 0.158, 30, TH + 0.0006, 0, true);   // the tail, lying over the belt toward the left hip
  // keeper loop
  const ak = Math.PI / 2 - 0.42, kp = [[0.0005, -0.03], [0.011, 0.0], [0.012, 0.12], [0.012, 0.88], [0.011, 1.0], [0.0005, 1.03]];
  gridSurf(B, 'belt', 2, kp.length - 1, (i, j) => { const [o, f] = kp[j], y = lerp(Y0, Y1, f), a = ak + (i - 1) * 0.036, r = waistR(a, y) + 0.0022 + o - (i === 1 ? 0 : 0.001); return { p: [Math.cos(a) * r, y, pelvisAt(y).cz + Math.sin(a) * r], w, c: i === 1 ? [0.9, 0.9, 0.9] : [0.6, 0.6, 0.6], uv: [0.02 + i * 0.02, 0.55 + 0.4 * f] }; }, (p) => [p[0], 0, p[2]], { weld: false });
  // buckle: a rounded rectangular frame and a prong
  const brass = [0.34, 0.33, 0.31], ym = (Y0 + Y1) / 2, hh = (Y1 - Y0) / 2 + 0.0022, a0 = Math.PI / 2 + 0.12, a1 = Math.PI / 2 - 0.12;   // a plain small frame in dull steel
  const at = (a, y, o) => { const r = waistR(a, clamp(y, 1.006, 1.05)) + 0.0022 + o; return [Math.cos(a) * r, y, pelvisAt(clamp(y, 1.006, 1.05)).cz + Math.sin(a) * r]; };
  const bar = (A, Bp, rad, col = brass) => {
    const ax = [Bp[0] - A[0], Bp[1] - A[1], Bp[2] - A[2]], l = Math.hypot(...ax), t = ax.map((v) => v / l), up = Math.abs(t[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const e1 = [t[1] * up[2] - t[2] * up[1], t[2] * up[0] - t[0] * up[2], t[0] * up[1] - t[1] * up[0]], l1 = Math.hypot(...e1), u1 = e1.map((v) => v / l1), u2 = [t[1] * u1[2] - t[2] * u1[1], t[2] * u1[0] - t[0] * u1[2], t[0] * u1[1] - t[1] * u1[0]];
    gridSurf(B, 'metal', 8, 5, (i, j) => { const th = i / 8 * Math.PI * 2, f = [-0.012, 0, 0.25, 0.75, 1, 1.012][j], rr = j === 0 || j === 5 ? rad * 0.55 : rad, c = Math.cos(th) * rr, s = Math.sin(th) * rr; return { p: [A[0] + ax[0] * f + u1[0] * c + u2[0] * s, A[1] + ax[1] * f + u1[1] * c + u2[1] * s, A[2] + ax[2] * f + u1[2] * c + u2[2] * s], w, c: col }; }, (p) => { const m = [A[0] + ax[0] * 0.5, A[1] + ax[1] * 0.5, A[2] + ax[2] * 0.5], q = [p[0] - m[0], p[1] - m[1], p[2] - m[2]], dt = q[0] * t[0] + q[1] * t[1] + q[2] * t[2]; return [q[0] - t[0] * dt * 0.98, q[1] - t[1] * dt * 0.98, q[2] - t[2] * dt * 0.98]; });
  };
  const o = TH * 2 + 0.004, R = 0.002;
  const c00 = at(a0, ym - hh, o), c01 = at(a0, ym + hh, o), c10 = at(a1, ym - hh, o), c11 = at(a1, ym + hh, o);
  bar(c00, c01, R); bar(c10, c11, R);
  for (const yy of [ym - hh, ym + hh]) { let prev = at(a0, yy, o); for (let k = 1; k <= 4; k++) { const nx = at(lerp(a0, a1, k / 4), yy, o + 0.001 * Math.sin(k / 4 * Math.PI)); bar(prev, nx, R); prev = nx; } }
  let prev = at(a0, ym, o + 0.0012); for (let k = 1; k <= 3; k++) { const nx = at(lerp(a0, a1 - 0.012, k / 3), ym, o + 0.0012 + 0.0016 * Math.sin(k / 3 * Math.PI) + (k === 3 ? 0.0018 : 0)); bar(prev, nx, 0.0015, [0.38, 0.37, 0.35]); prev = nx; }
}

// ---- shoes: white low-top trainers, plain (no marks of any kind) --------------------------------------
const SOLE = [[-0.092, 0.01], [-0.086, 0.03], [-0.06, 0.039], [-0.02, 0.041], [0.03, 0.043], [0.08, 0.049], [0.12, 0.052], [0.15, 0.05], [0.18, 0.042], [0.2, 0.026], [0.207, 0.007]].reverse();   // [z along the foot, half-width]
const UPPER = [[-0.09, 0.05], [-0.082, 0.072], [-0.06, 0.08], [-0.02, 0.08], [0.02, 0.072], [0.05, 0.06], [0.08, 0.048], [0.12, 0.037], [0.16, 0.031], [0.185, 0.024], [0.2, 0.011]].reverse();     // [z, height of the upper above the sole's rim]
export const SHOE = {
  Z0: -0.1, ZL: 0.32, rows: [0.012, 0.0285, 0.045, 0.0615, 0.078, 0.0945],   // lace bars, z along the foot
  uv: (u, z) => [0.75 * u, (z - SHOE.Z0) / SHOE.ZL], uvSole: (u, z) => [0.75 + 0.25 * u, (z - SHOE.Z0) / SHOE.ZL],
  hw: (z) => tableAt(SOLE, z)[1], h: (z) => tableAt(UPPER, z)[1],
  rim: (z) => lerp(0.03, 0.024, sstep(-0.09, 0.02, z)) + 0.005 * sstep(0.17, 0.205, z),      // top of the sole's sidewall
  bot: (z) => 0.011 * Math.pow(sstep(0.11, 0.21, z), 1.6),                                    // toe spring
  toeCap: (t) => 0.146 - 0.036 * t * t,
  ex: (z) => lerp(0.52, 0.9, sstep(-0.05, 0.14, z)),                                         // how square the upper's cross-section is
  uOf: (x, z) => 0.5 + Math.asin(Math.sign(x) * Math.pow(clamp(Math.abs(x) / (SHOE.hw(z) - 0.0032), 0, 1), 1 / SHOE.ex(z))) / Math.PI,   // dome parameter of a point x across the shoe                                                      // z of the toe cap seam at t = -1..1 across the shoe
};
export function buildShoes(B, spec, single) {
  const d = single ? 0.4 : 1, nz = Math.round(56 * d), white = single ? [0.5, 0.5, 0.47] : [1, 1, 1], upC = single ? [0.014, 0.014, 0.016] : [1, 1, 1], slot = single ? 'leather' : 'shoe';
  for (const sg of [1, -1]) {
    const n = sg > 0 ? 'L' : 'R', F = 'foot' + n, T = 'toe' + n, Sh = 'shin' + n;
    const X = (x, z) => (0.1 + (z > 0.05 ? 0.004 * sstep(0.05, 0.1, z) : 0)) * sg + x * sg, Z = (z) => z - 0.012;
    const wz = (z) => { const t = sstep(0.07, 0.128, z); return { [F]: 1 - t, [T]: t }; };
    const zs = (j) => lerp(-0.0925, 0.2075, Math.pow(j / nz, 0.94));
    // sole
    gridSurf(B, slot, Math.round(20 * d), nz, (i, j) => {
      const z = zs(j), u = i / Math.round(20 * d), a = 2 * Math.PI * u, c = Math.cos(a), s = Math.sin(a), hw = SHOE.hw(z) + 0.003, b = SHOE.bot(z), t = SHOE.rim(z), rz = (t - b) / 2;
      const end = Math.sqrt(sstep(-0.0925, -0.084, z) * sstep(0.2075, 0.199, z));   // both ends close
      const x = hw * end * Math.sign(c) * Math.pow(Math.abs(c), 0.42), y = b + rz + rz * (0.4 + 0.6 * end) * Math.sign(s) * Math.pow(Math.abs(s), 0.42);
      const k = s < -0.6 && z < 0.19 && z > -0.08 ? 0.45 : 1;
      return { p: [X(x, z), Math.max(0.0008, y), Z(z)], w: wz(z), c: [white[0] * k, white[1] * k, white[2] * k], uv: SHOE.uvSole(u, z) };
    }, (p) => [p[0] - 0.1 * sg, p[1] - 0.014, 0]);
    // upper: a dome from the outer rim over the top to the inner rim
    const nU = Math.round(34 * d);
    const dome = (u, z) => {
      const ps = (u * 2 - 1) * Math.PI / 2, hw = SHOE.hw(z) - 0.0032, h = SHOE.h(z), ex = SHOE.ex(z), sp = Math.sin(ps), cp = Math.cos(ps);
      let x = hw * Math.sign(sp) * Math.pow(Math.abs(sp), ex), y = SHOE.rim(z) - 0.004 + h * Math.pow(Math.max(0, cp), 0.86);
      const ax = Math.abs(x);
      if (z > -0.012 && z < 0.108) { const tz = sstep(-0.012, 0.0, z) * sstep(0.108, 0.098, z); y += 0.0042 * sstep(0.02, 0.014, ax) * tz + 0.0016 * sstep(0.034, 0.031, ax) * sstep(0.017, 0.02, ax) * tz; }   // tongue, eyestays
      y += 0.0012 * sstep(0.003, 0.0, Math.abs(z - SHOE.toeCap(sp))) * (z > 0.1 ? 1 : 0);
      return [x, y];
    };
    gridSurf(B, slot, nU, nz, (i, j) => {
      const u = i / nU, z = lerp(-0.0945, 0.2005, j / nz), [x0, y0] = dome(u, Math.max(z, -0.09)), k = 0.55 + 0.45 * sstep(0, 0.05, Math.min(u, 1 - u));
      const cap = Math.sqrt(sstep(-0.0946, -0.087, z)), rim = SHOE.rim(z) - 0.004, x = x0 * cap, y = rim + (y0 - rim) * (0.35 + 0.65 * cap);   // the heel closes round
      return { p: [X(x, z), y, Z(z)], w: wz(z), c: [upC[0] * k, upC[1] * k, upC[2] * k], uv: SHOE.uv(u, z) };
    }, (p) => [p[0] - 0.1 * sg, p[1] - 0.02, (p[2] - 0.05) * 0.2]);
    // sock
    gridSurf(B, slot, Math.round(14 * d), 3, (i, j) => { const a = i / Math.round(14 * d) * 2 * Math.PI, y = [0.082, 0.11, 0.14, 0.175][j], r = [0.041, 0.04, 0.041, 0.043][j]; return { p: [0.1 * sg + Math.cos(a) * r, y, -0.016 + Math.sin(a) * r * 1.12], w: { [F]: lerp(0.7, 0, j / 3), [Sh]: lerp(0.3, 1, j / 3) }, c: [upC[0] * 0.85, upC[1] * 0.85, upC[2] * 0.85], uv: SHOE.uv(0.5, 0.05) }; }, (p) => [p[0] - 0.1 * sg, 0, p[2] + 0.016]);
    if (single) continue;
    // laces: flat bars across the throat, a bow at the top, and a pull tab at the heel
    const strip = (pts, hw, lift, w, k = 1, tw = [0, 0, 1]) => gridSurf(B, slot, 2, pts.length - 1, (i, j) => { const p = pts[j], o = (i - 1) * hw; return { p: [p[0] + tw[0] * o, p[1] + lift - (i === 1 ? 0 : 0.0007), p[2] + tw[2] * o], w, c: [k, k, k], uv: [SHOE.uv(0.5, 0.05)[0] + 0.01 * i, SHOE.uv(0.5, 0.05)[1] + 0.004 * j] }; }, () => [0, 1, 0], { weld: false });
    for (const z of SHOE.rows) { const pts = []; for (let k = 0; k <= 8; k++) { const x = lerp(-0.0245, 0.0245, k / 8), [dx, dy] = dome(SHOE.uOf(x, z), z); pts.push([X(x, z), Math.max(dy, dome(0.5, z)[1] - 0.0015), Z(z)]); } strip(pts, 0.0026, 0.0016, wz(z), 0.97); }
    const tz = -0.004, ty = dome(0.5, tz)[1] + 0.003;
    for (const s2 of [1, -1]) {
      const lp = []; for (let k = 0; k <= 10; k++) { const a = k / 10 * Math.PI * 2; lp.push([X(s2 * (0.004 + 0.016 * (1 - Math.cos(a)) / 2), tz), ty + 0.002 + 0.0045 * Math.sin(a) - 0.004 * (1 - Math.cos(a)) / 2, Z(tz + 0.006 * Math.sin(a))]); } strip(lp, 0.0022, 0, wz(tz), 0.95);
      const en = []; for (let k = 0; k <= 5; k++) en.push([X(s2 * (0.003 + 0.004 * k), tz + 0.004), ty + 0.001 - 0.0052 * k, Z(tz + 0.008 + 0.006 * k)]); strip(en, 0.002, 0, wz(tz), 0.95);
    }
    const hb = -0.0915, hy = SHOE.rim(hb) - 0.004 + SHOE.h(hb);
    strip([[X(0, hb), hy - 0.03, Z(hb) - 0.0035], [X(0, hb), hy - 0.006, Z(hb) - 0.0045], [X(0, hb), hy + 0.012, Z(hb) - 0.004], [X(0, hb), hy + 0.016, Z(hb) + 0.001], [X(0, hb), hy + 0.008, Z(hb) + 0.006]], 0.007, 0, wz(hb), 0.8, [1, 0, 0]);
  }
}
