import { execFile } from "node:child_process";
import { resolve } from "node:path";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cache = new Map<number, Buffer>();
const pending = new Map<number, Promise<Buffer>>();
const MAX_BYTES = 24 * 1024 * 1024;
let retained = 0;
let windowStart = 0;
let renders = 0;

function generate(page: number) {
  const hit = cache.get(page);
  if (hit) {
    cache.delete(page);
    cache.set(page, hit);
    return Promise.resolve(hit);
  }
  const existing = pending.get(page);
  if (existing) return existing;
  const now = Date.now();
  if (now - windowStart >= 60_000) {
    windowStart = now;
    renders = 0;
  }
  // Public, bounded artwork only: no arbitrary inputs or unsupervised process
  // queue. Repeated requests for the same page share one render.
  if (pending.size >= 2 || renders >= 8) return null;
  renders++;
  const job = new Promise<Buffer>((done, reject) => {
    const env: NodeJS.ProcessEnv = { NODE_ENV: "production" };
    for (const key of ["PATH", "Path", "SystemRoot", "WINDIR", "TEMP", "TMP", "USERPROFILE", "HOME", "FONTCONFIG_PATH", "FONTCONFIG_FILE"]) {
      if (process.env[key]) env[key] = process.env[key];
    }
    execFile(
      process.execPath,
      [resolve(process.cwd(), "discord-bot/src/quran-preview-cli.ts"), String(page)],
      { cwd: process.cwd(), env, windowsHide: true, timeout: 30_000, maxBuffer: 12 * 1024 * 1024, encoding: "buffer" },
      (error, stdout) => {
        if (error || !Buffer.isBuffer(stdout) || stdout.length < 12 ||
            stdout.toString("ascii", 0, 4) !== "RIFF" || stdout.toString("ascii", 8, 12) !== "WEBP") {
          reject(new Error("Artwork unavailable"));
          return;
        }
        done(stdout);
      },
    );
  }).then((image) => {
    while (cache.size >= 12 || retained + image.length > MAX_BYTES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      retained -= cache.get(oldest)!.length;
      cache.delete(oldest);
    }
    if (image.length <= MAX_BYTES) {
      cache.set(page, image);
      retained += image.length;
    }
    return image;
  }).finally(() => pending.delete(page));
  pending.set(page, job);
  return job;
}

function fail(status: number, message: string) {
  return Response.json({ error: message }, {
    status,
    headers: { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff",
      ...(status === 429 || status === 503 ? { "Retry-After": "10" } : {}) },
  });
}

export async function GET(request: Request, context: { params: Promise<{ page: string }> }) {
  const { page: raw } = await context.params;
  if (!/^[1-9]\d{0,2}$/.test(raw) || Number(raw) > 604 || new URL(request.url).search) {
    return fail(400, "اختر صفحة من 1 إلى 604.");
  }
  const page = Number(raw);
  try {
    const job = generate(page);
    if (!job) return fail(429, "المعاينة مشغولة الآن. أعد المحاولة بعد قليل.");
    const image = await job;
    return new Response(new Uint8Array(image), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=3600, stale-while-revalidate=86400",
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": `inline; filename=quran-page-${page}.webp`,
      },
    });
  } catch {
    return fail(503, "لم تتوفر صورة الصفحة الآن.");
  }
}