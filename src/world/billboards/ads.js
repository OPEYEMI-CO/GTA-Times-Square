// Advertisements for the screens, drawn on canvases at load from a seeded generator.
// Every brand, product, show and slogan here is invented for the game. No real names or logos.
//
//   drawAd(ctx, x, y, w, h, r, kind)   draws one ad into the rectangle and returns { kind, brand, rgb }
//   pickKind(r, aspect)                which layout suits a screen of that shape
//   drawTicker(ctx, x, y, w, h, r)     a strip of running text (the shader scrolls it)
// r is the level's seeded RNG stream (G.rng.fork), so the same screens show the same ads on every load.

const BRANDS = ['VELORA', 'ZINTRA', 'QUONIX', 'BRAXO', 'NUVARRA', 'FENNLOW', 'PAVOLI', 'YUZURI', 'JUNOVA', 'SOLVANE', 'TREXIO', 'LUMIQ', 'ORAVEX', 'GLIMMR',
  'FIZZARD', 'NORTHLOOP', 'CITYHOP', 'GOTHAMITE', 'SLICEWORKS', 'METROLUX', 'STARLANE', 'BLOCKBIRD', 'PINGPAY', 'DUNEWATER', 'AEROLITH', 'CLOUDKITE',
  'MOONCREST', 'KAZUMI', 'ZEVYN', 'RUNOFF', 'HALCYON', 'VOLTIQUE',
  'OSPREY', 'MARLOWE', 'TIDEWELL', 'BRIGHTVALE', 'KESTREL', 'NOVAKAI', 'PEPPERLINE', 'ARDENT', 'WAVELY', 'CORVINA', 'LUXEMAR', 'FROSTBYTE', 'SUNDOG', 'EMBERLY', 'QUILLON', 'HOPSCOTCH'];
const SLOGANS = ['TASTE THE STATIC', 'GO WHERE THE LIGHT IS', 'OPEN ALL NIGHT', 'FEEL EVERYTHING', 'NOTHING IS FAR', 'SLEEP IS OPTIONAL', 'MADE FOR THE AFTER HOURS',
  'YOUR CITY, FASTER', 'DRINK THE NEON', 'SEE YOU AT THE TOP', 'ZERO SUGAR. ALL NERVE.', 'NOW BOARDING', 'TAP. PAY. GONE.', 'LOUDER THAN THE STREET', 'KEEP IT MOVING',
  'THE FUTURE RUNS WARM', 'EVERY BLOCK IS A STAGE', 'BRIGHTER BY THE MINUTE', 'ONE MORE ROUND', 'BUILT FOR WEATHER', 'ASK FOR IT BY NAME', 'IT ONLY LOOKS EASY'];
const PRODUCTS = [
  { shape: 'can', lines: ['COLA', 'ZERO', 'CHERRY NIGHT', 'COLD BREW', 'ENERGY'] }, { shape: 'bottle', lines: ['SPARKLING', 'NO. 7', 'EAU DE NUIT', 'RESERVE', 'TONIC'] },
  { shape: 'phone', lines: ['THE NEW X9', 'FLIPSIDE', 'AIR', 'PRO PLUS', 'ONE'] }, { shape: 'shoe', lines: ['RUNNER 4', 'COURT LOW', 'STREET 88', 'GLIDE'] },
  { shape: 'watch', lines: ['CHRONO', 'TIDE', 'MARK V', 'AUTOMATIC'] }, { shape: 'burger', lines: ['DOUBLE STACK', 'THE MIDNIGHT', 'SMASH NO. 2', 'LATE MENU'] },
  { shape: 'car', lines: ['GT ELECTRIC', 'THE NEW S', 'ALL-WHEEL QUIET', '0 TO 60 IN A BLINK'] },
];
const SHOWS = ['THE LAST MATINEE', 'NEON & RAIN', 'A NIGHT ON 45TH', 'CLOSING TIME', 'WET ASPHALT', 'THE UNDERSTUDY', 'GHOSTLIGHT', 'MIDTOWN SERENADE', 'KINGS OF NOWHERE',
  'PAPER MOONLIGHT', 'THE BOWTIE', 'MS. FORTUNE', 'ELEVEN BLOCKS', 'HARBORLIGHT', 'TWO FOR THE ROAD HOME', 'SAY IT IN LIGHTS'];
export const THEATRES = ['PARAGON', 'CORONET', 'LYRA', 'MERCER', 'EMBASSY ROW', 'GAIETY', 'ALCAZAR', 'BELVEDERE'];
const RAVES = ['“A TRIUMPH”', '“DAZZLING”', '“UNMISSABLE”', '“PURE JOY”', '“SEE IT TWICE”', '“ELECTRIC”'];
const SALE = [['50%', 'OFF'], ['NEW', 'TONIGHT'], ['2 FOR 1', 'UNTIL 2 AM'], ['FREE', 'DELIVERY'], ['LAST', 'CHANCE'], ['OPEN', '24 HRS'], ['BLACK', 'FRIDAY'], ['$1', 'SLICE']];
const HEADLINES = ['RAIN CLEARS BY MIDNIGHT', '7 AVE LOCAL RUNNING WITH DELAYS', 'CROSSTOWN TRAFFIC SLOW AT 42 ST', 'MAYOR OPENS NEW PLAZA SEATING', 'HARBOR FERRY ADDS LATE SAILINGS',
  'TICKETS ON SALE FOR “GHOSTLIGHT”', 'RECORD CROWDS IN THE SQUARE TONIGHT', 'POLICE SEEK DRIVER AFTER MIDTOWN CHASE', 'MERIDIAN MARKET ROBBERY: SUSPECT AT LARGE', 'VELORA BEATS FORECASTS',
  'QUONIX UNVEILS X9', 'GOTHAMITE WINS IN OVERTIME', 'UMBRELLA SALES UP 40 PERCENT'];
