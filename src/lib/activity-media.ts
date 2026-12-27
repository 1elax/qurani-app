// Only official recitation origins already used by Biyusr are remapped.
// Discord's Activity proxy is configured in the Developer Portal.
const prefixes: Record<string, string> = {
  "cdn.mp3quran.net": "/activity-media",
  "api.mp3quran.net": "/activity-media/timings",
};

export function isDiscordActivityHost() {
  return typeof window !== "undefined" && /^\d+\.discordsays\.com$/i.test(window.location.hostname);
}

export function activityMediaUrl(value: string) {
  if (!isDiscordActivityHost()) return value;
  try {
    const url = new URL(value);
    const prefix = url.protocol === "https:" && prefixes[url.hostname];
    if (prefix) return `${prefix}${url.pathname}${url.search}`;
  } catch { /* relative local track */ }
  return value;
}