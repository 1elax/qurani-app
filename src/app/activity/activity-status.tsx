"use client";

import { useEffect, useState } from "react";
import { isDiscordActivityHost } from "../../lib/activity-media";

type Status = "preview" | "connecting" | "ready" | "unconfigured" | "failed";
const labels: Record<Status, string> = {
  preview: "معاينة المتصفح",
  connecting: "جارٍ الاتصال بديسكورد",
  ready: "نشاط ديسكورد متصل",
  unconfigured: "النشاط غير مهيّأ",
  failed: "تعذّر الاتصال بديسكورد",
};
let handshake: Promise<void> | null = null;

function connect(clientId: string) {
  if (!handshake) {
    handshake = import("@discord/embedded-app-sdk").then(async ({ DiscordSDK }) => {
      const sdk = new DiscordSDK(clientId, { disableConsoleLogOverride: true });
      await sdk.ready();
    });
  }
  return handshake;
}

export function ActivityStatus() {
  const [status, setStatus] = useState<Status>("preview");

  useEffect(() => {
    let mounted = true;
    const later = (value: Status) => { if (mounted) setStatus(value); };
    const query = new URLSearchParams(window.location.search);
    if (!isDiscordActivityHost() || window.parent === window) return;
    // The original query remains available during client navigation via the SDK promise.
    const clientId = process.env.NEXT_PUBLIC_DISCORD_ACTIVITY_CLIENT_ID || process.env.NEXT_PUBLIC_DISCORD_CLIENT_ID;
    if (!clientId || !/^\d{17,20}$/.test(clientId)) {
      queueMicrotask(() => later("unconfigured"));
      return;
    }
    if (!handshake && !(query.get("frame_id") && query.get("instance_id") && query.get("platform"))) {
      queueMicrotask(() => later("failed"));
      return;
    }
    queueMicrotask(() => later("connecting"));
    const timer = window.setTimeout(() => later("failed"), 12000);
    void connect(clientId).then(() => later("ready"), () => later("failed")).finally(() => clearTimeout(timer));
    return () => { mounted = false; clearTimeout(timer); };
  }, []);

  if (status !== "unconfigured" && status !== "failed") return null;
  return <span role="status" style={{ fontSize: ".68rem", color: "var(--muted-foreground)", textAlign: "center" }}>{labels[status]}</span>;
}