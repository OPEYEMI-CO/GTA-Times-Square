// Painting a character's atlas: face, hair, clothes, hands and shoes, with the folds, seams, pockets and the
// shade under the chin and in the creases baked in, the way a texture artist of the early 2000s would have
// painted them by hand. Every routine works in (u round the part, world height in the rest pose), see atlas.js.
import { col } from '../geo.js';
import { warpU } from './build.js';

export const K = (hex) => col(hex);
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const HEAD_WARP = 0.62;
const fu = (a) => warpU(a, HEAD_WARP);                    // a feature at angle a round the head (0 = the middle of the face)
const BLACK = [0.012, 0.011, 0.011], WHITE = [0.62, 0.6, 0.57];

// ---- face and head ---------------------------------------------------------------------------------
// f: { skin, hair, eyes, style, beard, stubble, fem, age, brow, mask, glasses, smile }
export function paintHead(R, f) {
  const sk = f.skin, dk = mul(sk, 0.72), dd = mul(sk, 0.52), lt = mix(sk, [0.62, 0.5, 0.42], 0.18), red = mix(sk, [0.5, 0.12, 0.1], 0.22);
  R.fill(sk);
  R.grain(sk, 0.022, 11, 0.18);
  // form: the sides and back of the head fall away from the light, the neck is in the jaw's shadow
  R.sides(0.2);
  R.shade(1.565, 1.535, 0.0, 0.42); R.rect(0, 1, 1.535, 1.44, dk, 1, 0.55);
  R.shade(1.86, 1.80, 0.0, 0.0);
  // cheeks, cheekbones, the bridge of the nose catching light; temples and eye sockets darker
  for (const s of [-1, 1]) {
    R.ell(fu(s * 0.62), 1.632, 0.045, 0.018, red, 1, f.fem ? 0.3 : 0.12);
    R.ell(fu(s * 0.5), 1.668, 0.04, 0.008, lt, 1, 0.5);
    R.ell(fu(s * 0.36), 1.69, 0.048, 0.014, dd, 1, 0.45);                 // socket
    R.ell(fu(s * 0.98), 1.70, 0.04, 0.03, dk, 1, 0.35);                   // temple
    R.ell(fu(s * 0.42), 1.585, 0.05, 0.02, dk, 1, f.fem ? 0.15 : 0.3);    // jaw shadow
  }
  R.ell(fu(0), 1.66, 0.016, 0.03, lt, 1, 0.55);                            // nose ridge
  R.ell(fu(0), 1.735, 0.07, 0.02, lt, 1, 0.3);                             // forehead light
  R.ell(fu(0), 1.565, 0.05, 0.012, lt, 1, 0.3);                            // chin
  // the nose: shaded sides, nostrils
  for (const s of [-1, 1]) { R.ell(fu(s * 0.13), 1.645, 0.018, 0.016, dd, 1, 0.5); R.ell(fu(s * 0.075), 1.632, 0.009, 0.0045, BLACK, 1, 0.75); }
  // mouth
  const lip = f.fem ? mix(sk, [0.42, 0.06, 0.08], 0.45) : mix(sk, [0.3, 0.1, 0.09], 0.3);
  R.ell(fu(0), 1.603, 0.055, 0.008, lip, 1, 0.9);
  R.line([[fu(-0.27), 1.6035 + (f.smile || 0) * 0.004], [fu(-0.1), 1.6025], [fu(0), 1.6035], [fu(0.1), 1.6025], [fu(0.27), 1.6035 + (f.smile || 0) * 0.004]], dd, 1, 0.55, 1);
  R.ell(fu(0), 1.594, 0.04, 0.004, lt, 1, 0.45);
  if (f.age) { for (const s of [-1, 1]) { R.line([[fu(s * 0.2), 1.64], [fu(s * 0.3), 1.612], [fu(s * 0.3), 1.592]], dd, 1, 0.8, 0.7); R.line([[fu(s * 0.48), 1.7], [fu(s * 0.62), 1.692]], dd, 1, 0.8, 0.5); } R.line([[fu(-0.4), 1.752], [fu(0.4), 1.752]], dd, 1, 0.8, 0.5); }
  // eyes: dark lid line, a white, the iris, one highlight texel
  const iris = f.eyes || [0.04, 0.025, 0.015];
  for (const s of [-1, 1]) {
    const a = s * 0.36;
    R.ell(fu(a), 1.684, 0.034, 0.0062, [0.6, 0.57, 0.53], 1, 1);
    R.ell(fu(a + s * 0.01), 1.684, 0.016, 0.0062, iris, 1, 1);
    R.dot(fu(a + s * 0.01), 1.684, 0.006, BLACK, 1, 1);
    R.line([[fu(a - 0.17), 1.6855], [fu(a - 0.06), 1.691], [fu(a + 0.08), 1.691], [fu(a + 0.18), 1.686]], BLACK, f.fem ? 2 : 1.4, 1, 0.95);
    R.line([[fu(a - 0.13), 1.6775], [fu(a + 0.14), 1.6775]], dd, 1, 1, 0.5);
    R.dot(fu(a - s * 0.02), 1.6875, 0.0045, [0.9, 0.9, 0.9], 1, 0.9);
    // brow
    const bc = f.browCol || mul(f.hair || BLACK, 0.85), bw = f.brow ?? 1;
    R.poly([[fu(s * 0.13), 1.703], [fu(s * 0.3), 1.712 + 0.002 * bw], [fu(s * 0.55), 1.707], [fu(s * 0.55), 1.703], [fu(s * 0.3), 1.704], [fu(s * 0.13), 1.697]], bc, 1, 0.95);
  }
  // facial hair: a close beard (lead) or stubble
  const hc = f.hair || BLACK;
  if (f.beard) {
    const b = mix(sk, hc, 0.82);
    R.poly([[fu(-1.25), 1.69], [fu(-1.0), 1.63], [fu(-0.62), 1.6], [fu(-0.3), 1.618], [fu(0), 1.622], [fu(0.3), 1.618], [fu(0.62), 1.6], [fu(1.0), 1.63], [fu(1.25), 1.69], [fu(1.35), 1.62], [fu(0.9), 1.56], [fu(0), 1.54], [fu(-0.9), 1.56], [fu(-1.35), 1.62]], b, 1, 0.88);
    R.ell(fu(0), 1.603, 0.05, 0.007, lip, 1, 1);
    R.grain(b, 0.06, 19, 0.12);
  } else if (f.stubble > 0.15) {
    R.poly([[fu(-1.2), 1.66], [fu(-0.6), 1.6], [fu(-0.28), 1.616], [fu(0.28), 1.616], [fu(0.6), 1.6], [fu(1.2), 1.66], [fu(1.1), 1.57], [fu(0), 1.545], [fu(-1.1), 1.57]], hc, 1, 0.22 * f.stubble);
    R.ell(fu(0), 1.603, 0.05, 0.007, lip, 1, 0.8);
  }
  paintScalp(R, f);
  for (const s of [-1, 1]) { R.ell(fu(s * 1.57), 1.67, 0.03, 0.032, sk, 1, 1); R.ell(fu(s * 1.57), 1.668, 0.018, 0.022, dd, 1, 0.55); }   // the ears (over any hair painted there)
  if (f.mask) { // a robber's eye mask: a black band across the eyes with the eyes showing through two holes, tied at the back
    const m = [0.014, 0.014, 0.016];
    R.rect(0, 1, 1.708, 1.662, m, 1, 1);
    R.poly([[fu(-0.08), 1.668], [fu(0.08), 1.668], [fu(0), 1.655]], m, 1, 1);
    for (const s of [-1, 1]) { const a = s * 0.36; R.ell(fu(a), 1.685, 0.05, 0.009, [0.08, 0.06, 0.05], 1, 1); R.ell(fu(a), 1.684, 0.04, 0.0068, [0.6, 0.57, 0.53], 1, 1); R.dot(fu(a + s * 0.01), 1.684, 0.007, BLACK, 1, 1); R.dot(fu(a - s * 0.02), 1.6875, 0.004, [0.9, 0.9, 0.9], 1, 1); }
    R.line([[0.02, 1.7], [0.03, 1.66], [0.05, 1.64]], m, 2); R.line([[0.98, 1.7], [0.97, 1.66], [0.95, 1.64]], m, 2);
    R.line([[0, 1.69], [1, 1.69]], [0.1, 0.1, 0.11], 1, 1, 0.8);
  }
  if (f.glasses) { // painted rims; the frame's bar and arms are geometry (body.js)
    const g = [0.02, 0.02, 0.022];
    for (const s of [-1, 1]) { const a = s * 0.37; R.line([[fu(a - 0.22), 1.698], [fu(a + 0.22), 1.698], [fu(a + 0.22), 1.675], [fu(a), 1.669], [fu(a - 0.22), 1.675], [fu(a - 0.22), 1.698]], g, 1.6, 1, 1); R.ell(fu(a), 1.684, 0.03, 0.009, [0.5, 0.56, 0.62], 1, 0.12); }
    R.line([[fu(-0.15), 1.69], [fu(0.15), 1.69]], g, 1.5);
    for (const s of [-1, 1]) R.line([[fu(s * 0.59), 1.695], [fu(s * 1.45), 1.69]], g, 1.5);
  }
}
// hair painted on the head itself: a short crop or fade, the stubble of a shaved head, or the bare crown of a balding man
function paintScalp(R, f) {
  const hc = f.hair || BLACK, st = f.style;
  if (!st || st === 'none') return;
  const hl = mul(hc, 1.6);
  // the hairline: a height for each angle round the head (0 = the middle of the forehead)
  const line = (a) => {
    const x = Math.abs(a);
    if (st === 'balding') return x < 1.3 ? 1.95 : x < 1.8 ? 1.74 - (x - 1.3) * 0.08 : 1.68;
    if (st === 'long' || st === 'medium') return 1.745 + 0.01 * Math.cos(a);
    const front = st === 'fade' ? 1.752 : st === 'buzz' ? 1.748 : 1.758;
    if (x < 0.8) return front - 0.004 * x;
    if (x < 1.25) return front - 0.004 * 0.8 - (x - 0.8) * 0.09;   // the temple corner steps back and down to the sideburn
    if (x < 1.55) return 1.665;
    if (x < 1.9) return 1.665 + (x - 1.55) * 0.08;                  // round the ear
    return 1.62;
  };
  const pts = [];
  for (let i = 0; i <= 48; i++) { const a = -Math.PI + i / 48 * Math.PI * 2; pts.push([warpU(a, HEAD_WARP), line(a)]); }
  const top = [...pts, [1, 1.9], [0, 1.9]];
  if (st === 'balding') {
    for (const [u0, u1] of [[0, 0.3], [0.7, 1]]) R.poly([[u0, 1.62], [u0, 1.735], [u1, 1.69], [u1, 1.64]], hc, 1, 0.9);
    R.rect(0, 0.08, 1.735, 1.62, hc, 1, 0.9); R.rect(0.92, 1, 1.735, 1.62, hc, 1, 0.9);
    R.ell(0.5, 1.8, 0.2, 0.04, mul(f.skin, 1.12), 1, 0.4);
    return;
  }
  R.poly(top, hc, 1, st === 'buzz' ? 0.75 : 0.97);
  // a fade: the hair thins out toward the neck and over the ears (lead) - a lighter band along the lower edge
  if (st === 'fade' || st === 'short' || st === 'buzz') {
    for (let i = 0; i < 48; i++) { const a = -Math.PI + (i + 0.5) / 48 * Math.PI * 2, u = warpU(a, HEAD_WARP), y = line(a); if (Math.abs(a) > 1.2) R.rect(u - 0.012, u + 0.012, y + 0.03, y, mix(hc, f.skin, 0.45), 1, 0.7); }
    R.grain(hc, 0.1, 23, 0.12);
    // texture of tight coils / a crop: a scatter of lighter texels above the hairline
    for (let i = 0; i < 160; i++) { const a = -Math.PI + ((i * 0.618) % 1) * Math.PI * 2, y = line(a) + 0.006 + ((i * 0.37) % 1) * 0.1; if (y < 1.9) R.dot(warpU(a, HEAD_WARP), y, 0.004, hl, 1, 0.45); }
    if (st === 'fade') R.line(pts.filter((p, i) => i > 15 && i < 33), mul(hc, 0.4), 1, 1, 0.8);   // the squared line across the forehead
  } else { R.grain(hc, 0.12, 29, 0.2); }
}
// the hair shell (medium, long, swept-back): strands as streaks running from the crown
export function paintHair(R, f) {
  const hc = f.hair, hl = mix(hc, [0.5, 0.5, 0.5], 0.12), dk = mul(hc, 0.6);
  R.fill(hc);
  for (let i = 0; i < 70; i++) { const u = (i * 0.137) % 1, y0 = 1.9 - ((i * 0.31) % 1) * 0.05, len = 0.12 + ((i * 0.53) % 1) * 0.3; R.line([[u, y0], [u + (f.swept ? 0 : 0.02 * Math.sin(i)), y0 - len]], i % 3 ? dk : hl, 1, 1, i % 3 ? 0.55 : 0.6); }
  R.shade(1.9, 1.75, 0, 0); R.shade(1.62, 1.3, 0.0, 0.5);
  if (f.swept) { for (let i = 0; i < 24; i++) { const u = 0.3 + i / 24 * 0.4; R.line([[u, 1.88], [u + (u - 0.5) * 0.3, 1.74]], i % 2 ? hl : dk, 1, 1, 0.6); } }
  R.sides(0.15);
}

