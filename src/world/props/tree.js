// Urban street tree in late autumn: a real branching skeleton (trunk, scaffold limbs, branches,
// branchlets as tapered tubes) with sparse sprays of twigs and yellow-brown leaves on alpha cards.
import * as THREE from 'three';
import { Parts, tubeGeo, xf } from './kit.js';

const UP = new THREE.Vector3(0, 1, 0);

export function makeTree(rng, foliage, opts = {}) {
  const P = new Parts();
  const H = opts.trunk ?? rng.range(3.4, 4.3), R0 = opts.radius ?? rng.range(0.15, 0.2);
  const maxDepth = 3, tmp = new THREE.Vector3(), axis = new THREE.Vector3(), q = new THREE.Quaternion();
  const cards = [];
  let top = 0;

  function perp(d) { axis.crossVectors(d, Math.abs(d.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : UP).normalize(); return axis; }

  function grow(p, dir, len, r0, depth, az0) {
    const steps = depth === 0 ? 6 : depth === 1 ? 4 : depth === 2 ? 3 : 1, r1 = r0 * (depth === 0 ? 0.78 : 0.62);
    const pts = [p.clone()], radii = [depth === 0 ? r0 * 1.45 : r0];
    const d = dir.clone(), pos = p.clone();
    for (let i = 1; i <= steps; i++) {
      const wob = depth === 0 ? 0.035 : 0.16;
      d.x += rng.range(-wob, wob); d.z += rng.range(-wob, wob);
      d.y += depth === 0 ? 0 : depth === 1 ? 0.1 : rng.range(-0.02, 0.12); // limbs curve upward toward the light
      d.normalize();
      pos.addScaledVector(d, len / steps);
      pts.push(pos.clone());
      const t = i / steps; radii.push(depth === 0 && i === 1 ? r0 * 1.05 : r0 + (r1 - r0) * t);
    }
    P.add('bark', tubeGeo(pts, radii, depth === 0 ? 8 : depth === 1 ? 6 : depth === 2 ? 4 : 3, false));
    top = Math.max(top, pos.y);
    if (depth === maxDepth) {
      // sprays at the tip and one part-way
      // Two crossed sprays at the tip only (was three plus one part-way): half the cards, so the crown
      // is a readable lattice of twigs against the facades instead of an overlapping dark mass.
      for (let k = 0; k < 2; k++) cards.push({ p: pts[steps].clone(), d: d.clone(), k: k * 1.5 });
      return;
    }
    // forks at the end
    const kids = depth === 0 ? rng.int(4, 5) : rng.int(2, 3);
    const spin = az0 + rng.range(0, Math.PI * 2);
    for (let c = 0; c < kids; c++) {
      const tilt = depth === 0 ? rng.range(0.45, 0.95) : rng.range(0.35, 0.8);
      const cd = d.clone(); q.setFromAxisAngle(perp(d), tilt); cd.applyQuaternion(q);
      q.setFromAxisAngle(d, spin + (c / kids) * Math.PI * 2 + rng.range(-0.35, 0.35)); cd.applyQuaternion(q).normalize();
      grow(pos, cd, len * (depth === 0 ? rng.range(0.5, 0.66) : rng.range(0.62, 0.82)), r1 * (kids > 2 ? 0.62 : 0.72), depth + 1, spin);
    }
    // side shoots along the limb
    if (depth >= 1) for (let i = 1; i < steps; i++) if (rng.chance(0.8)) {
      const cd = d.clone(); q.setFromAxisAngle(perp(d), rng.range(0.6, 1.1)); cd.applyQuaternion(q);
      q.setFromAxisAngle(d, rng.range(0, Math.PI * 2)); cd.applyQuaternion(q).normalize();
      grow(pts[i], cd, len * rng.range(0.4, 0.6), radii[i] * 0.45, Math.min(maxDepth, depth + 2), 0);
    }
  }
  grow(new THREE.Vector3(0, -0.05, 0), new THREE.Vector3(rng.range(-0.03, 0.03), 1, rng.range(-0.03, 0.03)).normalize(), H, R0, 0, 0);

  // root flare
  for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + rng.range(-0.3, 0.3); P.add('bark', tubeGeo([new THREE.Vector3(0, 0.34, 0), new THREE.Vector3(Math.cos(a) * R0 * 1.25, 0.1, Math.sin(a) * R0 * 1.25), new THREE.Vector3(Math.cos(a) * R0 * 2.3, -0.03, Math.sin(a) * R0 * 2.3)], [R0 * 0.5, R0 * 0.42, R0 * 0.22], 4)); }

  // crown centre and radius, for the foliage's own occlusion and its outward shading normals
  const c0 = new THREE.Vector3(); let R = 0.001;
  for (const c of cards) c0.add(c.p); c0.multiplyScalar(1 / Math.max(1, cards.length));
  for (const c of cards) R = Math.max(R, c.p.distanceTo(c0));
  const leafy = opts.leafy ?? rng.range(0.15, 0.55);
  const m = new THREE.Matrix4(), v = new THREE.Vector3();
  for (const c of cards) {
    const size = rng.range(1.5, 2.3), tile = rng.chance(leafy) ? (rng.chance(0.35) ? 3 : 0) : 1;
    // stand the card along the twig direction, with a random roll, drooping a little
    tmp.copy(c.d); tmp.y -= 0.15; tmp.normalize();
    q.setFromUnitVectors(UP, tmp); const roll = new THREE.Quaternion().setFromAxisAngle(tmp, rng.range(0, Math.PI * 2) + c.k * 1.05);
    m.compose(c.p, roll.multiply(q), new THREE.Vector3(1, 1, 1));
    const g = foliage.card(tile, size, size).toNonIndexed(); g.applyMatrix4(m);
    const pos = g.attributes.position, nor = g.attributes.normal, col = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).sub(c0); const d = v.length() / R;
      v.y += R * 0.25; v.normalize(); nor.setXYZ(i, v.x, v.y, v.z);
      const t = Math.min(1, Math.max(0, (d - 0.35) / 0.75)), ao = 0.16 + 0.84 * t * t * (3 - 2 * t);
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = ao;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    top = Math.max(top, c.p.y + size * tmp.y);
    P.add('@foliage', g);
  }
  P.height = top; P.trunkR = R0;
  return P;
}
