"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/features/i18n/locale-provider";
import { dayInZone } from "./logic";

export function announceStudyChange(alreadyRefreshed = false) {
  window.dispatchEvent(new CustomEvent("focusly-study-changed", { detail: alreadyRefreshed }));
}

/** Refresh server-owned data on return/midnight; no offline writes or cached auth data. */
export function LiveStudyContext({ owner, zone, today }: { owner: string; zone: string; today: string }) {
  const router = useRouter();
  const { locale } = useLocale();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    let day = today;
    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(`focusly-study:${owner}`);
    const refresh = () => {
      clearTimeout(refreshTimer);
      refreshTimer = setTimeout(() => {
        if (navigator.onLine && document.visibilityState === "visible") {
          router.refresh();
          window.dispatchEvent(new Event("focusly-context-refresh"));
        }
      }, 150);
    };
    const changed = (event: Event) => {
      if ((event as CustomEvent).detail === true) window.dispatchEvent(new Event("focusly-context-refresh"));
      else refresh();
      channel?.postMessage("changed");
    };
    const connection = () => { setOffline(!navigator.onLine); if (navigator.onLine) refresh(); };
    const returned = () => { if (document.visibilityState === "visible") refresh(); };
    channel?.addEventListener("message", refresh);
    const interval = setInterval(() => {
      const next = dayInZone(new Date().toISOString(), zone);
      if (next !== day) { day = next; refresh(); }
    }, 15_000);
    const initial = setTimeout(() => {
      setOffline(!navigator.onLine);
      if (dayInZone(new Date().toISOString(), zone) !== day) refresh();
    }, 0);
    window.addEventListener("online", connection);
    window.addEventListener("offline", connection);
    window.addEventListener("focusly-study-changed", changed);
    document.addEventListener("visibilitychange", returned);
    window.addEventListener("focus", returned);
    return () => {
      clearTimeout(initial); clearTimeout(refreshTimer); clearInterval(interval); channel?.close();
      window.removeEventListener("online", connection); window.removeEventListener("offline", connection);
      window.removeEventListener("focusly-study-changed", changed); document.removeEventListener("visibilitychange", returned);
      window.removeEventListener("focus", returned);
    };
  }, [owner, zone, today, router]);
  return offline ? <p role="status" className="fixed bottom-4 start-4 z-40 max-w-xs rounded-2xl border bg-[var(--surface)] p-3 text-sm">
    {locale === "ar" ? "الاتصال مقطوع. مدخلاتك الحالية موجودة، ويحتاج الحفظ والمكافآت إلى اتصال." : "Offline. Current inputs stay here; saving and rewards require a connection."}
  </p> : null;
}
