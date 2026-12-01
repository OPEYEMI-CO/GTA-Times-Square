// Road-closure kit: jersey barriers, water-filled plastic barriers, striped barricades with
// boards, a works truck and a builder's skip. Barriers are modelled with their LENGTH along local X
// and their public face toward local +Z (the side traffic approaches from).
import * as THREE from 'three';
import { Parts, xf, extrudeGeo } from './kit.js';

const PI = Math.PI;

export function makeClosureKit(ctx) {
  const { atlas } = ctx;
  const C = {};
  const both = (P, name, w, h, x, y, z, crop, t = 0.014) => {
    P.add('@atlas', atlas.quad(name, w, h, crop), xf(x, y, z + t));
    P.add('@atlas', atlas.quad(name, w, h, crop), xf(x, y, z - t, 0, PI, 0));
  };

  C.jersey = (len = 3.0) => {
    const P = new Parts();
    const g = extrudeGeo([[-0.3, 0], [0.3, 0], [0.3, 0.08], [0.14, 0.33], [0.085, 0.81], [-0.085, 0.81], [-0.14, 0.33], [-0.3, 0.08]], len - 0.03, 0.012);
    g.rotateY(PI / 2); P.add('concrete_dirty', g);
    for (const x of [-len * 0.28, len * 0.28]) P.box('metal_dark', 0.3, 0.07, 0.64, x, 0.03, 0);
    P.torus('metal_rusty', 0.05, 0.012, 3, 6, len / 2 - 0.02, 0.55, 0, 0, 0, 0, PI);
    return P;
  };

  C.water = (color = 'plastic_orange') => {
    const P = new Parts(), len = 2.0;
    const g = extrudeGeo([[-0.25, 0], [0.25, 0], [0.25, 0.2], [0.13, 0.42], [0.1, 0.98], [-0.1, 0.98], [-0.13, 0.42], [-0.25, 0.2]], len - 0.1, 0.03);
    g.rotateY(PI / 2); P.add(color, g);
    for (const s of [-1, 1]) for (const x of [-0.5, 0.5]) P.box(color, 0.7, 0.34, 0.03, x, 0.7, s * 0.125, s * -0.05);
    P.cyl('plastic_black', 0.05, 0.05, 0.03, 8, 0.6, 1.02, 0); P.box('plastic_black', 0.25, 0.08, 0.56, -0.55, 0.035, 0); P.box('plastic_black', 0.25, 0.08, 0.56, 0.55, 0.035, 0);
    P.box(color, 0.06, 0.5, 0.12, len / 2 - 0.02, 0.6, 0);
    return P;
  };

  // Striped barricade, 1.9 m wide. sign: null | 'road_closed' | 'detour' | 'sidewalk_closed'. P.beacons lists lamp positions.
  C.barricade = (sign = null, rails = 3) => {
    const P = new Parts(), W = 1.9;
    // A sandbag: a slumped, lumpy sack with a tied neck, not a ball.
    const bag = (x, z, ry, y = 0.075, s = 1) => {
      const g = new THREE.SphereGeometry(0.2, 8, 5), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const px = p.getX(i), py = p.getY(i), pz = p.getZ(i);
        const k = 1 + 0.1 * Math.sin(px * 21 + pz * 13 + x * 9) + 0.07 * Math.cos(pz * 27 - px * 8);
        // flat underneath, sagging over whatever it lies on, squared-off ends
        p.setXYZ(i, Math.sign(px) * Math.pow(Math.abs(px) / 0.2, 0.7) * 0.29 * k, Math.max(-0.07, py * 0.42 * k) - 0.035 * Math.abs(px) / 0.2, pz * 0.82 * k);
      }
      g.computeVertexNormals();
      P.add('fabric_canvas:#7d7565', g, xf(x, y, z, 0, ry, 0, s));
      P.cyl('fabric_canvas:#4a4438', 0.022, 0.034, 0.07, 5, x + Math.cos(ry) * 0.29 * s, y + 0.01, z - Math.sin(ry) * 0.29 * s, 0, ry, PI / 2);
    };
    for (const x of [-0.82, 0.82]) {
      const sx = Math.sign(x);
      P.box('metal_galvanized', 0.05, 1.55, 0.04, x, 0.78, 0); P.box('metal_galvanized', 0.07, 0.05, 1.0, x, 0.03, 0);
      P.rod('metal_galvanized', [x, 0.05, 0.42], [x, 0.6, 0.02], 0.015, 4); P.rod('metal_galvanized', [x, 0.05, -0.42], [x, 0.6, -0.02], 0.015, 4);
      // two bags thrown over each foot, one lying across the other
      bag(x, 0.27, 0.25 * sx); bag(x - sx * 0.05, -0.25, 1.35, 0.075, 0.92); bag(x + sx * 0.03, 0.2, 1.2 * sx, 0.19, 0.85);
      // battery lamp bolted to the post head: dull yellow case, dark bezel either side, carry handle
      P.box('plastic_orange:#8a6a1c', 0.15, 0.2, 0.085, x, 1.6, 0);
      for (const s of [-1, 1]) P.cyl('plastic_black', 0.092, 0.092, 0.02, 12, x, 1.71, s * 0.05, PI / 2);
      P.cyl('plastic_orange:#8a6a1c', 0.095, 0.095, 0.085, 12, x, 1.71, 0, PI / 2);
      P.torus('plastic_black', 0.05, 0.008, 3, 8, x, 1.8, 0, 0, PI / 2, 0, PI);
      P.box('metal_galvanized', 0.03, 0.05, 0.06, x, 1.5, 0);
    }
    const ys = rails === 3 ? [0.48, 0.95, 1.4] : [0.6, 1.2];
    ys.forEach((y, i) => {
      if (sign && i === ys.length - 2 && sign === 'road_closed') return;
      // boards hang a little out of true and sit proud of the posts on bolts
      const tilt = [0.012, -0.02, 0.008][i % 3], dy = [0, -0.012, 0.006][i % 3];
      P.box('plastic_white:#77736a', W, 0.2, 0.022, 0, y + dy, 0, 0, 0, tilt);
      const m = xf(0, y + dy, 0, 0, 0, tilt);
      P.add('@atlas', atlas.quad('chevron', W - 0.02, 0.19, [0.03 * i, 0, 0.59 + 0.03 * i, 1]).applyMatrix4(xf(0, 0, 0.014)), m);
      P.add('@atlas', atlas.quad('chevron', W - 0.02, 0.19, [0.33 - 0.03 * i, 0, 0.92 - 0.03 * i, 1]).applyMatrix4(xf(0, 0, -0.014, 0, PI, 0)), m);
      for (const x of [-0.82, 0.82]) P.cyl('metal_dark', 0.014, 0.014, 0.012, 5, x, y + dy + 0.04, 0.018, PI / 2);
    });
    if (sign === 'road_closed') { P.box('plastic_white', 1.5, 0.58, 0.022, 0, 0.93, 0); P.add('@atlas', atlas.quad('road_closed', 1.48, 0.555), xf(0, 0.93, 0.014)); }
    else if (sign) { P.box('plastic_white', 1.02, 0.52, 0.02, 0, 1.02, 0.04); P.add('@atlas', atlas.quad(sign, 1.0, 0.5), xf(0, 1.02, 0.053)); }
    P.beacons = [[-0.82, 1.71, 0], [0.82, 1.71, 0]];
    return P;
  };

  // Works truck, 6.3 m, facing +Z. P.beacons: light bar lamps.
  C.truck = () => {
    const P = new Parts(), body = 'metal_painted_yellow', dk = 'metal_dark';
    P.box(dk, 0.95, 0.22, 5.9, 0, 0.62, -0.1);
    const wheel = (x, z) => { P.cyl('rubber', 0.46, 0.46, 0.27, 16, x, 0.46, z, 0, 0, PI / 2); P.cyl('metal_galvanized', 0.24, 0.24, 0.28, 10, x, 0.46, z, 0, 0, PI / 2); };
    for (const s of [-1, 1]) { wheel(s * 0.93, 2.05); wheel(s * 0.95, -1.75); wheel(s * 0.66, -1.75); P.box('rubber', 0.5, 0.5, 0.02, s * 0.8, 0.55, -2.35); }
    // cab
    const cab = extrudeGeo([[1.25, 0.78], [3.05, 0.78], [3.05, 1.5], [2.92, 1.62], [2.5, 2.5], [1.25, 2.5]], 2.1, 0.03); cab.rotateY(-PI / 2); P.add(body, cab);
    P.box('glass_dark', 1.86, 0.88, 0.02, 0, 2.05, 2.735, -0.445); // windscreen on the slope
    for (const s of [-1, 1]) { P.box('glass_dark', 0.02, 0.6, 0.9, s * 1.085, 2.02, 1.95); P.box(dk, 0.03, 0.03, 0.9, s * 1.09, 1.7, 1.95); P.box(dk, 0.12, 0.24, 0.05, s * 1.24, 2.0, 2.6); P.box(dk, 0.03, 0.75, 0.6, s * 1.09, 1.15, 1.6); }
    P.box(dk, 2.2, 0.3, 0.16, 0, 0.72, 3.1); P.box(dk, 1.3, 0.42, 0.04, 0, 1.2, 3.09);
    for (const s of [-1, 1]) { P.box('chrome', 0.3, 0.2, 0.04, s * 0.82, 1.2, 3.09); P.box('plastic_orange', 0.12, 0.1, 0.04, s * 1.0, 0.98, 3.09); }
    // flat bed with drop sides
    P.box(dk, 2.3, 0.1, 4.0, 0, 1.0, -1.0);
    for (const s of [-1, 1]) { P.box(body, 0.05, 0.6, 4.0, s * 1.125, 1.35, -1.0); P.add('@atlas', atlas.quad('works_side', 2.4, 0.6), xf(s * 1.152, 1.35, -1.0, 0, s * PI / 2, 0)); }
    P.box(body, 2.3, 0.6, 0.05, 0, 1.35, -2.98); P.box(body, 2.3, 1.3, 0.06, 0, 1.7, 1.02);
    P.add('@atlas', atlas.quad('truckchev', 1.7, 0.56), xf(0, 1.35, -3.008, 0, PI, 0)); P.add('@atlas', atlas.quad('plate', 0.44, 0.22), xf(0.6, 0.8, -3.02, 0, PI, 0));
    P.box(dk, 2.2, 0.12, 0.1, 0, 0.8, -3.0);
    // light bar over the cab
    P.box(dk, 1.3, 0.06, 0.2, 0, 2.55, 1.6);
    // load: stacked barrier boards, a drum of cable, cones
    P.box('plastic_white', 1.9, 0.3, 0.5, 0.1, 1.2, -0.2, 0, 0.1); P.box('wood_plank', 1.2, 0.04, 2.2, -0.4, 1.08, -1.6, 0, 0.06);
    P.cyl('wood_plank', 0.45, 0.45, 0.5, 14, 0.5, 1.5, -2.1, 0, 0, PI / 2); P.cyl('rubber', 0.3, 0.3, 0.4, 12, 0.5, 1.5, -2.1, 0, 0, PI / 2);
    P.beacons = [[-0.5, 2.63, 1.6], [0.5, 2.63, 1.6]];
    return P;
  };

  // Builder's skip, 3.6 m long along Z, full of rubble.
  C.skip = (rng) => {
    const P = new Parts(), body = 'metal_painted_yellow';
    const g = extrudeGeo([[-1.25, 0.06], [1.25, 0.06], [1.8, 1.22], [-1.8, 1.22]], 1.75, 0.02); g.rotateY(-PI / 2); P.add(body, g);
    for (const s of [-1, 1]) {
      P.box(body, 0.06, 0.08, 3.64, s * 0.9, 1.22, 0); P.box(body, 0.05, 1.0, 0.08, s * 0.91, 0.68, 0.5); P.box(body, 0.05, 1.0, 0.08, s * 0.91, 0.68, -0.5);
      P.cyl('metal_dark', 0.05, 0.05, 0.14, 8, s * 0.97, 0.95, 1.0, 0, 0, PI / 2); P.cyl('metal_dark', 0.05, 0.05, 0.14, 8, s * 0.97, 0.95, -1.0, 0, 0, PI / 2);
      P.add('@atlas', atlas.quad('skip_side', 2.4, 0.3), xf(s * 0.902, 0.8, 0, 0, s * PI / 2, 0));
    }
    P.box('concrete_dirty', 1.6, 0.2, 3.3, 0, 1.2, 0);
    for (let i = 0; i < 9; i++) P.box(rng.pick(['concrete_dirty', 'wood_plank', 'concrete_dirty', 'wood_plank']), rng.range(0.3, 1.2), rng.range(0.04, 0.2), rng.range(0.2, 0.6), rng.range(-0.5, 0.5), 1.3 + rng.range(0, 0.12), rng.range(-1.4, 1.4), rng.range(-0.4, 0.4), rng.range(0, PI), rng.range(-0.3, 0.3));
    return P;
  };

  // Solar arrow-board trailer facing +Z. dir: +1 arrow points to local +X, -1 to -X. P.arrow: lamp positions.
  C.arrowBoard = (dir = 1) => {
    const P = new Parts(), dk = 'metal_dark';
    P.box(dk, 1.3, 0.1, 1.9, 0, 0.5, -0.2); P.box(dk, 0.08, 0.08, 1.2, 0, 0.48, 1.2); P.cyl(dk, 0.03, 0.03, 0.45, 6, 0, 0.24, 1.75);
    for (const s of [-1, 1]) { P.cyl('rubber', 0.3, 0.3, 0.2, 12, s * 0.78, 0.3, -0.3, 0, 0, PI / 2); P.cyl('metal_galvanized', 0.15, 0.15, 0.21, 8, s * 0.78, 0.3, -0.3, 0, 0, PI / 2); P.box(dk, 0.26, 0.04, 0.8, s * 0.78, 0.64, -0.3); P.cyl(dk, 0.025, 0.025, 0.5, 5, s * 0.6, 0.25, -1.05); }
    P.box('metal_painted_yellow', 1.0, 0.45, 0.7, 0, 0.78, -0.45); P.box('glass_dark', 1.25, 0.03, 0.8, 0, 1.2, -0.45, 0.3);
    P.box(dk, 0.1, 1.9, 0.1, 0, 1.45, 0.1); P.box(dk, 2.1, 1.05, 0.08, 0, 2.55, 0.16); P.box('metal_painted_yellow', 2.16, 0.04, 0.1, 0, 3.09, 0.16); P.box('metal_painted_yellow', 2.16, 0.04, 0.1, 0, 2.01, 0.16);
    const L = [[-0.75, 0], [-0.45, 0], [-0.15, 0], [0.15, 0], [0.45, 0], [0.8, 0], [0.55, 0.22], [0.55, -0.22], [0.3, 0.42], [0.3, -0.42]];
    P.arrow = L.map(([x, y]) => [x * dir, 2.55 + y, 0.215]);
    for (const [x, y, z] of P.arrow) P.cyl(dk, 0.085, 0.085, 0.03, 8, x, y, z - 0.01, PI / 2);
    return P;
  };

  return C;
}
