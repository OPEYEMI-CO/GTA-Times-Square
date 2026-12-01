// Implicit-surface sculpting for the lead character: a body is a smooth union of simple solids
// (ellipsoids, tapered capsules, rounded boxes, lofted profiles), turned into a mesh by surface nets.
// Skin made this way has no seams where a limb meets the trunk, which lofted tubes cannot avoid.
export const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const smin = (a, b, k) => { const m = a < b ? a : b; if (!(k > 0)) return m; const h = k - Math.abs(a - b); return h <= 0 ? m : m - h * h / (4 * k); };

function rotM(rot) { // world -> local matrix for Euler XYZ (radians); rows are the local axes
  const [a, b, c] = rot, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  // R = Rx(a) * Ry(b) * Rz(c); local = R^T * world
  const R = [cb * cc, -cb * sc, sb, sa * sb * cc + ca * sc, -sa * sb * sc + ca * cc, -sa * cb, -ca * sb * cc + sa * sc, ca * sb * sc + sa * cc, ca * cb];
  return [R[0], R[3], R[6], R[1], R[4], R[7], R[2], R[5], R[8]];
}
// local -> world for a solid placed at c with Euler XYZ rotation: returns fn(lx, ly, lz) -> [x, y, z]
export function placer(c, rot) { const m = rotM(rot); return (x, y, z) => [c[0] + m[0] * x + m[3] * y + m[6] * z, c[1] + m[1] * x + m[4] * y + m[7] * z, c[2] + m[2] * x + m[5] * y + m[8] * z]; }
function primD(p, x, y, z) {
  let dx = x - p.c[0], dy = y - p.c[1], dz = z - p.c[2];
  if (p.t === 1) { // tapered capsule
    const t = Math.min(1, Math.max(0, (dx * p.bx + dy * p.by + dz * p.bz) * p.ibb));
    dx -= p.bx * t; dy -= p.by * t; dz -= p.bz * t;
    return Math.sqrt(dx * dx + dy * dy + dz * dz) - (p.ra + (p.rb - p.ra) * t);
  }
  if (p.t === 3) return p.f(x, y, z);
  const m = p.m;
  if (m) { const lx = m[0] * dx + m[1] * dy + m[2] * dz, ly = m[3] * dx + m[4] * dy + m[5] * dz, lz = m[6] * dx + m[7] * dy + m[8] * dz; dx = lx; dy = ly; dz = lz; }
  if (p.t === 0) { // ellipsoid (bound that is exact on the surface)
    const qx = dx / p.rx, qy = dy / p.ry, qz = dz / p.rz, k0 = Math.sqrt(qx * qx + qy * qy + qz * qz);
    if (k0 < 1e-7) return -p.rmin;
    const gx = qx / p.rx, gy = qy / p.ry, gz = qz / p.rz;
    return k0 * (k0 - 1) / Math.sqrt(gx * gx + gy * gy + gz * gz);
  }
  // rounded box
  const qx = Math.abs(dx) - p.rx, qy = Math.abs(dy) - p.ry, qz = Math.abs(dz) - p.rz;
  const ox = qx > 0 ? qx : 0, oy = qy > 0 ? qy : 0, oz = qz > 0 ? qz : 0;
  return Math.sqrt(ox * ox + oy * oy + oz * oz) + Math.min(0, Math.max(qx, qy, qz)) - p.round;
}

