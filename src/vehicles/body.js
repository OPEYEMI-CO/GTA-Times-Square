// Car body generator. The body is one lofted surface: stations along the length (z), and at each
// station a half cross-section of rows running from the underside centre, out round the sill, up
// the body side, over the shoulder, up the glasshouse and across the roof to the centreline.
// Wheel arches are cut analytically (the lower edge of the side follows the arch circle), and every
// quad is classified into a material part (paint, glass, trim, ...) so windows, pillars, sills and
// liveries come from the same surface. Details (lamps, shut-lines) are patches laid on that surface.
import * as THREE from 'three';

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const WHITE = [1, 1, 1];

// Growable geometry: positions, normals, vertex colours, uvs, indices.
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.uv = []; this.idx = []; this.count = 0; }
  v(px, py, pz, nx, ny, nz, col = WHITE, u = 0, w = 0) {
    this.p.push(px, py, pz); this.n.push(nx, ny, nz); this.c.push(col[0], col[1], col[2]); this.uv.push(u, w); return this.count++;
  }
  quad(a, b, c, d) { this.idx.push(a, b, c, a, c, d); }
  // Append a three.js geometry transformed by matrix m, tinted col.
  add(geom, m, col = WHITE) {
    const pos = geom.attributes.position, nor = geom.attributes.normal, uv = geom.attributes.uv;
    const nm = new THREE.Matrix3().getNormalMatrix(m), flip = m.determinant() < 0;
    const base = this.count, v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m); n.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize();
      this.v(v.x, v.y, v.z, n.x, n.y, n.z, col, uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0);
    }
    const ix = geom.index;
    const cnt = ix ? ix.count : pos.count;
    for (let i = 0; i < cnt; i += 3) {
      const a = base + (ix ? ix.getX(i) : i), b = base + (ix ? ix.getX(i + 1) : i + 1), c = base + (ix ? ix.getX(i + 2) : i + 2);
      if (flip) this.idx.push(a, c, b); else this.idx.push(a, b, c);
    }
    return this;
  }
  // Append another Geo, optionally transformed and with its colour overridden.
  merge(o, m, col) {
    const base = this.count, v = new THREE.Vector3(), n = new THREE.Vector3(), nm = m ? new THREE.Matrix3().getNormalMatrix(m) : null;
    for (let i = 0; i < o.count; i++) {
      v.set(o.p[i * 3], o.p[i * 3 + 1], o.p[i * 3 + 2]); n.set(o.n[i * 3], o.n[i * 3 + 1], o.n[i * 3 + 2]);
      if (m) { v.applyMatrix4(m); n.applyMatrix3(nm).normalize(); }
      this.p.push(v.x, v.y, v.z); this.n.push(n.x, n.y, n.z);
      if (col) this.c.push(col[0], col[1], col[2]); else this.c.push(o.c[i * 3], o.c[i * 3 + 1], o.c[i * 3 + 2]);
      this.uv.push(o.uv[i * 2], o.uv[i * 2 + 1]);
    }
    this.count += o.count;
    for (let i = 0; i < o.idx.length; i++) this.idx.push(base + o.idx[i]);
    return this;
  }
  get tris() { return this.idx.length / 3; }
  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingSphere(); g.computeBoundingBox();
    return g;
  }
}
export class Parts {
  constructor() { this.map = new Map(); }
  get(name) { let g = this.map.get(name); if (!g) { g = new Geo(); this.map.set(name, g); } return g; }
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _t = new THREE.Vector3(), _e = new THREE.Euler();
export function xf(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) {
  _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')); return new THREE.Matrix4().compose(_t.set(x, y, z), _q, _s.set(sx, sy, sz));
}

function endS(d, R, tip, n) { if (d >= R) return 1; const tau = 1 - Math.max(0, d) / R; return tip + (1 - tip) * Math.pow(1 - Math.pow(tau, n), 1 / n); }

// lvl: 2 = full detail, 1 = mid (parked cars at middle distance, driven cars far away), 0 = far
export function buildBody(s, lvl) {
  const hi = lvl === 2;
  const parts = new Parts();
  const zF = s.L / 2, zR = -zF, zFA = zF - s.fo, zRA = zFA - s.wb, W2 = s.W / 2;
  const Ra = s.wr + (s.archGap ?? 0.06), yc = s.wr + 0.005;
  const NS = [3, 6, 10][lvl], NG = [1, 3, 5][lvl], NT = [2, 4, 8][lvl];
  const jC0 = 6, jS1 = jC0 + NS + 1, jBelt = jS1 + 1, jRail = jBelt + NG, jTop = jRail + 2, NR = jTop + NT + 1;
  const yMid = s.yb + 0.3;
  const police = !!s.police;
  const trunk = s.style === 'sedan' || s.style === 'taxi' || s.style === 'cruiser';

  // ---- profile curves -------------------------------------------------------------------------
  // the bonnet rolls over into the nose (and the boot lid into the tail) instead of ending in an edge
  const eTop = (z) => endS(zF - z, s.noseRoll ?? 0.34, s.noseDrop ?? 0.86, 2.2) * endS(z - zR, s.bed ? 0.06 : 0.24, s.bed ? 0.97 : 0.84, 2.2);
  const halfW = (z) => W2 * (1 - s.barrel * (z / zF) * (z / zF)) * endS(zF - z, s.noseR, s.tipF, 2.5) * endS(z - zR, s.tailR, s.tipR, 2.6);
  const bot = (z) => s.yb + (yMid - s.yb) * (1 - endS(zF - z, 0.32, 0.72, 2.0) * endS(z - zR, 0.3, s.bed ? 0.85 : 0.62, 2.0));
  function beltRaw(z) {
    if (z >= s.cowlZ) { const t = (zF - z) / (zF - s.cowlZ); return s.noseH + (s.cowlH - s.noseH) * (1 - Math.pow(1 - t, 1.7)); }
    if (z >= s.rwBaseZ) return lerp(s.cowlH, s.beltRear, (s.cowlZ - z) / (s.cowlZ - s.rwBaseZ));
    const t = (s.rwBaseZ - z) / (s.rwBaseZ - zR); return lerp(s.beltRear, s.tailH, t * t * (3 - 2 * t));
  }
  const crownD = (z) => (z >= s.cowlZ ? lerp(s.crownHood * 0.5, s.crownHood, sstep(0, 0.8, zF - z))
    : z <= s.rwBaseZ ? s.crownDeck : lerp(s.crownDeck, s.crownHood, (z - s.rwBaseZ) / (s.cowlZ - s.rwBaseZ)));
  const hWs = s.H - 0.035, hRe = s.H - 0.055;
  function roofRaw(z) {
    z = clamp(z, s.rwBaseZ, s.cowlZ);
    if (z >= s.wsTopZ) { const t = (s.cowlZ - z) / (s.cowlZ - s.wsTopZ), base = s.cowlH + s.crownHood; return base + (hWs - base) * (1 - Math.pow(1 - t, 1.2)); }
    if (z >= s.peakZ) { const t = (z - s.peakZ) / (s.wsTopZ - s.peakZ); return s.H - (s.H - hWs) * t * t; }
    if (z >= s.roofEndZ) { const t = (s.peakZ - z) / (s.peakZ - s.roofEndZ); return s.H - (s.H - hRe) * t * t; }
    const t = (s.roofEndZ - z) / (s.roofEndZ - s.rwBaseZ), base = s.beltRear + s.crownDeck; return hRe + (base - hRe) * Math.pow(t, 1.18);
  }
  function centreRaw(z) {
    const deck = beltRaw(z) + crownD(z);
    if (z > s.cowlZ + 0.001 || z < s.rwBaseZ - 0.001) return deck;
    const r = 0.4 * roofRaw(z) + 0.24 * (roofRaw(z - 0.035) + roofRaw(z + 0.035)) + 0.06 * (roofRaw(z - 0.07) + roofRaw(z + 0.07));
    return Math.max(deck, r);
  }
  const belt = (z) => yMid + (beltRaw(z) - yMid) * eTop(z);
  const centre = (z) => yMid + (centreRaw(z) - yMid) * eTop(z);
  const flare = (z, y) => {
    let f = 0;
    // (a spec may flare its arch lips harder and wider: flareF / flareR in metres, flareW the spread)
    const sw = s.flareW ?? 0.0052;
    let d = Math.hypot(z - zFA, y - yc) - Ra - 0.025; f += (s.flareF ?? 0.02) * Math.exp(-(d * d) / sw);
    d = Math.hypot(z - zRA, y - yc) - Ra - 0.025; f += (s.flareR ?? 0.02) * Math.exp(-(d * d) / sw);
    return f;
  };

  // ---- half cross-section at z ----------------------------------------------------------------
  function section(z, X, Y, archFlag) {
    const dzA = Math.abs(z - zFA) < Math.abs(z - zRA) ? z - zFA : z - zRA;
    const inArch = archFlag === undefined ? Math.abs(dzA) < Ra - 1e-4 : archFlag;
    const w = halfW(z), yb = bot(z), by = belt(z) + (s.archHump ? s.archHump(z) : 0), cy = centre(z);   // (archHump: a wing that rises over its wheel)
    const ys = by - 0.11;
    const xs = (y) => { const t = clamp((y - yb) / (ys - yb), 0, 1), tr = sstep(0.72, 1.0, t); if (s.sideX) return s.sideX(z, t, w) + flare(z, y); return w * (1 - 0.11 * (t - 0.42) * (t - 0.42)) - 0.012 * tr * tr - 0.013 * sstep(0.4, 0.3, t) * sstep(0.02, 0.12, t) + flare(z, y); };
    const wu = inArch ? Math.max(0.25, W2 - s.tw - (s.wellIn ?? 0.14)) : w - 0.12;   // (wellIn: how far in the wheel well's inner wall sits)
    X[0] = 0; Y[0] = yb; X[1] = wu * 0.5; Y[1] = yb; X[2] = wu; Y[2] = yb;
    let yLow;
    if (inArch) {
      const ya = Math.min(s.archTopIn !== undefined ? by - s.archTopIn : ys - 0.03, yc + Math.sqrt(Math.max(0, Ra * Ra - dzA * dzA))), xa = xs(ya);   // (archTopIn: let the arch, and so the well's roof, reach higher than the tyre)
      X[3] = wu; Y[3] = (yb + ya) / 2; X[4] = wu; Y[4] = ya; X[5] = xa - 0.045; Y[5] = ya; yLow = ya;
    } else {
      yLow = yb + 0.09; const x0 = xs(yLow);
      X[3] = x0 - 0.06; Y[3] = yb + 0.003; X[4] = x0 - 0.022; Y[4] = yb + 0.02; X[5] = x0 - 0.005; Y[5] = yb + 0.052;
    }
    for (let k = 0; k <= NS; k++) { const y = yLow + (ys - yLow) * (1 - Math.pow(1 - k / NS, 1.2)); X[jC0 + k] = xs(y); Y[jC0 + k] = y; }
    const xS = X[jC0 + NS];
    // a soft shoulder: the side turns into the bonnet / the base of the glass over about 10 cm
    X[jS1] = xS - 0.024; Y[jS1] = ys + 0.068;
    const wb = xS - 0.072 - (s.cabinIn ? s.cabinIn(z) : 0); X[jBelt] = wb; Y[jBelt] = by;
    const g = Math.max(0, cy - (by + crownD(z))), gs = sstep(0, 0.16, g);
    const yEdge = lerp(by, cy - s.crownRoof, gs), yRail = lerp(by, cy - s.crownRoof - 0.05, gs);
    const wr = wb - s.tumble * (yRail - by);
    for (let k = 1; k <= NG; k++) { const t = k / NG; X[jBelt + k] = lerp(wb, wr, t) + 0.02 * Math.sin(Math.PI * t) * gs; Y[jBelt + k] = lerp(by, yRail, t); }
    X[jRail + 1] = wr - 0.026 * gs; Y[jRail + 1] = lerp(yRail, yEdge, 0.7);
    const wt = wr - 0.078 * gs; X[jTop] = wt; Y[jTop] = yEdge;
    // bonnet, roof and boot lid cross-section: a superellipse, so the panel rolls into the wing top
    // or the roof rail with no edge; rows are packed toward the edge where the curvature is
    for (let k = 1; k <= NT; k++) { const u = 1 - Math.pow(k / NT, 1.45); X[jTop + k] = wt * u; Y[jTop + k] = yEdge + (cy - yEdge) * Math.pow(1 - Math.pow(u, 2.5), 0.4); }
    return inArch;
  }

  // ---- stations -------------------------------------------------------------------------------
  const zD0 = zFA - Ra - 0.11, zD2 = s.doorRearZ ?? zRA + Ra + 0.075, zBp = s.bPillarZ;
  const sgF = s.cowlZ - 0.02, sgR = s.sideGlassRear;
  const pts = [];
  const crit = (z, pri = 2, arch) => pts.push({ z, pri, arch });
  for (const z of [s.cowlZ, s.cowlZ + 0.075, s.cowlZ - 0.22, s.wsTopZ, s.roofEndZ, s.rwBaseZ, s.rwBaseZ + 0.035, sgR, zD0, zD2, zBp - 0.05, zBp + 0.05,
    s.peakZ, zF - 0.42, zF - 0.5, zR + 0.38]) crit(z);
  if (s.bed) { crit(s.rwBaseZ - 0.07); crit(zR + 0.1); }
  if (s.critZ) for (const z of s.critZ) crit(z, 3);
  // real panel gaps (spec.gaps): three stations 7 mm apart, the middle one sunk below the surface
  if (hi && s.gaps) for (const g of s.gaps) { crit(g.z - 0.007, 5); crit(g.z, 5); crit(g.z + 0.007, 5); }
  if (hi) crit(zBp);   // the front doors are cut out of the shell here (see "doors" below)
  const NE = [3, 6, 9][lvl];
  for (let k = 0; k <= NE; k++) { const c = 1 - Math.cos((k / NE) * Math.PI / 2); crit(zF - s.noseR * c, 3); crit(zR + Math.max(s.tailR, 0.2) * c, 3); }
  const NA = [4, 12, 26][lvl];
  for (const zA of [zRA, zFA]) for (let k = 0; k <= NA; k++) {
    const z = zA - Ra * Math.cos((Math.PI * k) / NA);
    if (k === 0) { crit(z, 5, false); crit(z, 5, true); } else if (k === NA) { crit(z, 5, true); crit(z, 5, false); } else crit(z, 4, true);
  }
  pts.sort((a, b) => a.z - b.z || 0);
  const st = [];
  for (const p of pts) {
    const last = st[st.length - 1];
    if (last && p.z - last.z < 0.013 && !(p.pri === 5 && last.pri === 5)) { if (p.pri > last.pri) st[st.length - 1] = p; continue; }
    // never let a non-arch point sit inside an arch span without the arch flag
    st.push(p);
  }
  const dzMax = [0.55, 0.2, 0.085][lvl];
  const stations = [];
  for (let i = 0; i < st.length; i++) {
    stations.push(st[i]);
    if (i + 1 < st.length) { const gap = st[i + 1].z - st[i].z, n = Math.ceil(gap / dzMax); for (let k = 1; k < n; k++) stations.push({ z: st[i].z + (gap * k) / n, pri: 0 }); }
  }
  const NSt = stations.length;
  const PX = new Float64Array(NSt * NR), PY = new Float64Array(NSt * NR), PZ = new Float64Array(NSt);
  const inA = new Uint8Array(NSt);
  {
    const X = new Float64Array(NR), Y = new Float64Array(NR);
    for (let i = 0; i < NSt; i++) {
      const p = stations[i]; let flag = p.arch;
      if (flag === undefined) { const dzA = Math.min(Math.abs(p.z - zFA), Math.abs(p.z - zRA)); flag = dzA < Ra - 1e-4; }
      inA[i] = section(p.z, X, Y, flag) ? 1 : 0; PZ[i] = p.z;
      for (let j = 0; j < NR; j++) { PX[i * NR + j] = X[j]; PY[i * NR + j] = Y[j]; }
    }
  }
  const gapOf = new Array(NSt).fill(null), GAPC = [0.02, 0.02, 0.022];
  if (hi && s.gaps) for (let i = 0; i < NSt; i++) for (const g of s.gaps) if (Math.abs(PZ[i] - g.z) < 1e-5) {
    const j0 = g.top ? jTop + (g.j0 || 0) : jC0, j1 = g.top ? NR - 1 : jRail; gapOf[i] = [j0, j1];
    for (let j = j0; j <= j1; j++) { if (g.top) PY[i * NR + j] -= 0.009; else PX[i * NR + j] -= 0.009; }
  }
  const gapCol = (i, j, col) => (gapOf[i] && j >= gapOf[i][0] && j <= gapOf[i][1] ? GAPC : col);
  // grid normals (accumulated face normals; degenerate quads contribute nothing)
  const NX = new Float64Array(NSt * NR), NY = new Float64Array(NSt * NR), NZ = new Float64Array(NSt * NR);
  for (let i = 0; i < NSt - 1; i++) for (let j = 0; j < NR - 1; j++) {
    const a = i * NR + j, b = a + 1, c = a + NR, d = c + 1;
    // diagonals: (d - a) x (c - b) ... use cross of the two diagonals for a stable quad normal
    const ux = PX[d] - PX[a], uy = PY[d] - PY[a], uz = PZ[i + 1] - PZ[i];
    const vx = PX[c] - PX[b], vy = PY[c] - PY[b], vz = PZ[i + 1] - PZ[i];
    // row direction is a->b, station direction a->c; outward = row x station
    if (PZ[i + 1] - PZ[i] < 1e-6) continue; // duplicate station (arch end wall)
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const k of [a, b, c, d]) { NX[k] += nx; NY[k] += ny; NZ[k] += nz; }
  }
  // Weld normals where the grid folds onto itself, so no panel shows an edge that is not a real one:
  // rows that collapse to one point (bonnet and boot lid, where there is no glasshouse) and the
  // doubled stations at the ends of each wheel arch.
  for (let i = 0; i < NSt; i++) {
    let j = 0;
    while (j < NR) {
      let e = j; const a = i * NR + j;
      while (e + 1 < NR && Math.abs(PX[i * NR + e + 1] - PX[a]) + Math.abs(PY[i * NR + e + 1] - PY[a]) < 2e-4) e++;
      if (e > j) {
        let sx = 0, sy = 0, sz = 0; for (let q = j; q <= e; q++) { sx += NX[i * NR + q]; sy += NY[i * NR + q]; sz += NZ[i * NR + q]; }
        for (let q = j; q <= e; q++) { NX[i * NR + q] = sx; NY[i * NR + q] = sy; NZ[i * NR + q] = sz; }
      }
      j = e + 1;
    }
  }
  for (let i = 0; i < NSt - 1; i++) {
    if (PZ[i + 1] - PZ[i] >= 1e-6) continue;
    for (let j = jC0; j < NR; j++) {
      const a = i * NR + j, b = a + NR, sx = NX[a] + NX[b], sy = NY[a] + NY[b], sz = NZ[a] + NZ[b];
      NX[a] = NX[b] = sx; NY[a] = NY[b] = sy; NZ[a] = NZ[b] = sz;
    }
  }
  for (let k = 0; k < NSt * NR; k++) {
    const j = k % NR; if (j === 0 || j === NR - 1) NX[k] = 0;
    const l = Math.hypot(NX[k], NY[k], NZ[k]) || 1; NX[k] /= l; NY[k] /= l; NZ[k] /= l;
  }

