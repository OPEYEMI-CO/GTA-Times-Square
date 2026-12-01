// CPU side of the material library: the integer hash / value noise that the shader repeats
// bit-for-bit (so puddleAt() agrees with what is drawn), the street lookup generated from the
// level, and the small procedural textures (noise, crack distance field, procedural sets).
// Everything here is deterministic: no Math.random.
import * as THREE from 'three';

// ---- integer hash + value noise (mirrored in GLSL: rfHash / rfVNoise) ------------------------
const OFF = 8192;
export function hash2(ix, iy) {
  let h = (Math.imul(ix + OFF, 374761393) + Math.imul(iy + OFF, 668265263)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  h = (h ^ (h >>> 16)) >>> 0;
  return (h & 0xffff) / 65535;
}
export function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return (a + (b - a) * fx) + ((c + (d - c) * fx) - (a + (b - a) * fx)) * fy;
}
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---- streets: which street is this point on / nearest to -------------------------------------
// e = distance from the kerb line (negative on the roadway), d = distance from the centre line.
export function makeStreetLookup(level) {
  const streets = level.streets.map((s) => ({ x: s.axis === 'x', c: s.c, half: s.half }));
  const js = (x, z) => {
    let e = 1e3, d = 0, axis = 0;
    for (const s of streets) { const dd = Math.abs((s.x ? z : x) - s.c), ee = dd - s.half; if (ee < e) { e = ee; d = dd; axis = s.x ? 0 : 1; } }
    return { e, d, axis };
  };
  let glsl = 'void rfStreet(vec2 xz, out float e, out float d, out float axis) {\n  e = 1000.0; d = 0.0; axis = 0.0; float dd; float ee;\n';
  for (const s of streets) {
    glsl += `  dd = abs(${s.x ? 'xz.y' : 'xz.x'} - (${s.c.toFixed(3)})); ee = dd - ${s.half.toFixed(3)}; if (ee < e) { e = ee; d = dd; axis = ${s.x ? '0.0' : '1.0'}; }\n`;
  }
  glsl += '}\n';
  return { js, glsl };
}

// Standing-water field for the roadway. GLSL twin: rfPuddleRaw. Returns the raw field; the
// water depth is clamp((raw - level(wetness)) / PUDDLE_SPAN, 0, 1).
export const PUDDLE_SPAN = 0.10;
export const puddleLevel = (wet) => 0.86 + (0.60 - 0.86) * Math.min(1, Math.max(0, wet));
export function puddleNoise(x, z) {
  return vnoise(x * 0.13 + 3.7, z * 0.13 + 9.1) * 0.5 + vnoise(x * 0.41 + 17.3, z * 0.41 + 4.9) * 0.32 + vnoise(x * 1.27 + 31.0, z * 1.27 + 8.0) * 0.18;
}
// GLSL twin: the RF_KIND 2 branch (slab tilt and joints decide where the pavement ponds)
export function sidewalkRaw(x, z) {
  const sx = x / 1.5, sz = z / 1.5, cx = Math.floor(sx), cz = Math.floor(sz), fx = sx - cx, fz = sz - cz;
  const sh1 = hash2(cx, cz), sh2 = hash2(cx + 57, cz + 113), jd = Math.min(fx, 1 - fx, fz, 1 - fz) * 1.5;
  const pb = (1 - sstep(0, 0.16, jd)) * 0.07 + ((sh1 - 0.5) * (fx - 0.5) + (sh2 - 0.5) * (fz - 0.5)) * 0.30 - 0.13;
  return puddleNoise(x * 2.1 + 40, z * 2.1 + 11) + pb;
}
export function puddleRaw(x, z, st) {
  const n = puddleNoise(x, z);
  const gut = st.e < 0 ? sstep(-0.9, -0.1, st.e) : 0;
  const lane = Math.abs((((st.d % 3.3) + 3.3) % 3.3) - 1.65);
  const q = (lane - 0.8) / 0.25;
  const rut = st.e < -2.4 ? Math.exp(-q * q) : 0;
  return n * 0.62 + 0.14 + gut * 0.30 + rut * 0.11;
}

