// Vehicle type tables: body proportions (metres, car faces local +Z, origin on the ground at the
// centre of the footprint), handling numbers, and the paint colours.
// All designs are original: no real makes, badges or logos.

const SEDAN = {
  style: 'sedan', L: 4.8, W: 1.85, H: 1.45, wb: 2.85, fo: 0.93, wr: 0.335, tw: 0.235, yb: 0.17,
  noseH: 0.8, cowlZ: 1.0, cowlH: 0.95, beltRear: 0.985, wsTopZ: 0.27, peakZ: -0.2, roofEndZ: -1.0, rwBaseZ: -1.74, tailH: 0.955,
  crownHood: 0.075, crownDeck: 0.045, crownRoof: 0.05, tumble: 0.37, barrel: 0.035, tipF: 0.72, tipR: 0.76, noseR: 0.45, tailR: 0.4,
  noseRoll: 0.62, noseDrop: 0.7, noseBulge: 0.1, tailBulge: 0.05,
  bPillarZ: -0.03, sideGlassRear: -1.34, doors: 4, rim: 'alloy', spokes: 10, mass: 1550,
};

export const SPECS = {
  sedan: SEDAN,
  taxi: { ...SEDAN, style: 'taxi', rim: 'steelcap', fixedColor: 12 },
  cruiser: { ...SEDAN, style: 'cruiser', H: 1.46, rim: 'steel', fixedColor: 13, police: true, mass: 1750 },
  hatch: {
    style: 'hatch', L: 4.25, W: 1.8, H: 1.47, wb: 2.62, fo: 0.87, wr: 0.325, tw: 0.225, yb: 0.165,
    noseH: 0.79, cowlZ: 0.86, cowlH: 0.95, beltRear: 1.03, wsTopZ: 0.14, peakZ: -0.3, roofEndZ: -1.5, rwBaseZ: -1.99, tailH: 1.0,
    crownHood: 0.07, crownDeck: 0.02, crownRoof: 0.05, tumble: 0.36, barrel: 0.035, tipF: 0.72, tipR: 0.78, noseR: 0.44, tailR: 0.34,
    noseRoll: 0.58, noseDrop: 0.72, noseBulge: 0.09, tailBulge: 0.04,
    bPillarZ: -0.12, sideGlassRear: -1.52, doors: 4, rim: 'alloy', spokes: 5, mass: 1320,
  },
  suv: {
    style: 'suv', L: 4.78, W: 1.93, H: 1.72, wb: 2.8, fo: 0.9, wr: 0.385, tw: 0.26, yb: 0.235,
    noseH: 0.93, cowlZ: 0.98, cowlH: 1.115, beltRear: 1.17, wsTopZ: 0.3, peakZ: -0.4, roofEndZ: -1.86, rwBaseZ: -2.26, tailH: 1.14,
    crownHood: 0.065, crownDeck: 0.02, crownRoof: 0.05, tumble: 0.3, barrel: 0.03, tipF: 0.7, tipR: 0.8, noseR: 0.46, tailR: 0.3,
    noseRoll: 0.46, noseDrop: 0.8, noseBulge: 0.075, tailBulge: 0.035,
    bPillarZ: -0.05, sideGlassRear: -1.8, doors: 4, rim: 'alloy', spokes: 6, cladding: true, rails: true, mass: 1950,
  },
  pickup: {
    style: 'pickup', L: 5.45, W: 1.96, H: 1.83, wb: 3.45, fo: 0.95, wr: 0.4, tw: 0.27, yb: 0.27,
    noseH: 1.03, cowlZ: 1.22, cowlH: 1.2, beltRear: 1.23, wsTopZ: 0.6, peakZ: 0.05, roofEndZ: -0.56, rwBaseZ: -0.74, tailH: 1.22,
    crownHood: 0.06, crownDeck: 0.0, crownRoof: 0.045, tumble: 0.26, barrel: 0.02, tipF: 0.74, tipR: 0.86, noseR: 0.4, tailR: 0.16,
    noseRoll: 0.4, noseDrop: 0.85, noseBulge: 0.06,
    bPillarZ: 0.28, sideGlassRear: -0.52, doorRearZ: -0.66, doors: 4, rim: 'alloy', spokes: 6, cladding: true, bed: true, mass: 2300,
  },
};

