import { Hero } from "../components/home/hero";
import { ScrollFilm } from "../components/home/scroll-film";
import { VerseOfDay } from "../components/home/verse-of-day";
import { HomeSections } from "../components/home/home-sections";
import styles from "./page.module.scss";

export default function HomePage() {
  return (
    <div className={styles.home}>
      <Hero />
      <ScrollFilm />
      <div id="below" className={styles.below}>
        <VerseOfDay />
        <HomeSections />
      </div>
    </div>
  );
}
