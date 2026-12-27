/* Renders the stills the page is built from: a warm, grainy world of arches,
   minarets and the Mash'ar al-Haram above Makkah. Drawn here rather than
   downloaded, so the site ships no third-party photographs. */
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "art");
const W = 2400;
const H = 1350;

const seeded = (seed) => () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296);
const parse = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const rgba = (c, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;

const wrap = (children) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">` +
  `<g>${children}</g>` +
  `</svg>`;

/* --- the sky: one flat colour, then soft patches of cloud --- */
function sky(rnd, { sun = [1750, 700], sunSize = 210, glow = 900, clouds = 18, warm = "#fff0d2" } = {}) {
  const s = [];
  s.push(`<rect width="${W}" height="${H}" fill="#6b5a46"/>`);
  for (let i = 0; i < clouds; i += 1) {
    const x = rnd() * W;
    const y = 120 + rnd() * 700;
    const w = 300 + rnd() * 760;
    const h = 22 + rnd() * 54;
    const a = 0.05 + rnd() * 0.11;
    s.push(`<ellipse cx="${x | 0}" cy="${y | 0}" rx="${w | 0}" ry="${h | 0}" fill="${rgba(parse(warm), a)}"/>`);
  }
  s.push(`<circle cx="${sun[0]}" cy="${sun[1]}" r="${glow}" fill="${rgba([255, 238, 205], 0.2)}"/>`);
  if (sunSize > 0) s.push(`<circle cx="${sun[0]}" cy="${sun[1]}" r="${sunSize}" fill="${rgba([255, 246, 226], 0.92)}"/>`);
  return s.join("");
}

function hill({ y, height = 60, fill = "#2a231b", seed = 3, rough = 0.3 }) {
  const rnd = seeded(seed);
  const pts = [];
  for (let x = -60; x <= W + 60; x += 70) {
    const n = Math.sin(x * 0.0019 + seed) * 0.55 + Math.sin(x * 0.0061 + seed * 2.3) * 0.3 + (rnd() - 0.5) * rough;
    pts.push(`${x | 0},${(y + n * height) | 0}`);
  }
  return `<path d="M${pts.join("L")}L${W + 60},${H}L-60,${H}Z" fill="${fill}"/>`;
}

/* --- the Mash'ar al-Haram: a clock tower, its wings, minarets, crescent --- */
function mashar({ x = 1500, base = 1000, k = 1, ink = "#1a1511", lit = "#efe3ca" }) {
  const p = [];
  const box = (bx, by, bw, bh, fill = ink) => `<rect x="${bx.toFixed(0)}" y="${by.toFixed(0)}" width="${bw.toFixed(0)}" height="${bh.toFixed(0)}" fill="${fill}"/>`;
  const rnd = seeded(11);
  const windows = (bx, by, bw, bh, step = 40, ww = 9, wh = 20) => {
    let s = "";
    for (let wy = by + 30; wy < by + bh - 24; wy += step) {
      for (let wx = bx + 20; wx < bx + bw - 22; wx += step * 0.82) {
        if (rnd() < 0.42) continue;
        s += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="${(ww * k).toFixed(1)}" height="${(wh * k).toFixed(1)}" fill="${rgba([239, 227, 202], 0.16 + rnd() * 0.3)}"/>`;
      }
    }
    return s;
  };
  const tx = x - 260 * k;
  p.push(box(tx, base - 780 * k, 320 * k, 780 * k));
  p.push(box(tx + 100 * k, base - 910 * k, 120 * k, 140 * k, "#221b14"));
  p.push(box(tx + 130 * k, base - 1030 * k, 60 * k, 130 * k));
  p.push(`<circle cx="${tx + 160 * k}" cy="${base - 700 * k}" r="${90 * k}" fill="${lit}"/>`);
  p.push(`<circle cx="${tx + 160 * k}" cy="${base - 700 * k}" r="${74 * k}" fill="none" stroke="#8a7150" stroke-width="3"/>`);
  for (let i = 0; i < 12; i += 1) {
    const a = (i / 12) * Math.PI * 2;
    p.push(`<circle cx="${(tx + 160 * k + Math.cos(a) * 60 * k).toFixed(1)}" cy="${(base - 700 * k + Math.sin(a) * 60 * k).toFixed(1)}" r="${2.4 * k}" fill="#6a563c"/>`);
  }
  p.push(`<line x1="${tx + 160 * k}" y1="${base - 700 * k}" x2="${tx + 200 * k}" y2="${base - 730 * k}" stroke="#54432e" stroke-width="${5 * k}"/>`);
  p.push(`<line x1="${tx + 160 * k}" y1="${base - 700 * k}" x2="${tx + 158 * k}" y2="${base - 764 * k}" stroke="#54432e" stroke-width="${4 * k}"/>`);
  p.push(windows(tx + 22, base - 570 * k, 276 * k, 540 * k, 46 * k, 12 * k, 32 * k));
  /* crescent */
  p.push(`<g transform="translate(${tx + 160 * k},${base - 1086 * k}) scale(${k})"><path d="M0,-34 a 34 34 0 1 0 4,4 a 24 24 0 1 0 -4,-4" fill="#d9c59c"/></g>`);
  /* the wings, each stepped like the photograph */
  const wings = [
    [-1000, 300, 470], [-700, 230, 610], [-410, 170, 760],
    [330, 200, 700], [560, 300, 560], [880, 220, 420],
  ];
  for (const [dx, w, h] of wings) {
    const bx = tx + dx * k;
    p.push(box(bx, base - h * k, w * k, h * k, "#241d17"));
    p.push(box(bx, base - h * k, w * k, 12 * k, "#2f261d"));
    p.push(windows(bx, base - h * k, w * k, h * k, 40 * k, 10 * k, 22 * k));
  }
  p.push(box(tx - 1060 * k, base - 300 * k, 2400 * k, 300 * k, "#2c241c"));
  p.push(windows(tx - 1040 * k, base - 290 * k, 2360 * k, 280 * k, 42 * k, 11 * k, 24 * k));
  /* minarets */
  for (const [mx, mh] of [[tx + 1200 * k, 470], [tx + 1330 * k, 380]]) {
    p.push(box(mx, base - mh * k, 48 * k, mh * k, "#221b15"));
    p.push(box(mx - 10 * k, base - (mh + 26) * k, 68 * k, 34 * k, "#221b15"));
    p.push(`<path d="M${mx + 24 * k},${base - (mh + 26) * k} l${-8 * k},${-30 * k} l${16 * k},0 z" fill="#221b15"/>`);
  }
  return p.join("");
}

/* A pointed arch: two curves meeting at a point, the way a mihrab is drawn. */
function arch({ x, y, w, h, fill = "none", stroke, sw = 6, opacity = 1, rise }) {
  const spring = y + h - (typeof rise === "number" ? rise : w * 0.85);
  /* every control point sits above its anchor, so the curve leaves the
     jamb vertical and turns only as it rises: no kink at the springing */
  const r = (spring - y).toFixed(1);
  const hx = (x + w / 2).toFixed(1);
  const d = `M${x},${y + h} L${x},${spring} C${x},${spring - r * 0.55} ${(x + w * 0.34).toFixed(1)},${y} ${hx},${y} C${(x + w * 0.66).toFixed(1)},${y} ${x + w},${spring - r * 0.55} ${x + w},${spring} L${x + w},${y + h} Z`;
  return `<path d="${d}" fill="${fill}"${stroke ? ` stroke="${stroke}" stroke-width="${sw}"` : ""} opacity="${opacity}"/>`;
}

function lamps({ cx, cy, rx, ry, n = 16, size = 1 }) {
  let s = "";
  for (let i = 0; i < n; i += 1) {
    const a = Math.PI * (0.12 + 0.76 * (i / (n - 1)));
    const x = cx - Math.cos(a) * rx;
    const y = cy - Math.sin(a) * ry;
    s += `<line x1="${x.toFixed(0)}" y1="${(y - 70 * size).toFixed(0)}" x2="${x.toFixed(0)}" y2="${y.toFixed(0)}" stroke="#33291f" stroke-width="2"/>`;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${24 * size}" fill="${rgba([255, 231, 186], 0.2)}"/>`;
    s += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${6 * size}" fill="#ffe9c4"/>`;
  }
  return s;
}

function kaaba({ cx = 1200, base = 1010, s = 1 }) {
  const w = 380 * s;
  const h = 340 * s;
  return [
    `<rect x="${cx - w / 2 - 150 * s}" y="${base - 6 * s}" width="${w + 300 * s}" height="${16 * s}" fill="#3a3126"/>`,
    `<rect x="${cx - w / 2}" y="${base - h}" width="${w}" height="${h}" fill="#14100c"/>`,
    `<rect x="${cx - w / 2 - 8 * s}" y="${base - h - 30 * s}" width="${w + 16 * s}" height="${34 * s}" fill="#1e1812"/>`,
    `<rect x="${cx - w / 2 + 16 * s}" y="${base - h - 22 * s}" width="${w - 32 * s}" height="${12 * s}" fill="#cdb488" opacity="0.6"/>`,
    `<rect x="${cx - w / 2 - 3 * s}" y="${base - h * 0.6}" width="${w + 6 * s}" height="${14 * s}" fill="#cdb488" opacity="0.8"/>`,
    `<rect x="${cx - 74 * s}" y="${base - 196 * s}" width="${148 * s}" height="${196 * s}" fill="#2c241b"/>`,
    `<rect x="${cx - 58 * s}" y="${base - 182 * s}" width="${116 * s}" height="${150 * s}" fill="#0d0a07"/>`,
    `<rect x="${cx - w * 0.3}" y="${base - h * 0.30}" width="${w * 0.6}" height="${8 * s}" fill="#cdb488" opacity="0.5"/>`,
  ].join("");
}

const scenes = {
  "mashar-dusk": () => {
    const rnd = seeded(21);
    return wrap(
      sky(rnd, { sun: [520, 760], glow: 1300, sunSize: 230, clouds: 12 }) +
      hill({ y: 960, height: 70, fill: "#6b5a44", seed: 2, blur: 5 }) +
      mashar({ x: 1560, base: 1010, k: 0.94 }) +
      hill({ y: 1105, height: 30, fill: "#221c16", seed: 9, blur: 3 }) +
      `<rect y="1130" width="${W}" height="${H - 1130}" fill="#171310"/>`,
    );
  },
  "mihrab": () => {
    const rnd = seeded(33);
    const stone = [];
    for (let y = 0; y < H; y += 46) {
      for (let x = 0; x < W; x += 92) {
        stone.push(`<rect x="${x + (y % 92 ? 46 : 0)}" y="${y}" width="91" height="45" fill="${rgba([38, 31, 24], 0.12 + rnd() * 0.22)}"/>`);
      }
    }
    return wrap(
      `<rect width="${W}" height="${H}" fill="#2a231b"/>` +
      stone.join("") +
      `<rect width="${W}" height="${H}" fill="#1d1712" opacity="0.45"/>` +
      `<rect x="40" y="70" width="2320" height="1280" fill="#e2cfae"/>` +
      `<rect x="90" y="110" width="2220" height="1240" fill="#9c8160"/>` +
      arch({ x: 170, y: 150, w: 2060, h: 1200, fill: "#5d4a33" }) +
      arch({ x: 280, y: 235, w: 1840, h: 1115, fill: "#241d16" }) +
      arch({ x: 640, y: 520, w: 1120, h: 830, fill: "#e6d3b4" }) +
      arch({ x: 730, y: 600, w: 940, h: 750, fill: "#3a2c1f" }) +
      `<circle cx="1200" cy="880" r="230" fill="#efe0c4" opacity="0.5"/>` +
      lamps({ cx: 1200, cy: 640, rx: 430, ry: 200, n: 6, size: 0.9 }) +
      `<rect x="170" y="1130" width="2060" height="140" fill="#b79f7e"/>` +
      `<rect x="170" y="1132" width="2060" height="16" fill="#cdb794"/>` +
      `<rect x="0" y="1270" width="${W}" height="${H - 1270}" fill="#1d1812"/>` +
      `<rect y="1190" width="${W}" height="140" fill="#241d17" opacity="0.9"/>`,
    );
  },
  "haram-dawn": () => {
    const rnd = seeded(45);
    return wrap(
      sky(rnd, { sun: [1960, 520], glow: 700, sunSize: 0, clouds: 16 }) +
      `<rect y="880" width="${W}" height="${H - 880}" fill="#3b3127"/>` +
      lamps({ cx: 1200, cy: 430, rx: 1120, ry: 340, n: 24, size: 1.1 }) +
      kaaba({ cx: 1200, base: 1010, s: 1.15 }) +
      `<rect x="0" y="1080" width="${W}" height="${H - 1080}" fill="#191410"/>` +
      `<ellipse cx="1200" cy="1080" rx="900" ry="40" fill="#8b7557" opacity="0.5"/>`,
    );
  },
  "colonnade": () => {
    const rnd = seeded(57);
    let s = sky(rnd, { sun: [1750, 620], glow: 600, sunSize: 0, clouds: 10 });
    s += `<rect y="700" width="${W}" height="440" fill="#c6ae8b" opacity="0.3"/>`;
    s += `<rect x="0" y="560" width="${W}" height="620" fill="#7d6a51" opacity="0.55"/>`;
    s += `<ellipse cx="1200" cy="880" rx="520" ry="220" fill="#9d8767" opacity="0.55"/>`;
    /* columns stepping away from the eye along both sides of the court, the
       sky between them showing as an arch, as it does under a portico */
    for (let i = 0; i < 2; i += 1) {
      for (let n = 0; n < 6; n += 1) {
        const t = n / 5;
        const k = Math.pow(1 - t, 1.25);
        const cx = i ? 1250 + t * t * 820 + 40 * t : 1150 - t * t * 820 - 40 * t;
        const cw = 190 * k + 3;
        const bottom = 1150;
        const top = bottom - (700 * k + 2);
        const ink = rgba([40, 33, 26], 0.95 - t * 0.5);
        s += `<rect x="${cx - cw / 2}" y="${top}" width="${cw}" height="${bottom - top}" fill="${ink}"/>`;
        s += `<rect x="${cx - cw * 0.78}" y="${top - 24 * k - 5}" width="${cw * 1.56}" height="${24 * k + 5}" fill="${ink}"/>`;
        s += arch({ x: cx - cw * 0.3, y: top + 22 * k, w: cw * 0.6, h: bottom - top - 22 * k, fill: rgba([124, 104, 80], 0.62 - t * 0.42) });
      }
    }
    for (let i = 0; i < 14; i += 1) s += `<rect x="${(i * 175).toFixed(0)}" y="1150" width="175" height="12" fill="${rgba([40, 33, 26], 0.5)}"/>`;
    s += `<path d="M0,1160 L${W},1160 L${W},${H} L0,${H} Z" fill="#2f271f"/>`;
    s += `<path d="M1040,1160 L1360,1160 L1660,${H} L740,${H} Z" fill="#3a3128"/>`;
    return wrap(s);
  },
  "minaret": () => {
    const rnd = seeded(69);
    return wrap(
      sky(rnd, { sun: [700, 420], glow: 1100, sunSize: 170, clouds: 14 }) +
      hill({ y: 1170, height: 36, fill: "#2b241d", seed: 4, blur: 3 }) +
      mashar({ x: 2020, base: 1190, k: 0.6 }) +
      `<rect y="1230" width="${W}" height="${H - 1230}" fill="#14100c"/>`,
    );
  },
};

await mkdir(OUT, { recursive: true });
for (const [name, draw] of Object.entries(scenes)) {
  const markup = draw().replace(/slope=\" bark\"/, "slope=\"1.0\"");
  await writeFile(join(OUT, `${name}.svg`), markup);
  console.log("art", name);
}
const rnd = seeded(3);
const tiles = [];
for (let i = 0; i < 5000; i += 1) {
  tiles.push(`<rect x="${(rnd() * 180) | 0}" y="${(rnd() * 180) | 0}" width="1" height="1" fill="${rnd() > 0.5 ? "#fff" : "#000"}" opacity="${(0.04 + rnd() * 0.12).toFixed(2)}"/>`);
}
await writeFile(join(OUT, "grain.svg"), `<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180">${tiles.join("")}</svg>`);
console.log("art grain");