  // ---- classification -------------------------------------------------------------------------
  const BLACK = [0.035, 0.036, 0.04];
  const NSc = Math.max(1, Math.round(NS * 0.24));
  function liv(zm, j) {
    if (!police) return WHITE;
    if (j < jTop) return zm < zD0 && zm > zD2 && j >= 5 ? WHITE : BLACK;
    return zm < s.wsTopZ + 0.02 && zm > s.roofEndZ - 0.02 ? WHITE : BLACK;
  }
  function cat(i, j) {
    const zm = (PZ[i] + PZ[i + 1]) / 2, arch = inA[i] || inA[i + 1];
    if (j < 2) return 'dark';
    if (j < 5) return arch ? 'dark' : 'trim';
    const endZone = zm > zF - s.noseR * 0.9 || zm < zR + Math.max(0.3, s.tailR) * 0.9;
    if (j === 5) return s.cladding ? 'trim' : 'paint';
    if (j < jBelt) { if (s.cladding && j < jC0 + NSc) return 'trim'; if (endZone && j < jC0 && hi) return 'trim'; return 'paint'; }
    if (j < jRail) {
      if (zm > sgF || zm < sgR) return 'paint';
      if (zm > s.cowlZ - 0.22) return 'trim';
      if (Math.abs(zm - zBp) < 0.05) return 'trim';
      return 'glass';
    }
    if (j < jTop) return 'paint';
    if (zm > s.cowlZ) return zm < s.cowlZ + 0.075 ? 'trim' : 'paint';
    if (zm > s.wsTopZ) return 'glass';
    if (zm > s.roofEndZ - 0.02) return 'paint';
    if (zm > s.rwBaseZ + 0.035) return (hi && j === jTop) || j < jTop + (s.rearGlassRow || 0) ? 'paint' : 'glass';
    if (s.bed && zm < s.rwBaseZ - 0.07 && zm > zR + 0.1 && j > jTop) return 'trim';
    return 'paint';
  }
  // ---- doors -------------------------------------------------------------------------------------
  // At full detail the two front doors are separate parts ('dL:paint', 'dR:glass', ...: the same
  // surface, routed by name), from the sill line up to the roof rail and from the B pillar forward to
  // the front shut-line, so a car can swing them on a hinge. Each has an inner trim panel and closed
  // edges; the body behind keeps a jamb round the opening and a sill step down to the cabin floor.
  const DOOR_T = 0.06, DOORC = [0.05, 0.047, 0.045];
  const isDoor = (i, j) => hi && j >= jC0 && j < jRail && PZ[i] > zBp - 1e-4 && PZ[i + 1] < zD0 + 1e-4 && PZ[i + 1] - PZ[i] >= 1e-6;
  const linerR = trunk || s.bed ? s.rwBaseZ - 0.02 : zR + 0.1;
  const rowK = { jC0, jS1, jBelt, jRail, jTop, NS, NT, NR, hi, lvl };
  const DARKC = [0.03, 0.03, 0.032], LINER = [0.1, 0.092, 0.085], HEADLINER = [0.2, 0.195, 0.19];
  for (let side = 1; side >= -1; side -= 2) {
    for (let i = 0; i < NSt - 1; i++) for (let j = 0; j < NR - 1; j++) {
      const a = i * NR + j, b = a + 1, c = a + NR, d = c + 1;
      const wall = PZ[i + 1] - PZ[i] < 1e-6;
      const dr = isDoor(i, j), pre = dr ? (side > 0 ? 'dL:' : 'dR:') : '';
      const zm = (PZ[i] + PZ[i + 1]) / 2; let c0 = wall ? 'dark' : cat(i, j);
      if (s.partAt && !wall) { c0 = s.partAt(zm, j, c0, rowK); if (!c0) continue; }   // (null: a hole in the shell, e.g. behind a lamp cover)
      const geo = parts.get(pre + (c0 === 'dark' ? 'matte' : c0));
      const col = c0 === 'paint' ? liv(zm, j) : c0 === 'dark' ? (s.darkCol || DARKC) : WHITE, pc = c0 === 'paint';
      const va = geo.v(side * PX[a], PY[a], PZ[i], side * NX[a], NY[a], NZ[a], pc ? gapCol(i, j, col) : col);
      const vb = geo.v(side * PX[b], PY[b], PZ[i], side * NX[b], NY[b], NZ[b], pc ? gapCol(i, j + 1, col) : col);
      const vc = geo.v(side * PX[c], PY[c], PZ[i + 1], side * NX[c], NY[c], NZ[c], pc ? gapCol(i + 1, j, col) : col);
      const vd = geo.v(side * PX[d], PY[d], PZ[i + 1], side * NX[d], NY[d], NZ[d], pc ? gapCol(i + 1, j + 1, col) : col);
      if (side > 0 || wall) geo.quad(va, vb, vd, vc);
      if (side < 0 || wall) geo.quad(va, vc, vd, vb);
      if (dr && c0 === 'glass') { // a door's window is seen from both sides once it is open
        const ra = geo.v(side * PX[a], PY[a], PZ[i], -side * NX[a], -NY[a], -NZ[a], col), rb = geo.v(side * PX[b], PY[b], PZ[i], -side * NX[b], -NY[b], -NZ[b], col);
        const rc = geo.v(side * PX[c], PY[c], PZ[i + 1], -side * NX[c], -NY[c], -NZ[c], col), rd = geo.v(side * PX[d], PY[d], PZ[i + 1], -side * NX[d], -NY[d], -NZ[d], col);
        if (side > 0) geo.quad(ra, rc, rd, rb); else geo.quad(ra, rb, rd, rc);
      }
      if (dr && j < jBelt) { // the door's inner trim panel, a flat step in from the skin
        const li = parts.get(pre + 'matte'), n = -side;
        const la = li.v(side * (PX[a] - DOOR_T), PY[a], PZ[i], n, 0, 0, DOORC), lb = li.v(side * (PX[b] - DOOR_T), PY[b], PZ[i], n, 0, 0, DOORC);
        const lc = li.v(side * (PX[c] - DOOR_T), PY[c], PZ[i + 1], n, 0, 0, DOORC), ld = li.v(side * (PX[d] - DOOR_T), PY[d], PZ[i + 1], n, 0, 0, DOORC);
        if (side > 0) li.quad(la, lc, ld, lb); else li.quad(la, lb, ld, lc);
      } else
      // cabin liner: the inside face of the shell, so you cannot see out through the far side
      if (hi && !wall && j >= jC0 && c0 !== 'glass' && zm < s.cowlZ + 0.03 && zm > linerR) {
        const li = parts.get(pre + 'matte'), o = 0.012, lc0 = j >= jRail ? HEADLINER : LINER;
        const la = li.v(side * (PX[a] - NX[a] * o), PY[a] - NY[a] * o, PZ[i] - NZ[a] * o, -side * NX[a], -NY[a], -NZ[a], lc0);
        const lb = li.v(side * (PX[b] - NX[b] * o), PY[b] - NY[b] * o, PZ[i] - NZ[b] * o, -side * NX[b], -NY[b], -NZ[b], lc0);
        const lc = li.v(side * (PX[c] - NX[c] * o), PY[c] - NY[c] * o, PZ[i + 1] - NZ[c] * o, -side * NX[c], -NY[c], -NZ[c], lc0);
        const ld = li.v(side * (PX[d] - NX[d] * o), PY[d] - NY[d] * o, PZ[i + 1] - NZ[d] * o, -side * NX[d], -NY[d], -NZ[d], lc0);
        if (side > 0) li.quad(la, lc, ld, lb); else li.quad(la, lb, ld, lc);
      }
    }
  }

