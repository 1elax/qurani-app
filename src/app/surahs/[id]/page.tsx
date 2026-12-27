import Link from "next/link";
import { notFound } from "next/navigation";
import { SurahReader } from "./surah-reader";
import { ayahsOf, tafsirFor, RECITERS, DEFAULT_RECITER } from "../../../lib/corpus";
import { SURAHS, hasBismillah, surah as surahOf } from "../../../content/surahs";
import styles from "./page.module.scss";



export default async function SurahPage({ params }: PageProps<"/surahs/[id]">) {
  const { id } = await params;
  const surahId = Number(id);
  const found = Number.isInteger(surahId) ? surahOf(surahId) : undefined;
  if (!found) notFound();
  const surah = found as ReturnType<typeof surahOf> & {};

  const ayahs = ayahsOf(surah.id);
  const tafsir = tafsirFor(surah.id);
  const prev = surah.id > 1 ? SURAHS[surah.id - 2] : undefined;
  const next = surah.id < SURAHS.length ? SURAHS[surah.id] : undefined;

  return (
    <main className={styles.page}>
      <nav className={styles.crumb} aria-label="مسار التنقّل">
        <Link href="/surahs">السور</Link>
        <span aria-hidden="true">/</span>
        <span>{surah.name}</span>
      </nav>
      <SurahReader
        surah={{ id: surah.id, name: surah.name, type: surah.type, verses: surah.verses }}
        ayahs={ayahs}
        tafsir={tafsir}
        reciters={RECITERS}
        defaultReciter={DEFAULT_RECITER}
        bismillah={hasBismillah(surah.id)}
        prev={prev ? { id: prev.id, name: prev.name } : undefined}
        next={next ? { id: next.id, name: next.name } : undefined}
      />
    </main>
  );
}

export async function generateMetadata({ params }: PageProps<"/surahs/[id]">) {
  const { id } = await params;
  const surah = surahOf(Number(id));
  if (!surah) return {};
  return {
    title: `سورة ${surah.name}`,
    description: `سورة ${surah.name} (${surah.type}) — ${surah.verses} آية، بالرسم العثماني، مع تفسيرها الميسر وتلاوة المقرئين.`,
  };
}
