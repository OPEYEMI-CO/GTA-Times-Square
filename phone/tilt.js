// Tilt steering: the phone held sideways in both hands, like the wheel in OpenWii's Mario Kart. Lower the right hand
// and the car steers right.
//
// Method (the same quantity OpenWii's games/alien-attack/logic.js measures, reached without its captured reference):
// 1. Gravity in the phone's own frame, from the orientation the browser reports. Only beta and gamma are used. Alpha,
//    the compass heading, never enters, so there is no drift and nothing to calibrate.
// 2. Which end of the phone is the player's right. The page is held upright, so "down" on the page is where gravity
//    points across the screen, and "right" is a quarter turn from "down". That is geometry, not a per-device setting,
//    so it does not depend on what a browser says its screen angle is. It is decided once the screen is tipped a
//    little toward the face, and kept through moments when it is not (lying flat), until the phone is clearly held
//    the other way round.
// 3. The steering angle is how far the right end is below the left end, in degrees (the long edge's angle to the
//    horizon). It reads the same whether the phone is turned like a wheel or banked like a tray.
// 4. A small dead zone for hand tremor, a slow re-learning of the resting angle (people hold a phone a degree or two
//    off level), then full lock at FULL_LOCK degrees.
//
// Axes (W3C DeviceOrientation, the convention OpenWii's core/orientation.js pinned on real phones): x toward the
// phone's right edge, y toward its top edge, z out of the screen.

const DEG = Math.PI / 180;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// Gravity as a unit vector in the phone's frame, pointing down.
// (Minus the z components of OpenWii's bodyAxes: x.z = -cos(beta) sin(gamma), y.z = sin(beta), z.z = cos(beta) cos(gamma).)
export function gravityFromEuler(beta, gamma) {
  const b = beta * DEG, g = gamma * DEG;
  return { x: Math.cos(b) * Math.sin(g), y: -Math.sin(b), z: -Math.cos(b) * Math.cos(g) };
}
// The same from a quaternion [x, y, z, w] (the Generic Sensor API, where a browser has no orientation events).
export function gravityFromQuat(q) {
  const [x, y, z, w] = q;
  return { x: -2 * (x * z - y * w), y: -2 * (y * z + x * w), z: -(1 - 2 * (x * x + y * y)) };
}

export const TILT = {
  DEAD: 2.5,            // degrees of hand tremor ignored
  FULL_LOCK: [34, 25, 17],   // degrees for full lock at steering sensitivity low, medium, high
  SIDE_ON: 0.2,         // gravity along the phone's short edge above this (the screen tipped 12 degrees up from flat): the side is known
  SIDE_SWAP: 0.45,      // ... and it takes this much the other way (27 degrees) to change it: the phone turned end for end
  HEAL_BAND: 4.5,       // the resting angle is re-learned only inside this many degrees
  HEAL_TAU: 6,          // ... this slowly (seconds), and
  SETTLE_S: 2, SETTLE_TAU: 0.6,   // ... faster for the first seconds after it is switched on
  STALE_MS: 450,        // no orientation for this long: steering goes to zero (a dropped sensor cannot hold a turn)
};

export function makeTilt() {
  const T = {
    side: 0,          // +1: the phone's top edge is at the player's right; -1: at the left; 0: not known yet
    bank: 0,          // degrees, + = right hand lower, before the dead zone
    steer: 0,         // -1 (full left) .. 1 (full right)
    live: false,      // orientation is arriving and the side is known
    flip: false,      // the "steering feels reversed" switch
    level: 1,         // index into FULL_LOCK
    bias: 0, age: 0, at: -Infinity, n: 0, raw: 0,
    g: { x: 0, y: 0, z: -1 },
    // one orientation sample; now in milliseconds
    sample(g, now) {
      if (!g || !Number.isFinite(g.x) || !Number.isFinite(g.y) || !Number.isFinite(g.z)) return;
      const dt = T.n ? clamp((now - T.at) / 1000, 0, 0.1) : 0;
      T.at = now; T.n++; T.g = g;
      // which end is the right hand's: decided only while the phone is clearly on its side
      // (kept through a big turn, where less of gravity lies along the short edge, and while it lies nearly flat)
      if (Math.abs(g.x) > (T.side ? TILT.SIDE_SWAP : TILT.SIDE_ON)) { const s = g.x > 0 ? 1 : -1; if (s !== T.side) { T.side = s; T.bias = 0; T.age = 0; } }
      if (!T.side) { T.bank = 0; T.steer = 0; return; }
      const raw = T.raw = Math.asin(clamp(T.side * g.y, -1, 1)) / DEG;
      // the resting angle: learned quickly at first, then slowly, and never while he is clearly steering
      T.age += dt;
      const corrected = raw - T.bias;
      if (Math.abs(corrected) < TILT.HEAL_BAND) T.bias += Math.min(1, dt / (T.age < TILT.SETTLE_S ? TILT.SETTLE_TAU : TILT.HEAL_TAU)) * (raw - T.bias);
      T.bank = corrected;
      const a = Math.abs(corrected), full = TILT.FULL_LOCK[T.level] ?? TILT.FULL_LOCK[1];
      const v = a <= TILT.DEAD ? 0 : Math.sign(corrected) * Math.min(1, (a - TILT.DEAD) / (full - TILT.DEAD));
      T.steer = T.flip ? -v : v;
    },
    // call when reading: drops to zero when the sensor has gone quiet
    read(now) {
      T.live = T.side !== 0 && now - T.at < TILT.STALE_MS;
      return T.live ? T.steer : 0;
    },
    // which way the page must be turned to stand upright when the browser itself stays in portrait (rotation lock):
    // +90 (clockwise) or -90, from the same gravity reading; 0 when it cannot tell
    uprightTurn() { return T.side > 0 ? -90 : T.side < 0 ? 90 : 0; },
    // "this is straight ahead": the angle held now becomes the resting angle
    recentre() { T.bias = T.raw || 0; T.age = 0; },
  };
  return T;
}
