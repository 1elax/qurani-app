import Link from "next/link";
import styles from "./hero.module.scss";

export function Hero() {
  return (
    <section className={styles.hero} aria-labelledby="hero-title">
      <div className={styles.scene} aria-hidden="true" />
      <div className={styles.inner}>
        <div className={styles.words}>
          <p className={styles.eyebrow}>
            <span className={styles.rule} aria-hidden="true" />
            <span>مصحف المدينة · ترتيل وتفسير</span>
          </p>
          <h1 id="hero-title" className={styles.title}>القرآن الكريم</h1>
          <p className={styles.verse}>وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا</p>
          <p className={styles.note}>
            ٦٢٣٦ آية في ٦٠٤ صفحات، مع التفسير الميسّر لكل آية.
            اقرأ واستمع، واحفظ آيةً كل يوم.
          </p>
          <div className={styles.actions}>
            <Link href="/mushaf" className={`ui-button ui-button--primary ${styles.action}`}>
              افتح المصحف
            </Link>
            <Link href="/prayers" className={`ui-button ui-button--ghost ${styles.action}`}>
              استمع الآن
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
