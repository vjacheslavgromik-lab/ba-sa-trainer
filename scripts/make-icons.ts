// Строит значки приложения (PNG и SVG) из одной геометрии: стрелка «BA → SA» на синем фоне.
// Запуск: npx tsx scripts/make-icons.ts. Результат лежит в public/ и хранится в репозитории.
import { mkdirSync, writeFileSync } from "node:fs";
import { deflateSync, crc32 } from "node:zlib";

const BG = [0x1d, 0x4e, 0xd8] as const; // --accent-primary
const FG = [0xff, 0xff, 0xff] as const;

type Pt = [number, number];
// Стрелка в единичных координатах: стержень и наконечник.
const SHAFT: Pt[] = [[0.22, 0.44], [0.58, 0.44], [0.58, 0.56], [0.22, 0.56]];
const HEAD: Pt[] = [[0.55, 0.3], [0.78, 0.5], [0.55, 0.7]];

function inPolygon(x: number, y: number, poly: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i];
    const [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function inRoundedSquare(x: number, y: number, r: number): boolean {
  const cx = Math.min(Math.max(x, r), 1 - r);
  const cy = Math.min(Math.max(y, r), 1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

interface Style {
  /** Радиус скругления фона (0 — фон на весь квадрат, для maskable и iOS). */
  radius: number;
  /** Масштаб стрелки: у maskable она должна лежать в безопасной зоне (80%). */
  scale: number;
}

function png(size: number, style: Style): Buffer {
  const SS = 4;
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let py = 0; py < size; py++) {
    raw[py * (size * 4 + 1)] = 0;
    for (let px = 0; px < size; px++) {
      let bg = 0;
      let fg = 0;
      for (let sy = 0; sy < SS; sy++) {
        for (let sx = 0; sx < SS; sx++) {
          const x = (px + (sx + 0.5) / SS) / size;
          const y = (py + (sy + 0.5) / SS) / size;
          if (style.radius === 0 || inRoundedSquare(x, y, style.radius)) bg++;
          const ax = (x - 0.5) / style.scale + 0.5;
          const ay = (y - 0.5) / style.scale + 0.5;
          if (inPolygon(ax, ay, SHAFT) || inPolygon(ax, ay, HEAD)) fg++;
        }
      }
      const total = SS * SS;
      const a = bg / total;
      const f = Math.min(fg, bg) / Math.max(bg, 1);
      const o = py * (size * 4 + 1) + 1 + px * 4;
      for (let c = 0; c < 3; c++) raw[o + c] = Math.round(BG[c] * (1 - f) + FG[c] * f);
      raw[o + 3] = Math.round(a * 255);
    }
  }
  const chunk = (type: string, data: Buffer) => {
    const t = Buffer.from(type, "ascii");
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const crc = Buffer.alloc(4);
    crc.writeUInt32BE(crc32(Buffer.concat([t, data])) >>> 0);
    return Buffer.concat([len, t, data, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // 8 бит на канал
  ihdr[9] = 6; // RGBA
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw, { level: 9 })), chunk("IEND", Buffer.alloc(0))]);
}

const pts = (p: Pt[], s = 1) => p.map(([x, y]) => `${((x - 0.5) * s + 0.5) * 100},${((y - 0.5) * s + 0.5) * 100}`).join(" ");
function svg(radius: number, scale: number): string {
  const hex = "#" + BG.map((v) => v.toString(16).padStart(2, "0")).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100" role="img" aria-label="BA → System Analyst">` +
    `<rect width="100" height="100" rx="${radius * 100}" fill="${hex}"/>` +
    `<polygon points="${pts(SHAFT, scale)}" fill="#fff"/><polygon points="${pts(HEAD, scale)}" fill="#fff"/></svg>\n`
  );
}

mkdirSync("public/icons", { recursive: true });
const any: Style = { radius: 0.22, scale: 1 };
const full: Style = { radius: 0, scale: 0.8 };
writeFileSync("public/icons/icon-192.png", png(192, any));
writeFileSync("public/icons/icon-512.png", png(512, any));
writeFileSync("public/icons/icon-maskable-512.png", png(512, full));
writeFileSync("public/icons/apple-touch-icon.png", png(180, full));
writeFileSync("public/favicon.svg", svg(0.22, 1));
console.log("значки созданы в public/icons и public/favicon.svg");
