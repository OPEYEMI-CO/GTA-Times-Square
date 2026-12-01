// Sky dome + image-based lighting from a CC0 sky HDRI, with the sun rotated to where the
// level (or the time-of-day preset) says it is. The lookup is written out explicitly here (not left
// to engine defaults), so the convention is in one place; the first verification render checks it
// against the picture. One dome serves every preset: load(url) reads a sky image and measures
// where its sun is, use(entry, azimuth) puts that image on the dome with its sun at that bearing.
import * as THREE from 'three';
import { brightestUV } from './assets.js';

const HDR_URL = '/assets/core/belfast_sunset_puresky/belfast_sunset_puresky_2k.hdr';

export async function createSky(G, url = HDR_URL) {
  const loaded = new Map();
  async function load(u) {
    if (loaded.has(u)) return loaded.get(u);
    const tex = await G.assets.hdr(u);
    tex.mapping = THREE.UVMapping; tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
    const sunUV = brightestUV(tex, u !== HDR_URL);
    // v = 0 is the first data row: the zenith when the image is not flipped
    const elevation = (tex.flipY ? sunUV.v - 0.5 : 0.5 - sunUV.v) * Math.PI;
    const e = { url: u, tex, sunUV, elevation };
    loaded.set(u, e); return e;
  }
  const first = await load(url);
  const tex = first.tex, sunUV = first.sunUV;
  const [sx, , sz] = G.level.sun.dir;
  const targetAz = Math.atan2(sz, sx);
  const srcAz = (sunUV.u - 0.5) * Math.PI * 2;
  const uniforms = {
    uMap: { value: tex },
    uRot: { value: targetAz - srcAz },
    uFlipV: { value: tex.flipY ? 0 : 1 },
    uIntensity: { value: 0.5 },
    uHorizon: { value: new THREE.Color(0x6a5a6e) },
    // a second sky crossfaded over the first (the weather's overcast): uMix 0..1, uK2 its gain against uIntensity
    uMap2: { value: tex }, uRot2: { value: 0 }, uFlipV2: { value: 0 }, uMix: { value: 0 }, uK2: { value: 1 },
    // colour of the dome: saturation and contrast about mid grey (1 = the image as shot); a time-of-day preset sets them (sky.sat, sky.contrast)
    uSat: { value: 1 }, uCon: { value: 1 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false, toneMapped: true,
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
        gl_Position = vec4(p.xy, p.w, p.w);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uMap; uniform float uRot; uniform float uFlipV; uniform float uIntensity; uniform vec3 uHorizon;
      uniform sampler2D uMap2; uniform float uRot2; uniform float uFlipV2; uniform float uMix; uniform float uK2; uniform float uSat; uniform float uCon;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float u = (atan(d.z, d.x) - uRot) / 6.28318530718 + 0.5;
        float v = asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
        v = mix(v, 1.0 - v, uFlipV);
        // Below the horizon the pure-sky HDRI is a mirrored smear; fade it to haze instead.
        vec3 c = texture2D(uMap, vec2(u, clamp(v, 0.0, 1.0))).rgb;
        if (uMix > 0.001) {
          float u2 = (atan(d.z, d.x) - uRot2) / 6.28318530718 + 0.5, v2 = asin(clamp(d.y, -1.0, 1.0)) / 3.14159265359 + 0.5;
          v2 = mix(v2, 1.0 - v2, uFlipV2);
          c = mix(c, texture2D(uMap2, vec2(u2, clamp(v2, 0.0, 1.0))).rgb * uK2, uMix);
        }
        if (uSat != 1.0 || uCon != 1.0) {
          float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
          c = max(mix(vec3(l), c, uSat), 0.0);
          float lc = pow(max(l, 1e-4), uCon) * pow(0.25, 1.0 - uCon);      // contrast about a quarter of the sky's white
          c *= lc / max(l, 1e-4);
        }
        float below = 1.0 - smoothstep(-0.12, 0.0, d.y);
        c = mix(c, uHorizon * 0.35, below);
        gl_FragColor = vec4(c * uIntensity, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), mat);
  dome.name = 'sky_dome'; dome.frustumCulled = false; dome.renderOrder = 1000; // Fill only sky pixels after opaque city geometry has written depth.

  // Image-based lighting: pre-filter a copy of the same dome, so reflections match the sky exactly.
  function buildEnv(renderer) {
    const pm = new THREE.PMREMGenerator(renderer);
    const s = new THREE.Scene();
    const m = mat.clone(); m.uniforms = { ...uniforms, uIntensity: { value: 1 } }; m.toneMapped = false;
    const d = new THREE.Mesh(dome.geometry, m); d.scale.setScalar(50); s.add(d);
    const prevTM = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
    const rt = pm.fromScene(s, 0, 0.1, 200);
    renderer.toneMapping = prevTM; pm.dispose(); m.dispose();
    return rt.texture;
  }
  const sky = { dome, uniforms, buildEnv, sunUV, hdr: tex, elevation: first.elevation, load,
    // Put a loaded sky image on the dome with its sun at azimuth az (atan2(z, x) of the direction toward the sun).
    use(e, az) {
      uniforms.uMap.value = e.tex; uniforms.uFlipV.value = e.tex.flipY ? 0 : 1;
      uniforms.uRot.value = az - (e.sunUV.u - 0.5) * Math.PI * 2;
      sky.hdr = e.tex; sky.sunUV = e.sunUV; sky.elevation = e.elevation;
    },
    // Crossfade a second loaded sky over the dome (k 0..1, gain against the first's intensity); k = 0 removes it.
    overlay(e, az, k, gain = 1) {
      if (e) { uniforms.uMap2.value = e.tex; uniforms.uFlipV2.value = e.tex.flipY ? 0 : 1; uniforms.uRot2.value = az - (e.sunUV.u - 0.5) * Math.PI * 2; }
      uniforms.uMix.value = e ? k : 0; uniforms.uK2.value = gain;
    },
  };
  return sky;
}
