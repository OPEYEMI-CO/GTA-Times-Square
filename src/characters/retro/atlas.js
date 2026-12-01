// The painted texture of one character: a small square canvas (64 to 256 px) cut into regions, one per body part.
// Geometry maps into a region by angle round the part (u: 0.5 is the front, 0 / 1 the back seam) and by height
// in the rest pose (t: 0 at the region's top world height, 1 at its bottom), so the painter works in the same
// terms as the modeller: "a seam down the side", "a belt at 1.0 m". Everything a model would carry in normal
// maps and lighting on a modern character (folds, pockets, seams, the shade under the chin) is painted here.
import * as THREE from 'three';

// Region rectangles as fractions of the canvas (x right, y down), and the world height range each one spans.
const LAYOUT = {
  head: [0, 0, 0.5, 0.5], torso: [0.5, 0, 1, 0.5], arm: [0, 0.5, 0.1875, 1], leg: [0.1875, 0.5, 0.375, 1],
  hand: [0.375, 0.5, 0.5, 0.625], shoe: [0.375, 0.625, 0.5, 0.75], hair: [0.5, 0.5, 0.75, 0.75], hat: [0.75, 0.5, 1, 0.75],
  extra: [0.375, 0.75, 0.75, 1], sw: [0.75, 0.75, 1, 1],
};
const SPAN = { head: [1.875, 1.44], torso: [1.56, 0.84], arm: [1.5, 0.87], leg: [0.98, 0.04], hand: [0, 1], shoe: [-0.1, 0.2], hair: [1.9, 1.3], hat: [1.96, 1.62], extra: [0, 1] };

const _c = new THREE.Color();
// a colour for the canvas: hex or [r, g, b] in linear light, times k, as a CSS string in sRGB
export function css(c, k = 1, a = 1) {
  if (Array.isArray(c)) _c.setRGB(c[0], c[1], c[2]); else _c.set(c);
  _c.multiplyScalar(k); _c.r = Math.min(1, _c.r); _c.g = Math.min(1, _c.g); _c.b = Math.min(1, _c.b);
  _c.convertLinearToSRGB();
  return `rgba(${Math.round(_c.r * 255)},${Math.round(_c.g * 255)},${Math.round(_c.b * 255)},${a})`;
}
export const lin = (hex) => { _c.set(hex); return [_c.r, _c.g, _c.b]; };
const hsh = (i, k) => { let n = (Math.imul(i + 7, 374761393) + Math.imul(k + 13, 668265263)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };

export class Region {
  constructor(atlas, name, rect, span) {
    this.A = atlas; this.g = atlas.g; this.name = name; const N = atlas.size;
    this.x0 = rect[0] * N; this.y0 = rect[1] * N; this.w = (rect[2] - rect[0]) * N; this.h = (rect[3] - rect[1]) * N;
    this.top = span[0]; this.bot = span[1];
  }
  // world height (or any coordinate along the region's axis) -> t in 0..1
  t(y) { return Math.min(1, Math.max(0, (this.top - y) / (this.top - this.bot))); }
  // (u, t) -> texture coordinates (three.js: v up, the canvas is flipped on upload)
  // (kept a texel inside the region's edges, so neither filtering nor the crisp-texel step ever reaches a neighbour)
  uv(u, t) { const N = this.A.size; return [(this.x0 + 1 + u * (this.w - 2)) / N, 1 - (this.y0 + 1 + t * (this.h - 2)) / N]; }
  // canvas pixels for (u, world y)
  X(u) { return this.x0 + 1 + u * (this.w - 2); }
  Y(y) { return this.y0 + 1 + this.t(y) * (this.h - 2); }
  // ---- painting, in (u, world y) ----
  fill(c) { const g = this.g; g.fillStyle = css(c); g.fillRect(this.x0 - 1, this.y0 - 1, this.w + 2, this.h + 2); }
  rect(u0, u1, yA, yB, c, k = 1, a = 1) { const g = this.g; g.fillStyle = css(c, k, a); const x = this.X(u0), y = Math.min(this.Y(yA), this.Y(yB)); g.fillRect(x, y, this.X(u1) - x, Math.max(1, Math.abs(this.Y(yB) - this.Y(yA)))); }
  // the same rectangle repeated round the part: once on each side of the front (u and 1 - u)
  rect2(u0, u1, yA, yB, c, k = 1, a = 1) { this.rect(u0, u1, yA, yB, c, k, a); this.rect(1 - u1, 1 - u0, yA, yB, c, k, a); }
  line(pts, c, w = 1, k = 1, a = 1) { const g = this.g; g.strokeStyle = css(c, k, a); g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); pts.forEach(([u, y], i) => (i ? g.lineTo(this.X(u), this.Y(y)) : g.moveTo(this.X(u), this.Y(y)))); g.stroke(); }
  poly(pts, c, k = 1, a = 1) { const g = this.g; g.fillStyle = css(c, k, a); g.beginPath(); pts.forEach(([u, y], i) => (i ? g.lineTo(this.X(u), this.Y(y)) : g.moveTo(this.X(u), this.Y(y)))); g.closePath(); g.fill(); }
  dot(u, y, r, c, k = 1, a = 1) { const g = this.g; g.fillStyle = css(c, k, a); g.beginPath(); g.ellipse(this.X(u), this.Y(y), Math.max(0.5, r * this.w), Math.max(0.5, r * this.w), 0, 0, 7); g.fill(); }
  ell(u, y, ru, ry, c, k = 1, a = 1) { const g = this.g; g.fillStyle = css(c, k, a); g.beginPath(); g.ellipse(this.X(u), this.Y(y), Math.max(0.5, ru * this.w), Math.max(0.5, Math.abs(this.Y(y + ry) - this.Y(y))), 0, 0, 7); g.fill(); }
  // a vertical gradient of darkness over a height band (baked shade): alpha a0 at yA to a1 at yB
  shade(yA, yB, a0, a1, c = 0x000000) { const g = this.g, ya = this.Y(yA), yb = this.Y(yB), gr = g.createLinearGradient(0, ya, 0, yb); gr.addColorStop(0, css(c, 1, a0)); gr.addColorStop(1, css(c, 1, a1)); g.fillStyle = gr; g.fillRect(this.x0, Math.min(ya, yb), this.w, Math.abs(yb - ya)); }
  // darken the sides (u near 0.25 and 0.75 face away from a viewer in front) and the back a little: baked form shading
  sides(a = 0.18) { const g = this.g, gr = g.createLinearGradient(this.x0, 0, this.x0 + this.w, 0); for (const [u, k] of [[0, 0.8], [0.18, 0.5], [0.3, 0.15], [0.5, 0], [0.7, 0.15], [0.82, 0.5], [1, 0.8]]) gr.addColorStop(u, `rgba(0,0,0,${(a * k).toFixed(3)})`); g.fillStyle = gr; g.fillRect(this.x0, this.y0, this.w, this.h); }
  // pixel noise: the grain of cloth, the pores of a painted skin (seeded, so every load is the same)
  grain(c, amt = 0.06, seed = 1, dens = 0.5) {
    const g = this.g, n = Math.round(this.w * this.h * dens);
    for (let i = 0; i < n; i++) { const r = hsh(i, seed); g.fillStyle = r < 0.5 ? `rgba(0,0,0,${(amt * (0.5 + r)).toFixed(3)})` : `rgba(255,255,255,${(amt * 0.6 * r).toFixed(3)})`; g.fillRect(this.x0 + Math.floor(hsh(i, seed + 1) * this.w), this.y0 + Math.floor(hsh(i, seed + 2) * this.h), 1, 1); }
  }
  // fold strokes: short dark slanted lines with a light edge above, where cloth bunches (elbows, knees, the waist, the crotch)
  folds(u, y, n, len, c, k = 0.6, slope = 0.3, spread = 0.06, seed = 3) {
    for (let i = 0; i < n; i++) {
      const du = (hsh(i, seed) - 0.5) * spread * 2, dy = (hsh(i, seed + 5) - 0.5) * len * 0.8, s = slope * (hsh(i, seed + 9) < 0.5 ? 1 : -1), l = len * (0.5 + 0.5 * hsh(i, seed + 2));
      this.line([[u + du - l * 0.5, y + dy - s * l * 0.5], [u + du + l * 0.5, y + dy + s * l * 0.5]], c, 1, k, 0.85);
      this.line([[u + du - l * 0.4, y + dy - s * l * 0.4 + 0.006], [u + du + l * 0.4, y + dy + s * l * 0.4 + 0.006]], c, 1, 1.35, 0.5);
    }
  }
}

