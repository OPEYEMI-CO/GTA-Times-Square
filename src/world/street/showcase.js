// Showcase: the real level's streets, the whole thing, with nothing else in the world.
//
// The default is streets only. Two optional contexts, for judging the lighting against walls:
//   &ctx=walls  a plain brick stand-in wall along each side of each alley (the alleys' wall lamps
//               hang on walls the buildings module owns). Showcase only, never in the game.
//   &ctx=1      load the real buildings module as well (if it exists and starts).
import * as THREE from 'three';
import { create } from './index.js';

export async function showcase(G) {
  const street = await create(G);
  G.street = street; G.mods.street = street;
  let extra = null;
  if (G.params.ctx && G.params.ctx !== 'walls') {
    try { extra = await (await import('../buildings/index.js')).create(G); G.buildings = extra; }
    catch (e) { console.warn('[street showcase] buildings not available for context: ' + (e && e.message || e)); }
  }
  if (G.params.ctx === 'walls') {
    const g = new THREE.Group(); g.name = 'street_showcase_alley_walls';
    G.level.alleys.forEach((a, i) => {
      for (const side of [-1, 1]) {
        const h = 8.2 + ((i * 3 + (side > 0 ? 1 : 0)) % 4) * 1.7, w = 7;
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, a.to - a.from), G.mats.get((i + (side > 0 ? 1 : 0)) % 2 ? 'brick_brown' : 'brick_red'));
        m.position.set(a.c + side * (a.half + w / 2), h / 2, (a.from + a.to) / 2);
        m.castShadow = true; m.receiveShadow = true; g.add(m);
      }
    });
    G.scene.add(g);
  }
  const s = G.level.shots.street_wide;
  return {
    cam: s.cam, target: s.target, fov: s.fov,
    update(dt) { street.update(dt); if (extra && extra.update) extra.update(dt); },
  };
}
