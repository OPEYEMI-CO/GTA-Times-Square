// What the screens do to the air and the street around them (wave 2, stages 2 and 3).
//
// Everything here follows one measurement taken at load: the mean colour of every advert in the atlas
// (atlasMeans). From it, each frame, comes what every screen is showing right now, and from that:
//
//   ?air=0   stage 2 off
//     - the glow in the air: the area-weighted mean of all the screens, fed to the fog of every material
//       (render/atmosphere.js: airGlow) and to the far haze of the post chain, so distance lifts blacks
//       toward the colour of the square and takes contrast and saturation with it;
//     - a veil round each large screen: one additive card per screen face, a little larger than the
//       screen, whose light falls off with distance outside the screen's edge (a tight skirt plus a wide
//       faint tail) in the mean colour of what the screen shows. A dark advert has no veil; nothing that
//       is not a screen has one.
//   ?cast=0  stage 3 off
//     - the light thrown on the street: eight pooled point lights (render/lights.js through
//       G.render.addLight), one per stretch of each side of the square, whose colour and strength are
//       the mean of the screens in that stretch, so the pavement, the cars and the people change colour
//       as the adverts cut;
//     - the sky over the square: a faint dome of light pollution, brightest low over the roofs and toward
//       the square when seen from outside it.
import * as THREE from 'three';
import { airGlow } from '../../render/atmosphere.js';

