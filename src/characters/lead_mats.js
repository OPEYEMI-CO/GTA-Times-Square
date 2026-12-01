// Materials of the lead character: skin with pore-level relief and a soft terminator, ribbed cotton, denim,
// belt and shoe leather, stitching, nails and short coiled hair. Everything is drawn or computed here; nothing is downloaded.
import * as THREE from 'three';
import { EYE } from './lead_sculpt.js';
import { JEANS, SHOE } from './lead_wear.js';

function h2(x, y, s) { let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1274126177)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; }
function pnoise(x, y, P, s) {
  const xi = Math.floor(x), yi = Math.floor(y); let fx = x - xi, fy = y - yi; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const m = (v) => ((v % P) + P) % P, a = h2(m(xi), m(yi), s), b = h2(m(xi + 1), m(yi), s), c = h2(m(xi), m(yi + 1), s), d = h2(m(xi + 1), m(yi + 1), s);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// Tiling detail, 512 px. R: the net of fine grooves and pores every skin and hide has; G: slow mottling;
// B: mid-scale variation (used for gloss); A: parallel creases (knuckles, elbows, the lines of the palm).
function detailTexture() {
  const N = 512, d = new Uint8Array(N * N * 4), Gd = 36;
  const px = new Float32Array(Gd * Gd), py = new Float32Array(Gd * Gd), pore = new Float32Array(Gd * Gd);
  for (let j = 0; j < Gd; j++) for (let i = 0; i < Gd; i++) { px[j * Gd + i] = i + 0.15 + 0.7 * h2(i, j, 41); py[j * Gd + i] = j + 0.15 + 0.7 * h2(i, j, 42); pore[j * Gd + i] = h2(i, j, 43) < 0.45 ? 1 : 0; }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const gx = x / N * Gd, gy = y / N * Gd, ci = Math.floor(gx), cj = Math.floor(gy); let f1 = 9, f2 = 9, pr = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ((ci + di) % Gd + Gd) % Gd, jj = ((cj + dj) % Gd + Gd) % Gd, k = jj * Gd + ii, dx = px[k] + (ci + di - ii) - gx, dy = py[k] + (cj + dj - jj) - gy, dd = Math.sqrt(dx * dx + dy * dy);
      if (dd < f1) { f2 = f1; f1 = dd; pr = pore[k]; } else if (dd < f2) f2 = dd;
    }
    const groove = sst(0, 0.22, f2 - f1), h = groove * (1 - 0.55 * pr * sst(0.2, 0.0, f1)), u = x / N, v = y / N;
    const lines = 1 - Math.pow(Math.abs(Math.sin(Math.PI * (v * 30 + 1.6 * pnoise(u * 5, v * 12, 5, 51) + 0.5 * pnoise(u * 16, v * 20, 16, 52)))), 0.45) * (0.5 + 0.5 * pnoise(u * 6, v * 30, 6, 53));
    const i = (y * N + x) * 4;
    d[i] = h * 255; d[i + 1] = (0.6 * pnoise(u * 4, v * 4, 4, 54) + 0.4 * pnoise(u * 9, v * 9, 9, 55)) * 255; d[i + 2] = (0.55 * pnoise(u * 14, v * 14, 14, 56) + 0.45 * pnoise(u * 40, v * 40, 40, 57)) * 255; d[i + 3] = lines * 255;
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.colorSpace = THREE.NoColorSpace;
  t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}

// chain a shader edit after whatever the material already does on compile
function patch(m, key, fn) {
  const prev = m.onBeforeCompile, pk = m.customProgramCacheKey ? m.customProgramCacheKey() : '';
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); fn(sh); };
  m.customProgramCacheKey = () => pk + '|' + key;
  return m;
}
// What every lead material shares: the rest-pose position and normal (so detail is fixed to the body, not to the
// world), a triplanar lookup into the detail texture, and bump mapping from a height in metres.
const VARY = 'varying vec3 vRest; varying vec3 vRestN; varying vec4 vAux; varying vec2 vLd;';
function common(sh, extra = '') {
  sh.vertexShader = sh.vertexShader.replace('void main() {', 'attribute vec4 aux; ' + VARY + '\nvoid main() {\n vRest = position; vRestN = normal; vAux = aux; vLd = uv;');
  sh.fragmentShader = sh.fragmentShader.replace('void main() {', VARY + /* glsl */`
    uniform sampler2D tDet; uniform float uWetL;
    vec4 ldTri( vec3 p, vec3 bw ) { return texture2D( tDet, p.zy ) * bw.x + texture2D( tDet, p.xz ) * bw.y + texture2D( tDet, p.xy ) * bw.z; }
    vec3 ldBump( vec3 N, vec2 dH, float fd ) {
      vec3 sx = dFdx( - vViewPosition ), sy = dFdy( - vViewPosition );
      vec3 r1 = cross( sy, N ), r2 = cross( N, sx ); float det = dot( sx, r1 ) * fd;
      return normalize( abs( det ) * N - sign( det ) * ( dH.x * r1 + dH.y * r2 ) );
    }
    ${extra}
    void main() {
      vec3 ldBw = pow( abs( normalize( vRestN ) ), vec3( 4.0 ) ); ldBw /= ( ldBw.x + ldBw.y + ldBw.z );`);
}

