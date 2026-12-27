"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Book01Icon, Search01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../../components/ui/icon";
import type { Surah } from "../../content/surahs";
import styles from "./page.module.scss";

const numeral = (n: number) => n.toLocaleString("ar-EG");

/* Two cards: one holds the title and the search above it, the other holds
   the surahs. The search belongs to the first, but filters the second. */
export function SurahIndex({
  surahs,
  firstPage,
}: {
  surahs: Surah[];
  firstPage: Record<number, number>;
}) {
  const [query, setQuery] = useState("");

  const list = useMemo(() => {
    const needle = query.trim();
    if (!needle) return surahs;
    const digits = needle.replace(/[^0-9]/g, "");
    return surahs.filter(
      (surah) =>
        surah.name.includes(needle) ||
        numeral(surah.id).includes(needle) ||
        (digits !== "" && surah.id === Number(digits))
    );
  }, [query, surahs]);

  return (
    <>
      <section className={styles.banner}>
        <span className={`${styles.mandala} ${styles.mandalaStart}`} aria-hidden="true" />
        <span className={`${styles.mandala} ${styles.mandalaEnd}`} aria-hidden="true" />
        <h1 className={styles.bannerTitle}>فهرس سور القرآن الكريم</h1>
        <form className={styles.search} onSubmit={(event) => event.preventDefault()} role="search">
          <button type="submit" className={styles.searchButton} aria-label="بحث">
            <Icon icon={Search01Icon} size={17} />
          </button>
          <input
            className={styles.searchInput}
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ابحث عن سورة"
            aria-label="ابحث عن سورة"
          />
        </form>
      </section>

      <section className={styles.listCard}>
        <div className={styles.grid}>
          {list.map((surah) => (
            <Link key={surah.id} href={`/surahs/${surah.id}`} className={styles.card}>
              <span className={styles.texts}>
                <span className={styles.name}>{surah.name}</span>
                <span className={styles.calligraphy}>سُورَةُ {surah.name}</span>
                <span className={styles.meta}>
                  عدد الآيات {numeral(surah.verses)}
                  <Icon icon={Book01Icon} size={12} />
                </span>
              </span>
              <span className={`${styles.star} ui-star`} aria-hidden="true">
                <span className="ui-star__n">{numeral(surah.id)}</span>
              </span>
            </Link>
          ))}
        </div>
        {list.length === 0 ? <p className={styles.empty}>لا توجد سورة بهذا الاسم.</p> : null}
      </section>
    </>
  );
}
