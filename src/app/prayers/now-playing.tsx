"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Bookmark01Icon, BookOpen01Icon, HeadphonesIcon, Maximize01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../../components/ui/icon";
import { usePlayer, type Track } from "../../components/player/player-provider";
import { readerById } from "../../lib/recitations";
import styles from "./page.module.scss";
import { activityMediaUrl } from "../../lib/activity-media";

type Verse = { s: number; a: number; t: string };
type Timing = [number, number, number];

function verseArtwork(surah: number, verse: number): CSSProperties {
  // A stable composition for each verse, using one shared decorative image.
  const accent = (surah * 29 + verse * 17) % 31;
  return {
    "--verse-x": `${18 + (surah - 1) * 64 / 113}%`,
    "--verse-y": `${12 + (verse - 1) * 76 / 285}%`,
    "--verse-light": `hsl(${20 + accent} 51% 42% / 0.58)`,
  } as CSSProperties;
}

export function NowPlaying({ saved, onSave, activity = false }: { saved: boolean; onSave: (track: Track) => void; activity?: boolean }) {
  const { track, time, seek, error, errorDetail } = usePlayer();
  const [verses, setVerses] = useState<Verse[]>([]);
  const [timingResult, setTimings] = useState<Timing[] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const section = useRef<HTMLElement>(null);
  const verseList = useRef<HTMLOListElement>(null);
  const activeVerse = useRef<HTMLLIElement>(null);
  const surahId = track?.surahId ?? track?.mark?.s;
  const ayahNumber = track?.mark?.a;
  const recording = readerById(track?.readerId ?? "")?.recordings.find(({ id }) => id === track?.recordingId);
  const recordingCode = recording ? new URL(recording.server).pathname.split("/").filter(Boolean).slice(-2).join("/") : null;

  useEffect(() => {
    if (!surahId) return;
    let active = true;
    void import("../../data/quran.json").then(({ default: quran }) => {
      if (active) {
        setVerses(quran.verses
          .filter(({ s, a }) => s === surahId && (!ayahNumber || a === ayahNumber))
          .map((verse) => verse.s === 1 && verse.a === 1 ? { ...verse, t: verse.t || quran.bismillah } : verse));
      }
    });
    return () => { active = false; };
  }, [surahId, ayahNumber]);

  useEffect(() => {
    if (!recordingCode || !surahId || ayahNumber) return;
    const controller = new AbortController();
    void fetch(activityMediaUrl(`https://api.mp3quran.net/v4/recitations/${recordingCode}/surahs/${surahId}/ayah-timings`), { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) return [];
        const body = await response.json();
        return Array.isArray(body.data?.ayahs) ? body.data.ayahs as Timing[] : [];
      })
      .then((rows) => { if (!controller.signal.aborted) setTimings(rows); })
      .catch(() => { if (!controller.signal.aborted) setTimings([]); });
    return () => controller.abort();
  }, [ayahNumber, recordingCode, surahId]);

  const timings = timingResult ?? [];
  const timingPending = Boolean(recordingCode && surahId && !ayahNumber && timingResult === null);
  const current = ayahNumber ?? timings.find(([verse, start, end]) => verse > 0 && time * 1000 >= start && time * 1000 < end)?.[0];
  const previewStart = current ? Math.max(0, verses.findIndex(({ a }) => a === current)) : 0;

  useEffect(() => {
    const list = verseList.current;
    const row = activeVerse.current;
    if (expanded && list && row) {
      const top = row.getBoundingClientRect().top - list.getBoundingClientRect().top;
      if (top < 0 || top + row.offsetHeight > list.clientHeight) list.scrollTop += top;
    }
  }, [current, expanded]);

  if (!track) {
    return (
      <div className={styles.idle}>
        <Icon icon={HeadphonesIcon} size={36} />
        <strong>اختر تلاوة للاستماع</strong>
        <p>يظهر هنا اسم القارئ ونصّ الآيات أثناء التشغيل.</p>
      </div>
    );
  }

  return (
    <div id="now-playing" className={styles.nowPlaying}>
      <div
        className={styles.cover}
        data-verse-cover={ayahNumber ? true : undefined}
        style={surahId && ayahNumber ? verseArtwork(surahId, ayahNumber) : undefined}
      >
        {!ayahNumber && <Image src={track.cover ?? "/art/cover-arch.svg"} alt="" fill unoptimized={track.readerId === "118"} sizes="(max-width: 850px) 100vw, 350px" />}
        <div>
          <h2>{track.title}</h2>
          {track.readerId ? <Link href={`${activity ? "/activity" : "/prayers"}/${track.readerId}`}>{track.subtitle}</Link> : <p>{track.subtitle}</p>}
        </div>
        {track.recordingId && <button type="button" className={styles.saveTrack} aria-pressed={saved} aria-label={saved ? "أزل التلاوة من المحفوظات" : "احفظ التلاوة"} onClick={() => onSave(track)}><Icon icon={Bookmark01Icon} size={20} /></button>}
      </div>
      {error && <p role="alert" className={styles.empty}>تعذّر تشغيل التسجيل. حاول تشغيله مرة أخرى.{activity && errorDetail && <small style={{ display: "block" }}>{errorDetail}</small>}</p>}
      {surahId && (
        <section ref={section} className={styles.versePanel} aria-label="آيات التلاوة">
          <div className={styles.sectionHeading}>
            <h3><Icon icon={BookOpen01Icon} size={18} /> {expanded ? "آيات السورة" : "معاينة الآيات"}</h3>
            <div className={styles.verseActions}>
              {verses.length > 3 && <button type="button" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{expanded ? "عرض أقل" : "عرض الكل"}</button>}
              <button type="button" className={styles.fullscreen} aria-label="ملء الشاشة للآيات" onClick={() => {
                if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}); return; }
                setExpanded(true);
                void section.current?.requestFullscreen?.().catch(() => {});
              }}><Icon icon={Maximize01Icon} size={17} /></button>
            </div>
          </div>
          <p className={styles.verseNote}>{ayahNumber ? "رواية حفص عن عاصم" : timingPending ? "جارٍ تحميل توقيت الآيات…" : timings.length ? "نص حفص · اضغط على آية للانتقال إلى توقيتها" : "نص حفص · عرض الآيات من دون مزامنة"}</p>
          <ol className={styles.verses} ref={verseList} data-expanded={expanded || undefined}>
            {(expanded ? verses : verses.slice(previewStart, previewStart + 3)).map(({ a, t }) => {
              const timing = timings.find(([verse]) => verse === a);
              return (
                <li
                  key={a}
                  ref={a === current ? activeVerse : undefined}
                  aria-current={a === current ? "true" : undefined}
                  style={verseArtwork(surahId, a)}
                >
                  {timing ? <button type="button" onClick={() => seek(timing[1] / 1000)}>{t} <small>﴿{a.toLocaleString("ar")}﴾</small></button> : <span>{t} <small>﴿{a.toLocaleString("ar")}﴾</small></span>}
                </li>
              );
            })}
          </ol>
          {!activity && track.href && <Link className={styles.source} href={track.href}>افتح صفحة السورة</Link>}
        </section>
      )}
    </div>
  );
}
