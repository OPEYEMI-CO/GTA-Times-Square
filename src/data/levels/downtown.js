// Level data: "Downtown", four core blocks around the Meridian Ave / 4th St intersection,
// a ring of streets around them, and a perimeter of outer blocks that closes the view.
//
// CONVENTIONS (everything in the game uses these)
//   Units are metres. Y is up. +X is east, -X is west, -Z is north, +Z is south.
//   Road surface is y = 0. Sidewalk top is y = CURB_H (0.15).
//   heading (radians) is rotation.y; an object with heading h faces (sin h, 0, cos h).
//     0 = south (+Z), PI/2 = east (+X), PI = north (-Z), -PI/2 = west (-X).
//   Traffic drives on the right: eastbound lanes have z > 0, westbound z < 0,
//   northbound lanes have x > 0, southbound x < 0.
//   The sun sets in the west, so looking along -X down Meridian Ave faces the afterglow.
//
// Everything is derived from a fixed seed, so the layout is identical on every load.
import { makeRng } from '../../core/util.js';

export const CURB_H = 0.15;
const SEED = 4207;

// ---- streets -------------------------------------------------------------------------------
// axis 'x' = runs east-west (constant z = c). axis 'z' = runs north-south (constant x = c).
// half = half the roadway width (kerb to kerb). sidewalk = pavement width on each side.
const streets = [
  { id: 'meridian', name: 'Meridian Ave', axis: 'x', c: 0, half: 9, sidewalk: 5, from: -170, to: 170,
    lanes: [-4.95, -1.65, 1.65, 4.95], parking: [-7.8, 7.8], major: true },
  { id: 'alder', name: 'Alder St', axis: 'x', c: -80, half: 6, sidewalk: 4, from: -170, to: 170, lanes: [-1.75, 1.75], parking: [-4.75, 4.75] },
  { id: 'cask', name: 'Cask St', axis: 'x', c: 80, half: 6, sidewalk: 4, from: -170, to: 170, lanes: [-1.75, 1.75], parking: [-4.75, 4.75] },
  { id: 'third', name: '3rd St', axis: 'z', c: -100, half: 6, sidewalk: 4, from: -150, to: 150, lanes: [-1.75, 1.75], parking: [-4.75, 4.75] },
  { id: 'fourth', name: '4th St', axis: 'z', c: 0, half: 6, sidewalk: 4, from: -150, to: 150, lanes: [-1.75, 1.75], parking: [-4.75, 4.75] },
  { id: 'fifth', name: '5th St', axis: 'z', c: 100, half: 6, sidewalk: 4, from: -150, to: 150, lanes: [-1.75, 1.75], parking: [-4.75, 4.75] },
];

// ---- blocks (the land between streets, bounded by the building line) ----------------------
const XS = [[-170, -110], [-90, -10], [10, 90], [110, 170]]; // column A, B, C, D
const ZS = [[-150, -90], [-70, -14], [14, 70], [90, 150]];   // row 1 (north) .. 4 (south)
const blocks = [];
for (let zi = 0; zi < 4; zi++) for (let xi = 0; xi < 4; xi++) {
  const core = (xi === 1 || xi === 2) && (zi === 1 || zi === 2);
  blocks.push({ id: 'ABCD'[xi] + (zi + 1), minX: XS[xi][0], maxX: XS[xi][1], minZ: ZS[zi][0], maxZ: ZS[zi][1], core });
}

// ---- alleys: one north-south service alley through the middle of each core block ----------
const alleys = [];
for (const b of blocks) if (b.core) {
  const c = (b.minX + b.maxX) / 2;
  alleys.push({ id: 'alley_' + b.id, block: b.id, axis: 'z', c, half: 2.5, from: b.minZ, to: b.maxZ });
}

// ---- building lots -------------------------------------------------------------------------
// A lot is an axis-aligned footprint. `fronts` lists the sides that face a street or alley
// ('N' = the -Z face, 'S' = +Z, 'W' = -X, 'E' = +X); fronts[0] is the main entrance side.
// groundFloor: 'retail' | 'lobby' | 'garage' | 'service'. floors includes the ground floor.
// Ground floor is 4.6 m high, upper floors 3.5 m each: height = 4.6 + (floors - 1) * 3.5 + parapet.
export const STYLES = ['brick_tenement', 'brick_commercial', 'stone_office', 'concrete_modern', 'glass_curtain', 'art_deco'];
export const SHOP_NAMES = ['HALCYON PAWN', 'ORBIT LAUNDRY', 'NOODLE BAR 88', 'PEARL ST RECORDS', 'DUSK DINER', 'KIM’S TAILORING',
  'CORONA BARBER', 'IRONWOOD GYM', 'BLUE HERON BOOKS', 'VOLT ELECTRONICS', 'SALT & RYE', 'TIDEWATER BANK', 'CASK ST CYCLES',
  'LANTERN PHARMACY', 'OLD HARBOR TATTOO', 'MERIDIAN HOTEL', 'ALDER CAFE', 'FOURTH ST FLOWERS', 'PARAGON THEATRE', 'NIGHT OWL PIZZA'];
