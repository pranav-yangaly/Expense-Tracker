// Generates the PWA icons (SVG + PNG) with zero dependencies.
// Run: npm run icons
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
mkdirSync(out, { recursive: true });

// Palette inspired by the uploaded finance collage, elevated for Spendly's dark squircle badge.
const BG_TOP = [0x1c, 0x22, 0x33];
const BG_BOT = [0x0d, 0x10, 0x18];

// Smooth cubic bezier sampling for the '$' S-curve in a 512x512 design space.
function sampleCubic(p0, p1, p2, p3, steps = 18) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const u = 1 - t;
    const x = u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0];
    const y = u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1];
    pts.push([x, y]);
  }
  return pts;
}

// Shared geometry (512x512 coordinate space)
const CALC = { x: 96, y: 86, w: 132, h: 162, r: 22 };
const CALC_SCREEN = { x: 114, y: 106, w: 96, h: 36, r: 10 };
const CALC_KEYS = [
  { x: 116, y: 158, w: 40, h: 16, r: 8 },
  { x: 168, y: 158, w: 40, h: 16, r: 8 },
  { x: 116, y: 186, w: 40, h: 16, r: 8 },
  { x: 168, y: 186, w: 40, h: 16, r: 8 },
  { x: 116, y: 214, w: 40, h: 16, r: 8 },
  { x: 168, y: 214, w: 40, h: 16, r: 8 },
];

const CLOCK = { cx: 356, cy: 150, r: 66 };
const CLOCK_HAND1 = [356, 150, 336, 118, 8];
const CLOCK_HAND2 = [356, 150, 392, 134, 8];

const BARS = [
  { x: 204, y: 256, w: 46, h: 108, r: 14, cTop: [0xfd, 0xba, 0x74], cBot: [0xf9, 0x73, 0x16] },
  { x: 262, y: 216, w: 46, h: 148, r: 14, cTop: [0xfb, 0x92, 0x3c], cBot: [0xea, 0x58, 0x0c] },
  { x: 320, y: 176, w: 46, h: 188, r: 14, cTop: [0xfb, 0x92, 0x3c], cBot: [0xd9, 0x48, 0x0f] },
];

const BILL_BACK = { x: 108, y: 306, w: 164, h: 96, r: 16 };
const BILL_FRONT = { x: 86, y: 328, w: 164, h: 96, r: 16 };
const BILL_INNER = { x: 102, y: 344, w: 132, h: 64, r: 10 };
const BILL_DOT = { cx: 168, cy: 376, r: 13 };

const LENS = { cx: 332, cy: 336, rOuter: 66, rInner: 54 };
const HANDLE = [376, 380, 424, 428, 16];

// '$' S-curve inside lens (centered around 332, 336)
const DOLLAR_S_PTS = [
  ...sampleCubic([351, 314], [344, 304], [312, 304], [312, 321], 14),
  ...sampleCubic([312, 321], [312, 337], [352, 334], [352, 352], 14),
  ...sampleCubic([352, 352], [352, 369], [318, 370], [311, 358], 14),
];

