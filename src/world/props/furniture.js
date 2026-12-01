// Street furniture: each function returns Parts modelled facing local +Z, origin on the ground.
// Real-world sizes. Lettering comes from the module atlas (invented wording only).
import * as THREE from 'three';
import { Parts, xf, extrudeGeo, fixWinding } from './kit.js';

const PI = Math.PI;

// extrude a side profile [[z, y], ...] (counter-clockwise looking from +X... i.e. z right, y up) along X
function sideExtrude(P, mat, profile, width, x = 0, bevel = 0) {
  const g = extrudeGeo(profile, width, bevel); g.rotateY(-PI / 2); g.translate(x, 0, 0);
  return P.add(mat, g);
}

export function makeFurniture(ctx) {
  const { atlas, foliage } = ctx;
  // atlas quad, front-facing only
  const aq = (P, name, w, h, x, y, z, rx = 0, ry = 0, rz = 0, lit = false, crop) => P.add(lit ? '@atlas_lit' : '@atlas', atlas.quad(name, w, h, crop), xf(x, y, z, rx, ry, rz));
  const F = {};

  F.hydrant = (body = 'metal_painted_red', cap = 'cast_iron') => { const HS = 11;
    const P = new Parts();
    P.lathe(body, [[0.165, 0], [0.165, 0.03], [0.12, 0.045], [0.104, 0.075], [0.1, 0.4], [0.12, 0.41], [0.12, 0.445], [0.106, 0.455], [0.108, 0.6], [0.132, 0.61], [0.132, 0.632]], HS);
    P.lathe(body, [[0.132, 0.632], [0.118, 0.645], [0.108, 0.69], [0.082, 0.728], [0.046, 0.748], [0.03, 0.752], [0.03, 0.79], [0, 0.792]], HS);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * PI * 2 + 0.2; P.box(body, 0.026, 0.022, 0.026, Math.cos(a) * 0.142, 0.041, Math.sin(a) * 0.142, 0, -a, 0); P.box(cap, 0.02, 0.02, 0.02, Math.cos(a) * 0.12, 0.642, Math.sin(a) * 0.12, 0, -a, 0); }
    for (const s of [-1, 1]) { // side hose nozzles
      P.cyl(body, 0.05, 0.054, 0.1, 10, s * 0.14, 0.52, 0, 0, 0, PI / 2);
      P.cyl(cap, 0.058, 0.058, 0.03, 10, s * 0.2, 0.52, 0, 0, 0, PI / 2);
      P.cyl(cap, 0.02, 0.02, 0.03, 5, s * 0.228, 0.52, 0, 0, 0, PI / 2);
    }
    P.cyl(body, 0.066, 0.072, 0.1, 12, 0, 0.47, 0.145, PI / 2); // pumper nozzle
    P.cyl(cap, 0.076, 0.076, 0.032, 12, 0, 0.47, 0.208, PI / 2);
    P.cyl(cap, 0.024, 0.024, 0.034, 5, 0, 0.47, 0.238, PI / 2);
    // cap chains hanging back to the barrel, the pentagon operating nut, lugs on the pumper cap
    for (const s of [-1, 1]) P.tube('cast_iron', [[s * 0.2, 0.47, 0.03], [s * 0.19, 0.4, 0.06], [s * 0.15, 0.36, 0.08], [s * 0.11, 0.39, 0.06]], 0.006, 3);
    P.tube('cast_iron', [[0.03, 0.4, 0.205], [0.07, 0.34, 0.19], [0.1, 0.33, 0.13], [0.1, 0.38, 0.06]], 0.006, 3);
    P.cyl(cap, 0.03, 0.03, 0.045, 5, 0, 0.812, 0);
    for (let i = 0; i < 4; i++) { const a = (i / 4) * PI * 2 + 0.4; P.box(cap, 0.03, 0.03, 0.03, Math.cos(a) * 0.08, 0.47 + Math.sin(a) * 0.08, 0.208); }
    return P;
  };

  F.bin = (color = 'metal_painted_green') => {
    const P = new Parts();
    P.cyl('metal_dark', 0.285, 0.285, 0.05, 16, 0, 0.025, 0);
    P.cyl('plastic_black', 0.25, 0.25, 0.72, 14, 0, 0.44, 0);
    for (let i = 0; i < 18; i++) { const a = (i / 18) * PI * 2; P.box(color, 0.05, 0.76, 0.01, Math.sin(a) * 0.272, 0.44, Math.cos(a) * 0.272, 0, a, 0); }
    P.torus(color, 0.275, 0.018, 4, 14, 0, 0.82, 0, PI / 2); P.torus(color, 0.275, 0.014, 4, 14, 0, 0.3, 0, PI / 2); P.torus(color, 0.275, 0.014, 4, 14, 0, 0.08, 0, PI / 2);
    for (let i = 0; i < 3; i++) { const a = (i / 3) * PI * 2 + 0.5; P.cyl(color, 0.014, 0.014, 0.18, 5, Math.sin(a) * 0.265, 0.91, Math.cos(a) * 0.265); }
    P.lathe(color, [[0.31, 0.985], [0.31, 1.0], [0.25, 1.05], [0.13, 1.085], [0, 1.092]], 16);
    P.cyl(color, 0.31, 0.31, 0.012, 16, 0, 0.99, 0);
    // liner bag folded over the rim, and an overfull heap of rubbish showing in the gap under the lid
    P.torus('plastic_black', 0.262, 0.024, 5, 16, 0, 0.822, 0, PI / 2);
    { const g = new THREE.SphereGeometry(0.235, 10, 6), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = 1 + 0.16 * Math.sin(x * 23 + z * 17) * Math.cos(z * 29 - x * 11); p.setXYZ(i, x * n, Math.max(-0.02, y * 0.42 * n), z * n); }
      g.computeVertexNormals(); P.add('plastic_black', g, xf(0, 0.8, 0)); }
    const paper = 'plastic_white:#b9b6ac', cup = 'plastic_white:#b9b6ac', lidc = 'plastic_black';
    // paper cups with lids and straws, a crushed can, balled-up paper, a greasy bag, a folded pizza box
    for (const [x, y, z, rx, rz] of [[0.12, 0.89, 0.1, 0.9, 0.3], [-0.13, 0.875, 0.06, -0.4, 1.1], [0.02, 0.9, -0.14, 1.3, -0.5]]) {
      P.cyl(cup, 0.042, 0.03, 0.11, 8, x, y, z, rx, 0, rz); P.cyl(lidc, 0.045, 0.045, 0.012, 8, x + Math.sin(rz) * -0.06 * Math.cos(rx), y + 0.055 * Math.cos(rx) * Math.cos(rz), z + Math.sin(rx) * 0.06, rx, 0, rz);
    }
    P.cyl('aluminium', 0.031, 0.033, 0.1, 7, -0.03, 0.905, 0.15, 1.5, 0.6, 0.2);
    for (const [x, y, z, s] of [[0.17, 0.88, -0.05, 0.05], [-0.1, 0.9, -0.1, 0.06], [0.05, 0.92, 0.03, 0.045], [-0.19, 0.87, -0.02, 0.04], [0.0, 0.88, 0.2, 0.04]]) {
      const g = new THREE.IcosahedronGeometry(s, 0), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const k = 0.75 + 0.5 * Math.abs(Math.sin(p.getX(i) * 91 + p.getY(i) * 57 + p.getZ(i) * 73 + x * 40)); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k * 0.8, p.getZ(i) * k); }
      g.computeVertexNormals(); P.add(paper, g, xf(x, y, z, x * 5, z * 7, 0));
    }
    P.box('cardboard', 0.3, 0.035, 0.24, -0.05, 0.9, -0.2, 1.0, 0.5, 0.25);                         // pizza box jammed in edgeways
    P.box('cardboard', 0.13, 0.17, 0.07, 0.2, 0.9, 0.16, 0.3, 0.8, -0.5);                  // takeaway bag
    P.add('@atlas', atlas.quad('frontpage', 0.2, 0.27), xf(-0.2, 0.9, 0.14, -0.9, -0.9, 0.3));     // a newspaper
    P.add('@atlas', atlas.quad('flyer', 0.13, 0.13, [0.5, 0.5, 1, 1]), xf(0.1, 0.935, -0.02, -1.3, 0.4, 0));
    // dirt and rust washed down the slats, soot on the dome, stickers and a tag
    P.add('@decal', atlas.remap(new THREE.CylinderGeometry(0.2795, 0.2795, 0.76, 18, 1, true), 'streaks'), xf(0, 0.44, 0));
    { const g = new THREE.LatheGeometry([[0.312, 0.99], [0.312, 1.004], [0.252, 1.054], [0.132, 1.089]].map((p) => new THREE.Vector2(p[0], p[1])), 18);
      P.add('@decal', atlas.remap(fixWinding(g.toNonIndexed()), 'streaks', [0, 0.05, 1, 0.5])); }
    for (const [a, y, i, s] of [[0.5, 0.56, 2, 0.1], [0.92, 0.42, 5, 0.085], [2.6, 0.62, 9, 0.1], [4.1, 0.5, 14, 0.09], [5.3, 0.36, 7, 0.08]]) {
      const [u0, v0, u1, v1] = [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4, (i % 4 + 1) / 4, 1 - Math.floor(i / 4) / 4];
      P.add('@decal', atlas.quad('stickers', s, s, [u0, v0, u1, v1]), xf(Math.sin(a) * 0.2815, y, Math.cos(a) * 0.2815, 0, a, (i % 3 - 1) * 0.12));
    }
    P.add('@atlas', atlas.quad('graffiti', 0.3, 0.15), xf(Math.sin(3.4) * 0.283, 0.52, Math.cos(3.4) * 0.283, 0, 3.4, 0.1));
    // What makes it a street bin and not a cylinder, even as a silhouette at night:
    // a bright galvanised rim band and base ring that catch the lamps,
    P.torus('metal_galvanized', 0.283, 0.016, 5, 18, 0, 0.835, 0, PI / 2); P.torus('metal_galvanized', 0.29, 0.012, 4, 18, 0, 0.055, 0, PI / 2);
    // a pale grey liner bag pulled over the rim and hanging down in uneven folds,
    { const n = 20, pos = [], g = new THREE.BufferGeometry();
      const ring = (k) => { const a = (k / n) * PI * 2, drop = 0.09 + 0.07 * Math.abs(Math.sin(a * 2.5 + 0.7)) + 0.04 * Math.sin(a * 7), ro = 0.292 + 0.012 * Math.sin(a * 9);
        return [[Math.sin(a) * 0.268, 0.85, Math.cos(a) * 0.268], [Math.sin(a) * ro, 0.845, Math.cos(a) * ro], [Math.sin(a) * (ro + 0.004), 0.84 - drop, Math.cos(a) * (ro + 0.004)]]; };
      for (let k = 0; k < n; k++) { const A = ring(k), B = ring(k + 1); for (let j = 0; j < 2; j++) pos.push(...A[j], ...A[j + 1], ...B[j], ...B[j], ...A[j + 1], ...B[j + 1]); }   // wound to face out and up
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
      P.add('plastic_white:#8f918c', g); }
    // a dent in the slats (two bars pushed in and skewed), a bent slat sprung outward,
    for (const [a, dx, rz] of [[1.25, -0.022, 0.07], [1.6, -0.03, -0.05], [4.6, 0.02, 0.1]]) P.box(color, 0.05, 0.5, 0.012, Math.sin(a) * (0.276 + dx), 0.5, Math.cos(a) * (0.276 + dx), 0, a, rz);
    // rubbish that did not fit: a cup and a can left on the dome, a paper bag wedged in the gap,
    P.cyl(cup, 0.043, 0.031, 0.115, 8, 0.07, 1.118, 0.1, 0, 0, 0.1); P.cyl('plastic_black', 0.046, 0.046, 0.012, 8, 0.064, 1.18, 0.1);
    P.cyl('aluminium', 0.033, 0.033, 0.12, 7, -0.12, 1.085, -0.05, PI / 2, 0.7, 0);
    P.box('cardboard:#8a7a5c', 0.2, 0.26, 0.09, 0.27, 0.93, -0.12, 0.25, 0.9, -0.55);
    // a pizza box propped against the foot, a knotted carrier bag slumped beside it, a cup on its side
    P.box('cardboard', 0.42, 0.42, 0.045, -0.2, 0.2, 0.36, -0.38, -0.5, 0.05);
    { const g = new THREE.SphereGeometry(0.17, 8, 6), p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.2 * Math.sin(x * 31 + z * 19) * Math.cos(y * 23); p.setXYZ(i, x * k * 1.15, Math.max(-0.1, y * 0.8 * k), z * k); }
      g.computeVertexNormals(); P.add('plastic_white:#a8a8a2', g, xf(0.33, 0.1, 0.22)); }
    P.cyl('plastic_white:#a8a8a2', 0.012, 0.03, 0.09, 5, 0.33, 0.27, 0.22, 0.3, 0, 0.2);
    P.cyl(cup, 0.042, 0.03, 0.11, 8, 0.1, 0.04, 0.42, 0, 0.6, PI / 2);
    return P;
  };

  F.paperBox = (color = 'metal_painted_blue', label = 'paper_a') => {
    const P = new Parts();
    P.box('metal_dark', 0.42, 0.02, 0.38, 0, 0.01, 0); P.box(color, 0.09, 0.36, 0.09, 0, 0.19, 0);
    sideExtrude(P, color, [[-0.21, 0.36], [0.21, 0.36], [0.21, 0.92], [0.12, 1.17], [-0.21, 1.17]], 0.48, 0, 0.006);
    aq(P, label, 0.42, 0.5, 0, 0.64, 0.219);
    aq(P, 'frontpage', 0.38, 0.23, 0, 1.045, 0.181, -0.346);
    P.box('metal_dark', 0.44, 0.03, 0.012, 0, 0.925, 0.222); P.box('chrome', 0.3, 0.022, 0.03, 0, 0.9, 0.24);
    P.box('metal_dark', 0.44, 0.27, 0.006, 0, 1.045, 0.17, -0.346); P.box('metal_dark', 0.1, 0.07, 0.12, 0.15, 1.2, -0.1);
    return P;
  };

  F.postBox = () => {
    const P = new Parts(), pr = [[-0.26, 0.14], [0.26, 0.14], [0.26, 0.95]];
    for (let i = 1; i < 8; i++) { const a = (i / 8) * PI; pr.push([0.26 * Math.cos(a), 0.95 + 0.3 * Math.sin(a)]); }
    pr.push([-0.26, 0.95]);
    sideExtrude(P, 'metal_painted_blue', pr, 0.56, 0, 0.008);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box('metal_painted_blue', 0.05, 0.15, 0.05, sx * 0.24, 0.075, sz * 0.22);
    P.box('metal_painted_blue', 0.5, 0.2, 0.03, 0, 1.06, 0.215, -0.55); P.box('chrome', 0.2, 0.025, 0.03, 0, 1.1, 0.245, -0.55);
    aq(P, 'postlabel', 0.38, 0.19, 0, 0.66, 0.272);
    return P;
  };

  F.meter = () => {
    const P = new Parts();
    P.cyl('metal_galvanized', 0.028, 0.03, 1.08, 8, 0, 0.54, 0); P.cyl('metal_galvanized', 0.05, 0.05, 0.015, 8, 0, 0.008, 0);
    P.box('metal_dark', 0.16, 0.05, 0.1, 0, 1.1, 0);
    P.box('metal_dark', 0.15, 0.2, 0.11, 0, 1.225, 0); P.cyl('metal_dark', 0.075, 0.075, 0.11, 12, 0, 1.325, 0, PI / 2);
    aq(P, 'meter', 0.12, 0.24, 0, 1.25, 0.057);
    P.add('@decal', atlas.quad('stickers', 0.1, 0.1, [0.25, 0.5, 0.5, 0.75]), xf(0.01, 1.24, -0.057, 0, PI, 0.15));
    P.add('@decal', atlas.remap(new THREE.CylinderGeometry(0.0305, 0.032, 0.9, 8, 1, true), 'streaks', [0.1, 0, 0.5, 1]), xf(0, 0.6, 0));
    return P;
  };

  F.payStation = () => {
    const P = new Parts();
    P.box('concrete_dirty', 0.5, 0.06, 0.42, 0, 0.03, 0);
    P.box('metal_dark', 0.4, 1.3, 0.3, 0, 0.71, 0); P.box('metal_painted_blue', 0.42, 0.06, 0.32, 0, 1.39, 0);
    aq(P, 'paystation', 0.36, 0.54, 0, 1.05, 0.152);
    aq(P, 'paystation', 0.27, 0.135, 0, 1.092, 0.154, 0, 0, 0, true, [0.117, 0.469, 0.883, 0.719]);
    P.cyl('metal_dark', 0.02, 0.02, 0.25, 6, 0, 1.54, -0.05); P.box('glass_dark', 0.36, 0.015, 0.3, 0, 1.68, -0.05, 0.35);
    return P;
  };

  F.bikeRack = () => {
    const P = new Parts();
    P.tube('metal_galvanized', [[-0.36, 0, 0], [-0.36, 0.6, 0], [-0.33, 0.72, 0], [-0.24, 0.8, 0], [0, 0.83, 0], [0.24, 0.8, 0], [0.33, 0.72, 0], [0.36, 0.6, 0], [0.36, 0, 0]], 0.025, 7);
    P.cyl('metal_galvanized', 0.07, 0.07, 0.012, 8, -0.36, 0.006, 0); P.cyl('metal_galvanized', 0.07, 0.07, 0.012, 8, 0.36, 0.006, 0);
    return P;
  };

  // A city bike, parked. opts.noFront: front wheel stolen.
  F.bike = (frame = 'metal_painted_red', opts = {}) => {
    const P = new Parts(), R = [0, 0.34, -0.5], Fr = [0, 0.34, 0.54], B = [0, 0.29, -0.06], S = [0, 0.82, -0.23], H1 = [0, 0.88, 0.36], H2 = [0, 0.74, 0.4];
    const wheel = (c) => {
      P.torus('rubber', 0.322, 0.02, 4, 16, c[0], c[1], c[2], 0, PI / 2); P.torus('aluminium', 0.298, 0.011, 3, 16, c[0], c[1], c[2], 0, PI / 2);
      for (let k = 0; k < 5; k++) P.box('aluminium', 0.004, 0.59, 0.004, c[0], c[1], c[2], (k / 5) * PI);
      P.cyl('aluminium', 0.022, 0.022, 0.1, 6, c[0], c[1], c[2], 0, 0, PI / 2);
    };
    wheel(R); if (!opts.noFront) wheel(Fr);
    P.rod(frame, S, B, 0.017); P.rod(frame, B, H2, 0.02); P.rod(frame, S, H1, 0.016); P.rod(frame, H2, [0, 0.93, 0.345], 0.02);
    for (const s of [-1, 1]) {
      P.rod(frame, [s * 0.02, S[1], S[2]], [s * 0.05, R[1], R[2]], 0.009); P.rod(frame, [s * 0.025, B[1], B[2]], [s * 0.05, R[1], R[2]], 0.011);
      P.rod(frame, [s * 0.03, H2[1], H2[2]], [s * 0.05, Fr[1], Fr[2]], 0.012);
    }
    P.rod('aluminium', S, [0, 0.95, -0.27], 0.012); P.box('rubber', 0.15, 0.045, 0.27, 0, 0.975, -0.29);
    P.rod('aluminium', [0, 0.93, 0.345], [0, 1.0, 0.39], 0.012); P.rod('aluminium', [-0.29, 1.0, 0.39], [0.29, 1.0, 0.39], 0.011);
    for (const s of [-1, 1]) P.rod('rubber', [s * 0.19, 1.0, 0.39], [s * 0.3, 1.0, 0.39], 0.016);
    P.cyl('metal_dark', 0.095, 0.095, 0.006, 14, 0.055, B[1], B[2], 0, 0, PI / 2);
    P.rod('aluminium', [0.07, B[1], B[2]], [0.075, B[1] - 0.16, B[2] + 0.05], 0.009); P.rod('aluminium', [-0.07, B[1], B[2]], [-0.075, B[1] + 0.16, B[2] - 0.05], 0.009);
    P.box('rubber', 0.09, 0.02, 0.06, 0.12, B[1] - 0.16, B[2] + 0.05); P.box('rubber', 0.09, 0.02, 0.06, -0.12, B[1] + 0.16, B[2] - 0.05);
    P.box('metal_dark', 0.004, 0.012, 0.44, 0.055, 0.345, -0.28, 0.1); P.box('metal_dark', 0.004, 0.012, 0.44, 0.055, 0.27, -0.28, -0.04);
    P.tube('metal_dark', [[0.0, 0.84, 0.1], [0.07, 0.86, 0.1], [0.11, 0.74, 0.1], [0.07, 0.62, 0.1], [0, 0.64, 0.1]], 0.012, 5, 10); // U-lock
    return P;
  };

  F.bench = () => {
    const P = new Parts();
    for (const x of [-0.84, 0, 0.84]) {
      P.rod('cast_iron', [x, 0, 0.23], [x, 0.43, 0.2], 0.022, 5); P.tube('cast_iron', [[x, 0, -0.27], [x, 0.43, -0.2], [x, 0.88, -0.31]], 0.022, 5);
      P.box('cast_iron', 0.045, 0.04, 0.46, x, 0.43, 0.0);
      if (x !== 0) P.tube('cast_iron', [[x, 0.43, 0.22], [x, 0.63, 0.24], [x, 0.66, 0.16], [x, 0.66, -0.25]], 0.018, 5);
      P.box('cast_iron', 0.09, 0.012, 0.09, x, 0.006, 0.23); P.box('cast_iron', 0.09, 0.012, 0.09, x, 0.006, -0.27);
    }
    for (let i = 0; i < 5; i++) P.box('wood_plank', 1.8, 0.032, 0.078, 0, 0.466 - Math.abs(i - 2) * 0.003, -0.17 + i * 0.092, 0, 0, 0);
    for (let i = 0; i < 3; i++) { const y = 0.6 + i * 0.105; P.box('wood_plank', 1.8, 0.085, 0.03, 0, y, -0.215 - (y - 0.43) * 0.24, -0.24); }
    return P;
  };

  F.bollard = () => {
    const P = new Parts();
    P.lathe('cast_iron', [[0.1, 0], [0.1, 0.03], [0.072, 0.06], [0.066, 0.7], [0.085, 0.72], [0.085, 0.78], [0.064, 0.8], [0.04, 0.9], [0, 0.905]], 7);
    P.cyl('road_paint_white', 0.0695, 0.069, 0.07, 8, 0, 0.62, 0, 0, 0, 0, true);
    return P;
  };

  F.cabinet = () => {
    const P = new Parts();
    P.box('concrete_dirty', 0.96, 0.12, 0.62, 0, 0.06, 0); P.box('metal_galvanized', 0.84, 1.26, 0.5, 0, 0.75, 0); P.box('metal_galvanized', 0.9, 0.04, 0.56, 0, 1.4, 0);
    for (const s of [-1, 1]) { P.box('metal_galvanized', 0.395, 1.14, 0.014, s * 0.205, 0.76, 0.254); P.box('metal_dark', 0.03, 0.14, 0.03, s * 0.05, 0.8, 0.27); }
    for (let i = 0; i < 6; i++) { P.box('metal_dark', 0.012, 0.022, 0.3, 0.424, 1.12 + i * 0.035, 0, 0, 0, 0.5); P.box('metal_dark', 0.012, 0.022, 0.3, -0.424, 1.12 + i * 0.035, 0, 0, 0, -0.5); }
    aq(P, 'cabinet', 0.24, 0.24, -0.2, 1.1, 0.263);
    aq(P, 'graffiti', 0.62, 0.31, 0.05, 0.62, -0.252, 0, PI); aq(P, 'graffiti', 0.4, 0.2, 0.19, 0.5, 0.263);
    // years on the street: layered bills on the road side, dirt runs and rust on every face, stickers, a taped flyer
    P.add('@atlas', atlas.quad('bills', 0.46, 0.46, [0, 0, 0.5, 1]), xf(-0.17, 1.06, -0.2515, 0, PI, 0.03));
    P.add('@atlas', atlas.quad('flyer', 0.2, 0.2, [0, 0.5, 0.5, 1]), xf(0.2, 1.05, -0.2518, 0, PI, -0.08));
    P.add('@decal', atlas.quad('streaks', 0.84, 1.26), xf(0, 0.75, 0.2645)); P.add('@decal', atlas.quad('streaks', 0.84, 1.26, [1, 0, 0, 1]), xf(0, 0.75, -0.2535, 0, PI));
    for (const s of [-1, 1]) P.add('@decal', atlas.quad('streaks', 0.5, 1.26, [0.2, 0, 0.8, 1]), xf(s * 0.4215, 0.75, 0, 0, s * PI / 2));
    P.add('@decal', atlas.quad('streaks', 0.9, 0.56, [0, 0.55, 1, 1]), xf(0, 1.4215, 0, -PI / 2));
    for (const [x, y, z, ry, i, s] of [[0.22, 1.2, 0.265, 0, 1, 0.11], [0.1, 0.98, 0.265, 0, 6, 0.09], [-0.25, 0.42, 0.265, 0, 11, 0.1], [0.422, 0.9, 0.1, PI / 2, 3, 0.12], [-0.422, 1.0, -0.05, -PI / 2, 12, 0.1], [0.24, 0.5, -0.254, PI, 4, 0.11], [-0.3, 0.6, -0.254, PI, 13, 0.1]]) {
      P.add('@decal', atlas.quad('stickers', s, s, [(i % 4) / 4, 1 - (Math.floor(i / 4) + 1) / 4, (i % 4 + 1) / 4, 1 - Math.floor(i / 4) / 4]), xf(x, y, z, 0, ry, (i % 3 - 1) * 0.1));
    }
    return P;
  };

  // Bus shelter: 4.4 m long, open toward +Z (the road), lit advert box on the +X end.
  F.busShelter = () => {
    const P = new Parts(), fr = 'metal_dark';
    for (const x of [-2.1, 0, 2.1]) { P.box(fr, 0.09, 2.5, 0.09, x, 1.25, -0.6); P.box(fr, 0.2, 0.02, 0.2, x, 0.01, -0.6); P.box(fr, 0.07, 0.09, 1.6, x, 2.48, 0.1, 0.035); }
    P.box(fr, 4.5, 0.1, 0.07, 0, 2.5, -0.68); P.box(fr, 4.5, 0.07, 0.06, 0, 2.44, 0.88);
    P.box('glass_storefront', 4.44, 0.014, 1.56, 0, 2.535, 0.1, 0.035);
    P.box(fr, 4.2, 0.05, 0.05, 0, 0.32, -0.6); P.box(fr, 4.2, 0.05, 0.05, 0, 2.12, -0.6);
    P.box('glass_storefront', 2.0, 1.75, 0.012, -1.05, 1.22, -0.6); P.box('glass_storefront', 2.0, 1.75, 0.012, 1.05, 1.22, -0.6);
    P.box('road_paint_white', 4.1, 0.05, 0.016, 0, 1.45, -0.6);
    // west end: half-height glass return
    P.box(fr, 0.05, 0.05, 0.9, -2.1, 0.32, -0.15); P.box(fr, 0.05, 1.85, 0.05, -2.1, 1.22, 0.3); P.box('glass_storefront', 0.012, 1.75, 0.86, -2.1, 1.22, -0.14);
    // east end: advert light box
    P.box(fr, 0.2, 2.02, 1.34, 2.16, 1.29, 0.05); P.box(fr, 0.1, 0.28, 0.1, 2.16, 0.14, -0.4); P.box(fr, 0.1, 0.28, 0.1, 2.16, 0.14, 0.5);
    aq(P, 'ad_a', 1.2, 1.8, 2.262, 1.3, 0.05, 0, PI / 2, 0, true); aq(P, 'ad_b', 1.2, 1.8, 2.058, 1.3, 0.05, 0, -PI / 2, 0, true);
    // bench
    P.box('wood_plank', 2.6, 0.045, 0.34, -0.5, 0.5, -0.34); P.box('wood_plank', 2.6, 0.2, 0.03, -0.5, 0.78, -0.52, -0.15);
    for (const x of [-1.6, -0.5, 0.6]) { P.box(fr, 0.05, 0.05, 0.4, x, 0.46, -0.38); P.box(fr, 0.05, 0.46, 0.05, x, 0.23, -0.3); }
    // roof light
    P.box('emissive_cool', 1.5, 0.03, 0.09, -0.4, 2.42, 0.0);
    // stop flag
    P.cyl('metal_galvanized', 0.03, 0.03, 3.0, 8, -2.9, 1.5, 0.45); P.box(fr, 0.5, 0.5, 0.03, -2.9, 2.7, 0.45, 0, PI / 2);
    aq(P, 'busstop', 0.46, 0.46, -2.884, 2.7, 0.45, 0, PI / 2); aq(P, 'busstop', 0.46, 0.46, -2.916, 2.7, 0.45, 0, -PI / 2);
    return P;
  };

  F.planter = (rng) => {
    const P = new Parts(), w = 1.5, d = 0.62, h = 0.58, t = 0.07;
    P.box('concrete_dirty', w, h, t, 0, h / 2, d / 2 - t / 2); P.box('concrete_dirty', w, h, t, 0, h / 2, -d / 2 + t / 2);
    P.box('concrete_dirty', t, h, d - 2 * t, w / 2 - t / 2, h / 2, 0); P.box('concrete_dirty', t, h, d - 2 * t, -w / 2 + t / 2, h / 2, 0);
    P.box('soil_planter', w - 2 * t, 0.1, d - 2 * t, 0, h - 0.09, 0);
    for (let i = 0; i < 7; i++) {
      const x = -0.55 + (i % 4) * 0.36 + rng.range(-0.08, 0.08), z = rng.range(-0.12, 0.12), sz = rng.range(0.6, 0.85);
      P.add('@foliage', foliage.card(2, sz * 1.25, sz), xf(x, h - 0.12, z, 0, rng.range(0, PI), 0));
      P.add('@foliage', foliage.card(2, sz * 1.25, sz), xf(x, h - 0.12, z, 0, rng.range(0, PI) + PI / 2, 0));
    }
    P.add('@foliage', foliage.card(1, 0.8, 0.8), xf(0.45, h - 0.06, 0.05, 0, 0.7, 0));
    return P;
  };

  F.cafeBarrier = () => {
    const P = new Parts();
    for (const x of [-0.98, 0.98]) { P.cyl('metal_dark', 0.17, 0.18, 0.025, 14, x, 0.0125, 0); P.cyl('aluminium', 0.02, 0.02, 0.95, 8, x, 0.49, 0); P.sphere('aluminium', 0.03, 8, 6, x, 0.97, 0); }
    P.box('aluminium', 1.94, 0.025, 0.025, 0, 0.9, 0); P.box('aluminium', 1.94, 0.02, 0.02, 0, 0.16, 0);
    P.box('metal_dark', 1.9, 0.68, 0.008, 0, 0.53, 0);
    aq(P, 'cafe_banner', 1.84, 0.46, 0, 0.56, 0.006); aq(P, 'cafe_banner', 1.84, 0.46, 0, 0.56, -0.006, 0, PI);
    return P;
  };

  F.aFrame = (a = 'chalk_a', b = 'chalk_b') => {
    const P = new Parts(), t = 0.2;
    for (const s of [-1, 1]) {
      const ry = s > 0 ? 0 : PI, m = xf(0, 0, 0, 0, ry, 0), Q = new Parts();
      // Each leaf: two pale timber legs running the full height (the board stops 14 cm short of the
      // ground, so the legs and the gap under it show), top and bottom rails, a recessed chalkboard.
      // Built upright about the foot of the leg, then leaned back by t.
      const lean = xf(0, 0, 0.2, -t), wood = 'wood_plank:#8a7453';
      for (const x of [-0.3, 0.3]) Q.add(wood, new THREE.BoxGeometry(0.045, 1.04, 0.032).translate(x, 0.52, 0), lean);
      Q.add(wood, new THREE.BoxGeometry(0.56, 0.05, 0.03).translate(0, 1.0, 0), lean); Q.add(wood, new THREE.BoxGeometry(0.56, 0.045, 0.03).translate(0, 0.165, 0), lean);
      Q.add('wood_dark', new THREE.BoxGeometry(0.56, 0.8, 0.012).translate(0, 0.585, -0.006), lean);
      Q.add('@atlas', atlas.quad(s > 0 ? a : b, 0.54, 0.78).translate(0, 0.585, 0.002), lean);
      // rubber feet
      for (const x of [-0.3, 0.3]) Q.add('rubber', new THREE.BoxGeometry(0.055, 0.02, 0.05).translate(x, 0.01, 0), lean);
      P.sub(Q, m);
    }
    // two strap hinges over the apex, and a sagging chain each side that stops the legs splaying
    for (const x of [-0.2, 0.2]) P.box('metal_galvanized', 0.07, 0.012, 0.09, x, 1.026, 0);
    for (const x of [-0.325, 0.325]) P.tube('metal_dark', [[x, 0.42, 0.115], [x, 0.36, 0.05], [x, 0.345, 0], [x, 0.36, -0.05], [x, 0.42, -0.115]], 0.006, 3);
    return P;
  };

  F.cone = () => {
    const P = new Parts(), r = (y) => 0.135 - (y - 0.03) * (0.1 / 0.69);
    P.box('rubber', 0.36, 0.03, 0.36, 0, 0.015, 0);
    P.lathe('plastic_orange', [[0.135, 0.03], [r(0.36), 0.36]], 9); P.lathe('road_paint_white', [[r(0.36), 0.36], [r(0.5), 0.5]], 9);
    P.lathe('plastic_orange', [[r(0.5), 0.5], [r(0.56), 0.56]], 9); P.lathe('road_paint_white', [[r(0.56), 0.56], [r(0.63), 0.63]], 9);
    P.lathe('plastic_orange', [[r(0.63), 0.63], [0.035, 0.72], [0, 0.722]], 9);
    return P;
  };

  F.newspapers = (rng) => {
    const P = new Parts(); let y = 0;
    const n = rng.int(2, 4);
    for (let i = 0; i < n; i++) {
      const h = rng.range(0.1, 0.16), ry = rng.range(-0.25, 0.25), ox = rng.range(-0.03, 0.03), oz = rng.range(-0.03, 0.03);
      P.box('fabric_canvas', 0.31, h, 0.42, ox, y + h / 2, oz, 0, ry, 0);
      P.box('plastic_orange', 0.012, h + 0.006, 0.425, ox, y + h / 2, oz, 0, ry, 0); P.box('plastic_orange', 0.315, h + 0.006, 0.012, ox, y + h / 2, oz, 0, ry, 0);
      y += h;
      if (i === n - 1) P.add('@atlas', atlas.quad('frontpage', 0.3, 0.41), xf(ox, y + 0.004, oz, -PI / 2, ry, 0));
    }
    return P;
  };

  F.treePit = () => {
    const P = new Parts();
    P.box('soil_planter', 1.24, 0.02, 1.24, 0, 0.004, 0);
    for (const s of [-1, 1]) { P.box('cast_iron', 1.4, 0.04, 0.08, 0, 0.012, s * 0.66); P.box('cast_iron', 0.08, 0.04, 1.24, s * 0.66, 0.012, 0); }
    return P;
  };

  return F;
}