// Where hair grows on the head and how long it is there: vec2( density 0..1, length in metres ). The same shape is
// in lead.js (hairAt), which decides where shell geometry is needed; here it gives every pixel a clean edge.
const HAIR = /* glsl */`
  vec2 ldHair( vec3 p ) {
    float ax = abs( p.x ), a = degrees( atan( ax, p.z ) ), y = p.y, edge, d, len;
    if ( a < 50.0 ) { edge = 1.7535 - 0.0045 * ( a / 50.0 ) * ( a / 50.0 ); d = smoothstep( edge - 0.003, edge + 0.004, y ) * mix( 0.16, 1.0, smoothstep( edge, edge + 0.016, y ) ); len = 0.0012 + 0.0078 * smoothstep( edge + 0.002, edge + 0.034, y ); }
    else {
      if ( a < 74.0 ) edge = mix( 1.749, 1.706, pow( ( a - 50.0 ) / 24.0, 0.8 ) );
      else if ( a < 78.0 ) edge = mix( 1.706, 1.667, smoothstep( 74.0, 78.0, a ) );
      else if ( a < 92.0 ) edge = 1.667;
      else if ( a < 112.0 ) edge = mix( 1.667, 1.703, smoothstep( 92.0, 104.0, a ) );
      else if ( a < 138.0 ) edge = mix( 1.703, 1.618, smoothstep( 112.0, 138.0, a ) );
      else edge = 1.618 - 0.004 * smoothstep( 150.0, 180.0, a );
      bool crisp = a < 76.0; float fd = crisp ? 0.02 : ( a > 112.0 ? 0.055 : 0.03 );
      d = smoothstep( edge - ( crisp ? 0.003 : 0.0015 ), edge + ( crisp ? 0.005 : 0.006 ), y ) * mix( crisp ? 0.16 : 0.1, 1.0, smoothstep( edge, edge + fd, y ) );
      len = 0.0012 + 0.0078 * smoothstep( edge + 0.004, edge + 0.065, y );
    }
    return vec2( d, len );
  }`;
function canvasTex(c, repeat) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; if (repeat) t.wrapS = THREE.RepeatWrapping; return t; }
const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

