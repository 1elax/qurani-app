import { BookOpen01Icon } from "@hugeicons/core-free-icons";
import { Icon } from "../../components/ui/icon";
import { HADITHS, splitHadith } from "../../lib/corpus";
import styles from "./page.module.scss";

export const metadata = {
  title: "الأربعون النووية",
  description: "الأربعون حديثًا للنووي، نصًّا وتخريجًا، بترتيبها المعروف.",
};

const numeral = (n: number) => n.toLocaleString("ar-EG");

export default function HadithPage() {
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}><Icon icon={BookOpen01Icon} size={18} /> {numeral(HADITHS.length)} حديثًا</p>
        <h1 className={styles.title}>الأربعون النووية</h1>
        <p className={styles.lead}>
          أحاديث اختارها الإمام يحيى بن شرف النووي وجمع فيها أصول الدين. اقرأ الحديث وتخريجه، أو اختر رقمه من الفهرس.
        </p>
      </header>

      <div className={styles.layout}>
        <nav id="hadith-index" className={styles.index} aria-labelledby="hadith-index-title">
          <h2 id="hadith-index-title">فهرس الأحاديث</h2>
          <div className={styles.jump}>
            {HADITHS.map((hadith) => (
              <a key={hadith.number} href={`#h-${hadith.number}`} className={styles.jumpNo} aria-label={`الحديث ${numeral(hadith.number)}`}>
                {numeral(hadith.number)}
              </a>
            ))}
          </div>
        </nav>

        <ol className={styles.list}>
          {HADITHS.map((hadith) => {
            const { body, chain } = splitHadith(hadith.text);
            return (
              <li key={hadith.number} id={`h-${hadith.number}`} className={styles.item}>
                <article className={styles.leaf}>
                  <header className={styles.leafHead}>
                    <span className={styles.leafNo} aria-hidden="true">{numeral(hadith.number)}</span>
                    <h2 className={styles.leafTitle}>
                      {hadith.number === 1
                        ? "الأعمال بالنيات"
                        : hadith.number === 2
                          ? "حديث جبريل"
                          : hadith.number === 3
                            ? "أركان الإسلام"
                            : hadith.number === 5
                              ? "من أحدث في ديننا"
                              : hadith.number === 13
                                ? "لا يؤمن أحدكم"
                                : hadith.number === 40
                                  ? "كن في الدنيا كغريب"
                                  : `الحديث ${numeral(hadith.number)}`}
                    </h2>
                  </header>
                  <p className={styles.text}>{body}</p>
                  {chain ? <p className={styles.chain}>{chain}</p> : null}
                  <footer className={styles.leafFoot}>
                    <span>{hadith.grade}</span>
                    <a href="#hadith-index" className={styles.footLink}>فهرس الأحاديث</a>
                  </footer>
                </article>
              </li>
            );
          })}
        </ol>
      </div>
    </main>
  );
}