// ---- the Orsini Furia (second design, wave 2): a very low, wide, sharp-edged mid-engined wedge -------------------------
// An invented make and model. The shell is the shared loft bent by the hooks below: the windscreen starts over the front
// wheels and carries the bonnet line straight up to the roof; the door skin is hollowed toward a deep intake behind the
// door; behind the cabin the roof is cut away, leaving two buttress fins either side of an open engine bay; the headlamps
// are slim openings cut through the shell; panel gaps are sunk.
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixn = (a, b, t) => a + (b - a) * t;
const SC_T1 = 0.348, SC_T2 = 0.667, SC_IN0 = -0.66, SC_IN1 = -0.74, SC_HL = [1.68, 2.07], SC_BAY = [-0.66, -1.98];
SPECS.supercar = {
  style: 'supercar', name: 'Orsini Furia', L: 4.62, W: 2.04, H: 1.13, wb: 2.7, fo: 0.98, wr: 0.355, tw: 0.27, yb: 0.105,
  noseH: 0.37, cowlZ: 1.02, cowlH: 0.73, beltRear: 0.86, wsTopZ: 0.12, peakZ: -0.2, roofEndZ: -0.6, rwBaseZ: -1.7, tailH: 0.93, archGap: 0.035, jambIn: 0.17, wellIn: 0.24, archTopIn: 0.045, bobMin: -0.035,
  // the front wings rise over their wheels, so the well's roof stands clear of the tyre top, and the wing hides it from above
  archHump: (z) => 0.13 * Math.exp(-(((z - 1.33) / 0.48) ** 2)) + 0.07 * Math.exp(-(((z + 1.37) / 0.5) ** 2)), darkCol: [0.006, 0.006, 0.007], flareF: 0.085, flareR: 0.035, flareW: 0.012,
  visLock: 0.6,   // the front wheels are drawn turned to 0.6 of the physics' steer angle, so at full lock they stay under the arch lips
  crownHood: 0.03, crownDeck: 0.0, crownRoof: 0.035, tumble: 0.7, barrel: 0, tipF: 0.48, tipR: 0.88, noseR: 0.9, tailR: 0.14,
  noseRoll: 0.3, noseDrop: 0.92, noseBulge: 0.03, tailBulge: 0.01,
  bPillarZ: -0.42, sideGlassRear: -0.62, doors: 2, rim: 'alloy', spokes: 0, rimK: 0.8, mass: 1480, fixedColor: 14, seats: 2,
  wheelF: { wr: 0.33, tw: 0.255, rimK: 0.8 }, wheelR: { wr: 0.365, tw: 0.335, rimK: 0.81 },   // staggered: a taller, much wider rear tyre
  beam: { intensity: 1500, angle: 0.44, penumbra: 1, pitch: -0.065 },                          // low lamps: a flat, soft-edged beam, no hot patch at the bumper
  // openings cut through the detailed fascias (body.js asks capHole per quad: q = fraction of the half-width, y = height):
  // the two front intake ducts and the cut-away rear corners; q bounds sit on the fascia's own column lines (1/7 steps)
  capHoles: { front: { q: [1 / 7, 6 / 7], y: [0.18, 0.32] }, rear: { q: [4 / 7, 1], y: [0.27, 0.6] } },
  capHole(end, q, y) { const h = end > 0 ? this.capHoles.front : this.capHoles.rear, a = Math.abs(q); return a > h.q[0] && a < h.q[1] && y > h.y[0] && y < h.y[1]; },
  doorHinge: 'up', bay: SC_BAY, critZ: [SC_IN0, SC_IN1, SC_HL[0], SC_HL[1], SC_BAY[0], SC_BAY[1]],
  gaps: [{ z: 1.33 - 0.415 - 0.11 }, { z: -0.42 }, { z: 1.92, top: true, j0: 3 }],
  // half-width of the body side at height fraction t (0 = sill, 1 = shoulder): a sill blade, a door face that leans in
  // under a hard shoulder, hollowed more and more toward the intake mouth behind the door
  sideX(z, t, w) {
    // (the body pinches in between the wheels, the front wing stays full width over its tyre, so the haunch over the wide rear tyre stands out)
    const wk = w * (1 - 0.06 * sst(-0.95, -0.45, z) * sst(1.0, 0.45, z) + 0.012 * sst(0.9, 1.6, z) * sst(0.3, 0.8, t));
    const sc = z >= SC_IN0 ? 0.15 * sst(0.72, -0.5, z) : z > SC_IN1 ? 0.15 * (z - SC_IN1) / (SC_IN0 - SC_IN1) : 0;
    // (inside the wheel arches the rows are re-spaced station by station, so the creases are faded out there)
    const q = Math.min(sst(0.415, 0.6, Math.abs(z - 1.33)), sst(0.415, 0.6, Math.abs(z + 1.37)));
    const a = mixn(0.016, 0.02, q), b = mixn(0.016, 0.012, q) + sc * 0.55, c = mixn(0.012, 0.035, q) + sc;
    return wk - (t < SC_T1 ? mixn(a, b, t / SC_T1) : t < SC_T2 ? mixn(b, c, (t - SC_T1) / (SC_T2 - SC_T1)) : mixn(c, 0, Math.pow((t - SC_T2) / (1 - SC_T2), 0.8)));
  },
  cabinIn: (z) => 0.03 + 0.09 * sst(-0.3, -1.7, z),
  partAt(zm, j, c0, K) {
    if (j < 5) return 'dark';                                                                                                // wheel wells and the underside: black, never lit grey
    if (zm > SC_HL[0] && zm < SC_HL[1] && j >= K.jC0 + K.NS - 1 && j <= K.jTop + (K.hi ? 1 : 0)) return K.hi ? 'clear' : 'lens';       // headlamp slot
    if (zm < SC_IN0 && zm > SC_IN1 && j >= K.jC0 + Math.round(K.NS * 0.2) && j < K.jC0 + Math.round(K.NS * 0.8)) return 'dark';      // side intake mouth
    if (zm < SC_BAY[0] && zm > SC_BAY[1] && j >= K.jTop) return j >= K.jTop + Math.ceil(K.NT * 0.25) ? null : 'paint';                // open engine bay between the buttresses
    if (zm < SC_BAY[0] && c0 === 'glass') return 'paint';
    return c0;
  },
};
for (const k in SPECS) SPECS[k].type = k;