  // door edges, and the jamb the body keeps round each opening
  if (hi) {
    let iA = -1, iB = -1;
    for (let i = 0; i < NSt; i++) { if (iA < 0 && PZ[i] >= zBp - 1e-4) iA = i; if (PZ[i] <= zD0 + 1e-4) iB = i; }
    const EDGE = [0.04, 0.038, 0.037], JAMB = [0.05, 0.047, 0.045], fy = s.yb + 0.16, xi = W2 - (s.jambIn ?? 0.1);
    for (const side of [1, -1]) {
      const dm = parts.get(side > 0 ? 'dL:matte' : 'dR:matte'), bm = parts.get('matte');
      const q2 = (geo, P, n, col) => { const id = P.map((p) => geo.v(p[0], p[1], p[2], n[0], n[1], n[2], col)); geo.quad(id[0], id[1], id[2], id[3]); geo.quad(id[0], id[3], id[2], id[1]); };
      const O = (i, j, d, dz = 0) => [side * (PX[i * NR + j] - d), PY[i * NR + j], PZ[i] + dz];
      for (let i = iA; i < iB; i++) {
        q2(dm, [O(i, jC0, 0), O(i + 1, jC0, 0), O(i + 1, jC0, DOOR_T), O(i, jC0, DOOR_T)], [0, -1, 0], EDGE);
        q2(dm, [O(i, jBelt, 0.01), O(i + 1, jBelt, 0.01), O(i + 1, jBelt, DOOR_T), O(i, jBelt, DOOR_T)], [0, 1, 0], EDGE);
        q2(bm, [O(i, jC0, 0), O(i + 1, jC0, 0), [side * xi, fy, PZ[i + 1]], [side * xi, fy, PZ[i]]], [0, 1, 0], JAMB);     // sill step
        q2(bm, [O(i, jRail, 0), O(i + 1, jRail, 0), O(i + 1, jRail, 0.07), O(i, jRail, 0.07)], [0, -1, 0], JAMB);           // header
      }
      for (let j = jC0; j < jRail; j++) {
        if (j < jBelt) { q2(dm, [O(iA, j, 0), O(iA, j + 1, 0), O(iA, j + 1, DOOR_T), O(iA, j, DOOR_T)], [0, 0, -1], EDGE); q2(dm, [O(iB, j, 0), O(iB, j + 1, 0), O(iB, j + 1, DOOR_T), O(iB, j, DOOR_T)], [0, 0, 1], EDGE); }
        q2(bm, [O(iA, j, 0, -0.004), O(iA, j + 1, 0, -0.004), O(iA, j + 1, 0.11, -0.004), O(iA, j, 0.11, -0.004)], [0, 0, 1], JAMB);
        q2(bm, [O(iB, j, 0, 0.004), O(iB, j + 1, 0, 0.004), O(iB, j + 1, 0.11, 0.004), O(iB, j, 0.11, 0.004)], [0, 0, -1], JAMB);
      }
    }
  }

