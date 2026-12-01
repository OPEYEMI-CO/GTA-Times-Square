// Navigation derived from level data: a lane graph for vehicles and a sidewalk loop set for
// pedestrians. Nothing here is specific to one level; a new level file yields a new graph.

export function buildNav(level) {
  const xs = level.streets.filter((s) => s.axis === 'z');
  const zs = level.streets.filter((s) => s.axis === 'x');
  const nodes = []; // intersections
  const key = (sx, sz) => sx.id + '|' + sz.id;
  const byKey = new Map();
  for (const sx of xs) for (const sz of zs) {
    const n = { id: nodes.length, x: sx.c, z: sz.c, sx, sz, edges: [] };
    nodes.push(n); byKey.set(key(sx, sz), n);
  }
  // connect neighbours along each street
  const sortedX = [...xs].sort((a, b) => a.c - b.c), sortedZ = [...zs].sort((a, b) => a.c - b.c);
  for (const sz of sortedZ) for (let i = 0; i + 1 < sortedX.length; i++) link(byKey.get(key(sortedX[i], sz)), byKey.get(key(sortedX[i + 1], sz)), sz);
  for (const sx of sortedX) for (let i = 0; i + 1 < sortedZ.length; i++) link(byKey.get(key(sx, sortedZ[i])), byKey.get(key(sx, sortedZ[i + 1])), sx);
  function link(a, b, street) { const len = Math.hypot(a.x - b.x, a.z - b.z); a.edges.push({ to: b, street, len }); b.edges.push({ to: a, street, len }); }

  function nearestNode(x, z) { let best = null, bd = Infinity; for (const n of nodes) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < bd) { bd = d; best = n; } } return best; }

  // Shortest node path (Dijkstra; the graph is tiny).
  function route(from, to) {
    const dist = new Map(nodes.map((n) => [n, Infinity])), prev = new Map(); dist.set(from, 0);
    const open = new Set(nodes);
    while (open.size) {
      let u = null, ud = Infinity; for (const n of open) { const d = dist.get(n); if (d < ud) { ud = d; u = n; } }
      if (!u || u === to) break; open.delete(u);
      for (const e of u.edges) { const nd = ud + e.len; if (nd < dist.get(e.to)) { dist.set(e.to, nd); prev.set(e.to, u); } }
    }
    const path = []; let c = to; while (c) { path.unshift(c); c = prev.get(c); }
    return path[0] === from ? path : [from, to];
  }

  // The point a car should aim for when driving from node a toward node b: on the right-hand
  // lane of the connecting street, `ahead` metres along from a.
  function lanePoint(a, b, t) {
    const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z);
    // right-hand side of travel direction (dx, dz) is (-dz, dx) in x/z with +Z south
    const street = a.edges.find((e) => e.to === b)?.street;
    const off = street ? Math.abs(street.lanes[street.lanes.length - 1]) > 3 ? 1.65 : 1.75 : 1.75;
    const rx = -dz, rz = dx;
    return { x: a.x + (b.x - a.x) * t + rx * off, z: a.z + (b.z - a.z) * t + rz * off };
  }

  // Sidewalk centre-line loops around each block, for pedestrians.
  const loops = [];
  for (const b of level.blocks) {
    const m = 2.2; // metres out from the building line
    const x0 = b.minX - m, x1 = b.maxX + m, z0 = b.minZ - m, z1 = b.maxZ + m;
    const inside = (x, z) => x > level.playable.minX + 4 && x < level.playable.maxX - 4 && z > level.playable.minZ + 4 && z < level.playable.maxZ - 4;
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
    if (pts.every(([x, z]) => inside(x, z))) loops.push({ block: b.id, pts });
  }

  return { nodes, nearestNode, route, lanePoint, loops };
}
