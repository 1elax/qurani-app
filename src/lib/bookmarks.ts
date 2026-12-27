/* The things a reader keeps on this machine: a bookmarked ayah, a hifz
   mark, the page they closed the mushaf on. Kept in localStorage, so no
   account is asked for and nothing leaves the browser. */

export type Mark = { s: number; a: number; note?: string; at: number };

const SAVED = "qurani-saved";
const MEMORY = "qurani-memory";

const read = <T,>(key: string, fallback: T): T => {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key: string, value: unknown) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* a private window may refuse; the page still reads */
  }
};

export const loadMarks = (): Mark[] => read<Mark[]>(SAVED, []);

export function saveMark(mark: Mark) {
  const marks = loadMarks().filter((m) => !(m.s === mark.s && m.a === mark.a));
  marks.unshift(mark);
  write(SAVED, marks.slice(0, 500));
}

export function dropMark(s: number, a: number) {
  write(SAVED, loadMarks().filter((m) => !(m.s === s && m.a === a)));
}

export const isMarked = (s: number, a: number) => loadMarks().some((m) => m.s === s && m.a === a);

export type Memory = {
  lastPage?: number;
  lastSurah?: number;
  lastAyah?: number;
  reciter?: string;
  recents: { s: number; a: number; at: number }[];
};

export const loadMemory = (): Memory => read<Memory>(MEMORY, { recents: [] });

export function remember(patch: Partial<Memory>) {
  write(MEMORY, { ...loadMemory(), ...patch });
}

export function noteRecent(s: number, a: number) {
  const memory = loadMemory();
  const recents = memory.recents.filter((r) => !(r.s === s && r.a === a));
  recents.unshift({ s, a, at: Date.now() });
  remember({ recents: recents.slice(0, 12), lastSurah: s, lastAyah: a });
}

export const persistenceSupported = () => {
  try {
    window.localStorage.setItem("qurani-probe", "1");
    window.localStorage.removeItem("qurani-probe");
    return true;
  } catch {
    return false;
  }
}
