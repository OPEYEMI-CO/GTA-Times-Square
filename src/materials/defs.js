// What each material is made of. `set` names a texture set (scanned CC0 or procedural),
// `scale` is metres per texture repeat, `color` is the nominal colour the material should read as.
//
// Fields (all optional except set):
//   kind      0 generic triplanar, 1 asphalt, 2 sidewalk, 3 kerb, 4 road paint, 5 generic ground, 6 glass
//   recolor   0..1: how far to pull the scan's average colour toward `color` (0 keeps the scan)
//   mul       extra albedo multiplier
//   rough     [mul, add] applied to the roughness map        metal   metalness
//   nor       normal strength                                por     porosity: how much it darkens when wet
//   macro     large-scale colour / roughness variation       grime   dirt in crevices, streaks, splash zone
//   paint     0..1 cover of a paint layer in `paintColor` over the base, paintRough its roughness
//   wetHi/wetLo  wet roughness on high points / in pits (ground kinds), relief: stones poking out of puddle rims
//   wet       scale on the global wetness (0 = always dry)
const PA = '/assets/materials/';
// res: colour and normal map size; armRes: the packed AO / roughness / metal map (it carries no fine detail, so it can stay smaller)
const ph = (id, res = '1k', diff = 'diff', armRes = res) => ({ alb: `${PA}${id}/${id}_${diff}_${res}.jpg`, nor: `${PA}${id}/${id}_nor_gl_${res}.jpg`, arm: `${PA}${id}/${id}_arm_${armRes}.jpg` });

export const SETS = {
  asphalt: ph('asphalt_02', '2k'),
  sidewalk: ph('brushed_concrete', '2k'),
  brick_red: ph('red_brick_03'),
  brick_mixed: ph('brick_wall_001', '1k', 'diffuse'),
  brick_tan: ph('brown_brick_02'),
  // 2k where one repeat covers 2 m or more of wall (a 1k scan there is under 520 px per metre, soft at arm's length)
  limestone: ph('sandstone_blocks_08', '2k', 'diff', '1k'),
  concrete: ph('concrete_wall_008', '2k', 'diff', '1k'),
  concrete_floor: ph('concrete_floor_02', '2k', 'diff', '1k'),
  plaster: ph('painted_plaster_wall', '2k', 'diff', '1k'),
  rust: ph('rusty_metal_04'),
  planks: ph('weathered_brown_planks'),
  plywood: ph('plywood'),
  bark: ph('bark_brown_02'),
  steel: { alb: `${PA}Metal009/Metal009_1K-JPG_Color.jpg`, nor: `${PA}Metal009/Metal009_1K-JPG_NormalGL.jpg`, arm: `${PA}Metal009/Metal009_1K-JPG_Roughness.jpg`, roughOnly: true },
};

const paintedMetal = (color) => ({ set: 'rust', scale: 2.0, metal: 0.85, texMetal: 1, paint: 0.93, paintColor: color, paintRough: 0.4, por: 0.1, macro: 0.3, grime: 0.45, nor: 0.8 });
const plastic = (color, rough = 0.42) => ({ set: 'grain', scale: 0.35, color, rough: [rough * 2, 0], nor: 0.35, por: 0.05, macro: 0.3, grime: 0.6 });
const tile = (color) => ({ set: 'tile', scale: 0.6, color, rough: [1, 0], nor: 1, por: 0.1, macro: 0.2, grime: 0.5 });

