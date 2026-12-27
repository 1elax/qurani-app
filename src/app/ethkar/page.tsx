"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { ArrowLeft01Icon, ArrowRight01Icon, BedSingle01Icon, Clock01Icon, Moon01Icon, SunIcon } from "@hugeicons/core-free-icons";
import { Icon } from "../../components/ui/icon";
import { PrayerTimes } from "./prayer-times";
import styles from "./page.module.scss";

type Part = { kind: "fragment" | "verse" | "note"; text: string };

type Dhikr = {
  id: string;
  title: string;
  when: string;
  source: string;
  count?: string;
  merit?: string;
  parts: Part[];
};

const F = (text: string): Part => ({ kind: "fragment", text });
const V = (text: string): Part => ({ kind: "verse", text });
const N = (text: string): Part => ({ kind: "note", text });

const GROUPS: { name: string; note: string; items: Dhikr[] }[] = [
  {
    name: "الصباح",
    note: "يُقال بعد الفجر إلى الضحى.",
    items: [
      {
        id: "ayat-kursi",
        title: "آية الكرسي",
        when: "بعد كل صلاة، وعند الصباح والمساء",
        source: "رواه النسائي، وقال: صحيح",
        merit: "من قالها حين يصبح أُجير من الجن حتى يمسي، ومن قالها حين يمسي أُجير حتى يصبح.",
        parts: [
          V(
            "اللَّهُ لَا إِلَٰهَ إِلَّا هُوَ الْحَيُّ الْقَيُّومُ ۚ لَا تَأْخُذُهُ سِنَةٌ وَلَا نَوْمٌ ۚ لَهُ مَا فِي السَّمَاوَاتِ وَمَا فِي الْأَرْضِ ۗ مَنْ ذَا الَّذِي يَشْفَعُ عِنْدَهُ إِلَّا بِإِذْنِهِ ۚ يَعْلَمُ مَا بَيْنَ أَيْدِيهِمْ وَمَا خَلْفَهُمْ ۖ وَلَا يُحِيطُونَ بِشَيْءٍ مِنْ عِلْمِهِ إِلَّا بِمَا شَاءَ ۚ وَسِعَ كُرْسِيُّهُ السَّمَاوَاتِ وَالْأَرْضَ ۖ وَلَا يَئُودُهُ حِفْظُهُمَا ۚ وَهُوَ الْعَلِيُّ الْعَظِيمُ",
          ),
        ],
      },
      {
        id: "sayyid",
        title: "سيّد الاستغفار",
        when: "الصباح والمساء",
        source: "رواه البخاري",
        merit: "من قالها موقنًا بها حين يصبح فمات من يومه دخل الجنة، وكذلك حين يمسي.",
        parts: [
          F(
            "اللَّهُمَّ أَنْتَ رَبِّي لَا إِلَهَ إِلَّا أَنْتَ، خَلَقْتَنِي وَأَنَا عَبْدُكَ، وَأَنَا عَلَى عَهْدِكَ وَوَعْدِكَ مَا اسْتَطَعْتُ، أَعُوذُ بِكَ مِنْ شَرِّ مَا صَنَعْتُ، أَبُوءُ لَكَ بِنِعْمَتِكَ عَلَيَّ، وَأَبُوءُ لَكَ بِذَنْبِي، فَاغْفِرْ لِي، فَإِنَّهُ لَا يَغْفِرُ الذُّنُوبَ إِلَّا أَنْتَ.",
          ),
        ],
      },
      {
        id: "hasbi",
        title: "حسبي الله",
        when: "الصباح والمساء",
        source: "رواه أبو داود",
        count: "سبعًا",
        merit: "من قالها سبعًا كفاه الله ما أهمّه.",
        parts: [F("حَسْبِيَ اللَّهُ لَا إِلَهَ إِلَّا هُوَ، عَلَيْهِ تَوَكَّلْتُ، وَهُوَ رَبُّ الْعَرْشِ الْعَظِيمِ.")],
      },
      {
        id: "afiyah",
        title: "العافية",
        when: "الصباح والمساء",
        source: "رواه ابن ماجه، وقال: إسناده جيد",
        parts: [
          F(
            "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي، لَا إِلَهَ إِلَّا أَنْتَ.",
          ),
        ],
      },
      {
        id: "sixty",
        title: "سورتا الإخلاص والفلق",
        when: "الصباح والمساء",
        source: "رواه مسلم",
        merit: "من قالها ثلاثًا إذا أصبح وإذا أمسى لم يضره شيء.",
        count: "ثلاثًا",
        parts: [
          V("قُلْ هُوَ اللَّهُ أَحَدٌ ۝ اللَّهُ الصَّمَدُ ۝ لَمْ يَلِدْ وَلَمْ يُولَدْ ۝ وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ"),
          V("قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ ۝ وَمِنْ شَرِّ غَاسِقٍ إِذَا وَقَبَ ۝ وَمِنْ شَرِّ النَّفَّاثَاتِ فِي الْعُقَدِ ۝ وَمِنْ شَرِّ حَاسِدٍ إِذَا حَسَدَ"),
        ],
      },
    ],
  },
  {
    name: "المساء",
    note: "يُقال بعد العصر إلى المغرب، وما بعده.",
    items: [
      {
        id: "care",
        title: "البقاء في العافية",
        when: "المساء",
        source: "رواه البخاري",
        parts: [
          F(
            "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ، اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ.",
          ),
        ],
      },
      {
        id: "evening",
        title: "لا إله إلا الله وحده",
        when: "الصباح والمساء",
        source: "رواه مسلم",
        merit: "من قالها عشرًا في يومه كتب الله بهن عتق عشر رقاب، وكنّ له حرزًا من الشيطان يومه ذلك.",
        count: "عشرًا",
        parts: [
          F(
            "لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، وَهُوَ عَلَى كُلِّ شَيْءٍ قَدِيرٌ.",
          ),
        ],
      },
    ],
  },
  {
    name: "قبل النوم",
    note: "يُقرأ في الفراش.",
    items: [
      {
        id: "sleep",
        title: "دعاء النوم",
        when: "عند النوم",
        source: "رواه الترمذي",
        parts: [
          F("بِاسْمِكَ اللَّهُمَّ أَمُوتُ وَأَحْيَا، لَا إِلَهَ إِلَّا أَنْتَ."),
        ],
      },
      {
        id: "subhan",
        title: "التسبيح قبل النوم",
        when: "إذا أوى إلى فراشه",
        source: "رواه البخاري ومسلم",
        merit: "قال رسول الله ﷺ لابنته فاطمة حين سألته خادمًا: أوصيكِ بهذا، فخيرٌ لكِ من خادم.",
        parts: [
          F("سُبْحَانَ اللَّهِ"),
          F("الْحَمْدُ لِلَّهِ"),
          F("اللَّهُ أَكْبَرُ"),
          N("ثلاثٌ وثلاثون، وثلاثٌ وثلاثون، وأربعٌ وثلاثون."),
        ],
      },
    ],
  },
];