// Mean linear colour of each advert of each screen, read once from a quarter-size copy of the atlas.
// Returns meanOf(x, y, w, h) (atlas pixels) for anything else in it.
export function atlasMeans(canvas, ATLAS, screens) {
  const N = 1024, k = N / ATLAS, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(canvas, 0, 0, N, N);
  const d = x.getImageData(0, 0, N, N).data, lin = new Float32Array(256);
  for (let i = 0; i < 256; i++) { const v = i / 255; lin[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
  const meanOf = (px, py, pw, ph) => {
    const x0 = Math.min(N - 1, Math.ceil(px * k)), x1 = Math.max(x0 + 1, Math.floor((px + pw) * k)), y0 = Math.min(N - 1, Math.ceil(py * k)), y1 = Math.max(y0 + 1, Math.floor((py + ph) * k));
    let r = 0, g = 0, b = 0, n = 0;
    for (let yy = y0; yy < y1; yy++) for (let xx = x0, i = (yy * N + x0) * 4; xx < x1; xx++, i += 4) { r += lin[d[i]]; g += lin[d[i + 1]]; b += lin[d[i + 2]]; n++; }
    return [r / n, g / n, b / n];
  };
  for (const s of screens) { s.means = []; for (let f = 0; f < s.frames; f++) s.means.push(meanOf(s.cx + f * s.cw, s.cy, s.cw, s.ch)); }
  return meanOf;
}

const sstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (a, n) => a - n * Math.floor(a / n);

export function createAir(G, { list, segs, point, group, uTime, uDyn = { value: 1 }, lvl, take }) {
  const P = G.params, airOn = P.air !== '0', cast = P.cast !== '0';
  const CG = Number(P.castgain) > 0 ? Number(P.castgain) : 1, CSAT = Number(P.castsat) >= 0 && P.castsat ? Number(P.castsat) : 0.2;
  const AIR = Number(P.airglow) >= 0 && P.airglow ? Number(P.airglow) : 0.5, VEIL = Number(P.veil) >= 0 && P.veil ? Number(P.veil) : 1;
  for (const s of list) { if (!s.means) { const c = s.rgb || [0.5, 0.5, 0.5]; s.means = [[c[0] * 0.4, c[1] * 0.4, c[2] * 0.4]]; s.gain = s.gain ?? 1; s.period = 8; s.phase = 0; s.frames = 1; } s.area = s.w * s.h; }

  // what a screen shows right now -> out[0..2] (linear, the screen's own gain included; the shader's cycle and takeover, restated)
  const out = [0, 0, 0];
  function showing(s, t) {
    const dyn = uDyn.value > 0.5, m = s.means[dyn ? Math.min(s.means.length - 1, Math.floor(mod(t / s.period + s.phase * s.frames, s.frames))) : 0];   // (animation off: the first advert, still)
    out[0] = m[0]; out[1] = m[1]; out[2] = m[2];
    if (dyn && s.group > 0) {
      const tt = t + 60 + (s.group > 1 ? 120 : 0), k = mod(tt, 240);   // (index.js: every four minutes, five seconds, wiped)
      if (k < 6) { const dl = (s.z + 200) * 0.004, on = Math.min(1, Math.max(0, (k - dl) / 0.6)) - Math.min(1, Math.max(0, (k - 5 - dl) / 0.6)), a = take[mod(tt, 480) >= 240 ? 1 : 0]; for (let i = 0; i < 3; i++) out[i] += (a[i] - out[i]) * on; }
    }
    out[0] *= s.gain; out[1] *= s.gain; out[2] *= s.gain;
    return out;
  }

  // ---- stage 2: the veil round each large screen -------------------------------------------------
  let veil = null; const uVeil = { value: 0 };
  if (airOn) {
    const pos = [], lp = [], half = [], m0 = [], m1 = [], m2 = [], an = [], idx = [];
    for (const g of segs) {
      const s = g.s, w = g.u1 - g.u0, h = s.y1 - s.y0;
      if (s.kind === 'ticker' || w * h < 45 || !s.means) continue;
      const R = Math.min(10, Math.max(3.5, 0.3 * Math.min(w, h) + 2)), uc = (g.u0 + g.u1) / 2, yc = (s.y0 + s.y1) / 2, yb = Math.max(0.4, s.y0 - R);
      const i = pos.length / 3, M = (f) => { const m = s.means[Math.min(f, s.means.length - 1)]; return [m[0] * s.gain, m[1] * s.gain, m[2] * s.gain]; };
      for (const [u, y] of [[g.u0 - R, yb], [g.u1 + R, yb], [g.u1 + R, s.y1 + R], [g.u0 - R, s.y1 + R]]) {
        pos.push(...point(g.L, u, y, s.d + 0.14)); lp.push(u - uc, y - yc); half.push(w / 2, h / 2, R);
        m0.push(...M(0)); m1.push(...M(1)); m2.push(...M(2)); an.push(s.frames, s.period, s.phase, s.group);
      }
      idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
    }
    if (idx.length) {
      const geo = new THREE.BufferGeometry(), A = (n, a, k) => geo.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
      A('position', pos, 3); A('aP', lp, 2); A('aHalf', half, 3); A('aM0', m0, 3); A('aM1', m1, 3); A('aM2', m2, 3); A('aAnim', an, 4); geo.setIndex(idx); geo.computeBoundingSphere();
      const mat = new THREE.ShaderMaterial({
        uniforms: { uTime, uDyn, uVeil, uTake: { value: take.map((a) => new THREE.Vector3(a[0], a[1], a[2])) } },
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
        vertexShader: /* glsl */`
          attribute vec2 aP; attribute vec3 aHalf; attribute vec3 aM0; attribute vec3 aM1; attribute vec3 aM2; attribute vec4 aAnim;
          uniform float uTime; uniform float uDyn; uniform vec3 uTake[2];
          varying vec2 vP; varying vec3 vHalf; varying vec3 vCol;
          void main() {
            vP = aP; vHalf = aHalf;
            float fi = uDyn > 0.5 ? floor( mod( uTime / aAnim.y + aAnim.z * aAnim.x, aAnim.x ) ) : 0.0;
            vec3 c = fi < 0.5 ? aM0 : fi < 1.5 ? aM1 : aM2;
            if ( uDyn > 0.5 && aAnim.w > 0.5 ) {
              float tt = uTime + 60.0 + ( aAnim.w > 1.5 ? 120.0 : 0.0 ), k = mod( tt, 240.0 ), dl = ( position.z + 200.0 ) * 0.004;
              if ( k < 6.0 ) c = mix( c, mod( tt, 480.0 ) >= 240.0 ? uTake[1] : uTake[0], clamp( ( k - dl ) / 0.6, 0.0, 1.0 ) - clamp( ( k - 5.0 - dl ) / 0.6, 0.0, 1.0 ) );
            }
            vec4 mv = modelViewMatrix * vec4( position, 1.0 );
            vCol = c * exp( mv.z * 0.0012 );                       // (the air takes some of it back with distance)
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */`
          uniform float uVeil; varying vec2 vP; varying vec3 vHalf; varying vec3 vCol;
          void main() {
            float d = length( max( abs( vP ) - vHalf.xy, 0.0 ) ), R = vHalf.z;
            // a tight skirt at the edge and a wide faint tail, both gone by the edge of the card
            float g = 0.16 * exp( - d / ( R * 0.07 ) ) + 0.085 * exp( - d / ( R * 0.36 ) );
            g *= 1.0 - smoothstep( R * 0.6, R, d );
            // on the screen itself the veil is only a little light over the picture's darks
            vec2 in2 = vHalf.xy - abs( vP ); g *= mix( 1.0, 0.3, smoothstep( 0.0, 0.7, min( in2.x, in2.y ) ) );
            gl_FragColor = vec4( vCol * ( g * uVeil ), 1.0 );
          }`,
      });
      veil = new THREE.Mesh(geo, mat); veil.name = 'billboard_veil'; veil.matrixAutoUpdate = false; veil.renderOrder = 3; veil.castShadow = false;
      group.add(veil); G.render?.setPassMask?.(veil, { mirror: false, shadow: false });
    }
  }

  // ---- stage 3: the light the screens throw ------------------------------------------------------
  const zones = [], lights = [];
  let dome = null; const uSky = { value: new THREE.Vector3() }, uToSq = { value: new THREE.Vector3(0, 0, 0) };
  let cx = 0, cz = 0, ca = 0;
  for (const s of list) { cx += s.x * s.area; cz += s.z * s.area; ca += s.area; }
  cx /= ca || 1; cz /= ca || 1;
  if (cast && G.render?.addLight) {
    const m = new Map();
    for (const s of list) {
      if ((s.y0 ?? s.y - s.h / 2) > 30 || s.kind === 'ticker') continue;
      const key = (s.x < cx ? 'w' : 'e') + Math.floor((s.z + 400) / 52);
      const z = m.get(key) || { s: [], a: 0, x: 0, y: 0, z: 0, nx: 0, nz: 0, cur: [0, 0, 0], on: 0 }; m.set(key, z);
      z.s.push(s); z.a += s.area; z.x += s.x * s.area; z.y += s.y * s.area; z.z += s.z * s.area; z.nx += s.nx * s.area; z.nz += s.nz * s.area;
    }
    // every stretch of the square has its light; eight pooled handles (tools/timessquare.mjs holds the spill lights to a
    // handful) are given each frame to the stretches nearest the camera, the eighth fading out as the ninth comes nearer
    for (const z of [...m.values()].sort((a, b) => b.a - a.a)) {
      z.x /= z.a; z.y /= z.a; z.z /= z.a; const n = Math.hypot(z.nx, z.nz) || 1; z.nx /= n; z.nz /= n;
      z.amt = Math.min(1.35, Math.sqrt(z.a / 700));
      // out over the street and well up, so it lights the ground broadly instead of burning a highlight into what is under it;
      // and clear of the red steps, whose glass would mirror a point of light where the real thing mirrors whole screens
      let lx = z.x + z.nx * 7, lz = z.z + z.nz * 7; const ly = Math.min(15, Math.max(10, z.y - 4)), rs = G.level.redSteps;
      let reach = 32;   // (one stretch lights the pavement and the street in front of it, not 60 m of ground)
      if (rs) { const sx = (rs.minX + rs.maxX) / 2, sz = (rs.minZ + rs.maxZ) / 2; let d = Math.hypot(lx - sx, lz - sz); if (d < 48) { const q = 48 / Math.max(d, 0.01); lx = sx + (lx - sx) * q; lz = sz + (lz - sz) * q; d = 48; } reach = Math.min(32, d - 12); }
      z.lp = [lx, ly, lz]; z.reach = reach; z.col = [1, 1, 1]; z.int = 0;
      zones.push(z);
    }
    for (let i = 0; i < Math.min(8, zones.length); i++) lights.push(G.render.addLight({ cat: 'screens', type: 'point', pos: [0, -500, 0], color: 0xffffff, intensity: 0, distance: 30 }));
    // the sky over the square
    dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), new THREE.ShaderMaterial({
      uniforms: { uSky, uToSq }, side: THREE.BackSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
      vertexShader: /* glsl */`varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }`,
      fragmentShader: /* glsl */`
        uniform vec3 uSky; uniform vec3 uToSq; varying vec3 vDir;
        void main() {
          vec3 d = normalize( vDir );
          float e = max( d.y, 0.0 );
          float g = ( 0.65 * exp( - e * 5.0 ) + 0.35 * exp( - e * 1.3 ) ) * smoothstep( -0.12, 0.02, d.y );
          g *= 1.0 + uToSq.z * ( dot( normalize( d.xz + 1e-5 ), uToSq.xy ) * 0.5 - 0.3 );
          gl_FragColor = vec4( uSky * g, 1.0 );
        }`,
    }));
    dome.name = 'sky_glow'; dome.frustumCulled = false; dome.renderOrder = -5; dome.castShadow = false;
    group.add(dome); G.render?.setPassMask?.(dome, { shadow: false });
  }

  const byNear = [];
  const glow = [0, 0, 0], hazeU = () => G.render?.post?.uniforms?.combine?.uHazeGlow?.value;
  let started = false;
  function update(dt) {
    const t = uTime.value, night = 1 - lvl.day, k = started ? Math.min(1, dt * 1.2) : 1; started = true;
    // every screen once: the mean of the whole square, and of each stretch that carries a light
    let r = 0, g = 0, b = 0, a = 0;
    for (let i = 0; i < list.length; i++) { const s = list[i], c = showing(s, t); r += c[0] * s.area; g += c[1] * s.area; b += c[2] * s.area; a += s.area; s._c0 = c[0]; s._c1 = c[1]; s._c2 = c[2]; }
    if (a > 0) { glow[0] += (r / a - glow[0]) * k; glow[1] += (g / a - glow[1]) * k; glow[2] += (b / a - glow[2]) * k; }
    if (airOn) {
      // (the air mixes it: 45% of the way to its own grey)
      const f = AIR * lvl.k * night, gy = (glow[0] * 0.3 + glow[1] * 0.5 + glow[2] * 0.2) * 0.45;
      for (let i = 0; i < 3; i++) airGlow[i] = (glow[i] * 0.55 + gy) * f;
      const h = hazeU(); if (h && night > 0.3) h.setRGB(airGlow[0] * 0.8, airGlow[1] * 0.8, airGlow[2] * 0.8);
      uVeil.value = VEIL * lvl.k * (0.12 + 0.88 * night);
    }
    for (const z of zones) {
      let zr = 0, zg = 0, zb = 0;
      for (const s of z.s) { zr += s._c0 * s.area; zg += s._c1 * s.area; zb += s._c2 * s.area; }
      zr /= z.a; zg /= z.a; zb /= z.a;
      z.cur[0] += (zr - z.cur[0]) * k; z.cur[1] += (zg - z.cur[1]) * k; z.cur[2] += (zb - z.cur[2]) * k;
      const mx = Math.max(z.cur[0], z.cur[1], z.cur[2], 1e-4), lum = z.cur[0] * 0.2126 + z.cur[1] * 0.7152 + z.cur[2] * 0.0722;
      // the colour of the stretch (many screens mix on the way down, so the mean is pale: its saturation is pushed back up); strength by how much light it is
      for (let i = 0; i < 3; i++) z.col[i] = z.cur[i] / mx;
      z.int = Math.min(2000, 2600 * CG * lvl.k * (lum * 0.6 + mx * 0.4) * z.amt) * (0.05 + 0.95 * night);   // (never brighter on the stone than a lamp-lit patch beside it)   // (capped: no one stretch, nor a white slide, floods the street)
      const c = G.camera.position; z.dc = Math.hypot(z.lp[0] - c.x, z.lp[2] - c.z);
    }
    if (lights.length) {
      byNear.length = 0; for (const z of zones) byNear.push(z); byNear.sort((a, b) => a.dc - b.dc);
      const edge = byNear.length > lights.length ? byNear[lights.length].dc : Infinity;
      // A wall of screens lights the street with the mix of everything showing: each stretch's colour is taken halfway to
      // the light-weighted mean of the stretches round the camera, then toward white until its saturation is at most CS
      // (?castsat=, default 0.2): a soft tinted white that still shifts as the adverts change.
      let mr = 0, mg = 0, mb = 0;
      for (let i = 0; i < Math.min(lights.length, byNear.length); i++) { const z = byNear[i], w = z.int + 1e-3; mr += z.col[0] * w; mg += z.col[1] * w; mb += z.col[2] * w; }
      for (let i = 0; i < Math.min(lights.length, byNear.length); i++) {
        const z = byNear[i], c = z.col, m = Math.max(mr, mg, mb, 1e-6);
        let r = 0.5 * c[0] + 0.5 * mr / m, g = 0.5 * c[1] + 0.5 * mg / m, b = 0.5 * c[2] + 0.5 * mb / m;
        const L = 0.2126 * r + 0.7152 * g + 0.0722 * b, hi = Math.max(r, g, b), lo = Math.min(r, g, b);
        if (hi - lo > CSAT * hi) { const f = CSAT * L / Math.max(1e-6, (hi - lo) - CSAT * (hi - L)); r = L + (r - L) * f; g = L + (g - L) * f; b = L + (b - L) * f; }
        const n = Math.max(r, g, b, 1e-6); z.mix = [r / n, g / n, b / n];
      }
      for (let i = 0; i < lights.length; i++) {
        const z = byNear[i], h = lights[i];
        h.pos.set(z.lp[0], z.lp[1], z.lp[2]); h.distance = z.reach; h.color.setRGB(z.mix[0], z.mix[1], z.mix[2]);
        h.intensity = z.int * sstep(0, 20, edge - z.dc);
      }
    }
    if (dome) {
      const c = G.camera.position; dome.position.set(c.x, 0, c.z); dome.visible = night > 0.3;
      const mx = Math.max(glow[0], glow[1], glow[2], 1e-4), f = 0.05 * lvl.k * night;
      // half the colour of the screens, half the sodium and tungsten of the rest of the city
      uSky.value.set(f * (0.5 * glow[0] / mx + 0.5), f * (0.5 * glow[1] / mx + 0.41), f * (0.5 * glow[2] / mx + 0.32));
      const dx = cx - c.x, dz = cz - c.z, dd = Math.hypot(dx, dz) || 1; uToSq.value.set(dx / dd, dz / dd, sstep(60, 400, dd));
    }
  }
  return { on: airOn, cast, veil, dome, lights, zones, glow, showing, update };
}
