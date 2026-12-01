// Canvas atlas for cast-iron street hardware: manhole covers, storm grates, utility covers,
// tree grates and the tactile paving on kerb ramps. Drawn twice from the same shapes: colour and
// height; the height is turned into a normal map so the relief catches the lamps.
import * as THREE from 'three';

const W = 2048, C = 512;
const rect = (x, y, w, h) => [x / W, 1 - (y + h) / W, (x + w) / W, 1 - y / W];

function hash(i) { let h = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// Fallen leaves, 4 x 4 variants with alpha: wet, flattened, mostly yellow-brown.
export function makeLeafAtlas() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'); g.clearRect(0, 0, S, S);
  const cols = ['#8a6a1c', '#6e4a16', '#4a3112', '#9a7d24', '#5d5a1e', '#3b2a14', '#7b5318', '#a08a3a'];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const k = j * 4 + i, cx = i * 128 + 64, cy = j * 128 + 64, L = 44 + hash(k * 7) * 12, W = 16 + hash(k * 7 + 1) * 14;
    g.save(); g.translate(cx, cy); g.rotate(hash(k * 7 + 2) * 6.28);
    g.fillStyle = cols[k % cols.length];
    g.beginPath(); g.moveTo(-L, 0);
    if (k % 3 === 0) { // lobed
      for (let t = 0; t <= 8; t++) { const a = t / 8, x = -L + 2 * L * a, w = Math.sin(a * Math.PI) * W * (t & 1 ? 1.25 : 0.7); g.lineTo(x, -w); }
      for (let t = 8; t >= 0; t--) { const a = t / 8, x = -L + 2 * L * a, w = Math.sin(a * Math.PI) * W * (t & 1 ? 1.25 : 0.7); g.lineTo(x, w); }
    } else { g.bezierCurveTo(-L * 0.5, -W * 1.5, L * 0.5, -W * 1.2, L, 0); g.bezierCurveTo(L * 0.5, W * 1.2, -L * 0.5, W * 1.5, -L, 0); }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(30,20,8,0.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-L - 8, 0); g.lineTo(L * 0.9, 0); g.stroke();
    g.lineWidth = 1; for (let v = -2; v <= 2; v++) { g.beginPath(); g.moveTo(v * L * 0.3, 0); g.lineTo(v * L * 0.3 + L * 0.2, -W * 0.7); g.moveTo(v * L * 0.3, 0); g.lineTo(v * L * 0.3 + L * 0.2, W * 0.7); g.stroke(); }
    g.globalCompositeOperation = 'source-atop';
    for (let s = 0; s < 14; s++) { g.fillStyle = `rgba(20,14,6,${0.15 + hash(k * 31 + s) * 0.3})`; g.beginPath(); g.arc((hash(k * 13 + s) - 0.5) * 2 * L, (hash(k * 17 + s) - 0.5) * 2 * W, 2 + hash(k + s) * 7, 0, 6.28); g.fill(); }
    g.restore();
  }
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4;
  return { map };
}