export class Atlas {
  constructor(size = 128, seed = 1) {
    this.size = size; this.seed = seed;
    const cv = this.canvas = document.createElement('canvas'); cv.width = cv.height = size;
    this.g = cv.getContext('2d'); this.g.imageSmoothingEnabled = false;
    this.R = {}; for (const k in LAYOUT) if (SPAN[k]) this.R[k] = new Region(this, k, LAYOUT[k], SPAN[k]);
    this.swN = 0; this.swCache = new Map();
    this.g.fillStyle = '#7f7f7f'; this.g.fillRect(0, 0, size, size);
  }
  reg(name) { return this.R[name]; }
  setSpan(name, top, bot) { this.R[name].top = top; this.R[name].bot = bot; }
  // a flat swatch of one colour (props, buckles, glasses): its texture coordinate (the middle of an 8 x 8 cell)
  swatch(c, k = 1) {
    const key = (Array.isArray(c) ? c.join(',') : c) + '_' + k; if (this.swCache.has(key)) return this.swCache.get(key);
    const N = this.size, r = LAYOUT.sw, cw = (r[2] - r[0]) * N / 8, i = this.swN++ % 64, x = r[0] * N + (i % 8) * cw, y = r[1] * N + Math.floor(i / 8) * cw;
    this.g.fillStyle = css(c, k); this.g.fillRect(x, y, cw, cw);
    const uv = [(x + cw / 2) / N, 1 - (y + cw / 2) / N]; this.swCache.set(key, uv); return uv;
  }
  texture() {
    const t = new THREE.CanvasTexture(this.canvas); t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.userData.texSize = this.size;
    return t;
  }
}