const lots = [];
const rng = makeRng(SEED);

export function splitSpan(lo, hi, r, minW, maxW) {
  const out = []; let a = lo;
  while (hi - a > maxW) { const w = Math.round(r.range(minW, maxW)); if (hi - (a + w) < minW) break; out.push([a, a + w]); a += w; }
  out.push([a, hi]);
  return out;
}

let shopI = 0;
function addLot(l) {
  const r = rng.fork('lot' + lots.length);
  const lot = {
    id: 'lot' + lots.length, style: r.pick(STYLES), floors: 6, groundFloor: 'retail', sign: null, seed: (r() * 1e9) | 0,
    hero: false, outer: false, ...l,
  };
  if (lot.groundFloor === 'retail' && !lot.sign) lot.sign = SHOP_NAMES[shopI++ % SHOP_NAMES.length];
  lot.height = 4.6 + (lot.floors - 1) * 3.5 + 1.1;
  lots.push(lot);
  return lot;
}

for (const b of blocks) {
  const r = rng.fork('block' + b.id);
  if (b.core) {
    const alley = alleys.find((a) => a.block === b.id);
    const midZ = (b.minZ + b.maxZ) / 2;
    const north = b.maxZ < 0; // block lies north of Meridian
    const halves = [[b.minX, alley.c - alley.half, 'W'], [alley.c + alley.half, b.maxX, 'E']];
    for (const [hx0, hx1, side] of halves) {
      // row facing Meridian Ave, row facing the ring street
      const rows = north
        ? [[midZ, b.maxZ, 'S', true], [b.minZ, midZ, 'N', false]]
        : [[b.minZ, midZ, 'N', true], [midZ, b.maxZ, 'S', false]];
      for (const [z0, z1, front, onMain] of rows) {
        const spans = splitSpan(hx0, hx1, r, 11, 19);
        spans.forEach(([x0, x1], i) => {
          const fronts = [front];
          const atStreetEnd = (side === 'W' && i === 0) || (side === 'E' && i === spans.length - 1);
          const atAlleyEnd = (side === 'W' && i === spans.length - 1) || (side === 'E' && i === 0);
          if (atStreetEnd) fronts.push(side);
          if (atAlleyEnd) fronts.push(side === 'W' ? 'E' : 'W');
          addLot({
            block: b.id, minX: x0, maxX: x1, minZ: z0, maxZ: z1, fronts,
            floors: onMain ? r.int(5, 12) : r.int(4, 8),
            groundFloor: onMain ? (r.chance(0.8) ? 'retail' : 'lobby') : r.pick(['retail', 'lobby', 'garage', 'retail']),
          });
        });
      }
    }
  } else {
    // Perimeter block: one row of taller buildings along each side that faces the playable area.
    const spans = splitSpan(b.minX, b.maxX, r, 18, 30);
    const fronts = [];
    if (b.maxZ <= -90) fronts.push('S'); if (b.minZ >= 90) fronts.push('N');
    if (b.maxX <= -110) fronts.push('E'); if (b.minX >= 110) fronts.push('W');
    spans.forEach(([x0, x1]) => addLot({
      block: b.id, minX: x0, maxX: x1, minZ: b.minZ, maxZ: b.maxZ, fronts: fronts.length ? fronts : ['S'],
      floors: r.int(8, 22), outer: true, groundFloor: r.pick(['retail', 'lobby', 'lobby', 'garage']),
      style: r.pick(['stone_office', 'concrete_modern', 'glass_curtain', 'art_deco', 'brick_commercial']),
    }));
  }
}

// The hero building: the corner store that gets robbed. North-west corner of Meridian & 4th.
// It replaces whatever generated lot sits on that corner.
{
  const i = lots.findIndex((l) => l.block === 'B2' && l.maxX === -10 && l.maxZ === -14);
  const g = lots[i];
  Object.assign(g, {
    id: 'corner_store', hero: true, style: 'brick_tenement', floors: 5, groundFloor: 'retail',
    sign: 'MERIDIAN MARKET', subSign: 'LIQUOR · DELI · LOTTO · OPEN 24 HRS', fronts: ['S', 'E'],
    door: { x: (g.minX + g.maxX) / 2, z: -14, facing: 'S' },
  });
  g.height = 4.6 + (g.floors - 1) * 3.5 + 1.1;
}
const store = lots.find((l) => l.id === 'corner_store');

// ---- intersections -------------------------------------------------------------------------
const intersections = [];
for (const sx of streets.filter((s) => s.axis === 'z')) for (const sz of streets.filter((s) => s.axis === 'x')) {
  intersections.push({ id: `${sz.id}_${sx.id}`, x: sx.c, z: sz.c, halfX: sx.half, halfZ: sz.half, signals: true });
}

