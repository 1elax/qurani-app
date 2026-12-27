/* آية اليوم: one verse, the same for everyone reading on the same day, with
   its commentary one press away. */
"use client";

import { useState } from "react";
import Link from "next/link";
import { ayahAudio, ayahsOf, tafsirOf } from "../../lib/corpus";
import { surah } from "../../content/surahs";
import { verseOfTheDay, locate } from "../../content/daily";
import styles from "./verse-of-day.module.scss";

export function VerseOfDay() {
  const { surah: s, ayah: a } = locate(verseOfTheDay());
  const verse = ayahsOf(s.id).find((v) => v.a === a);
  const tafsir = tafsirOf(s.id, a);
  const [open, setOpen] = useState(false);

  return (
    <section className={styles.verse} aria-labelledby="verse-of-day">
      <div className={styles.inner}>
        <p className={styles.eyebrow}>
          <span id="verse-of-day">آية اليوم</span>
          <span className={styles.meta}>{s.name} · الآية {a.toLocaleString("ar-EG")}</span>
        </p>
        <blockquote className={styles.text}>{verse?.t}</blockquote>
        <div className={styles.actions}>
          <button type="button" className={styles.action} onClick={() => setOpen((v) => !v)} aria-expanded={open}>
            {open ? "إخفاء التفسير" : "التفسير الميسر"}
          </button>
          <Link href={`/mushaf/${s.id}/${a}`} className={styles.action}>
            الموضع في المصحف
          </Link>
          <a className={styles.action} href={ayahAudio(s.id, a)} target="_blank" rel="noreferrer">
            تلاوة الآية
          </a>
        </div>
        {open && tafsir ? (
          <p className={styles.tafsir}>{tafsir}</p>
        ) : null}
      </div>
    </section>
  );
}
