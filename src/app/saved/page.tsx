"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ayah as ayahOf, pageOfAyah, tafsirOf } from "../../lib/corpus";
import { surah as surahOf } from "../../content/surahs";
import { dropMark, loadMarks, type Mark } from "../../lib/bookmarks";
import styles from "./page.module.scss";

const numeral = (n: number) => n.toLocaleString("ar-EG");

/* المحفوظات: the shelf. Each mark is kept with the verse itself and a line
   of commentary, so the page can be read without opening the mushaf, and
   can be pruned one by one. */
export default function SavedPage() {
  const [marks, setMarks] = useState<Mark[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setMarks(loadMarks());
    setReady(true);
  }, []);

  const remove = (mark: Mark) => {
    dropMark(mark.s, mark.a);
    setMarks((list) => list.filter((m) => !(m.s === mark.s && m.a === mark.a)));
  };

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>ما حفظته</p>
        <h1 className={styles.title}>المحفوظات</h1>
        <p className={styles.lead}>
          الآيات التي حفظتها من المصحف أو صفحات السور، مع تفسيرها. تُخزَّن على هذا الجهاز.
        </p>
      </header>

      {!ready ? null : marks.length === 0 ? (
        <div className={styles.empty}>
          <p className={styles.emptyTitle}>لا شيء محفوظ بعد.</p>
          <p className={styles.emptyNote}>
            افتح المصحف، ثم اختر آيةً واضغط «احفظ الآية». ستجدها هنا في المرة القادمة.
          </p>
          <div className={styles.emptyActions}>
            <Link href="/mushaf" className="ui-button ui-button--primary">
              افتح المصحف
            </Link>
            <Link href="/surahs" className="ui-button ui-button--ghost">
              تصفّح السور
            </Link>
          </div>
        </div>
      ) : (
        <>
          <div className={styles.count}>
            <span>{numeral(marks.length)} آية محفوظة</span>
            <span className={styles.countNote}>في هذا الجهاز</span>
          </div>
          <ol className={styles.list}>
            {marks.map((mark) => {
              const verse = ayahOf(mark.s, mark.a);
              if (!verse) return null;
              const tafsir = tafsirOf(mark.s, mark.a);
              return (
                <li key={`${mark.s}:${mark.a}`} className={styles.item}>
                  <div className={styles.itemHead}>
                    <Link href={`/surahs/${mark.s}#ayah-${mark.a}`} className={styles.ref}>
                      {surahOf(mark.s).name} · الآية {numeral(mark.a)}
                    </Link>
                    <button type="button" className={styles.remove} onClick={() => remove(mark)}>
                      إزالة
                    </button>
                  </div>
                  <p className={styles.verse}>{verse.t}</p>
                  {tafsir ? <p className={styles.tafsir}>{tafsir}</p> : null}
                  <div className={styles.itemFoot}>
                    <Link href={`/mushaf?page=${pageOfAyah(mark.s, mark.a)}`} className={styles.footLink}>
                      موضع الآية في المصحف
                    </Link>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}
    </main>
  );
}
