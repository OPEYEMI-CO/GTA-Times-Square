// Geometry toolkit for the characters: deterministic noise, and a Builder that accumulates
// skinned surfaces (lofts, ribbons laid on a loft, parametric patches, boxes) into material slots.
import * as THREE from 'three';

// ---- deterministic noise ---------------------------------------------------------------------
function h3(x, y, z) {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
  let fx = x - xi, fy = y - yi, fz = z - zi;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(h3(xi, yi, zi), h3(xi + 1, yi, zi), fx), l(h3(xi, yi + 1, zi), h3(xi + 1, yi + 1, zi), fx), fy),
    l(l(h3(xi, yi, zi + 1), h3(xi + 1, yi, zi + 1), fx), l(h3(xi, yi + 1, zi + 1), h3(xi + 1, yi + 1, zi + 1), fx), fy), fz);
}
// fbm in roughly [-0.5, 0.5]
export function fbm(x, y, z, oct = 3) {
  let s = 0, a = 0.5, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * vnoise(x * f, y * f, z * f); n += a; a *= 0.5; f *= 2.03; }
  return s / n - 0.5;
}
export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
// Linear albedo of a dyed or painted surface. Real cloth, leather and plastic stay well under white and are never fully
// saturated, so the brightest channel rolls off above 0.36 (ceiling about 0.55) and vivid colours are pulled toward grey.
export function col(hex) {
  const c = new THREE.Color(hex); let r = c.r, g = c.g, b = c.b;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx > 0.36) { const k = (0.36 + 0.19 * (1 - Math.exp(-(mx - 0.36) / 0.19))) / mx; r *= k; g *= k; b *= k; }
  const sat = mx > 0 ? (mx - mn) / mx : 0;
  if (sat > 0.55 && mx > 0.06) { const l = 0.2126 * r + 0.7152 * g + 0.0722 * b, f = 1 - 0.3 * Math.min(1, (sat - 0.55) / 0.3) * Math.min(1, (mx - 0.06) / 0.2); r = l + (r - l) * f; g = l + (g - l) * f; b = l + (b - l) * f; }
  return [r, g, b];
}
export const mulc = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

const X = [1, 0, 0], Z = [0, 0, 1];
const spow = (v, e) => (e === 1 ? v : Math.sign(v) * Math.pow(Math.abs(v), e));

// Ring: { c:[x,y,z], rx, rz, rzb?, e?, ef?, bx?, bz?, w:{bone:weight} }
// Resample control rings with Catmull-Rom so lofts are smooth; step in metres between rings.
export function resample(ctrl, step) {
  const out = [];
  const num = (k, f, d) => { const r = ctrl[Math.min(ctrl.length - 1, Math.max(0, k))]; return r[f] ?? d(r); };
  const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  for (let k = 0; k < ctrl.length - 1; k++) {
    const a = ctrl[k], b = ctrl[k + 1];
    const d = Math.hypot(b.c[0] - a.c[0], b.c[1] - a.c[1], b.c[2] - a.c[2]);
    const m = a.hard || b.hardIn ? 1 : Math.max(1, Math.round(d / (a.step || step)));
    for (let j = 0; j < m; j++) {
      const t = j / m;
      const f = (name, dflt) => {
        const v = cr(num(k - 1, name, dflt), num(k, name, dflt), num(k + 1, name, dflt), num(k + 2, name, dflt), t);
        const lo = Math.min(num(k, name, dflt), num(k + 1, name, dflt)), hi = Math.max(num(k, name, dflt), num(k + 1, name, dflt));
        return clamp(v, lo - (hi - lo) * 0.15, hi + (hi - lo) * 0.15);
      };
      const cc = [0, 1, 2].map((i) => cr(ctrl[Math.max(0, k - 1)].c[i], a.c[i], b.c[i], ctrl[Math.min(ctrl.length - 1, k + 2)].c[i], t));
      const w = {};
      for (const n in a.w) w[n] = (w[n] || 0) + a.w[n] * (1 - t);
      for (const n in b.w) w[n] = (w[n] || 0) + b.w[n] * t;
      out.push({ c: cc, rx: f('rx', () => 0), rz: f('rz', () => 0), rzb: f('rzb', (r) => r.rz), e: f('e', () => 1), ef: f('ef', (r) => r.e ?? 1), bx: a.bx, bz: a.bz, w, tag: t === 0 ? a.tag : undefined });
    }
  }
  const l = ctrl[ctrl.length - 1];
  out.push({ ...l, rzb: l.rzb ?? l.rz, e: l.e ?? 1, ef: l.ef ?? l.e ?? 1 });
  return out;
}

