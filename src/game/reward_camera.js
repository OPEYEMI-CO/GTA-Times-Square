// An idle third-person composition of the actual handoff. The player can look or move away.
import * as THREE from 'three';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export function rewardCamera(G, player, giver, hero, giftTime, giverMark) {
  const camera = G.camera;
  const crowd = player.camCollide;
  const eye = camera.position.clone();
  const lead = player.char;
  if (player.fp || player.mode !== 'foot' || !giver || !hero || !crowd) return null;

  const heart = (char) => char.pos.clone().add(V(0, 1.17, 0));
  const a = heart(lead), b = giverMark.clone().add(V(0, 1.17, 0));
  const middle = a.clone().lerp(b, 0.5);
  const car = hero.pos.clone().add(V(0, 0.9, 0));
  const boards = G.world?.billboards?.screens?.filter(s => (s.feature || s.kind === 'nvidia') && s.w > s.h * 2 && s.w > 20) || [];
  const probe = new THREE.PerspectiveCamera(58, camera.aspect, camera.near, camera.far);
  const dir = V();
  const open = (from, to, ref) => {
    dir.subVectors(to, from);
    const len = dir.length();
    const hit = G.collision.raycast(from, dir.divideScalar(len), len - 0.12);
    return !hit || hit.ref === ref;
  };
  crowd.gather(middle.x, middle.z);
  let best = null;
  for (const board of boards) {
    const screen = V(board.x, board.y, board.z);
    const facing = V(board.nx, 0, board.nz);
    const bearing = Math.atan2(board.x - middle.x, board.z - middle.z);
    for (const offset of [0, -0.35, 0.35, -0.7, 0.7, -1.05, 1.05]) {
      const angle = bearing + offset;
      for (const radius of [5.4, 6.8, 8.2]) {
        const spot = V(middle.x - radius * Math.sin(angle), middle.y + 1.03, middle.z - radius * Math.cos(angle));
        if (crowd.inside(spot, 0.32) || !open(spot, a, lead) || !open(spot, b, giver)) continue;
        const face = spot.clone().sub(screen).normalize().dot(facing);
        if (face < 0.25 || !open(spot, screen, null)) continue;
        // Frame the people below the centred result banner and the graph above it.
        const towardsPeople = middle.clone().sub(spot).setY(0).normalize();
        const towardsBoard = screen.clone().sub(spot).setY(0).normalize();
        const forward = towardsPeople.lerp(towardsBoard, 0.27).normalize();
        forward.y = Math.tan(0.155);
        probe.position.copy(spot);
        probe.lookAt(spot.clone().add(forward));
        probe.updateMatrixWorld();
        const pa = a.clone().project(probe), pb = b.clone().project(probe);
        const pc = car.clone().project(probe);
        const ps = screen.clone().project(probe);
        if ([pa, pb, pc].some(p => Math.abs(p.x) > 0.87 || p.y < -0.88 || p.z > 1)) continue;
        const feet = lead.pos.clone().project(probe);
        if (feet.y < -1) continue;
        const score = 3 * face + Math.min(0.36, Math.abs(pa.x - pb.x)) * 4 +
          (open(spot, car, hero) ? 0.8 : 0) - Math.abs(ps.x) * 0.5 - Math.abs(ps.y - 0.52) -
          spot.distanceTo(eye) * 0.095 - radius * 0.05;
        if (!best || score > best.score) best = { score, spot, rotation: probe.quaternion.clone(), board };
      }
    }
  }
  // A separate, eye-level shoulder view for the exchange. It is picked from
  // walkable, unobstructed sides of the pair, before the board is revealed.
  const line = giver.pos.clone().sub(lead.pos).setY(0).normalize();
  const approachBearing = Math.atan2(eye.x-middle.x, eye.z-middle.z);
  let close = null;
  for (const offset of [0, -0.30, 0.30, -0.62, 0.62, -0.94, 0.94, -1.18, 1.18]) {
    const angle = approachBearing + offset;
    const outward = V(Math.sin(angle), 0, Math.cos(angle));
    for (const r of [2.8, 3.2, 3.7, 4.2]) {
      for (const height of [0.40, 0.74]) {
        const candidate = middle.clone().addScaledVector(outward, r);
        candidate.y += height;
        if (crowd.inside(candidate, 0.32) || !open(candidate, a, lead) || !open(candidate, heart(giver), giver)) continue;
        const path = candidate.clone().sub(eye), travel = path.length();
        if (travel > 0.01 && crowd.sweep(eye, path.divideScalar(travel), travel, 0.25) < travel - 0.04) continue;
        // Both endpoints stay on the player's present side of the group, with
        // a clear straight path. Prefer separation between the two profiles.
        const score = 3.6 * (1 - Math.abs(outward.dot(line))) - r * 0.53 -
          height * 0.34 - travel * 0.13;
        if (!close || score > close.score) close = { score, spot: candidate };
      }
    }
  }
  if (!close) close = { spot: eye.clone() };
  crowd.unfadeAll();
  const origin = player.pos.clone();
  const current = eye.clone(), rotation = camera.quaternion.clone();
  const look = V(), dest = V(), target = V(), delta = V(), upwards = V(0, 1, 0);
  return (dt) => {
    const input = G.input;
    if (player.mode !== 'foot' || player.fp || player.xfer || !player.alive ||
        input.mouse.dx || input.mouse.dy || input.mouseDown(0) || input.mouseDown(2) ||
        ['KeyW','KeyS','KeyA','KeyD','KeyF','Space'].some(k => input.down(k)) || input.padActive?.()) return false;

    const t = giftTime();
    // Keep the collar at chest height in the middle of the screen until the
    // lead has put the jacket on. The original market view then opens out.
    let reveal = best ? Math.max(0, Math.min(1, (t - 5.30) / 2.35)) : 0;
    reveal = reveal * reveal * (3 - 2 * reveal);
    const mid = target.copy(lead.pos).lerp(giver.pos, 0.5);
    mid.y += 1.00;
    dest.copy(close ? close.spot : current);
    if (best) dest.lerp(best.spot, reveal);
    dest.x += reveal * (player.pos.x - origin.x) * 0.5;
    dest.z += reveal * (player.pos.z - origin.z) * 0.5;

    crowd.gather(current.x, current.z);
    delta.subVectors(dest, current);
    const travel = delta.length();
    if (travel > 0.005) {
      delta.divideScalar(travel);
      const remaining = crowd.sweep(current, delta, travel, 0.25);
      const step = Math.min(4.5 * dt, travel * (1 - Math.exp(-5.2 * dt)), Math.max(0, remaining - 0.006));
      current.addScaledVector(delta, step);
      if (reveal > 0.05 && remaining < Math.min(0.14, travel - 0.04) && current.y < 3.05) {
        current.addScaledVector(upwards, Math.min(0.85 * dt, crowd.sweep(current, upwards, 0.85 * dt, 0.25)));
      }
    }
    probe.position.copy(current);
    probe.lookAt(look.copy(mid));
    if (best) probe.quaternion.slerp(best.rotation, reveal);
    rotation.slerp(probe.quaternion, 1 - Math.exp(-8 * dt));
    camera.position.copy(current);
    camera.quaternion.copy(rotation);
    camera.fov += ((46 + 12 * reveal) - camera.fov) * (1 - Math.exp(-5 * dt));
    camera.updateProjectionMatrix();
    return true;
  };
}
