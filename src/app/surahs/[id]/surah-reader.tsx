"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ayahAudio, pageOfAyah, type Ayah, type Reciter } from "../../../lib/corpus";
import { isMarked, saveMark, dropMark, noteRecent } from "../../../lib/bookmarks";
import { PlayButton } from "../../../components/player/play-button";
import { surahTrack as makeSurahTrack, PORTRAITS } from "../../../lib/recitations";
import type { Track } from "../../../components/player/player-provider";
import { Icon } from "../../../components/ui/icon";
import { ArrowDown01Icon, Mic01Icon } from "@hugeicons/core-free-icons";
import styles from "./surah-reader.module.scss";

const numeral = (n: number) => n.toLocaleString("ar-EG");

type Props = {
  surah: { id: number; name: string; type: string; verses: number };
  ayahs: Ayah[];
  tafsir: Record<number, string>;
  reciters: Reciter[];
  defaultReciter: string;
  bismillah: boolean;
  prev?: { id: number; name: string };
  next?: { id: number; name: string };
};

export function SurahReader({ surah, ayahs, tafsir, reciters, defaultReciter, bismillah, prev, next }: Props) {
  const [reciter, setReciter] = useState(defaultReciter);
  const [openTafsir, setOpenTafsir] = useState<Record<number, boolean>>({});
  const [marks, setMarks] = useState<Record<string, boolean>>(() => {
    if (typeof window === "undefined") return {};
    const out: Record<string, boolean> = {};
    for (const ayah of ayahs) out[ayah.a] = isMarked(surah.id, ayah.a);
    return out;
  });
  const [showAll, setShowAll] = useState(false);
  /* The reader's own list of reciters, laid over the page: the page is not
     allowed to put a browser dropdown into its 600-year-old type. */
  const [picking, setPicking] = useState(false);

  const chosen = useMemo(() => reciters.find((r) => r.id === reciter) ?? reciters[0], [reciter, reciters]);

  /* One queue per surah: the ayah tracks follow each other, so the deck's
     next key reads the surah as a reciter would. */
  const ayahTracks = useMemo<Track[]>(
    () =>
      ayahs.map((ayah) => ({
        id: `s${surah.id}-a${ayah.a}-123-123`,
        readerId: "123",
        title: `${surah.name} · الآية ${ayah.a}`,
        subtitle: "مشاري العفاسي",
        src: ayahAudio(surah.id, ayah.a),
        cover: `/art/reciters/${PORTRAITS["123"].file}`,
        href: `/surahs/${surah.id}#ayah-${ayah.a}`,
        mark: { s: surah.id, a: ayah.a },
      })),
    [ayahs, surah.id, surah.name],
  );

  const surahTrack = makeSurahTrack(chosen, surah.id);

  const toggleMark = (number: number) => {
    if (marks[number]) {
      dropMark(surah.id, number);
    } else {
      saveMark({ s: surah.id, a: number, at: Date.now() });
    }
    noteRecent(surah.id, number);
    setMarks((m) => ({ ...m, [number]: !m[number] }));
  };

  return (
    <div className={styles.reader}>
      <div className={styles.toolbar}>
        <div className={styles.reciter}>
          <button
            type="button"
            className={styles.reciterButton}
            onClick={() => setPicking((v) => !v)}
            aria-expanded={picking}
          >
            <Icon icon={Mic01Icon} size={17} />
            <span className={styles.reciterName}>{chosen.name}</span>
            <span className={styles.reciterRewaya}>{chosen.rewaya}</span>
            <Icon icon={ArrowDown01Icon} size={16} className={styles.caret} />
          </button>
          {picking ? (
            <ul className={styles.reciterList}>
              {reciters.map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className={styles.reciterOption}
                    data-current={r.id === reciter ? "true" : undefined}
                    onClick={() => {
                      setReciter(r.id);
                      setPicking(false);
                    }}
                  >
                    <span>{r.name}</span>
                    <span className={styles.reciterRewaya}>{r.rewaya}</span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <PlayButton track={surahTrack} label="تلاوة السورة" variant="solid" className={styles.listen} />
        <button type="button" className={styles.ghost} onClick={() => setShowAll((v) => !v)}>
          {showAll ? "أخفِ التفسير" : "عرض تفسير السورة"}
        </button>
      </div>

      <article className={styles.sheet}>
        <header className={styles.head}>
          <p className={styles.meta}>
            سورة {surah.name} · {surah.type} · {numeral(surah.verses)} آية
          </p>
          <h2 className={styles.name}>{surah.name}</h2>
          {bismillah ? <p className={styles.bismillah}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</p> : null}
        </header>

        <div className={styles.body}>
          {ayahs.map((ayah) => {
            const shown = showAll || openTafsir[ayah.a];
            return (
              <section key={ayah.a} id={`ayah-${ayah.a}`} className={styles.ayah}>
                <p className={styles.text}>
                  {ayah.t}
                  <span className={`${styles.number} ui-star`}>
                    <span className="ui-star__n">{numeral(ayah.a)}</span>
                  </span>
                </p>
                <div className={styles.actions}>
                  <button type="button" onClick={() => setOpenTafsir((s) => ({ ...s, [ayah.a]: !s[ayah.a] }))} aria-expanded={Boolean(shown)}>
                    {shown && !showAll ? "أخفِ التفسير" : "التفسير"}
                  </button>
                  <button type="button" onClick={() => toggleMark(ayah.a)} aria-pressed={Boolean(marks[ayah.a])}>
                    {marks[ayah.a] ? "محفوظة" : "احفظ"}
                  </button>
                  <PlayButton
                    track={ayahTracks[ayah.a - 1]}
                    queue={ayahTracks}
                    label="تلاوة"
                    variant="chip"
                    className={styles.listenChip}
                  />
                  <Link
                    href={`/mushaf?page=${pageOfAyah(surah.id, ayah.a)}`}
                    className={styles.link}
                    onClick={() => noteRecent(surah.id, ayah.a)}
                  >
                    الموضع في المصحف
                  </Link>
                </div>
                {shown && tafsir[ayah.a] ? <p className={styles.tafsir}>{tafsir[ayah.a]}</p> : null}
              </section>
            );
          })}
        </div>

        <footer className={styles.foot}>
          {prev ? (
            <Link href={`/surahs/${prev.id}`}>← {prev.name}</Link>
          ) : (
            <span />
          )}
          <Link href="/surahs" className={styles.index}>
            الفهرس
          </Link>
          {next ? <Link href={`/surahs/${next.id}`}>{next.name} →</Link> : <span />}
        </footer>
      </article>
    </div>
  );
}