// ---- small helpers for generated textures ----------------------------------------------------
function dataTex(data, w, h, srgb) {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
  t.anisotropy = 2; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.needsUpdate = true;
  return t;
}
const lat = (ix, iy, p, seed) => hash2(((ix % p) + p) % p + seed * 131, ((iy % p) + p) % p + seed * 977);
// tileable value noise on [0,1)^2 with `p` lattice cells across
function tnoise(u, v, p, seed, py = p) {
  const x = u * p, y = v * py, ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => hash2(((a % p) + p) % p + seed * 131, ((b % py) + py) % py + seed * 977);
  const a = h(ix, iy), b = h(ix + 1, iy), c = h(ix, iy + 1), d = h(ix + 1, iy + 1);
  return a + (b - a) * fx + (c + (d - c) * fx - (a + (b - a) * fx)) * fy;
}
function tfbm(u, v, p, oct, seed) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < oct; o++) { s += tnoise(u, v, p << o, seed + o * 7) * a; n += a; a *= 0.5; }
  return s / n;
}
// tileable Worley F1: distance to the nearest of one jittered point per cell, in cell units
function tworley(u, v, p, seed, out) {
  const x = u * p, y = v * p, cx = Math.floor(x), cy = Math.floor(y);
  let best = 9, bi = 0, bj = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const gx = cx + i, gy = cy + j;
    const px = gx + lat(gx, gy, p, seed), py = gy + lat(gx, gy, p, seed + 3);
    const d = Math.hypot(px - x, py - y);
    if (d < best) { best = d; bi = gx; bj = gy; }
  }
  if (out) { out.i = ((bi % p) + p) % p; out.j = ((bj % p) + p) % p; }
  return best;
}
function stretch(ch) { // normalise a Float32Array to 0..1 using its 1st / 99th percentile
  const s = Float32Array.from(ch).sort(); const lo = s[Math.floor(s.length * 0.01)], hi = s[Math.floor(s.length * 0.99)];
  for (let i = 0; i < ch.length; i++) ch[i] = Math.min(1, Math.max(0, (ch[i] - lo) / (hi - lo || 1)));
  return ch;
}

// RGBA noise: R, G = two independent large-blob fbm, B = fine grain, A = cellular blotches.
export function makeNoiseTexture(N = 256) {
  const R = new Float32Array(N * N), Gc = new Float32Array(N * N), B = new Float32Array(N * N), A = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x;
    R[i] = tfbm(u, v, 4, 5, 1); Gc[i] = tfbm(u, v, 5, 5, 23); B[i] = tfbm(u, v, 32, 3, 51); A[i] = tworley(u, v, 9, 77) * 0.7 + tfbm(u, v, 12, 3, 91) * 0.5;
  }
  stretch(R); stretch(Gc); stretch(B); stretch(A);
  const d = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { d[i * 4] = R[i] * 255; d[i * 4 + 1] = Gc[i] * 255; d[i * 4 + 2] = B[i] * 255; d[i * 4 + 3] = A[i] * 255; }
  return dataTex(d, N, N, false);
}

