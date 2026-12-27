"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ayah, ayahAudio, tafsirOf, pageOfAyah } from "../../lib/corpus";
import { verseOfTheDay } from "../../content/daily";
import { surah as surahOf } from "../../content/surahs";
import { QuranPageArt } from "../../components/ui/quran-page-art";
import { PlayButton } from "../../components/player/play-button";
import type { Track } from "../../components/player/player-provider";
import styles from "./page.module.scss";

const numeral = (n: number) => n.toLocaleString("ar-EG");
const TOTAL = 6236;

/** The surah and ayah that a whole-Quran index falls in. */
function placeAt(index: number) {
  let rest = ((index % TOTAL) + TOTAL) % TOTAL;
  for (let i = 1; i <= 114; i += 1) {
    const s = surahOf(i);
    if (rest < s.verses) return { surah: s, number: rest + 1 };
    rest -= s.verses;
  }
  return { surah: surahOf(114), number: 6 };
}

/* The verse turns at midnight, so the page holds one verse from the server
   and asks the browser for its own date once it is awake. The two are
   usually the same; when they are not, the page quietly follows the
   reader's own midnight. */
export default function DailyPage() {
  const [day, setDay] = useState(() => verseOfTheDay());
  const [date, setDate] = useState<string | null>(null);

  useEffect(() => {
    setDay(verseOfTheDay());
    setDate(new Intl.DateTimeFormat("ar-EG", { dateStyle: "full" }).format(new Date()));
  }, []);

  const { surah, number } = useMemo(() => placeAt(day), [day]);
  const verse = ayah(surah.id, number);
  const mushafPage = pageOfAyah(surah.id, number);
  const tafsir = tafsirOf(surah.id, number);

  /* One verse, and the verse before it and after it, so the player's queue
     is the same reading the page already shows. */
  const tracks: Track[] = useMemo(
    () =>
      [-1, 0, 1].map((offset) => {
        const spot = placeAt(day + offset);
        return {
          id: `d${spot.surah.id}-a${spot.number}`,
          title: `${spot.surah.name} · الآية ${numeral(spot.number)}`,
          subtitle: "تلاوة الآية",
          src: ayahAudio(spot.surah.id, spot.number),
          cover: "/art/cover-lamp.svg",
          href: `/surahs/${spot.surah.id}#ayah-${spot.number}`,
        };
      }),
    [day],
  );
  const track = tracks[1];

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <h1>آية اليوم</h1>
        {date && <p>{date}</p>}
      </header>
      <div className={styles.layout}>
        <section className={styles.plate} aria-label="نص آية اليوم">
          <blockquote className={styles.verse}>
            <p>{verse?.t ?? ""}</p>
            <cite className={styles.cite}>
              سورة {surah.name} · الآية {numeral(number)}
            </cite>
          </blockquote>

          <div className={styles.actions}>
            <Link href={`/surahs/${surah.id}#ayah-${number}`} className="ui-button ui-button--primary">
              اقرأ في السورة
            </Link>
            <PlayButton track={track} queue={tracks} label="تلاوة الآية" variant="quiet" />

          </div>
        </section>
        {tafsir && (
          <section className={styles.tafsirBlock} aria-labelledby="daily-tafsir">
            <h2 id="daily-tafsir" className={styles.tafsirLabel}>التفسير الميسر</h2>
            <p className={styles.tafsir}>{tafsir}</p>
          </section>
        )}
      </div>

      <section className={styles.dailyArtwork} aria-labelledby="daily-artwork"><div><h2 id="daily-artwork" className={styles.heading}>صفحة آية اليوم</h2><p>تصفّح صفحة المصحف التي تضم آية اليوم بتصميم بِيُسر.</p><Link href={`/mushaf?page=${mushafPage}&view=image`}>افتح الصفحة في المصحف ←</Link></div><QuranPageArt page={mushafPage} /></section>
      <section className={styles.around} aria-labelledby="around">
        <h2 id="around" className={styles.heading}>
          <span className={styles.rule} aria-hidden="true" />
          قبلها وبعدها
        </h2>
        <ol className={styles.neighbours}>
          {[-2, -1, 1, 2].map((offset) => {
            const spot = placeAt(day + offset);
            const line = ayah(spot.surah.id, spot.number);
            return (
              <li key={offset} className={styles.neighbour}>
                <span className={styles.neighbourMeta}>
                  {offset < 0 ? "قبل " : "بعد "}
                  {numeral(Math.abs(offset))}
                  {" · "}
                  {spot.surah.name} {numeral(spot.number)}
                </span>
                <p className={styles.neighbourText}>{line?.t}</p>
                <Link className={styles.neighbourLink} href={`/surahs/${spot.surah.id}#ayah-${spot.number}`}>اقرأ في السورة</Link>
              </li>
            );
          })}
        </ol>
      </section>

    </main>
  );
}