const SLIDES = GROUPS.flatMap((group) => group.items.map((dhikr) => ({ group, dhikr })));
const GROUP_ICONS = [SunIcon, Moon01Icon, BedSingle01Icon];
const numeral = (value: number) => value.toLocaleString("ar-EG");

export default function EthkarPage() {
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [preferImages, setPreferImages] = useState(true);
  const [position, setPosition] = useState({ index: 0, direction: 1 });
  const { group, dhikr } = SLIDES[position.index];
  const tally = counts[dhikr.id] ?? 0;
  const groupIndex = GROUPS.indexOf(group);
  const cardIndex = group.items.indexOf(dhikr);
  const artwork = groupIndex < 2 ? `/brand/adhkar-${groupIndex === 0 ? "morning" : "evening"}${cardIndex ? `-${cardIndex + 1}` : ""}.webp` : null;
  const showImage = artwork && preferImages;
  const reading = useRef<HTMLDivElement>(null);

  const navigate = (index: number) => {
    if (index === position.index || !SLIDES[index]) return;
    setPosition({ index, direction: index > position.index ? 1 : -1 });
    const reader = reading.current;
    const headerBottom = document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom ?? 0;
    if (reader && reader.getBoundingClientRect().top < headerBottom) {
      reader.scrollIntoView({ block: "start" });
    }
  };

  return (
    <div className={styles.page}>
      <section
        className={styles.stage}
        aria-labelledby="ethkar-heading"
        onKeyDown={(event) => {
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          navigate(position.index + (event.key === "ArrowLeft" ? 1 : -1));
        }}
      >
        <div className={styles.workspace}>
          <header className={styles.head}>
            <h1 id="ethkar-heading" className={styles.title}>الأذكار</h1>
            <a className={styles.jump} href="#makkah-prayer-times">
              <Icon icon={Clock01Icon} size={18} /> مواقيت الصلاة
            </a>
          </header>

          <div className={styles.layout}>
            <aside className={styles.sidebar} aria-label="فهرس الأذكار">
              <nav className={styles.tabs} aria-label="أوقات الذكر">
                {GROUPS.map((item, index) => (
                  <button
                    key={item.name}
                    type="button"
                    aria-pressed={item === group}
                    onClick={() => navigate(SLIDES.findIndex((slide) => slide.group === item))}
                  >
                    <Icon icon={GROUP_ICONS[index]} size={18} />
                    {item.name}
                  </button>
                ))}
              </nav>
              <p className={styles.groupNote}>{group.note}</p>
              <ol className={styles.index} aria-label={`أذكار ${group.name}`}>
                {group.items.map((item, index) => (
                  <li key={item.id}>
                    <button type="button" aria-current={item.id === dhikr.id ? "step" : undefined}
                      onClick={() => navigate(SLIDES.findIndex((slide) => slide.dhikr === item))}>
                      <span>{numeral(index + 1)}</span>
                      {item.title}
                    </button>
                  </li>
                ))}
              </ol>
            </aside>

            <div className={styles.reader}>
              {artwork && <div className={styles.viewSwitch} role="group" aria-label="طريقة عرض الذكر"><button type="button" aria-pressed={preferImages} onClick={() => setPreferImages(true)}>عرض بالصورة</button><button type="button" aria-pressed={!preferImages} onClick={() => setPreferImages(false)}>عرض النص</button></div>}
              <div className={styles.reading} ref={reading} aria-live="polite" aria-atomic="true">
                <article className={styles.slide} key={dhikr.id} data-direction={position.direction}>
                  {showImage && <Image className={styles.artwork} src={artwork} alt="" width={1080} height={1080} unoptimized />}
                  <header className={showImage ? styles.readableText : styles.slideHead}>
                    <h2>{dhikr.title}</h2>
                    <p className={styles.meta}>{dhikr.when}{dhikr.count ? ` · ${dhikr.count}` : ""}</p>
                  </header>
                  <div className={showImage ? styles.readableText : styles.text} data-long={dhikr.parts.some((part) => part.text.length > 320) || undefined}>
                    {dhikr.parts.map((part) => (
                      <p key={part.text} className={part.kind === "note" ? styles.note : undefined}>
                        {part.text}
                      </p>
                    ))}
                  </div>
                  <footer className={styles.detail}>
                    {dhikr.merit && <p className={styles.merit}>{dhikr.merit}</p>}
                    <p className={showImage ? styles.readableText : styles.meta}>{dhikr.source}</p>
                  </footer>
                </article>
              </div>

              <div className={styles.counter}>
                <button type="button" className={`${styles.control} ${styles.countButton}`}
                  onClick={() => setCounts((values) => ({ ...values, [dhikr.id]: (values[dhikr.id] ?? 0) + 1 }))}>
                  <span className={styles.tally} aria-live="polite">{numeral(tally)}</span>
                  سجّل تكرارًا
                </button>
                <button type="button" className={styles.reset} onClick={() => setCounts({})}
                  disabled={!Object.keys(counts).length}>إعادة ضبط العدّادات</button>
              </div>

              <div className={styles.controls} aria-label="التنقّل بين الأذكار">
                <button type="button" className={styles.control} disabled={position.index === 0}
                  onClick={() => navigate(position.index - 1)}>
                  <Icon icon={ArrowRight01Icon} size={17} /> السابق
                </button>
                <span className={styles.progress} dir="ltr">{numeral(position.index + 1)} / {numeral(SLIDES.length)}</span>
                <button type="button" className={styles.control} disabled={position.index === SLIDES.length - 1}
                  onClick={() => navigate(position.index + 1)}>
                  التالي <Icon icon={ArrowLeft01Icon} size={17} />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
      <PrayerTimes />
    </div>
  );
}
