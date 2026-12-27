/* Pulls the whole corpus once, at build time, so the site itself never
   depends on a CDN answering while somebody is reading. Every snapshot
   keeps the credit its source asks for; see src/content/sources.ts. */
import { mkdir, writeFile, rm, readFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data");
const QA = "https://quran-json.risanb.com";
const ENC = "https://quranenc.com/api/v1/translation";
const QP = "https://api.quranpedia.net/dumps";

const write = async (rel, value) => {
  const file = join(OUT, rel);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, typeof value === "string" ? value : JSON.stringify(value));
};

const get = async (url, tries = 4) => {
  for (let i = 0; i < tries; i += 1) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (!res.ok) throw new Error(`${res.status} ${url}`);
      return res;
    } catch (error) {
      if (i === tries - 1) throw error;
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
    }
  }
};
const getJson = async (url) => (await get(url)).json();

const pool = async (items, size, work) => {
  const out = new Array(items.length);
  let next = 0;
  const run = async () => {
    while (next < items.length) {
      const i = next++;
      out[i] = await work(items[i], i);
    }
  };
  await Promise.all(Array.from({ length: size }, run));
  return out;
};

/* Tanzil asks that its text is copied verbatim and carries its notice. */
const tanzilNotice = (chapter) => (chapter.notice || "").split("TERMS OF USE")[0].trim().replace(/\s+/g, " ");

const bismillahHint = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
/* the source writes the basmala in a well known form; compare on letters */
const letters = (s) => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/\s+/g, "");

async function corpus() {
  const chapters = await getJson(`${QA}/chapters.json`);
  const text = await pool(chapters, 8, (c) => getJson(`${QA}/text/uthmani/chapters/${c.id}.json`));
  let bismillah = "";
  let notice = "";
  const verses = [];
  text.forEach((chapter) => {
    notice = tanzilNotice(chapter) || notice;
    const body = chapter.verses.filter((v) => v.id > 0);
    body.forEach((v, i) => {
      const ayah = v.id >= 1 ? v.id : i + 1;
      if (chapter.id === 1 && ayah === 1) bismillah = v.text;
      /* every surah but al-Fatiha and at-Tawbah is opened with the basmala;
       the source prints it on the surah, the mushaf does not number it */
    const t = body.length > 1 && i === 0 && letters(v.text).startsWith(letters(bismillahHint))
      ? v.text.slice(bismillahHint.length).trim()
      : v.text;
    verses.push({ s: chapter.id, a: ayah, t });
    });
  });
  if (!bismillah) throw new Error("no bismillah");
  await write("quran.json", { bismillah, notice, verses });
  console.log("quran", verses.length);
  return chapters;
}

async function tafsir() {
  const rows = await pool(Array.from({ length: 114 }, (_, i) => i + 1), 5, (surah) =>
    getJson(`${ENC}/sura/arabic_moyassar/${surah}`),
  );
  const lines = [];
  rows.forEach((res) => {
    (res.result || []).forEach((row) => {
      lines.push(`${row.sura}:${row.aya}\t${row.translation.replace(/[\r\n]+/g, " ").trim()}`);
    });
  });
  if (lines.length !== 6236) throw new Error(`tafsir ${lines.length}`);
  await write("tafsir.json", lines);
  console.log("tafsir", lines.length);
}

/* The Madinah mushaf as it was printed: fifteen lines to a page, with the
   page, the juz and the verse marker each ayah sits with. */
async function mushaf() {
  const raw = await get(`${QP}/mushafs-1.json.gz`);
  const dump = JSON.parse(gunzipSync(Buffer.from(await raw.arrayBuffer())).toString("utf8"));
  const pages = new Map();
  const firstPage = {};
  for (const surah of dump.data.surahs) {
    for (const ayah of surah.ayahs) {
      const page = ayah.page_number;
      if (!pages.has(page)) pages.set(page, []);
      pages.get(page).push({
        s: Number(surah.id),
        a: ayah.number,
        h: ayah.number_in_hafs?.[0] ?? ayah.number,
        t: ayah.text,
        m: ayah.marker,
        j: ayah.juz,
      });
      if (!firstPage[surah.id]) firstPage[surah.id] = page;
    }
  }
  const ordered = [...pages.entries()].sort((a, b) => a[0] - b[0]).map(([page, verses]) => ({ page, verses }));
  await write("mushaf.json", ordered);
  await write("surah-pages.json", firstPage);
  console.log("mushaf pages", ordered.length, "juz", new Set(ordered.flatMap((p) => p.verses.map((v) => v.j))).size);
}

async function reciters() {
  const mp3 = await getJson("https://mp3quran.net/api/v3/reciters?language=ar");
  const list = [];
  for (const r of mp3.reciters) {
    for (const m of r.moshaf) {
      const surahs = String(m.surah_list).split(",");
      if (m.surah_total !== 114 || surahs.length !== 114) continue;
      list.push({ id: `${r.id}-${m.id}`, name: r.name, rewaya: m.name, server: m.server });
    }
  }
  list.sort((a, b) => a.name.localeCompare(b.name, "ar"));
  await write("reciters.json", list);
  console.log("reciters", list.length);
}

/* الأربعون النووية, in Arabic, from the openly published hadith-api
   editions. The body, its narrator line and its grade; the chain is left
   out, since it belongs in a book of chains, not in a page of reading. */
async function hadith() {
  const json = await getJson(
    "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nawawi.json",
  );
  const arabic = json?.hadiths ?? [];
  const english = await getJson(
    "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/eng-nawawi.json",
  ).catch(() => ({ hadiths: [] }));
  const titles = new Map();
  for (const h of english?.hadiths ?? []) titles.set(h.hadithnumber, h.grades?.[0]?.grade ?? "");
  const rows = arabic.map((h) => ({
    number: h.hadithnumber,
    text: (h.text ?? "").replace(/<[^>]+>/g, "").trim(),
    grade: titles.get(h.hadithnumber) ?? "",
  })).filter((r) => r.text);
  await write("hadith.json", rows);
  console.log("hadith", rows.length);
}

const only = process.argv.slice(2);
const steps = { corpus, tafsir, mushaf, reciters, hadith };

if (!only.length) await rm(OUT, { recursive: true, force: true }).catch(() => {});
for (const [name, step] of Object.entries(steps)) {
  if (only.length && !only.includes(name)) continue;
  await step();
}
await readFile(join(OUT, "quran.json"));
console.log("done");