// Pooled impact decals: bullet holes in concrete and asphalt, bright pings in metal, cracked
// stars in glass. One instanced draw call; a ring buffer overwrites the oldest; the fade-out is
// computed from time in the shader, so the buffer is only touched when a decal is added.
import * as THREE from 'three';
import { GLSL_LIGHTS, GLSL_FOG_V, quadGeometry } from './shared.js';

const TILE = 256, COLS = 4, ROWS = 2;
export const DECAL = { CONCRETE: 0, ASPHALT: 2, METAL: 4, GLASS: 6 };   // first tile of each pair

function drawAtlas(rng) {
  const cv = document.createElement('canvas'); cv.width = TILE * COLS; cv.height = TILE * ROWS;
  const g = cv.getContext('2d');
  const R = TILE / 2;
  const poly = (cx, cy, n, r0, r1, jag = 1) => {
    g.beginPath();
    const a0 = rng() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i + (rng() - 0.5) * 0.7 * jag) / n * Math.PI * 2, r = r0 + (r1 - r0) * rng();
      const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; if (i) g.lineTo(x, y); else g.moveTo(x, y);
    }
    g.closePath();
  };
  const rgba = (r, gg, b, a) => `rgba(${r | 0},${gg | 0},${b | 0},${a})`;
  const tileOrigin = (i) => [(i % COLS) * TILE + R, Math.floor(i / COLS) * TILE + R];

  // concrete: a pale spalled crater with a dark pit
  for (let v = 0; v < 2; v++) {
    const [cx, cy] = tileOrigin(DECAL.CONCRETE + v);
    g.save(); g.beginPath(); g.rect(cx - R, cy - R, TILE, TILE); g.clip();
    for (let i = 0; i < 90; i++) {           // dust thrown onto the surface around it
      const a = rng() * 6.28, r = R * (0.3 + 0.62 * Math.pow(rng(), 0.7));
      g.fillStyle = rgba(165, 158, 146, 0.10 + 0.25 * rng()); g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 0.8 + 2.6 * rng(), 0, 6.28); g.fill();
    }
    g.filter = 'blur(3px)'; poly(cx, cy, 15, R * 0.5, R * 0.8); g.fillStyle = rgba(150, 144, 133, 0.5); g.fill(); g.filter = 'none';
    poly(cx, cy, 17, R * 0.38, R * 0.7); g.fillStyle = rgba(158, 151, 139, 0.95); g.fill();
    poly(cx, cy, 13, R * 0.24, R * 0.46); g.fillStyle = rgba(118, 112, 103, 0.95); g.fill();
    for (let i = 0; i < 9; i++) {            // facets that catch the light
      const a = rng() * 6.28, r = R * (0.3 + 0.3 * rng()); poly(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4, 3, 11 + 8 * rng());
      g.fillStyle = rng() < 0.6 ? rgba(196, 189, 176, 0.75) : rgba(84, 80, 74, 0.7); g.fill();
    }
    poly(cx, cy, 10, R * 0.13, R * 0.24); g.fillStyle = rgba(62, 58, 54, 1); g.fill();
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.17);
    gr.addColorStop(0, rgba(6, 6, 6, 1)); gr.addColorStop(0.7, rgba(14, 13, 12, 1)); gr.addColorStop(1, rgba(40, 38, 35, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.17, 0, 6.28); g.fill();
    g.strokeStyle = rgba(28, 26, 24, 0.6); g.lineWidth = 1.3;
    for (let i = 0; i < 5; i++) {            // hairline cracks running out of the crater
      let a = rng() * 6.28, r = R * 0.3, x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
      g.beginPath(); g.moveTo(x, y);
      for (let s = 0; s < 4; s++) { a += (rng() - 0.5) * 0.7; r = R * (0.1 + 0.1 * rng()); x += Math.cos(a) * r; y += Math.sin(a) * r; g.lineTo(x, y); }
      g.stroke();
    }
    g.restore();
  }
  // asphalt: a small dark chip with pale stone showing
  for (let v = 0; v < 2; v++) {
    const [cx, cy] = tileOrigin(DECAL.ASPHALT + v);
    g.save(); g.beginPath(); g.rect(cx - R, cy - R, TILE, TILE); g.clip();
    g.filter = 'blur(4px)'; poly(cx, cy, 14, R * 0.4, R * 0.72); g.fillStyle = rgba(92, 88, 82, 0.55); g.fill(); g.filter = 'none';
    poly(cx, cy, 15, R * 0.28, R * 0.56); g.fillStyle = rgba(74, 70, 65, 0.95); g.fill();
    for (let i = 0; i < 46; i++) {
      const a = rng() * 6.28, r = R * 0.62 * Math.sqrt(rng()), s = 1.5 + 4 * rng();
      poly(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 5, s * 0.6, s); g.fillStyle = rng() < 0.55 ? rgba(150, 144, 132, 0.85) : rgba(40, 38, 36, 0.85); g.fill();
    }
    poly(cx, cy, 9, R * 0.1, R * 0.2); g.fillStyle = rgba(8, 8, 8, 1); g.fill();
    g.restore();
  }
  // metal: bare bright crater, dark centre, flaked paint around it
  for (let v = 0; v < 2; v++) {
    const [cx, cy] = tileOrigin(DECAL.METAL + v);
    g.save(); g.beginPath(); g.rect(cx - R, cy - R, TILE, TILE); g.clip();
    // paint knocked off in flakes: grey primer showing in a ragged patch, a few loose flakes beyond it
    g.filter = 'blur(1.5px)'; poly(cx, cy, 22, R * 0.5, R * 0.86); g.fillStyle = rgba(16, 15, 15, 0.45); g.fill(); g.filter = 'none';
    poly(cx, cy, 26, R * 0.44, R * 0.8); g.fillStyle = rgba(128, 126, 120, 1); g.fill();
    for (let i = 0; i < 12; i++) {
      const a = rng() * 6.28, r = R * (0.62 + 0.3 * rng()); poly(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 5, 2, 5 + 7 * rng());
      g.fillStyle = rgba(124, 122, 116, 0.95); g.fill();
    }
    for (let i = 0; i < 40; i++) {           // rust-brown and dark specks in the primer
      const a = rng() * 6.28, r = R * 0.7 * Math.sqrt(rng());
      g.fillStyle = rng() < 0.5 ? rgba(88, 62, 44, 0.5) : rgba(60, 60, 60, 0.5); g.beginPath(); g.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1 + 2 * rng(), 0, 6.28); g.fill();
    }
    poly(cx, cy, 18, R * 0.3, R * 0.42, 0.6); g.fillStyle = rgba(178, 181, 184, 1); g.fill();      // bare steel
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.34);
    gr.addColorStop(0, rgba(8, 8, 9, 1)); gr.addColorStop(0.34, rgba(30, 30, 32, 1)); gr.addColorStop(0.56, rgba(232, 235, 238, 1));
    gr.addColorStop(0.8, rgba(150, 153, 156, 1)); gr.addColorStop(1, rgba(178, 181, 184, 1));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.34, 0, 6.28); g.fill();
    g.strokeStyle = rgba(255, 255, 255, 0.9); g.lineWidth = 3; const a0 = rng() * 6.28;
    g.beginPath(); g.arc(cx, cy, R * 0.21, a0, a0 + 1.6); g.stroke();
    g.strokeStyle = rgba(190, 192, 195, 0.85); g.lineWidth = 1.4;
    for (let i = 0; i < 8; i++) {            // scratches flung outward
      const a = rng() * 6.28, r0 = R * 0.36, r1 = R * (0.6 + 0.38 * rng());
      g.beginPath(); g.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); g.lineTo(cx + Math.cos(a + 0.05) * r1, cy + Math.sin(a + 0.05) * r1); g.stroke();
    }
    poly(cx, cy, 11, R * 0.08, R * 0.12, 0.5); g.fillStyle = rgba(3, 3, 3, 1); g.fill();
    g.restore();
  }
  // glass: a hole, a crushed white zone, radial and concentric cracks
  for (let v = 0; v < 2; v++) {
    const [cx, cy] = tileOrigin(DECAL.GLASS + v);
    g.save(); g.beginPath(); g.rect(cx - R, cy - R, TILE, TILE); g.clip();
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.2);
    gr.addColorStop(0, rgba(235, 242, 246, 0.9)); gr.addColorStop(0.4, rgba(225, 235, 240, 0.55)); gr.addColorStop(1, rgba(220, 232, 238, 0));
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, R * 0.2, 0, 6.28); g.fill();
    const n = 12 + Math.floor(rng() * 6), angs = [], lens = [];
    for (let i = 0; i < n; i++) { angs.push((i + (rng() - 0.5) * 0.85) / n * 6.28); lens.push(R * (0.3 + 0.68 * rng() * rng() + 0.25 * rng())); }
    g.lineCap = 'round';
    for (let i = 0; i < n; i++) {            // long radial cracks, each a slightly kinked run that thins toward its tip
      let a = angs[i], x = cx + Math.cos(a) * R * 0.04, y = cy + Math.sin(a) * R * 0.04; const segs = 6, len = Math.min(lens[i], R * 0.97);
      for (let s = 0; s < segs; s++) {
        const nx = x + Math.cos(a) * len / segs, ny = y + Math.sin(a) * len / segs;
        g.strokeStyle = rgba(238, 246, 250, 0.95 - 0.11 * s); g.lineWidth = 1.7 - 0.2 * s;
        g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
        x = nx; y = ny; a += (rng() - 0.5) * 0.16;
      }
    }
    g.strokeStyle = rgba(232, 242, 247, 0.75); g.lineWidth = 1.0;
    for (let i = 0; i < n; i++) {            // chords between neighbouring cracks: the "spider web"
      for (let c = 0; c < 3; c++) {
        if (rng() < 0.3) continue;
        const j = (i + 1) % n, r = R * (0.08 + 0.42 * rng() * rng() + 0.1 * rng()); if (r > lens[i] || r > lens[j]) continue;
        g.beginPath(); g.moveTo(cx + Math.cos(angs[i]) * r, cy + Math.sin(angs[i]) * r); g.lineTo(cx + Math.cos(angs[j]) * r * (0.9 + 0.2 * rng()), cy + Math.sin(angs[j]) * r * (0.9 + 0.2 * rng())); g.stroke();
      }
    }
    for (let i = 0; i < 90; i++) {           // crushed sparkle near the hole
      const a = rng() * 6.28, r = R * 0.17 * Math.sqrt(rng());
      g.fillStyle = rgba(255, 255, 255, 0.5 + 0.5 * rng()); g.fillRect(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 1.4, 1.4);
    }
    poly(cx, cy, 9, R * 0.03, R * 0.05); g.fillStyle = rgba(4, 5, 6, 0.92); g.fill();
    g.restore();
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = true; tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

