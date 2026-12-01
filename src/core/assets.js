// Cached loaders. Everything under /assets is CC0 (see CREDITS.md).
import * as THREE from 'three';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export function makeAssets() {
  const cache = new Map();
  const texLoader = new THREE.TextureLoader();
  const hdrLoader = new HDRLoader();
  const gltfLoader = new GLTFLoader();
  const api = {
    pending: 0,
    // texture(url, { srgb, repeat: [u, v], aniso, wrap }) -> THREE.Texture (fills in when loaded)
    texture(url, opts = {}) {
      const key = 't:' + url + JSON.stringify(opts);
      if (cache.has(key)) return cache.get(key);
      api.pending++;
      const t = texLoader.load(url, () => { api.pending--; }, undefined, () => { api.pending--; console.error('[assets] texture failed: ' + url); });
      t.colorSpace = opts.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
      if (opts.wrap !== false) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
      if (opts.repeat) t.repeat.set(opts.repeat[0], opts.repeat[1]);
      t.anisotropy = opts.aniso ?? 8;
      cache.set(key, t);
      return t;
    },
    // hdr(url) -> Promise<DataTexture> (equirectangular, linear)
    hdr(url) {
      const key = 'h:' + url;
      if (cache.has(key)) return cache.get(key);
      api.pending++;
      const p = hdrLoader.loadAsync(url).then((t) => { t.mapping = THREE.EquirectangularReflectionMapping; return t; }).finally(() => { api.pending--; });
      cache.set(key, p);
      return p;
    },
    // gltf(url) -> Promise<THREE.Group> (a fresh clone each call; geometry and materials shared)
    gltf(url) {
      const key = 'g:' + url;
      if (!cache.has(key)) {
        api.pending++;
        cache.set(key, gltfLoader.loadAsync(url).then((g) => g.scene).finally(() => { api.pending--; }));
      }
      return cache.get(key).then((scene) => scene.clone(true));
    },
  };
  return api;
}

// Where is the sun in an equirect HDR? Measured from the pixels, in equirect angles:
// returns { u, v } of the luminance-weighted centre of the brightest region (u, v in 0..1,
// v = 0 at the first data row). The renderer turns this into a rotation and then VERIFIES it
// by reading back a render, because row order and seam conventions are easy to get wrong.
// linear: decode half floats to real radiance first. Without it the half-float bit patterns are
// compared directly, which is how the dusk sky was measured (kept, so that sky stays where it was);
// with it, the sun is found even in a sky full of bright cloud.
export function brightestUV(tex, linear = false) {
  const { data, width, height } = tex.image;
  const ch = data.length / (width * height);
  const step = Math.max(1, Math.floor(width / 512));
  const half = linear && data instanceof Uint16Array;
  const px = half ? (i) => THREE.DataUtils.fromHalfFloat(data[i]) : (i) => data[i];
  const lum = (i) => px(i) * 0.2126 + px(i + 1) * 0.7152 + px(i + 2) * 0.0722;
  let best = 0;
  for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) best = Math.max(best, lum((y * width + x) * ch));
  const thresh = best * 0.5;
  let cs = 0, sn = 0, sv = 0, sw = 0;
  for (let y = 0; y < height; y += step) for (let x = 0; x < width; x += step) {
    const l = lum((y * width + x) * ch); if (l < thresh) continue;
    const a = ((x + 0.5) / width) * Math.PI * 2; // circular mean so the seam cannot split it
    cs += Math.cos(a) * l; sn += Math.sin(a) * l; sv += ((y + 0.5) / height) * l; sw += l;
  }
  let u = Math.atan2(sn, cs) / (Math.PI * 2); if (u < 0) u += 1;
  return { u, v: sv / sw };
}
