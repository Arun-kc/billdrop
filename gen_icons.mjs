// Pure Node.js PNG icon generator — zero external dependencies.
// Uses Node's built-in `zlib` to compress pixel data and writes a valid PNG file.
// Generates a solid purple square with "BS" text approximated as 5×7 dot-matrix.

import { writeFileSync } from 'fs';
import zlib from 'zlib';

// ─── Minimal PNG encoder ──────────────────────────────────────────────────────
function crc32(buf) {
  const table = new Uint32Array(256).map((_, n) => {
    for (let k = 0; k < 8; k++) n = (n & 1) ? (0xEDB88320 ^ (n >>> 1)) : (n >>> 1);
    return n;
  });
  let crc = 0xFFFFFFFF;
  for (const b of buf) crc = table[(crc ^ b) & 0xFF] ^ (crc >>> 8);
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function chunk(type, data) {
  const t = Buffer.from(type);
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([t, data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, c]);
}

function makePNG(size, r, g, b) {
  // RGBA pixels — flat purple background
  const pixels = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    pixels[i * 4]     = r;
    pixels[i * 4 + 1] = g;
    pixels[i * 4 + 2] = b;
    pixels[i * 4 + 3] = 255;
  }

  // Draw "BS" using a simple 5×7 pixel font (scaled to icon size)
  const scale = Math.max(1, Math.floor(size / 48));
  const fontW = 5 * scale, fontH = 7 * scale;
  const gap = scale;

  // B: 5×7 pixel pattern
  const B = [
    [1,1,1,1,0],
    [1,0,0,0,1],
    [1,0,0,0,1],
    [1,1,1,1,0],
    [1,0,0,0,1],
    [1,0,0,0,1],
    [1,1,1,1,0],
  ];
  const S = [
    [0,1,1,1,1],
    [1,0,0,0,0],
    [1,0,0,0,0],
    [0,1,1,1,0],
    [0,0,0,0,1],
    [0,0,0,0,1],
    [1,1,1,1,0],
  ];

  const totalW = fontW + gap + fontW;
  const startX = Math.floor((size - totalW) / 2);
  const startY = Math.floor((size - fontH) / 2);

  const drawLetter = (letter, ox) => {
    for (let row = 0; row < 7; row++) {
      for (let col = 0; col < 5; col++) {
        if (!letter[row][col]) continue;
        for (let sy = 0; sy < scale; sy++) {
          for (let sx = 0; sx < scale; sx++) {
            const px = ox + col * scale + sx;
            const py = startY + row * scale + sy;
            if (px >= size || py >= size) continue;
            const idx = (py * size + px) * 4;
            pixels[idx] = 255; pixels[idx+1] = 255; pixels[idx+2] = 255;
          }
        }
      }
    }
  };

  drawLetter(B, startX);
  drawLetter(S, startX + fontW + gap);

  // Build PNG scanlines: each row prefixed with filter byte 0
  const scanlines = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y++) {
    scanlines[y * (size * 4 + 1)] = 0; // filter type None
    pixels.copy(scanlines, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  }

  const compressed = zlib.deflateSync(scanlines, { level: 9 });

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;  // bit depth
  ihdr[9] = 2;  // color type RGB... wait we have RGBA so 6
  ihdr[9] = 6;
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', compressed),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Purple: #7f5af0 = rgb(127, 90, 240)
writeFileSync('public/pwa-192.png',       makePNG(192, 127, 90, 240));
writeFileSync('public/pwa-512.png',       makePNG(512, 127, 90, 240));
writeFileSync('public/apple-touch-icon.png', makePNG(180, 127, 90, 240));
console.log('✅ Icons generated: public/pwa-192.png, public/pwa-512.png, public/apple-touch-icon.png');