// ---- torso, arms, legs -----------------------------------------------------------------------------------
// The outfit: { top: { type, color, trim, tie, hoodUp, stripe }, legs: { type, color }, belt, skin, waist (height of the
// trouser line), hem (coat hem), badge, glove }
export function paintTorso(R, o) {
  const tp = o.top, c = K(tp.color), trim = K(tp.trim ?? tp.color), lg = K(o.legs.color), sk = o.skin, dk = mul(c, 0.62), lt = mix(c, [0.7, 0.7, 0.7], 0.12);
  const ty = tp.type, waist = o.waist;
  // trousers below the waist, the top above
  R.fill(c);
  R.rect(0, 1, o.hem !== undefined && o.hem < 0.84 ? o.hem : waist, 0.3, lg);
  R.rect(0, 1, 1.56, 1.505, sk);                                         // the neck shows above the collar
  if (ty === 'tank') {
    R.rect(0, 1, 1.505, waist, sk);
    R.poly([[0.32, waist], [0.68, waist], [0.66, 1.33], [0.6, 1.42], [0.58, 1.5], [0.54, 1.5], [0.5, 1.43], [0.46, 1.5], [0.42, 1.5], [0.4, 1.42], [0.34, 1.33]], c);
    R.poly([[0, waist], [0.18, waist], [0.18, 1.33], [0.12, 1.5], [0.04, 1.5], [0, 1.44]], c); R.poly([[1, waist], [0.82, waist], [0.82, 1.33], [0.88, 1.5], [0.96, 1.5], [1, 1.44]], c);
    R.poly([[0.17, waist], [0.33, waist], [0.33, 1.25], [0.25, 1.22], [0.17, 1.25]], c); R.poly([[0.67, waist], [0.83, waist], [0.83, 1.25], [0.75, 1.22], [0.67, 1.25]], c);
    for (let u = 0.01; u < 1; u += 0.025) R.line([[u, waist + 0.01], [u, 1.46]], dk, 1, 1, 0.12);  // rib knit
    R.line([[0.42, 1.5], [0.5, 1.43], [0.58, 1.5]], mul(c, 0.8), 1);
    // muscle: pectorals and the line of the shoulder blades
    for (const s of [-1, 1]) { R.ell(0.5 + s * 0.08, 1.33, 0.07, 0.03, [0, 0, 0], 1, 0.08); R.line([[0.5 + s * 0.02, 1.29], [0.5 + s * 0.13, 1.30]], dk, 1, 1, 0.4); R.line([[s > 0 ? 0.92 : 0.08, 1.4], [s > 0 ? 0.88 : 0.12, 1.28]], mul(sk, 0.7), 1, 1, 0.5); }
  } else if (ty === 'tee' || ty === 'striped') {
    R.poly([[0.42, 1.505], [0.5, 1.47], [0.58, 1.505]], sk);
  } else if (ty === 'hoodie') {
    R.rect(0.38, 0.62, 1.12, 0.95, dk, 1, 0.35);                         // kangaroo pocket
    R.line([[0.38, 1.12], [0.62, 1.12]], mul(c, 0.5), 1); R.line([[0.38, 1.12], [0.35, 0.96]], mul(c, 0.5), 1); R.line([[0.62, 1.12], [0.65, 0.96]], mul(c, 0.5), 1);
    for (const s of [-1, 1]) R.line([[0.5 + s * 0.035, 1.47], [0.5 + s * 0.04, 1.32]], mul(trim, 1.6), 1);   // drawstrings
    R.rect(0, 1, 1.505, 1.46, trim, 0.8);
  } else if (ty === 'coat' || ty === 'raincoat' || ty === 'parka' || ty === 'suit' || ty === 'bomber' || ty === 'uniform' || ty === 'leather') {
    // an opening down the front (buttons or a zip), a collar or lapels, pockets
    const open = ty === 'suit' || ty === 'leather';
    if (ty === 'suit') { R.poly([[0.44, 1.5], [0.56, 1.5], [0.53, 1.16], [0.5, 1.12], [0.47, 1.16]], [0.55, 0.55, 0.54]); if (tp.tie) R.poly([[0.49, 1.47], [0.51, 1.47], [0.515, 1.18], [0.5, 1.155], [0.485, 1.18]], K(tp.tie)); }
    if (ty === 'leather') { R.poly([[0.43, 1.5], [0.57, 1.5], [0.545, 0.88], [0.455, 0.88]], o.under ? K(o.under) : [0.02, 0.02, 0.022]); }
    if (ty === 'uniform') { R.line([[0.5, 1.47], [0.5, waist]], mul(c, 0.55), 1); for (let y = 1.42; y > waist; y -= 0.09) R.dot(0.505, y, 0.008, [0.4, 0.38, 0.3], 1, 1); }
    else if (!open) { R.line([[0.5, 1.48], [0.5, o.hem ?? waist]], mul(c, 0.5), 1); if (ty === 'coat' || ty === 'raincoat') for (let y = 1.4; y > (o.hem ?? waist) + 0.1; y -= 0.11) for (const s of [-1, 1]) R.dot(0.5 + s * 0.035, y, 0.007, mul(c, 0.4), 1, 1); }
    for (const s of [-1, 1]) {
      if (ty === 'coat' || ty === 'suit' || ty === 'raincoat') R.poly([[0.5 + s * 0.06, 1.5], [0.5 + s * 0.16, 1.48], [0.5 + s * 0.1, 1.33], [0.5 + s * 0.03, 1.2]], s > 0 ? lt : dk, 1, 0.9);  // lapels
      if (ty === 'leather') { R.poly([[0.5 + s * 0.07, 1.505], [0.5 + s * 0.19, 1.47], [0.5 + s * 0.1, 1.35], [0.5 + s * 0.045, 1.3]], s > 0 ? [0.05, 0.05, 0.055] : [0.03, 0.03, 0.033]); R.line([[0.5 + s * 0.19, 1.47], [0.5 + s * 0.1, 1.35], [0.5 + s * 0.045, 1.3]], [0.12, 0.12, 0.13], 1, 1, 0.8); R.line([[0.5 + s * 0.045, 1.3], [0.5 + s * 0.045, 0.9]], [0.2, 0.2, 0.2], 1, 1, 0.9); }
      if (ty === 'uniform') { R.rect(0.5 + s * 0.05, 0.5 + s * 0.13, 1.37, 1.29, mul(c, 0.8)); R.line([[0.5 + s * 0.05, 1.37], [0.5 + s * 0.13, 1.37]], mul(c, 0.45), 1); }
      const py = ty === 'suit' ? 1.0 : ty === 'parka' ? 1.04 : 0.98;
      if (ty !== 'uniform' && ty !== 'bomber') { R.rect(0.5 + s * 0.06, 0.5 + s * 0.15, py + 0.02, py - 0.05, dk, 1, 0.5); R.line([[0.5 + s * 0.06, py + 0.02], [0.5 + s * 0.15, py + 0.02]], mul(c, 0.4), 1); }
    }
    if (ty === 'parka') for (let y = 1.42; y > (o.hem ?? waist); y -= 0.07) R.line([[0, y], [1, y]], mul(c, 0.55), 1, 1, 0.7);   // quilting
    if (ty === 'bomber') { R.rect(0, 1, waist + 0.06, waist, trim, 0.7); for (let u = 0; u < 1; u += 0.03) R.line([[u, waist + 0.055], [u, waist + 0.005]], mul(trim, 0.5), 1, 1, 0.5); R.rect(0, 1, 1.505, 1.46, trim, 0.7); }
    if (ty === 'uniform' && o.badge) { R.poly([[0.41, 1.36], [0.43, 1.385], [0.45, 1.36], [0.44, 1.33], [0.42, 1.33]], [0.55, 0.42, 0.12]); R.rect(0.555, 0.615, 1.355, 1.34, [0.6, 0.58, 0.55]); }
    if (ty === 'leather') { // a leather's shine, painted: hard highlights on the chest, down the zip and at the shoulders
      for (const s of [-1, 1]) { R.line([[0.5 + s * 0.1, 1.42], [0.5 + s * 0.13, 1.3], [0.5 + s * 0.12, 1.16]], [0.16, 0.16, 0.17], 2, 1, 0.5); R.line([[0.5 + s * 0.2, 1.45], [0.5 + s * 0.22, 1.2]], [0.2, 0.2, 0.21], 1, 1, 0.45); R.line([[0.5 + s * 0.16, 1.05], [0.5 + s * 0.2, 1.0]], [0.18, 0.18, 0.19], 1, 1, 0.5); }
      R.line([[0.05, 1.45], [0.1, 1.2]], [0.25, 0.25, 0.27], 1, 1, 0.3); R.line([[0.95, 1.45], [0.9, 1.2]], [0.25, 0.25, 0.27], 1, 1, 0.3);
      R.rect(0, 1, 0.92, 0.88, mul(c, 0.7));
    }
  }
  if (ty === 'hivis') { // a vest over a dark shirt: orange with two silver bands
    R.fill([0.06, 0.07, 0.08]); R.rect(0, 1, waist, 0.4, lg); R.rect(0, 1, 1.56, 1.505, sk);
    R.poly([[0.31, waist], [0.69, waist], [0.66, 1.45], [0.56, 1.47], [0.5, 1.34], [0.44, 1.47], [0.34, 1.45]], c);
    R.rect(0, 0.2, 1.46, waist, c); R.rect(0.8, 1, 1.46, waist, c);
    for (const y of [1.08, 1.2]) { R.rect(0, 0.2, y + 0.022, y, [0.55, 0.56, 0.58]); R.rect(0.31, 0.69, y + 0.022, y, [0.55, 0.56, 0.58]); R.rect(0.8, 1, y + 0.022, y, [0.55, 0.56, 0.58]); }
  }
  if (ty === 'striped') { // a sailor-striped jersey: broad dark bands on white
    const w = WHITE, b = K(tp.stripe ?? 0x15161a); R.rect(0, 1, 1.505, waist, w); for (let y = 1.48; y > waist; y -= 0.055) R.rect(0, 1, y, y - 0.026, b);
    R.rect(0, 1, 1.505, 1.47, b);
  }
  // folds where the top bunches at the waist and under the arms, and the side seams
  if (ty !== 'tank' && ty !== 'striped') {
    R.folds(0.5, waist + 0.06, 4, 0.08, c, 0.55, 0.15, 0.09, 31);
    for (const u of [0.2, 0.8]) R.folds(u, 1.33, 3, 0.06, c, 0.55, 0.6, 0.03, 37);
    R.line([[0.25, 1.36], [0.25, o.hem ?? waist]], mul(c, 0.55), 1, 1, 0.6); R.line([[0.75, 1.36], [0.75, o.hem ?? waist]], mul(c, 0.55), 1, 1, 0.6);
  }
  // trouser top: the belt, the fly, the pockets
  if (o.hem === undefined || o.hem > waist - 0.02) paintTrouserTop(R, o, lg, waist);
  // baked light: lighter over the chest and shoulders, darker toward the hem and under the chest
  R.grain(c, 0.05, 41, 0.3);
  R.shade(1.5, 1.38, 0.0, 0.0); R.shade(1.2, R.bot, 0.0, 0.3); R.sides(0.22);
  R.shade(1.56, 1.505, 0.25, 0.05);
}
function paintTrouserTop(R, o, lg, waist) {
  if (o.belt !== false) { const b = K(o.beltColor ?? 0x1a1410); R.rect(0, 1, waist, waist - 0.035, b); R.rect(0.48, 0.52, waist, waist - 0.035, [0.45, 0.4, 0.3]); for (const u of [0.15, 0.35, 0.65, 0.85]) R.rect(u - 0.006, u + 0.006, waist, waist - 0.04, mul(lg, 0.7)); }
  R.line([[0.5, waist - 0.04], [0.5, 0.87]], mul(lg, 0.5), 1); R.line([[0.515, waist - 0.04], [0.52, 0.89], [0.5, 0.87]], mul(lg, 0.5), 1, 1, 0.6);
  for (const s of [-1, 1]) { R.line([[0.5 + s * 0.13, waist - 0.04], [0.5 + s * 0.19, waist - 0.12]], mul(lg, 0.45), 1); R.rect2(0.06, 0.15, waist - 0.06, waist - 0.15, mul(lg, 0.8), 1, 0.6); }
  if (o.legs.type === 'jeans') for (const s of [-1, 1]) { R.line([[0.5 + s * 0.13, waist - 0.04], [0.5 + s * 0.19, waist - 0.12]], [0.5, 0.38, 0.15], 1, 1, 0.5); R.line([[0.06, waist - 0.06], [0.1, waist - 0.16], [0.15, waist - 0.06]], [0.5, 0.38, 0.15], 1, 1, 0.5); R.line([[0.85, waist - 0.06], [0.9, waist - 0.16], [0.94, waist - 0.06]], [0.5, 0.38, 0.15], 1, 1, 0.5); }
}
// one arm (both share the region; the right is mirrored): sleeve down to `sleeve` (world height), cuff, bare skin below
export function paintArm(R, o) {
  const tp = o.top, c = K(tp.color), trim = K(tp.trim ?? tp.color), sk = o.skin, end = o.sleeve, ty = tp.type;
  R.fill(sk);
  // bare arm: muscle and shade baked (deltoid, biceps, the crease of the elbow, a lighter forearm top)
  R.ell(0.75, 1.42, 0.2, 0.04, mul(sk, 1.12), 1, 0.4); R.ell(0.5, 1.3, 0.12, 0.05, mul(sk, 1.1), 1, 0.35);
  R.line([[0.4, 1.16], [0.6, 1.155]], mul(sk, 0.6), 1, 1, 0.8); R.ell(0, 1.16, 0.12, 0.012, mul(sk, 0.7), 1, 0.5);
  R.ell(0.25, 1.24, 0.12, 0.08, mul(sk, 0.82), 1, 0.4);    // the inside of the arm, toward the body, is in shade
  R.grain(sk, 0.025, 51, 0.2);
  if (end < 1.49) {
    R.rect(0, 1, 1.52, end, c);
    if (ty === 'striped') { const b = K(tp.stripe ?? 0x15161a); R.rect(0, 1, 1.52, end, WHITE); for (let y = 1.5; y > end; y -= 0.055) R.rect(0, 1, y, y - 0.026, b); }
    if (ty === 'hivis') R.rect(0, 1, 1.52, end, [0.06, 0.07, 0.08]);
    if (ty === 'parka') for (let y = 1.44; y > end; y -= 0.07) R.line([[0, y], [1, y]], mul(c, 0.55), 1, 1, 0.7);
    if (ty === 'leather') { R.line([[0.62, 1.48], [0.6, end + 0.05]], [0.3, 0.3, 0.32], 1, 1, 0.4); R.line([[0.75, 1.46], [0.74, 1.3]], [0.32, 0.32, 0.34], 2, 1, 0.3); }
    const cuff = ty === 'hoodie' || ty === 'bomber' || ty === 'parka' || ty === 'leather' ? trim : mul(c, 0.85);
    if (end < 1.1) { R.rect(0, 1, end + 0.04, end, cuff, ty === 'leather' ? 0.7 : 1); R.line([[0, end + 0.04], [1, end + 0.04]], mul(c, 0.5), 1, 1, 0.8); }
    else R.line([[0, end + 0.008], [1, end + 0.008]], mul(c, 0.55), 1);
    if (end < 1.2) { R.folds(0.0, 1.16, 3, 0.05, c, 0.5, 0.5, 0.06, 61); R.folds(1.0, 1.16, 3, 0.05, c, 0.5, 0.5, 0.06, 61); R.folds(0.5, 1.2, 2, 0.06, c, 0.6, 0.2, 0.08, 67); }
    R.line([[0.25, 1.48], [0.25, end]], mul(c, 0.55), 1, 1, 0.6);           // inner seam
    if (ty === 'uniform') { R.rect(0.65, 0.85, 1.43, 1.37, [0.45, 0.38, 0.12]); R.rect(0.68, 0.82, 1.42, 1.38, mul(c, 1.3)); }
    R.shade(1.5, end, 0.0, 0.25);
  }
  R.shade(1.52, 1.44, 0.25, 0.0); R.sides(0.12);
}
export function paintLeg(R, o) {
  const lg = mul(K(o.legs.color), o.legs.type === 'jeans' ? 0.78 : 1), ty = o.legs.type, dk = mul(lg, 0.6), lt = mix(lg, [0.75, 0.75, 0.78], ty === 'jeans' ? 0.22 : 0.06);
  R.fill(lg);
  if (ty === 'jeans') { R.ell(0.5, 0.5, 0.1, 0.06, lt, 1, 0.3); R.ell(0.5, 0.8, 0.12, 0.1, lt, 1, 0.22); R.grain(lg, 0.05, 71, 0.3); for (let u = 0.02; u < 1; u += 0.05) R.line([[u, 0.98], [u + 0.02, 0.06]], dk, 1, 1, 0.08); }
  else R.grain(lg, 0.05, 73, 0.3);
  // seams: outside (u 0.75) and inside (u 0.25); a crease down the front of pressed slacks
  R.line([[0.75, 0.98], [0.75, 0.05]], dk, 1, 1, 0.7); R.line([[0.25, 0.9], [0.25, 0.05]], dk, 1, 1, 0.5);
  if (ty === 'jeans') { R.line([[0.765, 0.98], [0.765, 0.05]], [0.5, 0.38, 0.15], 1, 1, 0.45); }
  if (ty === 'slacks') { R.line([[0.5, 0.9], [0.5, 0.06]], mul(lg, 1.35), 1, 1, 0.6); R.line([[0.0, 0.9], [0.0, 0.06]], mul(lg, 1.3), 1, 1, 0.4); }
  if (ty === 'cargo') { R.rect(0.66, 0.84, 0.66, 0.52, mul(lg, 0.85)); R.line([[0.66, 0.66], [0.84, 0.66]], dk, 1); }
  // folds: behind the knee, at the hip, and the stack above the shoe
  R.folds(0.0, 0.5, 4, 0.06, lg, 0.55, 0.35, 0.06, 79); R.folds(1.0, 0.5, 4, 0.06, lg, 0.55, 0.35, 0.06, 79);
  R.folds(0.5, 0.14, 3, 0.07, lg, 0.6, 0.25, 0.12, 83); R.folds(0.5, 0.88, 2, 0.06, lg, 0.6, 0.6, 0.05, 89);
  R.rect(0, 1, 0.075, 0.04, dk, 1, 0.7);
  R.shade(0.98, 0.9, 0.35, 0.0); R.shade(0.3, 0.04, 0.0, 0.25); R.sides(0.18);
}
// a mitten: t runs from the wrist (0) to the fingertips (1); u: 0.25 the back of the hand, 0.75 the palm
export function paintHand(R, o) {
  const c = o.glove ? K(o.glove) : o.skin, dk = mul(c, 0.55), lt = mul(c, o.glove ? 1.6 : 1.12), g = R.g, X = (u) => R.x0 + u * R.w, Y = (t) => R.y0 + t * R.h;
  g.fillStyle = cssOf(c); g.fillRect(R.x0 - 1, R.y0 - 1, R.w + 2, R.h + 2);
  if (!o.glove) { g.fillStyle = cssOf(mul(mix(c, [0.55, 0.38, 0.32], 0.35), 1.15)); g.fillRect(X(0.52), Y(0.12), R.w * 0.46, R.h * 0.88); }   // the palm is paler
  // the three gaps between the fingers, on the back and the palm, and the knuckles
  g.fillStyle = cssOf(dk);
  for (const u of [0.25, 0.75]) for (const d of [-0.085, 0, 0.085]) g.fillRect(Math.round(X(u + d)), Y(0.62), 1, R.h * 0.38);
  g.fillStyle = cssOf(lt); for (const d of [-0.12, -0.04, 0.04, 0.12]) g.fillRect(Math.round(X(0.25 + d)) - 1, Y(0.5), 2, 2);
  g.fillStyle = cssOf(dk, 0.6); g.fillRect(X(0.55), Y(0.5), R.w * 0.4, 1); g.fillRect(X(0.55), Y(0.74), R.w * 0.4, 1);
  if (!o.glove) { g.fillStyle = cssOf(mul(c, 1.25)); for (const d of [-0.12, -0.04, 0.04, 0.12]) g.fillRect(Math.round(X(0.25 + d)) - 1, Y(0.93), 2, 2); }   // nails
  else { g.fillStyle = cssOf(dk); g.fillRect(X(0), Y(0.08), R.w, 1); }
  g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(X(0.0), Y(0), R.w, 2);
}
const cssOf = (c, a = 1) => { const s = (v) => Math.round(255 * Math.min(1, v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); return `rgba(${s(c[0])},${s(c[1])},${s(c[2])},${a})`; };
// a shoe: t from the heel (0) to the toe (1); u: 0.5 the top, 0 / 1 the sole
export function paintShoe(R, o) {
  const s = o.shoes, c = K(s.color), sole = K(s.sole ?? (s.type === 'boot' ? 0x151413 : 0x1a1918)), dk = mul(c, 0.55), g = R.g, X = (u) => R.x0 + u * R.w, Y = (t) => R.y0 + t * R.h;
  g.fillStyle = cssOf(c); g.fillRect(R.x0 - 1, R.y0 - 1, R.w + 2, R.h + 2);
  g.fillStyle = cssOf(sole); g.fillRect(X(0), Y(0), R.w * 0.13, R.h); g.fillRect(X(0.87), Y(0), R.w * 0.13, R.h);
  g.fillStyle = cssOf(mul(sole, 1.4)); g.fillRect(X(0.13), Y(0), 1, R.h); g.fillRect(X(0.87) - 1, Y(0), 1, R.h);
  if (s.type === 'boot' || o.laces) { g.fillStyle = cssOf(dk); for (let t = 0.2; t < 0.55; t += 0.07) g.fillRect(X(0.44), Y(t), R.w * 0.12, 1); g.fillRect(X(0.5), Y(0.15), 1, R.h * 0.42); }
  if (s.type === 'shoe' && (s.color === 0xdedcd4 || s.color === 0xbdbcb6)) { // trainers: a coloured side panel and the toe cap
    g.fillStyle = cssOf(mul(c, 0.78)); g.fillRect(X(0.2), Y(0.3), R.w * 0.12, R.h * 0.35); g.fillRect(X(0.68), Y(0.3), R.w * 0.12, R.h * 0.35);
    g.fillStyle = cssOf(mul(c, 0.7)); for (let t = 0.22; t < 0.6; t += 0.08) g.fillRect(X(0.44), Y(t), R.w * 0.12, 1);
    g.fillStyle = cssOf([0.12, 0.2, 0.35]); g.fillRect(X(0.24), Y(0.75), 2, 2); g.fillRect(X(0.74), Y(0.75), 2, 2);
  }
  if (s.type === 'shoe' && !(s.color === 0xdedcd4 || s.color === 0xbdbcb6)) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(X(0.48), Y(0.8), 2, 2); }   // a polished toe
  g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(X(0.15), Y(0), R.w * 0.7, 2);
}

