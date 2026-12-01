// Upper floors, cornices and parapets. Walls are assembled from pier and spandrel faces around
// real openings, so every window sits in a reveal with a sill, lintel and frame.
import { GROUND_H, FLOOR_H } from './styles.js';
import { lightPattern } from './windows.js';

// Frame bars round an opening: four fronts and four inner returns.
export function frameBars(F, key, u0, u1, y0, y1, d, w = 0.05, t = 0.05) {
  F.faceD(key, d + t, u0, u0 + w, y0, y1); F.faceU(key, u0 + w, y0, y1, d, d + t, 1);
  F.faceD(key, d + t, u1 - w, u1, y0, y1); F.faceU(key, u1 - w, y0, y1, d, d + t, -1);
  F.faceD(key, d + t, u0 + w, u1 - w, y1 - w, y1); F.faceY(key, y1 - w, u0 + w, u1 - w, d, d + t, -1);
  F.faceD(key, d + t, u0 + w, u1 - w, y0, y0 + w); F.faceY(key, y0 + w, u0 + w, u1 - w, d, d + t, 1);
}

// opt: { service, extL, extR, lod, stair }  extL/extR: the neighbouring face at that end is exposed,
// so projecting courses run past the corner to meet it.
export function buildUpper(ctx, F, lot, S, P, opt = {}) {
  const L = F.len, r = ctx.r, lod = opt.lod || 0;
  const nUp = lot.floors - 1, y0 = GROUND_H, yR = GROUND_H + nUp * FLOOR_H;
  const wall = opt.service ? P.sideWall : P.wall;
  const eL = opt.extL ? 1 : 0, eR = opt.extR ? 1 : 0;
  if (nUp <= 0) return { bays: [], yR };
  if (S.curtain) return buildCurtain(ctx, F, lot, S, P, opt);

  const cw = L > 9 ? 0.5 : 0.3;
  const n = Math.max(1, Math.round((L - 2 * cw) / P.bayW)), bw = (L - 2 * cw) / n;
  const ww = S.ribbon ? bw - S.ribbon : Math.min(opt.service ? r.range(S.winW[0], S.winW[1]) : P.winW, bw - 0.75);
  const g = (bw - ww) / 2, rev = S.rev, spRec = S.spRec, winH = S.winH;
  const spKey = (!opt.service && P.spandrel) || wall;
  const pat = lightPattern(r, nUp, n, S.lit, S.litP);
  const bays = [];

  // piers
  for (let i = 0; i <= n; i++) {
    const pu0 = i === 0 ? 0 : cw + i * bw - g, pu1 = i === n ? L : cw + i * bw + g;
    F.faceD(wall, 0, pu0, pu1, y0, yR);
    if (spRec > 0) { if (i < n) F.faceU(wall, pu1, y0, yR, -spRec, 0, 1); if (i > 0) F.faceU(wall, pu0, y0, yR, -spRec, 0, -1); }
    const pc = (pu0 + pu1) / 2, pw = Math.min(0.62, (pu1 - pu0) * 0.7);
    if (S.pilaster > 0 && i > 0 && i < n) F.box(P.trim === wall ? wall : wall, pc - pw / 2, pc + pw / 2, y0 + 0.28, yR - 0.9, 0, S.pilaster, 'kb');
    if (S.fins && !opt.service) { const fw = Math.min(0.5, (pu1 - pu0) * 0.6); F.box(wall, i === 0 ? pu1 - fw : i === n ? pu0 : pc - fw / 2, i === 0 ? pu1 : i === n ? pu0 + fw : pc + fw / 2, y0, lot.height + (i % 2 ? 0.35 : 0.75), 0, 0.26, 'k'); }
  }
  // bays
  for (let b = 0; b < n; b++) {
    const wu0 = cw + b * bw + g, wu1 = wu0 + ww;
    bays.push({ u0: wu0, u1: wu1, c: (wu0 + wu1) / 2 });
    let prev = y0;
    for (let f = 0; f < nUp; f++) {
      if (S.winP && !r.chance(S.winP)) continue;
      const st = pat[f][b];
      const fy = y0 + f * FLOOR_H, sy = fy + S.sill, hy = sy + winH;
      F.faceD(f === 0 || spKey === wall ? wall : spKey, -spRec, wu0, wu1, prev, sy); prev = hy;
      F.hole(wall, wu0, wu1, sy, hy, -spRec, -rev, S.sillProj > 0 ? 'b' : '');
      F.card(wu0, wu1, sy, hy, -rev, st.c1, [ww, winH, st.blind, st.seed], [S.divX, st.curtain, S.sill, S.rail]);
      if (S.sillProj > 0) F.box(P.trim, wu0 - 0.07, wu1 + 0.07, sy - 0.09, sy, -rev, S.sillProj - spRec, 'k');
      if (S.lintel > 0) F.box(opt.service ? 'concrete_dirty' : P.trim, wu0 - 0.12, wu1 + 0.12, hy, hy + S.lintel, -spRec, 0.035 - spRec, 'k');
      if (lod === 0) frameBars(F, P.frame, wu0, wu1, sy, hy, -rev, 0.055, 0.05);
      if (S.ac && lod === 0 && r.chance(S.ac)) ctx.ac.push({ F, u: (wu0 + wu1) / 2, y: sy + 0.21, d: -rev + 0.3, s: r() });
    }
    F.faceD(wall, -spRec, wu0, wu1, prev, yR);
  }
  // courses
  if (!opt.service) {
    const tk = P.trim;
    F.box(tk, -eL * 0.1, L + eR * 0.1, y0, y0 + 0.26, 0, 0.1);
    if (S.belt && nUp > 3) { F.box(tk, -eL * 0.12, L + eR * 0.12, y0 + FLOOR_H + 0.4, y0 + FLOOR_H + 0.62, 0, 0.12); F.box(tk, -eL * 0.12, L + eR * 0.12, yR - FLOOR_H + 0.38, yR - FLOOR_H + 0.6, 0, 0.12); }
    if (S.slab) for (let f = 1; f <= nUp; f++) F.box(tk, -eL * 0.16, L + eR * 0.16, y0 + f * FLOOR_H - 0.22, y0 + f * FLOOR_H + 0.1, 0, 0.16);
  }
  cornice(ctx, F, lot, S, P, opt, yR, n, cw, bw);
  return { bays, yR, n, cw, bw, ww, g };
}

