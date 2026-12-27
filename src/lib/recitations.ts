import type { Track } from "../components/player/player-provider";
import { SURAHS } from "../content/surahs";
import reciters from "../data/reciters.json";

export type Recording = (typeof reciters)[number];
export type Reader = { id: string; name: string; recordings: Recording[] };

const readers = new Map<string, Reader>();
for (const recording of reciters) {
  const id = recording.id.split("-")[0];
  const reader = readers.get(id) ?? { id, name: recording.name.trim(), recordings: [] };
  reader.recordings.push(recording);
  readers.set(id, reader);
}

export const READERS = [...readers.values()];
export const readerById = (id: string) => readers.get(id);

export const PORTRAITS: Record<string, { file: string; source: string; credit: string }> = {
  "51": { file: "51.png", source: "Abdel_Basit_Abdel_Samad_1955.png", credit: "Wikimedia Commons · Public domain" },
  "102": { file: "102.jpg", source: "Maher_Al_Mueaqly.jpg", credit: "الشيخ هيثم الدخين · CC BY-SA 3.0" },
  "112": { file: "112.jpg", source: "Elminshwey.jpg", credit: "Wikimedia Commons · Public domain" },
  "118": { file: "118.png", source: "بطاقة_شخصية_لمحمود_خليل_الحصري.png", credit: "Egyptian Government · Public domain" },
  "123": { file: "123.jpg", source: "Мишари_Рашид.jpg", credit: "quranic.ru · Copyrighted free use" },
  "54": { file: "54.jpg", source: "Abdul-Rahman_Al-Sudais_(Cropped,_2011).jpg", credit: "Prime Minister’s Office · GODL-India" },
  "31": { file: "31.png", source: "Saud_Shuraim_doing_the_Khutbah.png", credit: "Sobi2203 · CC BY-SA 4.0" },
};

export const FEATURED_READERS = ["123", "102", "112", "54", "51", "118", "31"].flatMap((id) => {
  const reader = readerById(id);
  return reader ? [reader] : [];
});

export function preferredRecording(reader: Reader) {
  return reader.recordings.find((r) => r.rewaya === "حفص عن عاصم - مرتل") ?? reader.recordings[0];
}

export function surahTrack(recording: Recording, surahId: number): Track {
  const surah = SURAHS[surahId - 1];
  const readerId = recording.id.split("-")[0];
  const portrait = PORTRAITS[readerId];
  return {
    id: `surah-${surahId}-${recording.id}`,
    title: `سورة ${surah.name}`,
    subtitle: recording.name,
    src: `${recording.server}${String(surahId).padStart(3, "0")}.mp3`,
    cover: portrait ? `/art/reciters/${portrait.file}` : "/art/cover-arch.svg",
    href: `/surahs/${surahId}`,
    surahId,
    readerId,
    recordingId: recording.id,
  };
}

const normalize = (value: string) =>
  value.toLowerCase().normalize("NFKD")
    .replace(/\p{Mark}|ـ/gu, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16))
    .replace(/[^\p{Letter}\p{Number}]/gu, "");

export function matchesSearch(query: string, ...values: string[]) {
  return query.trim().split(/\s+/).every((part) =>
    values.some((value) => normalize(value).includes(normalize(part))),
  );
}