  // ---- end caps (front and rear fascia) ---------------------------------------------------------
  const caps = {};
  function makeCap(end) {
    const i = end > 0 ? NSt - 1 : 0, dir = end, z0 = PZ[i];
    const X = PX.slice(i * NR, i * NR + NR), Y = PY.slice(i * NR, i * NR + NR);
    let xmax = 0; for (let j = 0; j < NR; j++) xmax = Math.max(xmax, X[j]);
    const B = end > 0 ? 0.055 : (s.bed ? 0.004 : 0.04);
    const xe = (y) => {
      for (let j = 2; j < NR - 1; j++) if (Y[j + 1] > Y[j] + 1e-6 && y >= Y[j] && y <= Y[j + 1]) return lerp(X[j], X[j + 1], (y - Y[j]) / (Y[j + 1] - Y[j]));
      return y < Y[2] ? X[2] : 0.001;
    };
    const mOf = (e) => Math.min(1, e / (0.55 * xmax));
    // The fascia is a pillow, not a slab: it bows forward across the car (B) and also up and down
    // (Bv), fullest at bumper height, so the nose and tail are rounded in side view as well as in plan.
    const Bv = end > 0 ? (s.noseBulge ?? 0.05) : (s.bed ? 0 : (s.tailBulge ?? 0.035));
    const yC = lerp(Y[2], Y[jBelt], 0.46), hH = (Y[jBelt] - Y[2]) * 0.54;
    const gOf = (y) => Math.max(0, 1 - ((y - yC) / hH) * ((y - yC) / hH));
    const dgOf = (y) => (gOf(y) > 0 ? (-2 * (y - yC)) / (hH * hH) : 0);
    const aOf = (e, y) => B * mOf(e) + Bv * gOf(y) * Math.min(1, e / (0.3 * xmax));
    const zAt = (x, y) => { const e = Math.max(0.02, xe(y)), sx = clamp(x / e, -1, 1); return z0 + dir * (1 - sx * sx) * aOf(e, y); };
    const nAt = (x, y, out) => { const e = Math.max(0.02, xe(y)), sx = clamp(x / e, -1, 1); return out.set((2 * sx * aOf(e, y)) / e, -(1 - sx * sx) * Bv * dgOf(y), dir).normalize(); };
    caps[end] = { z0, dir, xe, zAt, nAt, xmax, yBot: Y[2], yTop: Y[NR - 1], yBelt: Y[jBelt], yShoulder: Y[jC0 + NS], X, Y };
    const nxs = [2, 6, 14][lvl], n = new THREE.Vector3();
    for (let j = 2; j < NR - 1; j++) {
      if (Math.abs(Y[j + 1] - Y[j]) < 1e-5) continue;
      const lower = j < 5;
      const geo = parts.get(lower ? 'trim' : 'paint'), col = !lower && police ? BLACK : WHITE;
      for (let k = 0; k < nxs; k++) {
        const s0 = -1 + (2 * k) / nxs, s1 = -1 + (2 * (k + 1)) / nxs, id = [];
        // (a spec may cut openings in the detailed fascia, e.g. the supercar's intake ducts; the quad's centre decides)
        if (hi && s.capHole && s.capHole(end, (s0 + s1) / 2, (Y[j] + Y[j + 1]) / 2)) continue;   // (q: fraction of the half-width)
        for (const [jj, ss] of [[j, s0], [j, s1], [j + 1, s1], [j + 1, s0]]) {
          const e = Math.max(1e-4, X[jj]), x = e * ss, A = aOf(e, Y[jj]);
          n.set((2 * ss * A) / e, -(1 - ss * ss) * Bv * dgOf(Y[jj]), dir).normalize();
          // at the rim the fascia takes the shell's own normal, so the corner is round, not an edge
          const wv = Math.max(0, (Math.abs(ss) - 0.55) / 0.45), w2 = wv * wv, q = i * NR + jj;
          n.set(n.x * (1 - w2) + Math.sign(ss) * NX[q] * w2, n.y * (1 - w2) + NY[q] * w2, n.z * (1 - w2) + NZ[q] * w2).normalize();
          id.push(geo.v(x, Y[jj], z0 + dir * (1 - ss * ss) * A, n.x, n.y, n.z, col));
        }
        if (dir > 0) geo.quad(id[0], id[1], id[2], id[3]); else geo.quad(id[0], id[3], id[2], id[1]);
      }
    }
  }
  makeCap(1); makeCap(-1);

