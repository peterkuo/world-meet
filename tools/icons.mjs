// Original minimalist globe + golden overlap meridian icon for World Meet.
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function number(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([number(data.length), input, number(crc32(input))]);
}

function blend(bg, fg, alpha) {
  const a = Math.max(0, Math.min(1, alpha));
  const r = Math.round(((bg >> 16) & 255) * (1 - a) + ((fg >> 16) & 255) * a);
  const g = Math.round(((bg >> 8) & 255) * (1 - a) + ((fg >> 8) & 255) * a);
  const b = Math.round((bg & 255) * (1 - a) + (fg & 255) * a);
  return (r << 16) | (g << 8) | b;
}

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

mkdirSync('icons', { recursive: true });

const BG = 0x2f5b49;     // Deep sage forest
const CREAM = 0xf5f3ec;  // Warm ivory stationery
const GOLD = 0xe3b14a;   // Golden overlap accent

for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  const cx = n / 2;
  const cy = n / 2;
  const r = n * 0.31;
  const stroke = n * 0.036;
  const aa = 1.25;

  for (let y = 0; y < n; y++) {
    const rowStart = y * (n * 3 + 1);
    data[rowStart] = 0;
    for (let x = 0; x < n; x++) {
      const px = x + 0.5 - cx;
      const py = y + 0.5 - cy;
      const dist = Math.hypot(px, py);

      // Base color
      let col = BG;

      // Subtle soft golden overlap band inside the globe
      const inGlobe = 1 - smoothstep(r - stroke * 0.35, r + stroke * 0.35, dist);
      const bandDist = Math.abs(px - n * 0.02);
      const bandHalf = n * 0.095;
      if (inGlobe > 0 && bandDist < bandHalf + aa) {
        const bandMask = (1 - smoothstep(bandHalf - aa, bandHalf + aa, bandDist)) * inGlobe;
        col = blend(col, GOLD, bandMask * 0.34);
      }

      // Outer globe circle
      const ring = 1 - smoothstep(stroke * 0.5 - aa, stroke * 0.5 + aa, Math.abs(dist - r));
      col = blend(col, CREAM, ring);

      // Vertical meridian ellipse (x/0.48)^2 + (y/1)^2 = r^2
      if (dist <= r + stroke * 0.5) {
        const ex = px / 0.48;
        const ey = py;
        const ed = Math.hypot(ex, ey);
        const approxStroke = stroke * 0.72 * Math.hypot((ex / (ed || 1)) / 0.48, ey / (ed || 1));
        const merAlpha = 1 - smoothstep(approxStroke * 0.5 - aa, approxStroke * 0.5 + aa, Math.abs(ed - r));
        col = blend(col, CREAM, merAlpha * inGlobe * 0.92);

        // Two subtle latitude lines (equator + upper/lower)
        const latWidth = stroke * 0.62;
        const eq = 1 - smoothstep(latWidth * 0.5 - aa, latWidth * 0.5 + aa, Math.abs(py));
        col = blend(col, CREAM, eq * inGlobe * 0.9);

        // Two horizontal timeline arcs subtly representing cross-zone meeting
        for (const offsetY of [-r * 0.48, r * 0.48]) {
          const ly = 1 - smoothstep(latWidth * 0.42 - aa, latWidth * 0.42 + aa, Math.abs(py - offsetY));
          col = blend(col, CREAM, ly * inGlobe * 0.52);
        }

        // Golden meeting overlap pill centered at the intersection
        const dotDist = Math.hypot(px - n * 0.02, py);
        const dotR = n * 0.056;
        const dotAlpha = 1 - smoothstep(dotR - aa, dotR + aa, dotDist);
        col = blend(col, GOLD, dotAlpha);
      }

      data.writeUIntBE(col, rowStart + 1 + x * 3, 3);
    }
  }

  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([number(n), number(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
console.log('Generated icons/app-180.png, app-192.png, app-512.png');
