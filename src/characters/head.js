// Head: skull, jaw and face lofted from horizontal slices with the features sculpted in, plus
// eyes with lids, ears, hair as layered shells, and headwear.
import { resample, fbm, sstep, lerp, col, mulc } from './geo.js';

const G = Math.exp;
// [y, half-width, front, back, cz, front exponent, weights, ring step]
const HEAD = [
  [1.47, 0.069, 0.056, 0.068, -0.02, 1, { spine3: 0.5, neck: 0.5 }, 0.012],
  [1.5, 0.064, 0.053, 0.064, -0.018, 1, { neck: 1 }, 0.012],
  [1.535, 0.061, 0.051, 0.062, -0.014, 1, { neck: 0.7, head: 0.3 }, 0.01],
  [1.553, 0.059, 0.052, 0.061, -0.01, 1, { neck: 0.4, head: 0.6 }, 0.006],
  [1.562, 0.049, 0.07, 0.06, -0.006, 1.15, { head: 1 }, 0.005],
  [1.57, 0.052, 0.084, 0.062, -0.004, 1.25, { head: 1 }, 0.005],
  [1.585, 0.06, 0.09, 0.066, -0.003, 1.2, { head: 1 }, 0.0036],
  [1.6, 0.066, 0.0925, 0.072, -0.003, 1.12, { head: 1 }, 0.0036],
  [1.62, 0.071, 0.093, 0.082, -0.003, 1.05, { head: 1 }, 0.0036],
  [1.645, 0.0745, 0.094, 0.092, -0.003, 1, { head: 1 }, 0.0045],
  [1.675, 0.0765, 0.096, 0.099, -0.003, 0.97, { head: 1 }, 0.0045],
  [1.705, 0.078, 0.0975, 0.102, -0.003, 0.95, { head: 1 }, 0.006],
  [1.735, 0.0765, 0.095, 0.1, -0.003, 0.95, { head: 1 }, 0.009],
  [1.76, 0.071, 0.087, 0.093, -0.003, 0.95, { head: 1 }, 0.009],
  [1.78, 0.057, 0.069, 0.076, -0.003, 1, { head: 1 }, 0.008],
  [1.793, 0.039, 0.046, 0.053, -0.003, 1, { head: 1 }, 0.007],
  [1.8, 0.016, 0.018, 0.022, -0.003, 1, { head: 1 }, 0.007],
];
export function headRings(detail, scale = 1, minY = 0) {
  const ctrl = HEAD.filter((h) => h[0] >= minY).map((h) => ({ c: [0, h[0], h[4]], rx: h[1] * scale, rz: h[2] * scale, rzb: h[3] * scale, ef: h[5], e: 1, w: h[6], step: h[7] / detail }));
  return resample(ctrl, 0.008 / detail);
}
// sculpted features, as an outward displacement of the skull surface
export function faceDisp(p, a, f = {}) {
  const x = p[0], ax = Math.abs(x), y = p[1], sa = Math.sin(a);
  const side = jawSide(p, a, f); const fr = sstep(0, 0.3, sa); if (fr <= 0) return side;
  const nose = f.nose ?? 1, jaw = f.jaw ?? 1;
  let d = 0;
  if (y > 1.618 && y < 1.705) { // nose: ridge from between the brows to the tip, then the underside
    const t = Math.min(1, (1.694 - y) / (1.694 - 1.631)), h = y > 1.631 ? lerp(0.0035, 0.026, Math.pow(Math.max(0, t), 1.25)) : lerp(0.026, 0.006, (1.631 - y) / 0.013);
    d += nose * h * G(-((x / lerp(0.0075, 0.0125, Math.max(0, t))) ** 2)) * sstep(1.705, 1.69, y);
  }
  d += nose * 0.0065 * G(-(((ax - 0.0135) / 0.0062) ** 2) - ((y - 1.6305) / 0.0058) ** 2);            // nostril wings
  d -= 0.0155 * G(-(((ax - 0.0325) / 0.0175) ** 2) - ((y - 1.676) / 0.0105) ** 2);                     // eye sockets
  d += 0.0068 * G(-(((y - 1.699) / 0.0078) ** 2)) * sstep(0.068, 0.03, ax);                           // brow ridge
  d += 0.0052 * G(-(((ax - 0.052) / 0.016) ** 2) - ((y - 1.654) / 0.013) ** 2);                         // cheekbones
  d -= 0.0042 * G(-(((ax - 0.042) / 0.014) ** 2) - ((y - 1.614) / 0.015) ** 2);                         // hollow under the cheek
  d += 0.0048 * G(-((x / 0.03) ** 2) - ((y - 1.603) / 0.016) ** 2);                                    // muzzle
  d += 0.0046 * G(-((x / 0.021) ** 2) - ((y - 1.6072) / 0.004) ** 2);                                  // upper lip
  d += 0.0054 * G(-((x / 0.018) ** 2) - ((y - 1.5972) / 0.0044) ** 2);                                 // lower lip
  d -= 0.0036 * G(-((x / 0.025) ** 2) - ((y - 1.6025) / 0.0024) ** 2);                                 // the line between them
  d -= 0.0036 * G(-((x / 0.014) ** 2) - ((y - 1.5892) / 0.004) ** 2);
  d += 0.0045 * G(-((x / 0.012) ** 2) - ((y - 1.528) / 0.012) ** 2) - 0.003 * G(-(((ax - 0.03) / 0.012) ** 2) - ((y - 1.52) / 0.02) ** 2);   // throat, hollows beside it                                  // dip under the lower lip
  d += jaw * 0.0058 * G(-((x / 0.02) ** 2) - ((y - 1.578) / 0.009) ** 2);                              // chin
  d -= 0.003 * G(-(((ax - 0.068) / 0.012) ** 2) - ((y - 1.705) / 0.02) ** 2);                          // temples
  return d * fr + side;
}
// the angle of the jaw and the cheek plane, on the sides of the face
function jawSide(p, a, f) {
  const y = p[1], ca = Math.abs(Math.cos(a)), sa = Math.sin(a);
  return (f.jaw ?? 1) * 0.0045 * G(-(((y - 1.594) / 0.016) ** 2)) * sstep(0.55, 0.95, ca) * sstep(-0.5, 0.1, sa) - 0.003 * G(-(((y - 1.625) / 0.014) ** 2)) * sstep(0.5, 0.9, ca) * sstep(-0.2, 0.3, sa);
}
// hairline height for a given angle around the head (a = PI/2 is the front)
function hairline(a, style) {
  const sa = Math.sin(a);
  if (style === 'long') return sa > 0.3 ? lerp(1.6, 1.752, sstep(0.3, 0.8, sa)) : 1.505;
  if (sa > 0) return sa < 0.3 ? lerp(1.7, 1.672, sstep(0.0, 0.12, sa) * sstep(0.3, 0.2, sa)) : lerp(1.7, style === 'balding' ? 1.79 : 1.754, sstep(0.3, 0.86, sa));
  return lerp(1.695, 1.612, sstep(-0.08, -0.62, sa)) - 0.012 * sstep(-0.86, -1, sa);   // tapers to a soft point at the nape
}
const HAIR_TH = { short: 0.009, buzz: 0.003, medium: 0.02, long: 0.022, balding: 0.006 };

