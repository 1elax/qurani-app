"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { activate, mix, silence, isListening } from "../../lib/sound";
import styles from "./scroll-film.module.scss";

type Line = { text: string; kind: "title" | "verse" | "aside" };

type Scene = {
  id: string;
  name: string;
  eyebrow: string;
  camera: { x: number; y: number; push: number };
  lines: Line[];
  bed: "hills" | "city" | "haram";
};

const SCENES: Scene[] = [
  {
    id: "dawn",
    name: "الفجر",
    eyebrow: "سورة الإسراء · ٧٩",
    bed: "hills",
    camera: { x: 0, y: -1.6, push: 0.15 },
    lines: [
      { text: "وَمِنَ اللَّيْلِ فَتَهَجَّدْ بِهِ", kind: "verse" },
      { text: "نَافِلَةً لَكَ", kind: "title" },
      { text: "عَسَى أَن يَبْعَثَكَ رَبُّكَ", kind: "verse" },
      { text: "مَقَامًا مَحْمُودًا", kind: "title" },
      { text: "هذه بداية اليوم، لا نهايته.", kind: "aside" },
    ],
  },
  {
    id: "page",
    name: "الورقة",
    eyebrow: "المصحف · ٦٠٤ صفحات",
    bed: "city",
    camera: { x: 1.5, y: -1.8, push: 0.12 },
    lines: [
      { text: "اقرأ", kind: "title" },
      { text: "اقرأ القرآن كأنه نازلٌ عليك الآن", kind: "verse" },
      { text: "آيةً آية وصفحةً صفحة، وفق ترقيم المصحف المطبوع.", kind: "aside" },
      { text: "وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا", kind: "verse" },
    ],
  },
  {
    id: "court",
    name: "الحرم",
    eyebrow: "تلاوات القرآن الكريم",
    bed: "haram",
    camera: { x: -1.8, y: -1, push: 0.16 },
    lines: [
      { text: "استمع", kind: "title" },
      { text: "الصوت قبل الحرف", kind: "verse" },
      { text: "استمع إلى سورة كاملة أو كرّر آيةً لحفظها.", kind: "aside" },
    ],
  },
  {
    id: "mihrab",
    name: "المحراب",
    eyebrow: "التفسير الميسر · مركز تفسير",
    bed: "haram",
    camera: { x: 0, y: -1.5, push: 0.19 },
    lines: [
      { text: "افهم", kind: "title" },
      { text: "﴿كِتَابٌ أَنزَلْنَاهُ إِلَيْكَ مُبَارَكٌ لِّيَدَّبَّرُوا آيَاتِهِ﴾", kind: "verse" },
      { text: "تفسيرٌ ميسّر مع كل آية، كما نشره مركز تفسير، بلا تغيير.", kind: "aside" },
    ],
  },
  {
    id: "night",
    name: "الليل",
    eyebrow: "الأذكار · المحفوظات",
    bed: "hills",
    camera: { x: 1.4, y: 0.6, push: 0.08 },
    lines: [
      { text: "ثم تعودُ غدًا", kind: "verse" },
      { text: "QURANI", kind: "title" },
      { text: "لكلِّ شيءٍ موضعٌ يُحفظ فيه", kind: "aside" },
    ],
  },
];

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (t: number) => t * t * (3 - 2 * t);

