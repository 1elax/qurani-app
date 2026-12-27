import type { Metadata } from "next";
import { SleepRoom } from "./sleep-room";

export const metadata: Metadata = { title: "وضع النوم" };

export default async function SleepPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const query = await searchParams;
  const surah = typeof query.surah === "string" ? Number(query.surah) : NaN;
  const ayah = typeof query.ayah === "string" ? Number(query.ayah) : NaN;

  return <SleepRoom initialSurah={Number.isInteger(surah) ? surah : 67} initialAyah={Number.isInteger(ayah) ? ayah : 1} />;
}
