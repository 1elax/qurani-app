"use client";

import { useEffect, useMemo, useState } from "react";
import { BISMILLAH, ayahsOf } from "../../lib/corpus";
import { readerById } from "../../lib/recitations";
import type { Track } from "../../components/player/player-provider";
import styles from "./sleep.module.scss";

type Span = [number, number, number];
type WordSpan = [number, number, number, number];
type TextRow = [number, [number, string][]];
type Timing = { key: string; ayahs: Span[]; words: WordSpan[]; text: TextRow[] };

const api = "https://api.mp3quran.net/v4";

async function getRows(path: string, field: string, signal: AbortSignal): Promise<unknown[]> {
  try {
    const response = await fetch(api + path, { signal });
    if (!response.ok) return [];
    const body = await response.json();
    const rows = body.data?.[field];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function isSpan(row: unknown): row is Span {
  return Array.isArray(row) && row.length >= 3 &&
    Number.isInteger(row[0]) && Number.isFinite(row[1]) && Number.isFinite(row[2]) &&
    row[1] >= 0 && row[2] > row[1];
}

function isWordSpan(row: unknown): row is WordSpan {
  return Array.isArray(row) && row.length >= 4 && Number.isInteger(row[0]) &&
    Number.isInteger(row[1]) && row[1] >= 1 && Number.isFinite(row[2]) && Number.isFinite(row[3]) &&
    row[2] >= 0 && row[3] > row[2];
}

function isTextRow(row: unknown): row is TextRow {
  return Array.isArray(row) && Number.isInteger(row[0]) && Array.isArray(row[1]) &&
    row[1].every((token: unknown) => Array.isArray(token) && Number.isInteger(token[0]) && typeof token[1] === "string");
}

function comparable(word: string) {
  return word.normalize("NFKD")
    .replace(/[\p{Mark}\u0640\u06d6-\u06ed]/gu, "")
    .replace(/ٱ/g, "ا").replace(/ى/g, "ي");
}

function verseText(surah: number, ayah: number, text: string) {
  return text || (surah === 1 && ayah === 1 ? BISMILLAH : "");
}

function activeWords(text: string, source: TextRow | undefined, position: number | undefined) {
  if (!source || position === undefined) return text;
  const chunks = text.split(/(\s+)/);
  const tokens = chunks.map(comparable).filter((token) => /\p{Letter}/u.test(token));
  if (tokens.length !== source[1].length || tokens.some((token, i) => token !== comparable(source[1][i][1]))) return text;

  let index = 0;
  return chunks.map((chunk, i) => {
    if (!/\p{Letter}/u.test(comparable(chunk))) return chunk;
    const active = source[1][index++][0] === position;
    return <span key={i} data-current={active || undefined}>{chunk}</span>;
  });
}

export function VerseLyrics({
  track,
  surah,
  name,
  previewAyah,
  time,
  seek,
  playAyah,
}: {
  track: Track | null;
  surah: number;
  name: string;
  previewAyah: number;
  time: number;
  seek: (seconds: number) => void;
  playAyah: (ayah: number) => void;
}) {
  const verses = useMemo(() => ayahsOf(surah), [surah]);
  const [result, setResult] = useState<Timing>();
  const recording = readerById(track?.readerId ?? "")?.recordings.find(({ id }) => id === track?.recordingId);
  const timedRecording = recording?.rewaya.includes("حفص") ? recording : undefined;
  const code = timedRecording ? new URL(timedRecording.server).pathname.split("/").filter(Boolean).slice(-2).join("/") : "";
  const key = code ? `${code}/${surah}` : "";

  useEffect(() => {
    if (!key) return;
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]);
    const path = `/recitations/${code}/surahs/${surah}`;

    void Promise.all([
      getRows(`${path}/ayah-timings`, "ayahs", signal),
      getRows(`${path}/word-timings`, "words", signal),
      getRows(`/surahs/${surah}/text`, "ayahs", signal),
    ]).then(([ayahs, words, text]) => {
      if (!controller.signal.aborted) {
        setResult({ key, ayahs: ayahs.filter(isSpan), words: words.filter(isWordSpan), text: text.filter(isTextRow) });
      }
    });

    return () => controller.abort();
  }, [code, key, surah]);

  const timings = key && result?.key === key ? result : undefined;
  const milliseconds = time * 1000;
  const active = timings?.ayahs.find(([number, start, end]) => number > 0 && milliseconds >= start && milliseconds < end);
  const basmalah = timings?.ayahs.some(([number, start, end]) => number === 0 && milliseconds >= start && milliseconds < end);
  const previous = timings?.ayahs.findLast(([number, start]) => number > 0 && milliseconds >= start);
  const ayah = track?.mark?.a ?? active?.[0] ?? previous?.[0] ?? (track ? 1 : previewAyah);
  const index = verses.findIndex(({ a }) => a === ayah);
  if (index < 0) return null;

  const word = active && timings?.words.findLast(([number, , start, end]) =>
    number === ayah && milliseconds >= start && milliseconds < end);
  const source = timings?.text.find(([number]) => number === ayah);
  const description = track?.mark ? "" : key && !timings ? " · جارٍ تحميل التوقيت" :
    timings?.ayahs.length ? "" : track ? " · التزامن غير متاح لهذا التسجيل" : " · معاينة";

  const neighbor = (entry: typeof verses[number] | undefined) => {
    if (!entry) return null;
    const text = verseText(surah, entry.a, entry.t);
    const timing = timings?.ayahs.find(([number]) => number === entry.a);
    const jump = track?.mark ? () => playAyah(entry.a) : timing ? () => seek(timing[1] / 1000) : null;

    return jump ? (
      <button type="button" className={styles.lyricsNeighbor} onClick={jump}
        aria-label={`انتقل إلى الآية ${entry.a.toLocaleString("ar-EG")}`}>
        {text}
      </button>
    ) : <p className={styles.lyricsNeighbor}>{text}</p>;
  };

  const coverAyah = basmalah ? 0 : ayah;

  return (
    <div className={styles.lyrics} aria-label="آيات التلاوة">
      {!basmalah && neighbor(verses[index - 1])}
      <blockquote key={`verse:${surah}:${coverAyah}`} className={styles.verse} aria-current="true">
        {basmalah ? BISMILLAH : activeWords(verseText(surah, ayah, verses[index].t), source, word?.[1])}
      </blockquote>
      {neighbor(verses[basmalah ? index : index + 1])}
      <p className={styles.subtitle}>سورة {name} · {basmalah ? "البسملة" : `الآية ${ayah.toLocaleString("ar-EG")}`}{description}</p>
    </div>
  );
}