export class Sculpt {
  constructor({ mid = 0.045, kMid = 0.012 } = {}) { this.P = []; this.mid = mid; this.kMid = kMid; }
  _add(p, k, op) {
    p.k = k; p.op = op; p.km = p.km ?? this.kMid;
    p.cross = p.c[0] > 1e-6 && p.c[0] - p.R < this.mid;   // a left-side solid that reaches the midline is also evaluated mirrored there
    this.P.push(p); return p;
  }
  ell(c, r, k = 0.01, rot = null, op = 1) { return this._add({ t: 0, c, rx: r[0], ry: r[1], rz: r[2], rmin: Math.min(r[0], r[1], r[2]), R: Math.max(r[0], r[1], r[2]), m: rot ? rotM(rot) : null }, k, op); }
  cap(a, b, ra, rb = ra, k = 0.01, op = 1) {
    const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], bb = bx * bx + by * by + bz * bz;
    return this._add({ t: 1, c: a, bx, by, bz, ibb: 1 / (bb || 1), ra, rb, R: Math.sqrt(bb) + Math.max(ra, rb) }, k, op);
  }
  box(c, half, round = 0.004, k = 0.01, rot = null, op = 1) { return this._add({ t: 2, c, rx: half[0] - round, ry: half[1] - round, rz: half[2] - round, round, R: Math.hypot(half[0], half[1], half[2]), m: rot ? rotM(rot) : null }, k, op); }
  fn(f, c, R, k = 0.01, op = 1) { return this._add({ t: 3, c, f, R }, k, op); }
  // chain of capsules through points with radii
  chain(pts, radii, k = 0.01, op = 1) { for (let i = 0; i < pts.length - 1; i++) this.cap(pts[i], pts[i + 1], radii[i], radii[i + 1], k, op); return this; }
  subset(cx, cy, cz, r) {
    const out = [], ax = Math.abs(cx);
    for (const p of this.P) { const dx = ax - p.c[0], dy = cy - p.c[1], dz = cz - p.c[2]; if (Math.sqrt(dx * dx + dy * dy + dz * dz) - p.R - r < p.k + 0.004 || (p.cross && ax - r < this.mid)) out.push(p); }
    return out;
  }
  at(L, x, y, z) {
    const ax = Math.abs(x); let d = 1e3;
    const near = ax < this.mid, fade = near ? sstep(this.mid, this.mid * 0.35, ax) : 0;
    for (let i = 0; i < L.length; i++) {
      const p = L[i], dx = ax - p.c[0], dy = y - p.c[1], dz = z - p.c[2], lb = Math.sqrt(dx * dx + dy * dy + dz * dz) - p.R;
      if (p.op > 0) { if (lb > d + p.k && !(near && p.cross)) continue; } else if (lb > p.k - d) continue;
      let v = primD(p, ax, y, z);
      if (near && p.cross) v = smin(v, primD(p, -ax, y, z), p.km * fade);
      d = p.op > 0 ? smin(d, v, p.k) : -smin(-d, v, p.k);
    }
    return d;
  }
}

// A lofted solid from a table of horizontal slices [y, half-width, front depth, back depth, centre z]; `pw` is the
// superellipse exponent (2 = ellipse, higher = boxier). Returns f(x, y, z).
export function profile(rows, pw = 2.2, step = 0.004) {
  const y0 = rows[0][0], y1 = rows[rows.length - 1][0], n = Math.ceil((y1 - y0) / step), D = new Float32Array((n + 2) * 5);
  const cr = (p0, p1, p2, p3, t) => 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  for (let i = 0; i <= n + 1; i++) {
    const y = Math.min(y1, y0 + i * (y1 - y0) / n); let k = 0; while (k < rows.length - 2 && rows[k + 1][0] < y) k++;
    const a = rows[Math.max(0, k - 1)], b = rows[k], c = rows[k + 1], d = rows[Math.min(rows.length - 1, k + 2)], t = (y - b[0]) / (c[0] - b[0]);
    for (let j = 1; j < 5; j++) { const lo = Math.min(b[j], c[j]), hi = Math.max(b[j], c[j]), v = cr(a[j], b[j], c[j], d[j], t); D[i * 5 + j] = Math.min(hi + (hi - lo) * 0.1, Math.max(lo - (hi - lo) * 0.1, v)); }
  }
  for (let i = 0; i <= n; i++) D[i * 5] = Math.abs(D[Math.min(n, i + 1) * 5 + 1] - D[Math.max(0, i - 1) * 5 + 1]) / ((y1 - y0) / n * (i > 0 && i < n ? 2 : 1));   // slope of the half-width
  const ip = 1 / pw, dy = (y1 - y0) / n;
  return (x, y, z) => {
    const yc = y < y0 ? y0 : y > y1 ? y1 : y, s = (yc - y0) / dy, i = Math.min(n - 1, Math.floor(s)), t = s - i, o = i * 5;
    const hw = D[o + 1] + (D[o + 6] - D[o + 1]) * t, f = D[o + 2] + (D[o + 7] - D[o + 2]) * t, b = D[o + 3] + (D[o + 8] - D[o + 3]) * t, cz = D[o + 4] + (D[o + 9] - D[o + 4]) * t, sl = D[o] + (D[o + 5] - D[o]) * t;
    const zz = z - cz, rz = zz > 0 ? f : b, ax = Math.abs(x) / hw, az = Math.abs(zz) / rz;
    const q = Math.pow(ax, pw) + Math.pow(az, pw), rho = Math.pow(q, ip);
    let d2;
    if (rho < 1e-4) d2 = -Math.min(hw, rz);
    else { const gx = Math.pow(ax, pw - 1) / hw, gz = Math.pow(az, pw - 1) / rz; d2 = (rho - 1) * Math.pow(rho, pw - 1) / Math.sqrt(gx * gx + gz * gz) / Math.sqrt(1 + sl * sl); }
    const ey = y - yc;
    return ey === 0 ? d2 : d2 > 0 ? Math.hypot(d2, ey) : Math.abs(ey);
  };
}