const VERT = /* glsl */`
  attribute vec4 dPos; attribute vec4 dNrm; attribute vec4 dInfo;
  uniform float uTime;
  varying vec2 vUv; varying vec3 vLit; varying float vFade; varying float vKind; varying float vHot; varying float vFog; varying vec3 vSpec;
  ${GLSL_LIGHTS} ${GLSL_FOG_V}
  void main() {
    float age = uTime - dInfo.y, life = dInfo.z;
    if (life <= 0.0 || age < 0.0 || age > life) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vUv = vec2(0.0); vLit = vec3(0.0); vFade = 0.0; vKind = 0.0; vHot = 0.0; vFog = 0.0; vSpec = vec3(0.0); return; }
    vec3 n = normalize(dNrm.xyz);
    vec3 t = normalize(abs(n.y) > 0.99 ? cross(n, vec3(1.0, 0.0, 0.0)) : cross(vec3(0.0, 1.0, 0.0), n));
    vec3 b = cross(n, t);
    float cs = cos(dNrm.w), sn = sin(dNrm.w);
    vec2 q = position.xy; vec2 p = vec2(q.x * cs - q.y * sn, q.x * sn + q.y * cs);
    vec3 wp = dPos.xyz + n * 0.005 + (t * p.x + b * p.y) * dPos.w;
    float tile = dInfo.x;
    vUv = (vec2(mod(tile, ${COLS}.0), floor(tile / ${COLS}.0)) + q * 0.5 + 0.5) / vec2(${COLS}.0, ${ROWS}.0);
    vUv.y = 1.0 - vUv.y;
    vFade = 1.0 - smoothstep(life * 0.8, life, age);
    vKind = dInfo.w; vHot = exp(-age * 5.0);
    vLit = uAmbient * 1.6 + fxLightN(wp, n) * 0.32 + uSunCol * 0.03;
    // a cheap glint for bare metal and broken glass: light reflected toward the eye
    vec3 v = normalize(cameraPosition - wp); vec3 sp = vec3(0.0);
    for (int i = 0; i < 4; i++) { vec3 l = uLPos[i].xyz - wp; float d2 = dot(l, l); l *= inversesqrt(d2 + 1e-5); vec3 h = normalize(l + v); sp += uLCol[i].rgb * pow(max(dot(n, h), 0.0), 24.0) / (d2 + 0.5); }
    vSpec = sp * 0.25 + uAmbient * 0.5;
    vec4 mv = viewMatrix * vec4(wp, 1.0);
    vFog = fxFog(length(mv.xyz));
    gl_Position = projectionMatrix * mv;
  }
`;
const FRAG = /* glsl */`
  precision highp float;
  uniform sampler2D uAtlas; uniform vec3 uFogCol;
  varying vec2 vUv; varying vec3 vLit; varying float vFade; varying float vKind; varying float vHot; varying float vFog; varying vec3 vSpec;
  void main() {
    vec4 tex = texture2D(uAtlas, vUv);
    float a = tex.a * vFade; if (a < 0.01) discard;
    vec3 c = tex.rgb * vLit;
    float bright = smoothstep(0.25, 0.8, tex.r);
    if (vKind > 0.5 && vKind < 1.5) c += tex.rgb * vSpec * bright * 2.0 + vec3(5.0, 1.7, 0.35) * vHot * bright;    // metal: glint, then cooling glow
    else if (vKind > 1.5) c = tex.rgb * (vLit * 0.7 + vSpec * 0.8);                                                             // glass edges catch light
    c = mix(c, uFogCol, vFog);
    gl_FragColor = vec4(c, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function makeDecals(G, shared, capacity = 192) {
  const out = new Float32Array(capacity * 12);
  let next = 0;
  const geo = quadGeometry();
  const ib = new THREE.InstancedInterleavedBuffer(out, 12, 1);
  ['dPos', 'dNrm', 'dInfo'].forEach((n, i) => geo.setAttribute(n, new THREE.InterleavedBufferAttribute(ib, 4, i * 4)));
  geo.instanceCount = capacity;
  const uniforms = { ...shared.uniforms, uAtlas: { value: drawAtlas(G.rng.fork('fx-decals')) } };
  const mat = new THREE.ShaderMaterial({
    uniforms, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'fx_decals'; mesh.frustumCulled = false; mesh.renderOrder = 15; mesh.visible = false;
  const rng = G.rng.fork('fx-decal-spawn');
  let live = 0, lastEnd = 0;

  // kind: 0 matte, 1 metal, 2 glass. tile0 = first tile of the pair (DECAL.*).
  function add(x, y, z, nx, ny, nz, size, tile0, kind, life = 45) {
    if (!Number.isFinite(x + y + z + nx + ny + nz + size)) return;
    const p = next * 12; next = (next + 1) % capacity;
    out[p] = x; out[p + 1] = y; out[p + 2] = z; out[p + 3] = size;
    out[p + 4] = nx; out[p + 5] = ny; out[p + 6] = nz; out[p + 7] = rng() * 6.283;
    out[p + 8] = tile0 + (rng() < 0.5 ? 0 : 1); out[p + 9] = G.time.t; out[p + 10] = life; out[p + 11] = kind;
    ib.needsUpdate = true; mesh.visible = true; live++;
    lastEnd = Math.max(lastEnd, G.time.t + life);
  }
  function update() { if (mesh.visible && G.time.t > lastEnd) { mesh.visible = false; live = 0; } }
  return { mesh, add, update };
}
