// What makes the far streets look lived in: lamps (with posts near the level), signals, cars
// standing at the closures with their lights on, parked cars, and moving traffic further out.
//
// Point types (see the vertex shader in ground.js):
//   0 lamp   1 moving car (head or tail lamp, decided by which way it is going relative to the camera)
//   2 traffic signal   3 aircraft beacon   4 train window   5 fixed lamp that only shines one way
export function buildStreetLife(G, r, ctx) {
  const { point, box, steam, ringDist, lin, EXTENT, GRID_X, GRID_Z } = ctx;
  const L = G.level, B = L.bounds;
  const inLevel = (x, z, pad = 0) => x > B.minX - pad && x < B.maxX + pad && z > B.minZ - pad && z < B.maxZ + pad;
  const isArmZ = (c) => c === 0 || Math.abs(c) === 80;      // E-W lines that continue a level street
  const isArmX = (c) => c === 0 || Math.abs(c) === 100;
  const sod = [1.0, 0.60, 0.25], wht = [1.0, 0.84, 0.64], led = [0.88, 0.93, 1.0];
  const steel = lin(0x24272a);
  const Z0 = -Math.floor(EXTENT / GRID_Z) * GRID_Z;
  const NEAR = 230;   // within this distance of the level, lamps and signals get real posts

  // ---- street lamps: both kerbs, staggered, 30 m apart (the ground shader draws matching pools) --
  function lamp(lx, lz, col, ax, side) {
    const D = ringDist(lx, lz);
    point({ x: lx, y: 8.25, z: lz, type: 0, size: D < NEAR ? 0.85 : 1.1, r: col[0], g: col[1], b: col[2] });
    if (D > NEAR) return;
    // post on the pavement, arm reaching over the kerb, lantern
    const px = ax === 'x' ? lx : lx + side * 1.3, pz = ax === 'x' ? lz + side * 1.3 : lz;
    box({ x: px, y: 0, z: pz, sx: 0.2, sy: 8.5, sz: 0.2, taper: 0.6, col: steel });
    box({ x: (px + lx) / 2, y: 8.42, z: (pz + lz) / 2, sx: ax === 'x' ? 0.1 : 1.5, sy: 0.1, sz: ax === 'x' ? 1.5 : 0.1, col: steel });
    box({ x: lx, y: 8.28, z: lz, sx: ax === 'x' ? 0.3 : 0.7, sy: 0.16, sz: ax === 'x' ? 0.7 : 0.3, col: steel });
  }
  for (let c = Z0; c <= EXTENT; c += GRID_Z) {               // E-W streets
    const half = c === 0 ? 9 : 6, arm = isArmZ(c);
    for (let x = -EXTENT + 7; x < EXTENT; x += 30) for (const side of [-1, 1]) {
      const lx = x + (side > 0 ? 15 : 0), lz = c + side * (half - 0.4);
      if (inLevel(lx, lz)) continue;
      if (Math.abs(lx - Math.round(lx / GRID_X) * GRID_X) < 9) continue;
      if (!arm && ringDist(lx, lz) > 520 && ((x + EXTENT - 7) / 30) % 2 > 0.5) continue;
      lamp(lx, lz, arm ? sod : (Math.abs(c) % 160 === 0 ? wht : led), 'x', side);
    }
  }
  for (let c = -EXTENT; c <= EXTENT; c += GRID_X) {          // N-S streets
    const arm = isArmX(c);
    for (let z = -EXTENT + 11; z < EXTENT; z += 30) for (const side of [-1, 1]) {
      const lz = z + (side > 0 ? 15 : 0), lx = c + side * 5.6;
      if (inLevel(lx, lz)) continue;
      const dz = Math.abs(lz - Math.round(lz / GRID_Z) * GRID_Z);
      if (dz < (Math.round(lz / GRID_Z) === 0 ? 12 : 9)) continue;
      if (!arm && ringDist(lx, lz) > 520 && ((z + EXTENT - 11) / 30) % 2 > 0.5) continue;
      lamp(lx, lz, arm || Math.abs(c) % 200 === 0 ? sod : wht, 'z', side);
    }
  }

  // ---- traffic signals at every crossing along the arms -----------------------------------------
  for (let x = -EXTENT; x <= EXTENT; x += GRID_X) for (let z = Z0; z <= EXTENT; z += GRID_Z) {
    if (inLevel(x, z, 5)) continue;
    const D = ringDist(x, z);
    if (!(isArmX(x) || isArmZ(z)) && D > 300) continue;
    const ph = r();
    const hz = z === 0 ? 9 : 6;
    for (const s of [-1, 1]) {
      // head over the E-W carriageway, and one over the N-S carriageway half a cycle apart
      const a = { x: x + s * 7, z: z + s * (hz - 2.2) }, b = { x: x + s * 3.6, z: z - s * (hz + 1) };
      const st = isArmX(x) || isArmZ(z) ? 1.5 : 0;
      point({ ...a, y: 5.7, type: 2, phase: ph, size: 0.42, streak: st });
      point({ ...b, y: 5.7, type: 2, phase: ph + 0.5, size: 0.42, streak: st });
      if (D > NEAR) continue;
      box({ x: x + s * 7, y: 0, z: z + s * (hz + 0.9), sx: 0.22, sy: 6.4, sz: 0.22, col: steel });
      box({ x: x + s * 7, y: 6.2, z: z + s * (hz - 0.9), sx: 0.14, sy: 0.14, sz: 3.8, col: steel });
      box({ x: a.x, y: 5.15, z: a.z, sx: 0.36, sy: 1.05, sz: 0.36, col: lin(0x121314) });
      box({ x: x + s * 6.9, y: 0, z: z - s * (hz + 1), sx: 0.22, sy: 6.4, sz: 0.22, col: steel });
      box({ x: x + s * 5.2, y: 6.2, z: z - s * (hz + 1), sx: 3.6, sy: 0.14, sz: 0.14, col: steel });
      box({ x: b.x, y: 5.15, z: b.z, sx: 0.36, sy: 1.05, sz: 0.36, col: lin(0x121314) });
    }
  }

  // ---- cars with bodies: parked along the kerbs, and standing in the lanes at the closures -----
  const paints = [0x0d0e10, 0x1a1c20, 0x2b2d31, 0x3a3d41, 0x30120f, 0x101a2c, 0x1c2018, 0x2e2b26, 0x15181a, 0x0a0a0c];
  function car(x, z, ax, dir, lightsOn) {
    // ax: 'x' | 'z' street axis; dir: +1 / -1 the way it faces along that axis
    const col = lin(r.pick(paints)), len = r.range(4.3, 4.9), wid = r.range(1.75, 1.9), suv = r.chance(0.3);
    const sx = ax === 'x' ? len : wid, sz = ax === 'x' ? wid : len;
    const cab = len * (suv ? 0.66 : 0.52), cabOff = -dir * len * (suv ? 0.07 : 0.05);
    const by = suv ? 0.34 : 0.27, bh = suv ? 0.66 : 0.55;
    box({ x, y: by, z, sx, sy: bh, sz, col });
    box({ x: x + (ax === 'x' ? cabOff : 0), y: by + bh, z: z + (ax === 'z' ? cabOff : 0), sx: ax === 'x' ? cab : wid * 0.86, sy: suv ? 0.6 : 0.48, sz: ax === 'x' ? wid * 0.86 : cab, taper: suv ? 0.84 : 0.7, col: lin(0x050608), style: 3 });
    // wheels: one dark block per axle, showing under the sills
    for (const e of [-1, 1]) {
      const wo = e * len * 0.31;
      box({ x: x + (ax === 'x' ? wo : 0), y: 0, z: z + (ax === 'z' ? wo : 0), sx: ax === 'x' ? 0.66 : wid + 0.04, sy: 0.66, sz: ax === 'x' ? wid + 0.04 : 0.66, col: lin(0x050505) });
    }
    if (!lightsOn) return;
    const fx = ax === 'x' ? dir : 0, fz = ax === 'z' ? dir : 0;
    for (const lat of [-0.68, 0.68]) {
      const ox = ax === 'x' ? 0 : lat, oz = ax === 'x' ? lat : 0;
      const st = lat < 0 ? 1.6 : 0;
      point({ x: x + fx * (len / 2 + 0.05) + ox, y: 0.66, z: z + fz * (len / 2 + 0.05) + oz, type: 5, vx: fx, vz: fz, size: 0.34, r: 1.0, g: 0.93, b: 0.8, phase: 6.0, streak: st });
      point({ x: x - fx * (len / 2 + 0.05) + ox, y: 0.88, z: z - fz * (len / 2 + 0.05) + oz, type: 5, vx: -fx, vz: -fz, size: 0.28, r: 1.0, g: 0.04, b: 0.02, phase: r.chance(0.6) ? 4.5 : 1.6, streak: st });
    }
  }
  for (const s of L.streets) for (const out of [-1, 1]) {
    // `out` is the direction away from the level along this street
    const edge = s.axis === 'x' ? (out < 0 ? B.minX : B.maxX) : (out < 0 ? B.minZ : B.maxZ);
    const firstCross = s.axis === 'x' ? 200 : 160;           // the first cross street outside
    const crossHalf = 6;
    // parked along both kerbs out to 230 m, skipping the crossings
    for (const side of [-1, 1]) {
      const off = s.c + side * s.parking[1] * 1.0;
      for (let t = r.range(12, 18); t < NEAR; t += r.range(5.6, 7.2)) {
        const pos = edge + out * t;
        const a = Math.abs(pos), k = s.axis === 'x' ? GRID_X : GRID_Z;
        if (Math.abs(a - Math.round(a / k) * k) < crossHalf + 9) continue;
        if (r.chance(0.3)) continue;
        // parked facing the way traffic flows on that side
        const dir = s.axis === 'x' ? side : -side;
        if (s.axis === 'x') car(pos, off + r.range(-0.15, 0.15), 'x', dir, false);
        else car(off + r.range(-0.15, 0.15), pos, 'z', dir, false);
      }
    }
    // standing traffic: the lanes that head for the level are stopped at the closure, lights on
    for (const lane of s.lanes) {
      const dirFlow = s.axis === 'x' ? Math.sign(lane) : -Math.sign(lane);   // +1 = toward +axis
      const inbound = dirFlow === -out;
      const n = inbound ? r.int(3, 5) : 0;
      // (stopped at the signals of the first cross street outside, on its far side)
      let t = inbound ? (s.axis === 'x' ? r.range(46, 52) : r.range(24, 29)) : r.range(60, 150);
      for (let i = 0; i < n; i++) {
        const pos = edge + out * t;
        if (Math.abs(Math.abs(pos) - firstCross) > crossHalf + 4) {
          if (s.axis === 'x') car(pos, s.c + lane, 'x', dirFlow, true); else car(s.c + lane, pos, 'z', dirFlow, true);
        }
        t += r.range(6.4, 9.5);
      }
    }
  }

  // ---- moving traffic, lights only, kept well away from the level -------------------------------
  // Every car on a lane has the same speed, so the platoons that left a signal together stay together:
  // from a distance the street reads as bunches of white lamps coming and red ones going.
  // On the six streets that continue the level's own, the cars have bodies (they come within 100 m of
  // the closures); the level's streets are closed, so the stream turns off at the first cross street.
  const lanesFor = (half) => (half > 8 ? [1.65, 4.95] : [1.75]);
  function lane(axis, off, dir, lo, hi, density, bodies) {
    const len = hi - lo; if (len < 60) return;
    const speed = r.range(8.5, 13.5);
    let t = r.range(0, 30);
    while (t < len - 2) {
      const n = r.int(1, bodies ? 7 : 4);
      for (let i = 0; i < n && t < len - 2; i++) {
        const ph = t / len, wid = r.range(1.75, 1.9), ln = r.range(4.3, 4.9);
        const vx = axis === 'x' ? dir * speed : 0, vz = axis === 'x' ? 0 : dir * speed;
        const lat0 = off + r.range(-0.2, 0.2);
        for (const lat of [-0.66, 0.66]) {
          const p = { type: 1, phase: ph, range: len, size: 0.36, y: 0.7, vx, vz, streak: lat < 0 ? 1.6 : 0 };
          if (axis === 'x') point({ ...p, x: lo, z: lat0 + lat }); else point({ ...p, x: lat0 + lat, z: lo });
        }
        if (bodies) {
          // the lamps sit at the car's leading end when it comes toward you and its trailing end when it
          // goes away, to within the length of the car: centre the body on them
          const col = lin(r.pick(paints)), tall = r.chance(0.3);
          const mov = [vx, vz, ph, len];
          const bx = axis === 'x' ? lo : lat0, bz = axis === 'x' ? lat0 : lo;
          const sx = axis === 'x' ? ln : wid, sz = axis === 'x' ? wid : ln;
          box({ x: bx, y: 0.28, z: bz, sx, sy: tall ? 0.72 : 0.58, sz, col, mov });
          box({ x: bx, y: tall ? 1.0 : 0.86, z: bz, sx: sx * (axis === 'x' ? 0.56 : 0.86), sy: tall ? 0.6 : 0.48, sz: sz * (axis === 'x' ? 0.86 : 0.56), taper: 0.76, col: lin(0x050608), mov });
        }
        t += r.range(7.5, 13);
      }
      t += r.range(24, 110) / density;
    }
  }
  function street(axis, c, half, lo, hi, density, bodies, inboundDir, inboundStop) {
    for (const dir of [-1, 1]) for (const ln of lanesFor(half)) {
      // drive on the right: eastbound (+x) has z > c; southbound (+z) has x < c
      const off = axis === 'x' ? c + dir * ln : c - dir * ln;
      let a = lo, b = hi;
      // lanes heading for the level end behind the queue standing at the closure
      if (dir === inboundDir) { if (dir > 0) b = hi - inboundStop; else a = lo + inboundStop; }
      lane(axis, off, dir, a, b, density, bodies);
    }
  }
  const CX = 200, CZ = 160;   // the first cross streets outside the level
  for (let c = Z0; c <= EXTENT; c += GRID_Z) {
    const half = c === 0 ? 9 : 6;
    if (c >= B.minZ && c <= B.maxZ) {             // continues a level street: two arms
      street('x', c, half, -EXTENT, -CX, c === 0 ? 1.6 : 1.1, true, 1, 72);
      street('x', c, half, CX, EXTENT, c === 0 ? 1.6 : 1.1, true, -1, 72);
    } else if (Math.abs(c) > B.maxZ + 60) street('x', c, half, -EXTENT, EXTENT, Math.abs(c) < 500 ? 0.7 : 0.35, false, 0, 0);
  }
  for (let c = -EXTENT; c <= EXTENT; c += GRID_X) {
    if (c >= B.minX && c <= B.maxX) {
      street('z', c, 6, Z0, -CZ, 1.1, true, 1, 68);
      street('z', c, 6, CZ, EXTENT, 1.1, true, -1, 68);
    } else if (Math.abs(c) > B.maxX + 60) street('z', c, 6, Z0, EXTENT, Math.abs(c) < 500 ? 0.7 : 0.35, false, 0, 0);
  }
}