function buildCurtain(ctx, F, lot, S, P, opt) {
  const L = F.len, r = ctx.r, nUp = lot.floors - 1, y0 = GROUND_H, yR = GROUND_H + nUp * FLOOR_H;
  const n = Math.max(2, Math.round(L / P.bayW)), bw = L / n, tk = P.trim;
  const pat = lightPattern(r, nUp, n, 'runs', S.litP);
  const bays = [];
  const sp = S.spH || 0.95, spKey = S.spandrel || 'glass_dark', fin = S.fin || 0.09;   // spandrel height and glass, mullion depth: the archetype's
  for (let f = 0; f < nUp; f++) {
    const fy = y0 + f * FLOOR_H;
    F.faceD(spKey, -0.03, 0, L, fy, fy + sp);
    for (let b = 0; b < n; b++) {
      const st = pat[f][b], u0 = b * bw + 0.03, u1 = (b + 1) * bw - 0.03;
      F.card(u0, u1, fy + sp, fy + FLOOR_H, -0.04, st.c1, [u1 - u0, FLOOR_H - sp, st.blind * 0.6, st.seed], [S.divX, 0, sp, -1]);
    }
    F.box(tk, 0, L, fy + sp - 0.03, fy + sp + 0.03, -0.04, 0.05, 'klr');
    F.box(tk, 0, L, fy - 0.03, fy + 0.03, -0.04, 0.05, 'klr');
  }
  for (let b = 0; b <= n; b++) { const u = Math.min(L - 0.035, Math.max(0.035, b * bw)); F.box(tk, u - 0.035, u + 0.035, y0, yR, -0.04, fin, 'ktb'); bays.push({ u0: u, u1: u + bw, c: u + bw / 2 }); }
  // cap
  F.faceD(spKey, -0.03, 0, L, yR, lot.height);
  F.box(tk, 0, L, yR - 0.04, yR + 0.04, -0.04, 0.06, 'klr');
  F.box(tk, -0.02, L + 0.02, lot.height - 0.12, lot.height + 0.06, -0.4, 0.08, 'b');
  F.faceD('concrete_dirty', -0.34, 0, L, yR, lot.height, -1);
  return { bays, yR, n, cw: 0, bw };
}

