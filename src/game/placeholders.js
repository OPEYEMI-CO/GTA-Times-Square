// Stand-ins that implement the vehicles and characters interfaces with boxes and capsules.
// They let the whole mission run (and be tested by the automated playthrough) with no art
// module loaded, and they are the fallback if an art module fails to start.
import * as THREE from 'three';
import { clamp, angleDelta } from '../core/util.js';

export function makePlaceholderVehicles(G) {
  const list = [];
  const colors = [0x1b1d21, 0x8a8f96, 0xb9bcc0, 0x7a1414, 0x14325a, 0x2d4a36, 0xd9d5c8, 0x3a3f46, 0xc79a12, 0x5a3a26, 0x0f2d5c, 0x444444];
  function spawn(type, o = {}) {
    const isPolice = type === 'cruiser';
    const dims = { length: 4.8, width: 1.85, height: 1.45, wheelbase: 2.8 };
    const group = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(dims.width, 0.75, dims.length), new THREE.MeshStandardMaterial({ color: isPolice ? 0x111418 : colors[(o.color ?? 0) % colors.length], roughness: 0.25, metalness: 0.6 }));
    body.position.y = 0.62; body.castShadow = true; group.add(body);
    const cab = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.88, 0.55, dims.length * 0.5), new THREE.MeshStandardMaterial({ color: 0x0a0d12, roughness: 0.05, metalness: 0.3 }));
    cab.position.set(0, 1.2, -0.25); cab.castShadow = true; group.add(cab);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.9, 0.12, 0.05), new THREE.MeshStandardMaterial({ color: 0x220000, emissive: 0xff1a10, emissiveIntensity: 2 }));
    tail.position.set(0, 0.8, -dims.length / 2 - 0.02); group.add(tail);
    const head = new THREE.Mesh(new THREE.BoxGeometry(dims.width * 0.9, 0.1, 0.05), new THREE.MeshStandardMaterial({ color: 0x222222, emissive: 0xfff2d8, emissiveIntensity: 0 }));
    head.position.set(0, 0.7, dims.length / 2 + 0.02); group.add(head);
    let bar = null;
    if (isPolice) { bar = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.14, 0.3), new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x2040ff, emissiveIntensity: 0 })); bar.position.set(0, 1.56, -0.2); group.add(bar); }
    group.position.set(o.x ?? 0, 0, o.z ?? 0); group.rotation.y = o.heading ?? 0;
    G.scene.add(group);
    const v = {
      type, isPolice, group, pos: group.position, heading: o.heading ?? 0, speed: 0, vel: new THREE.Vector3(), dims,
      controls: { throttle: 0, brake: 0, steer: 0, handbrake: false }, parked: !!o.parked, health: 100, onHit: null, siren: false,
      lights(s) { if (s.head !== undefined) head.material.emissiveIntensity = s.head ? 6 : 0; if (s.siren !== undefined) v.siren = s.siren; if (s.brake !== undefined) tail.material.emissiveIntensity = s.brake ? 6 : 2; },
      doorPos(side = 'L') { const s = side === 'L' ? 1 : -1; const h = v.heading; return new THREE.Vector3(v.pos.x + Math.cos(h) * s * 1.5 + Math.sin(h) * 0.2, 0, v.pos.z - Math.sin(h) * s * 1.5 + Math.cos(h) * 0.2); },
      seatPos() { return new THREE.Vector3(v.pos.x, 1.15, v.pos.z); },
      damage(a) { v.health -= a; },
      _bar: bar, _steer: 0,
    };
    v.collider = G.collision.addTarget({ tag: 'vehicle', ref: v, shape: () => ({ x: v.pos.x, z: v.pos.z, r: 1.3, y0: 0, y1: 1.5 }) });
    list.push(v); return v;
  }
  const p = { x: 0, z: 0 };
  function stepOne(v, dt) {
    const c = v.controls;
    const top = v.isPolice ? 41 : 44, accel = 9.5, brakeA = 18;
    const wantSteer = clamp(c.steer, -1, 1);
    v._steer += clamp(wantSteer - v._steer, -dt * 4, dt * 4);
    if (c.throttle > 0) v.speed += accel * c.throttle * (1 - Math.max(0, v.speed) / top) * dt;
    else if (c.throttle < 0) v.speed += accel * 0.7 * c.throttle * dt;
    if (c.brake > 0) v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), brakeA * c.brake * dt);
    if (c.handbrake) v.speed -= Math.sign(v.speed) * Math.min(Math.abs(v.speed), 9 * dt);
    v.speed -= v.speed * 0.25 * dt; // drag
    v.speed = clamp(v.speed, -12, top);
    const maxSteer = 0.6 / (1 + Math.abs(v.speed) * 0.06);
    v.heading += (v.speed / v.dims.wheelbase) * Math.tan(v._steer * maxSteer) * dt;
    const fx = Math.sin(v.heading), fz = Math.cos(v.heading);
    v.pos.x += fx * v.speed * dt; v.pos.z += fz * v.speed * dt;
    // collide: three circles along the body
    let hitDepth = 0, hnx = 0, hnz = 0;
    for (const off of [1.5, 0, -1.5]) {
      p.x = v.pos.x + fx * off; p.z = v.pos.z + fz * off;
      const r = G.collision.resolveCircle(p, 0.95, { y: 0.2, height: 1.2 });
      if (r.hit) { v.pos.x = p.x - fx * off; v.pos.z = p.z - fz * off; if (r.depth > hitDepth) { hitDepth = r.depth; hnx = r.nx; hnz = r.nz; } }
    }
    for (const o of list) {
      if (o === v) continue; const dx = v.pos.x - o.pos.x, dz = v.pos.z - o.pos.z, d = Math.hypot(dx, dz);
      if (d < 2.6 && d > 1e-3) { const pen = 2.6 - d; v.pos.x += (dx / d) * pen * (o.parked ? 1 : 0.5); v.pos.z += (dz / d) * pen * (o.parked ? 1 : 0.5); if (!o.parked) { o.pos.x -= (dx / d) * pen * 0.5; o.pos.z -= (dz / d) * pen * 0.5; } if (pen > hitDepth) { hitDepth = pen; hnx = dx / d; hnz = dz / d; } }
    }
    if (hitDepth > 0) {
      const into = -(fx * hnx + fz * hnz) * Math.sign(v.speed || 1); // how head-on
      const before = v.speed;
      if (into > 0.2) v.speed *= 1 - 0.75 * into;
      if (Math.abs(before) > 4 && into > 0.3) { G.events.emit('vehicle_hit', { vehicle: v, speed: Math.abs(before) * into }); v.onHit?.({ speed: Math.abs(before) * into, normal: { x: hnx, z: hnz } }); }
    }
    v.vel.set(fx * v.speed, 0, fz * v.speed);
    v.group.rotation.y = v.heading;
    if (v._bar) v._bar.material.emissiveIntensity = v.siren ? (Math.floor(G.time.t * 6) % 2 ? 8 : 1) : 0, v._bar.material.emissive.setHex(Math.floor(G.time.t * 6) % 2 ? 0xff2020 : 0x2040ff);
  }
  return {
    isPlaceholder: true, types: ['sedan', 'hatch', 'suv', 'pickup', 'taxi', 'cruiser'], list, spawn,
    remove(v) { const i = list.indexOf(v); if (i >= 0) list.splice(i, 1); G.scene.remove(v.group); G.collision.removeTarget(v.collider); },
    update(dt) { const n = Math.max(1, Math.ceil(dt / (1 / 120))); for (const v of list) { if (v.parked) continue; for (let i = 0; i < n; i++) stepOne(v, dt / n); } },
  };
}