export class Builder {
  constructor(boneIndex, detail = 1) { this.bi = boneIndex; this.detail = detail; this.slots = {}; this.tris = 0; }
  slot(name) { return this.slots[name] || (this.slots[name] = { pos: [], nrm: [], uv: [], col: [], si: [], sw: [], idx: [] }); }
  packW(w) {
    const arr = [];
    for (const n in w) if (w[n] > 0.004) arr.push([this.bi[n] ?? 0, w[n]]);
    arr.sort((a, b) => b[1] - a[1]); arr.length = Math.min(arr.length, 4);
    let s = 0; for (const a of arr) s += a[1];
    const si = [0, 0, 0, 0], sw = [0, 0, 0, 0];
    arr.forEach((a, i) => { si[i] = a[0]; sw[i] = a[1] / (s || 1); });
    if (!arr.length) sw[0] = 1;
    return [si, sw];
  }
  // point on a ring at parameter u in [0,1] (u = 0.5 is the front, +bz; u = 0.25 is +bx)
  ringPoint(r, u, warp, out) {
    const phi = 2 * Math.PI * u - Math.PI, a = Math.PI / 2 + phi - (warp || 0) * Math.sin(phi);
    const ca = Math.cos(a), sa = Math.sin(a), e = r.e ?? 1;
    const px = r.rx * spow(ca, e), pz = (sa >= 0 ? r.rz : (r.rzb ?? r.rz)) * spow(sa, sa >= 0 ? (r.ef ?? e) : e);
    const bx = r.bx || X, bz = r.bz || Z;
    const dx = bx[0] * px + bz[0] * pz, dy = bx[1] * px + bz[1] * pz, dz = bx[2] * px + bz[2] * pz;
    const l = Math.hypot(dx, dy, dz) || 1;
    out.p = [r.c[0] + dx, r.c[1] + dy, r.c[2] + dz]; out.d = [dx / l, dy / l, dz / l]; out.a = a;
    return out;
  }
  // displaced surface point at (u, fractional ring index s)
  surf(rings, o, u, s) {
    const k = clamp(Math.floor(s), 0, rings.length - 2), t = clamp(s - k, 0, 1);
    const A = {}, Bq = {};
    this.ringPoint(rings[k], u, o.warp, A); this.ringPoint(rings[k + 1], u, o.warp, Bq);
    if (o.disp) { const da = o.disp(A.p, A.a, k, rings[k], u), db = o.disp(Bq.p, Bq.a, k + 1, rings[k + 1], u); for (let i = 0; i < 3; i++) { A.p[i] += A.d[i] * da; Bq.p[i] += Bq.d[i] * db; } }
    const p = [0, 1, 2].map((i) => lerp(A.p[i], Bq.p[i], t)), d = [0, 1, 2].map((i) => lerp(A.d[i], Bq.d[i], t));
    const w = {}; for (const n in rings[k].w) w[n] = rings[k].w[n] * (1 - t); for (const n in rings[k + 1].w) w[n] = (w[n] || 0) + rings[k + 1].w[n] * t;
    return { p, d, w: o.wfn ? o.wfn(p, w) : w };
  }
  _push(S, p, uv, c, w) {
    S.pos.push(p[0], p[1], p[2]); S.nrm.push(0, 0, 0); S.uv.push(uv[0], uv[1]); S.col.push(c[0], c[1], c[2]);
    const [si, sw] = this.packW(w); S.si.push(...si); S.sw.push(...sw);
    return S.pos.length / 3 - 1;
  }
  // accumulate smooth normals for triangles [from, to) of slot S; `hint(i)` gives an outward direction for vertex i
  _normals(S, i0, v0, weld) {
    const P = S.pos, Nn = S.nrm, I = S.idx;
    let vote = 0;
    for (let t = i0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { Nn[q] += nx; Nn[q + 1] += ny; Nn[q + 2] += nz; }
      if (this._hint) { const h = this._hint[I[t] - v0]; if (h) vote += nx * h[0] + ny * h[1] + nz * h[2]; }
    }
    if (vote < 0) { for (let t = i0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; } for (let q = v0 * 3; q < Nn.length; q++) Nn[q] = -Nn[q]; }
    if (weld) for (const [a, b] of weld) { for (let i = 0; i < 3; i++) { const s = Nn[a * 3 + i] + Nn[b * 3 + i]; Nn[a * 3 + i] = s; Nn[b * 3 + i] = s; } }
    for (let q = v0 * 3; q < Nn.length; q += 3) { const l = Math.hypot(Nn[q], Nn[q + 1], Nn[q + 2]) || 1; Nn[q] /= l; Nn[q + 1] /= l; Nn[q + 2] /= l; }
    this.tris += (I.length - i0) / 3; this._hint = null;
  }
  // o: { n, color|colorFn(p,a,k,u), capA, capB, disp(p,a,k,ring,u), skip(p,a,k,u), uv:[ku,kv], uvFn(p), warp, wfn(p,w) }
  loft(slotName, rings, o = {}) {
    const S = this.slot(slotName), N = Math.max(5, Math.round((o.n || 16) * (o.fixed ? 1 : this.detail)));
    const v0 = S.pos.length / 3, i0 = S.idx.length, R = rings.length, tmp = {};
    const hint = this._hint = [], weld = [];
    const ku = o.uv ? o.uv[0] : 2, kv = o.uv ? o.uv[1] : 6;
    let vAcc = 0;
    for (let k = 0; k < R; k++) {
      const r = rings[k];
      if (k > 0) { const q = rings[k - 1]; vAcc += Math.hypot(r.c[0] - q.c[0], r.c[1] - q.c[1], r.c[2] - q.c[2]); }
      for (let i = 0; i <= N; i++) {
        const u = i / N; this.ringPoint(r, u, o.warp, tmp);
        const p = tmp.p;
        if (o.disp) { const dd = o.disp(p, tmp.a, k, r, u); p[0] += tmp.d[0] * dd; p[1] += tmp.d[1] * dd; p[2] += tmp.d[2] * dd; }
        const c = o.colorFn ? o.colorFn(p, tmp.a, k, u) : (o.color || [1, 1, 1]);
        this._push(S, p, o.uvFn ? o.uvFn(p) : [u * ku, vAcc * kv], c, o.wfn ? o.wfn(p, { ...r.w }) : r.w);
        hint.push(tmp.d);
      }
      weld.push([v0 + k * (N + 1), v0 + k * (N + 1) + N]);
    }
    const vi = (k, i) => v0 + k * (N + 1) + i;
    for (let k = 0; k < R - 1; k++) for (let i = 0; i < N; i++) {
      if (o.skip) { const a = vi(k, i) * 3, b = vi(k + 1, i + 1) * 3; if (o.skip([(S.pos[a] + S.pos[b]) / 2, (S.pos[a + 1] + S.pos[b + 1]) / 2, (S.pos[a + 2] + S.pos[b + 2]) / 2], k, i / N)) continue; }
      S.idx.push(vi(k, i), vi(k + 1, i), vi(k + 1, i + 1), vi(k, i), vi(k + 1, i + 1), vi(k, i + 1));
    }
    for (const [cap, k, flip] of [[o.capA, 0, false], [o.capB, R - 1, true]]) {
      if (!cap) continue;
      const r = rings[k], c = o.colorFn ? o.colorFn(r.c, 0, k, 0.5) : (o.color || [1, 1, 1]);
      const ci = this._push(S, r.c, o.uvFn ? o.uvFn(r.c) : [0, 0], c, r.w); hint.push(null);
      // (winding chosen so the caps face the same way as the tube wall, whichever way the vote below flips it)
      for (let i = 0; i < N; i++) { if (flip) S.idx.push(ci, vi(k, i + 1), vi(k, i)); else S.idx.push(ci, vi(k, i), vi(k, i + 1)); }
    }
    this._normals(S, i0, v0, weld);
    return { rings, o };
  }
  // A raised ribbon laid on a loft surface. path: [[u, s], ...]; across: 'u' (ribbon runs along s) or 's'.
  strip(slotName, L, path, { w = 0.004, lift = 0.002, color = [1, 1, 1], across = 'u', flat = false, uv = [0.05, 0.02] } = {}) {
    const S = this.slot(slotName), v0 = S.pos.length / 3, i0 = S.idx.length, hint = this._hint = [];
    const rings = L.rings;
    path.forEach(([u, s], j) => {
      const k = clamp(Math.round(s), 0, rings.length - 1), r = rings[k];
      let du = 0, ds = 0;
      if (across === 'u') du = w / (Math.PI * 2 * Math.max(0.01, (r.rx + (r.rz + (r.rzb ?? r.rz)) / 2) / 2));
      else { const q = rings[Math.min(rings.length - 1, k + 1)], q0 = rings[Math.max(0, k - 1)]; ds = w / (Math.hypot(q.c[0] - q0.c[0], q.c[1] - q0.c[1], q.c[2] - q0.c[2]) / 2 || 0.01); }
      const lifts = flat ? [lift, lift, lift] : [lift * 0.25, lift, lift * 0.25];
      [-1, 0, 1].forEach((e, ei) => {
        const q = this.surf(rings, L.o, u + du * e, clamp(s + ds * e, 0, rings.length - 1));
        this._push(S, [q.p[0] + q.d[0] * lifts[ei], q.p[1] + q.d[1] * lifts[ei], q.p[2] + q.d[2] * lifts[ei]], uv, color, q.w);
        hint.push(q.d);
      });
      if (j > 0) { const a = v0 + (j - 1) * 3, b = v0 + j * 3; for (let e = 0; e < 2; e++) S.idx.push(a + e, b + e, b + e + 1, a + e, b + e + 1, a + e + 1); }
    });
    this._normals(S, i0, v0);
  }
  // Parametric patch. fn(u, v) -> { p:[x,y,z], w:{...}, c?:[r,g,b] }. out: outward direction hint.
  patch(slotName, nu, nv, fn, { color = [1, 1, 1], out = [0, 0, 1], uv = [1, 1], double = false, outFn = null } = {}) {
    const S = this.slot(slotName);
    for (const side of double ? [1, -1] : [1]) {
      const v0 = S.pos.length / 3, i0 = S.idx.length, hint = this._hint = [];
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const q = fn(i / nu, j / nv, side);
        this._push(S, q.p, [i / nu * uv[0], j / nv * uv[1]], q.c || color, q.w);
        const h = outFn ? outFn(q.p) : out; hint.push([h[0] * side, h[1] * side, h[2] * side]);
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = v0 + j * (nu + 1) + i, b = a + nu + 1; S.idx.push(a, b, b + 1, a, b + 1, a + 1); }
      this._normals(S, i0, v0);
    }
  }
  // Box with hard edges. c centre, size [sx,sy,sz], optional rotation quaternion q.
  box(slotName, c, size, { q = null, color = [1, 1, 1], w = {}, uv = [0.05, 0.02] } = {}) {
    const S = this.slot(slotName), v = new THREE.Vector3(), n = new THREE.Vector3();
    const [si, sw] = this.packW(w);
    const faces = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
    for (const [ax, bx, cx, sg] of faces) {
      const v0 = S.pos.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]; p[ax] = sg * size[ax] / 2; p[bx] = a * size[bx] / 2; p[cx] = b * size[cx] / 2;
        v.set(p[0], p[1], p[2]); const nn = [0, 0, 0]; nn[ax] = sg; n.set(nn[0], nn[1], nn[2]);
        if (q) { v.applyQuaternion(q); n.applyQuaternion(q); }
        S.pos.push(v.x + c[0], v.y + c[1], v.z + c[2]); S.nrm.push(n.x, n.y, n.z); S.uv.push(uv[0], uv[1]); S.col.push(color[0], color[1], color[2]); S.si.push(...si); S.sw.push(...sw);
      }
      if (sg > 0) S.idx.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); else S.idx.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
      this.tris += 2;
    }
  }
  // A finished mesh (from the implicit-surface sculptor): flat arrays of positions and normals, per-vertex
  // uv / colour / weights / aux, and triangle indices. aux is four extra floats per vertex for a material to use.
  raw(slotName, { pos, nrm, uv, col, w, idx, aux }) {
    const S = this.slot(slotName), v0 = S.pos.length / 3, n = pos.length / 3;
    for (let i = 0; i < n; i++) {
      S.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); S.nrm.push(nrm[i * 3], nrm[i * 3 + 1], nrm[i * 3 + 2]);
      S.uv.push(uv ? uv[i * 2] : 0.04, uv ? uv[i * 2 + 1] : 0.04); S.col.push(col ? col[i * 3] : 1, col ? col[i * 3 + 1] : 1, col ? col[i * 3 + 2] : 1);
      const [si, sw] = this.packW(w[i]); S.si.push(...si); S.sw.push(...sw);
    }
    if (aux) (S.auxSpans || (S.auxSpans = [])).push([v0, aux]);
    for (let i = 0; i < idx.length; i++) S.idx.push(v0 + idx[i]);
    this.tris += idx.length / 3;
    return v0;
  }
  // One BufferGeometry with a group per slot (in the order given). Returns { geometry, slots }.
  build(order, skinned = true) {
    const names = order.filter((n) => this.slots[n] && this.slots[n].idx.length);
    const pos = [], nrm = [], uv = [], colr = [], si = [], sw = [], idx = [], auxS = [];
    const g = new THREE.BufferGeometry();
    for (const n of names) {
      const S = this.slots[n], base = pos.length / 3, start = idx.length;
      if (S.auxSpans) for (const [v0, a] of S.auxSpans) auxS.push([base + v0, a]);
      for (const v of S.pos) pos.push(v); for (const v of S.nrm) nrm.push(v); for (const v of S.uv) uv.push(v); for (const v of S.col) colr.push(v);
      for (const v of S.si) si.push(v); for (const v of S.sw) sw.push(v);
      for (const i of S.idx) idx.push(i + base);
      g.addGroup(start, S.idx.length, names.indexOf(n));
    }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
    if (auxS.length) { const A = new Float32Array(pos.length / 3 * 4); for (const [v0, a] of auxS) A.set(a, v0 * 4); g.setAttribute('aux', new THREE.BufferAttribute(A, 4)); }
    if (skinned) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4)); }
    g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.2);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-2, -0.2, -2), new THREE.Vector3(2, 2.2, 2));
    return { geometry: g, slots: names, tris: idx.length / 3 };
  }
}