export function makeLeadMats({ wetPatch, uWet }) {
  const tDet = detailTexture(), U = { tDet: { value: tDet }, uWetL: uWet };
  const cache = new Map(), once = (k, f) => (spec) => { if (!cache.has(k)) cache.set(k, f(spec)); return cache.get(k); };

  // ---- skin ----
  function skin(spec) {
    const map = faceTexture(spec);
    const m = wetPatch(new THREE.MeshPhysicalMaterial({ map, vertexColors: true, roughness: 0.8, metalness: 0, specularIntensity: 0.24, sheen: 0.06, sheenRoughness: 0.5, sheenColor: new THREE.Color(spec.skin).multiplyScalar(0.6) }), 0, 0.3, 1);
    m.name = 'ch_lead_skin';
    return patch(m, 'ldskin1', (sh) => {
      Object.assign(sh.uniforms, U, { uLdBase: { value: new THREE.Color(spec.skin) } });
      common(sh, HAIR + `uniform vec3 uLdBase;
        float ldSkinH( vec3 p, vec3 bw, float zone ) { return ldTri( p * 42.0, bw ).r * 0.00009 + ldTri( p * 15.0, bw ).r * 0.00012 + ldTri( p * 13.0, bw ).a * zone * 0.0005; }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `{ vec4 ldS = texture2D( map, vMapUv ); ldS.rgb = mix( uLdBase, ldS.rgb, vAux.z ); diffuseColor *= ldS; }
          vec2 ldHh = vAux.w > 0.5 ? ldHair( vRest ) : vec2( 0.0 ); float ldHd = ldHh.x * ( 0.3 + 0.7 * smoothstep( 0.001, 0.0045, ldHh.y ) );   // skin under hair is in its shade, less so where it is cut close
          diffuseColor.rgb *= mix( 1.0, 0.42, ldHd );
          diffuseColor.rgb *= ( 0.88 + 0.24 * ldTri( vRest * 5.0, ldBw ).g ) * ( 0.9 + 0.1 * ldTri( vRest * 42.0, ldBw ).r ) * ( 1.0 - 0.18 * vAux.x * ( 1.0 - ldTri( vRest * 13.0, ldBw ).a ) );`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          { roughnessFactor *= 0.8 + 0.42 * ldTri( vRest * 11.0, ldBw ).b; roughnessFactor = mix( roughnessFactor, 0.95, ldHd );
            roughnessFactor = mix( roughnessFactor, 0.27, vAux.y );
            float ldUp = smoothstep( 0.1, 0.9, inverseTransformDirection( normalize( vNormal ), viewMatrix ).y );
            float ldWet = uWetL * ldUp * ( 0.55 + 0.45 * ldTri( vRest * 7.0, ldBw ).b );
            roughnessFactor = mix( roughnessFactor, 0.42, ldWet * 0.5 ); diffuseColor.rgb *= 1.0 - 0.05 * ldWet; }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 dpx = dFdx( vRest ), dpy = dFdy( vRest ); float h0 = ldSkinH( vRest, ldBw, vAux.x );
            normal = ldBump( normal, vec2( ldSkinH( vRest + dpx, ldBw, vAux.x ) - h0, ldSkinH( vRest + dpy, ldBw, vAux.x ) - h0 ), faceDirection ); }`)
        // light wraps a little past the terminator and reddens there, the way it does in flesh
        .replace('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('reflectedLight.directDiffuse += irradiance * diffuseBRDF * ( 1.0 - F );', `
          float ldW = saturate( ( dot( geometryNormal, directLight.direction ) + 0.26 ) / 1.26 );
          reflectedLight.directDiffuse += directLight.color * ldW * mix( vec3( 1.0, 0.5, 0.36 ), vec3( 1.0 ), smoothstep( 0.0, 0.42, ldW ) ) * diffuseBRDF * ( 1.0 - F );`));
    });
  }

  // The face, painted on a front projection (u = 0.5 + x / 0.24, v = (y - 1.44) / 0.4). Everything outside the face is the plain tone.
  function faceTexture(spec) {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d');
    const X = (x) => (0.5 + x / 0.24) * N, Y = (y) => (1 - (y - 1.44) / 0.4) * N, S = (m) => m / 0.24 * N;
    const base = new THREE.Color(spec.skin), hsl = {}; base.getHSL(hsl);
    const _s = new THREE.Color(), css = (cc, a = 1) => { _s.copy(cc).convertLinearToSRGB(); return `rgba(${Math.round(_s.r * 255)},${Math.round(_s.g * 255)},${Math.round(_s.b * 255)},${a})`; };
    const tone = (dh, ds, dl) => new THREE.Color().setHSL((hsl.h + dh + 1) % 1, Math.min(1, Math.max(0, hsl.s + ds)), Math.min(1, Math.max(0, hsl.l + dl)));
    g.fillStyle = css(base); g.fillRect(0, 0, N, N);
    const blob = (x, y, r, cc, a, ry = r) => { g.save(); g.translate(X(x), Y(y)); g.scale(1, ry / r); const gr = g.createRadialGradient(0, 0, 0, 0, 0, S(r)); gr.addColorStop(0, css(cc, a)); gr.addColorStop(1, css(cc, 0)); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, S(r), 0, 7); g.fill(); g.restore(); };
    const dark = tone(-0.012, 0.03, -0.1), deep = tone(-0.02, 0.0, -0.17), warm = tone(-0.015, 0.1, 0.035), hair = new THREE.Color(spec.hair?.color ?? 0x0b0908);
    // broad tone: lighter down the centre of the face, deeper round the eyes and the mouth, warm on the nose and cheeks
    blob(0, 1.725, 0.05, warm, 0.3, 0.022); blob(0, 1.655, 0.016, warm, 0.3, 0.03);
    for (const s of [1, -1]) {
      blob(0.046 * s, 1.645, 0.028, warm, 0.22); blob(EYE[0] * s, EYE[1] + 0.002, 0.026, deep, 0.36, 0.015); blob(EYE[0] * s, EYE[1] - 0.012, 0.02, dark, 0.16, 0.008);
      blob(0.03 * s, 1.612, 0.014, dark, 0.3); blob(0.0275 * s, 1.6034, 0.006, deep, 0.6);
    }
    blob(0, 1.588, 0.03, dark, 0.3, 0.008);
    // clean-shaven: only the faint shade a shaved jaw and upper lip keep
    for (const s of [1, -1]) { blob(0.04 * s, 1.588, 0.03, dark, 0.13, 0.017); blob(0.06 * s, 1.612, 0.02, dark, 0.09, 0.02); }
    blob(0, 1.572, 0.028, dark, 0.12, 0.013); blob(0, 1.6215, 0.024, dark, 0.11, 0.0055);
    for (let i = 0; i < 700; i++) { const x = (h2(i, 1, 3) - 0.5) * 0.17, y = 1.55 + h2(i, 2, 3) * 0.22; blob(x, y, 0.003 + 0.008 * h2(i, 3, 3), tone(h2(i, 4, 3) * 0.03 - 0.015, 0.05, (h2(i, 5, 3) - 0.55) * 0.07), 0.22); }
    // lips: the upper one darker, the lower one paler toward the middle
    const lipU = tone(-0.025, -0.06, -0.035), lipL = tone(-0.035, -0.02, -0.02);
    const lipPath = (yt, yb, w, bow) => { g.beginPath(); g.moveTo(X(-w), Y(1.6032)); g.quadraticCurveTo(X(-w * 0.5), Y(yt), X(-0.005), Y(yt + bow)); g.quadraticCurveTo(X(0), Y(yt + bow * 0.3), X(0.005), Y(yt + bow)); g.quadraticCurveTo(X(w * 0.5), Y(yt), X(w), Y(1.6032)); g.quadraticCurveTo(X(0), Y(yb), X(-w), Y(1.6032)); g.closePath(); };
    g.save(); g.filter = 'blur(1.6px)';
    g.fillStyle = css(lipL, 0.92); lipPath(1.6032, 1.5725, 0.0262, 0); g.fill();
    g.fillStyle = css(lipU, 0.95); lipPath(1.6165, 1.5995, 0.0268, 0.0025); g.fill();
    g.restore();
    blob(0, 1.5955, 0.012, tone(-0.045, 0.02, 0.0), 0.5, 0.005);
    g.strokeStyle = css(tone(-0.02, 0.0, -0.17), 0.7); g.lineWidth = S(0.0007); g.beginPath(); g.moveTo(X(-0.027), Y(1.6034)); g.quadraticCurveTo(X(0), Y(1.6018), X(0.027), Y(1.6034)); g.stroke();
    for (let i = 0; i < 46; i++) { const x = (h2(i, 3, 71) - 0.5) * 0.04, up = h2(i, 4, 71) < 0.4; g.strokeStyle = css(tone(-0.03, 0, -0.16), 0.22); g.lineWidth = 0.9; g.beginPath(); g.moveTo(X(x), Y(up ? 1.6045 : 1.601)); g.lineTo(X(x * 1.06), Y(up ? 1.613 : 1.59)); g.stroke(); }
    // lash lines along the edges of the lids, the crease above the upper lid
    g.save(); g.lineCap = 'round';
    for (const s of [1, -1]) {
      const lid = (k, dy, wd, a, cc) => { g.strokeStyle = css(cc, a); g.lineWidth = S(wd); g.beginPath(); for (let i = 0; i <= 24; i++) { const t = -1 + i / 12, u = t * 0.0147, v = 0.07 * u + (k > 0 ? 0.0049 * Math.pow(1 - t * t, 0.7) : -0.004 * Math.pow(1 - t * t, 0.8)) + dy; const xx = X((EYE[0] + u) * s), yy = Y(EYE[1] + v); if (i) g.lineTo(xx, yy); else g.moveTo(xx, yy); } g.stroke(); };
      lid(1, 0.0006, 0.0015, 0.9, new THREE.Color(0x050403)); lid(-1, -0.0004, 0.0008, 0.55, new THREE.Color(0x0c0806)); lid(1, 0.0052, 0.001, 0.4, deep);
    }
    g.restore();
    // eyebrows: short hairs laid along a low arch, thinning toward the tail; a notch through the left one
    g.lineCap = 'round';
    for (const s of [1, -1]) for (let i = 0; i < 420; i++) {
      const t = Math.pow(h2(i, 7, 11 + s), 0.85), x = lerp(0.0105, 0.058, t), w = lerp(0.0074, 0.0026, Math.pow(t, 1.3)) * (t < 0.12 ? 0.6 + t * 3.3 : 1);
      const y = 1.6992 + 0.0042 * Math.sin(Math.min(1, t * 1.2) * 2.4) - 0.012 * Math.max(0, t - 0.72) + (h2(i, 8, 11) - 0.5) * w;
      if (s > 0 && Math.abs(t - 0.66) < 0.022) continue;
      const ang = lerp(1.15, 0.12, Math.min(1, t * 1.5)) + (h2(i, 10, 11) - 0.5) * 0.5, len = 0.0042 + 0.002 * h2(i, 12, 11);
      g.strokeStyle = css(hair, 0.2 + 0.28 * h2(i, 9, 11)); g.lineWidth = S(0.00042);
      g.beginPath(); g.moveTo(X(x * s), Y(y)); g.lineTo(X((x + Math.cos(ang) * len) * s), Y(y + Math.sin(ang) * len * 0.8)); g.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  }
  const lerp = (a, b, t) => a + (b - a) * t;

  // ---- ribbed cotton: uv.x counts ribs, uv.y is metres along them ----
  function rib() {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, sheen: 0.35, sheenRoughness: 0.7, sheenColor: new THREE.Color(0.5, 0.5, 0.48) });
    m.name = 'ch_lead_rib';
    return patch(m, 'ldrib1', (sh) => {
      Object.assign(sh.uniforms, U);
      common(sh, `float ldRibH( vec2 u ) { float r = 0.5 - 0.5 * cos( 6.28318 * u.x ); r = r * r * ( 3.0 - 2.0 * r ); return r * ( 0.86 + 0.14 * cos( u.y * 2513.0 + 3.14159 * floor( u.x ) ) ); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float ldFw = max( fwidth( vLd.x ), 1e-5 ), ldFade = 1.0 - smoothstep( 0.3, 0.8, ldFw );`)
        .replace('#include <map_fragment>', `#include <map_fragment>
          { float r = ldRibH( vLd ); float lint = texture2D( tDet, vRest.xy * 9.0 + vRest.z * 4.0 ).b;
            diffuseColor.rgb *= mix( 0.9, 0.74 + 0.3 * r, ldFade ) * ( 0.94 + 0.1 * lint ); }`)
        // white cotton under a dozen street lamps must stay white, not glow: its diffuse return rolls off to a ceiling under the bloom threshold
        .replace('#include <aomap_fragment>', `#include <aomap_fragment>
          { vec3 d = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse; float mx = max( d.r, max( d.g, d.b ) );
            if ( mx > 0.9 ) { float k = ( 0.9 + 1.0 * ( 1.0 - exp( - ( mx - 0.9 ) / 1.0 ) ) ) / mx; reflectedLight.directDiffuse *= k; reflectedLight.indirectDiffuse *= k; } }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { float h0 = ldRibH( vLd ); vec2 dH = vec2( ldRibH( vLd + dFdx( vLd ) ) - h0, ldRibH( vLd + dFdy( vLd ) ) - h0 ) * 0.0011 * ldFade;
            normal = ldBump( normal, dH, faceDirection ); }`);
    });
  }

  // ---- denim: the painted jeans (wear, seams, stitching) with the twill weave added in the shader ----
  function denim() {
    const m = wetPatch(new THREE.MeshStandardMaterial({ map: canvasTex(paintJeans()), vertexColors: true, roughness: 0.9, metalness: 0 }), 0, 0.5, 1);
    m.name = 'ch_lead_denim';
    return patch(m, 'lddenim1', (sh) => {
      Object.assign(sh.uniforms, U);
      common(sh, `float ldTwill( vec3 p, vec3 bw ) { vec2 w = bw.xz / max( bw.x + bw.z, 1e-4 ); float a = sin( ( p.z + p.y ) * 5712.0 ), b = sin( ( p.x + p.y ) * 5712.0 ); return 0.5 + 0.5 * ( a * w.x + b * w.y ); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          float ldTf = 1.0 - smoothstep( 0.25, 0.7, length( fwidth( vRest ) ) * 909.0 );
          { float tw = ldTwill( vRest, ldBw ); diffuseColor.rgb *= mix( 1.0, 0.82 + 0.38 * tw, ldTf ) * ( 0.93 + 0.14 * ldTri( vRest * 6.0, ldBw ).b ); }`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 dpx = dFdx( vRest ), dpy = dFdy( vRest ); float h0 = ldTwill( vRest, ldBw );
            float g0 = ldTri( vRest * 25.0, ldBw ).b, gx = ldTri( ( vRest + dpx ) * 25.0, ldBw ).b, gy = ldTri( ( vRest + dpy ) * 25.0, ldBw ).b;
            normal = ldBump( normal, vec2( ldTwill( vRest + dpx, ldBw ) - h0, ldTwill( vRest + dpy, ldBw ) - h0 ) * 0.00016 * ldTf + vec2( gx - g0, gy - g0 ) * 0.0005, faceDirection ); }`);
    });
  }
  function paintJeans() {
    const N = 2048, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), img = g.createImageData(N, N), d = img.data, J = JEANS;
    const PX = (k, s) => (k + 0.004 + 0.992 * 0.86 * s) / 2 * N, PY = (y) => (1 - (y - J.V0) / J.VH) * N;
    const ind = [27, 36, 52], fade = [72, 84, 104], rdg = (x) => { const s = 0.5 + 0.5 * Math.sin(x); return s * s * s; };
    for (let Y = 0; Y < N; Y++) { const y = J.V0 + (1 - Y / N) * J.VH; for (let X = 0; X < N; X++) {
      const k = X < N / 2 ? 0 : 1, U = (X / N * 2 - k - 0.004) / 0.992, s = U / 0.86, o = (Y * N + X) * 4;
      let W = 0, D = 0;
      if (s <= 1) {
        const fr = sst(0.56, 0.82, s) * sst(1.02, 0.9, s) + 0.5 * sst(0.9, 1.0, s), bk = sst(0.44, 0.16, s);
        W += 0.6 * fr * sst(0.42, 0.56, y) * sst(0.92, 0.68, y) + 0.3 * fr * Math.exp(-(((y - 0.5) / 0.06) ** 2));
        W += 0.45 * bk * sst(0.8, 0.88, y) * sst(1.0, 0.93, y) + 0.3 * bk * sst(0.2, 0.3, y) * sst(0.46, 0.36, y);
        const hc = bk * sst(0.14, 0, Math.abs(y - 0.5)), rk = rdg(y * 80 + (s - 0.25) * 9); W += hc * (1.0 * rk - 0.35);
        const ax = (1 - s) * 0.26, wh = sst(0.55, 0.9, s) * sst(0.74, 0.8, y) * sst(0.95, 0.87, y) * sst(0.02, 0.07, ax); W += wh * (0.75 * rdg((y - 0.83) * 95 - ax * 70 + 2 * (pnoise(s * 6, y * 6, 64, 61) - 0.5)) - 0.12);
        W += 0.25 * Math.exp(-(((s - 0.5) * 0.5 / 0.012) ** 2)) * (0.5 + 0.5 * pnoise(3, y * 150, 512, 63)) * sst(1.0, 0.95, y);
        W += 0.3 * J.pocket(s, y, 0.004) * (1 - J.pocket(s, y + 0.004, 0.012) * J.pocket(s + 0.01, y, 0.012) * J.pocket(s - 0.01, y, 0.012)) + 0.1 * J.pocket(s, y, 0.004);
        D += 0.45 * sst(0.9, 1.0, s) * sst(0.74, 0.84, y) * sst(0.93, 0.86, y);
      }
      const an = sst(0.28, 0.11, y); W += an * (0.7 * rdg(y * 105 + 4 * (pnoise(s * 4.5, y * 6, 64, 62) - 0.5)) - 0.2);
      W += 0.5 * sst(J.HEM + 0.016, J.HEM + 0.004, y) * (0.4 + 0.6 * rdg(X * 0.21 + Y * 0.21));
      D += 0.25 * sst(0.16, 0.07, y);
      const slub = 0.55 * (pnoise(X / 2.6, Y / 110, 4096, 65) - 0.5) + 0.35 * (pnoise(X / 1.1, Y / 46, 4096, 66) - 0.5) + 0.18 * (pnoise(X / 70, Y / 2.2, 4096, 67) - 0.5) + 0.3 * (pnoise(X / 90, Y / 120, 4096, 68) - 0.5);
      W = Math.min(1, Math.max(-0.5, W));
      for (let ch = 0; ch < 3; ch++) { let v = W > 0 ? ind[ch] + (fade[ch] - ind[ch]) * W : ind[ch] * (1 + 0.5 * W); v *= (1 + 0.42 * slub) * (1 - D); d[o + ch] = Math.max(0, Math.min(255, v)); }
      d[o + 3] = 255;
    } }
    g.putImageData(img, 0, 0);
    // seams and stitching
    const thread = rgb(170, 124, 60, 0.9), dark = rgb(12, 16, 26, 0.5);
    const line = (k, pts, style, wd, dash) => { g.strokeStyle = style; g.lineWidth = wd; g.setLineDash(dash || []); g.beginPath(); pts.forEach(([s, y], i) => { if (i) g.lineTo(PX(k, s), PY(y)); else g.moveTo(PX(k, s), PY(y)); }); g.stroke(); };
    const stitch = (k, pts) => { line(k, pts, dark, 4.5); line(k, pts, thread, 1.7, [5.6, 2.6]); };
    const span = (f, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => f(lerp(a, b, i / n)));
    const ds = (m) => m / 0.5, dy = (m) => m;   // metres -> s (at the hips), metres -> y
    for (let k = 0; k < 2; k++) {
      line(k, [[0, 1.0055], [1, 1.0055]], dark, 5); stitch(k, [[0, 1.0085], [1, 1.0085]]); stitch(k, [[0, 1.0505], [1, 1.0505]]);                     // waistband
      line(k, span((s) => [s, J.yoke(s)], 0, 0.5), dark, 5); for (const o of [0.0035, 0.0095]) stitch(k, span((s) => [s, J.yoke(s) + o], 0, 0.5));         // yoke
      for (const o of [0.0035]) stitch(k, [[0.5 - ds(o), 0.998], [0.5 - ds(o), 0.8]]);                                                                    // outseam, topstitched down to the hip
      line(k, [[0.5, 1.0], [0.5, J.HEM]], rgb(14, 22, 40, 0.28), 3);
      // back pocket
      const cs = 0.19, pt = (s, m) => { const top = 0.948 + (s - cs) * 0.03; return top - m; }, half = (y) => 0.132 * lerp(0.9, 1, Math.min(1, Math.max(0, (y - 0.83) / 0.12)));
      const outline = (m) => { const mm = ds(m), pts = []; pts.push([cs - half(0.95) + mm, pt(cs - half(0.95) + mm, m)], [cs - half(0.83) + mm, 0.827 + m * 0.4], [cs, 0.797 + m * 1.2], [cs + half(0.83) - mm, 0.827 + m * 0.4], [cs + half(0.95) - mm, pt(cs + half(0.95) - mm, m)]); return pts; };
      line(k, [...outline(-0.0012), outline(-0.0012)[0]], dark, 4);
      for (const m of [0.003, 0.009]) stitch(k, outline(m));
      for (const m of [0.011, 0.017]) stitch(k, [[cs - half(0.95) + ds(0.004), pt(cs - half(0.95), m)], [cs + half(0.95) - ds(0.004), pt(cs + half(0.95), m)]]);
      for (const sgn of [-1, 1]) { g.setLineDash([]); g.strokeStyle = thread; g.lineWidth = 3.4; g.beginPath(); const sx = cs + sgn * (half(0.95) - ds(0.006)); g.moveTo(PX(k, sx), PY(pt(sx, 0.001))); g.lineTo(PX(k, sx), PY(pt(sx, 0.012))); g.stroke(); }
      // front pocket opening, rivets
      const scp = span((y) => [J.scoop(y), y], 0.901, 1.004, 24);
      line(k, scp, dark, 5); for (const o of [0.003, 0.009]) stitch(k, scp.map(([s, y]) => [s + ds(o) * 1.0, y - o * 0.5]));
      for (const [s, y] of [[J.scoop(1.003) + 0.012, 0.9985], [0.512, 0.905]]) { g.setLineDash([]); g.fillStyle = rgb(150, 92, 52); g.beginPath(); g.arc(PX(k, s), PY(y), 4.2, 0, 7); g.fill(); g.fillStyle = rgb(210, 150, 96); g.beginPath(); g.arc(PX(k, s) - 1, PY(y) - 1, 1.6, 0, 7); g.fill(); }
      if (k === 1) stitch(k, [[0.6, 0.997], [0.6, 0.958], [0.71, 0.958], [0.71, 0.997]]);                                                                // coin pocket
      if (k === 0) { const fl = span((y) => [Math.min(1, J.flyEdge(y)), y], 0.847, 1.004, 30); for (const o of [0.002, 0.008]) stitch(k, fl.map(([s, y]) => [Math.min(0.998, s + ds(o)), y + o * 0.6])); }
      stitch(k, [[0.994, 1.004], [0.994, 0.845]]); stitch(k, [[0.006, 1.004], [0.006, 0.84]]);                                                            // centre seams
      // hem
      g.strokeStyle = thread; g.lineWidth = 1.7; g.setLineDash([5.6, 2.6]); g.beginPath(); g.moveTo(k * N / 2, PY(J.HEM + 0.0125)); g.lineTo((k + 1) * N / 2, PY(J.HEM + 0.0125)); g.stroke();
    }
    // belt loops live in a hidden corner of the left leg's inner side
    { const x0 = 0.432 * N, x1 = 0.4575 * N, y0 = (1 - 0.993) * N, y1 = (1 - 0.945) * N; g.setLineDash([]); g.fillStyle = rgb(32, 42, 60); g.fillRect(x0 - 3, y0 - 3, x1 - x0 + 6, y1 - y0 + 6);
      g.strokeStyle = thread; g.lineWidth = 1.6; g.setLineDash([5.6, 2.6]); for (const f of [0.22, 0.78]) { g.beginPath(); g.moveTo(lerp(x0, x1, f), y0); g.lineTo(lerp(x0, x1, f), y1); g.stroke(); }
      g.setLineDash([]); g.lineWidth = 3.2; for (const yy of [y0 + 5, y1 - 5]) { g.beginPath(); g.moveTo(x0 + 3, yy); g.lineTo(x1 - 3, yy); g.stroke(); } }
    return c;
  }

  // ---- belt leather ----
  function belt() {
    const N = 2048, Hh = 256, c = document.createElement('canvas'); c.width = N; c.height = Hh; const g = c.getContext('2d'), img = g.createImageData(N, Hh), d = img.data;
    for (let Y = 0; Y < Hh; Y++) for (let X = 0; X < N; X++) {
      const f = (Y % 128) / 127, edge = Math.min(f, 1 - f), face = sst(0.13, 0.165, edge), o = (Y * N + X) * 4;
      const n = 0.6 * pnoise(X / 90, Y / 30, 4096, 71) + 0.4 * pnoise(X / 14, Y / 9, 4096, 72), cr = pnoise(X / 2.2, Y / 60, 4096, 73);
      const k = (0.55 + 0.45 * face) * (0.82 + 0.36 * n) * (1 - 0.12 * sst(0.62, 0.8, cr)) * (1 - 0.25 * sst(0.2, 0.14, edge) * face);
      d[o] = 58 * k; d[o + 1] = 34 * k; d[o + 2] = 19 * k; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    for (let half = 0; half < 2; half++) for (const r of [25, 103]) {
      const y = half * 128 + r; g.setLineDash([]); g.strokeStyle = rgb(40, 22, 10, 0.55); g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, y); g.lineTo(N, y); g.stroke();
      g.strokeStyle = rgb(128, 104, 72, 0.9); g.lineWidth = 2.1; g.setLineDash([23, 9]); g.beginPath(); g.moveTo(4, y); g.lineTo(N + 4, y); g.stroke();
    }
    g.setLineDash([]);
    for (let k = 0; k < 5; k++) { const x = (0.47 + 0.095 * k) * N, y = 128 + 64; g.fillStyle = rgb(48, 28, 15); g.beginPath(); g.ellipse(x, y, 21, 8.5, 0, 0, 7); g.fill(); g.fillStyle = rgb(12, 7, 4); g.beginPath(); g.ellipse(x, y, 16.5, 6.2, 0, 0, 7); g.fill(); }
    const m = wetPatch(new THREE.MeshStandardMaterial({ map: canvasTex(c, true), vertexColors: true, roughness: 0.5, metalness: 0 }), 0, 0.5, 1);
    m.name = 'ch_lead_belt';
    return patch(m, 'ldbelt1', (sh) => {
      Object.assign(sh.uniforms, U); common(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor *= 0.75 + 0.5 * ldTri( vRest * 30.0, ldBw ).b;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 dpx = dFdx( vRest ), dpy = dFdy( vRest ); float h0 = ldTri( vRest * 55.0, ldBw ).r;
            normal = ldBump( normal, vec2( ldTri( ( vRest + dpx ) * 55.0, ldBw ).r - h0, ldTri( ( vRest + dpy ) * 55.0, ldBw ).r - h0 ) * 0.00012, faceDirection ); }`);
    });
  }

  // ---- trainers: white leather upper, rubber sole; the panels, seams, eyelets and tread are painted ----
  function shoe() {
    const N = 1024, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), S = SHOE;
    const PX = (u) => 0.75 * u * N, PY = (z) => (1 - (z - S.Z0) / S.ZL) * N, SX = (u) => (0.75 + 0.25 * u) * N;
    g.fillStyle = rgb(17, 17, 19); g.fillRect(0, 0, 0.75 * N, N);
    for (let i = 0; i < 2600; i++) { g.fillStyle = rgb(70, 70, 74, 0.04); g.beginPath(); g.arc(h2(i, 1, 81) * 0.75 * N, h2(i, 2, 81) * N, 2 + 9 * h2(i, 3, 81), 0, 7); g.fill(); }
    const seam = (pts, o = 3.2) => {
      const path = () => { g.beginPath(); pts.forEach(([u, z], i) => { if (i) g.lineTo(PX(u), PY(z)); else g.moveTo(PX(u), PY(z)); }); };
      g.setLineDash([]); g.strokeStyle = rgb(0, 0, 0, 0.75); g.lineWidth = 1.8; path(); g.stroke();
      g.strokeStyle = rgb(66, 66, 70, 0.2); g.lineWidth = 7; path(); g.stroke();
      if (o) { g.save(); g.translate(0, o); g.strokeStyle = rgb(62, 62, 66, 0.95); g.lineWidth = 1.3; g.setLineDash([4.2, 2.6]); path(); g.stroke(); g.translate(0, o * 1.1); path(); g.stroke(); g.restore(); }
    };
    const span = (f, a, b, n = 40) => Array.from({ length: n + 1 }, (_, i) => f(lerp(a, b, i / n)));
    g.fillStyle = rgb(13, 13, 15); g.beginPath(); span((u) => [u, -0.056 - 0.016 * Math.sin(Math.PI * u)], 0, 1).forEach(([u, z], i) => { if (i) g.lineTo(PX(u), PY(z)); else g.moveTo(PX(u), PY(z)); }); g.lineTo(PX(1), PY(-0.1)); g.lineTo(PX(0), PY(-0.1)); g.fill();
    seam(span((u) => [u, S.toeCap(Math.sin((2 * u - 1) * Math.PI / 2))], 0.02, 0.98));
    seam(span((u) => [u, -0.056 - 0.016 * Math.sin(Math.PI * u)], 0.01, 0.99), -3.2);
    for (const sg of [1, -1]) {
      const edge = span((z) => [S.uOf(sg * 0.032, z), z], -0.012, 0.099, 24); edge.push(...span((t) => [S.uOf(sg * 0.032 * Math.cos(t), 0.099 + 0.014 * Math.sin(t)), 0.099 + 0.014 * Math.sin(t)], 0, Math.PI / 2, 10));
      seam(edge, 0);
      g.save(); g.strokeStyle = rgb(62, 62, 66, 0.95); g.lineWidth = 1.3; g.setLineDash([4.2, 2.6]); for (const off of [0.0032, 0.0062]) { g.beginPath(); span((z) => [S.uOf(sg * (0.032 + off), z), z], -0.012, 0.1, 24).forEach(([u, z], i) => { if (i) g.lineTo(PX(u), PY(z)); else g.moveTo(PX(u), PY(z)); }); g.stroke(); } g.restore();
      g.setLineDash([]); g.strokeStyle = rgb(0, 0, 0, 0.7); g.lineWidth = 2.6; g.beginPath(); span((z) => [S.uOf(sg * 0.0175, z), z], -0.012, 0.106, 20).forEach(([u, z], i) => { if (i) g.lineTo(PX(u), PY(z)); else g.moveTo(PX(u), PY(z)); }); g.stroke();
      for (const z of S.rows) { const x = PX(S.uOf(sg * 0.0255, z)), y = PY(z); g.fillStyle = rgb(58, 58, 62); g.beginPath(); g.arc(x, y, 4.3, 0, 7); g.fill(); g.fillStyle = rgb(4, 4, 4); g.beginPath(); g.arc(x, y, 2.6, 0, 7); g.fill(); }
      seam(span((t) => [S.uOf(sg * lerp(0.034, 0.05, t), lerp(-0.012, 0.035, t * t)) + (sg > 0 ? 1 : -1) * 0.2 * t * t, lerp(-0.012, 0.035, t * t)], 0, 1, 16));
    }
    for (let r = 0; r < 3; r++) for (let i = -4; i <= 4; i++) { const u = 0.5 + i * 0.034 + (r % 2) * 0.017, z = 0.171 - r * 0.0105 - 0.02 * (i * 0.034) ** 2 * 40; g.fillStyle = rgb(0, 0, 0, 0.85); g.beginPath(); g.arc(PX(u), PY(z), 1.9, 0, 7); g.fill(); }
    g.save(); g.filter = 'blur(2px)'; for (let i = 0; i < 4; i++) { g.strokeStyle = rgb(70, 70, 74, 0.28); g.lineWidth = 3; g.beginPath(); for (let k = 0; k <= 20; k++) { const u = 0.14 + 0.72 * k / 20, z = 0.104 + i * 0.0075 + 0.004 * Math.sin(k * 0.9 + i * 2) - 0.02 * (u - 0.5) ** 2; if (k) g.lineTo(PX(u), PY(z)); else g.moveTo(PX(u), PY(z)); } g.stroke(); } g.restore();
    for (const [a, b] of [[0, 0.07], [1, 0.93]]) { const gr = g.createLinearGradient(PX(a), 0, PX(b), 0); gr.addColorStop(0, rgb(96, 88, 74, 0.3)); gr.addColorStop(1, rgb(96, 88, 74, 0)); g.fillStyle = gr; g.fillRect(Math.min(PX(a), PX(b)), 0, Math.abs(PX(b) - PX(a)), N); }
    // sole: off-white rubber sidewalls with a moulded line, ribbed round the toe; a darker, cut tread underneath
    g.fillStyle = rgb(222, 219, 207); g.fillRect(0.75 * N, 0, 0.25 * N, N);
    g.fillStyle = rgb(128, 124, 114); g.fillRect(SX(0.6), 0, SX(0.9) - SX(0.6), N);
    g.strokeStyle = rgb(60, 58, 52, 0.8); g.lineWidth = 3; for (let i = 0; i < 60; i++) { const y = i * N / 60; g.beginPath(); g.moveTo(SX(0.62), y); g.lineTo(SX(0.75), y + 12); g.lineTo(SX(0.88), y); g.stroke(); }
    for (const u of [0.05, 0.45]) { g.strokeStyle = rgb(120, 116, 104, 0.8); g.lineWidth = 1.6; g.beginPath(); g.moveTo(SX(u), 0); g.lineTo(SX(u), N); g.stroke(); g.strokeStyle = rgb(250, 248, 240, 0.7); g.beginPath(); g.moveTo(SX(u) + 1.6, 0); g.lineTo(SX(u) + 1.6, N); g.stroke(); }
    for (const u of [0.955, 0.545]) { g.strokeStyle = rgb(110, 106, 96, 0.7); g.lineWidth = 2; g.beginPath(); g.moveTo(SX(u), 0); g.lineTo(SX(u), N); g.stroke(); }
    g.strokeStyle = rgb(150, 146, 134, 0.6); g.lineWidth = 1.4; for (let z = 0.166; z < 0.21; z += 0.0026) for (const [a, b] of [[0.92, 1], [0, 0.09], [0.41, 0.59]]) { g.beginPath(); g.moveTo(SX(a), PY(z)); g.lineTo(SX(b), PY(z)); g.stroke(); }
    const m = new THREE.MeshPhysicalMaterial({ map: canvasTex(c), vertexColors: true, roughness: 0.78, metalness: 0, envMapIntensity: 0.35, specularIntensity: 0.3 });   // (matte, so black leather reads black under an open sky)
    m.name = 'ch_lead_shoe';
    return patch(m, 'ldshoe1', (sh) => {
      Object.assign(sh.uniforms, U); common(sh);
      sh.fragmentShader = sh.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor *= 0.8 + 0.4 * ldTri( vRest * 30.0, ldBw ).b;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 dpx = dFdx( vRest ), dpy = dFdy( vRest ); float h0 = ldTri( vRest * 70.0, ldBw ).r;
            normal = ldBump( normal, vec2( ldTri( ( vRest + dpx ) * 70.0, ldBw ).r - h0, ldTri( ( vRest + dpy ) * 70.0, ldBw ).r - h0 ) * 0.00006, faceDirection ); }`);
    });
  }

  // ---- hair: stacked shells, each cut away by a fine noise so the layers read as short coiled strands ----
  function shell(spec) {
    const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, color: new THREE.Color(spec.hair.color), roughness: 1, metalness: 0, specularIntensity: 0.12, envMapIntensity: 0.6 });
    m.name = 'ch_lead_hair';
    return patch(m, 'ldshell2', (sh) => {
      Object.assign(sh.uniforms, U); common(sh, HAIR + `float ldCoil( vec3 p, vec3 bw ) { return 0.72 * clamp( ( ldTri( p * 19.0, bw ).b - 0.3 ) * 2.4, 0.0, 1.0 ) + 0.28 * ( 1.0 - ldTri( p * 23.0, bw ).r ); }`);
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
          vec3 ldBase = vRest - normalize( vRestN ) * vLd.y; vec2 ldH = ldHair( ldBase ); ldH.y *= 0.72 + 0.56 * ldTri( ldBase * 6.0, ldBw ).g;
          float ldT = clamp( vLd.y / max( ldH.y, 1e-4 ), 0.0, 1.3 );
          float ldSc = mix( 3.2, 1.0, smoothstep( 0.0022, 0.006, ldH.y ) ); float ldN = ldCoil( ldBase * ldSc, ldBw );
          if ( ldT > 1.0 || ldN > ldH.x * ( 1.12 - 0.85 * ldT * ldT ) ) discard;
          diffuseColor.rgb *= ( 0.5 + 1.4 * ldT ) * ( 0.6 + 0.8 * ldTri( vRest * 9.0, ldBw ).g );`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          { vec3 dpx = dFdx( vRest ), dpy = dFdy( vRest ); normal = ldBump( normal, vec2( ldCoil( ( ldBase + dpx ) * ldSc, ldBw ) - ldN, ldCoil( ( ldBase + dpy ) * ldSc, ldBw ) - ldN ) * 0.0011 / ldSc, faceDirection ); }`);
    });
  }

  // ---- eyes: dark brown iris with a soft limbus, off-white sclera reddening toward the corners, a wet surface ----
  function leadEye(spec) {
    if (cache.has('eye')) return cache.get('eye');
    const N = 256, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), h = N / 2;
    const gr = g.createRadialGradient(h, h, N * 0.16, h, h, h); gr.addColorStop(0, '#b9b0a3'); gr.addColorStop(0.6, '#a39585'); gr.addColorStop(1, '#6f554a'); g.fillStyle = gr; g.fillRect(0, 0, N, N);
    g.strokeStyle = 'rgba(150,60,50,0.25)'; g.lineWidth = 1; for (let i = 0; i < 26; i++) { const a = h2(i, 1, 91) * 6.28, r0 = N * 0.3, r1 = N * (0.38 + 0.1 * h2(i, 2, 91)); g.beginPath(); g.moveTo(h + Math.cos(a) * r1, h + Math.sin(a) * r1); g.quadraticCurveTo(h + Math.cos(a + 0.2) * (r0 + r1) / 2, h + Math.sin(a + 0.2) * (r0 + r1) / 2, h + Math.cos(a + 0.1) * r0, h + Math.sin(a + 0.1) * r0); g.stroke(); }
    const col = new THREE.Color(spec.eyes).convertLinearToSRGB(), css = (k) => `rgb(${Math.round(Math.min(255, col.r * 255 * k))},${Math.round(Math.min(255, col.g * 255 * k))},${Math.round(Math.min(255, col.b * 255 * k))})`;
    const ri = N * 0.25; g.fillStyle = '#120b07'; g.beginPath(); g.arc(h, h, ri + 2.5, 0, 7); g.fill();
    const ig = g.createRadialGradient(h, h, ri * 0.3, h, h, ri); ig.addColorStop(0, css(1.25)); ig.addColorStop(0.75, css(0.8)); ig.addColorStop(1, css(0.32)); g.fillStyle = ig; g.beginPath(); g.arc(h, h, ri, 0, 7); g.fill();
    for (let i = 0; i < 90; i++) { const a = i / 90 * Math.PI * 2 + h2(i, 3, 91) * 0.05; g.strokeStyle = h2(i, 4, 91) < 0.5 ? css(0.5) : css(2.2); g.globalAlpha = 0.35; g.lineWidth = 1; g.beginPath(); g.moveTo(h + Math.cos(a) * ri * 0.4, h + Math.sin(a) * ri * 0.4); g.lineTo(h + Math.cos(a) * ri * 0.96, h + Math.sin(a) * ri * 0.96); g.stroke(); } g.globalAlpha = 1;
    g.fillStyle = '#030303'; g.beginPath(); g.arc(h, h, ri * 0.4, 0, 7); g.fill();
    { const sh = g.createLinearGradient(0, N * 0.18, 0, N * 0.62); sh.addColorStop(0, 'rgba(20,10,6,0.85)'); sh.addColorStop(1, 'rgba(20,10,6,0)'); g.fillStyle = sh; g.fillRect(0, 0, N, N); }   // the shade of the upper lid and lashes
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    const m = new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 0.25, specularIntensity: 0.5 }); m.name = 'ch_lead_eye';
    cache.set('eye', m); return m;
  }

  // ---- nails ----
  const nail = () => { const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.32, metalness: 0, clearcoat: 0.35, clearcoatRoughness: 0.25, specularIntensity: 0.7 }); m.name = 'ch_lead_nail'; return m; };

  return { skin: once('skin', skin), rib: once('rib', rib), nail: once('nail', nail), denim: once('denim', denim), belt: once('belt', belt), shoe: once('shoe', shoe), shell: once('shell', shell), eye: (spec) => leadEye(spec), U, tDet };
}
