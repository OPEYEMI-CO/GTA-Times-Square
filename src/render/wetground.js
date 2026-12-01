// A simple procedural wet-ground material for the render showcase. It exists to prove the planar
// mirror: it is a MeshStandardMaterial whose specular image-based light is replaced, on up-facing
// surfaces, by a lookup into G.render.planar (see PLANAR_GLSL in planar.js). The real road and
// puddle materials belong to the materials module; this shows them how to plug in.
import * as THREE from 'three';
import { PLANAR_GLSL } from './planar.js';

const NOISE = /* glsl */`
float wgHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float wgNoise( vec2 p ) {
	vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
	return mix( mix( wgHash( i ), wgHash( i + vec2( 1.0, 0.0 ) ), f.x ), mix( wgHash( i + vec2( 0.0, 1.0 ) ), wgHash( i + vec2( 1.0, 1.0 ) ), f.x ), f.y );
}
float wgFbm( vec2 p ) { float a = 0.5, s = 0.0; for ( int i = 0; i < 4; i ++ ) { s += a * wgNoise( p ); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
float wgPud; float wgFade; vec3 wgWN;
`;

export function makeWetGround(G, { color = 0x1c1d20, sidewalk = false } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0 });
  const pu = G.render && G.render.planar ? G.render.planar.uniforms
    : { tPlanar: { value: null }, uPlanarMatrix: { value: new THREE.Matrix4() }, uPlanarOn: { value: 0 } };
  m.defines = { WG_SIDEWALK: sidewalk ? 1 : 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.tPlanar = pu.tPlanar; sh.uniforms.uPlanarMatrix = pu.uPlanarMatrix; sh.uniforms.uPlanarOn = pu.uPlanarOn;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWPos = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\n' + PLANAR_GLSL + NOISE)
      .replace('#include <roughnessmap_fragment>', /* glsl */`#include <roughnessmap_fragment>
        {
          vec2 wp = vWPos.xz;
          wgFade = 1.0 / ( 1.0 + dot( vViewPosition, vViewPosition ) * 0.0025 );
          float low = wgFbm( wp * 0.19 + 4.0 ) + 0.22 * wgFbm( wp * 0.83 + 3.7 );
          float grain = wgNoise( wp * 55.0 ) * 0.6 + wgNoise( wp * 17.0 ) * 0.4;
          float damp = wgFbm( wp * 0.6 + 9.0 );
          #if WG_SIDEWALK == 1
            wgPud = smoothstep( 0.66, 0.74, low ) * 0.8;
            float joint = 1.0 - smoothstep( 0.0, 0.035, min( abs( fract( wp.x / 1.5 ) - 0.5 ), abs( fract( wp.y / 1.5 ) - 0.5 ) ) * 1.5 );
            roughnessFactor = mix( mix( 0.34, 0.62, damp ) + ( grain - 0.5 ) * 0.2 * wgFade, 0.04, wgPud );
            diffuseColor.rgb *= mix( 0.62 + 0.5 * damp + ( grain - 0.5 ) * 0.25 * wgFade, 0.5, wgPud ) * ( 1.0 - 0.45 * joint );
          #else
            wgPud = smoothstep( 0.615, 0.70, low );
            roughnessFactor = mix( mix( 0.16, 0.42, damp ) + ( grain - 0.5 ) * 0.22 * wgFade, 0.025, wgPud );
            diffuseColor.rgb *= mix( 0.7 + 0.5 * damp + ( grain - 0.5 ) * 0.5 * wgFade, 0.45, wgPud );
          #endif
          roughnessFactor = clamp( roughnessFactor, 0.02, 1.0 );
        }`)
      .replace('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        {
          vec2 wp = vWPos.xz; const float e = 0.004;
          float h0 = wgNoise( wp * 110.0 ) + 0.5 * wgNoise( wp * 31.0 );
          float hx = wgNoise( ( wp + vec2( e, 0.0 ) ) * 110.0 ) + 0.5 * wgNoise( ( wp + vec2( e, 0.0 ) ) * 31.0 );
          float hz = wgNoise( ( wp + vec2( 0.0, e ) ) * 110.0 ) + 0.5 * wgNoise( ( wp + vec2( 0.0, e ) ) * 31.0 );
          vec2 g = vec2( hx - h0, hz - h0 ) / e * 0.0016 * ( 1.0 - wgPud ) * wgFade;
          wgWN = normalize( vec3( - g.x, 1.0, - g.y ) );
          vec3 up = inverseTransformDirection( normal, viewMatrix );
          if ( up.y > 0.5 ) normal = normalize( ( viewMatrix * vec4( wgWN, 0.0 ) ).xyz );
        }`)
      .replace('#include <lights_fragment_maps>', /* glsl */`#include <lights_fragment_maps>
        #if defined( RE_IndirectSpecular )
        {
          vec3 upN = inverseTransformDirection( geometryNormal, viewMatrix );
          float upF = smoothstep( 0.6, 0.95, upN.y );
          if ( uPlanarOn > 0.5 && upF > 0.0 ) {
            float j = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) );
            vec3 pr = samplePlanar( vWPos, vec3( wgWN.x, 0.0, wgWN.z ) * 0.12, material.roughness, j );
            radiance = mix( radiance, pr, upF );
          }
        }
        #endif`);
  };
  m.customProgramCacheKey = () => 'wetground' + (sidewalk ? 1 : 0);
  return m;
}

