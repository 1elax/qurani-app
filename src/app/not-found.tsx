import Link from "next/link";
import styles from "./not-found.module.scss";

/* The lost page. It keeps the arch of the hero as a frame around a lamp,
   and offers the two doors a reader actually wants: the mushaf, or the
   way back. */
export default function NotFound() {
  return (
    <main className={styles.page}>
      <div className={styles.arch} aria-hidden="true">
        <span className={styles.lamp} />
      </div>
      <p className={styles.code}>٤٠٤</p>
      <h1 className={styles.title}>الصفحة غير موجودة</h1>
      <p className={styles.lead}>
        تحقّق من الرابط، أو عُد إلى الصفحة الرئيسية.
      </p>
      <div className={styles.actions}>
        <Link href="/mushaf" className="ui-button ui-button--primary">
          افتح المصحف
        </Link>
        <Link href="/" className="ui-button ui-button--ghost">
          الرئيسية
        </Link>
      </div>
    </main>
  );
}
