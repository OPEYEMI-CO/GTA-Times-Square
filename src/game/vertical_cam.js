// The gameplay camera in vertical (portrait) mode (src/core/vertical.js has the lens). Tuned by looking at
// 1440x2560 and 1080x1920 (tools/vertical.mjs measures what they give):
//   dist / up   on foot the shoulder camera sits 3.7 m back, a little closer than landscape's 4.0 m, so he fills more of
//               the tall frame (closer after a play test; 4.5 m made him about a sixth of the
//               height); aimed it sits further back and higher than landscape's 2.3 m / 1.92 m, so the street seen
//               across him is close to landscape's width although the view across is narrower (70 degrees, against
//               about 81 at 16:10)
//   shift       the rise: the picture slides this share of its height down, so he stands in the lower middle (between
//               about 55% and 78% of the height) and the city fills the top; aimed, less, so the target above the
//               crosshair has room
//   car*        the chase camera's boom, longer by carDist and higher by carUp, with its own rise
//   fpHfov      first person's view across at the hip (landscape's 62 degrees tall is 86 across at 16:10, 94 at 16:9); the
//               aimed and scoped fovs keep their ratios to it. fpFov() turns first person's landscape fov into the one to
//               ask the portrait lens for (src/core/vertical.js reads every fov as the shoulder camera's 58 -> 70 across).
import { VERT } from '../core/vertical.js';
const t2 = (deg) => Math.tan(deg * Math.PI / 360);
export const VCAM = {
  footDist: 3.7, footUp: 1.85, footShift: 0.07,
  aimDist: 3.9, aimUp: 2.2, aimShift: -0.04,
  carDist: 1.2, carUp: 0.35, carShift: 0.1,
  fpHfov: 70,
  fpFov(fov) { const tanH = t2(fov) / t2(62) * t2(VCAM.fpHfov), K = t2(VERT.hfov) / t2(VERT.ref); return 2 * Math.atan(tanH / K) * 360 / (2 * Math.PI); },
};
