import Link from "next/link";
import styles from "./site-footer.module.scss";

const WAYS = [
  { href: "/mushaf", label: "المصحف" },
  { href: "/prayers", label: "التلاوات" },
  { href: "/ethkar", label: "الأذكار" },
  { href: "/daily", label: "آية اليوم" },
  { href: "/sleep", label: "وضع النوم" },
  { href: "/hadith", label: "الأربعون" },
  { href: "/about", label: "عن الموقع" },
];

/* The colophon: the sentence the site is read under, then the way round it
   again, then where every line came from. */
export function SiteFooter() {
  return (
    <footer data-site-footer className={styles.footer}>
      <div className={styles.inner}>
        <p className={styles.blessing}>سُبْحَانَ اللَّهِ وَبِحَمْدِهِ</p>
        <nav className={styles.nav} aria-label="أقسام الموقع">
          {WAYS.map((way) => (
            <Link key={way.href} href={way.href} className={styles.link}>
              {way.label}
            </Link>
          ))}
        </nav>
        <p className={styles.note}>
          نصّ القرآن من مشروع تنزيل، والتفسير من مركز تفسير، والتلاوات تُبثّ من خوادم مصادرها.
          <Link href="/about" className={styles.inline}>
            المصادر ورخصها
          </Link>
          .
        </p>
      </div>
    </footer>
  );
}
