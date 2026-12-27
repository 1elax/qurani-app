"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { activityMediaUrl, isDiscordActivityHost } from "../../lib/activity-media";

/* One sound for the whole site: a single <audio> element lives here, so a
   recitation keeps playing while the reader walks from a surah to the
   mushaf, and every play button on every page feeds the same bar. */

export type Track = {
  id: string;
  title: string;
  subtitle: string;
  src: string;
  cover?: string;
  surahId?: number;
  readerId?: string;
  recordingId?: string;
  href?: string;
  /** an ayah this track can also save to المحفوظات */
  mark?: { s: number; a: number };
};

type Repeat = "off" | "all" | "one";
type PlayOptions = { seconds?: number; ordered?: boolean };

type PlayerValue = {
  track: Track | null;
  queue: Track[];
  index: number;
  speed: number;
  error: boolean;
  errorDetail: string;
  setSpeed: (speed: number) => void;
  playNext: (track: Track) => void;
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: Repeat;
  play: (track: Track, queue?: Track[], options?: PlayOptions) => void;
  sleepDeadline: number | null;
  setSleepTimer: (minutes: number) => void;
  toggle: () => void;
  seek: (seconds: number) => void;
  step: (direction: -1 | 1) => void;
  setVolume: (value: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  stop: () => void;
};

const PlayerContext = createContext<PlayerValue | null>(null);

const VOLUME_KEY = "qurani-volume";

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const resumeAt = useRef<{ src: string; seconds: number } | null>(null);
  const [queue, setQueue] = useState<Track[]>([]);
  const [speed, setSpeed] = useState(1);
  const [error, setError] = useState(false);
  const [errorDetail, setErrorDetail] = useState("");
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<Repeat>("off");
  const [ordered, setOrdered] = useState(false);
  const [sleepDeadline, setSleepDeadline] = useState<number | null>(null);
  const queueRepeat = ordered ? "off" : repeat;

  const setSleepTimer = useCallback((minutes: number) => {
    setSleepDeadline(minutes > 0 ? Date.now() + minutes * 60_000 : null);
  }, []);

  useEffect(() => {
    if (sleepDeadline === null) return;
    let timer = 0;
    const expire = () => {
      window.clearTimeout(timer);
      const remaining = sleepDeadline - Date.now();
      if (remaining > 0) {
        timer = window.setTimeout(expire, remaining);
        return;
      }
      audio.current?.pause();
      setPlaying(false);
      setSleepDeadline(null);
    };
    timer = window.setTimeout(expire, Math.max(0, sleepDeadline - Date.now()));
    document.addEventListener("visibilitychange", expire);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", expire);
    };
  }, [sleepDeadline]);

  const track = queue[index] ?? null;

  /* The volume survives a reload; the sound still waits for a press. */
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const stored = window.localStorage.getItem(VOLUME_KEY);
        if (stored !== null && Number(stored) >= 0 && Number(stored) <= 1) setVolumeState(Number(stored));
        const rate = Number(window.localStorage.getItem("qurani-speed"));
        if ([0.75, 1, 1.25, 1.5, 2].includes(rate)) setSpeed(rate);
      } catch {
        /* a private window may refuse */
      }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    if (audio.current) audio.current.playbackRate = speed;
  }, [speed]);

  useEffect(() => {
    const el = audio.current;
    if (!el || !track) return;
    if (el.dataset.src === track.src && !el.error) return;
    el.dataset.src = track.src;
    el.src = activityMediaUrl(track.src);
    el.load();
  }, [track]);

  const play = useCallback((next: Track, list?: Track[], options?: PlayOptions) => {
    const seconds = options?.seconds ?? 0;
    const element = audio.current;
    resumeAt.current = seconds > 0 ? { src: next.src, seconds } : null;
    if (options && element?.dataset.src === next.src && Number.isFinite(element.duration)) {
      element.currentTime = Math.min(seconds, Math.max(0, element.duration - 0.1));
      setTime(element.currentTime);
      resumeAt.current = null;
    }
    setOrdered(options?.ordered ?? false);
    const at = list?.findIndex((item) => item.id === next.id) ?? -1;
    const nextQueue = at >= 0 && list ? list : [next];
    setError(false);
    setErrorDetail("");
    setQueue(nextQueue);
    setIndex(Math.max(0, at));
    if (element && isDiscordActivityHost()) {
      const mapped = activityMediaUrl(next.src);
      if (element.dataset.src !== next.src || element.error || element.getAttribute("src") !== mapped) {
        element.dataset.src = next.src;
        element.src = mapped;
        element.load();
      }
      void element.play().catch((reason: unknown) => {
        if (element.dataset.src !== next.src || !element.paused) return;
        const name = reason instanceof DOMException ? reason.name : "PlaybackError";
        if (name === "AbortError") return;
        setErrorDetail(name === "NotAllowedError" ? "السياسة الصوتية لديسكورد منعت التشغيل (NotAllowedError)." : "تعذّر بدء الصوت (" + name + ").");
        setError(true);
        setPlaying(false);
      });
    }
    setPlaying(true);
  }, []);

  useEffect(() => {
    const el = audio.current;
    if (!el) return;
    if (!track) {
      if (el.hasAttribute("src")) {
        el.removeAttribute("src");
        delete el.dataset.src;
        el.load();
      }
      return;
    }
    if (!playing) {
      el.pause();
      return;
    }
    if (el.error) el.load();
    let active = true;
    void el.play().catch((reason: unknown) => {
      if (!active) return;
      const name = reason instanceof DOMException ? reason.name : "PlaybackError";
      if (name === "AbortError" && isDiscordActivityHost()) return;
      setErrorDetail((name === "NotAllowedError" ? "السياسة الصوتية لديسكورد منعت التشغيل" : "تعذّر بدء التلاوة") + " (" + name + ").");
      setPlaying(false);
      setError(true);
    });
    return () => { active = false; };
  }, [playing, track]);

  const step = useCallback(
    (direction: -1 | 1) => {
      setError(false);
      if (!ordered && shuffle && direction === 1 && queue.length > 1) {
        const offset = 1 + Math.floor(Math.random() * (queue.length - 1));
        setIndex((index + offset) % queue.length);
      } else {
        const next = index + direction;
        if (queue.length && queueRepeat === "all") setIndex((next + queue.length) % queue.length);
        else if (next >= 0 && next < queue.length) setIndex(next);
      }
      setPlaying(true);
    },
    [index, ordered, queue.length, queueRepeat, shuffle],
  );

  const handleEnded = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    if (queueRepeat === "one" || (queueRepeat === "all" && queue.length === 1)) {
      el.currentTime = 0;
      void el.play().catch(() => { setPlaying(false); setError(true); });
      return;
    }
    if (index < queue.length - 1 || queueRepeat === "all") {
      step(1);
      return;
    }
    el.currentTime = 0;
    setPlaying(false);
    setTime(0);
  }, [index, queue.length, queueRepeat, step]);

  const value = useMemo<PlayerValue>(
    () => ({
      track,
      queue,
      index,
      speed,
      error,
      errorDetail,
      setSpeed: (rate) => {
        setSpeed(rate);
        try { localStorage.setItem("qurani-speed", String(rate)); } catch { /* storage unavailable */ }
      },
      playNext: (item) => {
        if (!track) { setQueue([item]); setIndex(0); return; }
        if (item.id === track.id) return;
        const remaining = queue.filter(({ id }) => id !== item.id);
        const current = remaining.findIndex(({ id }) => id === track.id);
        remaining.splice(current + 1, 0, item);
        setQueue(remaining);
        setIndex(current);
      },
      playing,
      time,
      duration,
      volume,
      muted,
      shuffle,
      repeat,
      play,
      sleepDeadline,
      setSleepTimer,
      toggle: () => {
        setError(false);
        setErrorDetail("");
        const el = audio.current;
        if (isDiscordActivityHost() && el && track && !playing) {
          if (el.error) el.load();
          void el.play().catch((reason: unknown) => {
            const name = reason instanceof DOMException ? reason.name : "PlaybackError";
            if (name !== "AbortError" && el.paused) {
              setErrorDetail(name === "NotAllowedError" ? "السياسة الصوتية لديسكورد منعت التشغيل (NotAllowedError)." : "تعذّر بدء الصوت (" + name + ").");
              setError(true); setPlaying(false);
            }
          });
        }
        setPlaying((v) => !v);
      },
      seek: (seconds: number) => {
        const el = audio.current;
        if (!el || !Number.isFinite(el.duration) || !Number.isFinite(seconds)) return;
        el.currentTime = Math.min(el.duration, Math.max(0, seconds));
        setTime(el.currentTime);
      },
      step,
      setVolume: (next: number) => {
        const clamped = Math.min(1, Math.max(0, next));
        setVolumeState(clamped);
        setMuted(false);
        try {
          window.localStorage.setItem(VOLUME_KEY, String(clamped));
        } catch {
          /* ignore */
        }
      },
      toggleMute: () => setMuted((v) => !v),
      toggleShuffle: () => setShuffle((v) => !v),
      cycleRepeat: () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
      stop: () => {
        setSleepDeadline(null);
        setPlaying(false);
        setQueue([]);
        setIndex(0);
        setTime(0);
        setDuration(0);
        setError(false);
      },
    }),
    [track, queue, index, speed, error, errorDetail, playing, time, duration, volume, muted, shuffle, repeat, play, sleepDeadline, setSleepTimer, step],
  );

  return (
    <PlayerContext.Provider value={value}>
      {children}
      <audio
        ref={audio}
        preload="none"
        onLoadStart={() => { setTime(0); setDuration(0); }}
        onDurationChange={({ currentTarget }) => {
          setDuration(Number.isFinite(currentTarget.duration) ? currentTarget.duration : 0);
        }}
        onTimeUpdate={({ currentTarget }) => {
          setTime(currentTarget.currentTime);
          if (Number.isFinite(currentTarget.duration)) setDuration(currentTarget.duration);
        }}
        onLoadedMetadata={(event) => {
          const element = event.currentTarget;
          const total = Number.isFinite(element.duration) ? element.duration : 0;
          setDuration(total);
          const pending = resumeAt.current;
          if (pending && pending.src === element.dataset.src && total > 0) {
            resumeAt.current = null;
            element.currentTime = Math.min(pending.seconds, Math.max(0, total - 0.1));
            setTime(element.currentTime);
          }
        }}
        onEnded={handleEnded}
        onError={() => {
          if (audio.current?.error) {
            const code = audio.current.error.code;
            const details: Record<number, string> = { 1: "تم إيقاف الطلب", 2: "مشكلة اتصال بمصدر التلاوة", 3: "تعذّر فك ترميز الصوت", 4: "صيغة الصوت أو مصدره غير متاح" };
            setErrorDetail((details[code] || "تعذّر تشغيل الصوت") + " (MEDIA " + code + ").");
            setError(true); setPlaying(false);
          }
        }}
      />
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const value = useContext(PlayerContext);
  if (!value) throw new Error("usePlayer must be used inside PlayerProvider");
  return value;
}

export const PLAYER_HEIGHT = "var(--player-height, 0px)";
