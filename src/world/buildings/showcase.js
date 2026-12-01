// Showcase: every lot of the real level on a bare wet ground with sidewalks, so the facades,
// shopfront light spill and roofs can be judged without the street module.
import * as THREE from 'three';
import { create } from './index.js';

export async function showcase(G) {
  const L = G.level, g = new THREE.Group(); g.name = 'buildings_showcase_ground';
  const road = new THREE.Mesh(new THREE.PlaneGeometry(420, 380).rotateX(-Math.PI / 2), G.mats.get('asphalt_wet'));
  road.receiveShadow = true; g.add(road);
  // sidewalks: each block grown by the pavement width, with the alley cut through core blocks
  const sw = G.mats.get('sidewalk_concrete');
  for (const b of L.blocks) {
    const growZ0 = Math.abs(b.minZ) === 14 ? 5 : 4, growZ1 = Math.abs(b.maxZ) === 14 ? 5 : 4;
    const alley = L.alleys.find((a) => a.block === b.id);
    const spans = alley ? [[b.minX - 4, alley.c - alley.half], [alley.c + alley.half, b.maxX + 4]] : [[b.minX - 4, b.maxX + 4]];
    for (const [x0, x1] of spans) {
      const z0 = b.minZ - growZ0, z1 = b.maxZ + growZ1;
      const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, L.curbH, z1 - z0).translate((x0 + x1) / 2, L.curbH / 2, (z0 + z1) / 2), sw);
      m.receiveShadow = true; g.add(m);
    }
  }
  G.scene.add(g);
  const api = await create(G);
  G.buildings = api; G.mods.buildings = api;
  return { cam: [-19.5, 1.7, 12.5], target: [-17, 3.4, -14], fov: 50, update(dt) { api.update(dt); } };
}
