// Fallback material library, used until src/materials/index.js exists (and in any showcase
// where it fails to load). Same names and the same get() signature as the real library, with
// flat colours, so every module can call G.mats.get(name) from the first minute.
import * as THREE from 'three';

// name: [colour, roughness, metalness, extra]
export const MATERIAL_NAMES = {
  asphalt_wet: [0x16171a, 0.35, 0], asphalt_dry: [0x2a2b2e, 0.9, 0], asphalt_patch: [0x1f2023, 0.6, 0],
  sidewalk_concrete: [0x77736c, 0.8, 0], curb: [0x8b877f, 0.75, 0], alley_concrete: [0x4a4845, 0.7, 0],
  road_paint_white: [0xd8d6cf, 0.6, 0], road_paint_yellow: [0xd2a21e, 0.6, 0],
  brick_red: [0x7a3b2c, 0.85, 0], brick_brown: [0x5b4234, 0.85, 0], brick_tan: [0x9a7f62, 0.85, 0], brick_painted: [0xb9b3a6, 0.8, 0],
  stone_limestone: [0xa59d8c, 0.8, 0], stone_granite: [0x55555a, 0.5, 0], concrete_panel: [0x7f7e7a, 0.8, 0], concrete_dirty: [0x5e5c58, 0.85, 0],
  stucco: [0xb7a892, 0.9, 0], terracotta: [0x9c5a3c, 0.7, 0],
  metal_dark: [0x1c1d20, 0.45, 0.9], metal_galvanized: [0x8d9399, 0.4, 0.9], metal_rusty: [0x5a3a26, 0.8, 0.5],
  metal_painted_green: [0x1f3d2c, 0.5, 0.4], metal_painted_black: [0x0e0e10, 0.45, 0.5], metal_painted_red: [0x8c1d18, 0.45, 0.4],
  metal_painted_blue: [0x1e3a66, 0.45, 0.4], metal_painted_yellow: [0xc79a12, 0.5, 0.4], chrome: [0xd6d8da, 0.08, 1], aluminium: [0xa9adb0, 0.3, 1],
  cast_iron: [0x2b2a2b, 0.6, 0.7], glass_window: [0x0c1218, 0.05, 0, { transparent: true, opacity: 0.55 }],
  glass_storefront: [0x1a2228, 0.04, 0, { transparent: true, opacity: 0.3 }], glass_dark: [0x05070a, 0.06, 0.2],
  rubber: [0x0d0d0e, 0.9, 0], plastic_black: [0x111214, 0.5, 0], plastic_white: [0xd9d9d6, 0.5, 0], plastic_red: [0xa01c16, 0.45, 0],
  plastic_blue: [0x1c4c9c, 0.45, 0], plastic_orange: [0xe0621a, 0.5, 0], plastic_green: [0x1d6b3a, 0.5, 0],
  wood_painted: [0x4a3526, 0.7, 0], wood_plank: [0x6b5137, 0.8, 0], wood_dark: [0x2c2019, 0.7, 0], plywood: [0x9a7b52, 0.85, 0],
  fabric_awning: [0x7a1a1a, 0.9, 0], fabric_canvas: [0x8a8474, 0.95, 0], tarp_blue: [0x1b4a8c, 0.6, 0], cardboard: [0x8b6a45, 0.95, 0],
  tile_white: [0xcfcdc6, 0.25, 0], tile_green: [0x1f4a3c, 0.25, 0], tile_black: [0x111112, 0.2, 0], roof_tar: [0x1a1a1c, 0.9, 0], gravel: [0x55524d, 1, 0],
  dirt: [0x3a3128, 1, 0], soil_planter: [0x2a221b, 1, 0], leaves: [0x2e4a24, 0.8, 0], bark: [0x3a2d22, 0.9, 0],
  emissive_warm: [0x000000, 0.5, 0, { emissive: 0xffc98a, emissiveIntensity: 3 }], emissive_cool: [0x000000, 0.5, 0, { emissive: 0xbfd8ff, emissiveIntensity: 3 }],
  emissive_sodium: [0x000000, 0.5, 0, { emissive: 0xffa040, emissiveIntensity: 4 }],
};

export function makeStubMats() {
  const cache = new Map();
  const api = {
    isStub: true,
    names: Object.keys(MATERIAL_NAMES),
    uniforms: { uWetness: { value: 0.85 }, uTime: { value: 0 } },
    // get(name) -> shared material. get(name, { color, key }) -> a cached variant with another colour.
    get(name, opts) {
      const key = name + (opts ? JSON.stringify(opts) : '');
      if (cache.has(key)) return cache.get(key);
      const def = MATERIAL_NAMES[name] || [0xff00ff, 0.6, 0];
      if (!MATERIAL_NAMES[name]) console.warn('[mats] unknown material: ' + name);
      const m = new THREE.MeshStandardMaterial({ color: opts?.color ?? def[0], roughness: def[1], metalness: def[2], ...(def[3] || {}) });
      m.name = name;
      cache.set(key, m);
      return m;
    },
    // Emissive material for signs, lamps, lit windows. color in hex; intensity in nits-ish (1..20).
    emissive(color, intensity = 4) {
      const key = 'em' + color + ':' + intensity;
      if (!cache.has(key)) { const m = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: color, emissiveIntensity: intensity, roughness: 0.6 }); m.name = 'emissive'; cache.set(key, m); }
      return cache.get(key);
    },
    // Standing-water depth 0..1 at a road position (same field the wet-asphalt shader draws).
    puddleAt() { return 0; },
    update() {},
  };
  return api;
}