export function buildHead(B, spec) {
  const skin = B.skinMul ? [1, 1, 1] : col(spec.skin), uvFn = (p) => [0.5 + p[0] / 0.24, (p[1] - 1.44) / 0.4], f = spec.face || {};
  const rings = headRings(B.detail), o = { n: B.detail < 0.6 ? 40 : 48, warp: 0.6, capB: true, uvFn, disp: (p, a) => faceDisp(p, a, f), colorFn: () => skin };
  const S = B.slot('skin'), v0 = S.pos.length / 3;
  if (!spec.balaclava) B.loft('skin', rings, o);
  else { // knitted balaclava with an eye opening; skin only shows through the slot
    B.loft('skin', rings, { ...o, skip: (p) => !(p[2] > 0.03 && p[1] > 1.655 && p[1] < 1.7 && Math.abs(p[0]) < 0.07) });
    const knit = col(spec.balaclava);
    B.loft('cloth', rings, { n: 56, warp: 0.6, capB: true, uv: [6, 9], disp: (p, a) => faceDisp(p, a, f) + 0.004 + 0.0005 * Math.sin(a * 90), colorFn: (p) => mulc(knit, 1 + 0.2 * fbm(p[0] * 30, p[1] * 30, p[2] * 30)), skip: (p) => p[2] > 0.045 && Math.abs(p[1] - 1.6775) < 0.0125 && Math.abs(p[0]) < 0.057 });
  }
  if (B.detail < 0.6) return;
  // eyes: ball, upper and lower lids
  for (const s of [1, -1]) {
    let zs = 0.07, best = 1e9;
    for (let i = v0; i < S.pos.length / 3; i++) { const dx = S.pos[i * 3] - 0.0325 * s, dy = S.pos[i * 3 + 1] - 1.676, z = S.pos[i * 3 + 2]; const dd = dx * dx + dy * dy; if (z > 0 && dd < best) { best = dd; zs = z; } }
    const R = 0.0122, c = [0.0325 * s, 1.676, zs - R + 0.0056], w = { head: 1 };
    B.patch('eye', 10, 6, (u, v) => { const th = lerp(-0.62, 0.62, v), ps = lerp(-1.25, 1.25, u); return { p: [c[0] + R * Math.sin(ps) * Math.cos(th), c[1] + R * Math.sin(th), c[2] + R * Math.cos(ps) * Math.cos(th)], w }; }, { out: [0, 0, 1], outFn: (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]], uv: [1, 1] });
    const es = B.slot('eye'); // overwrite uvs with a front projection (iris texture)
    for (let i = es.pos.length / 3 - 77; i < es.pos.length / 3; i++) { es.uv[i * 2] = 0.5 + (es.pos[i * 3] - c[0]) / (2 * R); es.uv[i * 2 + 1] = 0.5 + (es.pos[i * 3 + 1] - c[1]) / (2 * R); }
    const lid = (t0, t1, k) => B.patch('skin', 10, 4, (u, v) => { const ps = lerp(-1.2, 1.2, u), e = Math.cos(ps * 1.25); const th = lerp(t0 * Math.max(0.15, e), t1, v), RR = R + 0.0012 + 0.0016 * v; return { p: [c[0] + RR * Math.sin(ps) * Math.cos(th), c[1] + RR * Math.sin(th), c[2] + RR * Math.cos(ps) * Math.cos(th)], w, c: mulc(skin, k) }; }, { outFn: (p) => [p[0] - c[0], p[1] - c[1], p[2] - c[2]], uv: [0, 0] });
    lid(0.17 + (f.lid ?? 0), 1.45, 0.5); lid(-0.31, -1.45, 0.68);
    const ss = B.slot('skin'); for (let i = ss.pos.length / 3 - 110; i < ss.pos.length / 3; i++) { ss.uv[i * 2] = 0.04; ss.uv[i * 2 + 1] = 0.04; }
  }
  // ears
  if (!spec.balaclava && spec.headwear !== 'hood') for (const s of [1, -1]) {
    const bx = [0, 0, 1], bz = [0, 1, 0], ec = skin, w = { head: 1 };
    const r = (x, z, rz, ry, dy = 0) => ({ c: [x * s, 1.661 + dy, z], rx: rz, rz: ry, rzb: ry * 0.92, bx, bz, w, ef: 0.85 });
    B.loft('skin', [r(0.066, -0.006, 0.014, 0.025), r(0.075, -0.014, 0.017, 0.033, 0.002), r(0.081, -0.022, 0.018, 0.034, 0.003), r(0.0825, -0.024, 0.0145, 0.03, 0.003), r(0.079, -0.02, 0.01, 0.022, 0.002), r(0.075, -0.016, 0.004, 0.011, 0)], { n: 12, capB: true, uvFn: () => [0.04, 0.04], colorFn: () => [ec[0] * 1.05, ec[1] * 0.9, ec[2] * 0.88] });
  }
}

