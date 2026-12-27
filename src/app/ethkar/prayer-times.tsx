"use client";

import { useEffect, useState } from "react";
import styles from "./page.module.scss";

const ZONE = "Asia/Riyadh";
const requestDate = new Intl.DateTimeFormat("en-GB", {
  timeZone: ZONE,
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
const displayDate = new Intl.DateTimeFormat("ar-SA-u-ca-gregory", {
  timeZone: ZONE,
  dateStyle: "full",
});
const prayerNames = [
  ["Fajr", "الفجر"],
  ["Dhuhr", "الظهر"],
  ["Asr", "العصر"],
  ["Maghrib", "المغرب"],
  ["Isha", "العشاء"],
] as const;

type Schedule = { day: string; attempt: number; times: string[] | null };

export function PrayerTimes() {
  const [today, setToday] = useState(() => new Date());
  const [attempt, setAttempt] = useState(0);
  const [schedule, setSchedule] = useState<Schedule>();
  const day = requestDate.format(today).replaceAll("/", "-");
  const visible = schedule?.day === day && schedule.attempt === attempt ? schedule : undefined;

  const times = visible?.times;

  useEffect(() => {
    const refresh = () => setToday(new Date());
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]);

    async function load() {
      try {
        const response = await fetch(
          `https://api.aladhan.com/v1/timingsByCity/${day}?city=Makkah&country=Saudi%20Arabia&method=4`,
          { signal },
        );
        if (!response.ok) throw new Error("Prayer times unavailable");
        const { data } = await response.json();
        const times = prayerNames.map(([key]) => data?.timings?.[key]);
        if (data?.date?.gregorian?.date !== day || data?.meta?.timezone !== ZONE ||
            !times.every((time) => typeof time === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time))) {
          throw new Error("Invalid prayer times");
        }
        if (!controller.signal.aborted) setSchedule({ day, attempt, times });
      } catch {
        if (!controller.signal.aborted) setSchedule({ day, attempt, times: null });
      }
    }

    void load();
    return () => controller.abort();
  }, [day, attempt]);

  return (
    <section id="makkah-prayer-times" className={styles.prayers} aria-labelledby="prayer-times-heading">
      <div className={styles.prayerInner}>
        <p className={styles.meta}>مكة المكرمة · بالتوقيت المحلي</p>
        <h2 id="prayer-times-heading">مواقيت الصلاة</h2>
        {times ? (
          <>
            <p className={styles.meta}>{displayDate.format(today)}</p>
            <dl className={styles.times}>
              {prayerNames.map(([, label], index) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd><time dir="ltr" dateTime={times[index]}>{times[index]}</time></dd>
                </div>
              ))}
            </dl>
          </>
        ) : visible ? (
          <div className={styles.prayerStatus} role="status">
            <p>تعذّر تحميل مواقيت الصلاة الآن.</p>
            <button type="button" className={styles.control} onClick={() => setAttempt((value) => value + 1)}>
              أعد المحاولة
            </button>
          </div>
        ) : (
          <p className={styles.prayerStatus} role="status">جارٍ تحميل مواقيت اليوم…</p>
        )}
        <a className={styles.jump} href="https://aladhan.com/prayer-times-api">المصدر AlAdhan · طريقة أم القرى</a>
      </div>
    </section>
  );
}