function svg({ maskable = false } = {}) {
  const s = maskable ? 0.72 : 0.94;
  const t = (256 * (1 - s)).toFixed(1);
  const bg = maskable
    ? `<rect width="512" height="512" fill="url(#bg)"/>`
    : `<rect width="512" height="512" rx="116" fill="url(#bg)"/>`;
  const rim = maskable
    ? ''
    : `<rect x="2" y="2" width="508" height="508" rx="114" fill="none" stroke="url(#rim)" stroke-width="2.5"/>`;

  const keysSvg = CALC_KEYS.map(
    (k) => `<rect x="${k.x}" y="${k.y}" width="${k.w}" height="${k.h}" rx="${k.r}" fill="#ffffff" fill-opacity="0.92"/>`,
  ).join('');

  const barsSvg = BARS.map(
    (b, idx) =>
      `<rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="${b.r}" fill="url(#bar${idx})"/>`,
  ).join('');

  const sPathD =
    `M ${DOLLAR_S_PTS[0][0].toFixed(1)} ${DOLLAR_S_PTS[0][1].toFixed(1)} ` +
    DOLLAR_S_PTS.slice(1)
      .map((p) => `L ${p[0].toFixed(1)} ${p[1].toFixed(1)}`)
      .join(' ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#1c2233"/>
      <stop offset="1" stop-color="#0d1018"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.52" cy="0.52" r="0.52">
      <stop offset="0" stop-color="#2dd4bf" stop-opacity="0.22"/>
      <stop offset="0.55" stop-color="#3b82f6" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#0d1018" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffffff" stop-opacity="0.28"/>
      <stop offset="0.5" stop-color="#ffffff" stop-opacity="0.06"/>
      <stop offset="1" stop-color="#ffffff" stop-opacity="0.14"/>
    </linearGradient>
    <linearGradient id="calcG" x1="0" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#fde047"/>
      <stop offset="1" stop-color="#eab308"/>
    </linearGradient>
    <linearGradient id="tealG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5eead4"/>
      <stop offset="1" stop-color="#14b8a6"/>
    </linearGradient>
    <linearGradient id="billBackG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#14b8a6"/>
      <stop offset="1" stop-color="#0f766e"/>
    </linearGradient>
    <linearGradient id="billFrontG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#5eead4"/>
      <stop offset="1" stop-color="#0d9488"/>
    </linearGradient>
    <linearGradient id="bar0" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fdba74"/>
      <stop offset="1" stop-color="#f97316"/>
    </linearGradient>
    <linearGradient id="bar1" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fb923c"/>
      <stop offset="1" stop-color="#ea580c"/>
    </linearGradient>
    <linearGradient id="bar2" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fb923c"/>
      <stop offset="1" stop-color="#d9480f"/>
    </linearGradient>
    <linearGradient id="coinG" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fef08a"/>
      <stop offset="0.45" stop-color="#facc15"/>
      <stop offset="1" stop-color="#d97706"/>
    </linearGradient>
  </defs>
  ${bg}
  <rect width="512" height="512" rx="${maskable ? 0 : 116}" fill="url(#glow)"/>
  ${rim}
  <g transform="translate(${t} ${t}) scale(${s})">
    <!-- Calculator -->
    <rect x="${CALC.x}" y="${CALC.y}" width="${CALC.w}" height="${CALC.h}" rx="${CALC.r}" fill="url(#calcG)"/>
    <rect x="${CALC_SCREEN.x}" y="${CALC_SCREEN.y}" width="${CALC_SCREEN.w}" height="${CALC_SCREEN.h}" rx="${CALC_SCREEN.r}" fill="#fefce8" fill-opacity="0.95"/>
    ${keysSvg}

    <!-- Recurring Clock -->
    <circle cx="${CLOCK.cx}" cy="${CLOCK.cy}" r="${CLOCK.r}" fill="url(#tealG)"/>
    <circle cx="${CLOCK.cx}" cy="${CLOCK.cy}" r="${CLOCK.r - 8}" fill="none" stroke="#ffffff" stroke-opacity="0.22" stroke-width="3"/>
    <line x1="${CLOCK_HAND1[0]}" y1="${CLOCK_HAND1[1]}" x2="${CLOCK_HAND1[2]}" y2="${CLOCK_HAND1[3]}" stroke="#ffffff" stroke-width="${CLOCK_HAND1[4]}" stroke-linecap="round"/>
    <line x1="${CLOCK_HAND2[0]}" y1="${CLOCK_HAND2[1]}" x2="${CLOCK_HAND2[2]}" y2="${CLOCK_HAND2[3]}" stroke="#ffffff" stroke-width="${CLOCK_HAND2[4]}" stroke-linecap="round"/>
    <circle cx="${CLOCK.cx}" cy="${CLOCK.cy}" r="6" fill="#ffffff"/>

    <!-- Ascending Analytics Bars -->
    ${barsSvg}

    <!-- Stacked Banknotes -->
    <rect x="${BILL_BACK.x}" y="${BILL_BACK.y}" width="${BILL_BACK.w}" height="${BILL_BACK.h}" rx="${BILL_BACK.r}" fill="url(#billBackG)"/>
    <rect x="${BILL_FRONT.x}" y="${BILL_FRONT.y}" width="${BILL_FRONT.w}" height="${BILL_FRONT.h}" rx="${BILL_FRONT.r}" fill="url(#billFrontG)"/>
    <rect x="${BILL_INNER.x}" y="${BILL_INNER.y}" width="${BILL_INNER.w}" height="${BILL_INNER.h}" rx="${BILL_INNER.r}" fill="none" stroke="#ffffff" stroke-opacity="0.88" stroke-width="8"/>
    <circle cx="${BILL_DOT.cx}" cy="${BILL_DOT.cy}" r="${BILL_DOT.r}" fill="#ffffff" fill-opacity="0.95"/>

    <!-- Magnifying Glass + Golden Dollar Coin -->
    <line x1="${HANDLE[0]}" y1="${HANDLE[1]}" x2="${HANDLE[2]}" y2="${HANDLE[3]}" stroke="#14b8a6" stroke-width="${HANDLE[4] * 2}" stroke-linecap="round"/>
    <circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.rOuter + 4}" fill="#0d1018" fill-opacity="0.45"/>
    <circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.rOuter}" fill="#f8fafc"/>
    <circle cx="${LENS.cx}" cy="${LENS.cy}" r="${LENS.rInner}" fill="url(#coinG)"/>
    <ellipse cx="${LENS.cx - 16}" cy="${LENS.cy - 24}" rx="24" ry="11" transform="rotate(-28 ${LENS.cx - 16} ${LENS.cy - 24})" fill="#ffffff" fill-opacity="0.28"/>
    <line x1="${LENS.cx}" y1="${LENS.cy - 36}" x2="${LENS.cx}" y2="${LENS.cy + 36}" stroke="#ffffff" stroke-width="8.5" stroke-linecap="round"/>
    <path d="${sPathD}" fill="none" stroke="#ffffff" stroke-width="8.5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