// Feature field, tileable. R = distance to long cracks, A = distance to hairline cracks
// (both 0 on the crack .. 1 at FEAT_REACH texels away), G = signed distance to repair patches
// (0.5 on the edge), B = per-patch tone.
export const FEAT_SIZE = 512, FEAT_REACH = 10;
export function makeFeatureTexture() {
  const N = FEAT_SIZE, M = FEAT_REACH;
  const dR = new Float32Array(N * N).fill(M), dA = new Float32Array(N * N).fill(M);
  let k = 0; const rnd = () => hash2(k++ * 7 + 3, 9001 + ((k * 13) % 977));
  function seg(buf, x0, y0, x1, y1) {
    const minx = Math.floor(Math.min(x0, x1) - M), maxx = Math.ceil(Math.max(x0, x1) + M);
    const miny = Math.floor(Math.min(y0, y1) - M), maxy = Math.ceil(Math.max(y0, y1) + M);
    const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1e-6;
    for (let y = miny; y <= maxy; y++) for (let x = minx; x <= maxx; x++) {
      let t = ((x - x0) * dx + (y - y0) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(x - (x0 + dx * t), y - (y0 + dy * t));
      const i = (((y % N) + N) % N) * N + (((x % N) + N) % N);
      if (d < buf[i]) buf[i] = d;
    }
  }
  function walk(buf, x, y, ang, len, wob, branch, depth) {
    const step = 3.5;
    for (let s = 0; s < len; s += step) {
      ang += (rnd() - 0.5) * wob;
      if (rnd() < 0.06) ang += (rnd() - 0.5) * 1.4;           // a sudden kink
      const nx = x + Math.cos(ang) * step, ny = y + Math.sin(ang) * step;
      seg(buf, x, y, nx, ny); x = nx; y = ny;
      if (depth < 2 && rnd() < branch) walk(buf, x, y, ang + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.9), len * (0.25 + rnd() * 0.3), wob, branch * 0.6, depth + 1);
    }
  }
  for (let i = 0; i < 6; i++) walk(dR, rnd() * N, rnd() * N, Math.floor(rnd() * 4) * Math.PI / 2 + (rnd() - 0.5) * 0.5, 140 + rnd() * 320, 0.38, 0.022, 0);
  for (let i = 0; i < 46; i++) walk(dA, rnd() * N, rnd() * N, rnd() * Math.PI * 2, 30 + rnd() * 110, 0.7, 0.05, 1);
  // repair patches: axis-aligned trench cuts
  const rects = [];
  for (let i = 0; i < 4; i++) {
    const long = 60 + rnd() * 150, short = 20 + rnd() * 30, horiz = rnd() < 0.5;
    rects.push({ cx: rnd() * N, cy: rnd() * N, hx: (horiz ? long : short) / 2, hy: (horiz ? short : long) / 2, tone: rnd() });
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let sd = 1e3, tone = 0;
    for (const r of rects) {
      let ox = Math.abs(x - r.cx); ox = Math.min(ox, N - ox); let oy = Math.abs(y - r.cy); oy = Math.min(oy, N - oy);
      const qx = ox - r.hx, qy = oy - r.hy;
      const s = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0);
      if (s < sd) { sd = s; tone = r.tone; }
    }
    const i = (y * N + x) * 4;
    d[i] = Math.min(1, dR[y * N + x] / M) * 255;
    d[i + 1] = Math.min(1, Math.max(0, 0.5 + sd / (2 * M))) * 255;
    d[i + 2] = tone * 255;
    d[i + 3] = Math.min(1, dA[y * N + x] / M) * 255;
  }
  const t = dataTex(d, N, N, false);
  return t;
}

// ---- procedural texture sets ---------------------------------------------------------------
// Each is { alb, nor, arm }: albedo RGBA (A = how much of the material tint applies),
// GL normal map from a height function, and AO / roughness / metal packed like Poly Haven's arm.
function makeSet(N, fn, bump) {
  const H = new Float32Array(N * N), alb = new Uint8Array(N * N * 4), arm = new Uint8Array(N * N * 4), nor = new Uint8Array(N * N * 4);
  const o = { h: 0, r: 1, g: 1, b: 1, a: 1, rough: 0.5, ao: 1, metal: 0 };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    o.h = 0; o.r = o.g = o.b = 1; o.a = 1; o.rough = 0.5; o.ao = 1; o.metal = 0;
    fn(x / N, y / N, o);
    const i = y * N + x; H[i] = o.h;
    alb[i * 4] = Math.min(1, Math.max(0, o.r)) * 255; alb[i * 4 + 1] = Math.min(1, Math.max(0, o.g)) * 255; alb[i * 4 + 2] = Math.min(1, Math.max(0, o.b)) * 255; alb[i * 4 + 3] = o.a * 255;
    arm[i * 4] = Math.min(1, Math.max(0, o.ao)) * 255; arm[i * 4 + 1] = Math.min(1, Math.max(0, o.rough)) * 255; arm[i * 4 + 2] = o.metal * 255; arm[i * 4 + 3] = 255;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const xm = (x + N - 1) % N, xp = (x + 1) % N, ym = (y + N - 1) % N, yp = (y + 1) % N;
    const dx = (H[y * N + xp] - H[y * N + xm]) * bump, dy = (H[yp * N + x] - H[ym * N + x]) * bump;
    const l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4;
    nor[i] = (-dx / l * 0.5 + 0.5) * 255; nor[i + 1] = (-dy / l * 0.5 + 0.5) * 255; nor[i + 2] = (1 / l * 0.5 + 0.5) * 255; nor[i + 3] = 255;
  }
  return { alb: dataTex(alb, N, N, true), nor: dataTex(nor, N, N, false), arm: dataTex(arm, N, N, false), proc: true };
}