const TICKERS = ['VLRA', 'QNX', 'BRXO', 'NVRA', 'FNLO', 'PVLI', 'JNVA', 'SLVN', 'TRXO', 'LMIQ', 'ORVX', 'GLMR', 'MTLX', 'PING', 'DUNE', 'AERO', 'MOON'];

const SANS = '"Helvetica Neue", Helvetica, Arial, sans-serif', HEAVY = '"Arial Black", Impact, "Helvetica Neue", sans-serif', COND = 'Impact, "Arial Narrow Bold", "Helvetica Neue", sans-serif';
const SERIF = 'Didot, "Bodoni 72", Georgia, "Times New Roman", serif', SLAB = 'Rockwell, "American Typewriter", Georgia, serif', ROUND = '"Avenir Next", Futura, "Gill Sans", "Helvetica Neue", sans-serif';
const MONO = 'Menlo, Monaco, "Courier New", monospace', SCRIPT = '"Snell Roundhand", "Brush Script MT", "Apple Chancery", cursive';
const FACES = [['900', HEAVY], ['400', COND], ['700', SANS], ['700', ROUND], ['italic 700', SERIF], ['700', SLAB], ['200', SANS], ['italic 900', SANS]];

// palettes: [background a, background b, ink, accent]
const PALS = [
  ['#e4002b', '#8a0019', '#ffffff', '#ffd400'], ['#0a1cff', '#00106e', '#ffffff', '#00f0ff'], ['#ffd400', '#ff9500', '#101010', '#e4002b'], ['#00c267', '#00603a', '#ffffff', '#eaff00'],
  ['#ff2fa0', '#7a007a', '#ffffff', '#00f0ff'], ['#101014', '#30303c', '#ffffff', '#ff3b30'], ['#f4f1ea', '#d9d2c2', '#101010', '#e4002b'], ['#00b8d9', '#005a8c', '#ffffff', '#ffe600'],
  ['#ff5a00', '#b01e00', '#ffffff', '#101010'], ['#6a2cff', '#22007a', '#ffffff', '#ff5ad1'], ['#0c0c0c', '#1a1a1a', '#ffd9a0', '#ff9a2e'], ['#ffffff', '#e8eef8', '#0a1cff', '#e4002b'],
  ['#00d8c0', '#007a8a', '#101010', '#ffffff'], ['#b6ff00', '#3fae00', '#101010', '#ffffff'], ['#151a3a', '#3b1d6e', '#ffe9c2', '#ff4fb0'],
];
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

function fit(ctx, text, weight, face, maxW, maxH) {
  let px = Math.max(6, maxH);
  ctx.font = `${weight} ${px}px ${face}`;
  const w = ctx.measureText(text).width;
  if (w > maxW) px = Math.max(6, Math.floor(px * maxW / w));
  ctx.font = `${weight} ${px}px ${face}`;
  return px;
}
function bg(ctx, x, y, w, h, a, b, r) {
  const k = r.int(0, 3);
  let g;
  if (k === 0) g = ctx.createLinearGradient(x, y, x, y + h);
  else if (k === 1) g = ctx.createLinearGradient(x, y, x + w, y + h);
  else if (k === 2) { g = ctx.createRadialGradient(x + w * r.range(0.3, 0.7), y + h * r.range(0.3, 0.6), 0, x + w / 2, y + h / 2, Math.max(w, h) * 0.75); }
  else g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, a); g.addColorStop(1, b);
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
function deco(ctx, x, y, w, h, col, r) {
  const k = r.int(0, 4); ctx.save(); ctx.globalAlpha = r.range(0.12, 0.3); ctx.fillStyle = col; ctx.strokeStyle = col;
  if (k === 0) for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.moveTo(x + w * (i / 6 - 0.3), y + h); ctx.lineTo(x + w * (i / 6 - 0.3) + h * 0.9, y); ctx.lineTo(x + w * (i / 6 - 0.24) + h * 0.9, y); ctx.lineTo(x + w * (i / 6 - 0.24), y + h); ctx.fill(); }
  else if (k === 1) for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(x + w * r(), y + h * r(), Math.min(w, h) * r.range(0.2, 0.7), 0, 6.3); ctx.fill(); }
  else if (k === 2) { ctx.lineWidth = Math.max(2, h * 0.012); for (let i = 1; i < 7; i++) { ctx.beginPath(); ctx.arc(x + w * 0.85, y + h * 0.9, Math.min(w, h) * i * 0.18, 0, 6.3); ctx.stroke(); } }
  else if (k === 3) { const n = 14; for (let i = 0; i < n; i++) for (let j = 0; j < 6; j++) { ctx.beginPath(); ctx.arc(x + w * (i + 0.5) / n, y + h * (j + 0.5) / 6, Math.min(w / n, h / 6) * 0.16 * (1 + j * 0.25), 0, 6.3); ctx.fill(); } }
  ctx.restore();
}

