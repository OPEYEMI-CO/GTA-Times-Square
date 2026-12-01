// Render showcase: a 60 m strip of wet street between two rows of plain stand-in buildings, with
// emissive signs, lamp posts, two headlights and a few test spheres. Everything here is deliberately
// plain geometry: the point is the light, the reflections and the post chain, not the models.
//
// Named views (add &shot=<name>): render_west, render_east, render_low, render_sign.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeWetGround } from './wetground.js';

export async function showcase(G) {
  const scene = G.scene, R = G.render, rng = G.rng.fork('render-showcase');
  const group = new THREE.Group(); group.name = 'render_showcase'; scene.add(group);
  const add = (geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; group.add(m); return m; };
  const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

  const LEN = 60, HALF = 5, SW = 4, CURB = G.level.curbH;

  // ---- ground ----------------------------------------------------------------------------------
  const wet = makeWetGround(G, { color: 0x1c1d20 });
  const road = add(new THREE.PlaneGeometry(LEN + 80, HALF * 2, 1, 1).rotateX(-Math.PI / 2), wet, false);
  road.name = 'road';
  const walkMat = makeWetGround(G, { color: 0x6f6a62, sidewalk: true });
  const kerbMat = new THREE.MeshStandardMaterial({ color: 0x8a857c, roughness: 0.55 });
  for (const s of [-1, 1]) {
    add(box(LEN + 80, CURB, SW, 0, CURB / 2, s * (HALF + 0.3 + SW / 2)), walkMat);
    add(box(LEN + 80, CURB + 0.005, 0.3, 0, CURB / 2, s * (HALF + 0.15)), kerbMat);
  }
  // lane line and a few stop bars, so the road reads as a road
  const paint = new THREE.MeshStandardMaterial({ color: 0xb9b6ad, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const dashes = [];
  for (let x = -LEN / 2 - 30; x < LEN / 2 + 30; x += 9) dashes.push(new THREE.PlaneGeometry(3, 0.12).rotateX(-Math.PI / 2).translate(x, 0.004, 0));
  add(mergeGeometries(dashes), paint, false);

  // ---- stand-in buildings ------------------------------------------------------------------------
  const wallCols = [0x6b4a3c, 0x7c766c, 0x565a60, 0x8a6f58, 0x4f4640, 0x6f6d6a, 0x7a5546];
  const wallNames = ['brick_red', 'brick_brown', 'concrete_panel', 'stone_limestone', 'brick_tan', 'concrete_dirty', 'brick_painted', 'stucco'];
  const realMats = !!(G.mats && !G.mats.isStub && G.params.plain !== '1');
  const zFace = HALF + 0.3 + SW;
  for (const s of [-1, 1]) {
    let x = -LEN / 2 - 30;
    while (x < LEN / 2 + 30) {
      const w = rng.range(9, 17), h = rng.range(13, 34), d = 14;
      // Real wall surfaces when the materials module is loaded (so the light is judged on real
      // brick and stone, not on flat paint); plain colours otherwise.
      const plainCol = rng.pick(wallCols), plainRough = rng.range(0.7, 0.92), wallName = rng.pick(wallNames);
      let mat = null;
      if (realMats) { try { mat = G.mats.get(wallName); } catch { mat = null; } }
      if (!mat || !mat.isMaterial) mat = new THREE.MeshStandardMaterial({ color: plainCol, roughness: plainRough });
      add(box(w - 0.05, h, d, x + w / 2, h / 2, s * (zFace + d / 2)), mat);
      // lit and unlit windows as flat cards, so facades are not blank
      const lit = [], dark = [];
      for (let fy = 5.6; fy < h - 2; fy += 3.5) for (let fx = x + 1.6; fx < x + w - 1.6; fx += 2.6) {
        const g = new THREE.PlaneGeometry(1.3, 1.9);
        if (s > 0) g.rotateY(Math.PI);
        g.translate(fx, fy, s * (zFace - 0.02));
        (rng.chance(0.3) ? lit : dark).push(g);
      }
      if (lit.length) add(mergeGeometries(lit), new THREE.MeshStandardMaterial({ color: 0x000000, emissive: rng.pick([0xffc88a, 0xffe2b8, 0xcfe0ff]), emissiveIntensity: rng.range(0.35, 1.5), roughness: 0.3 }), false);
      if (dark.length) add(mergeGeometries(dark), new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.06, metalness: 0.0 }), false);
      x += w;
    }
  }

  // ---- emissive signs, each registered as a managed light ----------------------------------------
  const signs = [
    { x: -16, z: -1, y: 3.6, w: 3.2, h: 0.9, c: 0xff2a3c, i: 60 }, { x: -7, z: 1, y: 3.4, w: 2.4, h: 1.1, c: 0x2bd4ff, i: 55 },
    { x: 2, z: -1, y: 3.7, w: 3.6, h: 0.8, c: 0xffb23a, i: 70 }, { x: 10, z: 1, y: 3.5, w: 2.0, h: 1.4, c: 0x54ff7a, i: 45 },
    { x: 19, z: -1, y: 3.6, w: 2.8, h: 0.9, c: 0xff4fd8, i: 60 }, { x: 26, z: 1, y: 3.4, w: 3.0, h: 1.0, c: 0xfff1d0, i: 80 },
    { x: -25, z: 1, y: 3.6, w: 2.6, h: 0.9, c: 0xff7a1a, i: 60 }, { x: -34, z: -1, y: 3.5, w: 3.0, h: 1.0, c: 0x6a8cff, i: 55 },
  ];
  for (const s of signs) {
    const zf = s.z * (zFace - 0.12);
    const m = add(new THREE.BoxGeometry(s.w, s.h, 0.12).translate(s.x, s.y, zf), new THREE.MeshStandardMaterial({ color: 0x050505, emissive: s.c, emissiveIntensity: 4.5, roughness: 0.95 }), false);
    m.name = 'sign';
    // the light sits out from the wall (a sign is a panel, not a point); the glow sits on the panel
    R.addLight({ type: 'point', pos: [s.x, s.y - 0.2, zf - s.z * 1.3], color: s.c, intensity: s.i, distance: 16 });
    R.addLight({ haloOnly: true, haloCore: 0, pos: [s.x, s.y, zf - s.z * 0.1], color: s.c, intensity: s.i * 0.8, haloSize: 2.6 });
    // a lit shopfront under each sign
    add(new THREE.PlaneGeometry(s.w + 1.4, 2.5).rotateY(s.z > 0 ? Math.PI : 0).translate(s.x, 1.55, s.z * (zFace - 0.03)),
      new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffc98f, emissiveIntensity: 1.1, roughness: 0.95 }), false);
    R.addLight({ type: 'point', pos: [s.x, 2.1, zf - s.z * 1.7], color: 0xffd9a8, intensity: 32, distance: 11 });
  }

  // ---- lamp posts --------------------------------------------------------------------------------
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x1b1d1f, roughness: 0.5, metalness: 0.7 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xffb060, emissiveIntensity: 28 });
  for (const [x, s] of [[-22, -1], [-4, 1], [14, -1], [30, 1], [-40, 1]]) {
    const z = s * (HALF + 0.9);
    add(mergeGeometries([new THREE.CylinderGeometry(0.07, 0.11, 8.4, 10).translate(x, 4.2, z), new THREE.CylinderGeometry(0.05, 0.05, 2.2, 8).rotateX(Math.PI / 2).translate(x, 8.4, z - s * 1.1),
      new THREE.BoxGeometry(0.7, 0.14, 0.32).translate(x, 8.36, z - s * 2.1)]), poleMat);
    add(new THREE.BoxGeometry(0.5, 0.04, 0.22).translate(x, 8.27, z - s * 2.1), lampMat, false);
    // a street lamp throws its light down and out, not up the walls: a wide spot
    R.addLight({ type: 'spot', pos: [x, 8.2, z - s * 2.1], dir: [0, -1, -s * 0.12], color: 0xffb060, intensity: 560, distance: 30, angle: 1.2, penumbra: 0.75 });
    R.addLight({ haloOnly: true, pos: [x, 8.22, z - s * 2.1], color: 0xffb060, intensity: 520, haloSize: 1.8 });
  }

  // ---- a stand-in car with two headlights and tail lights ------------------------------------------
  const carMat = new THREE.MeshPhysicalMaterial({ color: 0x14181d, roughness: 0.35, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.08 });
  const car = new THREE.Group(); car.position.set(-13, 0, 2.4); car.rotation.y = Math.PI / 2; group.add(car);
  const body = new THREE.Mesh(mergeGeometries([new THREE.BoxGeometry(1.82, 0.62, 4.6).translate(0, 0.62, 0), new THREE.BoxGeometry(1.6, 0.52, 2.3).translate(0, 1.18, -0.25)]), carMat);
  body.castShadow = true; body.receiveShadow = true; car.add(body);
  const headMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xfff2dc, emissiveIntensity: 70 });
  const tailMat = new THREE.MeshStandardMaterial({ color: 0x000000, emissive: 0xff1508, emissiveIntensity: 14 });
  for (const sx of [-0.66, 0.66]) {
    car.add(new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.12, 0.04).translate(sx, 0.7, 2.31), headMat));
    car.add(new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.04).translate(sx, 0.78, -2.31), tailMat));
    // the car faces +X (east) after the rotation
    R.addLight({ type: 'spot', pos: [-13 + 2.35, 0.7, 2.4 - sx], dir: [1, -0.07, 0], color: 0xfff2dc, intensity: 2500, distance: 55, angle: 0.5, penumbra: 0.7, halo: true, haloSize: 1.3 });
    R.addLight({ type: 'point', pos: [-13 - 2.45, 0.78, 2.4 - sx], color: 0xff1508, intensity: 12, distance: 6, halo: true, haloSize: 0.7 });
  }

  // ---- test spheres: chrome, rough, coloured -------------------------------------------------------
  const sph = new THREE.SphereGeometry(0.5, 48, 32);
  const sMats = [
    new THREE.MeshStandardMaterial({ color: 0xd6d8da, roughness: 0.04, metalness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0x9a9a98, roughness: 0.95, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: 0xb01818, roughness: 0.28, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: 0x1c4c9c, roughness: 0.5, metalness: 0 }),
    new THREE.MeshStandardMaterial({ color: 0xc9a227, roughness: 0.25, metalness: 1 }),
    new THREE.MeshStandardMaterial({ color: 0xe8e6e0, roughness: 0.6, metalness: 0 }),
  ];
  sMats.forEach((m, i) => { const s = add(sph, m); s.position.set(1.5 + i * 1.5, 0.5, -2.6 + (i % 2) * 0.5); });

  // ---- shadow test cluster in the open at the west end, where the low sun reaches the road ----------
  const grey = new THREE.MeshStandardMaterial({ color: 0x8c8a86, roughness: 0.8 });
  add(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 12).translate(-66, 1.3, 1.5), grey);
  add(new THREE.BoxGeometry(0.9, 0.9, 0.9).translate(-65, 0.45, -1.2), grey);
  add(new THREE.SphereGeometry(0.4, 32, 20).translate(-67, 0.4, 0.2), sMats[2]);
  add(new THREE.BoxGeometry(0.03, 1.1, 1.6).translate(-66.5, 0.55, 3.2), grey);
  G.shots.register('render_shadow', { cam: [-60.5, 1.5, 4.6], target: [-66, 0.3, 0.6], fov: 50 });

  // ---- a bin and a post on the sidewalk under a lamp: local-light shadow test -----------------------
  add(new THREE.CylinderGeometry(0.28, 0.24, 0.9, 20).translate(-5.2, CURB + 0.45, 6.6), new THREE.MeshStandardMaterial({ color: 0x2f4a3a, roughness: 0.6, metalness: 0.3 }));
  add(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 10).translate(-3.4, CURB + 1.2, 7.2), grey);
  G.shots.register('render_lampshadow', { cam: [-8.6, 1.7, 4.4], target: [-4.6, 0.4, 6.9], fov: 48 });

  // ---- named views ---------------------------------------------------------------------------------
  G.shots.register('render_west', { cam: [24, 1.65, 1.4], target: [-40, 3.0, 0.2], fov: 52 });
  G.shots.register('render_east', { cam: [-28, 1.65, -1.6], target: [30, 3.2, 0.4], fov: 52 });
  G.shots.register('render_low', { cam: [14, 0.4, 0.6], target: [-30, 1.6, -0.4], fov: 50 });
  G.shots.register('render_sign', { cam: [5.4, 2.6, -3.4], target: [1.2, 3.5, -9.2], fov: 42 });

  return { cam: [24, 1.65, 1.4], target: [-40, 3.0, 0.2], fov: 52, update() {} };
}
