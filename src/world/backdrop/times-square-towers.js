// Upper stories above three existing Times Square podiums. Dimensions are metres in the lot's
// local footprint; y=0 starts at the roof of the modelled retail floors.
import { Color } from 'three';

const linear = (hex) => new Color(hex).toArray();
const glass = linear(0x426778),
  indigo = linear(0x233b55),
  silver = linear(0xa6b4ba);
const bronze = linear(0x383b40),
  limestone = linear(0xb6ac98),
  brick = linear(0x967354);

export function buildTimesSquareTower(id, box, x0, x1, z0, z1, height) {
  if (!['bertelsmann', 'astor', 'paramount'].includes(id)) return false;
  const w = x1 - x0,
    d = z1 - z0,
    x = (x0 + x1) / 2,
    z = (z0 + z1) / 2;
  const facade =
    id === 'bertelsmann'
      ? { col: glass, style: 2, seed: 24, fH: 3.96, bW: 2.25, lit: 0.26 }
      : id === 'astor'
        ? { col: bronze, style: 2, seed: 48, fH: 3.85, bW: 1.75, lit: 0.19 }
        : { col: brick, style: 0, seed: 73, fH: 3.45, bW: 2.35, lit: 0.19 };
  const part = (cx, y, cz, sx, sy, sz, extra) => box({ ...facade, x: cx, y, z: cz, sx, sy, sz, ...extra });
  const trim = (cx, y, cz, sx, sy, sz, color, extra) =>
    part(cx, y, cz, sx, sy, sz, { style: 3, col: color, ...extra });
  // Projecting piers and broad floor lips survive at street distance. Fine window frames
  // and the glazed plane behind them are drawn by the facade shader.
  function fins(cx, cz, width, depth, top, spacing, color) {
    for (let offset = -width / 2 + spacing; offset < width / 2 - 0.8; offset += spacing)
      for (const side of [-1, 1]) trim(cx + offset, 0, cz + (side * depth) / 2, 0.44, top, 0.75, color);
  }
  if (id === 'bertelsmann') {
    // Overlapping glass blades rise toward the open metal spine at the Broadway corner.
    const roof = height - 35,
      spineX = x0 + w * 0.16,
      spineZ = z1 - d * 0.2;
    part(x + w * 0.07, 0, z, w * 0.86, roof - 11, d * 0.87);
    part(x - w * 0.17, 0, z + d * 0.15, w * 0.54, roof, d * 0.57, { col: indigo });
    part(x + w * 0.19, 0, z + d * 0.39, w * 0.47, roof - 24, d * 0.18);
    fins(x - w * 0.17, z + d * 0.15, w * 0.54, d * 0.57, roof, 6.75, silver);
    for (let y = 15.84; y < roof - 25; y += 15.84)
      trim(x + w * 0.19, y, z + d * 0.39, w * 0.47 + 0.48, 0.62, d * 0.18 + 0.68, silver);
    const span = 6.4,
      half = span / 2,
      side = 1.0;
    for (const dx of [-half, half])
      for (const dz of [-half, half])
        trim(spineX + dx, 0, spineZ + dz, side, height - (dx + half) * 1.25, side, silver);
    for (let y = 0; y < height - 9; y += 5.8) {
      for (const dz of [-half, half]) trim(spineX, y, spineZ + dz, span, 0.48, side, silver);
      for (const dx of [-half, half]) trim(spineX + dx, y, spineZ, side, 0.48, span, silver);
    }
    for (let y = roof - 5; y + 6 < height - 7; y += 5.8) {
      const direction = Math.round((y - roof + 5) / 5.8) % 2 === 0 ? 1 : -1;
      trim(spineX - direction * half, y, spineZ + half, 0.48, Math.hypot(span, 5.8), 0.48, silver, {
        leanX: (direction * span) / 5.8
      });
    }
  } else if (id === 'astor') {
    // One Astor Plaza has a broad dark glazed face, pale service shafts and a crown of projecting fins.
    const roof = height - 13;
    part(x, 0, z, w * 0.85, roof, d * 0.86);
    fins(x, z, w * 0.85, d * 0.86, roof, 7.0, bronze);
    for (const edge of [-1, 1]) {
      trim(x + edge * w * 0.433, 0, z, w * 0.034, height - 3, d * 0.77, limestone);
      for (const face of [-1, 1]) {
        trim(x + edge * w * 0.409, 0, z + face * d * 0.415, w * 0.032, height, d * 0.085, limestone, {
          taper: 0.65
        });
        trim(x + edge * w * 0.32, 0, z + face * d * 0.434, 0.85, roof + 4, 0.55, silver);
      }
    }
    part(x, roof - 25, z, w * 0.856, 2.8, d * 0.868, { col: indigo, style: 3 });
    trim(x, roof, z, w * 0.72, 3.0, d * 0.72, limestone);
  } else {
    // Paramount's Broadway elevation climbs in steps to a four-faced clock and glass globe.
    const clockBase = height - 14;
    let bottom = 0;
    const tiers = [
      [0.35, 0.96, 0.97],
      [0.51, 0.9, 0.86],
      [0.65, 0.8, 0.73],
      [0.77, 0.66, 0.6],
      [0.87, 0.53, 0.49],
      [0.95, 0.4, 0.39],
      [1, 0.27, 0.3]
    ];
    for (const [fraction, sx, sz] of tiers) {
      const top = clockBase * fraction;
      part(x + w * 0.1 * (1 - sx), bottom, z, w * sx, top - bottom, d * sz);
      trim(x + w * 0.1 * (1 - sx), top - 0.52, z, w * sx + 0.35, 0.55, d * sz + 0.35, limestone);
      bottom = top;
    }
    part(x + w * 0.08, clockBase, z, 8, 7.0, 8, { col: limestone, style: 9 });
    trim(x + w * 0.08, clockBase + 7, z, 8.4, 3.2, 8.4, limestone, { taper: 0.3 });
    trim(x + w * 0.08, clockBase + 10.1, z, 4.1, 3.9, 4.1, silver, { round: true });
  }
  return true;
}