// Brands are spread out: no advertiser on more than two screens of one building, nor twice running.
let brandLot = null, lastBrand = null; const brandUse = new Map();
export function brandsOn(lot) { brandLot = lot; }
function pickBrand(r) {
  let b = r.pick(BRANDS);
  if (brandLot === null) return b;   // (no spreading asked for: the same draw always gives the same advert)
  for (let i = 0; i < 12; i++) { const n = brandUse.get(brandLot + b) || 0; if (n < 2 && b !== lastBrand) break; b = r.pick(BRANDS); }
  brandUse.set(brandLot + b, (brandUse.get(brandLot + b) || 0) + 1); lastBrand = b; return b;
}
// ---- product silhouettes (drawn in a box cx, cy, s = height) ---------------------------------
function product(ctx, shape, cx, cy, s, ink, accent) {
  ctx.save(); ctx.translate(cx, cy); ctx.fillStyle = ink; ctx.strokeStyle = accent; ctx.lineWidth = s * 0.03; ctx.lineJoin = 'round';
  const rr = (x, y, w, h, q) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, q); };
  if (shape === 'can') {
    rr(-s * 0.2, -s * 0.48, s * 0.4, s * 0.96, s * 0.07); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(-s * 0.2, -s * 0.1, s * 0.4, s * 0.24); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-s * 0.15, -s * 0.44, s * 0.05, s * 0.86);
  } else if (shape === 'bottle') {
    ctx.beginPath(); ctx.moveTo(-s * 0.06, -s * 0.5); ctx.lineTo(s * 0.06, -s * 0.5); ctx.lineTo(s * 0.06, -s * 0.3); ctx.quadraticCurveTo(s * 0.19, -s * 0.2, s * 0.19, -s * 0.02); ctx.lineTo(s * 0.19, s * 0.44);
    ctx.quadraticCurveTo(s * 0.19, s * 0.5, s * 0.12, s * 0.5); ctx.lineTo(-s * 0.12, s * 0.5); ctx.quadraticCurveTo(-s * 0.19, s * 0.5, -s * 0.19, s * 0.44); ctx.lineTo(-s * 0.19, -s * 0.02); ctx.quadraticCurveTo(-s * 0.19, -s * 0.2, -s * 0.06, -s * 0.3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(-s * 0.19, s * 0.04, s * 0.38, s * 0.2);
  } else if (shape === 'phone') {
    ctx.rotate(-0.16); rr(-s * 0.23, -s * 0.48, s * 0.46, s * 0.96, s * 0.06); ctx.fill();
    const g = ctx.createLinearGradient(0, -s * 0.44, 0, s * 0.44); g.addColorStop(0, accent); g.addColorStop(1, '#101018'); ctx.fillStyle = g; rr(-s * 0.2, -s * 0.44, s * 0.4, s * 0.88, s * 0.04); ctx.fill();
  } else if (shape === 'shoe') {
    ctx.beginPath(); ctx.moveTo(-s * 0.5, s * 0.12); ctx.quadraticCurveTo(-s * 0.5, -s * 0.2, -s * 0.3, -s * 0.24); ctx.lineTo(-s * 0.1, -s * 0.22); ctx.quadraticCurveTo(s * 0.1, 0, s * 0.42, s * 0.04);
    ctx.quadraticCurveTo(s * 0.56, s * 0.1, s * 0.5, s * 0.22); ctx.lineTo(-s * 0.5, s * 0.22); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent; ctx.fillRect(-s * 0.52, s * 0.2, s * 1.06, s * 0.07); ctx.beginPath(); ctx.moveTo(-s * 0.18, s * 0.1); ctx.quadraticCurveTo(s * 0.05, s * 0.0, s * 0.3, s * 0.12); ctx.stroke();
  } else if (shape === 'watch') {
    ctx.fillRect(-s * 0.12, -s * 0.5, s * 0.24, s); ctx.beginPath(); ctx.arc(0, 0, s * 0.27, 0, 6.3); ctx.fill(); ctx.fillStyle = '#101018'; ctx.beginPath(); ctx.arc(0, 0, s * 0.22, 0, 6.3); ctx.fill();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -s * 0.17); ctx.moveTo(0, 0); ctx.lineTo(s * 0.12, s * 0.05); ctx.stroke();
  } else if (shape === 'burger') {
    ctx.beginPath(); ctx.arc(0, -s * 0.06, s * 0.4, Math.PI, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = accent; rr(-s * 0.44, -s * 0.04, s * 0.88, s * 0.1, s * 0.04); ctx.fill(); ctx.fillStyle = '#5a2a12'; rr(-s * 0.42, s * 0.08, s * 0.84, s * 0.12, s * 0.05); ctx.fill();
    ctx.fillStyle = ink; rr(-s * 0.4, s * 0.22, s * 0.8, s * 0.14, s * 0.06); ctx.fill();
  } else { // car, side on
    ctx.beginPath(); ctx.moveTo(-s * 0.9, s * 0.12); ctx.quadraticCurveTo(-s * 0.88, -s * 0.04, -s * 0.5, -s * 0.08); ctx.quadraticCurveTo(-s * 0.2, -s * 0.3, s * 0.15, -s * 0.28); ctx.quadraticCurveTo(s * 0.5, -s * 0.24, s * 0.62, -s * 0.06);
    ctx.quadraticCurveTo(s * 0.92, -s * 0.02, s * 0.92, s * 0.12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#0a0a0e'; for (const wx of [-0.55, 0.58]) { ctx.beginPath(); ctx.arc(s * wx, s * 0.12, s * 0.15, 0, 6.3); ctx.fill(); }
    ctx.fillStyle = accent; ctx.fillRect(s * 0.8, -s * 0.01, s * 0.11, s * 0.035);
  }
  ctx.restore();
}

// ---- layouts ----------------------------------------------------------------------------------
function wordmark(ctx, x, y, w, h, r, P) {
  const brand = pickBrand(r), [wt, face] = r.pick(FACES);
  bg(ctx, x, y, w, h, P[0], P[1], r); deco(ctx, x, y, w, h, P[3], r);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = P[2];
  if (h > w * 1.25) { // a tall screen: the name runs up it
    ctx.save(); ctx.translate(x + w * 0.5, y + h * 0.5); ctx.rotate(-Math.PI / 2); fit(ctx, brand, wt, face, h * 0.84, w * 0.62); ctx.fillText(brand, 0, 0); ctx.restore();
  } else {
    const px = fit(ctx, brand, wt, face, w * 0.86, h * 0.5); ctx.fillText(brand, x + w / 2, y + h * 0.44);
    const s = r.pick(SLOGANS); ctx.fillStyle = r.chance(0.5) ? P[3] : P[2]; fit(ctx, s, '600', ROUND, w * 0.8, Math.min(h * 0.13, px * 0.3)); ctx.fillText(s, x + w / 2, y + h * 0.44 + px * 0.62);
  }
  return brand;
}
function productAd(ctx, x, y, w, h, r, P) {
  const brand = pickBrand(r), pr = r.pick(PRODUCTS), line = r.pick(pr.lines), [wt, face] = r.pick(FACES);
  bg(ctx, x, y, w, h, P[1], P[0], r);
  const tall = h > w * 1.1, s = tall ? Math.min(w * 0.8, h * 0.42) : Math.min(h * 0.74, w * 0.36), wide = pr.shape === 'car' || pr.shape === 'shoe' || pr.shape === 'burger';
  const cx = tall ? x + w / 2 : x + w * (r.chance(0.5) ? 0.24 : 0.76), cy = tall ? y + h * 0.62 : y + h * 0.52;
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.9); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  product(ctx, pr.shape, cx, cy, wide ? s * 0.62 : s, P[2], P[3]);
  ctx.textBaseline = 'middle'; ctx.fillStyle = P[2];
  if (tall) { ctx.textAlign = 'center'; const px = fit(ctx, brand, wt, face, w * 0.86, h * 0.13); ctx.fillText(brand, x + w / 2, y + h * 0.14); ctx.fillStyle = P[3]; fit(ctx, line, '700', SANS, w * 0.8, px * 0.5); ctx.fillText(line, x + w / 2, y + h * 0.14 + px * 0.85); }
  else {
    const tx = cx < x + w / 2 ? x + w * 0.69 : x + w * 0.31; ctx.textAlign = 'center';
    const px = fit(ctx, brand, wt, face, w * 0.5, h * 0.34); ctx.fillText(brand, tx, y + h * 0.36);
    ctx.fillStyle = P[3]; const p2 = fit(ctx, line, '700', SANS, w * 0.46, px * 0.5); ctx.fillText(line, tx, y + h * 0.36 + px * 0.74);
    ctx.fillStyle = P[2]; const s2 = r.pick(SLOGANS); fit(ctx, s2, '400', ROUND, w * 0.46, p2 * 0.5); ctx.fillText(s2, tx, y + h * 0.36 + px * 0.74 + p2 * 0.95);
  }
  return brand;
}
function showAd(ctx, x, y, w, h, r) {
  const title = r.pick(SHOWS), th = r.pick(THEATRES), warm = r.pick(['#ffcf7a', '#ff7ad1', '#7ad7ff', '#ffe9c2', '#ff5a3c']);
  ctx.fillStyle = r.pick(['#0b0612', '#12050a', '#04101a', '#0d0d0d']); ctx.fillRect(x, y, w, h);
  const g = ctx.createRadialGradient(x + w / 2, y - h * 0.2, 0, x + w / 2, y + h * 0.3, Math.max(w, h) * 0.8); g.addColorStop(0, warm); g.addColorStop(0.5, 'rgba(120,40,90,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.75; ctx.fillStyle = g; ctx.fillRect(x, y, w, h); ctx.globalAlpha = 1;
  // a row of bulbs round the edge
  const m = Math.min(w, h) * 0.045, n = Math.round((w - 2 * m) / (m * 1.7)), nv = Math.round((h - 2 * m) / (m * 1.7)); ctx.fillStyle = '#fff3c4';
  for (let i = 0; i <= n; i++) for (const yy of [y + m, y + h - m]) { ctx.beginPath(); ctx.arc(x + m + (w - 2 * m) * i / n, yy, m * 0.36, 0, 6.3); ctx.fill(); }
  for (let i = 1; i < nv; i++) for (const xx of [x + m, x + w - m]) { ctx.beginPath(); ctx.arc(xx, y + m + (h - 2 * m) * i / nv, m * 0.36, 0, 6.3); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const words = title.split(' '), two = (h > w * 0.5 && words.length > 2), l1 = two ? words.slice(0, Math.ceil(words.length / 2)).join(' ') : title, l2 = two ? words.slice(Math.ceil(words.length / 2)).join(' ') : '';
  const [wt, face] = r.pick([['italic 700', SERIF], ['400', SCRIPT], ['900', HEAVY], ['700', SLAB]]);
  ctx.fillStyle = '#ffffff'; ctx.shadowColor = warm; ctx.shadowBlur = h * 0.06;
  const px = fit(ctx, l1.length > l2.length ? l1 : l2, wt, face, w * 0.8, h * (two ? 0.24 : 0.34));
  ctx.fillText(l1, x + w / 2, y + h * (two ? 0.3 : 0.4)); if (two) ctx.fillText(l2, x + w / 2, y + h * 0.3 + px * 1.05);
  ctx.shadowBlur = 0; ctx.fillStyle = warm;
  const sub = `NOW PLAYING · ${th} THEATRE`; const p2 = fit(ctx, sub, '700', SANS, w * 0.72, h * 0.075); ctx.fillText(sub, x + w / 2, y + h * 0.72);
  ctx.fillStyle = '#ffffff'; const rv = `★★★★★  ${r.pick(RAVES)}`; fit(ctx, rv, '400', SANS, w * 0.6, p2 * 0.95); ctx.fillText(rv, x + w / 2, y + h * 0.72 + p2 * 1.5);
  return title;
}
function saleAd(ctx, x, y, w, h, r, P) {
  const [a, b2] = r.pick(SALE), brand = pickBrand(r), split = r.range(0.42, 0.6);
  ctx.fillStyle = P[0]; ctx.fillRect(x, y, w, h); ctx.fillStyle = P[3];
  if (h > w) ctx.fillRect(x, y + h * split, w, h * (1 - split)); else { ctx.beginPath(); ctx.moveTo(x + w * split, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w * (split - 0.12), y + h); ctx.closePath(); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const ink2 = P[3] === '#101010' || P[3] === '#e4002b' || P[3] === '#ff3b30' ? '#ffffff' : '#101010';
  if (h > w) {
    ctx.fillStyle = P[2]; fit(ctx, a, '900', HEAVY, w * 0.84, h * 0.3); ctx.fillText(a, x + w / 2, y + h * split * 0.5);
    ctx.fillStyle = ink2; const p = fit(ctx, b2, '900', HEAVY, w * 0.8, h * 0.16); ctx.fillText(b2, x + w / 2, y + h * (split + (1 - split) * 0.38));
    fit(ctx, brand, '700', SANS, w * 0.7, p * 0.5); ctx.fillText(brand, x + w / 2, y + h * (split + (1 - split) * 0.38) + p * 0.95);
  } else {
    ctx.fillStyle = P[2]; fit(ctx, a, '900', HEAVY, w * (split - 0.14), h * 0.7); ctx.fillText(a, x + w * (split - 0.06) / 2, y + h * 0.5);
    ctx.fillStyle = ink2; const p = fit(ctx, b2, '900', HEAVY, w * (1 - split) * 0.8, h * 0.34); ctx.fillText(b2, x + w * (split + 1) / 2, y + h * 0.4);
    fit(ctx, brand, '700', SANS, w * (1 - split) * 0.7, p * 0.45); ctx.fillText(brand, x + w * (split + 1) / 2, y + h * 0.4 + p * 0.85);
  }
  return brand;
}
function portraitAd(ctx, x, y, w, h, r, P) {
  const brand = pickBrand(r);
  bg(ctx, x, y, w, h, P[0], P[1], r);
  // a face in profile, lit from one side: fashion, fragrance, a streaming drama. Drawn as a smooth curve (brow, nose,
  // lips, chin, neck) with hair over it, a soft key light and a thin rim of the accent colour along the lit edge.
  const s = Math.min(w * 0.75, h) * 0.95, cx = x + (h > w ? w * 0.5 : w * 0.3), top = y + h - s * 1.02, dir = r.chance(0.5) ? 1 : -1;
  const X = (u) => cx + dir * (u - 0.5) * s, Y = (v) => top + v * s;
  const head = () => {
    ctx.beginPath(); ctx.moveTo(X(0.18), Y(1.02));
    ctx.bezierCurveTo(X(0.2), Y(0.82), X(0.3), Y(0.74), X(0.36), Y(0.66));        // back of the neck
    ctx.bezierCurveTo(X(0.18), Y(0.6), X(0.14), Y(0.28), X(0.36), Y(0.14));        // back of the head
    ctx.bezierCurveTo(X(0.52), Y(0.04), X(0.72), Y(0.1), X(0.76), Y(0.28));        // crown to brow
    ctx.bezierCurveTo(X(0.77), Y(0.33), X(0.76), Y(0.36), X(0.8), Y(0.42));        // brow
    ctx.lineTo(X(0.84), Y(0.47)); ctx.lineTo(X(0.78), Y(0.49));                    // nose
    ctx.bezierCurveTo(X(0.8), Y(0.52), X(0.79), Y(0.54), X(0.77), Y(0.55));        // lips
    ctx.bezierCurveTo(X(0.79), Y(0.57), X(0.77), Y(0.6), X(0.74), Y(0.62));
    ctx.bezierCurveTo(X(0.72), Y(0.67), X(0.64), Y(0.68), X(0.58), Y(0.68));       // chin
    ctx.bezierCurveTo(X(0.58), Y(0.78), X(0.62), Y(0.9), X(0.7), Y(1.02));         // throat
    ctx.closePath();
  };
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(X(0.9), Y(0.3), X(0.15), Y(0.6)); g.addColorStop(0, P[3]); g.addColorStop(1, '#151018');
  head(); ctx.fillStyle = g; ctx.fill();
  ctx.save(); head(); ctx.clip();
  ctx.lineWidth = s * 0.03; ctx.strokeStyle = P[2]; ctx.globalAlpha = 0.85; ctx.shadowColor = P[2]; ctx.shadowBlur = s * 0.04; head(); ctx.stroke();   // the rim light
  ctx.restore();
  ctx.fillStyle = '#0d0a10'; ctx.globalAlpha = 0.92; ctx.beginPath();                                                         // the hair
  ctx.moveTo(X(0.7), Y(0.16)); ctx.bezierCurveTo(X(0.6), Y(0.02), X(0.26), Y(0.02), X(0.2), Y(0.3)); ctx.bezierCurveTo(X(0.14), Y(0.5), X(0.2), Y(0.7), X(0.3), Y(0.76));
  ctx.bezierCurveTo(X(0.32), Y(0.5), X(0.44), Y(0.22), X(0.7), Y(0.16)); ctx.fill(); ctx.globalAlpha = 1;
  ctx.restore();
  ctx.textBaseline = 'middle'; ctx.fillStyle = P[2];
  if (h > w) { ctx.textAlign = 'center'; fit(ctx, brand, '400', SERIF, w * 0.84, h * 0.1); ctx.fillText(brand, x + w / 2, y + h * 0.1); }
  else { ctx.textAlign = 'center'; const px = fit(ctx, brand, '400', SERIF, w * 0.44, h * 0.3); ctx.fillText(brand, x + w * 0.72, y + h * 0.42); const s2 = r.pick(['THE NEW FRAGRANCE', 'FALL COLLECTION', 'A NEW SERIES', 'SEASON TWO', 'COUTURE', 'STREAMING FRIDAY']); fit(ctx, s2, '300', SANS, w * 0.4, px * 0.3); ctx.fillText(s2, x + w * 0.72, y + h * 0.42 + px * 0.66); }
  return brand;
}
function patternAd(ctx, x, y, w, h, r, P) {
  // abstract colour: bars and discs, as the idents between adverts
  const n = r.int(5, 11), cols = [P[0], P[1], P[3], P[2]];
  for (let i = 0; i < n; i++) { ctx.fillStyle = cols[(i + r.int(0, 3)) % 4]; if (w >= h) ctx.fillRect(x + w * i / n, y, w / n + 1, h); else ctx.fillRect(x, y + h * i / n, w, h / n + 1); }
  ctx.globalCompositeOperation = 'overlay'; for (let i = 0; i < 3; i++) { ctx.fillStyle = cols[i]; ctx.beginPath(); ctx.arc(x + w * r(), y + h * r(), Math.min(w, h) * r.range(0.25, 0.6), 0, 6.3); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  const brand = pickBrand(r); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff'; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = h * 0.04;
  if (h > w * 1.25) { ctx.save(); ctx.translate(x + w / 2, y + h / 2); ctx.rotate(-Math.PI / 2); fit(ctx, brand, '900', HEAVY, h * 0.7, w * 0.5); ctx.fillText(brand, 0, 0); ctx.restore(); }
  else { fit(ctx, brand, '900', HEAVY, w * 0.7, h * 0.4); ctx.fillText(brand, x + w / 2, y + h / 2); }
  ctx.shadowBlur = 0;
  return brand;
}
function infoAd(ctx, x, y, w, h, r) {
  // the weather and the time, as the big news screens show between items
  ctx.fillStyle = '#04070f'; ctx.fillRect(x, y, w, h);
  const g = ctx.createLinearGradient(x, y, x + w, y + h); g.addColorStop(0, 'rgba(0,120,255,.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffffff';
  const t = `${r.int(1, 12)}:${String(r.int(0, 59)).padStart(2, '0')}`; const px = fit(ctx, t, '200', SANS, w * 0.42, h * 0.5); ctx.fillText(t, x + w * 0.06, y + h * 0.4);
  ctx.fillStyle = '#7fd0ff'; fit(ctx, 'MIDTOWN', '700', SANS, w * 0.4, px * 0.24); ctx.fillText('MIDTOWN', x + w * 0.06, y + h * 0.4 + px * 0.62);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; const d = `${r.int(41, 58)}°`; fit(ctx, d, '700', SANS, w * 0.3, h * 0.42); ctx.fillText(d, x + w * 0.94, y + h * 0.36);
  ctx.fillStyle = '#b8c8e0'; const c = r.pick(['RAIN EASING', 'SHOWERS', 'WET ROADS', 'CLEARING LATE']); fit(ctx, c, '400', SANS, w * 0.34, h * 0.11); ctx.fillText(c, x + w * 0.94, y + h * 0.66);
  return 'NEWS';
}

const KINDS = { wordmark, product: productAd, show: showAd, sale: saleAd, portrait: portraitAd, pattern: patternAd, info: infoAd };
export function pickKind(r, aspect) {
  if (aspect < 0.8) return r.pick(['wordmark', 'product', 'portrait', 'sale', 'wordmark', 'pattern', 'show']);
  if (aspect > 3.4) return r.pick(['wordmark', 'sale', 'wordmark', 'product', 'pattern']);
  return r.pick(['wordmark', 'product', 'show', 'sale', 'portrait', 'product', 'show', 'wordmark', 'pattern', 'product', 'wordmark', 'sale', 'show', 'portrait', r.chance(0.3) ? 'info' : 'product']);
}
// Screens where green must not lead (round the lead's start and his car: green is the store's colour across the avenue,
// and a big green advert there bathes the red car and the pavement in green): only palettes whose two main colours are
// not green, lime or yellow-green.
let greenOff = false;
export function noGreen(on) { greenOff = !!on; }
const greenish = (hex) => { const [r, g, b] = hexRgb(hex), mx = Math.max(r, g, b), mn = Math.min(r, g, b); if (mx - mn < 0.25 * mx || mx < 0.15) return false; let hu = mx === r ? ((g - b) / (mx - mn)) % 6 : mx === g ? (b - r) / (mx - mn) + 2 : (r - g) / (mx - mn) + 4; hu *= 60; if (hu < 0) hu += 360; return hu > 62 && hu < 175; };
const NOGREEN = PALS.filter((P) => !greenish(P[0]) && !greenish(P[1]) && !greenish(P[3]));
const palette = (r) => r.pick(greenOff ? NOGREEN : PALS);
export function drawAd(ctx, x, y, w, h, r, kind) {
  const P = palette(r);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const brand = (KINDS[kind] || wordmark)(ctx, x, y, w, h, r, P);
  ctx.restore();
  const a = hexRgb(kind === 'show' || kind === 'info' ? '#6a4a9a' : P[0]), b = hexRgb(kind === 'show' ? '#ffcf7a' : P[3]);
  return { kind, brand, rgb: [a[0] * 0.65 + b[0] * 0.35, a[1] * 0.65 + b[1] * 0.35, a[2] * 0.65 + b[2] * 0.35] };
}

// A strip of running text: stock prices or headlines, lit dots on black. Drawn so that its right end
// meets its left end, because the shader scrolls it round and round.
export function drawTicker(ctx, x, y, w, h, r) {
  const stocks = r.chance(0.5), col = r.pick(['#ffb000', '#3cff8a', '#ffffff', '#ff4a3c', '#4ac8ff']);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = '#050505'; ctx.fillRect(x, y, w, h);
  const px = Math.floor(h * 0.62); ctx.font = `700 ${px}px ${stocks ? MONO : SANS}`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  let u = x + px * 0.4, guard = 0;
  while (u < x + w - px * 2 && guard++ < 60) {
    let text, c = col;
    if (stocks) { const up = r.chance(0.55); text = `${r.pick(TICKERS)} ${(r.range(8, 480)).toFixed(2)} ${up ? '▲' : '▼'}${r.range(0.1, 6).toFixed(2)}`; c = up ? '#3cff8a' : '#ff4a3c'; }
    else text = r.pick(HEADLINES) + '  •';
    const tw = ctx.measureText(text).width; if (u + tw > x + w - px * 0.3) break;
    ctx.fillStyle = c; ctx.fillText(text, u, y + h * 0.52); u += tw + px * 0.9;
  }
  // the dot pitch of the display
  ctx.fillStyle = 'rgba(0,0,0,.35)'; const pitch = Math.max(2, Math.round(h / 14)); for (let yy = y; yy < y + h; yy += pitch) ctx.fillRect(x, yy, w, 1);
  ctx.restore();
  return { kind: 'ticker', brand: stocks ? 'STOCKS' : 'NEWS', rgb: hexRgb(col).map((v) => v * 0.6) };
}

// ---- the NVIDIA store (the one real name in the level: a parody shop) -----------------------------
// Emblem and wordmark are redrawn here as vector shapes from looking at the real mark: an eye whose
// rings run into a solid block on the right, and six heavy wide letters, the first a round-shouldered n.
export const NV_GREEN = '#76b900';
export function drawEmblem(ctx, x, y, h, fg = NV_GREEN, bg = '#000000') {
  const w = h * 1.5, cx = x + w * 0.41, cy = y + h * 0.5;
  const el = (ox, rx, ry, col) => { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(cx + ox * w, cy, rx * w, ry * h, 0, 0, Math.PI * 2); ctx.fill(); };
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.fillStyle = bg; ctx.fillRect(x, y, w, h);
  el(0.0, 0.41, 0.42, fg);                                   // the outer lid of the eye
  ctx.fillStyle = fg; ctx.fillRect(cx, y, w, h);             // the block it runs into
  el(0.035, 0.305, 0.305, bg);                               // between the lid and the iris
  el(0.06, 0.215, 0.205, fg);                                // the iris
  el(0.10, 0.118, 0.108, bg);                                // the pupil's ring
  el(0.125, 0.05, 0.046, fg);
  // the spiral's opening: the upper left of the eye is cut away, so the lid reads as a stroke that winds in
  ctx.fillStyle = bg; ctx.beginPath(); ctx.moveTo(cx - w * 0.02, cy - h * 0.2); ctx.lineTo(x - 2, y - 2); ctx.lineTo(x - 2, cy - h * 0.02); ctx.lineTo(cx - w * 0.3, cy - h * 0.02); ctx.closePath(); ctx.fill();
  el(0.0, 0.41, 0.42, 'rgba(0,0,0,0)');
  ctx.strokeStyle = fg; ctx.lineWidth = h * 0.085; ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.365, h * 0.375, 0, Math.PI * 1.02, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
  return w;
}
// The wordmark, cap height h, drawn from (x, y = top). Returns its width.
export function drawWordmark(ctx, x, y, h, col = '#ffffff') {
  const t = h * 0.235, nW = h * 0.86, gap = h * 0.11;
  ctx.save(); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineWidth = t; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  // n: square shoulder on the left, round on the right
  ctx.beginPath(); ctx.moveTo(x + t / 2, y + h); ctx.lineTo(x + t / 2, y + t / 2); ctx.lineTo(x + nW - t / 2 - h * 0.3, y + t / 2);
  ctx.arcTo(x + nW - t / 2, y + t / 2, x + nW - t / 2, y + t / 2 + h * 0.3, h * 0.3); ctx.lineTo(x + nW - t / 2, y + h); ctx.stroke();
  ctx.font = '900 ' + Math.round(h * 1.39) + 'px "Arial Black", "Helvetica Neue", Arial, sans-serif'; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  let u = x + nW + gap;
  for (const ch of 'VIDIA') { ctx.save(); ctx.translate(u, y + h); ctx.scale(1.08, 1); ctx.fillText(ch, 0, 0); const cw = ctx.measureText(ch).width * 1.08; ctx.restore(); u += cw + gap * 0.35; }
  ctx.restore();
  return u - x;
}
// Emblem and wordmark side by side, centred in a box, as large as fits.
export function drawNvLogo(ctx, x, y, w, h, fg, bg, ink) {
  let ch = h * 0.5; const ratio = 1.5 * 1.3 + 0.35 + 4.75 * 0.76;   // emblem + gap + letters, in units of the letters' cap height / 0.76
  ch = Math.min(ch, w * 0.9 / ratio);
  const eh = ch * 1.3, cap = ch * 0.76, total = eh * 1.5 + ch * 0.35 + cap * 4.75, x0 = x + (w - total) / 2, cy = y + h / 2;
  drawEmblem(ctx, x0, cy - eh / 2, eh, fg, bg); drawWordmark(ctx, x0 + eh * 1.5 + ch * 0.35, cy - cap / 2, cap, ink);
}
// The three pictures the big screen over the store cycles through.
export function drawNvidia(ctx, x, y, w, h, frame) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (h > w * 1.5) {
    // a tall blade: the emblem over the letters, one above another; green on black, then black on green, then the emblem alone
    // (no slide is a full lime field: lime is the accent on black, as in the store's own windows, so the wet road under it stays dark)
    const inv = frame !== 0, bgc = inv ? '#0b1602' : '#000000', fg = NV_GREEN, eh = w * 0.56;
    ctx.fillStyle = bgc; ctx.fillRect(x, y, w, h);
    // a lime frame round the blade and a rule between every letter: lines, not a field, so it reads from far up the avenue
    { const t = w * 0.12; ctx.fillStyle = NV_GREEN; ctx.fillRect(x, y, w, t); ctx.fillRect(x, y + h - t, w, t); ctx.fillRect(x, y, t, h); ctx.fillRect(x + w - t, y, t, h); }
    if (false && frame === 2) { const e2 = w * 0.62; drawEmblem(ctx, x + (w - e2 * 1.5) / 2, y + h * 0.5 - e2 / 2, e2, fg, bgc); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; fit(ctx, 'STORE', '900', HEAVY, w * 0.8, h * 0.08); ctx.fillText('STORE', x + w / 2, y + h * 0.5 + e2 * 0.9); }
    else {
      drawEmblem(ctx, x + (w - eh * 1.5) / 2, y + w * 0.1, eh, fg, bgc);
      const top = y + w * 0.1 + eh + w * 0.08, ch = (y + h - top - w * 0.06) / 6; ctx.fillStyle = inv ? NV_GREEN : '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = '900 ' + Math.round(Math.min(ch * 1.05, w * 0.86)) + 'px ' + HEAVY; [...'NVIDIA'].forEach((q, i) => ctx.fillText(q, x + w / 2, top + (i + 0.5) * ch));
      ctx.fillStyle = NV_GREEN; for (let i = 1; i < 6; i++) ctx.fillRect(x + w * 0.2, top + i * ch - w * 0.015, w * 0.6, w * 0.03);
    }
    ctx.restore(); return { kind: 'nvidia', brand: 'NVIDIA', rgb: [0.46, 0.73, 0.0] };
  }
  if (frame === 0) { ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h); drawNvLogo(ctx, x, y, w, h, NV_GREEN, '#000000', '#ffffff'); }
  else if (frame === 1) {
    // the flagship slide: the mark on black at the left, the address in lime and white at the right, lime rules top and bottom
    ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = NV_GREEN; ctx.fillRect(x, y + h * 0.05, w, h * 0.025); ctx.fillRect(x, y + h * 0.925, w, h * 0.025);
    ctx.fillStyle = NV_GREEN; ctx.fillRect(x, y + h * 0.075, w * 0.4, h * 0.85);   // (a lime panel behind the mark: under two fifths of the slide, the rest black)
    drawNvLogo(ctx, x + w * 0.01, y + h * 0.12, w * 0.38, h * 0.76, '#000000', NV_GREEN, '#000000');
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff'; fit(ctx, 'FLAGSHIP STORE', '900', HEAVY, w * 0.42, h * 0.24); ctx.fillText('FLAGSHIP STORE', x + w * 0.53, y + h * 0.4);
    ctx.fillStyle = NV_GREEN; fit(ctx, '46TH ST & 7TH AVE  ·  OPEN LATE', '700', SANS, w * 0.42, h * 0.11); ctx.fillText('46TH ST & 7TH AVE  ·  OPEN LATE', x + w * 0.53, y + h * 0.64);
  } else {
    // the offer: a graphics card in profile over the green lattice, the line in white and lime
    ctx.fillStyle = '#030803'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(118,185,0,.62)'; ctx.lineWidth = Math.max(2, h * 0.009);
    const step = h * 0.09; for (let u = -h; u < w + h; u += step) { ctx.beginPath(); ctx.moveTo(x + u, y); ctx.lineTo(x + u + h, y + h); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x + u + h, y); ctx.lineTo(x + u, y + h); ctx.stroke(); }
    const cw = w * 0.3, chh = h * 0.42, cx0 = x + w * 0.06, cy0 = y + h * 0.29;
    ctx.fillStyle = '#16191b'; ctx.fillRect(cx0, cy0, cw, chh); ctx.fillStyle = NV_GREEN; ctx.fillRect(cx0, cy0 + chh - h * 0.03, cw, h * 0.03); ctx.fillRect(cx0 + cw * 0.08, cy0 + chh, cw * 0.55, h * 0.04);
    for (const f of [0.28, 0.72]) { ctx.beginPath(); ctx.arc(cx0 + cw * f, cy0 + chh * 0.48, chh * 0.36, 0, 6.3); ctx.fillStyle = '#0a0c0d'; ctx.fill(); ctx.lineWidth = h * 0.012; ctx.strokeStyle = NV_GREEN; ctx.stroke(); }
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; fit(ctx, 'THE MORE YOU BUY,', 'italic 900', SANS, w * 0.52, h * 0.22); ctx.fillText('THE MORE YOU BUY,', x + w * 0.68, y + h * 0.36);
    ctx.fillStyle = NV_GREEN; fit(ctx, 'THE MORE YOU SAVE', 'italic 900', SANS, w * 0.52, h * 0.22); ctx.fillText('THE MORE YOU SAVE', x + w * 0.68, y + h * 0.62);
  }
  ctx.restore();
  return { kind: 'nvidia', brand: 'NVIDIA', rgb: [0.46, 0.73, 0.0] };
}

// ---- things the shader animates ------------------------------------------------------------------
// Eleven glyphs side by side, 0 to 9 and a colon, white on black: the shader builds a running clock or a countdown from them.
export function drawDigits(ctx, x, y, w, h) {
  ctx.save(); ctx.fillStyle = '#000'; ctx.fillRect(x, y, w, h); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = '700 ' + Math.round(h * 0.92) + 'px ' + SANS;
  '0123456789:'.split('').forEach((c, i) => ctx.fillText(c, x + (i + 0.5) * w / 11, y + h * 0.54));
  ctx.restore();
}
// The frame a clock or countdown runs in: a line above, a name below, the middle left dark for the digits.
export function drawClockFace(ctx, x, y, w, h, r, countdown) {
  const P = palette(r), brand = pickBrand(r);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  bg(ctx, x, y, w, h, countdown ? P[0] : '#06122a', countdown ? P[1] : '#020611', r);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = countdown ? P[2] : '#8fd0ff';
  const top = countdown ? r.pick(['DOORS OPEN IN', 'SALE ENDS IN', 'CURTAIN UP IN', 'NEXT DROP IN', 'KICK-OFF IN']) : r.pick(['MIDTOWN TIME', 'THE SQUARE · LIVE', 'RIGHT NOW']);
  fit(ctx, top, '900', HEAVY, w * 0.8, h * 0.15); ctx.fillText(top, x + w / 2, y + h * 0.14);
  ctx.fillStyle = countdown ? P[3] : '#ffffff'; fit(ctx, brand, '700', ROUND, w * 0.6, h * 0.13); ctx.fillText(brand, x + w / 2, y + h * 0.87);
  ctx.restore();
  return { kind: countdown ? 'countdown' : 'clock', brand, rgb: countdown ? hexRgb(P[0]) : [0.1, 0.3, 0.8] };
}
// A picture every screen in a group shows at the same moment (2 : 1; its left edge colour fills what is left over).
export function drawTakeover(ctx, x, y, w, h, i) {
  const T = [['#ff2fa0', '#ffffff', '#ffe600', 'GLIMMR', 'TONIGHT · THE WHOLE SQUARE'], ['#ffd400', '#101010', '#e4002b', 'VELORA', 'EVERYWHERE AT ONCE']][i % 2];
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = T[0]; ctx.fillRect(x, y, w, h);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = T[1]; fit(ctx, T[3], '900', HEAVY, w * 0.84, h * 0.5); ctx.fillText(T[3], x + w / 2, y + h * 0.42);
  ctx.fillStyle = T[2]; fit(ctx, T[4], '900', HEAVY, w * 0.8, h * 0.14); ctx.fillText(T[4], x + w / 2, y + h * 0.8);
  ctx.restore();
}
