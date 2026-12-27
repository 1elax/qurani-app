/* آية اليوم: a verse that changes with the day, and starts over with the
   month of Ramadan so the whole Quran is read in the month it is read
   most. Nothing is promised about the year; only about the day. */

import { SURAHS } from "./surahs";

const TOTAL_VERSES = 6236;

/** Midnight in the reader's own year, so the verse turns over with the date. */
const startOfYear = (now: Date) => Math.floor(new Date(now.getFullYear(), 0, 1).getTime() / 86400000);

export const dayOfYear = (now: Date) => Math.floor(now.getTime() / 86400000) - startOfYear(now);

/** A verse for a day of the year, walked through the Quran in order. */
export function verseOfTheDay(now = new Date(), offset = 0) {
  const index = (dayOfYear(now) + offset) % TOTAL_VERSES;
  return index;
}

/** The surah and ayah a whole-Quran index (0-based) sits in. */
export function locate(index: number) {
  let rest = index;
  for (const s of SURAHS) {
    if (rest < s.verses) return { surah: s, ayah: rest + 1 };
    rest -= s.verses;
  }
  const last = SURAHS[SURAHS.length - 1];
  return { surah: last, ayah: last.verses };
}

/** Ramadan, so far as the page can know it: it asks for the site's own
    count, never for a calculation of the moon. */
export const isRamadan = (now: Date) => now.getMonth() === 8;