// Things a character can put on or pick up at runtime, each a small mesh of its own:
//   the lead's black leather jacket (skinned to his skeleton, worn over the tank top),
//   the robber's swag sack and a stack of graphics-card boxes (rigid, carried in the left hand).
import * as THREE from 'three';
import { RB } from './build.js';
import { Atlas, css } from './atlas.js';
import { K, paintTorso, paintArm, paintSack } from './paint.js';
import { outfit, torso, arm, QUALITY } from './body.js';
import { BONE_INDEX } from '../rig.js';

// The jacket: torso and sleeves a little outside the body, a stand-up collar, open over the tank top.
export function buildJacket(spec) {
  const js = { ...spec, top: { type: 'leather', color: 0x0e0e10, trim: 0x111113, under: spec.top.color } }, o = outfit(js);
  o.ease = 0.018; o.armEase = 0.013;
  const A = new Atlas(256, 3), B = new RB(BONE_INDEX), Q = QUALITY.lead;
  A.setSpan('torso', 1.56, 0.84);
  paintTorso(A.reg('torso'), o); paintArm(A.reg('arm'), o);
  torso(B, A, js, o, Q, 0.88);
  for (const s of [1, -1]) arm(B, A, js, o, Q, s, true);
  const R = A.reg('torso');
  B.loft([1.465, 1.49, 1.515].map((y, i) => ({ c: [0, y, -0.025], rx: 0.094 + i * 0.008, rf: 0.074 + i * 0.008, rb: 0.084 + i * 0.008, e: 0.9, w: i ? { spine3: 0.5, neck: 0.5 } : { spine3: 1 } })),
    { n: 12, reg: R, col: [0.012, 0.012, 0.013], tOf: () => R.t(1.3), uOf: () => 0.03, skip: (k, i) => Math.abs(i / 12 - 0.5) < 0.09 });
  const { geometry, tris } = B.build(true);
  return { geometry, atlas: A, tris };
}

// Rigid props are built in the hand bone's own frame (origin at the wrist, character axes): side +1 left, -1 right.
export function buildSack(side = 1) {
  const A = new Atlas(64, 5), R = A.reg('extra'), B = new RB({ x: 0 });
  paintSack(R);
  const c = K(0x6a5030), w = { x: 1 }, s = side, x0 = 0.03 * s;
  const rows = [[-0.07, 0.022, 0], [-0.12, 0.03, 0], [-0.15, 0.09, 0.01], [-0.22, 0.16, 0.02], [-0.33, 0.185, 0.025], [-0.44, 0.165, 0.02], [-0.5, 0.09, 0.01]];
  B.loft(rows.map(([y, r, dz], i) => ({ c: [x0 + s * r * 0.15, y, dz], rx: r * 0.82, rf: r, rb: r * 0.95 + (i === 3 ? 0.01 : 0), e: 0.92, w })),
    { n: 8, reg: R, col: c, tOf: (p) => Math.min(1, Math.max(0, (-0.07 - p[1]) / 0.43)), capA: {}, capB: {} });
  B.loft([{ c: [x0, -0.125, 0], rx: 0.036, rf: 0.036, rb: 0.036, w }, { c: [x0, -0.105, 0], rx: 0.034, rf: 0.034, rb: 0.034, w }], { n: 6, reg: R, col: mul(c, 0.5), tOf: () => 0.02 });
  const { geometry, tris } = B.build(false);
  return { geometry, atlas: A, tris };
}
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// Three boxes of graphics cards (an invented model), tied in a bundle and carried by the string.
export function buildGpuBoxes(side = 1) {
  const N = 128, cv = document.createElement('canvas'); cv.width = cv.height = N; const g = cv.getContext('2d');
  // the big face of a box (top half of the canvas): black, a bright green slash, the product name, a chip
  g.fillStyle = '#0b0c0d'; g.fillRect(0, 0, N, N);
  g.fillStyle = '#76b900'; g.beginPath(); g.moveTo(0, 46); g.lineTo(N, 12); g.lineTo(N, 22); g.lineTo(0, 56); g.fill();
  g.fillStyle = '#e8e8e8'; g.font = 'bold 15px Helvetica, Arial, sans-serif'; g.textAlign = 'left'; g.fillText('GFX 9090', 6, 20);
  g.font = 'bold 7px Helvetica, Arial, sans-serif'; g.fillStyle = '#76b900'; g.fillText('ULTRA  32 GB', 7, 30);
  g.fillStyle = '#2b2d30'; g.fillRect(72, 30, 44, 26); g.fillStyle = '#4a4d52'; g.fillRect(76, 34, 36, 18); for (let i = 0; i < 6; i++) { g.fillStyle = '#1a1b1d'; g.fillRect(80 + i * 5, 36, 3, 14); }
  g.fillStyle = '#5a5d62'; g.fillRect(0, 62, N, 2);
  // the edges (bottom half): black with a green band
  g.fillStyle = '#101112'; g.fillRect(0, 64, N, 64); g.fillStyle = '#76b900'; g.fillRect(0, 88, N, 6); g.fillStyle = '#d8d8d8'; g.font = 'bold 9px Helvetica, Arial, sans-serif'; g.fillText('GFX 9090', 8, 110);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = 4; tex.userData.texSize = N;
  const B = new RB({ x: 0 }), w = { x: 1 }, s = side, sx = 0.085, sy = 0.25, sz = 0.36;
  const cartonRanges = [];
  for (let i = 0; i < 3; i++) {
    const start = B.I.length;
    const cx = s * (0.03 + sx * (i + 0.5) - 0.02), cy = -0.08 - sy / 2 - 0.02 + (i === 1 ? 0.012 : 0), cz = (i - 1) * 0.012;
    // the big faces show the label (upper half of the canvas, read left to right from outside); the edges the band
    B.box([cx, cy, cz], [sx * 0.97, sy, sz], { w, col: [0.02, 0.025, 0.02], uv: (p, n) => {
      const u = Math.min(0.995, Math.max(0.005, (p[2] - cz) / sz + 0.5));
      if (Math.abs(n[0]) > 0.5) return [n[0] > 0 ? 1 - u : u, 0.505 + 0.49 * ((p[1] - cy) / sy + 0.5)];
      if (Math.abs(n[2]) > 0.5) return [Math.min(0.995, Math.max(0.005, 0.5 - (p[1] - cy) / sy)), 0.08 + 0.36 * ((p[0] - cx) / sx * s + 0.5)];   // the ends: the green band and the name, running down
      return [u, 0.42];
    } });
    cartonRanges.push({ start, count: B.I.length - start });
  }
  for (const z of [-0.09, 0.09]) B.box([s * 0.16, -0.1, z], [0.27, 0.006, 0.008], { w, col: [0.6, 0.55, 0.4], uv: [0.05, 0.3] });
  B.box([s * 0.04, -0.07, 0], [0.012, 0.06, 0.012], { w, col: [0.6, 0.55, 0.4], uv: [0.05, 0.3] });
  const { geometry, tris } = B.build(false);
  geometry.userData.cartonRanges = cartonRanges;
  return { geometry, texture: tex, tris };
}
export { css };
