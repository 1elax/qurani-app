/* The opening still: a pointed arch cut in a stone wall, and the courtyard
   of the Sacred Mosque seen through it at first light. Portrait, because
   it is set in the hero, where the frame is taller than it is wide. */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "art");
const W = 1200;
const H = 1600;

const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

function archPath({ x, y, w, h, rise }) {
  const spring = y + h - (typeof rise === "number" ? rise : w * 0.95);
  const r = (spring - y).toFixed(1);
  const hx = (x + w / 2).toFixed(1);
  return `M${x},${y + h} L${x},${spring} C${x},${spring - r * 0.55} ${(x + w * 0.34).toFixed(1)},${y} ${hx},${y} C${(x + w * 0.66).toFixed(1)},${y} ${x + w},${spring - r * 0.55} ${x + w},${spring} L${x + w},${y + h} Z`;
}

function lamps({ cx, cy, rx, ry, n = 16, size = 1 }) {
  let s = "";
  for (let i = 0; i < n; i += 1) {
    const a = Math.PI * (0.12 + 0.76 * (i / (n - 1)));
    const x = cx - Math.cos(a) * rx;
    const y = cy - Math.sin(a) * ry;
    s += `<line x1="${x.toFixed(0)}" y1="${(y - 90 * size).toFixed(0)}" x2="${x.toFixed(0)}" y2="${y.toFixed(0)}" stroke="#33291f" stroke-width="2"/>`;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${26 * size}" fill="${rgba([255, 231, 186], 0.22)}"/>`;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${7 * size}" fill="#ffe9c4"/>`;
  }
  return s;
}

function kaaba({ cx, base, s = 1 }) {
  const w = 300 * s;
  const h = 270 * s;
  return [
    `<rect x="${cx - w / 2 - 190 * s}" y="${base - 4 * s}" width="${w + 380 * s}" height="${14 * s}" fill="#4a3d2e"/>`,
    `<rect x="${cx - w / 2}" y="${base - h}" width="${w}" height="${h}" fill="#151109"/>`,
    `<rect x="${cx - w / 2 - 8 * s}" y="${base - h - 26 * s}" width="${w + 16 * s}" height="${30 * s}" fill="#221a13"/>`,
    `<rect x="${cx - w / 2 + 14 * s}" y="${base - h - 19 * s}" width="${w - 28 * s}" height="${10 * s}" fill="#cdb488" opacity="0.6"/>`,
    `<rect x="${cx - w / 2 - 3 * s}" y="${base - h * 0.62}" width="${w + 6 * s}" height="${12 * s}" fill="#cdb488" opacity="0.8"/>`,
    `<rect x="${cx - 58 * s}" y="${base - 155 * s}" width="${116 * s}" height="${155 * s}" fill="#2c241b"/>`,
    `<rect x="${cx - 46 * s}" y="${base - 145 * s}" width="${92 * s}" height="${118 * s}" fill="#0d0a07"/>`,
    `<rect x="${cx - w * 0.28}" y="${base - h * 0.28}" width="${w * 0.56}" height="${7 * s}" fill="#cdb488" opacity="0.45"/>`,
  ].join("");
}

const rnd = seeded(77);
const opening = archPath({ x: 96, y: 120, w: 1008, h: 1440, rise: 980 });

const stone = [];
for (let y = -40; y < H + 40; y += 44) {
  for (let x = -92; x < W + 92; x += 96) {
    stone.push(`<rect x="${x + (y % 88 ? 48 : 0)}" y="${y}" width="95" height="43" fill="${rgba([84, 70, 52], 0.08 + rnd() * 0.24)}"/>`);
  }
}

const clouds = [];
for (let i = 0; i < 16; i += 1) {
  const x = rnd() * W;
  const y = 220 + rnd() * 640;
  const w = 220 + rnd() * 520;
  const h = 18 + rnd() * 44;
  clouds.push(`<ellipse cx="${x | 0}" cy="${y | 0}" rx="${w | 0}" ry="${h | 0}" fill="${rgba([255, 240, 210], 0.05 + rnd() * 0.1)}"/>`);
}

const svg =
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<defs>` +
  `<clipPath id="opening"><path d="${opening}"/></clipPath>` +
  `</defs>` +
  `<g>` +
  /* the wall, and the light falling across it */
  `<rect width="${W}" height="${H}" fill="#4a3d2e"/>` +
  stone.join("") +
  `<ellipse cx="520" cy="180" rx="820" ry="460" fill="${rgba([255, 236, 202], 0.3)}"/>` +
  /* the courtyard, seen through the arch */
  `<g clip-path="url(#opening)">` +
  `<rect width="${W}" height="${H}" fill="#6d5b46"/>` +
  clouds.join("") +
  `<circle cx="880" cy="560" r="420" fill="${rgba([255, 240, 208], 0.22)}"/>` +
  `<rect y="980" width="${W}" height="${H - 980}" fill="#6d5b45"/>` +
  `<ellipse cx="600" cy="984" rx="620" ry="60" fill="${rgba([226, 199, 158], 0.75)}"/>` +
  lamps({ cx: 600, cy: 440, rx: 520, ry: 250, n: 14, size: 1.15 }) +
  kaaba({ cx: 600, base: 1150, s: 1.55 }) +
  `<rect y="1190" width="${W}" height="${H - 1190}" fill="#2a231a"/>` +
  `<ellipse cx="600" cy="1192" rx="560" ry="40" fill="${rgba([94, 78, 58], 0.6)}"/>` +
  `</g>` +
  /* the reveal of the arch: a lit face, then a shadowed edge */
  `<path d="${opening}" fill="none" stroke="#d9c3a0" stroke-width="14" opacity="0.5"/>` +
  `<path d="${archPath({ x: 130, y: 154, w: 940, h: 1370, rise: 916 })}" fill="none" stroke="#6a5943" stroke-width="10" opacity="0.55"/>` +
  `<rect y="1480" width="${W}" height="${H - 1480}" fill="#1c1711" opacity="0.55"/>` +
  `</g>` +
  `</svg>`;

await mkdir(OUT, { recursive: true });
await writeFile(join(OUT, "harem-arch.svg"), svg);
console.log("harem-arch.svg", svg.length, "bytes");
