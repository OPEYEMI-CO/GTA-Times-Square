// Materials showcase: a wall of 2 m swatch panels (with a sphere in front of each), grouped by
// family, standing on a 40 m x 12 m road strip with kerbs and sidewalks built from the ground
// materials. The strip sits on Alder St's real coordinates (z = -80, between 4th and 5th), so
// lane wear, gutters and puddles are exactly what the game level gets there.
import * as THREE from 'three';

const FAMILIES = [
  ['masonry', ['brick_red', 'brick_brown', 'brick_tan', 'brick_painted', 'stone_limestone', 'stone_granite', 'concrete_panel', 'concrete_dirty', 'stucco', 'terracotta']],
  ['ground', ['asphalt_wet', 'asphalt_dry', 'asphalt_patch', 'sidewalk_concrete', 'curb', 'alley_concrete', 'road_paint_white', 'road_paint_yellow', 'roof_tar', 'gravel', 'dirt', 'soil_planter']],
  ['metal', ['metal_dark', 'metal_galvanized', 'metal_rusty', 'metal_painted_green', 'metal_painted_black', 'metal_painted_red', 'metal_painted_blue', 'metal_painted_yellow', 'chrome', 'aluminium', 'cast_iron']],
  ['glass', ['glass_window', 'glass_storefront', 'glass_dark']],
  ['plastic', ['rubber', 'plastic_black', 'plastic_white', 'plastic_red', 'plastic_blue', 'plastic_orange', 'plastic_green']],
  ['wood', ['wood_painted', 'wood_plank', 'wood_dark', 'plywood', 'bark']],
  ['fabric', ['fabric_awning', 'fabric_canvas', 'tarp_blue', 'cardboard', 'leaves']],
  ['tile', ['tile_white', 'tile_green', 'tile_black']],
  ['emissive', ['emissive_warm', 'emissive_cool', 'emissive_sodium']],
];

