// Props showcase: a 40 m run of kerb with one of each piece of street furniture, a street tree,
// an alley group against a wall and one full road closure.
//
// Review cameras (append to ?show=props):
//   line-up      (default view) &cam=-21.2,1.62,-14.4,0,0.85,-17.3&fov=42   and from the other end &cam=17,1.62,-14.2,-4,0.85,-17.3&fov=42
//   close-up     &cam=-17.6,1.25,-14.3,-17.6,0.6,-17&fov=42      (hydrant / bin / paper boxes)
//   tree         &cam=13,1.7,-6.5,18.5,4.6,-17.2&fov=55
//   alley group  &cam=29.5,1.6,2.6,30,0.9,-6&fov=60
//   closure      &cam=-20.5,1.6,-8.2,-30,1.0,-10.4&fov=50
import * as THREE from 'three';
import { makeContext } from './context.js';
import { frame, addClosure, alleyCluster, addTree, addWorksArea } from './place.js';
import { xf } from './kit.js';

const PI = Math.PI;

export async function showcase(G) {
  G.util.stage({ size: 80, sidewalk: true });
  const ctx = await makeContext(G), { F, A, cached } = ctx, r = ctx.rng.fork('showcase');
  const Y = 0.15, Z = -16.9, yAt = (x, z) => (z < -16 ? 0.15 : 0);
  const put = (parts, x, z = Z, h = 0) => ctx.place(parts, x, Y, z, h);

  // ---- the line-up, west to east ------------------------------------------------------------
  put(F.hydrant(), -19, -16.6);
  put(F.bin(), -17.9);
  put(F.paperBox('metal_painted_blue', 'paper_a'), -16.75, -17.0); put(F.paperBox('metal_painted_red', 'paper_b'), -16.2, -17.02, 0.04); put(F.paperBox('metal_painted_green', 'paper_c'), -15.62, -16.98, -0.05);
  put(F.postBox(), -14.4);
  put(F.meter(), -13.2, -16.45, PI); put(F.payStation(), -12.2);
  for (const x of [-10.6, -9.2]) put(F.bikeRack(), x, -16.8);
  ctx.placeM(F.bike('metal_painted_red'), xf(-10.55, Y, -16.66, 0, PI / 2, 0.09));
  ctx.placeM(F.bike('metal_dark', { noFront: true }), xf(-9.3, Y, -16.94, 0, -PI / 2, 0.1));
  put(F.bench(), -6.4, -17.0);
  for (const x of [-4.4, -3.5, -2.6]) put(F.bollard(), x, -16.5);
  put(F.cabinet(), -1.0, -17.0);
  put(F.busShelter(), 3.9, -17.25);
  ctx.light({ type: 'point', pos: [3.9 + 2.9, 1.5, -17.2], color: 0xffd9b0, intensity: 45, distance: 9 });
  ctx.light({ type: 'point', pos: [3.9 - 2.4, 1.5, -17.2], color: 0xbfe8e0, intensity: 30, distance: 8 });
  ctx.light({ type: 'point', pos: [3.5, 2.3, -17.1], color: 0xcfe0ff, intensity: 30, distance: 7 });
  put(F.planter(r.fork('pl')), 8.3, -16.9);
  put(F.cafeBarrier(), 10.6, -17.3);
  put(F.aFrame(), 12.4, -17.0, PI / 2 - 0.3);
  put(F.cone(), 13.4, -16.4); ctx.place(F.cone(), 13.9, 0, -15.6, 1);
  put(F.newspapers(r.fork('np')), 14.4, -17.2, 0.2); put(F.newspapers(r.fork('np2')), 14.85, -17.25, -0.1);
  addTree(ctx, r.fork('tree'), 0, 18.5, Y, -17.2, [0, 1], 1.2);
  // litter along the gutter
  for (let i = 0; i < 46; i++) { const x = r.range(-20, 16), z = -16 + r.range(0.04, 0.5) * (r.chance(0.8) ? 1 : 3); if (r.chance(0.22)) ctx.can(r, x, 0, z); else ctx.scrap(r, x, 0, z); }
  ctx.leafDrift(r, -6, 0, -15.8, 20, 6, 0.3);

  // ---- alley group against a wall -----------------------------------------------------------
  const wall = new THREE.Mesh(new THREE.BoxGeometry(18, 4.2, 0.4).translate(30, 2.1, -6.2), G.mats.get('brick_red'));
  wall.castShadow = wall.receiveShadow = true; G.scene.add(wall);
  const ar = r.fork('alley');
  alleyCluster(ctx, ar, frame(25.5, -6, 0), 0, 'dumpsters');
  alleyCluster(ctx, ar, frame(31, -6, 0), 0, 'pallets');
  alleyCluster(ctx, ar, frame(35.4, -6, 0), 0, 'bins');
  ctx.place(A.trolley(), 29.0, 0, -4.6, 2.5);
  ctx.place(A.ventGrate(), 27.2, 0, -3.6, 0.1); ctx.steamVents.push({ x: 27.2, y: 0.05, z: -3.6 });
  ctx.place(A.gate(1.2), 36, 0, -1.2, PI / 2);
  ctx.place(A.cable([22, 3.9, -6], [38, 3.6, -6], 0.5), 0, 0, 0, 0);
  ctx.model('utility_box_01', 33.3, 1.3, -5.9, 0, 1);

  // ---- one road closure across the "street" at the west end, and a works area ----------------
  addClosure(ctx, r.fork('closure'), frame(-30, -10, PI / 2), 6, 4, yAt, 0);
  addWorksArea(ctx, r.fork('works'), frame(-2, -14.6, 0), 0);

  ctx.finish();
  // a street lamp's worth of sodium light so the wet ground has something to carry
  ctx.light({ type: 'point', pos: [-12, 8.5, -12.5], color: 0xffb46a, intensity: 520, distance: 34, halo: true, haloSize: 1.4 });
  ctx.light({ type: 'point', pos: [9, 8.5, -12.5], color: 0xffb46a, intensity: 520, distance: 34, halo: true, haloSize: 1.4 });
  ctx.light({ type: 'point', pos: [30, 5, -3], color: 0xffc890, intensity: 260, distance: 22 });
  ctx.light({ type: 'point', pos: [-17.5, 5.5, -13.6], color: 0xffb46a, intensity: 300, distance: 20 });

  window.__propsShowcase = { tris: Math.round(ctx.stats.tris), drawCalls: ctx.group.children.length };
  return { cam: [-21.2, 1.62, -14.4], target: [0, 0.85, -17.3], fov: 42, update(dt) { ctx.update(dt); } };
}
