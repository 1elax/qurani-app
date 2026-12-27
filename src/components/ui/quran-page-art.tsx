"use client";

import Image from "next/image";
import { useState } from "react";
import styles from "./quran-page-art.module.scss";

export function QuranPageArt({ page, className = "" }: { page: number; className?: string }) {
  return <PageImage key={page} page={page} className={className} />;
}

function PageImage({ page, className }: { page: number; className: string }) {
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");

  return (
    <figure className={`${styles.figure} ${className}`} aria-label={`صفحة ${page.toLocaleString("ar-EG")} من المصحف`}>
      {state === "error" ? (
        <div className={styles.notice} role="status">
          <p>لم تتوفر صورة الصفحة الآن. يمكنك القراءة بالنص أو إعادة المحاولة.</p>
          <button type="button" onClick={() => { setState("loading"); setAttempt((value) => value + 1); }}>إعادة المحاولة</button>
        </div>
      ) : (
        <Image key={attempt} className={styles.image} data-ready={state === "ready" || undefined}
          src={`/api/quran-art/${page}`} width={1440} height={1440} unoptimized loading="eager"
          alt={`ورد القرآن · صفحة ${page.toLocaleString("ar-EG")} من المصحف بترقيم المدينة`}
          onLoad={() => setState("ready")} onError={() => setState("error")} />
      )}
      <figcaption className={styles.caption}>بِيُسر · ترقيم مصحف المدينة · Quranpedia</figcaption>
    </figure>
  );
}