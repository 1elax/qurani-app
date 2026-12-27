/* Reading the snapshots in src/data. All of it is small enough to sit in
   memory: 6,236 ayahs, a page of commentary for each, and the 604 pages of
   the printed mushaf. */

import quran from "../data/quran.json";
import mushafData from "../data/mushaf.json";
import surahPages from "../data/surah-pages.json";
import reciterData from "../data/reciters.json";
import tafsirLines from "../data/tafsir.json";
import hadithData from "../data/hadith.json";
import { SURAHS } from "../content/surahs";

export type Ayah = { s: number; a: number; t: string };

export const BISMILLAH = (quran as { bismillah: string }).bismillah;
export const NOTICE = (quran as { notice: string }).notice;
export const AYAHS = (quran as { verses: Ayah[] }).verses;

const bySurah = new Map<number, Ayah[]>();
for (const ayah of AYAHS) {
  const list = bySurah.get(ayah.s) ?? [];
  list.push(ayah);
  bySurah.set(ayah.s, list);
}

export const ayahsOf = (surahId: number): Ayah[] => bySurah.get(surahId) ?? [];

export const ayah = (surahId: number, number: number): Ayah | undefined =>
  ayahsOf(surahId).find((a) => a.a === number);

/** Where surah `id` begins in the print, from a cold open: 1, 2, 50… */
export const FIRST_PAGE: Record<string, number> = surahPages as Record<string, number>;

export const SURAH_PAGES = SURAHS.map((s) => FIRST_PAGE[s.id] ?? 1);

export const JUZ_FIRST_PAGE: number[] = (() => {
  const firsts = new Array(30).fill(0);
  for (const page of mushafData as MushafPage[]) {
    for (const v of page.verses) {
      if (!firsts[v.j - 1]) firsts[v.j - 1] = page.page;
    }
  }
  return firsts;
})();

/* --- the mushaf, page by page --- */

export type MushafVerse = { s: number; a: number; h: number; t: string; m: string; j: number };
export type MushafPage = { page: number; verses: MushafVerse[] };

export const PAGES = mushafData as MushafPage[];

export const pageOf = (number: number): MushafPage | undefined =>
  PAGES.find((p) => p.page === number);

/** The page an ayah is printed on. */
export const pageOfAyah = (surah: number, number: number): number => {
  for (const page of PAGES) {
    if (page.verses.some((v) => v.s === surah && v.a === number)) return page.page;
  }
  return 1;
};

/* --- the commentary ---
   Kept as lines "s:a<TAB>text", read once into a flat array so a surah
   lookup is one pass, not a parse. */

let tafsirIndex: Map<string, string> | null = null;

function loadTafsir(): Map<string, string> {
  if (tafsirIndex) return tafsirIndex;
  tafsirIndex = new Map();
  for (const line of tafsirLines as string[]) {
    const tab = line.indexOf("\t");
    if (tab < 0) continue;
    tafsirIndex.set(line.slice(0, tab), line.slice(tab + 1));
  }
  return tafsirIndex;
}

export function tafsirOf(surah: number, number: number): string | null {
  return loadTafsir().get(`${surah}:${number}`) ?? null;
}

export function tafsirFor(surah: number): Record<number, string> {
  const out: Record<number, string> = {};
  for (const [key, value] of loadTafsir()) {
    const [s, a] = key.split(":");
    if (Number(s) === surah) out[Number(a)] = value;
  }
  return out;
}

/* --- recitations, as templates only --- */

export type Reciter = { id: string; name: string; rewaya: string; server: string };

export const RECITERS = reciterData as Reciter[];

export const reciterById = (id: string) => RECITERS.find((r) => r.id === id) ?? RECITERS[0];

const pad = (n: number) => String(n).padStart(3, "0");

export const surahAudio = (reciter: Reciter, surah: number) => `${reciter.server}${pad(surah)}.mp3`;

export const ayahAudio = (surah: number, number: number) =>
  `https://everyayah.com/data/Alafasy_128kbps/${pad(surah)}${pad(number)}.mp3`;

/** A quietly preferred reciter: the one most often asked for by name. */
export const DEFAULT_RECITER =
  RECITERS.find((r) => r.name.includes("الحصري") && r.rewaya.includes("مرتل"))?.id ??
  RECITERS.find((r) => r.name.includes("مشاري"))?.id ??
  RECITERS[0]?.id ?? "";

/* --- hadith, the forty of an-Nawawi --- */

export type Hadith = { number: number; text: string; grade: string };

export const HADITHS = hadithData as Hadith[];

export const hadithOf = (number: number) =>
  HADITHS.find((h) => h.number === number) ?? HADITHS[0];

/** The narrator line and the ruling sit in one paragraph, the ruling last. */
export function splitHadith(text: string) {
  const cut = text.search(/رَوَاهُ|رواه|أخرجه/);
  if (cut < 200) return { body: text, chain: "" };
  return { body: text.slice(0, cut).trim(), chain: text.slice(cut).trim() };
}

/** Any verse, but not the same one twice running. */
export function anyAyah(exclude?: string): Ayah {
  for (let i = 0; i < 12; i += 1) {
    const candidate = AYAHS[Math.floor(Math.random() * AYAHS.length)];
    const key = `${candidate.s}:${candidate.a}`;
    if (key !== exclude) return candidate;
  }
  return AYAHS[0];
}

export const verseKey = (a: { s: number; a: number }) => `${a.s}:${a.a}`;