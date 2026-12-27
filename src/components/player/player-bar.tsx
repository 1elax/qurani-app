"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowUpLeft01Icon,
  Bookmark01Icon,
  Cancel01Icon,
  NextIcon,
  PauseIcon,
  PlayIcon,
  PreviousIcon,
  Queue01Icon,
  RepeatIcon,
  ShuffleIcon,
  VolumeHighIcon,
  VolumeMuteIcon,
} from "@hugeicons/core-free-icons";
import { Icon } from "../ui/icon";
import { usePlayer, type Track } from "./player-provider";
import { isMarked, saveMark, dropMark } from "../../lib/bookmarks";
import styles from "./player-bar.module.scss";

const clock = (seconds: number) => {
  if (!Number.isFinite(seconds) || seconds <= 0) return "0:00";
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
};

/* The bar. It sits on the bottom edge like a record deck pulled out from
   under the page: it appears with the first sound, follows the scroll in
   two sizes, and never covers what is being read. */
type PlayerBarProps = {
  embedded?: boolean;
  preview?: Track;
  onToggle?: () => void;
  extension?: ReactNode;
};

export function PlayerBar({ embedded = false, preview, onToggle, extension }: PlayerBarProps = {}) {
  const player = usePlayer();
  const activity = usePathname().startsWith("/activity");
  const [compact, setCompact] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const queueId = useId();
  const volume = player.muted ? 0 : player.volume;
  const silent = volume === 0;
  const [saved, setSaved] = useState(false);
  const bar = useRef<HTMLDivElement | null>(null);
  const lastY = useRef(-1);
  const mark = player.track?.mark;
  const hasTrack = Boolean(player.track);

  useEffect(() => {
    const frame = requestAnimationFrame(() => setSaved(mark ? isMarked(mark.s, mark.a) : false));
    return () => cancelAnimationFrame(frame);
  }, [mark, player.track?.id]);

  /* The scroll is the second playhead: down the page the deck narrows to a
     strip, up the page it opens again. Both moves are slow and quiet. */
  useEffect(() => {
    if (embedded || !player.track) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        const y = window.scrollY;
        /* the first reading only sets the mark, so a page opened halfway
           down does not collapse the deck before the reader has moved */
        if (lastY.current < 0) {
          lastY.current = y;
          setCompact(y > 200);
          return;
        }
        if (y > lastY.current + 4 && y > 200) setCompact(true);
        if (y < lastY.current - 4 || y < 80) setCompact(false);
        lastY.current = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [embedded, player.track]);

  /* The page keeps its last line above the deck. */
  useEffect(() => {
    const deck = bar.current;
    if (embedded || !hasTrack || !deck) return;
    const updateHeight = () => document.documentElement.style.setProperty("--player-height", `${deck.offsetHeight}px`);
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(deck);
    return () => {
      observer.disconnect();
      document.documentElement.style.setProperty("--player-height", "0px");
    };
  }, [embedded, hasTrack]);

  const track = player.track ?? preview;
  if (!track) return null;
  const progress = player.duration > 0 ? Math.min(1, player.time / player.duration) : 0;

  const toggleSave = () => {
    if (!mark) return;
    if (saved) {
      dropMark(mark.s, mark.a);
      setSaved(false);
    } else {
      saveMark({ s: mark.s, a: mark.a, at: Date.now() });
      setSaved(true);
    }
  };

  return (
    <div
      data-player-bar={embedded ? undefined : true}
      className={styles.deck}
      data-embedded={embedded || undefined}
      data-extended={embedded && Boolean(extension) || undefined}
      data-compact={!embedded && compact ? "true" : undefined}
      ref={bar}
      role="region"
      aria-label="مشغّل التلاوة"
    >
      {queueOpen ? (
        <div id={queueId} className={styles.queue}>
          <p className={styles.queueTitle}>القائمة</p>
          <ol className={styles.queueList}>
            {player.queue.map((item, at) => (
              <li key={`${item.id}-${at}`}>
                <button
                  type="button"
                  className={styles.queueItem}
                  data-current={item.id === track.id ? "true" : undefined}
                  onClick={() => player.play(item, player.queue)}
                >
                  <span className={styles.queueName}>{item.title}</span>
                  <span className={styles.queueMeta}>{item.subtitle}</span>
                </button>
              </li>
            ))}
          </ol>
        </div>
      ) : null}

      <div className={styles.info}>
        <span className={styles.cover} aria-hidden="true">
          {track.cover ? <Image src={track.cover} alt="" width={54} height={54} unoptimized={track.readerId === "118"} /> : null}
        </span>
        <Link className={styles.text} href={activity ? "/activity#now-playing" : "/prayers#now-playing"}>
          <span className={styles.title}>{track.title}</span>
          <span className={styles.subtitle}>{track.subtitle}</span>
        </Link>
        {mark ? (
          <button
            type="button"
            className={styles.mini}
            onClick={toggleSave}
            aria-pressed={saved}
            aria-label={saved ? "إزالة من المحفوظات" : "احفظ هذه الآية"}
            data-on={saved ? "true" : undefined}
          >
            <Icon icon={Bookmark01Icon} size={19} />
          </button>
        ) : null}
        <button type="button" className={styles.mini} disabled={!hasTrack} onClick={() => { setQueueOpen(false); player.stop(); }} aria-label="أغلق المشغّل">
          <Icon icon={Cancel01Icon} size={19} />
        </button>
      </div>

      <div className={styles.centre}>
        <div className={styles.transport}>
          <button
            type="button"
            className={styles.key}
            onClick={player.toggleShuffle}
            aria-pressed={player.shuffle}
            aria-label="تشغيل عشوائي"
            data-on={player.shuffle ? "true" : undefined}
          >
            <Icon icon={ShuffleIcon} size={18} />
          </button>
          <button type="button" className={styles.key} disabled={embedded && !hasTrack} onClick={() => player.step(-1)} aria-label="السابق">
            <Icon icon={PreviousIcon} size={19} />
          </button>
          <button
            type="button"
            className={styles.play}
            onClick={onToggle ?? player.toggle}
            aria-label={player.playing ? "إيقاف التلاوة مؤقتًا" : "تشغيل التلاوة"}
          >
            <Icon icon={player.playing ? PauseIcon : PlayIcon} size={22} strokeWidth={1.8} />
          </button>
          <button type="button" className={styles.key} disabled={embedded && !hasTrack} onClick={() => player.step(1)} aria-label="التالي">
            <Icon icon={NextIcon} size={19} />
          </button>
          <button
            type="button"
            className={styles.key}
            onClick={player.cycleRepeat}
            aria-label={`التكرار: ${player.repeat === "off" ? "مغلق" : player.repeat === "all" ? "الكل" : "التلاوة الحالية"}`}
            data-on={player.repeat !== "off" ? "true" : undefined}
          >
            <Icon icon={RepeatIcon} size={18} />
          </button>
        </div>

        <div className={styles.timeline}>
          <span className={styles.time}>{clock(player.time)}</span>
          <input
            className={styles.range}
            type="range"
            min={0}
            max={player.duration || 1}
            step={0.1}
            disabled={player.duration <= 0}
            value={Math.min(player.time, player.duration || 0)}
            onChange={(event) => player.seek(Number(event.target.value))}
            aria-label="موضع التلاوة"
            style={{ ["--fill" as string]: `${progress * 100}%` }}
          />
          <span className={styles.time}>{clock(player.duration)}</span>
        </div>
      </div>

      <div className={styles.tools} role="group" aria-label="أدوات المشغّل"
        onKeyDown={(event) => { if (event.key === "Escape") setQueueOpen(false); }}>
        <button
          type="button"
          className={styles.mini}
          onClick={() => setQueueOpen((v) => !v)}
          aria-expanded={queueOpen}
          aria-controls={queueOpen ? queueId : undefined}
          disabled={!hasTrack}
          data-on={queueOpen || undefined}
          aria-label="قائمة التشغيل"
          title="قائمة التشغيل"
        >
          <Icon icon={Queue01Icon} size={19} />
        </button>
        <div className={styles.volume}>
          <button type="button" className={styles.mini}
            onClick={() => player.volume === 0 ? player.setVolume(0.85) : player.toggleMute()}
            aria-label={silent ? "إلغاء كتم الصوت" : "كتم الصوت"}
            title={silent ? "إلغاء كتم الصوت" : "كتم الصوت"}>
            <Icon icon={silent ? VolumeMuteIcon : VolumeHighIcon} size={19} />
          </button>
          <input
            className={styles.range}
            type="range"
            min={0}
            max={1}
            step={0.01}
            dir="ltr"
            value={volume}
            onChange={(event) => player.setVolume(Number(event.target.value))}
            aria-label="مستوى الصوت"
            aria-valuetext={`${Math.round(volume * 100).toLocaleString("ar-EG")}٪`}
            style={{ ["--fill" as string]: `${volume * 100}%` }}
          />
        </div>
        {!activity && track.href ? (
          <Link href={track.href} className={styles.mini} aria-label="افتح موضع التلاوة" title="افتح موضع التلاوة">
            <Icon icon={ArrowUpLeft01Icon} size={18} />
          </Link>
        ) : null}
      </div>
      {embedded && extension && <div className={styles.extension}>{extension}</div>}
    </div>
  );
}