  // ---- surface helpers for details --------------------------------------------------------------
  const _X = new Float64Array(NR), _Y = new Float64Array(NR); let _zc = NaN;
  function surf(z, rf, out, side = 1) {
    if (z !== _zc) { section(z, _X, _Y); _zc = z; }
    const j = clamp(Math.floor(rf), 0, NR - 2), f = rf - j;
    return out.set(side * lerp(_X[j], _X[j + 1], f), lerp(_Y[j], _Y[j + 1], f), z);
  }
  const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
  function surfN(z, rf, out, side = 1) {
    surf(z, Math.max(0, rf - 0.3), _a); surf(z, Math.min(NR - 1, rf + 0.3), _b); surf(z - 0.012, rf, _c); surf(z + 0.012, rf, _d);
    out.subVectors(_b, _a).cross(_d.sub(_c)).normalize(); out.x *= side; return out;
  }
  function rowAtY(z, y) {
    if (z !== _zc) { section(z, _X, _Y); _zc = z; }
    for (let j = jC0; j < jBelt; j++) if (y >= _Y[j] && y <= _Y[j + 1]) return j + (y - _Y[j]) / Math.max(1e-6, _Y[j + 1] - _Y[j]);
    return y < _Y[jC0] ? jC0 : jBelt;
  }
  // A patch laid on the body surface: z0<z1, r0<r1 (fractional rows), lifted `off` along the normal.
  // r0/r1 may be functions of the 0..1 position along z, for slanted lamp shapes.
  function patch(geo, z0, z1, r0, r1, nz, nr, off, col, side, uvRect) {
    const p = new THREE.Vector3(), n = new THREE.Vector3(), ids = [];
    for (let a = 0; a <= nz; a++) {
      const ta = a / nz, z = lerp(z0, z1, ta), ra = typeof r0 === 'function' ? r0(ta) : r0, rb = typeof r1 === 'function' ? r1(ta) : r1;
      for (let b = 0; b <= nr; b++) {
        const r = lerp(ra, rb, b / nr); surf(z, r, p, side); surfN(z, r, n, side); p.addScaledVector(n, off);
        let u = ta, w = b / nr;
        if (uvRect) { u = lerp(uvRect[0], uvRect[2], side > 0 ? 1 - ta : ta); w = lerp(uvRect[1], uvRect[3], b / nr); }
        ids.push(geo.v(p.x, p.y, p.z, n.x, n.y, n.z, col, u, w));
      }
    }
    for (let a = 0; a < nz; a++) for (let b = 0; b < nr; b++) {
      const i0 = a * (nr + 1) + b, i1 = i0 + 1, i2 = i0 + nr + 1, i3 = i2 + 1;
      if (side > 0) geo.quad(ids[i0], ids[i1], ids[i3], ids[i2]); else geo.quad(ids[i0], ids[i2], ids[i3], ids[i1]);
    }
  }
  // A flat-ish patch on an end cap, x0<x1, y0<y1.
  function capPatch(geo, end, x0, x1, y0, y1, nx, ny, off, col, uvRect) {
    const cap = caps[end], n = new THREE.Vector3(), ids = [];
    // the fascia is curved both ways: a patch must be cut at least as finely as the surface under it
    nx = Math.max(nx, Math.ceil((x1 - x0) / [0.3, 0.16, 0.085][lvl])); ny = Math.max(ny, Math.ceil((y1 - y0) / [0.12, 0.06, 0.035][lvl]));
    off *= [3, 2, 1.4][lvl];
    for (let a = 0; a <= nx; a++) for (let b = 0; b <= ny; b++) {
      const x = lerp(x0, x1, a / nx), y = lerp(y0, y1, b / ny); cap.nAt(x, y, n);
      let u = a / nx, w = b / ny; if (uvRect) { u = lerp(uvRect[0], uvRect[2], end > 0 ? a / nx : 1 - a / nx); w = lerp(uvRect[1], uvRect[3], b / ny); }
      ids.push(geo.v(x, y, cap.zAt(x, y) + end * off, n.x, n.y, n.z, col, u, w));
    }
    for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
      const i0 = a * (ny + 1) + b, i1 = i0 + 1, i2 = i0 + ny + 1, i3 = i2 + 1;
      if (end > 0) geo.quad(ids[i0], ids[i2], ids[i3], ids[i1]); else geo.quad(ids[i0], ids[i1], ids[i3], ids[i2]);
    }
  }
  // A round, slightly domed lens on an end cap. rings: [[radius fraction, colour], ...] from the centre out.
  function capDisc(geo, end, cx, cy, r, seg, off, dome, rings) {
    const cap = caps[end], n = new THREE.Vector3(), ids = [];
    off *= [3, 2, 1.4][lvl];
    for (let a = 0; a < rings.length; a++) {
      const rf = rings[a][0], col = rings[a][1];
      for (let b = 0; b < seg; b++) {
        const ang = (b / seg) * Math.PI * 2, ca = Math.cos(ang), sa = Math.sin(ang), x = cx + ca * r * rf, y = cy + sa * r * rf;
        cap.nAt(x, y, n); n.x += (ca * rf * 2 * dome) / r; n.y += (sa * rf * 2 * dome) / r; n.normalize();
        ids.push(geo.v(x, y, cap.zAt(x, y) + end * (off + dome * (1 - rf * rf)), n.x, n.y, n.z, col));
      }
    }
    for (let a = 0; a < rings.length - 1; a++) for (let b = 0; b < seg; b++) {
      const i0 = a * seg + b, i1 = a * seg + ((b + 1) % seg), o0 = i0 + seg, o1 = i1 + seg;
      if (end > 0) geo.quad(ids[i0], ids[o0], ids[o1], ids[i1]); else geo.quad(ids[i0], ids[i1], ids[o1], ids[o0]);
    }
  }
  // A thin ribbon following a polyline on the surface (shut-lines, mouldings). pts: [{p, n}] with THREE vectors.
  function ribbon(geo, pts, hw, lift, col) {
    const t = new THREE.Vector3(), bn = new THREE.Vector3(), ids = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[Math.max(0, k - 1)].p, b = pts[Math.min(pts.length - 1, k + 1)].p, { p, n } = pts[k];
      t.subVectors(b, a).normalize(); bn.crossVectors(n, t).normalize();
      ids.push(geo.v(p.x - bn.x * hw + n.x * lift, p.y - bn.y * hw + n.y * lift, p.z - bn.z * hw + n.z * lift, n.x, n.y, n.z, col, 0, k / (pts.length - 1)));
      ids.push(geo.v(p.x + bn.x * hw + n.x * lift, p.y + bn.y * hw + n.y * lift, p.z + bn.z * hw + n.z * lift, n.x, n.y, n.z, col, 1, k / (pts.length - 1)));
    }
    for (let k = 0; k < pts.length - 1; k++) geo.quad(ids[k * 2], ids[k * 2 + 2], ids[k * 2 + 3], ids[k * 2 + 1]);
  }
  function linePts(z0, r0, z1, r1, n, side) {
    const out = [];
    for (let k = 0; k <= n; k++) { const t = k / n, p = new THREE.Vector3(), nn = new THREE.Vector3(); surf(lerp(z0, z1, t), lerp(r0, r1, t), p, side); surfN(lerp(z0, z1, t), lerp(r0, r1, t), nn, side); out.push({ p, n: nn }); }
    return out;
  }

  const kit = {
    s, hi, lvl, parts, zF, zR, zFA, zRA, W2, Ra, yc, NS, NG, NT, NR, jC0, jS1, jBelt, jRail, jTop, zD0, zD2, zBp, sgF, sgR,
    belt, centre, halfW, bot, beltRaw, surf, surfN, rowAtY, patch, capPatch, capDisc, ribbon, linePts, caps, police, trunk, BLACK, DARKC, liv,
    stations: NSt, doorT: DOOR_T,
    // which part a detail on the body side belongs to: the door's own part when it lies on a front door
    doorPre: (z, side) => (hi && z > zBp && z < zD0 ? (side > 0 ? 'dL:' : 'dR:') : ''),
  };
  return kit;
}