export const TYPES = ['sedan', 'hatch', 'suv', 'pickup', 'taxi', 'cruiser', 'supercar'];

// Twelve everyday paint colours (index = the `color` option), then the two liveries.
// flake: metallic flake amount 0..1 (0 = solid paint).
export const COLORS = [
  { name: 'black', hex: 0x08090b, flake: 0.35 },
  { name: 'white', hex: 0xd9dbd8, flake: 0.0 },
  { name: 'silver', hex: 0x8d9298, flake: 1.0 },
  { name: 'graphite', hex: 0x2c2f34, flake: 0.85 },
  { name: 'midnight blue', hex: 0x0d1a33, flake: 0.7 },
  { name: 'signal red', hex: 0x7a0c0e, flake: 0.15 },
  { name: 'burgundy', hex: 0x35090f, flake: 0.6 },
  { name: 'forest green', hex: 0x0e2217, flake: 0.6 },
  { name: 'champagne', hex: 0x8c8068, flake: 0.9 },
  { name: 'steel blue', hex: 0x435a6e, flake: 0.8 },
  { name: 'bronze brown', hex: 0x33241a, flake: 0.7 },
  { name: 'burnt orange', hex: 0x8a3410, flake: 0.5 },
  { name: 'taxi yellow', hex: 0xd69a04, flake: 0.0 },
  { name: 'police white', hex: 0xdcdedc, flake: 0.0 },
  { name: 'furia rosso', hex: 0xb4080f, flake: 0.85, candy: 1 },   // the supercar's deep metallic red (index 14)
];