export function makeIronAtlas() {
  const col = document.createElement('canvas'), hgt = document.createElement('canvas');
  col.width = col.height = hgt.width = hgt.height = W;
  const a = col.getContext('2d'), h = hgt.getContext('2d');
  a.fillStyle = '#1c1b1a'; a.fillRect(0, 0, W, W); h.fillStyle = '#000'; h.fillRect(0, 0, W, W);
  const uv = {};
  // draw the same path on both canvases: colour `c` and height level `lv` (0..255)
  const both = (c, lv, fn, stroke = 0) => {
    for (const [g, style] of [[a, c], [h, `rgb(${lv},${lv},${lv})`]]) {
      g.beginPath(); fn(g);
      if (stroke) { g.strokeStyle = style; g.lineWidth = stroke; g.stroke(); } else { g.fillStyle = style; g.fill(); }
    }
  };
  const IRON = '#2c2a28', HI = '#45423e', LO = '#121110', RUST = '#3d2a1e';
  const speckle = (x, y, w, hh, n, seed) => {
    for (let i = 0; i < n; i++) {
      const px = x + hash(seed + i * 3) * w, py = y + hash(seed + i * 3 + 1) * hh, r = 1 + hash(seed + i * 3 + 2) * 5;
      a.fillStyle = hash(seed + i) > 0.55 ? 'rgba(88,52,30,0.22)' : 'rgba(0,0,0,0.25)';
      a.beginPath(); a.arc(px, py, r, 0, Math.PI * 2); a.fill();
    }
  };
  const label = (txt, cx, cy, r, size) => {
    // text on a circle, raised
    for (const [g, style] of [[a, HI], [h, 'rgb(215,215,215)']]) {
      g.save(); g.translate(cx, cy); g.fillStyle = style; g.font = `700 ${size}px 'Helvetica Neue', Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const step = (size * 0.74) / r; g.rotate(-step * (txt.length - 1) / 2);
      for (const ch of txt) { g.save(); g.translate(0, -r); g.fillText(ch, 0, 0); g.restore(); g.rotate(step); }
      g.restore();
    }
  };

  // ---- manhole covers (two patterns) ----------------------------------------------------------
  const manhole = (ox, oy, kind, word) => {
    const cx = ox + C / 2, cy = oy + C / 2, Rf = C / 2 - 4, Rc = Rf * 0.84;
    both('#262524', 120, (g) => g.arc(cx, cy, Rf, 0, Math.PI * 2));                     // frame
    both(LO, 10, (g) => g.arc(cx, cy, Rc + 5, 0, Math.PI * 2));                          // gap
    both(IRON, 110, (g) => g.arc(cx, cy, Rc, 0, Math.PI * 2));                           // cover
    both(HI, 215, (g) => g.arc(cx, cy, Rc - 9, 0, Math.PI * 2), 10);                     // rim bead
    both(HI, 215, (g) => g.arc(cx, cy, Rc * 0.62, 0, Math.PI * 2), 8);
    if (kind === 0) {
      // waffle of raised squares inside the inner ring
      for (let j = -6; j <= 6; j++) for (let i = -6; i <= 6; i++) {
        const px = cx + i * 22, py = cy + j * 22; if (Math.hypot(px - cx, py - cy) > Rc * 0.62 - 16) continue;
        both(HI, 215, (g) => g.rect(px - 8, py - 8, 16, 16));
      }
      for (let k = 0; k < 24; k++) { const t = k / 24 * Math.PI * 2; if (Math.abs(Math.sin(t)) > 0.86) continue; both(HI, 215, (g) => { g.moveTo(cx + Math.cos(t) * Rc * 0.66, cy + Math.sin(t) * Rc * 0.66); g.lineTo(cx + Math.cos(t) * (Rc - 16), cy + Math.sin(t) * (Rc - 16)); }, 9); }
    } else {
      // concentric rings of short dashes
      for (let rr = 1; rr <= 4; rr++) { const r = Rc * 0.62 * rr / 4.6, n = 6 + rr * 6; for (let k = 0; k < n; k++) { const t0 = k / n * Math.PI * 2, t1 = t0 + Math.PI * 2 / n * 0.62; both(HI, 215, (g) => g.arc(cx, cy, r, t0, t1), 11); } }
      for (let k = 0; k < 16; k++) { const t = k / 16 * Math.PI * 2 + 0.2; if (Math.abs(Math.sin(t)) > 0.8) continue; both(HI, 215, (g) => { g.moveTo(cx + Math.cos(t) * Rc * 0.67, cy + Math.sin(t) * Rc * 0.67); g.lineTo(cx + Math.cos(t) * (Rc - 16), cy + Math.sin(t) * (Rc - 16)); }, 14); }
    }
    label(word, cx, cy, Rc * 0.79, 38);
    for (const [g, s] of [[a, HI], [h, 'rgb(215,215,215)']]) { g.save(); g.translate(cx, cy); g.rotate(Math.PI); g.fillStyle = s; g.font = "700 30px 'Helvetica Neue', Arial"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.restore(); }
    label('CITY WORKS', cx, cy + 0, -Rc * 0.79, 30);
    for (const sgn of [-1, 1]) both(LO, 0, (g) => g.arc(cx + sgn * Rc * 0.74, cy, 9, 0, Math.PI * 2));   // pick holes
    speckle(ox, oy, C, C, 260, ox * 7 + oy);
    // dirt packed in the gap and around the frame
    a.strokeStyle = 'rgba(52,40,28,0.5)'; a.lineWidth = 6; a.beginPath(); a.arc(cx, cy, Rc + 5, 0.4, 3.9); a.stroke();
  };
  manhole(0, 0, 0, 'SEWER'); uv.manhole_a = rect(0, 0, C, C);
  manhole(C, 0, 1, 'WATER'); uv.manhole_b = rect(C, 0, C, C);

  // ---- storm grate: 0.9 x 0.5 m, bars across ---------------------------------------------------
  {
    const ox = 2 * C, oy = 0, w = C, hh = 284;
    both('#252423', 130, (g) => g.rect(ox, oy, w, hh));
    both(LO, 0, (g) => g.rect(ox + 18, oy + 18, w - 36, hh - 36));
    for (let i = 0; i < 13; i++) both(IRON, 190, (g) => g.rect(ox + 26 + i * 36, oy + 18, 20, hh - 36));
    for (const yy of [oy + hh / 2 - 6, oy + 60, oy + hh - 72]) both(IRON, 170, (g) => g.rect(ox + 18, yy, w - 36, 12));
    // leaves and silt caught in the slots
    for (let i = 0; i < 40; i++) { a.fillStyle = hash(i * 5 + 3) > 0.5 ? 'rgba(70,52,30,0.55)' : 'rgba(40,36,30,0.6)'; a.beginPath(); a.ellipse(ox + 30 + hash(i) * (w - 60), oy + 30 + hash(i + 99) * (hh - 60) * (0.4 + 0.6 * hash(i + 7)), 5 + hash(i + 31) * 12, 3 + hash(i + 17) * 5, hash(i + 5) * 3, 0, Math.PI * 2); a.fill(); }
    speckle(ox, oy, w, hh, 120, 77);
    uv.grate = rect(ox, oy, w, hh);
  }
  // ---- small rectangular utility cover (checker plate), 0.36 x 0.5 ------------------------------
  {
    const ox = 2 * C, oy = 300, w = 152, hh = 208;
    both('#2a2927', 120, (g) => g.rect(ox, oy, w, hh)); both(LO, 20, (g) => g.rect(ox + 8, oy + 8, w - 16, hh - 16)); both(IRON, 120, (g) => g.rect(ox + 12, oy + 12, w - 24, hh - 24));
    for (let j = 0; j < 9; j++) for (let i = 0; i < 6; i++) { const px = ox + 24 + i * 21, py = oy + 22 + j * 21, d = (i + j) & 1; both(HI, 215, (g) => { g.ellipse(px, py, d ? 7 : 2.6, d ? 2.6 : 7, 0.78, 0, Math.PI * 2); }); }
    for (const [g, s] of [[a, HI], [h, 'rgb(225,225,225)']]) { g.fillStyle = IRON; if (g === h) g.fillStyle = 'rgb(120,120,120)'; g.fillRect(ox + 36, oy + 86, 80, 34); g.fillStyle = s; g.font = "700 26px 'Helvetica Neue', Arial"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('GAS', ox + w / 2, oy + 104); }
    speckle(ox, oy, w, hh, 40, 5);
    uv.cover_small = rect(ox, oy, w, hh);
  }
  // ---- round valve cap, 0.22 m ------------------------------------------------------------------
  {
    const ox = 2 * C + 168, oy = 300, s = 160, cx = ox + s / 2, cy = oy + s / 2;
    both('#262524', 120, (g) => g.arc(cx, cy, s / 2 - 2, 0, Math.PI * 2)); both(LO, 10, (g) => g.arc(cx, cy, s / 2 - 16, 0, Math.PI * 2)); both(IRON, 130, (g) => g.arc(cx, cy, s / 2 - 20, 0, Math.PI * 2));
    for (const [g, st] of [[a, HI], [h, 'rgb(225,225,225)']]) { g.fillStyle = st; g.font = "700 40px 'Helvetica Neue', Arial"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('W', cx, cy + 2); }
    speckle(ox, oy, s, s, 30, 9);
    uv.valve = rect(ox, oy, s, s);
  }
  // ---- telecom / electric vault: two leaves, 1.2 x 0.75 ------------------------------------------
  {
    const ox = 3 * C, oy = 0, w = C, hh = 320;
    both('#2b2a28', 130, (g) => g.rect(ox, oy, w, hh)); both(LO, 10, (g) => g.rect(ox + 10, oy + 10, w - 20, hh - 20));
    for (const lx of [ox + 14, ox + w / 2 + 3]) {
      both(IRON, 120, (g) => g.rect(lx, oy + 14, w / 2 - 17, hh - 28));
      for (let j = 0; j < 14; j++) for (let i = 0; i < 11; i++) { const px = lx + 14 + i * 21, py = oy + 28 + j * 20.5, d = (i + j) & 1; both(HI, 210, (g) => g.ellipse(px, py, d ? 7 : 2.6, d ? 2.6 : 7, 0.78, 0, Math.PI * 2)); }
      both(LO, 0, (g) => g.rect(lx + w / 4 - 30, oy + hh - 46, 44, 12));
    }
    for (const [g, s] of [[a, HI], [h, 'rgb(225,225,225)']]) { g.fillStyle = g === h ? 'rgb(120,120,120)' : IRON; g.fillRect(ox + 60, oy + 130, 130, 44); g.fillStyle = s; g.font = "700 30px 'Helvetica Neue', Arial"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('ELECTRIC', ox + 125, oy + 153); }
    speckle(ox, oy, w, hh, 160, 41);
    uv.vault = rect(ox, oy, w, hh);
  }
  // ---- tree grate: square, radial slots, hole in the middle ---------------------------------------
  {
    const ox = 0, oy = C, s = 2 * C, cx = ox + s / 2, cy = oy + s / 2;
    both('#262422', 125, (g) => g.rect(ox, oy, s, s));
    both(LO, 8, (g) => { g.moveTo(cx - 6, oy); g.lineTo(cx + 6, oy); g.lineTo(cx + 6, oy + s); g.lineTo(cx - 6, oy + s); });   // the two halves' seam
    for (let ring = 0; ring < 4; ring++) {
      const r0 = 250 + ring * 62, r1 = r0 + 44, n = 28 + ring * 10;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n * Math.PI * 2, c = Math.cos(t), sn = Math.sin(t);
        const m = Math.max(Math.abs(c), Math.abs(sn)), lim = (s / 2 - 34) / m;     // stay inside the square
        if (r0 > lim) continue;
        both(LO, 0, (g) => { g.moveTo(cx + c * r0, cy + sn * r0); g.lineTo(cx + c * Math.min(r1, lim), cy + sn * Math.min(r1, lim)); }, 15);
      }
    }
    both(HI, 200, (g) => g.arc(cx, cy, 226, 0, Math.PI * 2), 12);
    both(HI, 190, (g) => g.rect(ox + 10, oy + 10, s - 20, s - 20), 12);
    speckle(ox, oy, s, s, 700, 13);
    for (let i = 0; i < 90; i++) { a.fillStyle = hash(i * 3 + 500) > 0.5 ? 'rgba(84,60,30,0.5)' : 'rgba(52,44,30,0.55)'; a.beginPath(); a.ellipse(ox + hash(i + 600) * s, oy + hash(i + 700) * s, 6 + hash(i + 800) * 12, 3 + hash(i + 900) * 5, hash(i) * 3, 0, Math.PI * 2); a.fill(); }
    uv.tree_grate = rect(ox, oy, s, s);
  }
  // ---- tactile paving: truncated domes, weathered safety yellow ----------------------------------
  {
    const ox = 2 * C, oy = C, w = 2 * C, hh = 410;
    const base = '#8f7422', dome = '#a98a2c';
    for (const [g, st] of [[a, base], [h, 'rgb(70,70,70)']]) { g.fillStyle = st; g.fillRect(ox, oy, w, hh); }
    for (let j = 0; j < 10; j++) for (let i = 0; i < 25; i++) {
      const px = ox + 20.5 + i * 41, py = oy + 20.5 + j * 41;
      for (const [g, st] of [[a, dome], [h, null]]) {
        if (g === h) { const rg = g.createRadialGradient(px, py, 3, px, py, 14); rg.addColorStop(0, 'rgb(235,235,235)'); rg.addColorStop(0.6, 'rgb(225,225,225)'); rg.addColorStop(1, 'rgb(70,70,70)'); g.fillStyle = rg; } else g.fillStyle = st;
        g.beginPath(); g.arc(px, py, 14, 0, Math.PI * 2); g.fill();
      }
    }
    // worn, dirty, scuffed
    for (let i = 0; i < 260; i++) { a.fillStyle = `rgba(${30 + hash(i) * 30 | 0},${28 + hash(i + 1) * 20 | 0},${22},${0.12 + hash(i + 2) * 0.3})`; a.beginPath(); a.ellipse(ox + hash(i + 10) * w, oy + hash(i + 20) * hh, 8 + hash(i + 30) * 46, 4 + hash(i + 40) * 16, hash(i + 50) * 3, 0, Math.PI * 2); a.fill(); }
    a.fillStyle = 'rgba(20,18,14,0.35)'; for (let k = 1; k < 4; k++) a.fillRect(ox + k * w / 4 - 2, oy, 4, hh);
    for (const g of [h]) { g.fillStyle = 'rgb(20,20,20)'; for (let k = 1; k < 4; k++) g.fillRect(ox + k * w / 4 - 2, oy, 4, hh); }
    uv.tactile = rect(ox, oy, w, hh);
  }

  // ---- normal map from the height canvas ----------------------------------------------------------
  const src = h.getImageData(0, 0, W, W).data;
  const nrm = document.createElement('canvas'); nrm.width = nrm.height = W;
  const ng = nrm.getContext('2d'), out = ng.createImageData(W, W), o = out.data;
  const H = (x, y) => src[((y < 0 ? 0 : y >= W ? W - 1 : y) * W + (x < 0 ? 0 : x >= W ? W - 1 : x)) * 4];
  const K = 0.02;
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * K, dy = (H(x, y + 1) - H(x, y - 1)) * K;
    const l = 1 / Math.sqrt(dx * dx + dy * dy + 1), i = (y * W + x) * 4;
    o[i] = (-dx * l * 0.5 + 0.5) * 255; o[i + 1] = (dy * l * 0.5 + 0.5) * 255; o[i + 2] = (l * 0.5 + 0.5) * 255; o[i + 3] = 255;
  }
  ng.putImageData(out, 0, 0);

  const map = new THREE.CanvasTexture(col); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
  const normalMap = new THREE.CanvasTexture(nrm); normalMap.anisotropy = 8;
  return { map, normalMap, uv };
}
