// Alley clutter: dumpsters, pallets, crates, cardboard, a shopping trolley, a chain-link gate,
// steam vent hardware and hanging cables. Parts face local +Z, origin on the ground.
import * as THREE from 'three';
import { Parts, xf, extrudeGeo } from './kit.js';

const PI = Math.PI;

export function makeAlleyKit(ctx) {
  const { atlas } = ctx;
  const A = {};
  const chainQuad = (w, h, tile = 0.2) => {
    const g = new THREE.PlaneGeometry(w, h), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w / tile, uv.getY(i) * h / tile);
    return g;
  };
  A.chainQuad = chainQuad;

  // Front-load dumpster, 1.9 m wide. lids: [angleLeft, angleRight] in radians, 0 = closed, 1.9 = thrown back.
  A.dumpster = (color = 'metal_painted_green', lids = [0, 0.5]) => {
    const P = new Parts();
    const g = extrudeGeo([[-0.52, 0.13], [0.42, 0.13], [0.56, 1.05], [-0.52, 1.25]], 1.9, 0.012); g.rotateY(-PI / 2);
    P.add(color, g);
    for (const x of [-0.62, 0, 0.62]) P.box(color, 0.07, 0.86, 0.04, x, 0.6, 0.5, 0.15);
    for (const s of [-1, 1]) {
      P.box(color, 0.05, 0.22, 1.0, s * 0.985, 0.78, 0.0); P.box('metal_dark', 0.052, 0.14, 0.9, s * 0.99, 0.78, 0.0);
      P.box(color, 0.04, 0.9, 0.06, s * 0.965, 0.62, -0.3); P.box(color, 0.04, 0.9, 0.06, s * 0.965, 0.6, 0.25);
      for (const z of [-0.4, 0.3]) { P.cyl('rubber', 0.09, 0.09, 0.06, 10, s * 0.8, 0.09, z, 0, 0, PI / 2); P.box('metal_dark', 0.09, 0.08, 0.1, s * 0.8, 0.15, z); }
    }
    P.box(color, 1.94, 0.05, 0.05, 0, 1.06, 0.57); P.box('metal_dark', 1.9, 0.04, 0.04, 0, 1.27, -0.52);
    P.box('plastic_black', 1.8, 0.04, 0.9, 0, 0.98, 0.0, 0.18); // dark inside, bags below the rim
    lids.forEach((a, i) => {
      const lid = new THREE.BoxGeometry(0.93, 0.035, 1.14); lid.translate(0, 0.0175, 0.57);
      P.add('plastic_black', lid, xf((i ? 1 : -1) * 0.475, 1.265, -0.52, 0.183 - a));
      const rib = new THREE.BoxGeometry(0.7, 0.03, 0.08); rib.translate(0, 0.05, 0.9);
      P.add('plastic_black', rib, xf((i ? 1 : -1) * 0.475, 1.265, -0.52, 0.183 - a));
    });
    P.add('@atlas', atlas.quad('dumpster', 0.92, 0.23), xf(0.3, 0.72, 0.535, 0.15));
    P.add('@atlas', atlas.quad('graffiti', 0.8, 0.4), xf(-0.42, 0.52, 0.497, 0.15));
    return P;
  };

  A.pallet = () => {
    const P = new Parts();
    for (let i = 0; i < 7; i++) P.box('wood_plank', 1.2, 0.022, 0.098, 0, 0.133, -0.45 + i * 0.15);
    for (const x of [-0.55, 0, 0.55]) P.box('wood_plank', 0.098, 0.09, 1.0, x, 0.077, 0);
    for (const z of [-0.45, 0, 0.45]) P.box('wood_plank', 1.2, 0.022, 0.098, 0, 0.021, z);
    return P;
  };
  A.palletStack = (rng, n = 5) => {
    const P = new Parts(), one = A.pallet();
    for (let i = 0; i < n; i++) P.sub(one, xf(rng.range(-0.04, 0.04), i * 0.146, rng.range(-0.04, 0.04), 0, rng.range(-0.07, 0.07), 0));
    return P;
  };

  A.crate = (color = 'plastic_blue') => {
    const P = new Parts(), w = 0.6, d = 0.4, h = 0.3, t = 0.018;
    P.box(color, w, t, d, 0, t / 2, 0);
    P.box(color, w, h, t, 0, h / 2, d / 2 - t / 2); P.box(color, w, h, t, 0, h / 2, -d / 2 + t / 2);
    P.box(color, t, h, d, w / 2 - t / 2, h / 2, 0); P.box(color, t, h, d, -w / 2 + t / 2, h / 2, 0);
    P.box(color, w + 0.02, 0.03, 0.03, 0, h - 0.015, d / 2); P.box(color, w + 0.02, 0.03, 0.03, 0, h - 0.015, -d / 2);
    P.box(color, 0.03, 0.03, d + 0.02, w / 2, h - 0.015, 0); P.box(color, 0.03, 0.03, d + 0.02, -w / 2, h - 0.015, 0);
    // moulded slots and hand holes, read as dark openings
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) P.box('plastic_black', 0.13, 0.15, 0.004, -0.18 + i * 0.18, 0.12, s * (d / 2 + 0.001));
      P.box('plastic_black', 0.004, 0.045, 0.14, s * (w / 2 + 0.001), h - 0.075, 0);

    }
    return P;
  };

  A.cardboardPile = (rng, n = 5) => {
    const P = new Parts(); let y = 0;
    for (let i = 0; i < n; i++) {
      const w = rng.range(0.7, 1.3), d = rng.range(0.5, 0.9), t = rng.range(0.012, 0.03);
      P.box(i % 3 === 1 ? 'cardboard' : 'cardboard', w, t, d, rng.range(-0.15, 0.15), y + t / 2 + 0.002, rng.range(-0.15, 0.15), rng.range(-0.03, 0.03), rng.range(0, PI), rng.range(-0.03, 0.03));
      y += t;
    }
    return P;
  };
  A.cardboardBox = (rng, s = 1) => {
    const P = new Parts(), w = 0.5 * s, h = 0.38 * s, d = 0.4 * s;
    P.box('cardboard', w, h, d, 0, h / 2, 0);
    P.box('cardboard', w, 0.008, d * 0.5, 0, h + 0.06, d * 0.42, -rng.range(0.4, 1.2)); P.box('cardboard', w, 0.008, d * 0.5, 0, h + 0.05, -d * 0.42, rng.range(0.3, 1.1));
    P.box('fabric_canvas', w * 0.14, 0.004, d + 0.004, 0, h / 2, 0, 0, 0, PI / 2);
    return P;
  };

  A.trolley = () => {
    const P = new Parts(), w0 = 0.2, w1 = 0.27, wire = 'metal_galvanized';
    // basket corners: bottom (y 0.52) and top (y 1.0); front is +Z, narrower
    const b = [[-w0, 0.52, 0.42], [w0, 0.52, 0.42], [w1, 0.56, -0.4], [-w1, 0.56, -0.4]], t = [[-0.22, 1.0, 0.5], [0.22, 1.0, 0.5], [0.29, 1.0, -0.45], [-0.29, 1.0, -0.45]];
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; P.rod(wire, b[i], b[j], 0.007, 4); P.rod(wire, t[i], t[j], 0.009, 4); P.rod(wire, b[i], t[i], 0.007, 4); }
    // wire panels
    const panel = (p0, p1, p2, p3) => { // quad p0 p1 (bottom) p2 p3 (top), drawn with the chain texture
      const g = new THREE.BufferGeometry(), v = [p0, p1, p2, p0, p2, p3].flat();
      g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
      const L = Math.hypot(p1[0] - p0[0], p1[2] - p0[2]) / 0.09, Hh = 0.48 / 0.09;
      g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, L, 0, L, Hh, 0, 0, L, Hh, 0, Hh], 2)); g.computeVertexNormals();
      P.add('@chain', g);
    };
    panel(b[0], b[1], t[1], t[0]); panel(b[1], b[2], t[2], t[1]); panel(b[2], b[3], t[3], t[2]); panel(b[3], b[0], t[0], t[3]);
    panel([b[0][0], b[0][1], b[0][2]], [b[3][0], b[3][1], b[3][2]], b[2], b[1]);
    // the heavier wires of the basket
    const mix = (p, q, f) => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, p[2] + (q[2] - p[2]) * f];
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4, n = i % 2 ? 9 : 5;
      for (let k = 1; k < n; k++) P.rod(wire, mix(b[i], b[j], k / n), mix(t[i], t[j], k / n), 0.004, 3);
      for (const f of [0.33, 0.66]) P.rod(wire, mix(b[i], t[i], f), mix(b[j], t[j], f), 0.005, 3);
    }
    for (let k = 1; k < 6; k++) P.rod(wire, mix(b[0], b[1], k / 6), mix(b[3], b[2], k / 6), 0.004, 3);
    // chassis
    for (const s of [-1, 1]) {
      P.tube(wire, [[s * 0.29, 1.06, -0.56], [s * 0.29, 1.0, -0.45], [s * 0.27, 0.2, -0.36], [s * 0.2, 0.16, 0.4]], 0.012, 5);
      P.rod(wire, [s * 0.27, 0.56, -0.4], [s * 0.26, 0.2, -0.3], 0.01, 4);
      for (const z of [0.38, -0.36]) { P.cyl('rubber', 0.055, 0.055, 0.03, 9, s * (z > 0 ? 0.2 : 0.27), 0.055, z, 0, 0, PI / 2); P.box('metal_dark', 0.03, 0.1, 0.03, s * (z > 0 ? 0.2 : 0.27), 0.13, z); }
    }
    P.rod('plastic_red', [-0.29, 1.06, -0.56], [0.29, 1.06, -0.56], 0.016, 6);
    P.rod(wire, [-0.2, 0.16, 0.4], [0.2, 0.16, 0.4], 0.01, 4); P.rod(wire, [-0.27, 0.2, -0.36], [0.27, 0.2, -0.36], 0.01, 4);
    return P;
  };

  // Chain-link gate across a 5 m alley, spanning local X. The +X leaf stands open (angle rad).
  A.gate = (open = 1.25) => {
    const P = new Parts(), H = 2.3, post = 'metal_galvanized';
    for (const x of [-2.42, 2.42]) { P.cyl(post, 0.05, 0.05, H + 0.25, 8, x, (H + 0.25) / 2, 0); P.cyl(post, 0.06, 0.03, 0.05, 8, x, H + 0.27, 0); }
    const leaf = () => {
      const L = new Parts(), W = 2.32;
      L.tube(post, [[0.04, 0.12, 0], [W, 0.12, 0], [W, H, 0], [0.04, H, 0], [0.04, 0.12, 0]], 0.022, 6);
      L.rod(post, [0.04, H * 0.52, 0], [W, H * 0.52, 0], 0.018, 5); L.rod(post, [0.04, 0.12, 0], [W, H * 0.52, 0], 0.012, 5);
      const cq = chainQuad(W - 0.04, H - 0.12); cq.translate(0.04 + (W - 0.04) / 2, 0.12 + (H - 0.12) / 2, 0); L.add('@chain', cq);
      L.box('metal_dark', 0.05, 0.1, 0.06, 0.02, 0.5, 0); L.box('metal_dark', 0.05, 0.1, 0.06, 0.02, 1.9, 0);
      return L;
    };
    P.sub(leaf(), xf(-2.39, 0, 0));
    P.sub(leaf(), xf(2.39, 0, 0, 0, PI - open, 0)); // hinged at +X post, swung toward +Z
    P.tube('metal_rusty', [[-0.1, 1.15, 0.02], [-0.08, 0.95, 0.05], [-0.07, 0.7, 0.03]], 0.012, 4);
    P.box('metal_dark', 0.06, 0.08, 0.03, -0.07, 0.66, 0.03);
    P.add('@atlas', atlas.quad('noparking', 0.5, 0.5), xf(-1.3, 1.55, 0.03));
    return P;
  };

  // Steam vent hardware. 'grate': a street grate; 'stack': an orange-and-white standpipe over a manhole.
  A.ventGrate = () => {
    const P = new Parts();
    P.box('cast_iron', 0.9, 0.016, 0.6, 0, 0.006, 0);
    for (let i = 0; i < 9; i++) P.box('metal_dark', 0.05, 0.004, 0.5, -0.36 + i * 0.09, 0.015, 0);
    return P;
  };
  A.steamStack = () => {
    const P = new Parts(), n = 6, hh = 0.38;
    P.cyl('cast_iron', 0.42, 0.45, 0.05, 14, 0, 0.025, 0);
    for (let i = 0; i < n; i++) P.cyl(i % 2 ? 'plastic_white' : 'plastic_orange', 0.15, 0.15, hh, 12, 0, 0.05 + hh * (i + 0.5), 0, 0, 0, 0, true);
    P.cyl('plastic_orange', 0.19, 0.3, 0.16, 12, 0, 0.13, 0, 0, 0, 0, true);
    P.torus('plastic_black', 0.15, 0.012, 4, 12, 0, 0.05 + hh * n, 0, PI / 2);
    return P;
  };

  // Sagging cable between two points
  A.cable = (a, b, sag = 0.5, r = 0.012) => {
    const P = new Parts(), pts = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10; pts.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t]); }
    return P.tube('rubber', pts, r, 4);
  };

  // Light procedural stand-ins for the scanned models, used away from the hero spots.
  A.sub = {
    trashbag: () => {
      const P = new Parts(), g = new THREE.SphereGeometry(0.32, 10, 7), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { // slumped sack: flat-bottomed, wider low down, lumpy from what is inside
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), up = (y + 0.32) / 0.64;
        const n = 1 + 0.2 * Math.sin(x * 9 + y * 6 + 1.3) * Math.cos(z * 8 - y * 5) + 0.07 * Math.sin(z * 19 + x * 15);
        const w = 1.12 - 0.22 * up * up;
        p.setXYZ(i, x * n * w * 1.12, Math.max(-0.15, y * 0.72) + 0.15, z * n * w * 0.9);
      }
      g.computeVertexNormals(); P.add('plastic_black', g);
      P.cyl('plastic_black', 0.05, 0.015, 0.1, 5, 0.01, 0.43, 0.0, 0.3, 0, 0.25);
      return P;
    },
    metal_trash_can: () => {
      const P = new Parts();
      P.lathe('metal_galvanized', [[0.2, 0], [0.215, 0.02], [0.24, 0.62], [0.25, 0.64]], 12);
      P.lathe('metal_galvanized', [[0.26, 0.64], [0.26, 0.67], [0.18, 0.7], [0.05, 0.72], [0.05, 0.75], [0, 0.75]], 12);
      return P;
    },
    old_tyre: () => { const P = new Parts(); P.torus('rubber', 0.24, 0.095, 6, 14, 0, 0.095, 0, PI / 2); return P; },
    wooden_crate_02: () => {
      const P = new Parts(), s = 0.6;
      P.box('wood_plank', s - 0.03, s - 0.03, s - 0.03, 0, s / 2, 0);
      for (const a of [-1, 1]) for (const b of [-1, 1]) { P.box('wood_plank', 0.06, s, 0.06, a * (s / 2 - 0.03), s / 2, b * (s / 2 - 0.03)); P.box('wood_plank', s, 0.06, 0.06, 0, s / 2 + a * (s / 2 - 0.03), b * (s / 2 - 0.03)); P.box('wood_plank', 0.06, 0.06, s, a * (s / 2 - 0.03), s / 2 + b * (s / 2 - 0.03), 0); }
      return P;
    },
    barrel_03: () => {
      const P = new Parts();
      P.lathe('metal_painted_blue', [[0.28, 0], [0.29, 0.02], [0.29, 0.28], [0.3, 0.3], [0.29, 0.32], [0.29, 0.58], [0.3, 0.6], [0.29, 0.62], [0.29, 0.86], [0.28, 0.88], [0.27, 0.86], [0, 0.86]], 12);
      return P;
    },
  };
  return A;
}