// The same idea for a level that describes its own grid (level.backdrop): lamps on both kerbs of every
// street out to 600 m (positions match the pools the ground shader draws), a signal at each crossing
// near the level, and bunches of head and tail lamps moving along the avenues and streets.
export function buildStreetLifeGrid(G, r, ctx) {
  const { point, xs, zs, ringDist, EXTENT, GX, OZ } = ctx;
  const B = G.level.bounds, cfg = G.level.backdrop;
  const inLevel = (x, z, pad = 0) => x > B.minX - pad && x < B.maxX + pad && z > B.minZ - pad && z < B.maxZ + pad;
  const sod = [1.0, 0.60, 0.25], wht = [1.0, 0.84, 0.64], FAR = 620;
  // (a level on a river: nothing west of its riverside highway)
  const XW = cfg.west != null && cfg.highway ? cfg.highway.c - cfg.highway.half - 1 : -Infinity;
  const nearLine = (arr, v) => arr.reduce((m, c) => Math.min(m, Math.abs(v - c)), 1e9);
  for (const c of zs) for (let k = Math.ceil(-EXTENT / 30); k * 30 < EXTENT; k++) for (const side of [-1, 1]) {
    const lx = (side > 0 ? 12 : 27) + k * 30, lz = c + side * (cfg.halfZ - 0.4);
    if (lx < XW || inLevel(lx, lz) || ringDist(lx, lz) > FAR || nearLine(xs, lx) < cfg.walkX + 2) continue;
    point({ x: lx, y: 8.25, z: lz, type: 0, size: 1.0, r: wht[0], g: wht[1], b: wht[2] });
  }
  for (const c of xs) for (let k = Math.ceil(-EXTENT / 30); k * 30 < EXTENT; k++) for (const side of [-1, 1]) {
    const lz = (side > 0 ? 16 : 1) + k * 30 + OZ, lx = c + side * 5.6;
    if (lx < XW || inLevel(lx, lz) || ringDist(lx, lz) > FAR || nearLine(zs, lz) < cfg.walkZ + 3) continue;
    point({ x: lx, y: 8.25, z: lz, type: 0, size: 1.1, r: sod[0], g: sod[1], b: sod[2] });
  }
  for (const x of xs) for (const z of zs) {
    if (x < XW || inLevel(x, z, 5) || ringDist(x, z) > 420) continue;
    const ph = r();
    for (const s of [-1, 1]) { point({ x: x + s * 7, y: 5.7, z: z + s * 3, type: 2, phase: ph, size: 0.42, streak: 1.5 }); point({ x: x + s * 3.6, y: 5.7, z: z - s * 6.5, type: 2, phase: ph + 0.5, size: 0.42, streak: 1.5 }); }
  }
  // moving traffic: lamps only, on runs that start a block outside the level
  function run(axis, c, off, dir, lo, hi, density) {
    const len = hi - lo; if (len < 80) return;
    const speed = r.range(8.5, 13);
    for (let t = r.range(0, 40); t < len - 2; t += r.range(26, 120) / density) {
      const n = r.int(1, 4);
      for (let i = 0; i < n && t < len - 2; i++, t += r.range(8, 13)) for (const lat of [-0.66, 0.66]) {
        const p = { type: 1, phase: t / len, range: len, size: 0.36, y: 0.7, vx: axis === 'x' ? dir * speed : 0, vz: axis === 'x' ? 0 : dir * speed, streak: lat < 0 ? 1.6 : 0 };
        if (axis === 'x') point({ ...p, x: lo, z: c + off + lat }); else point({ ...p, x: c + off + lat, z: lo });
      }
    }
  }
  const OUT = 90;
  for (const c of xs) {
    const inside = c > B.minX && c < B.maxX, way = ((Math.round(c / GX) % 2) + 2) % 2 ? 1 : -1;   // avenues alternate direction
    for (const off of [-1.65, 1.65, 4.95]) {
      if (inside) { run('z', c, off, way, -EXTENT, B.minZ - OUT, 1.2); run('z', c, off, way, B.maxZ + OUT, EXTENT, 1.2); }
      else if (Math.abs(c) < 900) run('z', c, off, way, -EXTENT, EXTENT, 0.6);
    }
  }
  zs.forEach((c, i) => {
    const inside = c > B.minZ && c < B.maxZ, way = i % 2 ? 1 : -1;
    if (inside) { if (XW === -Infinity) run('x', c, 0, way, -EXTENT, B.minX - OUT, 0.8); run('x', c, 0, way, B.maxX + OUT, EXTENT, 0.8); }
    else if (Math.abs(c) < 700) run('x', c, 0, way, Math.max(-EXTENT, XW + 14), EXTENT, 0.4);
  });
}
