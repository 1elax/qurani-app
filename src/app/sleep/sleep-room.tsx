"use client";

import Link from "next/link";
import { BrandLogo, SITE_NAME } from "../../components/layout/brand-logo";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { ArrowRight01Icon, HeadphonesIcon, Maximize01Icon, Settings02Icon, StarsIcon, SunIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../../components/ui/icon";
import { PlayerBar } from "../../components/player/player-bar";
import { usePlayer, type Track } from "../../components/player/player-provider";
import { ayahAudio, ayahsOf } from "../../lib/corpus";
import { preferredRecording, READERS, readerById, surahTrack } from "../../lib/recitations";
import { SURAHS } from "../../content/surahs";
import { VerseLyrics } from "./verse-lyrics";
import styles from "./sleep.module.scss";

const STORAGE = "qurani-sleep-session";
const DEFAULT_READER = "123";

type Session = { surah: number; ayah: number | null; reader: string; recording: string; seconds: number };

const count = (n: number) => n.toLocaleString("ar-EG");

function formatTime(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function readSession(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE) ?? "null") as Session | null;
    if (!saved || !Number.isInteger(saved.surah) || !SURAHS[saved.surah - 1] ||
        typeof saved.reader !== "string" || typeof saved.recording !== "string" ||
        !Number.isFinite(saved.seconds) || saved.seconds < 0) return null;
    if (saved.ayah !== null && !ayahsOf(saved.surah).some(({ a }) => a === saved.ayah)) return null;
    return saved;
  } catch {
    return null;
  }
}

function saveSession(session: Session) {
  try { localStorage.setItem(STORAGE, JSON.stringify(session)); } catch { /* storage unavailable */ }
}

function verseTrack(surahId: number, ayah: number): Track {
  return {
    id: `sleep-ayah-${surahId}-${ayah}`,
    title: `سورة ${SURAHS[surahId - 1].name} · الآية ${count(ayah)}`,
    subtitle: "مشاري العفاسي",
    src: ayahAudio(surahId, ayah),
    cover: "/art/reciters/123.jpg",
    surahId,
    readerId: DEFAULT_READER,
    mark: { s: surahId, a: ayah },
    href: `/surahs/${surahId}#ayah-${ayah}`,
  };
}

