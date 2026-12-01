// District: the west side, from Eighth Avenue to the riverside highway, between 48th and 41st Street
// (the blocks a New Yorker calls Hell's Kitchen and Clinton).
//
// Nothing here is new art. The blocks are filled with downtown's own content (src/data/levels/downtown.js):
// its building styles (brick tenements, brick commercial, stone, deco, modern, glass), its lot generator
// (splitSpan: frontages of 11 to 19 m, a row facing each street), its shop names and its north-south service
// alleys, here one mid-block passage through each long Manhattan block. Downtown's own sixteen blocks would
// cover a fraction of this ground, so every block is filled by that same generator, block by block.
//
// The west side changes block by block (column k = 0 next to Eighth Avenue .. 3 at the river): the screens,
// lit signs and neon of Times Square thin out, the buildings get lower and plainer, fewer windows are lit,
// more ground floors are garages and service doors.
import { makeRng } from '../../core/util.js';
import { STYLES as DT_STYLES, SHOP_NAMES as DT_SHOPS, splitSpan } from '../levels/downtown.js';

const SHAFT = { brick_tenement: 'masonry', brick_commercial: 'masonry', stone_office: 'masonry', art_deco: 'deco', concrete_modern: 'modern', glass_curtain: 'glass' };
// per column: style weights (in DT_STYLES order: tenement, commercial, stone, modern, glass, deco), floors on the
// main streets and on the side streets, lit-window factor, the share of shop signs that are lit (the rest are painted
// boards under lamps), ground floors
const COLS = [
  { w: [3, 2, 2, 1, 1, 1.2], main: [5, 12], side: [4, 8], lit: 1.0, neon: 0.8, ground: ['retail', 'retail', 'retail', 'retail', 'lobby', 'garage'] },
  { w: [4, 2, 1.2, 1, 0.6, 1], main: [5, 10], side: [4, 7], lit: 0.86, neon: 0.55, ground: ['retail', 'retail', 'retail', 'lobby', 'garage', 'retail'] },
  { w: [4, 3, 0.6, 1.4, 0.3, 0.6], main: [4, 9], side: [4, 6], lit: 0.72, neon: 0.35, ground: ['retail', 'retail', 'garage', 'service', 'lobby', 'retail'] },
  { w: [2, 4, 0.3, 3, 0.2, 0.3], main: [3, 7], side: [3, 6], lit: 0.56, neon: 0.15, ground: ['retail', 'garage', 'garage', 'service', 'retail', 'lobby'] },
];

