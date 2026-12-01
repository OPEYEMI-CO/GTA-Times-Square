import { DataTexture, RGFormat, LinearFilter } from 'three';

// Red stores the roof height, green the relative brightness of the street wall. The
// fixed extent covers the Times Square review area and the surrounding blocks.
export function makeTowerHeights(boxes, lots) {
  const size = 192,
    extent = 768,
    bytes = new Uint8Array(size * size * 2);
  function footprint(cx, cz, width, depth, yaw, height, shade) {
    const c = Math.cos(yaw),
      s = Math.sin(yaw),
      a = (Math.abs(c) * width + Math.abs(s) * depth) / 2,
      b = (Math.abs(s) * width + Math.abs(c) * depth) / 2;
    const cell = (v) => Math.floor((v / extent + 0.5) * size);
    const value = Math.min(255, Math.round((height * 255) / 320));
    for (let z = Math.max(0, cell(cz - b)); z <= Math.min(size - 1, cell(cz + b)); z++) {
      const dz = ((z + 0.5) * extent) / size - extent / 2 - cz;
      for (let x = Math.max(0, cell(cx - a)); x <= Math.min(size - 1, cell(cx + a)); x++) {
        const dx = ((x + 0.5) * extent) / size - extent / 2 - cx;
        if (Math.abs(dx * c - dz * s) > width / 2 || Math.abs(dx * s + dz * c) > depth / 2) continue;
        const index = 2 * (z * size + x);
        if (value > bytes[index]) {
          bytes[index] = value;
          bytes[index + 1] = shade;
        }
      }
    }
  }
  for (const lot of lots)
    footprint(
      (lot.minX + lot.maxX) / 2,
      (lot.minZ + lot.maxZ) / 2,
      lot.maxX - lot.minX,
      lot.maxZ - lot.minZ,
      0,
      lot.height,
      115
    );
  for (const b of boxes)
    if (b.style <= 2 && b.sy > 8) footprint(b.x, b.z, b.sx, b.sz, b.yaw, b.y + b.sy, b.style === 2 ? 88 : 165);
  const tex = new DataTexture(bytes, size, size, RGFormat);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