export function SleepRoom({ initialSurah, initialAyah }: { initialSurah: number; initialAyah: number }) {
  const player = usePlayer();
  const [surahId, setSurahId] = useState(SURAHS[initialSurah - 1]?.id ?? 67);
  const [ayah, setAyah] = useState(() => String(
    initialAyah >= 1 && initialAyah <= (SURAHS[initialSurah - 1] ?? SURAHS[66]).verses ? initialAyah : 1,
  ));
  const [readerId, setReaderId] = useState(DEFAULT_READER);
  const [recordingId, setRecordingId] = useState("");
  const [timer, setTimer] = useState(0);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [last, setLast] = useState<Session | null>(null);
  const [shade, setShade] = useState(35);
  const [stars, setStars] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const [notice, setNotice] = useState("");
  const room = useRef<HTMLDivElement>(null);
  const memory = useRef<Session | null>(null);
  const reader = readerById(readerId) ?? READERS[0];
  const recording = reader.recordings.find(({ id }) => id === recordingId) ?? preferredRecording(reader);

  const track = player.track?.id.startsWith("sleep-") ? player.track : null;
  const shownSurah = SURAHS[(track?.surahId ?? surahId) - 1];
  const requestedAyah = Number(ayah);
  const validAyah = Number.isInteger(requestedAyah) && requestedAyah > 0 && requestedAyah <= SURAHS[surahId - 1].verses;
  const ownerPlaying = Boolean(track && player.playing);


  useEffect(() => {
    const id = requestAnimationFrame(() => {
      memory.current = readSession();
      setLast(memory.current);
    });
    return () => cancelAnimationFrame(id);
  }, []);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement === room.current);
    document.addEventListener("fullscreenchange", update);
    return () => document.removeEventListener("fullscreenchange", update);
  }, []);

  useEffect(() => {
    const deadline = player.sleepDeadline;
    if (!deadline) return;
    const update = () => setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    const frame = requestAnimationFrame(update);
    const interval = window.setInterval(update, 1000);
    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(interval);
    };
  }, [player.sleepDeadline]);

  useEffect(() => {
    if (!track?.surahId || player.duration <= 0) return;
    const ayah = track.mark?.a ?? null;
    const prev = memory.current;
    if (player.playing && prev?.surah === track.surahId && prev.ayah === ayah && Math.abs(prev.seconds - player.time) < 4) return;
    const next = {
      surah: track.surahId, ayah, reader: track.readerId ?? DEFAULT_READER,
      recording: track.recordingId ?? "", seconds: player.time,
    };
    memory.current = next;
    saveSession(next);
  }, [track, player.duration, player.playing, player.time]);

  const start = (session: Session, preserveTimer = false) => {
    const selected = readerById(session.reader) ?? reader;
    const take = selected.recordings.find(({ id }) => id === session.recording) ?? preferredRecording(selected);
    if (session.ayah === null) {
      const source = surahTrack(take, session.surah);
      player.play({ ...source, id: `sleep-${source.id}` }, undefined, { seconds: session.seconds, ordered: true });
    } else {
      const startAyah = session.ayah;
      const verses = ayahsOf(session.surah).filter(({ a }) => a >= startAyah);
      const queue = verses.map(({ a }) => verseTrack(session.surah, a));
      if (!queue.length) return;
      player.play(queue[0], queue, { seconds: session.seconds, ordered: true });
    }
    setNotice("");
    memory.current = session;
    setLast(session);
    saveSession(session);
    if (timer && (!preserveTimer || !player.sleepDeadline)) player.setSleepTimer(timer);
  };

  const sessionFor = (from: number | null): Session => ({
    surah: surahId, ayah: from, reader: from === null ? readerId : DEFAULT_READER,
    recording: from === null ? recording.id : "", seconds: 0,
  });

  const resume = () => {
    const session = memory.current;
    if (!session) return;
    setSurahId(session.surah);
    setAyah(String(session.ayah ?? 1));
    setReaderId(session.reader);
    setRecordingId(session.recording);
    start(session);
  };

  const toggle = () => {
    if (!player.track) { start(sessionFor(null)); return; }
    if (!player.playing && timer && !player.sleepDeadline) player.setSleepTimer(timer);
    player.toggle();
  };

  const changeTimer = (minutes: number) => {
    setTimer(minutes);
    if (ownerPlaying || player.sleepDeadline) player.setSleepTimer(minutes);
  };

  const share = async () => {
    const link = new URL("/sleep", window.location.origin);
    link.searchParams.set("surah", String(surahId));
    link.searchParams.set("ayah", String(requestedAyah));
    try {
      await navigator.clipboard.writeText(link.href);
      setNotice("نُسخ رابط الآية.");
    } catch {
      setNotice("تعذّر النسخ. يمكنك فتح رابط الآية من الأسفل.");
    }
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else if (room.current?.requestFullscreen) await room.current.requestFullscreen();
      else setNotice("ملء الشاشة غير متاح في هذا المتصفح.");
    } catch {
      setNotice("تعذّر فتح ملء الشاشة.");
    }
  };

  return (
    <div
      className={styles.room}
      data-sleep-room
      data-quiet={quiet}
      ref={room}
      style={{ "--sleep-shade": shade / 100 } as CSSProperties}
    >
      <header className={styles.header}>
        <Link href="/prayers"><Icon icon={ArrowRight01Icon} size={17} /> مكتبة التلاوات</Link>
        <Link href="/" aria-label={`${SITE_NAME} — الرئيسية`}><BrandLogo /></Link>
      </header>

      <div className={styles.scene}>
        {stars && <div className={styles.stars} aria-hidden="true" />}
        <section className={styles.listening} aria-labelledby="sleep-title">
          <header className={styles.listeningHead}>
            <div>
              <h1 id="sleep-title">الاستماع الليلي</h1>
              <p className={styles.subtitle}>{track ? track.subtitle : reader.name}</p>
            </div>
          </header>
          <VerseLyrics
            track={track}
            surah={shownSurah.id}
            name={shownSurah.name}
            previewAyah={validAyah ? requestedAyah : 1}
            time={player.time}
            seek={player.seek}
            playAyah={(number) => start({ ...sessionFor(number), surah: shownSurah.id }, true)}
          />
          {quiet && notice && <p className={styles.notice} role="status">{notice}</p>}
          {track && player.error && <p className={styles.notice} role="alert">تعذّر تشغيل التسجيل. اضغط زر التشغيل للمحاولة مرة أخرى.</p>}
          {player.sleepDeadline && remaining !== null && (
            <p className={styles.subtitle}>يتوقف التشغيل بعد <time dir="ltr">{formatTime(remaining)}</time></p>
          )}
        </section>

        {!quiet && (
          <section className={styles.panel} aria-labelledby="sleep-session">
            <h2 id="sleep-session"><Icon icon={HeadphonesIcon} size={21} /> جلسة التلاوة</h2>
            <div className={styles.fields}>
              <label>القارئ
                <select value={readerId} onChange={(event) => { setReaderId(event.target.value); setRecordingId(""); }}>
                  {READERS.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              <label>الرواية والتسجيل
                <select value={recording.id} onChange={(event) => setRecordingId(event.target.value)}>
                  {reader.recordings.map((item) => <option key={item.id} value={item.id}>{item.rewaya}</option>)}
                </select>
              </label>
            </div>
            <label>السورة
              <select value={surahId} onChange={(event) => { setSurahId(Number(event.target.value)); setAyah("1"); }}>
                {SURAHS.map((surah) => <option key={surah.id} value={surah.id}>{count(surah.id)} · {surah.name}</option>)}
              </select>
            </label>
            <div className={styles.fields}>
              <button type="button" className={styles.primary} onClick={() => start(sessionFor(null))}>تشغيل السورة</button>
              <button type="button" disabled={!last} onClick={resume}>استئناف آخر تلاوة</button>
            </div>

            <div className={styles.verseSettings}>
              <label>ابدأ من آية · بصوت مشاري العفاسي
                <input type="number" min={1} max={SURAHS[surahId - 1].verses} value={ayah} onChange={(event) => setAyah(event.target.value)} />
              </label>
              <div className={styles.fields}>
                <button type="button" disabled={!validAyah} onClick={() => start(sessionFor(requestedAyah))}>ابدأ من الآية</button>
                <button type="button" disabled={!validAyah} onClick={() => void share()}>نسخ رابط الآية</button>
              </div>
            </div>
            <label className={styles.timer}>مؤقّت النوم
              <select value={timer} onChange={(event) => changeTimer(Number(event.target.value))}>
                <option value={0}>دون مؤقّت</option>
                {[5, 15, 30, 45, 60].map((minutes) => <option key={minutes} value={minutes}>{count(minutes)} {minutes === 5 ? "دقائق" : "دقيقة"}</option>)}
              </select>
            </label>
            {notice && <p className={styles.notice} role="status">{notice}</p>}
            {validAyah && notice.startsWith("تعذّر النسخ") && <Link href={`/sleep?surah=${surahId}&ayah=${requestedAyah}`}>افتح رابط الآية</Link>}
          </section>
        )}
      </div>

      <div className={styles.dock}>
        <PlayerBar
          embedded
          preview={surahTrack(recording, surahId)}
          onToggle={toggle}
          extension={
            <div className={styles.tools} role="group" aria-label="أدوات العرض">
              <label className={styles.shadeControl}>
                <Icon icon={SunIcon} size={16} />
                <span>تعتيم الخلفية</span>
                <input type="range" className={styles.range} dir="rtl" value={shade} min={0} max={75}
                  style={{ "--range-fill": `${shade / 75 * 100}%` } as CSSProperties}
                  onChange={(event) => setShade(Number(event.target.value))} />
              </label>
              <button type="button" aria-pressed={stars} onClick={() => setStars((value) => !value)}>
                <Icon icon={StarsIcon} size={16} /> النجوم
              </button>
              <button type="button" aria-pressed={fullscreen} onClick={() => void toggleFullscreen()}>
                <Icon icon={Maximize01Icon} size={16} /> ملء الشاشة
              </button>
              <button type="button" aria-pressed={!quiet} onClick={() => setQuiet((value) => !value)}>
                <Icon icon={Settings02Icon} size={16} /> خيارات التلاوة
              </button>
            </div>
          }
        />
      </div>
    </div>
  );
}
