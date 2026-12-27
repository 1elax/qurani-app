"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark01Icon, BookOpen01Icon, Calendar03Icon, Quran01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../../components/ui/icon";
import { PAGES, ayah as ayahOf } from "../../lib/corpus";
import { surah as surahOf } from "../../content/surahs";
import { loadMarks, loadMemory, type Mark, type Memory } from "../../lib/bookmarks";
import { verseOfTheDay } from "../../content/daily";
import styles from "./page.module.scss";

const numeral = (n: number) => n.toLocaleString("ar-EG");
const LAST_PAGE = PAGES.length;

/* وضع اليوم: where this reader stands today, on this device. Nothing is
   asked of an account; the page reads what the mushaf wrote and puts it
   in one place, with the way back in. */
export default function BookmarksPage() {
  const [memory, setMemory] = useState<Memory | null>(null);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [today, setToday] = useState<string>("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setMemory(loadMemory());
    setMarks(loadMarks());
    setToday(new Intl.DateTimeFormat("ar-EG", { dateStyle: "full" }).format(new Date()));
    setReady(true);
  }, []);

  const page = memory?.lastPage ?? null;
  const last = memory?.lastSurah && memory?.lastAyah ? { s: memory.lastSurah, a: memory.lastAyah } : null;
  const lastVerse = last ? ayahOf(last.s, last.a) : undefined;
  const progress = page ? Math.round((page / LAST_PAGE) * 100) : 0;

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>{today || "اليوم"}</p>
        <h1 className={styles.title}>وضع اليوم</h1>
        <p className={styles.lead}>
          تابع القراءة من آخر موضع في المصحف، وراجع الآيات التي قرأتها وحفظتها على هذا الجهاز.
        </p>
      </header>

      <section className={styles.grid} aria-label="ملخّص">
        <article className={styles.card} data-kind="resume">
          <h2 className={styles.cardLabel}><Icon icon={Quran01Icon} size={19} /> الموضع في المصحف</h2>
          {page ? (
            <>
              <p className={styles.big}>
                {numeral(page)} <span className={styles.small}>من {numeral(LAST_PAGE)}</span>
              </p>
              <div className={styles.meter} role="progressbar" aria-label="الموضع في المصحف" aria-valuemin={0} aria-valuemax={LAST_PAGE} aria-valuenow={page}>
                <span style={{ inlineSize: `${Math.max(2, progress)}%` }} />
              </div>
              <Link href={`/mushaf?page=${page}`} className={styles.cardLink}>
                أكمل من الصفحة {numeral(page)}
              </Link>
            </>
          ) : (
            <>
              <p className={styles.empty}>لم تُفتح صفحة بعد في هذا الجهاز.</p>
              <Link href="/mushaf" className={styles.cardLink}>
                افتح المصحف
              </Link>
            </>
          )}
        </article>

        <article className={styles.card} data-kind="last">
          <h2 className={styles.cardLabel}><Icon icon={BookOpen01Icon} size={19} /> آخر آية</h2>
          {lastVerse ? (
            <>
              <p className={styles.verse}>{lastVerse.t}</p>
              <p className={styles.cardMeta}>
                سورة {surahOf(last!.s).name} · الآية {numeral(last!.a)}
              </p>
              <Link href={`/surahs/${last!.s}#ayah-${last!.a}`} className={styles.cardLink}>
                اقرأ في السورة
              </Link>
            </>
          ) : (
            <>
              <p className={styles.empty}>لم تقرأ أي آية بعد.</p>
              <Link href="/daily" className={styles.cardLink}>
                ابدأ بآية اليوم
              </Link>
            </>
          )}
        </article>

        <article className={styles.card} data-kind="saved">
          <h2 className={styles.cardLabel}><Icon icon={Bookmark01Icon} size={19} /> المحفوظات</h2>
          {marks.length > 0 ? (
            <p className={styles.big}>{numeral(marks.length)}</p>
          ) : (
            <p className={styles.empty}>لم تحفظ آية بعد.</p>
          )}
          <p className={styles.cardMeta}>
            {marks.length > 0 ? "آية محفوظة في هذا الجهاز" : "تُحفظ الآيات في هذا الجهاز وحده."}
          </p>
          <Link href="/saved" className={styles.cardLink}>
            افتح المحفوظات
          </Link>
        </article>

        <article className={styles.card} data-kind="daily">
          <h2 className={styles.cardLabel}><Icon icon={Calendar03Icon} size={19} /> آية اليوم</h2>
          <p className={styles.cardMeta}>
            {ready
              ? `الآية ${numeral((verseOfTheDay() % 6236) + 1)} في ترتيب المصحف`
              : "آية تتغيّر كل يوم."}
          </p>
          <Link href="/daily" className={styles.cardLink}>
            اقرأ آية اليوم
          </Link>
        </article>
      </section>

      <section className={styles.recents} aria-labelledby="recents">
        <h2 id="recents" className={styles.heading}>
          <span className={styles.rule} aria-hidden="true" />
          ما قرأته آخر مرة
        </h2>
        {memory && memory.recents.length > 0 ? (
          <ol className={styles.list}>
            {memory.recents.map((entry) => {
              const verse = ayahOf(entry.s, entry.a);
              if (!verse) return null;
              return (
                <li key={`${entry.s}:${entry.a}`} className={styles.entry}>
                  <Link href={`/surahs/${entry.s}#ayah-${entry.a}`} className={styles.entryLink}>
                    <span className={styles.entryMeta}>
                      {surahOf(entry.s).name} · {numeral(entry.a)}
                    </span>
                    <span className={styles.entryText}>{verse.t}</span>
                  </Link>
                </li>
              );
            })}
          </ol>
        ) : (
          <p className={styles.empty}>
            تظهر هنا الآيات التي قرأتها مؤخرًا.
          </p>
        )}
      </section>
    </main>
  );
}