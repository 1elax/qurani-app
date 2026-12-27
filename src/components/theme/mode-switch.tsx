"use client";

import { useEffect, useSyncExternalStore } from "react";
import styles from "./mode-switch.module.scss";

type Mode = "light" | "dark";

const KEY = "qurani-theme";
const SYSTEM = "(prefers-color-scheme: dark)";
const MODE_CHANGED = "qurani-mode-changed";
let themeTransition: ViewTransition | undefined;
let themeRevision = 0;

function updateTheme(dark: boolean) {
  const root = document.documentElement;
  const revision = ++themeRevision;
  const apply = () => {
    if (revision === themeRevision) root.classList.toggle("dark", dark);
  };

  themeTransition?.skipTransition();
  if (
    root.classList.contains("dark") === dark ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !document.startViewTransition
  ) {
    apply();
    return;
  }

  root.dataset.themeTransition = "";
  const transition = document.startViewTransition(apply);
  themeTransition = transition;
  const cleanup = () => {
    if (themeTransition !== transition) return;
    themeTransition = undefined;
    delete root.dataset.themeTransition;
  };
  void transition.finished.then(cleanup, cleanup);
}

function readMode(): Mode | null {
  const saved = window.localStorage.getItem(KEY);
  return saved === "dark" || saved === "light" ? saved : null;
}

function subscribeMode(callback: () => void) {
  window.addEventListener(MODE_CHANGED, callback);
  return () => window.removeEventListener(MODE_CHANGED, callback);
}

export function ModeSwitch() {
  const mode = useSyncExternalStore(subscribeMode, readMode, () => null);
  useEffect(() => {
    const query = window.matchMedia(SYSTEM);
    const followSystem = (event: MediaQueryListEvent) => {
      if (readMode() === null) updateTheme(event.matches);
    };
    query.addEventListener("change", followSystem);
    return () => query.removeEventListener("change", followSystem);
  }, []);

  const apply = (next: Mode | null) => {
    const dark =
      next === "dark" ||
      (next === null && window.matchMedia(SYSTEM).matches);
    if (next) window.localStorage.setItem(KEY, next);
    else window.localStorage.removeItem(KEY);
    updateTheme(dark);
    window.dispatchEvent(new Event(MODE_CHANGED));
  };

  return (
    <div className={styles.switch} data-mode={mode ?? "system"} role="group" aria-label="وضع العرض">
      <button
        type="button"
        className={styles.segment}
        aria-pressed={mode === "light"}
        onClick={() => apply("light")}
      >
        نهاري
      </button>
      <button
        type="button"
        className={styles.segment}
        aria-pressed={mode === null}
        onClick={() => apply(null)}
      >
        تلقائي
      </button>
      <button
        type="button"
        className={styles.segment}
        aria-pressed={mode === "dark"}
        onClick={() => apply("dark")}
      >
        ليلي
      </button>
    </div>
  );
}