export function buildHair(B, spec) {
  const H = spec.hair; if (!H || H.style === 'bald' || spec.balaclava || spec.headwear === 'hood') return;
  const style = H.style, hat = spec.headwear, base = col(H.color);
  const TH = hat && hat !== 'none' ? Math.min(HAIR_TH[style], 0.004) : HAIR_TH[style];
  const skinC = mulc(col(spec.skin), 0.75);
  const rings = headRings(B.detail * 0.62, 1, style === 'long' ? 1.49 : 1.6);
  const thick = (p, a) => {
    const hl = hairline(a, style) + 0.006 * fbm(a * 9, p[1] * 40, 3);
    let t = lerp(0.0012, TH, sstep(0, style === 'long' ? 0.05 : 0.03, p[1] - hl)) * (style === 'long' ? 1 : 0.4 + 0.6 * sstep(1.69, 1.78, p[1]));
    if (style === 'long') t += 0.036 * sstep(1.62, 1.53, p[1]) + 0.006 * fbm(a * 5, p[1] * 12, 1);
    if (style === 'medium') t += 0.006 * fbm(a * 4, p[1] * 25, 7);
    return t;
  };
  const skipFn = (p, k, u) => { const a = Math.PI / 2 + (2 * Math.PI * u - Math.PI); return p[1] < hairline(a, style) + 0.005 * fbm(a * 14, 2, 5); };
  const shells = B.detail < 0.6 ? 1 : 2;
  for (let sh = 0; sh < shells; sh++) {
    B.loft(sh === 0 ? 'hair' : 'hairfx', rings, {
      n: style === 'long' ? 28 : 36, capB: true, uv: [sh === 0 ? 10 : 14, 26], skip: sh === 0 ? (p, k, u) => p[1] < hairline(Math.PI / 2 + (2 * Math.PI * u - Math.PI), style) - 0.016 :(p, k, u) => { const a = Math.PI / 2 + (2 * Math.PI * u - Math.PI); return p[1] < hairline(a, style) + 0.026 + 0.008 * fbm(a * 14, 2, 5); },
      disp: (p, a) => faceDisp(p, a) * 0.3 + thick(p, a) * (1 + sh * (style === 'buzz' ? 0.5 : 0.22)) + sh * 0.0012,
      colorFn: (p, a) => { const c = mulc(base, (sh === 0 ? 0.75 : 1 + 0.25 * sh) * (1 + 0.5 * fbm(a * 7, p[1] * 30, 2))), k = sh === 0 && style !== "long" ? (Math.sin(a) < 0.1 ? sstep(-0.014, 0.024, p[1] - hairline(a, style) + 0.012 * fbm(a * 22, p[1] * 70, 4)) : sstep(-0.003, 0.009, p[1] - hairline(a, style))) : 1; /* the nape fades out like a real haircut, not a painted edge */ return [lerp(skinC[0], c[0], k), lerp(skinC[1], c[1], k), lerp(skinC[2], c[2], k)]; },
    });
  }
}