export const DEFS = {
  // ---- ground
  asphalt_wet: { set: 'asphalt', kind: 1, scale: 3.0, mul: 0.9, nor: 1.9, detail: 0.8, por: 1, wetHi: 0.31, wetLo: 0.078, relief: 0.55 },
  asphalt_dry: { set: 'asphalt', kind: 1, scale: 3.0, mul: 0.9, nor: 2.1, detail: 1.1, por: 1, wetHi: 0.34, wetLo: 0.08, relief: 0.55, wet: 0 },
  asphalt_patch: { set: 'asphalt', kind: 1, scale: 2.2, mul: 0.6, nor: 0.9, rough: [0.92, 0], por: 1, wetHi: 0.45, wetLo: 0.10, relief: 0.4 },
  sidewalk_concrete: { set: 'sidewalk', kind: 2, scale: 2.5, mul: 0.66, nor: 0.7, detail: 0.25, por: 0.95, wetHi: 0.26, wetLo: 0.07, relief: 0.2 },
  curb: { set: 'sidewalk', kind: 3, scale: 2.5, recolor: 0.55, color: 0x8f8f8c, mul: 1.15, nor: 1.0, por: 0.8, macro: 0.35, grime: 0.85 },
  alley_concrete: { set: 'concrete_floor', kind: 5, scale: 2.0, mul: 0.8, nor: 1.1, por: 0.95, grime: 1, wetHi: 0.5, wetLo: 0.14, relief: 0.35 },
  road_paint_white: { set: 'asphalt', kind: 4, scale: 3.0, mul: 0.9, nor: 1.9, detail: 0.8, por: 1, paintColor: 0xdad8d0, wetHi: 0.31, wetLo: 0.078, relief: 0.55, offset: true },
  road_paint_yellow: { set: 'asphalt', kind: 4, scale: 3.0, mul: 0.9, nor: 1.9, detail: 0.8, por: 1, paintColor: 0xd9a514, wetHi: 0.31, wetLo: 0.078, relief: 0.55, offset: true },
  roof_tar: { set: 'grain', kind: 5, scale: 0.9, color: 0x1c1c1e, rough: [1.7, 0], nor: 1.4, por: 0.5, grime: 0.6, wetHi: 0.4, wetLo: 0.1, relief: 0.2 },
  gravel: { set: 'asphalt', kind: 5, scale: 1.4, recolor: 0.8, color: 0x6a665f, nor: 1.8, por: 0.9, grime: 0, wetHi: 0.55, wetLo: 0.2, relief: 1.2 },
  dirt: { set: 'concrete_floor', kind: 5, scale: 1.7, recolor: 0.9, color: 0x3d3329, nor: 1.4, rough: [1.1, 0.05], por: 1, grime: 0.3, wetHi: 0.55, wetLo: 0.12, relief: 0.6 },
  soil_planter: { set: 'concrete_floor', kind: 0, scale: 0.9, recolor: 1, color: 0x2a221b, nor: 1.8, rough: [1.1, 0.1], por: 1, macro: 0.4, grime: 0.2 },

  // ---- masonry
  brick_red: { set: 'brick_red', scale: 0.9, por: 0.8, macro: 0.3, grime: 0.55, nor: 1.1 },
  brick_brown: { set: 'brick_mixed', scale: 1.25, recolor: 0.45, color: 0x5b4234, por: 0.85, macro: 0.3, grime: 0.6, nor: 1.2 },
  brick_tan: { set: 'brick_tan', scale: 0.8, recolor: 0.35, color: 0x9a7f62, por: 0.85, macro: 0.3, grime: 0.6, nor: 1.1 },
  brick_painted: { set: 'brick_red', scale: 0.9, por: 0.8, macro: 0.25, grime: 0.5, nor: 1.0, paint: 0.9, paintColor: 0xb9b3a6, paintRough: 0.62 },
  stone_limestone: { set: 'limestone', scale: 3.0, recolor: 0.5, color: 0xa59d8c, por: 0.75, macro: 0.25, grime: 0.7, nor: 1.0 },
  stone_granite: { set: 'speckle', scale: 0.22, color: 0x8c8c90, rough: [0.55, 0], nor: 0.3, por: 0.15, macro: 0.12, grime: 0.35 },
  concrete_panel: { set: 'concrete', scale: 2.71, por: 0.8, macro: 0.25, grime: 0.6, nor: 1.0 },
  concrete_dirty: { set: 'concrete', scale: 2.71, mul: 0.72, por: 0.85, macro: 0.4, grime: 1.0, nor: 1.2 },
  stucco: { set: 'plaster', scale: 2.0, recolor: 0.7, color: 0xb7a892, por: 0.75, macro: 0.3, grime: 0.6, nor: 2.0 },
  terracotta: { set: 'limestone', scale: 2.2, recolor: 1, color: 0x94593f, rough: [0.9, 0], por: 0.55, macro: 0.4, grime: 0.6, nor: 1.2 },

  // ---- metals
  metal_dark: { set: 'grain', scale: 0.4, color: 0x1c1d20, metal: 0.85, rough: [0.9, 0], nor: 0.3, por: 0.05, macro: 0.25, grime: 0.4 },
  metal_galvanized: { set: 'steel', scale: 1.1, recolor: 0.6, color: 0x9aa0a6, metal: 0.95, rough: [1.0, 0.08], nor: 0.7, por: 0.05, macro: 0.3, grime: 0.4 },
  metal_rusty: { set: 'rust', scale: 2.0, metal: 0.9, texMetal: 1, por: 0.6, macro: 0.3, grime: 0.4, nor: 1.2 },
  metal_painted_green: paintedMetal(0x1f3d2c),
  metal_painted_black: paintedMetal(0x0e0e10),
  metal_painted_red: paintedMetal(0x8c1d18),
  metal_painted_blue: paintedMetal(0x1e3a66),
  metal_painted_yellow: paintedMetal(0xc79a12),
  chrome: { set: 'flat', scale: 1, color: 0xd6d8da, metal: 1, rough: [0, 0.06], nor: 0, por: 0, macro: 0.5, grime: 0.12 },
  aluminium: { set: 'flat', scale: 1, color: 0xa9adb0, metal: 1, rough: [0, 0.3], nor: 0, por: 0, macro: 0.45, grime: 0.25 },
  cast_iron: { set: 'grain', scale: 0.22, color: 0x2b2a2b, metal: 0.7, rough: [1.25, 0], nor: 1.3, por: 0.3, macro: 0.3, grime: 0.6 },

  // ---- glass
  glass_window: { set: 'flat', kind: 6, color: 0x04070a, rough: [0, 0.035], ior: 2.0, grime: 0.5, physical: true },
  glass_storefront: { set: 'flat', kind: 6, color: 0x0c1418, rough: [0, 0.03], ior: 1.52, grime: 0.35, physical: true, see: true, opacity: 0.1 },
  glass_dark: { set: 'flat', kind: 6, color: 0x010203, rough: [0, 0.05], ior: 1.7, grime: 0.4, physical: true },

  // ---- rubber, plastics
  rubber: { set: 'grain', scale: 0.3, color: 0x0d0d0e, rough: [1.75, 0], nor: 0.6, por: 0.2, macro: 0.2, grime: 0.5 },
  plastic_black: plastic(0x111214, 0.48), plastic_white: plastic(0xd9d9d6), plastic_red: plastic(0xa01c16), plastic_blue: plastic(0x1c4c9c),
  plastic_orange: plastic(0xe0621a, 0.46), plastic_green: plastic(0x1d6b3a),

  // ---- wood
  wood_painted: { set: 'planks', scale: 1.8, por: 0.6, macro: 0.25, grime: 0.5, nor: 1.0, paint: 0.86, paintColor: 0x4a3526, paintRough: 0.55 },
  wood_plank: { set: 'planks', scale: 1.8, recolor: 0.35, color: 0x6b5137, por: 0.85, macro: 0.25, grime: 0.45, nor: 1.1 },
  wood_dark: { set: 'planks', scale: 1.8, recolor: 0.8, color: 0x2c2019, rough: [0.85, 0], por: 0.7, macro: 0.25, grime: 0.4, nor: 1.0 },
  plywood: { set: 'plywood', scale: 1.2, recolor: 0.3, color: 0x9a7b52, por: 0.9, macro: 0.3, grime: 0.6, nor: 1.0 },
  bark: { set: 'bark', scale: 1.0, recolor: 0.3, color: 0x3a2d22, por: 0.7, macro: 0.3, grime: 0.3, nor: 1.5 },

  // ---- fabric, paper, tile, plants
  fabric_awning: { set: 'weave', scale: 0.05, color: 0x7a1a1a, rough: [1.8, 0], nor: 0.7, por: 0.6, macro: 0.32, grime: 0.7 },
  fabric_canvas: { set: 'weave', scale: 0.07, color: 0x8a8474, rough: [1.9, 0], nor: 0.8, por: 0.7, macro: 0.32, grime: 0.75 },
  tarp_blue: { set: 'weave', scale: 0.03, color: 0x1b4a8c, rough: [1.1, 0], nor: 0.35, por: 0.1, macro: 0.3, grime: 0.5 },
  cardboard: { set: 'brushed', scale: 0.12, color: 0x8b6a45, rough: [1.85, 0], nor: 0.45, por: 1, macro: 0.3, grime: 0.6 },
  tile_white: tile(0xcfcdc6), tile_green: tile(0x1f4a3c), tile_black: tile(0x111112),
  leaves: { set: 'grain', scale: 0.6, color: 0x2e4a24, rough: [1.3, 0], nor: 1.5, por: 0.3, macro: 0.7, grime: 0.2 },

  // ---- emitters
  emissive_warm: { emissive: 0xffc98a, intensity: 6 },
  emissive_cool: { emissive: 0xbfd8ff, intensity: 6 },
  emissive_sodium: { emissive: 0xffa040, intensity: 8 },
};
