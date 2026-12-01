// CC0 scanned models from Poly Haven, drawn as InstancedMesh (one draw call per sub-mesh).
// Each model is re-centred so its origin is on the ground at the centre of its footprint.
import * as THREE from 'three';

const IDS = ['trashbag', 'utility_box_01', 'wooden_crate_02', 'old_tyre', 'barrel_03', 'cement_bag', 'metal_trash_can'];

export async function loadModels(G) {
  const models = {};
  await Promise.all(IDS.map(async (id) => {
    try {
      const scene = await G.assets.gltf(`/assets/props/${id}/${id}_1k.gltf`);
      scene.updateMatrixWorld(true);
      const box = new THREE.Box3().setFromObject(scene), c = box.getCenter(new THREE.Vector3());
      const fix = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z);
      const parts = [];
      scene.traverse((o) => {
        if (!o.isMesh) return;
        const mat = o.material;
        if (mat && mat.isMeshStandardMaterial) { mat.roughness = Math.min(1, (mat.roughness ?? 1) * 0.82); mat.envMapIntensity = 1; }
        parts.push({ geometry: o.geometry, material: mat, matrix: new THREE.Matrix4().multiplyMatrices(fix, o.matrixWorld) });
      });
      let tris = 0; for (const p of parts) tris += (p.geometry.index ? p.geometry.index.count : p.geometry.attributes.position.count) / 3;
      models[id] = { id, parts, size: box.getSize(new THREE.Vector3()), tris, mats: [] };
    } catch (e) { console.warn('[props] model ' + id + ' unavailable: ' + (e && e.message || e)); }
  }));
  return models;
}

export function buildInstances(models, group) {
  let tris = 0, calls = 0;
  const m = new THREE.Matrix4();
  for (const id in models) {
    const mod = models[id]; if (!mod.mats.length) continue;
    for (const p of mod.parts) {
      const im = new THREE.InstancedMesh(p.geometry, p.material, mod.mats.length);
      for (let i = 0; i < mod.mats.length; i++) { m.multiplyMatrices(mod.mats[i], p.matrix); im.setMatrixAt(i, m); }
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      im.castShadow = true; im.receiveShadow = true; im.name = 'props_model_' + id;
      group.add(im); calls++;
    }
    tris += mod.tris * mod.mats.length;
  }
  return { tris, calls };
}
