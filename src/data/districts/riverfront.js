// District: the riverfront. The riverside highway (Twelfth Avenue, the West Side Highway: two-way, wide, at
// grade), the park along the water with its path, the piers, and a parody aircraft-carrier museum moored at
// the pier off 46th Street. West of the bulkhead is the Hudson.
//
// Real positions (OpenStreetMap, in the Times Square frame; numbers and sources are in tools/westside.mjs):
// the bulkhead runs at x = -1341 from 48th St to 44th St, and the highway's two carriageways at x = -1295 and
// -1315 there (centre -1305). South of 44th St both swing about 80 m further west (7.5 degrees off the grid);
// the game's streets are square to the grid, so the city keeps the northern alignment, where the carrier is.
// The piers keep their real outer ends (the pierhead line) and start at the game's bulkhead.

export function riverfront(C) {
  const { HWY, SHORE, BOUND } = C;
  const park = { id: 'river_park', minX: SHORE, maxX: HWY.c - HWY.half - HWY.walk, minZ: BOUND.minZ, maxZ: BOUND.maxZ, core: false, outer: false, paved: true, park: true, district: 'riverfront' };
  // the park: the bike path (the greenway) next to the highway's pavement, a strip of lawn and trees, the esplanade on the water
  park.paths = { greenway: { x0: park.maxX - 6.5, x1: park.maxX - 2.2 }, lawn: { x0: SHORE + 6.5, x1: park.maxX - 7.5 }, esplanade: { x0: SHORE + 0.6, x1: SHORE + 6 } };
  const piers = [
    // { id, name, minX (the real outer end), maxX (the bulkhead), minZ, maxZ, shed: a cruise or ferry shed on the deck }
    { id: 'pier88', name: 'PIER 88', minX: -1668, maxX: SHORE, minZ: -323, maxZ: -248, shed: { x0: -1640, x1: -1380, z0: -316, z1: -256, h: 13 } },
    { id: 'pier86', name: 'PIER 86', minX: -1646, maxX: SHORE, minZ: -141, maxZ: -94 },
    { id: 'pier84', name: 'PIER 84', minX: -1664, maxX: SHORE, minZ: 15, maxZ: 57 },
    { id: 'pier83', name: 'PIER 83', minX: -1648, maxX: SHORE, minZ: 131, maxZ: 156, shed: { x0: -1600, x1: -1470, z0: 134, z1: 153, h: 7 } },
  ];
  // the carrier lies along the north side of Pier 86 (its real berth), bow to the river
  // (an original name, taken from downtown's old main street: no hull number, no real ship's markings or museum's branding)
  const carrier = { name: 'MERIDIAN', museum: 'MERIDIAN SEA, AIR & HARBOR MUSEUM', pier: 'pier86', x: -1505, z: -166, heading: -Math.PI / 2, length: 262, beam: 31, deck: 46, deckY: 16.5 };
  return { park, piers, carrier, waterY: -1.6 };
}
