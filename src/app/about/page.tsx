import Link from "next/link";
import { CREDITS, DISCLAIMER } from "../../content/sources";
import { NOTICE } from "../../lib/corpus";
import styles from "./page.module.scss";
import { SITE_NAME } from "../../components/layout/brand-logo";

export const metadata = {
  title: "عن الموقع",
  description: "مصادر النصوص والتفاسير والتلاوات والخطوط ورخص استخدامها.",
};

export default function AboutPage() {
  return (
    <main className={styles.page}>
      <header className={styles.head}>
        <p className={styles.eyebrow}>عن الموقع</p>
        <h1 className={styles.title}>{SITE_NAME}</h1>
        <p className={styles.lead}>
          مصحفٌ يُقرأ في المتصفح بالرسم العثماني، مع التفسير الميسّر والتلاوات. تصفّح الموقع من دون حساب.
        </p>
      </header>

      <section className={styles.section} aria-labelledby="how">
        <h2 id="how" className={styles.sectionTitle}>
          <span className={styles.rule} aria-hidden="true" />
          كيف بُني
        </h2>
        <div className={styles.prose}>
          <p>
            بُني الموقع باستخدام Next.js وTypeScript، ونُسّقت صفحاته باستخدام SCSS. تُحمَّل الخطوط من ملفات الموقع، وتُذكر مصادر صور القرّاء في صفحاتهم.
          </p>
          <p>
            يقرأ الموقع نصوص القرآن والتفسير والحديث من ملفاته، ويجلب التلاوات وبيانات المواقيت من مصادرها عند الحاجة.
          </p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="sources">
        <h2 id="sources" className={styles.sectionTitle}>
          <span className={styles.rule} aria-hidden="true" />
          المصادر ورخصها
        </h2>
        <ul className={styles.credits}>
          {CREDITS.map((credit) => (
            <li key={credit.name} className={styles.credit}>
              <a href={credit.url} target="_blank" rel="noreferrer" className={styles.creditName}>
                {credit.name}
              </a>
              <p className={styles.creditWhat}>{credit.what}</p>
              <p className={styles.creditLicence}>{credit.licence}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="notice">
        <h2 id="notice" className={styles.sectionTitle}>
          <span className={styles.rule} aria-hidden="true" />
          تنبيه النص
        </h2>
        <div className={styles.notice}>
          <p className={styles.noticeText}>{NOTICE}</p>
        </div>
      </section>

      <section className={styles.section} aria-labelledby="limits">
        <h2 id="limits" className={styles.sectionTitle}>
          <span className={styles.rule} aria-hidden="true" />
          ما لا يفعله هذا الموقع
        </h2>
        <ul className={styles.limits}>
          <li>لا يُفتي، ولا يبني حكمًا: النصّ والتفسير كما وردا، والحكم لأهل العلم.</li>
          <li>لا يجمع بيانات: المحفوظات والعلامات تُخزَّن في متصفحك وحده.</li>
          <li>تُبثّ التلاوات من خوادم مصادرها، ويتطلب تشغيلها اتصالًا بالإنترنت.</li>
          <li>لا يجعل التلاوة بديلًا عن التلقّي: القرآن يُؤخذ بالمشافهة.</li>
        </ul>
      </section>

      <p className={styles.disclaimer}>{DISCLAIMER}</p>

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
