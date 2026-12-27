/* Runs before the first paint, inline, so a night reader never sees the
   daylight page flash. The choice is kept in localStorage; without one,
   the system's is taken. */

export const THEME_SCRIPT = [
  "(function () {",
  "  try {",
  "    var saved = localStorage.getItem('qurani-theme');",
  "    var dark = saved === 'dark' || (saved !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);",
  "    document.documentElement.classList.toggle('dark', dark);",
  "  } catch (e) {}",
  "})();",
].join("\n");
