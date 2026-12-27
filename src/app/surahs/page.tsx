import type { Metadata } from "next";
import { SURAHS } from "../../content/surahs";
import { FIRST_PAGE } from "../../lib/corpus";
import { SurahIndex } from "./surah-grid";
import styles from "./page.module.scss";

export const metadata: Metadata = {
  title: "السور",
  description: "فهرس سور القرآن الكريم، مكية ومدنية، وآيات كل سورة وصفحتها في المصحف.",
};

/* A parchment index: one card for the title and the search, above another
   card holding the surahs, each number in a najma. */
export default function SurahsPage() {
  return (
    <main className={styles.page} id="search">
      <SurahIndex surahs={SURAHS} firstPage={FIRST_PAGE} />
    </main>
  );
}
