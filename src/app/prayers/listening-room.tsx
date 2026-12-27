"use client";

import Image from "next/image";
import Link from "next/link";
import { BrandLogo, SITE_NAME } from "../../components/layout/brand-logo";
import { useDeferredValue, useEffect, useMemo, useRef, useState } from "react";
import { Add01Icon, ArrowUpLeft01Icon, Bookmark01Icon, BookOpen01Icon, HeadphonesIcon, Home01Icon, Moon01Icon, Queue01Icon, Search01Icon, Settings02Icon } from "@hugeicons/core-free-icons";
import { ModeSwitch } from "../../components/theme/mode-switch";
import { Icon } from "../../components/ui/icon";
import { PlayButton } from "../../components/player/play-button";
import { usePlayer, type Track } from "../../components/player/player-provider";
import { SURAHS } from "../../content/surahs";
import { FEATURED_READERS, matchesSearch, PORTRAITS, preferredRecording, READERS, readerById, surahTrack, type Reader } from "../../lib/recitations";
import { NowPlaying } from "./now-playing";
import { ActivityStatus } from "../activity/activity-status";
import styles from "./page.module.scss";

const PICKS = [1, 18, 36, 55, 56, 67];
const number = (value: number) => value.toLocaleString("ar");

function ReaderCard({ reader, basePath = "/prayers" }: { reader: Reader; basePath?: string }) {
  const portrait = PORTRAITS[reader.id];
  return (
    <Link className={styles.readerCard} href={`${basePath}/${reader.id}`} prefetch={false}>
      <span className={styles.portrait}>
        {portrait ? <Image src={`/art/reciters/${portrait.file}`} alt="" fill unoptimized={reader.id === "118"} sizes="(max-width: 620px) 42vw, 200px" /> : <Icon icon={HeadphonesIcon} size={27} />}
      </span>
      <strong>{reader.name}</strong>
      <small>{number(reader.recordings.length)} {reader.recordings.length === 1 ? "تسجيل" : "تسجيلات"}</small>
    </Link>
  );
}