// C: the city frame from src/data/city.js
export function westSide(C) {
  const rng = makeRng(4317);
  const { AVE, ST, rowZ, stLine, HWY } = C;
  const xs = [[AVE.ninth + C.AVE_HALF + C.AVE_WALK, AVE.eighth - C.AVE_HALF - C.AVE_WALK], [AVE.tenth + 15, AVE.ninth - 15], [AVE.eleventh + 15, AVE.tenth - 15], [HWY.c + HWY.half + HWY.walk, AVE.eleventh - 15]];
  const aveAt = [['ninth', 'eighth'], ['tenth', 'ninth'], ['eleventh', 'tenth'], ['twelfth', 'eleventh']];   // west, east avenue of each column
  const blocks = [], alleys = [], lots = [];
  let shopI = 0;

  const touch = (o, l) => o.block === l.block && (((Math.abs(o.maxX - l.minX) < 0.1 || Math.abs(l.maxX - o.minX) < 0.1) && Math.min(o.maxZ, l.maxZ) - Math.max(o.minZ, l.minZ) > 1)
    || ((Math.abs(o.maxZ - l.minZ) < 0.1 || Math.abs(l.maxZ - o.minZ) < 0.1) && Math.min(o.maxX, l.maxX) - Math.max(o.minX, l.minX) > 1));
  function pickStyle(r, weights, l) {
    // never the style a neighbour already has (the same rule Times Square keeps), then weighted by the column
    const taken = new Set(lots.filter((o) => touch(o, l)).map((o) => o.style));
    let tot = 0; const w = DT_STYLES.map((s, i) => (taken.has(s) ? 0 : weights[i])); for (const v of w) tot += v;
    let u = r() * tot; for (let i = 0; i < w.length; i++) { u -= w[i]; if (u <= 0 && w[i] > 0) return DT_STYLES[i]; }
    return DT_STYLES.find((s) => !taken.has(s)) || DT_STYLES[0];
  }
  function addLot(l, col, r) {
    const lot = { id: 'ws' + lots.length, groundFloor: 'retail', sign: null, seed: (r() * 1e9) | 0, hero: false, outer: false, district: 'west_side', ...l };
    lot.style = l.style || pickStyle(r, COLS[col].w, lot);
    if (lot.groundFloor === 'retail' && !lot.sign) lot.sign = DT_SHOPS[(shopI++ * 7 + col * 3) % DT_SHOPS.length];
    lot.height = 4.6 + (lot.floors - 1) * 3.5 + 1.1;
    lot.litK = COLS[col].lit; lot.neonP = COLS[col].neon;   // (how many shop signs are lit boxes, neon or lit letters rather than painted boards)
    if (lot.tower && lot.tower.h < lot.height + 8) delete lot.tower;
    if (lot.tower) lot.tower.kind = SHAFT[lot.style] || 'masonry';
    lots.push(lot);
    return lot;
  }

  for (let zi = 0; zi < rowZ.length; zi++) for (let k = 0; k < 4; k++) {
    const [x0, x1] = xs[k], [z0, z1] = rowZ[zi], perim = zi === 0 || zi === rowZ.length - 1;
    const b = { id: 'H' + 'abcd'[k] + zi, minX: x0, maxX: x1, minZ: z0, maxZ: z1, core: !perim, outer: perim, district: 'west_side', col: k };
    blocks.push(b);
    const r = rng.fork('block' + b.id), P = COLS[k];
    if (perim) {
      // the perimeter: downtown's own outer generator, one row of taller buildings facing into the city
      const fronts = [zi === 0 ? 'S' : 'N'];
      for (const [a, c] of splitSpan(x0, x1, r, 18, 30)) addLot({ block: b.id, minX: a, maxX: c, minZ: z0, maxZ: z1, fronts, floors: r.int(6, 16 - 2 * k), outer: true,
        groundFloor: r.pick(['lobby', 'lobby', 'garage', 'service']), style: null, tower: r.chance(0.35 - 0.08 * k) ? { h: r.range(60, 130 - 15 * k), inset: r.range(2, 4), kind: 'masonry' } : null }, k, r);
      continue;
    }
    // one service alley through the middle of the block, at road level, 5 m wide (downtown's alleys)
    const ac = Math.round((x0 + x1) / 2 + r.range(-0.16, 0.16) * (x1 - x0)), alley = { id: 'alley_' + b.id, block: b.id, axis: 'z', c: ac, half: 2.5, from: z0, to: z1, hero: k === 0 && zi === 4 };
    alleys.push(alley);
    const midZ = (z0 + z1) / 2;
    const nSt = ST[[48, 47, 46, 45, 44, 43, 42][zi - 1]], sSt = ST[[47, 46, 45, 44, 43, 42, 41][zi - 1]];
    const wide = (z) => Math.abs(z - ST[42]) < 1;
    for (const [hx0, hx1, side] of [[x0, ac - alley.half, 'W'], [ac + alley.half, x1, 'E']]) {
      for (const [rz0, rz1, front, stz] of [[z0, midZ, 'N', nSt], [midZ, z1, 'S', sSt]]) {
        const spans = splitSpan(hx0, hx1, r, 11, 19);
        spans.forEach(([a, c], i) => {
          const fronts = [front];
          const atAve = (side === 'W' && i === 0) || (side === 'E' && i === spans.length - 1);
          const atAlley = (side === 'W' && i === spans.length - 1) || (side === 'E' && i === 0);
          if (atAve) fronts.push(side);
          if (atAlley) fronts.push(side === 'W' ? 'E' : 'W');
          const main = wide(stz) || atAve, [f0, f1] = main ? P.main : P.side;
          const lot = { block: b.id, minX: a, maxX: c, minZ: rz0, maxZ: rz1, fronts, floors: r.int(f0, f1), groundFloor: r.pick(P.ground) };
          // 42nd St west of Ninth: a few residential towers rise out of the walk-ups (the shaft is the backdrop's facade shader)
          if (wide(stz) && k >= 1 && k <= 2 && c - a >= 14 && r.chance(0.2)) lot.tower = { h: r.range(70, 150), inset: 2.2, kind: 'masonry' };
          // the screens of Times Square spill over Eighth Avenue and fade within a block
          if (k === 0 && atAve && side === 'E' && zi >= 3) { const h = 4.6 + (lot.floors - 1) * 3.5; if (r.chance(zi >= 5 ? 0.75 : 0.4) && h > 14) lot.signs = [{ f: 'E', y0: 5.5, y1: Math.min(h - 1.5, 26) }]; }
          if (k === 0 && wide(stz) && c > AVE.eighth - 120) { const h = 4.6 + (lot.floors - 1) * 3.5; if (h > 14 && r.chance(0.55)) lot.signs = [...(lot.signs || []), { f: front, y0: 6, y1: Math.min(h - 1.5, 22) }]; }
          if (k === 1 && wide(stz) && atAve && side === 'E') { const h = 4.6 + (lot.floors - 1) * 3.5; if (h > 14 && r.chance(0.5)) lot.signs = [{ f: front, y0: 6, y1: Math.min(h - 1.5, 18) }]; }
          addLot(lot, k, r);
        });
      }
    }
  }
  // downtown's corner market, on Ninth Avenue at 44th St (an ordinary shop here: its mission stays downtown)
  {
    // (a lot on that block whose neighbours are not tenements already: no two neighbours share a style)
    const cand = lots.filter((o) => o.block === 'Hb5' && o.retail !== false && !lots.some((q) => q !== o && touch(q, o) && q.style === 'brick_tenement'));
    const l = cand.find((o) => o.fronts.includes('E') && o.fronts[0] === 'N') || cand[0];
    if (l) Object.assign(l, { style: 'brick_tenement', floors: 5, groundFloor: 'retail', sign: 'MERIDIAN MARKET', height: 4.6 + 4 * 3.5 + 1.1, signs: undefined, tower: undefined });
  }

  // ---- parked cars, downtown's density on the side streets, thinner on the avenues ----------------
  return { blocks, alleys, lots, aveAt, xs };
}