export function makePlaceholderCharacters(G) {
  const list = [];
  const tint = { player: 0x2b3440, robber: 0x1a1a1a, cop: 0x101a33, ped: 0x6a5a4a };
  function spawn(kind, o = {}) {
    const group = new THREE.Group();
    const mat = new THREE.MeshStandardMaterial({ color: tint[kind] ?? 0x777777, roughness: 0.8 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 1.0, 6, 12), mat); body.position.y = 0.78; body.castShadow = true;
    const headM = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 12), new THREE.MeshStandardMaterial({ color: kind === 'robber' ? 0x111111 : 0xc49a7a, roughness: 0.7 })); headM.position.y = 1.66; headM.castShadow = true;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.22), new THREE.MeshStandardMaterial({ color: 0x111111, metalness: 0.8, roughness: 0.4 })); gun.position.set(0.22, 1.35, 0.35); gun.visible = kind !== 'ped';
    group.add(body, headM, gun);
    group.position.set(o.x ?? 0, G.groundY(o.x ?? 0, o.z ?? 0), o.z ?? 0); group.rotation.y = o.heading ?? 0;
    G.scene.add(group);
    const c = {
      kind, group, pos: group.position, heading: o.heading ?? 0, height: 1.8, radius: 0.35, hasGun: kind !== 'ped', state: 'normal', motion: { speed: 0, aiming: false, pitch: 0 },
      setMotion(m) { Object.assign(c.motion, m); gun.position.y = c.motion.aiming ? 1.5 : 1.1; },
      play(name) { if (name === 'die') c.setState('dead'); },
      setState(s) { c.state = s; group.visible = s !== 'hidden' && s !== 'driving'; if (s === 'dead') { group.rotation.x = -Math.PI / 2; group.position.y = G.groundY(group.position.x, group.position.z) + 0.25; } else group.rotation.x = 0; },
      muzzle(out) { const h = c.heading; return out.set(c.pos.x + Math.sin(h) * 0.5 + Math.cos(h) * 0.2, c.pos.y + 1.5, c.pos.z + Math.cos(h) * 0.5 - Math.sin(h) * 0.2); },
      head(out) { return out.set(c.pos.x, c.pos.y + 1.66, c.pos.z); },
    };
    list.push(c); return c;
  }
  return {
    isPlaceholder: true, list, spawn,
    remove(c) { const i = list.indexOf(c); if (i >= 0) list.splice(i, 1); G.scene.remove(c.group); },
    update() { for (const c of list) if (c.state !== 'dead') c.group.rotation.y = c.heading; },
    createFirstPersonRig() { const group = new THREE.Group(); const gun = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.13, 0.2), new THREE.MeshStandardMaterial({ color: 0x15171a, metalness: 0.8, roughness: 0.35 })); gun.position.set(0.16, -0.16, -0.42); group.add(gun); group.traverse((o) => o.layers.set(2)); return { group, setAim(a) { gun.position.x = a ? 0 : 0.16; }, fire() {}, update() {} }; },
  };
}