// Surface nets. field: { prep(cx, cy, cz, r) -> ctx, at(ctx, x, y, z) -> signed distance (negative inside) }.
// box [x0, y0, z0, x1, y1, z1], h cell size. With mirror, box x0 must be 0: only x >= 0 is evaluated and the
// other half is the exact mirror image (vertex i + half is the mirror of vertex i).
// Returns { pos, nrm, quads (Uint32 4 per quad), half, n }.
export function polygonise(field, box, h, { mirror = false, block = 4, keep = null } = {}) {
  const [x0, y0, z0] = box, nx = Math.ceil((box[3] - x0) / h), ny = Math.ceil((box[4] - y0) / h), nz = Math.ceil((box[5] - z0) / h);
  const NX = nx + 1, NY = ny + 1, NZ = nz + 1, val = new Float32Array(NX * NY * NZ);
  const nbx = Math.ceil(NX / block), nby = Math.ceil(NY / block), nbz = Math.ceil(NZ / block), ctxs = new Array(nbx * nby * nbz).fill(null);
  const rb = block * h * 0.87;
  for (let bk = 0; bk < nbz; bk++) for (let bj = 0; bj < nby; bj++) for (let bi = 0; bi < nbx; bi++) {
    const cx = x0 + (bi * block + (block - 1) / 2) * h, cy = y0 + (bj * block + (block - 1) / 2) * h, cz = z0 + (bk * block + (block - 1) / 2) * h;
    const f = field.at(null, cx, cy, cz), active = Math.abs(f) < rb * 1.5 + h;
    let ctx = null; if (active) ctx = ctxs[bi + nbx * (bj + nby * bk)] = field.prep(cx, cy, cz, rb + h);
    for (let k = bk * block; k < Math.min(NZ, (bk + 1) * block); k++) for (let j = bj * block; j < Math.min(NY, (bj + 1) * block); j++) for (let i = bi * block; i < Math.min(NX, (bi + 1) * block); i++)
      val[i + NX * (j + NY * k)] = active ? field.at(ctx, x0 + i * h, y0 + j * h, z0 + k * h) : f;
  }
  const cellV = new Int32Array(nx * ny * nz).fill(-1), P = [], C = [];
  const EA = [0, 1, 2, 3, 4, 5, 6, 7, 0, 1, 2, 3], EB = [1, 3, 3, 2, 5, 7, 7, 6, 4, 5, 6, 7], cv = new Float32Array(8);   // corner c: x = c&1, y = c>>1&1, z = c>>2
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let mask = 0;
    for (let c = 0; c < 8; c++) { const v = val[(i + (c & 1)) + NX * ((j + ((c >> 1) & 1)) + NY * (k + (c >> 2)))]; cv[c] = v; if (v < 0) mask |= 1 << c; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let e = 0; e < 12; e++) {
      const a = EA[e], b = EB[e], va = cv[a], vb = cv[b]; if ((va < 0) === (vb < 0)) continue;
      const t = va / (va - vb);
      sx += (a & 1) + ((b & 1) - (a & 1)) * t; sy += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; sz += (a >> 2) + ((b >> 2) - (a >> 2)) * t; n++;
    }
    cellV[i + nx * (j + ny * k)] = P.length / 3;
    P.push(x0 + (i + sx / n) * h, y0 + (j + sy / n) * h, z0 + (k + sz / n) * h);
    C.push(ctxs[Math.floor(i / block) + nbx * (Math.floor(j / block) + nby * Math.floor(k / block))]);
  }
  const half = P.length / 3, Q = [], cell = (i, j, k) => (i < 0 ? (mirror && i === -1 ? (cellV[nx * (j + ny * k)] < 0 ? -1 : cellV[nx * (j + ny * k)] + half) : -1) : cellV[i + nx * (j + ny * k)]);
  const quad = (a, b, c, d, flip, both) => {
    if (a < 0 || b < 0 || c < 0 || d < 0) return;
    if (keep && !keep((P[a % half * 3] + P[c % half * 3]) / 2 * (a >= half ? -1 : 1), (P[a % half * 3 + 1] + P[c % half * 3 + 1]) / 2, (P[a % half * 3 + 2] + P[c % half * 3 + 2]) / 2)) return;
    if (flip) Q.push(a, d, c, b); else Q.push(a, b, c, d);
    if (both) { if (flip) Q.push(a + half, b + half, c + half, d + half); else Q.push(a + half, d + half, c + half, b + half); }
  };
  for (let k = 1; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = 0; i < nx; i++) { // x edges
    const va = val[i + NX * (j + NY * k)], vb = val[i + 1 + NX * (j + NY * k)]; if ((va < 0) === (vb < 0)) continue;
    quad(cell(i, j - 1, k - 1), cell(i, j, k - 1), cell(i, j, k), cell(i, j - 1, k), va < 0, mirror);
  }
  for (let k = 1; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = mirror ? 0 : 1; i < nx; i++) { // y edges
    const va = val[i + NX * (j + NY * k)], vb = val[i + NX * (j + 1 + NY * k)]; if ((va < 0) === (vb < 0)) continue;
    quad(cell(i - 1, j, k - 1), cell(i - 1, j, k), cell(i, j, k), cell(i, j, k - 1), va < 0, mirror && i > 0);
  }
  for (let k = 0; k < nz; k++) for (let j = 1; j < ny; j++) for (let i = mirror ? 0 : 1; i < nx; i++) { // z edges
    const va = val[i + NX * (j + NY * k)], vb = val[i + NX * (j + NY * (k + 1))]; if ((va < 0) === (vb < 0)) continue;
    quad(cell(i - 1, j - 1, k), cell(i, j - 1, k), cell(i, j, k), cell(i - 1, j, k), va < 0, mirror && i > 0);
  }
  // normals from the field gradient
  const N = mirror ? half * 2 : half, pos = new Float32Array(N * 3), nrm = new Float32Array(N * 3), e = h * 0.4;
  for (let v = 0; v < half; v++) {
    const x = P[v * 3], y = P[v * 3 + 1], z = P[v * 3 + 2], c = C[v];
    let gx = field.at(c, x + e, y, z) - field.at(c, x - e, y, z), gy = field.at(c, x, y + e, z) - field.at(c, x, y - e, z), gz = field.at(c, x, y, z + e) - field.at(c, x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
    pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z; nrm[v * 3] = gx; nrm[v * 3 + 1] = gy; nrm[v * 3 + 2] = gz;
    if (mirror) { const m = (v + half) * 3; pos[m] = -x; pos[m + 1] = y; pos[m + 2] = z; nrm[m] = -gx; nrm[m + 1] = gy; nrm[m + 2] = gz; }
  }
  return { pos, nrm, quads: Q, half, n: N, mirror };
}
