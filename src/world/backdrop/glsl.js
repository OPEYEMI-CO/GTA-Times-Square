// Shared GLSL for the backdrop: hashing, the sky/environment lookup and the haze model.
// Everything in the backdrop is shaded by these three shaders (facades, ground, light points),
// so aerial perspective is identical across them.

import * as THREE from 'three';

// Shader defines for the chosen haze source (see HAZE below).
export function hazeDefines(sceneFog) {
  if (!sceneFog) return {};
  const onePass = /runoffFogV/.test(THREE.ShaderChunk.fog_fragment || '');
  return onePass ? { BD_SCENE_FOG: 1, BD_FOG_ONEPASS: 1 } : { BD_SCENE_FOG: 1 };
}

export const COMMON = /* glsl */`
uniform vec3 uFogCol;      // colour near geometry fades to (the level's own fog colour)
uniform vec4 uFog;         // x: exp2 density near the camera, y: d0 (m) where the slow tail starts, z: tail length (m), w: low-mist strength
uniform vec2 uSkyFade;     // distance range over which haze stops being fog colour and becomes "see the sky behind"
uniform vec3 uSunDir;      // toward the sun
uniform vec3 uSunCol;      // sun colour * intensity / PI
uniform vec3 uAmb;         // flat ambient added to the sky irradiance
uniform samplerCube uEnv;  // scene.environment (PMREM cube with mips) when available
uniform vec3 uEnvP;        // x: 1 if uEnv is valid, y: intensity, z: max lod
uniform float uTime;

float h11(float p) { p = fract(p * 0.1031); p *= p + 33.33; p *= p + p; return fract(p); }
float h21(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1.0, 0.0)), f.x), mix(h21(i + vec2(0.0, 1.0)), h21(i + vec2(1.0, 1.0)), f.x), f.y);
}

// Analytic dusk sky, used only when the scene has no environment map.
vec3 bdSkyAnalytic(vec3 d) {
  float up = clamp(d.y, 0.0, 1.0);
  float w = max(dot(normalize(d.xz + vec2(1e-5)), normalize(uSunDir.xz)), 0.0);
  vec3 c = mix(vec3(0.62, 0.50, 0.52), vec3(0.30, 0.29, 0.38), pow(up, 0.45));
  c += vec3(2.6, 1.25, 0.5) * pow(w, 5.0) * exp(-up * 6.0);
  return c * mix(0.35, 1.0, smoothstep(-0.15, 0.02, d.y));
}
vec3 bdEnv(vec3 d, float lod) {
  vec3 c = uEnvP.x > 0.5 ? textureLod(uEnv, d, lod).rgb : bdSkyAnalytic(d);
  return c * uEnvP.y;
}

// Haze amount 0..1 for a point at distance d and height y. Follows the level's own fog up to
// d0 (so the join with the real buildings is seamless), then a slow exponential tail so the
// skyline keeps some contrast out to a kilometre. A low mist layer thickens it near the ground.
float bdHaze(float d, float y) {
  float dn = min(d, uFog.y);
  float f0 = 1.0 - exp(-uFog.x * uFog.x * dn * dn);
  float mist = 1.0 + uFog.w * exp(-max(y, 0.0) / 38.0);
  return 1.0 - (1.0 - f0) * exp(-max(d - uFog.y, 0.0) * mist / uFog.z);
}
// Writes premultiplied colour: the fog-coloured part of the haze is added, the rest lets the
// real sky show through, so far towers melt into whatever sky the renderer draws.
vec4 bdCompose(vec3 lit, vec3 emis, float d, float y, float up) {
  float f = bdHaze(d, y);
  float s = smoothstep(uSkyFade.x, uSkyFade.y, d) * smoothstep(-0.03, 0.04, up);
  float fe = f * 0.55;                                  // lights punch through haze
  vec3 c = lit * (1.0 - f) + emis * (1.0 - fe) + uFogCol * f * (1.0 - s);
  return vec4(c, 1.0 - f * s);
}
`;

// Where a car (or train) on a run is right now. Needs `uniform float uTime`. The run starts at the
// instance's own position (its low-coordinate end) and is `range` metres long; every car on a lane has
// the same speed, so platoons keep their spacing. xyz: offset along the run, w: metres to the nearer end.
export const TRAVEL = /* glsl */`
vec4 bdTravel(vec2 vel, float phase, float range) {
  float sp = length(vel); vec2 dir = vel / max(sp, 1e-5);
  float s = fract(phase + sp * uTime / range) * range;
  float along = (dir.x + dir.y) > 0.0 ? s : range - s;
  return vec4(abs(dir.x) * along, 0.0, abs(dir.y) * along, min(along, range - along));
}
`;

// Paste into a fragment main(). Inputs: vec3 bdLit, bdEmis; float bdDist, bdY, bdUp (y of the view
// direction). Declares vec4 bdOut.
// With BD_SCENE_FOG the haze is whatever fog the renderer applies to every other material (three's
// fog chunk, or the render module's patched one): it is run on black and on white to recover its
// in-scatter and transmittance, so the backdrop joins the level's own buildings exactly. Beyond
// uSkyFade the in-scatter is replaced by the real sky behind (alpha).
export const HAZE = /* glsl */`
  #ifdef BD_SCENE_FOG
  #ifdef BD_FOG_ONEPASS
    // the render module's fog leaves its result in runoffFogV (rgb in-scatter colour, a amount)
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    #include <fog_fragment>
    #ifdef USE_FOG
      vec3 bdIn = runoffFogV.rgb * runoffFogV.a; float bdT = 1.0 - runoffFogV.a;
    #else
      vec3 bdIn = vec3(0.0); float bdT = 1.0;
    #endif
  #else
    gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
    {
    #include <fog_fragment>
    }
    vec3 bdIn = gl_FragColor.rgb;
    gl_FragColor = vec4(1.0);
    {
    #include <fog_fragment>
    }
    float bdT = clamp(gl_FragColor.r - bdIn.r, 0.0, 1.0);
  #endif
    // only above the horizon: below it the sky dome is not what the haze should turn into
    float bdS = smoothstep(uSkyFade.x, uSkyFade.y, bdDist) * smoothstep(-0.03, 0.04, bdUp);
    vec4 bdOut = vec4(bdLit * bdT + bdEmis * mix(bdT, 1.0, 0.42) + bdIn * (1.0 - bdS), 1.0 - (1.0 - bdT) * bdS);
  #else
    vec4 bdOut = bdCompose(bdLit, bdEmis, bdDist, bdY, bdUp);
  #endif
`;

// Tone-map / encode the un-premultiplied colour, then premultiply (see bdCompose).
export const OUTPUT = /* glsl */`
  float bdA = max(bdOut.a, 1e-3);
  gl_FragColor = vec4(bdOut.rgb / bdA, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * bdOut.a, bdOut.a);
`;
