import * as THREE from 'three';

const FORWARD = new THREE.Vector3(0, 0, 1);

// All rockets share one mesh template. Smoke, fire and light use the existing FX pools.
function rocketModel() {
  const group = new THREE.Group();
  group.name = 'rocket_in_flight';
  function section(radius, tip, length, z, colour, lit = false) {
    const geometry = new THREE.CylinderGeometry(tip, radius, length, 12);
    geometry.rotateX(Math.PI / 2);
    const material = lit ? new THREE.MeshBasicMaterial({color: colour, toneMapped: false})
      : new THREE.MeshStandardMaterial({color: colour, roughness: .64});
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.z = z;
    group.add(mesh);
  }
  section(.055, .07, .28, -.035, 0x545a3d);
  section(.07, .004, .16, .185, 0x817947);
  section(.064, .067, .026, .084, 0xe3ac44);
  section(.002, .052, .55, -.443, 0xff8d21, true);
  section(.006, .035, .30, -.317, 0xffedaf, true);
  return group;
}

export function makeRockets(G, ignoreRef, onImpact) {
  const active = [], options = {ignoreRef};
  const viewRay = new THREE.Vector3(), segment = new THREE.Vector3(), puff = new THREE.Vector3();
  let model;
  return {
    active,
    launch(origin, body, aim, def) {
      // The crosshair chooses the destination. The projectile starts on the visible model.
      // Test the short distance from the avatar too, in case the model overlaps a wall.
      segment.subVectors(origin, body);
      const armLength = segment.length();
      const wall = armLength > .001 && G.collision.raycast(body, segment.normalize(), armLength, options);
      const mesh = (model ||= rocketModel()).clone();
      mesh.position.copy(wall ? body : origin);
      if (wall) mesh.position.addScaledVector(segment, Math.max(0, wall.dist - .04));
      const direction = viewRay.subVectors(aim, mesh.position).normalize().clone();
      mesh.quaternion.setFromUnitVectors(FORWARD, direction);
      G.scene.add(mesh);
      active.push({mesh, direction, distance: 0, nextPuff: .4, def});
      G.fx?.muzzleFlash?.(mesh.position, direction);
      G.fx?.smoke?.(mesh.position, {count: 4, size: .45, rise: .5, life: .55, alpha: .6});
    },
    update(dt) {
      for (let i = active.length - 1; i >= 0; i--) {
        const r = active[i], pos = r.mesh.position;
        const step = Math.min(r.def.speed * dt, r.def.range - r.distance);
        if (step <= 0) continue;
        const hit = G.collision.raycast(pos, r.direction, step, options);
        const travel = hit ? hit.dist : step;
        while (r.nextPuff <= r.distance + travel) {
          puff.copy(pos).addScaledVector(r.direction, r.nextPuff - r.distance);
          G.fx?.rocketTrail?.(puff);
          r.nextPuff += .8;
        }
        pos.addScaledVector(r.direction, travel);
        r.distance += travel;
        if (hit || r.distance >= r.def.range - .001) {
          active.splice(i, 1);
          r.mesh.removeFromParent();
          if (hit) pos.addScaledVector(hit.normal, .06);
          onImpact(pos, r.def);
        }
      }
    },
  };
}