export async function showcase(G) {
  const M = G.mats, g = new THREE.Group(); g.name = 'materials_showcase';
  const X0 = 30, X1 = 70, ZC = -80, HALF = 6, CURB = G.level.curbH;
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
  const flat = (w, d, x, y, z) => new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x, y, z);
  const L = X1 - X0, XC = (X0 + X1) / 2;

  // ---- road strip, kerbs, sidewalks ----------------------------------------------------------
  add(flat(L, HALF * 2, XC, 0, ZC), M.get('asphalt_wet'), false);
  for (const s of [-1, 1]) {
    const zk = ZC + s * (HALF + 0.1);
    add(box(L, CURB, 0.2, XC, CURB / 2, zk), M.get('curb'));
    add(box(L, CURB, 3.8, XC, CURB / 2, ZC + s * (HALF + 0.2 + 1.9)), M.get('sidewalk_concrete'));
  }
  // lane markings: double yellow centre line, white edge lines, a crosswalk, a stop bar
  const paintY = 0.004, pw = M.get('road_paint_white'), py = M.get('road_paint_yellow');
  add(flat(L, 0.12, XC, paintY, ZC - 0.11), py, false); add(flat(L, 0.12, XC, paintY, ZC + 0.11), py, false);
  for (const s of [-1, 1]) for (let x = X0 + 1; x < X1 - 6; x += 6) add(flat(3, 0.12, x + 1.5, paintY, ZC + s * 3.5), pw, false);
  for (let i = 0; i < 9; i++) add(flat(0.6, 3.2, 0, paintY, 0).rotateY(Math.PI / 2).translate(X0 + 5.5, 0, ZC - 4.8 + i * 1.2), pw, false);
  add(flat(0.45, HALF - 0.4, X0 + 8.4, paintY, ZC + HALF / 2 + 0.1), pw, false);
  // a utility cut in fresher asphalt, a stretch that never gets wet, and an alley apron
  add(flat(2.4, 1.1, XC + 9, 0.003, ZC + 3.2), M.get('asphalt_patch'), false);
  add(flat(3.0, 2.0, X1 - 2.2, 0.003, ZC - 4.6), M.get('asphalt_dry'), false);
  add(flat(4.0, 3.8, X1 - 2, CURB + 0.003, ZC + HALF + 2.1), M.get('alley_concrete'), false);

  // ---- swatch wall on the north sidewalk, facing south ----------------------------------------
  const names = []; const famStart = {};
  for (const [fam, list] of FAMILIES) { famStart[fam] = names.length; names.push(...list); }
  const ROWS = 3, COLS = Math.ceil(names.length / ROWS), PW = 2, zWall = ZC - HALF - 3.75;
  add(box(L + 0.6, ROWS * PW + 0.5, 0.3, XC, CURB + (ROWS * PW + 0.5) / 2, zWall - 0.15), M.get('concrete_panel'));
  const sph = new THREE.SphereGeometry(0.42, 48, 32);
  const shelf = M.get('metal_dark');
  const slot = (i) => { const c = Math.floor(i / ROWS), r = i % ROWS; return { x: X0 + 1 + c * PW, y: CURB + (ROWS - 1 - r) * PW + 1, c, r }; };
  names.forEach((name, i) => {
    const s = slot(i), mat = M.get(name);
    if (name === 'glass_storefront') {
      // a lit recess behind the plate glass so the interior shows through it
      add(box(1.9, 1.9, 0.02, s.x, s.y, zWall + 0.42), mat, false);
      add(box(1.94, 1.94, 0.02, s.x, s.y, zWall + 0.02), M.get('plastic_white'), false);
      add(box(1.2, 0.5, 0.2, s.x - 0.2, s.y - 0.6, zWall + 0.2), M.get('plastic_red'), false);
      add(box(0.3, 1.1, 0.2, s.x + 0.6, s.y - 0.3, zWall + 0.2), M.get('plastic_blue'), false);
      add(box(1.7, 0.05, 0.3, s.x, s.y + 0.9, zWall + 0.2), M.emissive(0xffd9a8, 5), false);
      G.render.addLight?.({ type: 'point', pos: [s.x, s.y + 0.6, zWall + 0.25], color: 0xffd9a8, intensity: 12, distance: 5 });
    } else add(box(1.94, 1.94, 0.06, s.x, s.y, zWall + 0.03), mat);
    const sm = add(sph.clone().translate(s.x, s.y - 0.5, zWall + 0.75), mat);
    if (name === 'glass_storefront') sm.castShadow = false;
    add(box(0.5, 0.03, 0.9, s.x, s.y - 0.94, zWall + 0.5), shelf);
  });
  G.scene.add(g);

  // ---- light: two sodium street lamps over the strip and a cool sign wash on the wall ---------
  const pole = M.get('metal_galvanized');
  for (const x of [X0 + 10, X1 - 10]) {
    add(new THREE.CylinderGeometry(0.07, 0.1, 8.2, 12).translate(x, 4.1, ZC + HALF + 0.6), pole);
    add(box(0.12, 0.1, 2.2, x, 8.2, ZC + HALF - 0.4), pole);
    add(box(0.5, 0.06, 0.25, x, 8.12, ZC + HALF - 1.4), M.get('emissive_sodium'), false);
    G.render.addLight?.({ type: 'point', pos: [x, 8.0, ZC + HALF - 1.4], color: 0xffb066, intensity: 520, distance: 32, halo: true, haloSize: 1.4 });
  }
  // a row of shop-light washes so every swatch is readable at dusk
  for (let i = 0; i < 7; i++) G.render.addLight?.({ type: 'point', pos: [X0 + 3.2 + i * 5.6, 4.3, zWall + 3.4], color: i % 2 ? 0xdfe8ff : 0xffe2bd, intensity: 150, distance: 13 });

  // ---- variants: colour overrides and object-space mapping, on the south sidewalk -------------
  const vz = ZC + HALF + 2.6;
  add(box(0.9, 0.9, 0.9, XC - 3, CURB + 0.45, vz), M.get('brick_red', { color: 0x4a5a6a }));
  add(box(0.9, 0.9, 0.9, XC - 1.5, CURB + 0.45, vz), M.get('metal_painted_red', { color: 0x6a2c8a }));
  add(box(0.9, 0.9, 0.9, XC, CURB + 0.45, vz), M.get('plastic_orange', { color: 0x10b0a0 }));
  const tilted = add(new THREE.BoxGeometry(0.9, 0.9, 0.9), M.get('wood_plank', { object: true }));
  tilted.position.set(XC + 1.7, CURB + 0.62, vz); tilted.rotation.set(0.5, 0.6, 0.3);
  const tyre = add(new THREE.TorusGeometry(0.3, 0.11, 16, 40), M.get('rubber', { object: true }));
  tyre.position.set(XC + 3.2, CURB + 0.41, vz); tyre.rotation.y = 0.7;
  // a cloned, double-sided library material (an awning sheet seen from both sides)
  const sheetMat = M.get('fabric_awning').clone(); sheetMat.side = THREE.DoubleSide;
  const sheet = add(new THREE.PlaneGeometry(2.4, 1.4, 1, 1), sheetMat);
  sheet.position.set(XC + 6, CURB + 2.3, vz); sheet.rotation.set(-1.15, 0, 0);
  for (const sx of [-1.15, 1.15]) add(new THREE.CylinderGeometry(0.025, 0.025, 2.9, 8).translate(XC + 6 + sx, CURB + 1.45, vz + 0.62), M.get('metal_painted_black'));

  // ---- ?puddledebug=1: mark where puddleAt() says there is water (must sit on the drawn puddles)
  if (G.params.puddledebug) {
    const red = M.emissive(0xff2020, 6), grn = M.emissive(0x20ff40, 4), dot = new THREE.SphereGeometry(0.035, 6, 4);
    const pts = [];
    for (let x = X0 + 0.25; x < X1; x += 0.5) for (let z = ZC - HALF - 3.5; z < ZC + HALF + 3.9; z += 0.5) {
      if (Math.abs(Math.abs(z - ZC) - HALF - 0.1) < 0.3) continue;       // skip the kerb line
      const p = M.puddleAt(x, z); if (p > 0) pts.push([x, G.groundY(x, z), z, p]);
    }
    for (const [mat, test] of [[red, (p) => p >= 0.5], [grn, (p) => p < 0.5]]) {
      const sel = pts.filter((q) => test(q[3])); if (!sel.length) continue;
      const im = new THREE.InstancedMesh(dot, mat, sel.length), m4 = new THREE.Matrix4();
      sel.forEach((q, i) => im.setMatrixAt(i, m4.makeTranslation(q[0], q[1] + 0.03, q[2])));
      im.layers.set(2); g.add(im);
    }
    G.camera.layers.enable(2);
    G.shots.register('mat_top', { cam: [XC, 34, ZC + 0.01], target: [XC, 0, ZC], fov: 50 });
  }

  // ---- named views (the five review shots) ---------------------------------------------------
  const fx = (fam, n = 0) => slot(famStart[fam] + n).x;
  G.shots.register('mat_wall', { cam: [XC, 6.5, ZC + 26], target: [XC, 3.0, zWall], fov: 50 });
  G.shots.register('mat_masonry', { cam: [fx('masonry') + 3.2, 3.2, zWall + 7.2], target: [fx('masonry') + 3.0, 3.15, zWall], fov: 46 });
  G.shots.register('mat_road', { cam: [X1 - 1.5, 1.7, ZC + 1.2], target: [X0, 0.6, ZC - 1.5], fov: 55 });
  G.shots.register('mat_low', { cam: [X0 + 20.5, 0.3, ZC + 0.9], target: [X0, 0.25, ZC - 1.6], fov: 50 });
  G.shots.register('mat_metal', { cam: [fx('metal') + 4.4, 3.2, zWall + 7.6], target: [fx('metal') + 4.2, 3.15, zWall], fov: 46 });
  G.shots.register('mat_kerb', { cam: [XC + 4, 0.9, ZC - HALF + 1.6], target: [XC - 2, 0.1, ZC - HALF - 0.6], fov: 45 });
  return { cam: [XC, 6.5, ZC + 26], target: [XC, 3.0, zWall], fov: 50 };
}