</svg>`;
}

// --- SDF Anti-Aliased Rasterizer -------------------------------------------
function sdRoundRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdCircle(px, py, cx, cy, r) {
  return Math.hypot(px - cx, py - cy) - r;
}

function sdSegment(px, py, ax, ay, bx, by, radius) {
  const pax = px - ax, pay = py - ay;
  const bax = bx - ax, bay = by - ay;
  const denom = bax * bax + bay * bay || 1;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h) - radius;
}

function sdPolyline(px, py, pts, radius) {
  let d = 1e9;
  for (let i = 0; i < pts.length - 1; i++) {
    const seg = sdSegment(px, py, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], radius);
    if (seg < d) d = seg;
  }
  return d;
}

const cov = (d, aa) => Math.min(1, Math.max(0, 0.5 - d / aa));
const mix = (a, b, t) => a + (b - a) * t;
const mixRgb = (c1, c2, t) => [mix(c1[0], c2[0], t), mix(c1[1], c2[1], t), mix(c1[2], c2[2], t)];

function blend(dst, col, alpha) {
  if (alpha <= 0) return;
  dst[0] += (col[0] - dst[0]) * alpha;
  dst[1] += (col[1] - dst[1]) * alpha;
  dst[2] += (col[2] - dst[2]) * alpha;
}

function raster(size, { maskable = false } = {}) {
  const px = Buffer.alloc(size * size * 4);
  const k = 512 / size;
  const s = maskable ? 0.72 : 0.94;
  const t = 256 * (1 - s);
  const aaLocal = k / s;

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const X = (i + 0.5) * k;
      const Y = (j + 0.5) * k;

      // Squircle backdrop + diagonal gradient + soft ambient center glow
      const g = Math.min(1, Math.max(0, (X + Y) / 1024));
      const pxRgb = mixRgb(BG_TOP, BG_BOT, g);

      const glowDist = Math.hypot((X - 266) / 266, (Y - 266) / 266);
      const glowA = Math.max(0, 1 - glowDist);
      blend(pxRgb, [0x2d, 0xd4, 0xbf], glowA * glowA * 0.2);

      const dOuter = sdRoundRect(X, Y, 0, 0, 512, 512, 116);
      const a = maskable ? 1 : cov(dOuter, k);

      if (!maskable && dOuter > -4 && dOuter < 1) {
        const rimAlpha = cov(Math.abs(dOuter + 1.5) - 1, k) * (0.28 - 0.16 * (Y / 512));
        blend(pxRgb, [255, 255, 255], Math.max(0, rimAlpha));
      }

      // Local coordinates for the logo composition
      const lx = (X - t) / s;
      const ly = (Y - t) / s;

      // 1. Calculator
      const cCalc = cov(sdRoundRect(lx, ly, CALC.x, CALC.y, CALC.w, CALC.h, CALC.r), aaLocal);
      if (cCalc > 0) {
        const gt = Math.min(1, Math.max(0, ((lx - CALC.x) * 0.6 + (ly - CALC.y)) / (CALC.w + CALC.h)));
        blend(pxRgb, mixRgb([0xfd, 0xe0, 0x47], [0xea, 0xb3, 0x08], gt), cCalc);
      }
      const cScr = cov(sdRoundRect(lx, ly, CALC_SCREEN.x, CALC_SCREEN.y, CALC_SCREEN.w, CALC_SCREEN.h, CALC_SCREEN.r), aaLocal);
      blend(pxRgb, [0xfe, 0xfc, 0xe8], cScr * 0.95);
      for (const key of CALC_KEYS) {
        const cKey = cov(sdRoundRect(lx, ly, key.x, key.y, key.w, key.h, key.r), aaLocal);
        blend(pxRgb, [255, 255, 255], cKey * 0.92);
      }

      // 2. Clock
      const dClock = sdCircle(lx, ly, CLOCK.cx, CLOCK.cy, CLOCK.r);
      const cClock = cov(dClock, aaLocal);
      if (cClock > 0) {
        const gt = Math.min(1, Math.max(0, (lx - (CLOCK.cx - CLOCK.r) + (ly - (CLOCK.cy - CLOCK.r))) / (CLOCK.r * 4)));
        blend(pxRgb, mixRgb([0x5e, 0xea, 0xd4], [0x14, 0xb8, 0xa6], gt), cClock);
      }
      const cRing = cov(Math.abs(dClock + 8) - 1.5, aaLocal);
      blend(pxRgb, [255, 255, 255], cRing * 0.22);
      const dHands = Math.min(
        sdSegment(lx, ly, CLOCK_HAND1[0], CLOCK_HAND1[1], CLOCK_HAND1[2], CLOCK_HAND1[3], CLOCK_HAND1[4] / 2),
        sdSegment(lx, ly, CLOCK_HAND2[0], CLOCK_HAND2[1], CLOCK_HAND2[2], CLOCK_HAND2[3], CLOCK_HAND2[4] / 2),
        sdCircle(lx, ly, CLOCK.cx, CLOCK.cy, 6),
      );
      blend(pxRgb, [255, 255, 255], cov(dHands, aaLocal));

      // 3. Ascending Analytics Bars
      for (const b of BARS) {
        const cb = cov(sdRoundRect(lx, ly, b.x, b.y, b.w, b.h, b.r), aaLocal);
        if (cb > 0) {
          const gt = Math.min(1, Math.max(0, (ly - b.y) / b.h));
          blend(pxRgb, mixRgb(b.cTop, b.cBot, gt), cb);
        }
      }

      // 4. Stacked Banknotes
      const cBillBack = cov(sdRoundRect(lx, ly, BILL_BACK.x, BILL_BACK.y, BILL_BACK.w, BILL_BACK.h, BILL_BACK.r), aaLocal);
      if (cBillBack > 0) {
        const gt = Math.min(1, Math.max(0, (lx - BILL_BACK.x) / BILL_BACK.w));
        blend(pxRgb, mixRgb([0x14, 0xb8, 0xa6], [0x0f, 0x76, 0x6e], gt), cBillBack);
      }
      const cBillFront = cov(sdRoundRect(lx, ly, BILL_FRONT.x, BILL_FRONT.y, BILL_FRONT.w, BILL_FRONT.h, BILL_FRONT.r), aaLocal);
      if (cBillFront > 0) {
        const gt = Math.min(1, Math.max(0, (lx - BILL_FRONT.x + (ly - BILL_FRONT.y)) / (BILL_FRONT.w + BILL_FRONT.h)));
        blend(pxRgb, mixRgb([0x5e, 0xea, 0xd4], [0x0d, 0x94, 0x88], gt), cBillFront);
      }
      const dBillBorder = Math.abs(sdRoundRect(lx, ly, BILL_INNER.x, BILL_INNER.y, BILL_INNER.w, BILL_INNER.h, BILL_INNER.r)) - 4;
      blend(pxRgb, [255, 255, 255], cov(dBillBorder, aaLocal) * 0.88);
      blend(pxRgb, [255, 255, 255], cov(sdCircle(lx, ly, BILL_DOT.cx, BILL_DOT.cy, BILL_DOT.r), aaLocal) * 0.95);

      // 5. Magnifying Glass + Golden Dollar Coin
      const cHandle = cov(sdSegment(lx, ly, HANDLE[0], HANDLE[1], HANDLE[2], HANDLE[3], HANDLE[4]), aaLocal);
      blend(pxRgb, [0x14, 0xb8, 0xa6], cHandle);

      const dLensShadow = sdCircle(lx, ly, LENS.cx, LENS.cy, LENS.rOuter + 5);
      blend(pxRgb, [0x0d, 0x10, 0x18], cov(dLensShadow, aaLocal) * 0.45);

      const cOuter = cov(sdCircle(lx, ly, LENS.cx, LENS.cy, LENS.rOuter), aaLocal);
      blend(pxRgb, [0xf8, 0xfa, 0xfc], cOuter);

      const dCoin = sdCircle(lx, ly, LENS.cx, LENS.cy, LENS.rInner);
      const cCoin = cov(dCoin, aaLocal);
      if (cCoin > 0) {
        const gt = Math.min(1, Math.max(0, (lx - (LENS.cx - LENS.rInner) + (ly - (LENS.cy - LENS.rInner))) / (LENS.rInner * 4)));
        const coinCol = gt < 0.45 ? mixRgb([0xfe, 0xf0, 0x8a], [0xfa, 0xcc, 0x15], gt / 0.45) : mixRgb([0xfa, 0xcc, 0x15], [0xd9, 0x77, 0x06], (gt - 0.45) / 0.55);
        blend(pxRgb, coinCol, cCoin);
      }

      // Gloss highlight on top-left of coin
      const hx = lx - (LENS.cx - 16);
      const hy = ly - (LENS.cy - 24);
      const cos = Math.cos(28 * Math.PI / 180), sin = Math.sin(28 * Math.PI / 180);
      const rx = hx * cos - hy * sin, ry = hx * sin + hy * cos;
      const dSheen = (Math.hypot(rx / 24, ry / 11) - 1) * 11;
      blend(pxRgb, [255, 255, 255], Math.min(cCoin, cov(dSheen, aaLocal)) * 0.28);

      // '$' symbol
      const dBar = sdSegment(lx, ly, LENS.cx, LENS.cy - 36, LENS.cx, LENS.cy + 36, 4.25);
      const dS = sdPolyline(lx, ly, DOLLAR_S_PTS, 4.25);
      blend(pxRgb, [255, 255, 255], cov(Math.min(dBar, dS), aaLocal));

      const o = (j * size + i) * 4;
      px[o] = Math.round(pxRgb[0]);
      px[o + 1] = Math.round(pxRgb[1]);
      px[o + 2] = Math.round(pxRgb[2]);
      px[o + 3] = Math.round(a * 255);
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
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(w, h, rgba) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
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