// Recompute normals on a set of Geos so that edges sharper than the threshold stay hard and everything else stays
// smooth (vertices are matched by position, across the Geos given). Used by the supercar's creased surfacing.
export function creaseNormals(geos, cosThr = 0.9) {
  const key = (g, i) => Math.round(g.p[i * 3] * 4000) + ',' + Math.round(g.p[i * 3 + 1] * 4000) + ',' + Math.round(g.p[i * 3 + 2] * 4000);
  const at = new Map(), faces = [];
  for (const g of geos) for (let f = 0; f < g.idx.length; f += 3) {
    const a = g.idx[f], b = g.idx[f + 1], c = g.idx[f + 2], P = g.p;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2], vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]);
    if (l < 1e-10) continue;
    const fc = { g, v: [a, b, c], n, u: [n[0] / l, n[1] / l, n[2] / l] }; faces.push(fc);
    for (const i of fc.v) { const k = key(g, i); let arr = at.get(k); if (!arr) at.set(k, arr = []); arr.push(fc); }
  }
  const out = new Map(geos.map((g) => [g, new Float32Array(g.n)]));
  for (const fc of faces) for (const i of fc.v) {
    let x = 0, y = 0, z = 0;
    for (const o of at.get(key(fc.g, i))) if (o.u[0] * fc.u[0] + o.u[1] * fc.u[1] + o.u[2] * fc.u[2] > cosThr) { x += o.n[0]; y += o.n[1]; z += o.n[2]; }
    const l = Math.hypot(x, y, z) || 1, N = out.get(fc.g); N[i * 3] = x / l; N[i * 3 + 1] = y / l; N[i * 3 + 2] = z / l;
  }
  for (const g of geos) g.n = Array.from(out.get(g));
}
