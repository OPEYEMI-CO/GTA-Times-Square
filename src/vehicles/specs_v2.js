// The Orsini Furia, wave 4/5 rebuild (cab-forward, closed black canopy, sculpted flanks, layered open tail, low wing).
// Kept behind a switch: ?car=v2 swaps it in for the supercar (index.js). The level drives the earlier design (specs.js).
const sst = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mixn = (a, b, t) => a + (b - a) * t;
const SC_T1 = 0.348, SC_T2 = 0.667, SC_IN0 = -0.66, SC_IN1 = -0.74, SC_HL = [1.77, 2.16], SC_BAY = [-0.7, -2.04], SC_FA = 1.33, SC_RA = -1.45;
export const SUPERCAR_V2 = {
  type: 'supercar',
  style: 'supercar', name: 'Orsini Furia', L: 4.8, W: 2.04, H: 1.13, wb: 2.78, fo: 1.07, wr: 0.355, tw: 0.27, yb: 0.105,
  noseH: 0.34, cowlZ: 1.1, cowlH: 0.64, beltRear: 0.9, wsTopZ: -0.08, peakZ: -0.34, roofEndZ: -0.66, rwBaseZ: -2.08, tailH: 0.96, archGap: 0.035, jambIn: 0.17, flareF: 0.2, flareR: 0.035, flareW: 0.03,
  visLock: 0.8,   // the front wheels are drawn turned to 0.8 of the physics' steer angle, so at full lock they stay under the arch lips
  crownHood: -0.03, crownDeck: 0.0, crownRoof: 0.05, tumble: 0.9, barrel: 0, tipF: 0.48, tipR: 0.8, noseR: 0.9, tailR: 0.36,
  noseRoll: 0.3, noseDrop: 0.92, noseBulge: 0.03, tailBulge: 0.01,
  bPillarZ: -0.42, sideGlassRear: -0.62, doors: 2, rim: 'alloy', spokes: 0, rimK: 0.8, mass: 1480, fixedColor: 14, seats: 2,
  wheelF: { wr: 0.345, tw: 0.255, rimK: 0.8 }, wheelR: { wr: 0.365, tw: 0.335, rimK: 0.81 },   // staggered: a taller, much wider rear tyre
  beam: { intensity: 1500, angle: 0.44, penumbra: 1, pitch: -0.065 },                          // low lamps: a flat, soft-edged beam, no hot patch at the bumper
  // openings cut through the detailed fascias (body.js asks capHole per quad: q = fraction of the half-width, y = height):
  // the two front intake ducts and the cut-away rear corners; q bounds sit on the fascia's own column lines (1/7 steps)
  capHoles: { front: { q: [1 / 7, 6 / 7], y: [0.18, 0.32] }, rear: { q: [0, 1], y: [0.27, 0.62] } },
  capHole(end, q, y) { const h = end > 0 ? this.capHoles.front : this.capHoles.rear, a = Math.abs(q); return a > h.q[0] && a < h.q[1] && y > h.y[0] && y < h.y[1]; },
  doorHinge: 'up', bay: SC_BAY, critZ: [SC_IN0, SC_IN1, SC_HL[0], SC_HL[1], SC_BAY[0], SC_BAY[1]],
  gaps: [{ z: SC_FA - 0.415 - 0.11 }, { z: -0.42 }, { z: 2.01, top: true, j0: 3 }],
  // half-width of the body side at height fraction t (0 = sill, 1 = shoulder): a sill blade, a door face that leans in
  // under a hard shoulder, hollowed more and more toward the intake mouth behind the door
  sideX(z, t, w) {
    // Three surfaces between the wheels, broken by two creases: a lower face tucked under toward the black sill, a scooped
    // middle face that the door skin hollows deeper and deeper toward a real intake cavity behind the door, and a hard
    // shoulder above it whose line rises toward the rear and swells out over the rear wheel (the haunch stands beyond the
    // door plane). The body pinches in between the wheels; the front wing stays full width over its tyre.
    const haunch = 0.045 * sst(-0.7, -1.15, z) * sst(-2.3, -1.8, z) * sst(0.25, 0.75, t);
    const wk = w * (1 - 0.085 * sst(-1.0, -0.5, z) * sst(1.0, 0.45, z) + 0.012 * sst(0.9, 1.6, z) * sst(0.3, 0.8, t)) + haunch;
    const D = 0.22, sc = z >= SC_IN0 ? D * sst(0.75, -0.55, z) : z > SC_IN1 ? D * (z - SC_IN1) / (SC_IN0 - SC_IN1) : 0;
    // (inside the wheel arches the rows are re-spaced station by station, so the creases are faded out there)
    const q = Math.min(sst(0.415, 0.6, Math.abs(z - SC_FA)), sst(0.415, 0.6, Math.abs(z - SC_RA)));
    const a = mixn(0.05, 0.03, q), b = mixn(0.012, 0.012, q) + sc * 0.45, c = mixn(0.05, 0.035, q) + sc;
    return wk - (t < SC_T1 ? mixn(a, b, Math.pow(t / SC_T1, 0.7)) : t < SC_T2 ? mixn(b, c, (t - SC_T1) / (SC_T2 - SC_T1)) : mixn(c, 0, Math.pow((t - SC_T2) / (1 - SC_T2), 0.55)));
  },
  cabinIn: (z) => 0.06 + 0.12 * sst(-0.3, -1.9, z),   // a narrow, teardrop greenhouse on the wide body
  partAt(zm, j, c0, K) {
    if (zm > SC_HL[0] && zm < SC_HL[1] && j >= K.jC0 + K.NS - 1 && j <= K.jTop + (K.hi ? 1 : 0)) return K.hi ? 'clear' : 'lens';       // headlamp slot
    if (zm < SC_IN0 && zm > SC_IN1 && j >= K.jC0 + Math.round(K.NS * 0.2) && j < K.jC0 + Math.round(K.NS * 0.8)) return 'dark';      // side intake mouth
    if (zm < -0.44 && zm >= SC_IN0 && j >= K.jC0 + Math.round(K.NS * 0.3) && j < K.jC0 + Math.round(K.NS * 0.72)) return 'dark';  // the deep cavity behind the door
    if (zm < SC_BAY[0] && zm > SC_BAY[1] && j >= K.jTop) return j >= K.jTop + Math.ceil(K.NT * 0.25) ? null : 'roof';                 // open engine bay between gloss-black buttresses
    if (zm < SC_BAY[0] && c0 === 'glass') return 'roof';
    if (zm < this.cowlZ - 0.05 && zm > SC_BAY[0] - 0.02 && j >= K.jRail && c0 === 'paint') return 'roof';                                // gloss-black roof and pillars
    return c0;
  },
};
