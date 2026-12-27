import Image from "next/image";
import Link from "next/link";
import styles from "./home-sections.module.scss";

const WAYS = [
  { href: "/mushaf", image: "/art/home/mushaf.webp", title: "المصحف", note: "٦٠٤ صفحات بترقيم المدينة، والجزء قبل السورة، والتفسير مع كل آية." },
  { href: "/prayers", image: "/art/home/recitations.webp", title: "التلاوات", note: "استمع إلى السور كاملةً أو إلى كل آية على حدة." },
  { href: "/ethkar", image: "/art/home/athkar.webp", title: "الأذكار", note: "أذكار الصباح والمساء والنوم، مع عدّاد للتكرار." },
  { href: "/hadith", image: "/art/home/hadith.webp", title: "الأربعون النووية", note: "اثنان وأربعون حديثًا، نصًّا وتخريجًا." },
  { href: "/daily", image: "/art/home/daily-verse.webp", title: "آية اليوم", note: "آية تتغيّر كل يوم وفق ترتيب المصحف." },
  { href: "/saved", image: "/art/home/saved.webp", title: "المحفوظات", note: "تجد هنا الآيات والعلامات المحفوظة على هذا الجهاز." },
];

export function HomeSections() {
  return (
    <section className={styles.ways} aria-label="أقسام الموقع">
      <div className={styles.inner}>
        {WAYS.map((way) => (
          <Link key={way.href} href={way.href} className={styles.way}>
            <Image
              src={way.image}
              alt=""
              fill
              unoptimized
              className={styles.wayImage}
            />
            <span className={styles.wayCopy}>
              <span className={styles.wayTitle}>{way.title}</span>
              <span className={styles.wayNote}>{way.note}</span>
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