export function buildHeadwear(B, spec) {
  const hw = spec.headwear; if (!hw || hw === 'none' || hw === 'hood') return;
  const w = { head: 1 }, c0 = col(spec.hatColor ?? 0x15171c);
  if (hw === 'beanie') {
    const rings = headRings(B.detail * 0.5, 1, 1.66);
    // sits low on the brow and over the ears, lower still at the back; the crown is slack and slumps backward; folded cuff
    const edge = (a) => lerp(1.662, 1.712, sstep(-0.1, 0.55, Math.sin(a)));
    const slump = (p, a) => 0.009 + 0.0009 * Math.sin(a * 80) + sstep(1.75, 1.8, p[1]) * (0.004 + 0.012 * Math.max(0, -Math.sin(a))) - 0.004 * sstep(1.7, 1.76, p[1]) * Math.abs(Math.cos(a)) + 0.004 * fbm(p[0] * 30, p[1] * 30, p[2] * 30);
    B.loft('cloth', rings, { n: 40, capB: true, uv: [8, 12], skip: (p, k, u) => p[1] < edge(Math.PI / 2 + (2 * Math.PI * u - Math.PI)), disp: slump, colorFn: (p, a) => mulc(c0, (1 + 0.3 * fbm(p[0] * 40, p[1] * 40, p[2] * 40)) * (0.82 + 0.18 * Math.abs(Math.sin(a * 20)))) });
    B.loft('cloth', rings, { n: 40, uv: [8, 12], skip: (p, k, u) => { const e = edge(Math.PI / 2 + (2 * Math.PI * u - Math.PI)); return p[1] < e - 0.006 || p[1] > e + 0.044; }, disp: (p, a) => 0.0145 + 0.0012 * Math.sin(a * 80), colorFn: (p, a) => mulc(c0, (0.9 + 0.2 * fbm(p[0] * 40, p[1] * 40, p[2] * 40)) * (0.8 + 0.2 * Math.abs(Math.sin(a * 20)))) });
  } else if (hw === 'peaked' || hw === 'cap') {
    const pk = hw === 'peaked', r = (y, rx, rz, rzb, cz = -0.004) => ({ c: [0, y, cz], rx, rz, rzb, w });
    const ctrl = pk
      ? [r(1.724, 0.083, 0.104, 0.107), r(1.76, 0.083, 0.102, 0.105), { ...r(1.764, 0.085, 0.104, 0.106), hard: true }, r(1.79, 0.108, 0.122, 0.118), r(1.808, 0.112, 0.128, 0.118, 0.0), r(1.82, 0.09, 0.104, 0.094, 0.004), r(1.824, 0.03, 0.04, 0.03, 0.004)]
      : [r(1.735, 0.082, 0.102, 0.106), r(1.765, 0.08, 0.1, 0.103), r(1.795, 0.068, 0.085, 0.088), r(1.812, 0.045, 0.058, 0.06), r(1.818, 0.012, 0.016, 0.016)];
    const band = col(pk ? 0x0b0c0f : spec.hatColor ?? 0x20242c);
    B.loft('cloth', resample(ctrl, 0.012 / B.detail), { n: 36, capB: true, uv: [6, 6], colorFn: (p) => (pk && p[1] < 1.763 ? band : mulc(c0, 1 + 0.16 * fbm(p[0] * 20, p[1] * 20, p[2] * 20))), disp: (p, a) => (pk ? 0.004 * Math.max(0, Math.sin(a)) * sstep(1.78, 1.81, p[1]) : 0.0012 * Math.sin(a * 6)) });
    // visor
    const vis = (u, v) => { const ang = lerp(-1.05, 1.05, u), rr = 1 + v * (pk ? 0.5 : 0.75) * Math.cos(ang * 0.9); return { p: [Math.sin(ang) * 0.083 * rr, (pk ? 1.728 : 1.742) - v * (pk ? 0.03 : 0.022) - 0.006 * Math.cos(ang * 2) * v, -0.004 + Math.cos(ang) * 0.103 * rr], w }; };
    B.patch(pk ? 'gloss' : 'cloth', 12, 4, vis, { color: pk ? col(0x08080a) : mulc(c0, 0.9), double: true, out: [0, 1, 0.2] });
    if (pk) B.patch('metal', 3, 4, (u, v) => { const hw2 = v < 0.5 ? 1 : Math.sqrt(Math.max(0, 1 - ((v - 0.5) / 0.5) ** 2)); return { p: [(u - 0.5) * 0.036 * hw2, 1.802 - v * 0.04, 0.123 - v * 0.012 + 0.002 * Math.sin(u * Math.PI)], w }; }, { color: col(0xb89a4a), out: [0, 0, 1] });
  } else if (hw === 'hardhat') {
    const r = (y, k) => ({ c: [0, y, -0.004], rx: 0.09 * k, rz: 0.112 * k, rzb: 0.114 * k, w });
    B.loft('gloss', resample([{ ...r(1.742, 1.22), rz: 0.165 }, { ...r(1.75, 1.04), hard: true }, r(1.775, 1.0), r(1.805, 0.86), r(1.826, 0.6), r(1.836, 0.2)], 0.012 / B.detail), { n: 32, capB: true, uv: [1, 1], colorFn: () => c0, disp: (p, a) => 0.004 * G(-((Math.cos(a)) ** 2) * 30) * sstep(1.76, 1.8, p[1]) });
  }
}