// Cornice + parapet for a street face. The parapet runs from the roof slab to lot.height.
function cornice(ctx, F, lot, S, P, opt, yR, n, cw, bw) {
  const L = F.len, top = lot.height, wall = opt.service ? P.sideWall : P.wall, ck = P.cornice;
  const eL = opt.extL ? 1 : 0, eR = opt.extR ? 1 : 0, lod = opt.lod || 0;
  const type = opt.service ? 'none' : S.cornice;
  const ext = (p) => [-eL * p, L + eR * p];
  let ptop = top;
  if (type === 'bracket') {
    let [a, b] = ext(0.08); F.box(ck, a, b, yR - 0.95, yR - 0.5, 0, 0.08);
    [a, b] = ext(0.34); F.box(ck, a, b, yR - 0.5, yR - 0.26, 0, 0.34, 'k');
    [a, b] = ext(0.56); F.box(ck, a, b, yR - 0.26, yR + 0.02, 0, 0.56, 'k');
    if (lod === 0) for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.12, Math.max(0.12, cw + i * bw)); F.box(ck, u - 0.1, u + 0.1, yR - 1.05, yR - 0.5, 0.08, 0.32, 'kt'); }
    F.faceD(wall, 0, 0, L, yR + 0.02, top);
  } else if (type === 'heavy') {
    for (let k = 0; k < 3; k++) { const p = 0.08 * (k + 1); const [a, b] = ext(p); F.box(k === 2 ? ck : wall, a, b, yR - 0.4 + k * 0.2, yR - 0.2 + k * 0.2, 0, p, 'k'); }
    F.faceD(wall, 0, 0, L, yR + 0.2, top);
    // raised centre panel
    const c0 = L * 0.3, c1 = L * 0.7; ptop = top;
    F.box(wall, c0, c1, top, top + 0.55, -0.3, 0, ''); F.box(ck, c0 - 0.05, c1 + 0.05, top + 0.55, top + 0.66, -0.36, 0.06, '');
  } else if (type === 'classical') {
    let [a, b] = ext(0.08); F.box(ck, a, b, yR - 0.75, yR - 0.5, 0, 0.08);
    if (lod === 0) { const nd = Math.floor(L / 0.5); for (let i = 0; i < nd; i++) { const u = (i + 0.5) * (L / nd); F.box(ck, u - 0.11, u + 0.11, yR - 0.5, yR - 0.3, 0, 0.22, 'kt'); } }
    [a, b] = ext(0.62); F.box(ck, a, b, yR - 0.3, yR - 0.12, 0, 0.5, 'k');
    F.box(ck, a - eL * 0.1, b + eR * 0.1, yR - 0.12, yR + 0.08, 0, 0.72, 'k');
    F.faceD(wall, 0, 0, L, yR + 0.08, top);
    if (lod === 0) for (let i = 0; i <= n; i++) { const u = Math.min(L - 0.3, Math.max(0.3, cw + i * bw)); F.box(ck, u - 0.3, u + 0.3, top, top + 0.22, -0.34, 0.04, 'b'); }
  } else if (type === 'stepped') {
    F.faceD(wall, 0, 0, L, yR, top);
    const c0 = L * 0.32, c1 = L * 0.68, s0 = L * 0.16, s1 = L * 0.84;
    F.box(wall, s0, s1, top, top + 0.7, -0.3, 0, ''); F.box(wall, c0, c1, top + 0.7, top + 1.5, -0.3, 0, '');
    F.box(ck, c0 - 0.06, c1 + 0.06, top + 1.5, top + 1.62, -0.36, 0.06, '');
    F.box(ck, 0, L, yR - 0.5, yR - 0.3, 0, 0.06);
  } else if (type === 'flat') {
    F.faceD(wall, 0, 0, L, yR, top);
  } else {
    F.faceD(wall, 0, 0, L, yR, top);
  }
  // inner face + coping
  F.faceD(opt.service ? wall : 'brick_painted', -0.3, 0, L, yR, ptop, -1);
  const cop = type === 'flat' ? ck : type === 'none' ? 'concrete_dirty' : (type === 'bracket' ? 'stone_limestone' : ck);
  F.box(cop, -eL * 0.05, L + eR * 0.05, ptop, ptop + 0.1, -0.35, 0.05, 'b');
}

// Party walls and level-edge walls: one plain face, with a parapet so the roof is enclosed.
export function buildBlank(F, lot, key) {
  const L = F.len, yR = lot.height - 1.1, top = lot.height;
  F.faceD(key, 0, 0, L, 0, top);
  F.faceD(key, -0.3, 0, L, yR, top, -1);
  F.box('concrete_dirty', 0, L, top, top + 0.08, -0.34, 0.0, 'b');
}
