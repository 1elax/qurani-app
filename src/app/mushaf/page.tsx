import type { Metadata } from "next";
import { MushafReader } from "./mushaf-reader";
import styles from "./page.module.scss";

export const metadata: Metadata = {
  title: "المصحف",
  description: "المصحف كاملًا، ٦٠٤ صفحات بترقيم المدينة، مع التفسير الميسر والتلاوة لكل آية.",
};

export default async function MushafPage({ searchParams }: PageProps<"/mushaf">) {
  const params = await searchParams;
  const raw = Array.isArray(params.page) ? params.page[0] : params.page;
  const page = Math.min(604, Math.max(1, Math.trunc(Number(raw)) || 1));

  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>المصحف · ترقيم المدينة</p>
        <h1 className={styles.title}>المصحف</h1>
        <p className={styles.lead}>
          تصفّح مصحف المدينة في ٦٠٤ صفحات، واختر آيةً لعرض تفسيرها الميسّر والاستماع إليها.
        </p>
      </header>
      <MushafReader key={page} initialPage={page} initialImageView={params.view === "image"} />
    </main>
  );
}