// ---- gameplay anchors ----------------------------------------------------------------------
const E = Math.PI / 2, W = -Math.PI / 2, N = Math.PI, S = 0;
const spawn = {
  player: { x: 21, y: CURB_H, z: 11.6, heading: W },
  robber: { x: store.door.x, y: CURB_H, z: -13.2, heading: S },
  // Robber's escape: out of the door, west along the north sidewalk, then north up 3rd St.
  robberPath: [[store.door.x, -12.3], [-60, -12.3], [-90.5, -12.3], [-91.9, -40], [-91.9, -72]],
  getawayCar: { x: 13.5, y: 0, z: 7.8, heading: E, type: 'sedan' },
  // Where he is put back on his feet after going down or being booked in free roam: kerbside, one per quarter.
  release: [
    { x: -56, z: 11.6, heading: E, name: 'Meridian Ave, west block' }, { x: 56, z: -11.4, heading: W, name: 'Meridian Ave, east block' },
    { x: 8, z: -52, heading: S, name: '4th St, north block' }, { x: -8, z: 52, heading: N, name: '4th St, south block' },
  ],
  police: [
    { x: -150, z: 1.65, heading: E }, { x: 1.75, z: 135, heading: N }, { x: 150, z: -1.65, heading: W }, { x: -1.75, z: -135, heading: S },
    { x: -98.25, z: -130, heading: S }, { x: 101.75, z: 130, heading: N },
  ],
};

// Parked cars: along the parking lanes, leaving gaps at intersections, alleys, and the getaway car.
const parked = [];
{
  const r = rng.fork('parked');
  const types = ['sedan', 'sedan', 'hatch', 'suv', 'pickup', 'taxi'];
  for (const s of streets) {
    for (const p of s.parking) {
      for (let t = s.from + 14; t < s.to - 14; t += r.range(6.4, 11)) {
        const x = s.axis === 'x' ? t : s.c + p, z = s.axis === 'x' ? s.c + p : t;
        // skip near any intersection or alley mouth
        const nearCross = intersections.some((i) => Math.abs(i.x - x) < i.halfX + 9 && Math.abs(i.z - z) < i.halfZ + 9);
        const nearAlley = s.axis === 'x' && alleys.some((a) => Math.abs(a.c - x) < 7.5 && Math.abs(z) < 90);
        const nearGetaway = Math.hypot(x - spawn.getawayCar.x, z - spawn.getawayCar.z) < 15;
        const outside = Math.abs(x) > 150 || Math.abs(z) > 132;
        const nearStore = Math.hypot(x - store.door.x, z - store.door.z) < 17; // keep the shopfront in view from the street
        if (nearCross || nearAlley || nearGetaway || nearStore || outside || r.chance(0.6)) continue;
        const heading = s.axis === 'x' ? (p > 0 ? E : W) : (p > 0 ? N : S);
        parked.push({ x, z, heading, type: r.pick(types), color: r.int(0, 11) });
      }
    }
  }
}

// run 2: one parked supercar near the player start, for testing the type (the Orsini Furia, src/vehicles/supercar.js)
parked.push({ x: 27.5, z: 7.8, heading: E, type: 'supercar', color: 0 });

// ---- named cameras that never change (the gameplay shots are registered by the game module) --
const shots = {
  street_wide: { cam: [46, 1.7, -2.2], target: [-120, 7, 0.5], fov: 52 },
  storefront: { cam: [store.door.x + 4.5, 1.7, 3.2], target: [store.door.x - 0.5, 3.3, -14], fov: 50 },
  rooftop: { cam: [92, 31, 1.5], target: [-70, 2, -2], fov: 58 },
  alley: { cam: [-50, 1.7, -15.5], target: [-50, 4, -70], fov: 55 },
  corner: { cam: [9.2, 1.7, 13.4], target: [-30, 6, -30], fov: 60 },
};

export const level = {
  id: 'downtown', name: 'Downtown', seed: SEED, curbH: CURB_H,
  // Direction FROM the scene TOWARD the sun (unit-ish): low in the west, a little to the south.
  sun: { dir: [-0.975, 0.105, 0.195], color: 0xffb27a, intensity: 3.2 },
  bounds: { minX: -170, maxX: 170, minZ: -150, maxZ: 150 },
  // Vehicles and people may not pass these lines; the streets are closed off beyond them.
  playable: { minX: -152, maxX: 152, minZ: -134, maxZ: 134 },
  streets, blocks, alleys, lots, intersections, spawn, parked, shots, store,
};

// ---- queries -------------------------------------------------------------------------------
// What is under (x, z)?  'road' | 'sidewalk' | 'alley' | 'lot'
export function surfaceAt(x, z) {
  for (const s of streets) {
    const d = s.axis === 'x' ? Math.abs(z - s.c) : Math.abs(x - s.c);
    if (d <= s.half) return 'road';
  }
  for (const a of alleys) if (Math.abs(x - a.c) <= a.half && z >= a.from && z <= a.to) return 'alley';
  for (const l of lots) if (x >= l.minX && x <= l.maxX && z >= l.minZ && z <= l.maxZ) return 'lot';
  return 'sidewalk';
}
export function groundY(x, z) { const s = surfaceAt(x, z); return s === 'road' || s === 'alley' ? 0 : CURB_H; }
