// Low-polygon geometry for the retro characters: lofts of a few sides between a handful of rings, boxes and
// wedges, each vertex skinned rigidly to one bone or blended across two at a joint ring. Every vertex carries
// a texture coordinate into the character's painted atlas (atlas.js) and a flat colour (the part's average
// colour with its baked shade) that the far crowd draws instead of the texture.
import * as THREE from 'three';

const TAU = Math.PI * 2;
const spow = (v, e) => (e === 1 ? v : Math.sign(v) * Math.pow(Math.abs(v), e));
// more of the texture for the front of a part than for its back (a face gets 1.6 times its share)
export const warpU = (a, k = 0) => 0.5 + 0.5 * (a / Math.PI + (k * Math.sin(a)) / Math.PI);

export class RB {
  constructor(boneIndex) { this.bi = boneIndex; this.P = []; this.N = []; this.UV = []; this.C = []; this.SI = []; this.SW = []; this.I = []; }
  get tris() { return this.I.length / 3; }
  packW(w) {
    const arr = []; for (const n in w) if (w[n] > 0.02) arr.push([this.bi[n] ?? 0, w[n]]);
    arr.sort((a, b) => b[1] - a[1]); arr.length = Math.min(arr.length, 2);   // two bones at most: rigid, or blended across a joint
    let s = 0; for (const a of arr) s += a[1];
    return arr.length ? [[arr[0][0], arr[1] ? arr[1][0] : 0, 0, 0], [arr[0][1] / s, arr[1] ? arr[1][1] / s : 0, 0, 0]] : [[0, 0, 0, 0], [1, 0, 0, 0]];
  }
  v(p, n, uv, c, w) {
    this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.UV.push(uv[0], uv[1]); this.C.push(c[0], c[1], c[2]);
    const [si, sw] = this.packW(w); this.SI.push(...si); this.SW.push(...sw);
    return this.P.length / 3 - 1;
  }
  // smooth normals over the triangles [i0, end) of one part; pairs of vertices in `weld` share theirs (the back seam)
  normals(v0, i0, weld, flat) {
    const P = this.P, N = this.N, I = this.I;
    for (let q = v0 * 3; q < N.length; q++) N[q] = 0;
    for (let t = i0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; }
    }
    if (weld) for (const [a, b] of weld) for (let i = 0; i < 3; i++) { const s = N[a * 3 + i] + N[b * 3 + i]; N[a * 3 + i] = s; N[b * 3 + i] = s; }
    for (let q = v0 * 3; q < N.length; q += 3) { const l = Math.hypot(N[q], N[q + 1], N[q + 2]) || 1; N[q] /= l; N[q + 1] /= l; N[q + 2] /= l; }
  }
  // A loft through rings. ring: { c:[x,y,z], rx, rf, rb, e, w:{bone:weight}, t? (region row), ax?, az? }
  //   a point at angle a (0 = the +az side, the front; +PI/2 = the +ax side) is c + ax * rx sin a + az * (rf | rb) cos a
  // o: { n sides, reg (atlas Region), uOf(a) -> u, tOf(p, ring, k) -> t, col: [r,g,b] | fn(p, a, k), capA, capB ({} or { p, uv }),
  //      ax, az, wfn(p, w), inside (faces turned inward), skip(k, i) }
  loft(rings, o) {
    const n = o.n, v0 = this.P.length / 3, i0 = this.I.length, weld = [], R = rings.length;
    const AX = o.ax || [1, 0, 0], AZ = o.az || [0, 0, 1];
    const uOf = o.uOf || ((a) => warpU(a, o.warp || 0)), tOf = o.tOf || ((p) => o.reg.t(p[1]));
    const point = (r, a, out) => {
      const ax = r.ax || AX, az = r.az || AZ, e = r.e ?? 1, s = Math.sin(a), c = Math.cos(a);
      const px = r.rx * spow(s, e), pz = (c >= 0 ? r.rf : r.rb) * spow(c, e);
      out[0] = r.c[0] + ax[0] * px + az[0] * pz; out[1] = r.c[1] + ax[1] * px + az[1] * pz; out[2] = r.c[2] + ax[2] * px + az[2] * pz;
      return out;
    };
    const tmp = [0, 0, 0];
    for (let k = 0; k < R; k++) {
      const r = rings[k];
      for (let i = 0; i <= n; i++) {
        const a = -Math.PI + TAU * i / n + (o.rot || 0), p = point(r, a, [0, 0, 0]);
        const u = o.mirror ? 1 - uOf(a) : uOf(a), t = r.t ?? tOf(p, r, k);
        const c = typeof o.col === 'function' ? o.col(p, a, k) : o.col;
        this.v(p, [0, 1, 0], o.reg.uv(Math.min(0.999, Math.max(0.001, u)), t), c, o.wfn ? o.wfn(p, r.w) : r.w);
      }
      weld.push([v0 + k * (n + 1), v0 + k * (n + 1) + n]);
    }
    const vi = (k, i) => v0 + k * (n + 1) + i, I = this.I, P = this.P;
    // which way round the triangles go depends on the direction the rings run: vote with the ring centres
    const fn = (a, b, c, ox, oy, oz) => { const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], wx = P[c * 3] - P[a * 3], wy = P[c * 3 + 1] - P[a * 3 + 1], wz = P[c * 3 + 2] - P[a * 3 + 2]; return (uy * wz - uz * wy) * ox + (uz * wx - ux * wz) * oy + (ux * wy - uy * wx) * oz; };
    let vote = 0;
    for (let k = 0; k < R - 1; k++) for (let i = 0; i < n; i++) {
      if (o.skip && o.skip(k, i)) continue;
      const a = vi(k, i), b = vi(k, i + 1), c = vi(k + 1, i + 1), d = vi(k + 1, i), rc = rings[k].c;
      vote += fn(a, b, c, P[a * 3] - rc[0], P[a * 3 + 1] - rc[1], P[a * 3 + 2] - rc[2]);
      I.push(a, b, c, a, c, d);
    }
    if (vote < 0 !== !!o.inside) for (let t = i0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
    for (const [cap, k, k2] of [[o.capA, 0, 1], [o.capB, R - 1, R - 2]]) {
      if (!cap) continue;
      const r = rings[k], cp = cap.p || r.c, c = typeof o.col === 'function' ? o.col(cp, 0, k) : o.col, q = rings[k2].c;
      const ci = this.v(cp, [0, 1, 0], cap.uv || o.reg.uv(0.5, r.t ?? tOf(cp, r, k)), c, r.w), c0 = I.length;
      for (let i = 0; i < n; i++) I.push(ci, vi(k, i), vi(k, i + 1));
      let cv = 0; for (let t = c0; t < I.length; t += 3) cv += fn(I[t], I[t + 1], I[t + 2], r.c[0] - q[0], r.c[1] - q[1], r.c[2] - q[2]);
      if (cv < 0) for (let t = c0; t < I.length; t += 3) { const x = I[t + 1]; I[t + 1] = I[t + 2]; I[t + 2] = x; }
    }
    this.normals(v0, i0, weld);
    return { v0, i0 };
  }
  // A box with hard faces. c centre, s size, q optional quaternion; uv: one texture coordinate for every vertex (a swatch)
  // or a function (p) -> [u, v]; col the flat colour.
  box(c, s, { q = null, w, uv, col }) {
    const v = new THREE.Vector3(), nn = new THREE.Vector3();
    const faces = [[0, 1, 2, 1], [0, 1, 2, -1], [1, 2, 0, 1], [1, 2, 0, -1], [2, 0, 1, 1], [2, 0, 1, -1]];
    for (const [ax, bx, cx, sg] of faces) {
      const v0 = this.P.length / 3;
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = [0, 0, 0]; p[ax] = sg * s[ax] / 2; p[bx] = a * s[bx] / 2; p[cx] = b * s[cx] / 2;
        v.set(p[0], p[1], p[2]); const n3 = [0, 0, 0]; n3[ax] = sg; nn.set(n3[0], n3[1], n3[2]);
        if (q) { v.applyQuaternion(q); nn.applyQuaternion(q); }
        const P = [v.x + c[0], v.y + c[1], v.z + c[2]];
        this.v(P, [nn.x, nn.y, nn.z], typeof uv === 'function' ? uv(P, [nn.x, nn.y, nn.z], a, b) : uv, col, w);
      }
      if (sg > 0) this.I.push(v0, v0 + 1, v0 + 2, v0, v0 + 2, v0 + 3); else this.I.push(v0, v0 + 2, v0 + 1, v0, v0 + 3, v0 + 2);
    }
  }
  // Loose triangles from a list of points (a nose, an ear): faces [[i, j, k], ...] wound outward; uvFn(p) -> [u, v]
  mesh(pts, faces, { w, uvFn, col, smooth = true }) {
    const v0 = this.P.length / 3, i0 = this.I.length;
    if (smooth) { for (const p of pts) this.v(p, [0, 1, 0], uvFn(p), col, w); for (const f of faces) this.I.push(v0 + f[0], v0 + f[1], v0 + f[2]); this.normals(v0, i0); return; }
    for (const f of faces) { const a = this.P.length / 3; for (const k of f) this.v(pts[k], [0, 1, 0], uvFn(pts[k]), col, w); this.I.push(a, a + 1, a + 2); this.normals(a, this.I.length - 3); }
  }
  // Transform the vertices from v0 on: fn(p, n) moves them in place (used to pose a carried thing or bake a finger pose).
  each(v0, fn) {
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = v0; i < this.P.length / 3; i++) {
      p.set(this.P[i * 3], this.P[i * 3 + 1], this.P[i * 3 + 2]); n.set(this.N[i * 3], this.N[i * 3 + 1], this.N[i * 3 + 2]);
      fn(p, n, i); this.P[i * 3] = p.x; this.P[i * 3 + 1] = p.y; this.P[i * 3 + 2] = p.z; this.N[i * 3] = n.x; this.N[i * 3 + 1] = n.y; this.N[i * 3 + 2] = n.z;
    }
  }
  setW(v0, w) { const [si, sw] = this.packW(w); for (let i = v0; i < this.P.length / 3; i++) for (let k = 0; k < 4; k++) { this.SI[i * 4 + k] = si[k]; this.SW[i * 4 + k] = sw[k]; } }
  build(skinned = true) {
    const g = new THREE.BufferGeometry(), nv = this.P.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.UV, 2));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    if (skinned) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4)); }
    g.setIndex(nv > 65535 ? new THREE.Uint32BufferAttribute(this.I, 1) : new THREE.Uint16BufferAttribute(this.I, 1));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 2.2);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(-2, -0.2, -2), new THREE.Vector3(2, 2.4, 2));
    return { geometry: g, tris: this.I.length / 3 };
  }
}
