// The bus terminal's northeast wall is the southwest corner of the intersection.
// Local +X points toward Seventh Avenue and +Z points downtown.
export function terminalLots(lots, blocks, alleys) {
  const sw = blocks.find((b) => b.id === 'Ha7');
  const nw = blocks.find((b) => b.id === 'Ha6');
  const ne = blocks.find((b) => b.id === 'B6');
  const se = blocks.find((b) => b.id === 'B7');
  const alley = alleys.find((a) => a.block === sw.id);
  const west = alley.c + alley.half;
  const towerEast = sw.maxX - 86;
  const replacement = [];
  function landmark(block, id, bounds, height) {
    replacement.push({
      ...bounds,
      id,
      custom: id,
      block: block.block ?? block.id,
      district: block.district,
      signs:
        id === '661_eighth'
          ? [
              { f: 'E', y0: 5.8, y1: 13.9 },
              { f: 'S', y0: 5.8, y1: 13.9 },
            ]
          : undefined,
      tower: undefined,
      style: 'glass_curtain',
      fronts: [],
      height,
      floors: Math.ceil(height / 3.7),
      seed: 4247,
    });
  }
  const eastSide = (l, b) => l.block === b.id && l.maxX === b.maxX;
  const result = lots.filter((l) => {
    if (l.block === 'Ha8' || (l.block === sw.id && l.minX >= west)) return false;
    if (eastSide(l, nw) && l.maxZ === nw.maxZ) {
      landmark(nw, '661_eighth', l, 11);
      return false;
    }
    if (l.block === ne.id && l.minX === ne.minX && l.maxZ === ne.maxZ) {
      landmark(l, 'westin', l, 155);
      return false;
    }
    if (l.block === se.id && l.minX === se.minX && l.minZ === se.minZ) {
      landmark(l, 'eleven_times_square', l, 181);
      return false;
    }
    return true;
  });
  landmark(sw, 'port_authority', { minX: towerEast, maxX: sw.maxX, minZ: sw.minZ, maxZ: sw.maxZ }, 22.65);
  landmark(sw, 'mcgraw_hill', { minX: west, maxX: towerEast, minZ: sw.minZ, maxZ: sw.maxZ }, 148);
  const south = blocks.find((b) => b.id === 'Ha8');
  landmark(south, 'terminal_south', south, 20);
  return [...result, ...replacement];
}

export function addTerminalCrowd(peds, x, z) {
  // Short sidewalk routes keep a local crowd at the bakery throughout free roam.
  // Each continues through the adjacent crosswalk under the ordinary walk signals.
  const lines = [
    { axis: 'z', lat: x - 12.7, at: x, min: z - 21, max: z + 44, stop: z + 27 },
    { axis: 'x', lat: z + 12.6, at: z, min: x - 44, max: x + 25, stop: x - 25 },
  ];
  for (const line of lines) {
    const id = peds.lines.push({ ...line, w: 1.05 }) - 1;
    const corner = line.axis === 'z' ? z : x;
    const side = line.axis === 'z' ? 1 : -1;
    for (const [i, offset] of [8, 12, 15, 18, 21, 24, 27, 30, 33].entries())
      peds.walkers.push([id, corner + side * offset, i % 2 ? -1 : 1]);
    peds.groups.push([id, corner + side * 37, -side, 3]);
  }
  // Customers circulating between the entrances share the sidewalk with people heading for the crosswalk.
  // Their shorter routes keep a crowd outside Carlo’s after the green light releases the through walkers.
  const entrances = [
    { axis: 'z', lat: x - 10.9, at: x, min: z + 15.3, max: z + 35.7, stop: z + 21.1 },
    { axis: 'x', lat: z + 10.9, at: z, min: x - 36.2, max: x - 15.4, stop: x - 20.5 },
  ];
  for (const route of entrances) {
    const id = peds.lines.push({ ...route, w: 0.72 }) - 1;
    for (let i = 0; i < 7; i++) {
      peds.walkers.push([id, route.min + (i + 0.5) * (route.max - route.min) / 7, i % 2 ? -1 : 1]);
    }
  }
  peds.count += 38;
}