// ---- hats ----------------------------------------------------------------------------------------------------
export function paintHat(R, o) {
  const c = K(o.hatColor ?? (o.headwear === 'hood' ? o.top.color : 0x222222)), dk = mul(c, 0.55), lt = mul(c, 1.35), ty = o.headwear;
  R.fill(c); R.grain(c, 0.08, 91, 0.4);
  if (ty === 'beanie') { for (let u = 0; u < 1; u += 0.04) R.line([[u, 1.96], [u, 1.62]], dk, 1, 1, 0.4); R.rect(0, 1, 1.725, 1.66, lt, 1, 0.5); R.line([[0, 1.725], [1, 1.725]], dk, 1); }
  if (ty === 'cap') { R.line([[0.5, 1.96], [0.5, 1.72]], dk, 1); R.line([[0.25, 1.96], [0.25, 1.72]], dk, 1, 1, 0.5); R.line([[0.75, 1.96], [0.75, 1.72]], dk, 1, 1, 0.5); R.dot(0.5, 1.9, 0.02, dk); }
  if (ty === 'peaked') { R.rect(0, 1, 1.82, 1.77, [0.03, 0.03, 0.035]); R.rect(0.45, 0.55, 1.86, 1.81, [0.55, 0.45, 0.15]); R.line([[0, 1.77], [1, 1.77]], [0.5, 0.48, 0.45], 1, 1, 0.6); }
  if (ty === 'hardhat') { R.line([[0.5, 1.96], [0.5, 1.7]], lt, 2); R.rect(0, 1, 1.75, 1.72, dk, 1, 0.5); }
  if (ty === 'hood') { R.shade(1.75, 1.62, 0.0, 0.3); R.line([[0, 1.9], [1, 1.9]], dk, 1, 1, 0.5); }
  R.sides(0.15); R.shade(1.96, 1.85, 0.0, 0.0);
}

// ---- props (in the 'extra' region): a swag sack, boxes of graphics cards -----------------------------------
export function paintSack(R) {
  const g = R.g, X = (u) => R.x0 + u * R.w, Y = (t) => R.y0 + t * R.h, c = [0.36, 0.27, 0.15];
  g.fillStyle = cssOf(c); g.fillRect(R.x0, R.y0, R.w, R.h);
  for (let i = 0; i < 90; i++) { g.fillStyle = cssOf(mul(c, i % 2 ? 0.75 : 1.2), 0.5); g.fillRect(X(((i * 0.618) % 1)), Y(((i * 0.377) % 1)), 2, 1); }
  for (let y = 0; y < 1; y += 0.09) { g.fillStyle = cssOf(mul(c, 0.82), 0.6); g.fillRect(R.x0, Y(y), R.w, 1); }
  g.fillStyle = cssOf([0.05, 0.05, 0.05]); g.font = `bold ${Math.round(R.h * 0.42)}px Helvetica, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('$', X(0.5), Y(0.55)); g.fillText('$', X(0.0), Y(0.55)); g.fillText('$', X(1.0), Y(0.55));
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(R.x0, Y(0), R.w, R.h * 0.12);
}
