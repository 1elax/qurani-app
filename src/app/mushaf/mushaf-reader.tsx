"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Link from "next/link";
import {
  ayahAudio,
  JUZ_FIRST_PAGE,
  PAGES,
  pageOf,
  tafsirOf,
  type MushafVerse,
} from "../../lib/corpus";
import { JUZ_NAMES, hasBismillah, surah } from "../../content/surahs";
import { isMarked, dropMark, saveMark, loadMemory, remember } from "../../lib/bookmarks";
import { QuranPageArt } from "../../components/ui/quran-page-art";
import { PlayButton } from "../../components/player/play-button";
import type { Track } from "../../components/player/player-provider";
import { curlPage } from "./page-curl";
import styles from "./mushaf-reader.module.scss";

const LAST_PAGE = PAGES.length;
const clampPage = (n: number) => Math.min(LAST_PAGE, Math.max(1, n));

const numeral = (n: number) => n.toLocaleString("ar-EG");

export function MushafReader({ initialPage = 1, initialImageView = false }: { initialPage?: number; initialImageView?: boolean }) {
  const [imageView, setImageView] = useState(initialImageView);
  const [page, setPage] = useState(() => clampPage(initialPage));
  const [open, setOpen] = useState<MushafVerse | null>(null);
  const [marked, setMarked] = useState<string[]>([]);
  const [jump, setJump] = useState("");
  const [partsOpen, setPartsOpen] = useState(false);
  const sheet = useRef<HTMLDivElement>(null);
  const pageSound = useRef<HTMLAudioElement>(null);
  const curlOverlay = useRef<HTMLDivElement>(null);
  const pageTurn = useRef<ReturnType<typeof curlPage> | null>(null);
  const partsMenu = useRef<HTMLElement>(null);
  const partTrigger = useRef<HTMLButtonElement>(null);

  const current = useMemo(() => pageOf(page) ?? PAGES[0], [page]);
  const first = current.verses[0];
  const last = current.verses[current.verses.length - 1];
  // Some parts begin midway through a page. That page is a destination for the new part.
  const juz = last?.j ?? 1;

  useEffect(() => {
    setMarked(JSON.parse(sessionStorage.getItem("qurani-mark-cache") ?? "[]") as string[]);
  }, []);

  useEffect(() => {
    const memory = loadMemory();
    if (memory.lastPage !== page) remember({ lastPage: page });
    const url = new URL(window.location.href);
    url.searchParams.set("page", String(page));
    window.history.replaceState(null, "", url);
  }, [page]);

  const cancelTurn = useCallback(() => {
    const active = pageTurn.current;
    pageTurn.current = null;
    active?.cancel();
  }, []);

  useEffect(() => cancelTurn, [cancelTurn]);

  const turn = useCallback((delta: number) => {
    const next = clampPage(page + delta);
    const paper = sheet.current;
    const overlay = curlOverlay.current;
    if (next === page) return;
    cancelTurn();

    const sound = pageSound.current;
    if (sound) {
      sound.currentTime = 0;
      sound.playbackRate = 0.72;
      void sound.play().catch(() => {});
    }

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const fold = !imageView && !reduce && typeof ResizeObserver !== "undefined" && paper && overlay ? curlPage(paper, overlay, delta > 0) : null;
    pageTurn.current = fold;
    flushSync(() => {
      setPage(next);
      setOpen(null);
    });

    if (!fold) {
      window.scrollTo({ top: 0, behavior: reduce ? "instant" : "smooth" });
      return;
    }

    void fold.finished.then((complete) => {
      if (pageTurn.current !== fold) return;
      cancelTurn();
      if (complete) window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }, [cancelTurn, imageView, page]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
      const target = event.target;
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
          (target instanceof Element &&
          target.closest("input, select, textarea, [contenteditable], dialog"))) return;
      event.preventDefault();
      turn(event.key === "ArrowLeft" ? 1 : -1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [turn]);

  useEffect(() => {
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (event.target instanceof Node && !partsMenu.current?.contains(event.target)) {
        setPartsOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOnOutsidePress);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePress);
  }, []);

  const selectPart = (part: number) => {
    const targetPage = JUZ_FIRST_PAGE[part - 1];
    if (!targetPage) return;
    cancelTurn();
    setPage(targetPage);
    setOpen(null);
    setPartsOpen(false);
  };

  const mark = (verse: MushafVerse) => {
    const key = `${verse.s}:${verse.a}`;
    if (marked.includes(key)) {
      dropMark(verse.s, verse.a);
      setMarked((list) => list.filter((k) => k !== key));
      return;
    }
    saveMark({ s: verse.s, a: verse.a, at: Date.now() });
    setMarked((list) => [...list, key]);
  };

  const goTo = (value: string) => {
    const digits = value.trim()
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x660))
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x6f0));
    const n = /^\d+$/.test(digits) ? Number(digits) : NaN;
    if (n >= 1 && n <= LAST_PAGE) {
      cancelTurn();
      setPage(n);
      setOpen(null);
    }
  };

  return (
    <div className={styles.reader}>
      <audio ref={pageSound} src="/audio/page-turn.wav" preload="auto" />
      <div className={styles.bar}>
        <nav
          className={styles.partSelector}
          ref={partsMenu}
          aria-label="التنقّل بين أجزاء المصحف"
          onKeyDown={(event) => {
            if (event.key === "Escape" && partsOpen) {
              setPartsOpen(false);
              partTrigger.current?.focus();
            } else if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
              event.stopPropagation();
              if (partsOpen) return;
              event.preventDefault();
              selectPart(juz + (event.key === "ArrowLeft" ? 1 : -1));
            }
          }}
        >
          <div className={styles.partRail}>
            <button
              type="button"
              className={styles.partStep}
              aria-label="الجزء السابق"
              disabled={juz === 1}
              onClick={() => selectPart(juz - 1)}
            >
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m8 5 5 5-5 5" /></svg>
              <span>السابق</span>
            </button>

            <button
              ref={partTrigger}
              type="button"
              className={styles.partTrigger}
              aria-expanded={partsOpen}
              aria-controls="mushaf-parts-list"
              onClick={() => setPartsOpen((value) => !value)}
            >
              <span className={styles.partIndex}>{numeral(juz).padStart(2, "٠")}</span>
              <span className={styles.partCurrent} aria-live="polite">
                <span className={styles.partName}>{JUZ_NAMES[juz - 1]}</span>
                <span className={styles.partPage}>صفحة {numeral(page)} من {numeral(LAST_PAGE)}</span>
              </span>
              <span className={styles.partBrowse}>
                <span>كل الأجزاء</span>
                <svg className={styles.partChevron} viewBox="0 0 20 20" aria-hidden="true">
                  <path d="m5 7.5 5 5 5-5" />
                </svg>
              </span>
            </button>

            <button
              type="button"
              className={styles.partStep}
              aria-label="الجزء التالي"
              disabled={juz === JUZ_NAMES.length}
              onClick={() => selectPart(juz + 1)}
            >
              <span>التالي</span>
              <svg viewBox="0 0 20 20" aria-hidden="true"><path d="m12 5-5 5 5 5" /></svg>
            </button>
          </div>

          <div className={styles.partPopover} id="mushaf-parts-list" hidden={!partsOpen} aria-label="اختر جزءًا">
            <div className={styles.popoverHeading}>
              <span>اختر الجزء</span>
              <span>يبدأ كل جزء من الصفحة الموضّحة</span>
            </div>
            <div className={styles.partsGrid}>
              {JUZ_NAMES.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  className={styles.partOption}
                  aria-pressed={juz === i + 1}
                  onClick={() => {
                    selectPart(i + 1);
                    partTrigger.current?.focus();
                  }}
                >
                  <span className={styles.optionIndex}>{numeral(i + 1).padStart(2, "٠")}</span>
                  <span className={styles.optionText}>
                    <span>{name}</span>
                    <small>صفحة {numeral(JUZ_FIRST_PAGE[i])}</small>
                  </span>
                  {juz === i + 1 ? <span className={styles.optionCurrent}>أنت هنا</span> : null}
                </button>
              ))}
            </div>
          </div>
        </nav>
      </div>

      <div className={styles.viewSwitch} role="group" aria-label="طريقة عرض المصحف"><button type="button" aria-pressed={!imageView} onClick={() => setImageView(false)}>عرض تفاعلي</button><button type="button" aria-pressed={imageView} onClick={() => { setImageView(true); setOpen(null); }}>عرض بالصورة</button></div>
      <div className={styles.sheetWrap}>
        <div className={styles.sheetSlot}>
          <div className={styles.sheet} ref={sheet}>
            <header className={styles.rubric}>
              <span>الجزء {numeral(juz)}</span>
              <span className={styles.rubricName}>{JUZ_NAMES[juz - 1]}</span>
              <span>
                {first ? surah(first.s).name : ""} {last && last.s !== first?.s ? `— ${surah(last.s).name}` : ""}
              </span>
            </header>

            {imageView ? <QuranPageArt page={page} /> : <div className={styles.text}>
              {current.verses.map((verse, i) => {
                const before = current.verses[i - 1];
                const begins = !before || before.s !== verse.s;
                const key = `${verse.s}:${verse.a}`;
                return (
                  <span key={key}>
                    {begins ? (
                      <>
                        <span className={styles.surahRule}>
                          <span className={styles.surahName}>{surah(verse.s).name}</span>
                          <span className={styles.surahMeta}>
                            {surah(verse.s).type} · {numeral(surah(verse.s).verses)} آية
                          </span>
                        </span>
                        {hasBismillah(verse.s) && verse.a === 1 ? (
                          <span className={styles.bismillah}>بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</span>
                        ) : null}
                      </>
                    ) : null}
                    <button
                      type="button"
                      className={`${styles.ayah} ${open?.s === verse.s && open?.a === verse.a ? styles.ayahOpen : ""}`}
                      onClick={() => setOpen(open?.s === verse.s && open?.a === verse.a ? null : verse)}
                      aria-expanded={open?.s === verse.s && open?.a === verse.a}
                    >
                      {verse.t}
                      <span className={`${styles.ornament} ui-star`} aria-label={`الآية ${numeral(verse.a)}`}>
                        <span className="ui-star__n">{numeral(verse.a)}</span>
                      </span>
                      {marked.includes(key) ? <span className={styles.dot} aria-label="محفوظة" /> : null}
                    </button>
                  </span>
                );
              })}
            </div>

            }
            <footer className={styles.folio}>
              <button type="button" className={styles.turn} onClick={() => turn(-1)} disabled={page === 1}>
                الصفحة السابقة
              </button>
              <span className={styles.number}>{numeral(page)}</span>
              <button type="button" className={styles.turn} onClick={() => turn(1)} disabled={page === LAST_PAGE}>
                الصفحة التالية
              </button>
            </footer>
          </div>
          <div className={styles.curlOverlay} ref={curlOverlay} aria-hidden="true" inert />
        </div>

        <aside className={styles.side}>
          <form
            className={styles.jump}
            onSubmit={(event) => {
              event.preventDefault();
              goTo(jump);
              setJump("");
            }}
          >
            <label htmlFor="page-jump">اذهب إلى صفحة</label>
            <div className={styles.jumpRow}>
              <input
                id="page-jump"
                inputMode="numeric"
                value={jump}
                onChange={(event) => setJump(event.target.value)}
                placeholder={`١ — ${numeral(LAST_PAGE)}`}
              />
              <button type="submit">اذهب</button>
            </div>
          </form>

          <div className={styles.panel}>
            {open ? (
              <>
                <p className={styles.panelHead}>
                  {surah(open.s).name} · الآية {numeral(open.a)}
                  <Link href={`/surahs/${open.s}#ayah-${open.a}`} className={styles.panelLink}>
                    في السورة
                  </Link>
                </p>
                <p className={styles.panelText}>{open.t}</p>
                <p className={styles.panelTafsir}>{tafsirOf(open.s, open.a) ?? "لا تفسير لهذه الآية في هذه النسخة."}</p>
                <div className={styles.panelActions}>
                  <button type="button" onClick={() => mark(open)}>
                    {marked.includes(`${open.s}:${open.a}`) ? "أزل العلامة" : "احفظ الآية"}
                  </button>
                  <PlayButton
                    track={{
                      id: `s${open.s}-a${open.a}-123-123`,
                      readerId: "123",
                      title: `${surah(open.s).name} · الآية ${numeral(open.a)}`,
                      subtitle: `مشاري العفاسي · الصفحة ${page}`,
                      src: ayahAudio(open.s, open.a),
                      cover: "/art/reciters/123.jpg",
                      href: `/surahs/${open.s}#ayah-${open.a}`,
                      mark: { s: open.s, a: open.a },
                    }}
                    label="تلاوة الآية"
                    variant="quiet"
                  />
                </div>
              </>
            ) : (
              <p className={styles.hint}>
                {imageView ? "هذه صورة الصفحة بتصميم بِيُسر. للقراءة التفصيلية أو التفسير والتلاوة اختر العرض التفاعلي." : "اختر آيةً لقراءة تفسيرها أو الاستماع إليها أو حفظها. تنقّل بين الصفحات بالسهمين أو بالأزرار أسفل الصفحة."}
              </p>
            )}
          </div>

          <div className={styles.legend}>
            <span>الصفحة {numeral(page)} من {numeral(LAST_PAGE)}</span>
            <span>{JUZ_NAMES[juz - 1]}</span>
          </div>
        </aside>
      </div>
    </div>
  );
}