export function makeProcSets() {
  const sets = {};
  // fine pebbly grain: moulded plastic, powder coat, rubber, cast metal
  sets.grain = makeSet(256, (u, v, o) => {
    const n = tfbm(u, v, 40, 3, 5), m = tfbm(u, v, 64, 2, 9);
    o.h = n; const c = 0.94 + 0.06 * m; o.r = o.g = o.b = c; o.rough = 0.5 + (n - 0.5) * 0.22 + (m - 0.5) * 0.12; o.ao = 0.85 + 0.15 * n;
  }, 5.0);
  // brushed / drawn metal: streaks along u
  sets.brushed = makeSet(256, (u, v, o) => {
    const s = tnoise(u, v, 2, 14, 128) * 0.5 + tnoise(u, v, 5, 15, 256) * 0.5, m = tfbm(u, v, 5, 3, 31);
    o.h = s; const c = 0.96 + 0.04 * s; o.r = o.g = o.b = c; o.rough = 0.5 + (s - 0.5) * 0.16 + (m - 0.5) * 0.2;
  }, 2.5);
  // plain weave
  sets.weave = makeSet(256, (u, v, o) => {
    const T = 32, a = u * T, b = v * T, ia = Math.floor(a), ib = Math.floor(b);
    const over = (ia + ib) % 2 === 0;
    const fa = Math.sin((a - ia) * Math.PI), fb = Math.sin((b - ib) * Math.PI);
    const warp = fa * (over ? 1 : 0.55), weft = fb * (over ? 0.55 : 1);
    const fib = tnoise(u, v, 128, 3);
    o.h = Math.max(warp, weft) * 0.85 + fib * 0.15;
    const c = 0.72 + 0.28 * o.h; o.r = o.g = o.b = c; o.rough = 0.5 + (fib - 0.5) * 0.2; o.ao = 0.55 + 0.45 * o.h;
  }, 6.0);
  // glazed ceramic tile, 4 x 4 per repeat, with grout
  sets.tile = makeSet(512, (u, v, o) => {
    const T = 4, a = u * T, b = v * T, ia = Math.floor(a), ib = Math.floor(b), fa = a - ia, fb = b - ib;
    const e = Math.min(fa, 1 - fa, fb, 1 - fb), g = 0.022;
    const tone = lat(ia, ib, T, 61), wav = tfbm(u, v, 6, 3, 67), scr = tfbm(u, v, 48, 2, 71);
    if (e < g) { o.h = 0.25 + scr * 0.1; o.r = 0.2; o.g = 0.19; o.b = 0.175; o.a = 0; o.rough = 0.92; o.ao = 0.6; }
    else {
      const bev = Math.min(1, (e - g) / 0.035);
      o.h = 0.4 + 0.6 * bev * (2 - bev) + wav * 0.12;
      const c = 0.86 + 0.14 * tone; o.r = o.g = o.b = c; o.a = 1; o.rough = 0.1 + scr * 0.12 + (tone > 0.8 ? 0.1 : 0); o.ao = 0.75 + 0.25 * bev;
    }
  }, 9.0);
  // polished granite: three minerals
  sets.speckle = makeSet(256, (u, v, o) => {
    const d = tnoise(u, v, 72, 81), k2 = tnoise(u, v, 110, 83), f = tfbm(u, v, 96, 2, 87);
    const k = d < 0.36 ? 0.1 : k2 > 0.66 ? 0.9 : 0.5;
    let c = k < 0.3 ? 0.26 : k < 0.72 ? 0.62 : 1.0; c *= 0.88 + 0.24 * f;
    o.r = c * (k > 0.72 ? 1.0 : 0.98); o.g = c * 0.97; o.b = c * (k > 0.72 ? 0.93 : 1.0);
    o.h = 0.5 + (d - 0.3) * 0.08; o.rough = k < 0.3 ? 0.42 : 0.5 + (f - 0.5) * 0.2;
  }, 1.0);
  // flat (glass): white, flat normal, mid roughness
  const one = (r, g, b, a, srgb) => { const t = dataTex(new Uint8Array([r, g, b, a]), 1, 1, srgb); t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
  sets.flat = { alb: one(255, 255, 255, 255, true), nor: one(128, 128, 255, 255, false), arm: one(255, 128, 0, 255, false), proc: true };
  return sets;
}