// ---- rain on standing water --------------------------------------------------------------------------
// The road and pavement materials (src/materials, shader.js) already lay a breath of wind on open water.
// installRainRipples patches those shared materials once more at compile time: drops landing in the
// puddles make rings in the water's normal, so the mirror of the screens, lamps and tail lights in a puddle
// breaks into rings where it rains. Strength follows the returned uniform (G.weather.rain); with no rain
// the added term is multiplied by 0 and the picture is as before. Returns the uniform, or null if the
// material shader no longer has the line this hooks onto (then it warns once and does nothing).
const RIPPLE_GLSL = /* glsl */`
uniform float uRainRip;
vec2 wgRipple(vec2 p, float t) {
  vec2 n = vec2(0.0); const float CELL = 2.4;
  vec2 cell = floor(p * CELL);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = cell + vec2(float(i), float(j));
    float h = fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453), h2 = fract(h * 17.13 + 0.31);
    vec2 d = p - (c + vec2(h, h2)) / CELL;
    float ph = fract(t * (0.8 + 0.7 * h2) + h), r = length(d), R = ph * 0.36;
    float f = clamp((r - R) * 70.0, -3.14159, 3.14159);
    n += d / max(r, 1e-3) * sin(f) * (1.0 - ph) * (1.0 - ph);
  }
  return n;
}
`;
const RIPPLE_HOOK = 'nt.xy += rip * 0.006 * water;';
// In the rain the street is under a continuous sheet of water: what it mirrors (screens, lamps, tail lights, the
// bright overcast) comes back stronger than off a road that is only damp. Hooked onto the mirror's own cap.
const LIFT_HOOK = 'float pm = max(prA.r, max(prA.g, prA.b)), pmC = uRfCeil;';
// Drops pock the thin film on the asphalt, so in the rain the road between the puddles mirrors only a stretched,
// broken streak (rougher mirror lookup, less of it); the open water of a puddle stays a flat, clear mirror and is
// the thing that is lifted. That keeps the puddles the most mirror-like thing on a rainy street.
const ROUGH_HOOK = 'rfRoughM = mix(mix(rough, min(rough, uRfP2.y * 1.6), damp * 0.6), 0.022, water);';
export function installRainRipples(G) {
  if (!G.mats || G.mats.isStub || !G.mats.get) return null;
  const u = { value: 0 }; let ok = true;
  const names = ['asphalt_wet', 'sidewalk_concrete', 'curb', 'alley_concrete', 'road_paint_white', 'road_paint_yellow'];
  for (const n of names) {
    if (!G.mats.names?.includes(n)) continue;
    const m = G.mats.get(n), prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
    if (m.userData.wgRipple) continue; m.userData.wgRipple = true;
    m.onBeforeCompile = (sh, r) => {
      prev.call(m, sh, r);
      if (!sh.fragmentShader.includes(RIPPLE_HOOK) || !sh.fragmentShader.includes(ROUGH_HOOK) || !sh.fragmentShader.includes(LIFT_HOOK)) { if (ok) console.warn('[wetground] road shader changed: no rain rings in puddles'); ok = false; return; }
      sh.uniforms.uRainRip = u;
      sh.fragmentShader = (RIPPLE_GLSL + sh.fragmentShader)
        .replace(RIPPLE_HOOK, RIPPLE_HOOK + '\n    nt.xy += wgRipple(xz, uTime) * 0.22 * water * uRainRip;')
        .replace(ROUGH_HOOK, ROUGH_HOOK + '\n  rfRoughM = mix(rfRoughM, max(rfRoughM, 0.19), uRainRip * (1.0 - water));')
        // (wave 3: no lift. The puddles stay the clearest mirror by being flat, not by a gain: the 1.45x saturation and
        // up to 4.35x brightness they were given in the rain are gone. Between them the pocked film mirrors less.)
        .replace(LIFT_HOOK, 'pr *= 1.0 - 0.35 * uRainRip * (1.0 - rfWater);\n  ' + LIFT_HOOK);
    };
    m.customProgramCacheKey = () => (prevKey ? prevKey.call(m) : '') + '|wgrip';
    m.needsUpdate = true;
  }
  return u;
}
