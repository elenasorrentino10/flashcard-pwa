// Genera le icone PNG (192, 512 e build/icon.png per l'installer) senza librerie esterne.
// Disegno: quadrato teal con due carte, una arancione dietro e una bianca davanti.
// Uso: node scripts/make-icons.mjs
import { deflateSync } from "node:zlib";
import { writeFileSync, mkdirSync } from "node:fs";

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (const b of buf) {
    c = (crc ^ b) & 0xff;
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
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x / size, y / size);
      raw.set([r, g, b, a], y * (size * 4 + 1) + 1 + x * 4);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}
// Rettangolo arrotondato in coordinate 0..1
function inRound(x, y, x0, y0, x1, y1, r) {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r);
  const cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}
const TEAL = [47, 143, 157, 255], ORANGE = [224, 112, 58, 255], WHITE = [255, 255, 255, 255], LINE = [47, 143, 157, 255];
function pixel(x, y) {
  // Il quadrato riempie tutto (icona "maskable": i bordi possono essere tagliati).
  let c = TEAL;
  if (inRound(x, y, 0.30, 0.22, 0.80, 0.66, 0.05)) c = ORANGE;
  if (inRound(x, y, 0.20, 0.34, 0.70, 0.78, 0.05)) {
    c = WHITE;
    if (y > 0.50 && y < 0.53 && x > 0.29 && x < 0.61) c = LINE;
    if (y > 0.59 && y < 0.62 && x > 0.29 && x < 0.52) c = LINE;
  }
  return c;
}
mkdirSync("src/icons", { recursive: true });
mkdirSync("build", { recursive: true });
writeFileSync("src/icons/icon-192.png", png(192, pixel));
writeFileSync("src/icons/icon-512.png", png(512, pixel));
writeFileSync("build/icon.png", png(512, pixel));
console.log("Icone create: src/icons/icon-192.png, src/icons/icon-512.png, build/icon.png");