export function ListeningRoom({ reader, settings = false, activity = false }: { reader?: Reader; settings?: boolean; activity?: boolean }) {
  const basePath = activity ? "/activity" : "/prayers";
  const player = usePlayer();
  const [view, setView] = useState<"browse" | "saved">("browse");
  const [section, setSection] = useState<"readers" | "surahs">("readers");
  const [panel, setPanel] = useState<"verses" | "queue">("verses");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [savedTracks, setSavedTracks] = useState<Track[]>([]);
  const [recordingId, setRecordingId] = useState(() => reader ? preferredRecording(reader).id : "123-123");
  const [notice, setNotice] = useState("");
  const search = useRef<HTMLInputElement>(null);
  const deferredQuery = useDeferredValue(query.trim());
  const recording = reader?.recordings.find((item) => item.id === recordingId) ??
    preferredRecording(reader ?? FEATURED_READERS[0]);
  const tracks = useMemo(() => SURAHS.map(({ id }) => surahTrack(recording, id)), [recording]);
  const profilePortrait = reader ? PORTRAITS[reader.id] : undefined;

  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      try {
        const saved: unknown = JSON.parse(localStorage.getItem("qurani-followed-readers") ?? "[]");
        if (Array.isArray(saved)) setFavorites(saved.filter((id) => typeof id === "string"));
        const trackIds: unknown = JSON.parse(localStorage.getItem("qurani-saved-recitation-ids") ?? "[]");
        if (Array.isArray(trackIds)) {
          setSavedTracks(trackIds.flatMap((id) => {
            if (typeof id !== "string") return [];
            const match = /^surah-(\d+)-(\d+)-(\d+)$/.exec(id);
            if (!match || !SURAHS[Number(match[1]) - 1]) return [];
            const recording = readerById(match[2])?.recordings.find(({ id }) => id === `${match[2]}-${match[3]}`);
            return recording ? [surahTrack(recording, Number(match[1]))] : [];
          }));
        }
      } catch { /* storage unavailable */ }
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  useEffect(() => {
    function focusSearch(event: KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        search.current?.focus();
      }
    }
    window.addEventListener("keydown", focusSearch);
    return () => window.removeEventListener("keydown", focusSearch);
  }, []);

  const follow = (id: string) => {
    const next = favorites.includes(id) ? favorites.filter((item) => item !== id) : [...favorites, id];
    setFavorites(next);
    try { localStorage.setItem("qurani-followed-readers", JSON.stringify(next)); } catch { /* storage unavailable */ }
  };

  const saveTrack = (track: Track) => {
    const next = savedTracks.some(({ id }) => id === track.id)
      ? savedTracks.filter(({ id }) => id !== track.id)
      : [...savedTracks, track];
    setSavedTracks(next);
    try { localStorage.setItem("qurani-saved-recitation-ids", JSON.stringify(next.map(({ id }) => id))); } catch { /* storage unavailable */ }
  };
  const matchingSaved = savedTracks.filter((track) => matchesSearch(deferredQuery, track.title, track.subtitle));

  const matchingReaders = READERS.filter((item) =>
    matchesSearch(deferredQuery, item.name, ...item.recordings.flatMap((entry) => [entry.rewaya, entry.server.replace(/-/g, " ")])),
  );
  const matchingSurahs = SURAHS.filter((surah) =>
    matchesSearch(deferredQuery, surah.name, `سورة ${surah.name}`, String(surah.id)),
  );
  const savedReaders = favorites.flatMap((id) => {
    const found = readerById(id);
    return found && matchesSearch(deferredQuery, found.name) ? [found] : [];
  });
  const showSurahs = Boolean(reader || deferredQuery || section === "surahs");

  return (
    <div className={styles.room} data-listening-room data-activity-room={activity || undefined}>
      <header className={styles.navigation}>
        <Link href={activity ? basePath : "/"} className={styles.brand} aria-label={`${SITE_NAME} — الرئيسية`}>
          <BrandLogo />
        </Link>
        {!settings && (
          <label className={styles.search}>
            <Icon icon={Search01Icon} size={19} />
            <input ref={search} type="search" aria-label={reader && view === "browse" ? "ابحث في سور القارئ" : "ابحث عن قارئ أو سورة أو رواية"} value={query} placeholder={reader && view === "browse" ? "ابحث في سور القارئ" : "ابحث عن قارئ أو سورة أو رواية"} onChange={(event) => setQuery(event.target.value)} />
            <kbd dir="ltr">Ctrl K</kbd>
          </label>
        )}
        <div className={styles.mode}><ModeSwitch />{activity && <ActivityStatus />}</div>
      </header>

      <div className={styles.layout}>
        <nav className={styles.rail} aria-label="مكتبة الاستماع">
          <Link href={activity ? basePath : "/"} className={styles.railItem}><Icon icon={Home01Icon} size={20} /><span>الرئيسية</span></Link>
          {settings || reader ? (
            <Link href={basePath} className={styles.railItem}><Icon icon={HeadphonesIcon} size={20} /><span>التلاوات</span></Link>
          ) : (
            <button type="button" className={styles.railItem} aria-pressed={view === "browse"} onClick={() => { setView("browse"); setQuery(""); }}>
              <Icon icon={HeadphonesIcon} size={20} /><span>التلاوات</span>
            </button>
          )}
          {!settings && (
            <button type="button" className={styles.railItem} aria-pressed={view === "saved"} onClick={() => { setView("saved"); setQuery(""); }}>
              <Icon icon={Bookmark01Icon} size={20} /><span>مكتبتي</span>
            </button>
          )}
          {!activity && <Link href="/mushaf" className={styles.railItem}><Icon icon={BookOpen01Icon} size={20} /><span>المصحف</span></Link>}
          {!activity && <Link href="/sleep" className={styles.railItem}><Icon icon={Moon01Icon} size={20} /><span>وضع النوم</span></Link>}
          <Link href={`${basePath}/settings`} className={styles.railItem} aria-current={settings ? "page" : undefined}>
            <Icon icon={Settings02Icon} size={20} /><span>الإعدادات</span>
          </Link>
          <div className={styles.railReaders}>
            {FEATURED_READERS.map((item) => {
              const portrait = PORTRAITS[item.id];
              return (
                <Link key={item.id} href={`${basePath}/${item.id}`} aria-label={item.name} aria-current={reader?.id === item.id ? "page" : undefined} title={item.name} prefetch={false}>
                  {portrait ? <Image src={`/art/reciters/${portrait.file}`} alt="" width={44} height={44} unoptimized={item.id === "118"} /> : <Icon icon={HeadphonesIcon} size={20} />}
                </Link>
              );
            })}
          </div>
        </nav>

        <div className={styles.content}>
          {settings ? (
            <section className={styles.settings}>
              <h1>إعدادات المشغّل</h1>
              {activity && <small className={styles.credit}>مصدر التلاوات: MP3Quran</small>}
              {activity && <label>مؤقت إيقاف التلاوة<select value={player.sleepDeadline ? "" : "0"} onChange={(event) => player.setSleepTimer(Number(event.target.value))}>{player.sleepDeadline && <option value="">مؤقت مفعّل</option>}<option value="0">بدون مؤقت</option>{[15, 30, 60].map((minutes) => <option key={minutes} value={minutes}>{minutes} دقيقة</option>)}</select></label>}
              <label>سرعة التلاوة
                <select value={player.speed} onChange={(event) => player.setSpeed(Number(event.target.value))}>
                  {[0.75, 1, 1.25, 1.5, 2].map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
                </select>
              </label>
              <label>مستوى الصوت
                <input type="range" min={0} max={1} step={0.01} value={player.muted ? 0 : player.volume} onChange={(event) => player.setVolume(Number(event.target.value))} />
              </label>
              <label>التشغيل العشوائي <input type="checkbox" checked={player.shuffle} onChange={player.toggleShuffle} /></label>
              <button type="button" onClick={player.cycleRepeat}>التكرار · {player.repeat === "all" ? "القائمة" : player.repeat === "one" ? "التلاوة الحالية" : "متوقف"}</button>
            </section>
          ) : view === "saved" ? (
            <section>
              <h1>مكتبتي</h1>
              <h2 className={styles.libraryHeading}>القرّاء المتابَعون</h2>
              {savedReaders.length ? <div className={styles.readerGrid}>{savedReaders.map((item) => <ReaderCard key={item.id} reader={item} basePath={basePath} />)}</div> : <p className={styles.empty}>{deferredQuery ? "لا توجد نتائج." : "تابع قارئًا من صفحته ليظهر هنا."}</p>}
              <h2 className={styles.libraryHeading}>التلاوات المحفوظة</h2>
              {matchingSaved.length ? <ol className={styles.tracks}>{matchingSaved.map((track, index) => (
                <li key={track.id}>
                  <span className={styles.trackNumber}>{number(index + 1)}</span>
                  <PlayButton variant="icon" track={track} queue={matchingSaved} />
                  <div><strong>{track.title}</strong><small>{track.subtitle}</small></div>
                  <button type="button" className={styles.add} aria-label={`أزل ${track.title} من المحفوظات`} onClick={() => saveTrack(track)}><Icon icon={Bookmark01Icon} size={18} /></button>
                </li>
              ))}</ol> : <p className={styles.empty}>{deferredQuery ? "لا توجد نتائج." : "احفظ تلاوةً من لوحة «يُتلى الآن» لتظهر هنا."}</p>}
            </section>
          ) : (
            <>
              {!deferredQuery && (
                <header className={`${styles.hero} ${reader ? styles.profile : ""}`}>
                  {profilePortrait && <Image className={styles.heroPortrait} src={`/art/reciters/${profilePortrait.file}`} alt="" fill unoptimized={reader?.id === "118"} sizes="(max-width: 850px) 100vw, 900px" preload />}
                  <div className={styles.heroText}>
                    {reader ? <Link href={basePath}>مكتبة الاستماع</Link> : <span className={styles.eyebrow}>القرآن الكريم</span>}
                    <h1>{reader?.name ?? "التلاوات"}</h1>
                    <p>{reader ? `${number(reader.recordings.length)} من تسجيلات القرآن الكريم` : `استمع إلى تلاوات القرآن الكريم بأصوات ${number(READERS.length)} قارئًا.`}</p>
                    <div className={styles.heroActions}>
                      <PlayButton track={tracks[0]} queue={tracks} variant="solid" className={styles.heroPlay} />
                      {reader && <button type="button" aria-pressed={favorites.includes(reader.id)} onClick={() => follow(reader.id)}>{favorites.includes(reader.id) ? "إلغاء المتابعة" : "متابعة القارئ"}</button>}
                    </div>
                  </div>
                </header>
              )}

              {!reader && !deferredQuery && (
                <>
                  <section className={styles.quick}>
                    <h2>سور مختارة</h2>
                    <ol className={styles.quickList}>
                      {PICKS.map((id, index) => {
                        const track = tracks[id - 1];
                        const surah = SURAHS[id - 1];
                        return (
                          <li key={id} className={styles.quickTrack} data-current={player.track?.id === track.id || undefined}>
                            <span className={styles.trackNumber}>{number(index + 1)}</span>
                            <span className={styles.quickNumber} aria-hidden="true">{number(id)}</span>
                            <div><strong>{track.title}</strong><small>{track.subtitle}</small></div>
                            <span className={styles.quickMeta}>{number(surah.verses)} آية</span>
                            <PlayButton track={track} queue={tracks} variant="icon" />
                          </li>
                        );
                      })}
                    </ol>
                  </section>
                  <div className={styles.tabs} aria-label="تصفّح الفهرس">
                    <button type="button" aria-pressed={section === "readers"} onClick={() => setSection("readers")}>القرّاء</button>
                    <button type="button" aria-pressed={section === "surahs"} onClick={() => setSection("surahs")}>السور</button>
                  </div>
                </>
              )}

              {!reader && (deferredQuery ? matchingReaders.length > 0 : section === "readers") && (
                <section>
                  <h2>{deferredQuery ? "القرّاء" : "قرّاء مختارون"}</h2>
                  <div className={styles.readerGrid}>{(deferredQuery ? matchingReaders : FEATURED_READERS).map((item) => <ReaderCard key={item.id} reader={item} basePath={basePath} />)}</div>
                  {!deferredQuery && <>
                    <h2>جميع القرّاء</h2>
                    <div className={styles.readerList}>{READERS.map((item) => <Link key={item.id} href={`${basePath}/${item.id}`} prefetch={false}>{item.name}<Icon icon={ArrowUpLeft01Icon} size={14} /></Link>)}</div>
                  </>}
                </section>
              )}

              {showSurahs && matchingSurahs.length > 0 && (
                <section>
                  <div className={styles.sectionHeading}>
                    <h2>{reader ? "تلاوات القارئ" : "السور"}</h2>
                    {reader && <label className={styles.recording}>الرواية والتسجيل
                      <select value={recording.id} onChange={(event) => setRecordingId(event.target.value)}>
                        {reader.recordings.map((entry) => <option key={entry.id} value={entry.id}>{entry.rewaya}</option>)}
                      </select>
                    </label>}
                  </div>
                  <ol className={styles.tracks}>
                    {matchingSurahs.map((surah) => {
                      const track = tracks[surah.id - 1];
                      return (
                        <li key={surah.id} data-current={player.track?.id === track.id || undefined}>
                          <span className={styles.trackNumber}>{number(surah.id)}</span>
                          <PlayButton track={track} queue={tracks} variant="icon" label={`${player.playing && player.track?.id === track.id ? "أوقف" : "استمع إلى"} ${track.title}`} />
                          <div><strong>{track.title}</strong><small>{surah.type} · {number(surah.verses)} آية</small></div>
                          <button type="button" className={styles.add} aria-label={`شغّل ${track.title} بعد التلاوة الحالية`} disabled={player.track?.id === track.id || player.queue[player.index + 1]?.id === track.id}
                            onClick={() => { player.playNext(track); setNotice(`أُضيفت ${track.title} لتُشغَّل بعد التلاوة الحالية`); }}>
                            <Icon icon={Add01Icon} size={20} />
                          </button>
                        </li>
                      );
                    })}
                  </ol>
                </section>
              )}
              {deferredQuery && !matchingSurahs.length && (reader || !matchingReaders.length) && <p className={styles.empty}>لا توجد نتائج لهذا البحث.</p>}
              {profilePortrait && <a className={styles.credit} href={`https://commons.wikimedia.org/wiki/File:${encodeURIComponent(profilePortrait.source)}`} target="_blank" rel="noreferrer">{profilePortrait.credit}</a>}
            </>
          )}
          <span className={styles.srOnly} role="status">{notice}</span>
        </div>

        <aside className={styles.side} aria-label="التلاوة الحالية">
          <div className={styles.tabs}>
            <button type="button" aria-pressed={panel === "verses"} onClick={() => setPanel("verses")}><Icon icon={HeadphonesIcon} size={16} /> يُتلى الآن</button>
            <button type="button" aria-pressed={panel === "queue"} onClick={() => setPanel("queue")}><Icon icon={Queue01Icon} size={16} /> القائمة{player.queue.length ? ` · ${number(player.queue.length)}` : ""}</button>
          </div>
          {panel === "verses" ? <NowPlaying activity={activity} key={player.track?.id} saved={savedTracks.some(({ id }) => id === player.track?.id)} onSave={saveTrack} /> : (
            <ol className={styles.queue}>
              {player.queue.map((item, index) => (
                <li key={item.id}>
                  <button type="button" data-current={player.index === index || undefined}
                    onClick={() => player.index === index ? player.toggle() : player.play(item, player.queue)}>
                    <span>{number(index + 1)}</span><div><strong>{item.title}</strong><small>{item.subtitle}</small></div>
                  </button>
                </li>
              ))}
              {!player.queue.length && <li className={styles.empty}>لم تُضف تلاوات إلى القائمة بعد.</li>}
            </ol>
          )}
        </aside>
      </div>
    </div>
  );
}
