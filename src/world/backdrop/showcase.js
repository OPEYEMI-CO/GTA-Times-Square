// Showcase: the backdrop alone, with plain grey boxes standing in for the level's own lots and a
// flat wet road for its streets, so the join between level and backdrop can be judged.
import * as THREE from 'three';
import { create } from './index.js';

export async function showcase(G) {
  const L = G.level, B = L.bounds;
  const stand = new THREE.Group(); stand.name = 'backdrop_standins';

  // the level's ground: road everywhere, a raised slab per block
  const road = new THREE.Mesh(new THREE.PlaneGeometry(B.maxX - B.minX, B.maxZ - B.minZ).rotateX(-Math.PI / 2), G.mats.get('asphalt_wet'));
  road.receiveShadow = true; stand.add(road);
  const unit = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const m4 = new THREE.Matrix4();
  const slabs = new THREE.InstancedMesh(unit, G.mats.get('sidewalk_concrete'), L.blocks.length);
  L.blocks.forEach((b, i) => {
    const x0 = Math.max(B.minX, b.minX - 4), x1 = Math.min(B.maxX, b.maxX + 4);
    const sw = (z) => (Math.abs(z) === 14 ? 5 : 4);
    const z0 = Math.max(B.minZ, b.minZ - sw(b.minZ)), z1 = Math.min(B.maxZ, b.maxZ + sw(b.maxZ));
    slabs.setMatrixAt(i, m4.makeScale(x1 - x0, L.curbH, z1 - z0).setPosition((x0 + x1) / 2, 0, (z0 + z1) / 2));
  });
  slabs.receiveShadow = true; stand.add(slabs);

  // one plain box per lot
  const grey = new THREE.MeshStandardMaterial({ color: 0x6f6d6a, roughness: 0.85 });
  const lots = new THREE.InstancedMesh(unit, grey, L.lots.length);
  const c = new THREE.Color();
  L.lots.forEach((l, i) => {
    lots.setMatrixAt(i, m4.makeScale(l.maxX - l.minX, l.height, l.maxZ - l.minZ).setPosition((l.minX + l.maxX) / 2, 0, (l.minZ + l.maxZ) / 2));
    const v = 0.75 + 0.5 * (((l.seed % 97) / 97));
    lots.setColorAt(i, c.setRGB(v, v, v));
  });
  lots.castShadow = true; lots.receiveShadow = true; stand.add(lots);
  G.scene.add(stand);

  const api = await create(G);
  G.backdrop = api;
  return { cam: L.shots.street_wide.cam, target: L.shots.street_wide.target, fov: L.shots.street_wide.fov, update(dt) { api.update(dt); } };
}