export function ScrollFilm() {
  const stage = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState(0);
  const [listening, setListening] = useState(false);

  useEffect(() => {
    let raf = 0;
    const measure = () => {
      const el = stage.current;
      const screen = viewport.current;
      if (!el || !screen) return;
      const span = Math.max(1, el.offsetHeight - screen.clientHeight);
      const top = el.getBoundingClientRect().top;
      setProgress(clamp01(-top / span));
    };
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  /* the mix climbs and falls with the film rather than switching */
  useEffect(() => {
    if (!listening) return;
    const levels: Record<string, number> = { hills: 0, city: 0, haram: 0 };
    SCENES.forEach((scene, i) => {
      const centre = (i + 0.5) / SCENES.length;
      const near = 1 - Math.min(1, Math.abs(progress - centre) / 0.42);
      if (near > 0 && scene.bed in levels) levels[scene.bed] = Math.max(levels[scene.bed], near);
    });
    mix(levels);
  }, [progress, listening]);

  const playhead = progress * SCENES.length;
  const activeIndex = Math.min(Math.floor(playhead), SCENES.length - 1);
  const activeTime = playhead - activeIndex;
  const incoming = activeIndex < SCENES.length - 1
    ? smooth(clamp01((activeTime - 0.72) / 0.28))
    : 0;
  const currentIndex = activeIndex + Number(incoming >= 0.5);

  const toggleSound = () => {
    if (isListening()) {
      silence();
      setListening(false);
    } else {
      activate();
      setListening(true);
    }
  };

  return (
    <div
      className={styles.film}
      ref={stage}
      style={{ "--scenes": SCENES.length } as React.CSSProperties}
    >
      <div className={styles.viewport} ref={viewport}>
        {SCENES.map((scene, i) => (
          <SceneFrame
            key={scene.id}
            scene={scene}
            time={playhead - i}
            visible={i === activeIndex || (i === activeIndex + 1 && incoming > 0)}
            opacity={i === activeIndex + 1 ? incoming : 1}
            current={i === currentIndex}
          />
        ))}

        <div className={styles.hud}>
          <div className={styles.counter}>
            <span className={styles.counterNow}>{String(currentIndex + 1).padStart(2, "0")}</span>
            <span className={styles.counterAll}>{String(SCENES.length).padStart(2, "0")}</span>
          </div>
          <div className={styles.meter} aria-hidden="true">
            {SCENES.map((scene, i) => (
              <span
                key={scene.id}
                className={styles.meterTick}
                style={{ "--fill": clamp01(progress * SCENES.length - i) } as React.CSSProperties}
              />
            ))}
          </div>
          <button
            type="button"
            className={styles.sound}
            onClick={toggleSound}
            aria-pressed={listening}
          >
            <span className={styles.soundDot} aria-hidden="true" />
            {listening ? "الصوت مفعّل" : "الصوت متوقّف"}
          </button>
        </div>

        <div className={styles.tail}>
          <p className={styles.tailText}>الأسفل ← بقية الموقع</p>
        </div>
      </div>
    </div>
  );
}

function SceneFrame({
  scene,
  time,
  visible,
  opacity,
  current,
}: {
  scene: Scene;
  time: number;
  visible: boolean;
  opacity: number;
  current: boolean;
}) {
  // The next shot starts moving during the crossfade, before its reading hold.
  const travel = clamp01((time + 0.28) / 1.28);
  const { x, y, push } = scene.camera;

  return (
    <section
      className={styles.scene}
      style={{ opacity, visibility: visible ? "visible" : "hidden" }}
      data-current={current}
      aria-hidden={!current}
    >
      <div
        className={styles.picture}
        style={{
          "--camera-x": `${x * travel}%`,
          "--camera-y": `${y * travel}%`,
          "--camera-scale": 1.035 + push * travel,
        } as React.CSSProperties}
      >
        <Image
          src={`/art/film/${scene.id}.webp`}
          alt=""
          fill
          unoptimized
          loading="eager"
          className={styles.layer}
        />
      </div>
      <div className={styles.scrim} />
      <div className={styles.words}>
        <p className={styles.eyebrow}>
          <span>{scene.eyebrow}</span>
          <span className={styles.sceneName}>{scene.name}</span>
        </p>
        {scene.lines.map((line) => (
          <span key={line.text} className={`${styles.copyLine} ${styles[line.kind]}`}>
            {line.text}
          </span>
        ))}
      </div>
    </section>
  );
}

export function FilmEnd() {
  return (
    <div className={styles.end}>
      <Link href="#below" className={styles.endButton}>
        بقية الموقع
      </Link>
    </div>
  );
}
