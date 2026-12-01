// Generates the PWA icons (SVG + PNG) with zero dependencies.
// Run: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
mkdirSync(out, { recursive: true });

const C1 = [0x22, 0x24, 0x2a]; // frame (top-left)
const C2 = [0x12, 0x12, 0x12]; // frame
// Glyph: three ascending rounded bars, in a 512 grid.
const BARS = [
  { x: 136, w: 64, top: 256, op: 0.72, rgb: [0x8e, 0xb5, 0xff] },
  { x: 224, w: 64, top: 186, op: 0.86, rgb: [0x8e, 0xb5, 0xff] },
  { x: 312, w: 64, top: 116, op: 1, rgb: [0x1f, 0x6b, 0xff] },
];
const BOTTOM = 376;

function svg({ maskable = false } = {}) {
  const s = maskable ? 0.72 : 1;
  const t = (256 * (1 - s)).toFixed(1);
  const bars = BARS.map(
    (b) => `<rect x="${b.x}" y="${b.top}" width="${b.w}" height="${BOTTOM - b.top}" rx="32" fill="rgb(${b.rgb.join(",")})" fill-opacity="${b.op}"/>`,
  ).join('');
  const bg = maskable ? `<rect width="512" height="512" fill="url(#g)"/>` : `<rect width="512" height="512" rx="116" fill="url(#g)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#22242a"/><stop offset="1" stop-color="#121212"/></linearGradient></defs>${bg}<g transform="translate(${t} ${t}) scale(${s})">${bars}</g></svg>`;
}

// --- tiny rasterizer -------------------------------------------------------
function sdRoundRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2, cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}
const cov = (d, aa) => Math.min(1, Math.max(0, 0.5 - d / aa));

function raster(size, { maskable = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  const k = 512 / size; // units per pixel
  const s = maskable ? 0.72 : 1;
  const t = 256 * (1 - s);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const X = (i + 0.5) * k, Y = (j + 0.5) * k;
      const g = Math.min(1, Math.max(0, (X + Y) / 1024));
      let r = C1[0] + (C2[0] - C1[0]) * g, gg = C1[1] + (C2[1] - C1[1]) * g, b = C1[2] + (C2[2] - C1[2]) * g;
      const a = maskable ? 1 : cov(sdRoundRect(X, Y, 0, 0, 512, 512, 116), k);
      // glyph in local coords
      const lx = (X - t) / s, ly = (Y - t) / s;
      for (const bar of BARS) {
        const c = cov(sdRoundRect(lx, ly, bar.x, bar.top, bar.w, BOTTOM - bar.top, 32), k / s) * bar.op;
        r += (bar.rgb[0] - r) * c; gg += (bar.rgb[1] - gg) * c; b += (bar.rgb[2] - b) * c;
      }
      const o = (j * size + i) * 4;
      px[o] = Math.round(r); px[o + 1] = Math.round(gg); px[o + 2] = Math.round(b); px[o + 3] = Math.round(a * 255);
    }
  }
  return png(size, size, px);
}

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

writeFileSync(join(out, 'icon.svg'), svg());
writeFileSync(join(out, 'favicon.svg'), svg());
writeFileSync(join(out, 'maskable.svg'), svg({ maskable: true }));
writeFileSync(join(out, 'pwa-192x192.png'), raster(192));
writeFileSync(join(out, 'pwa-512x512.png'), raster(512));
writeFileSync(join(out, 'maskable-512x512.png'), raster(512, { maskable: true }));
writeFileSync(join(out, 'apple-touch-icon.png'), raster(180, { maskable: true }));
console.log('Icons written to', out);
