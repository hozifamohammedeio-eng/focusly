"use client";

import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { useLocale } from "@/features/i18n/locale-provider";
import { companionBootstrap, companionContext, dueStudyReminders } from "./actions";
import { automaticGreeting, shouldAutoOpen } from "./greeting";
import { CompanionAvatar } from "./avatar";
import { companionCopy } from "./copy";
import type { CompanionPreference } from "./model";
import styles from "./companion.module.css";
import { useExperience } from "@/features/study-continuity/experience-provider";

const CompanionPanel = lazy(() => import("./panel"));
type Boot = { owner: string; preference: CompanionPreference | null };

/**
 * `launcher={false}` hides the floating bubble: the app shell opens the panel
 * through the "focusly-companion-open" event and learns whether the companion
 * is enabled from "focusly-companion-availability". Default behaviour is unchanged.
 */
export function CompanionHost({ zone, launcher = true }: { zone: string; launcher?: boolean }) {
  const { locale } = useLocale();
  const { value: preferences } = useExperience();
  const [boot, setBoot] = useState<Boot | null>(null);
  const [open, setOpen] = useState(false);
  const [greeting, setGreeting] = useState<string | null>(null);
  const [notice, setNotice] = useState<string[]>([]);
  const [selection, setSelection] = useState<{ id: string; title: string; day: string } | null>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusActive = useRef(true);

  useEffect(() => {
    const onSelection = (event: Event) => {
      const row = (event as CustomEvent<unknown>).detail as Record<string, unknown> | null;
      if (row?.kind === "block" && typeof row.id === "string" && typeof row.title === "string" && typeof row.day === "string")
        setSelection({ id: row.id, title: row.title.slice(0, 200), day: row.day });
    };
    window.addEventListener("focusly-agent-selection", onSelection);
    return () => window.removeEventListener("focusly-agent-selection", onSelection);
  }, []);

  useEffect(() => {
    const onOpen = () => { setGreeting(null); setOpen(true); };
    window.addEventListener("focusly-companion-open", onOpen);
    return () => window.removeEventListener("focusly-companion-open", onOpen);
  }, []);

  const companionEnabled = !!boot && boot.preference?.enabled !== false;
  useEffect(() => {
    window.dispatchEvent(new CustomEvent("focusly-companion-availability", { detail: companionEnabled }));
  }, [companionEnabled]);

  useEffect(() => {
    let active = true;
    let generation = 0;
    async function load() {
      const request = ++generation;
      const result = await companionBootstrap();
      if (!active || request !== generation) return;
      if (!result.ok) { focusActive.current = true; setBoot(null); return; } // Unknown focus state must suppress proactive messages.
      const { owner, preference } = result.value;
      setBoot(result.value);
      let greeted = false;
      try { greeted = sessionStorage.getItem(`focusly-companion-greeted:${owner}`) === "1"; } catch { /* optional storage */ }
      const context = await companionContext();
      if (!active || request !== generation) return;
      if (!context.ok) { focusActive.current = true; return; }
      focusActive.current = context.value.activeFocus ?? true;
      if (!preferences.proactive || preferences.motivation === "off" || !shouldAutoOpen(!!preference, preference?.enabled ?? true, preference?.auto_greeting_enabled ?? true, greeted)) return;
      if (focusActive.current) return;
      if (!preference) { setOpen(true); return; }
      setGreeting(automaticGreeting(context.value, locale));
      setOpen(true);
      try { sessionStorage.setItem(`focusly-companion-greeted:${owner}`, "1"); } catch { /* optional storage */ }
    }
    void load();
    const reload = () => { void load(); };
    const focus = (event: Event) => { generation++; focusActive.current = ["running", "paused"].includes(String((event as CustomEvent).detail)); };
    window.addEventListener("focusly-companion-settings", reload);
    window.addEventListener("focusly-context-refresh", reload);
    window.addEventListener("focusly-focus-state", focus);
    return () => { active = false; window.removeEventListener("focusly-companion-settings", reload);
      window.removeEventListener("focusly-context-refresh", reload); window.removeEventListener("focusly-focus-state", focus);
    };
  }, [locale, preferences.proactive, preferences.motivation]);

  useEffect(() => {
    if (!boot?.preference?.enabled || !preferences.proactive) return;
    let active = true;
    const poll = async () => {
      if (focusActive.current || document.visibilityState !== "visible") return;
      const result = await dueStudyReminders();
      if (!active || focusActive.current || document.visibilityState !== "visible" || !result.ok || !result.value.length) return;
      const messages = result.value.map(item => companionCopy[locale].reminderDue(item.title));
      setNotice(previous => [...previous, ...messages].slice(-10));
      if (typeof Notification !== "undefined" && Notification.permission === "granted") {
        for (const body of messages) {
          try { new Notification("Focusly", { body }); } catch { /* In-app reminder remains available. */ }
        }
      }
    };
    void poll();
    const timer = window.setInterval(() => void poll(), 60_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [boot?.owner, boot?.preference?.enabled, locale, preferences.proactive]);

  if (!boot || boot.preference?.enabled === false) return null;
  const name = boot.preference?.companion_name ?? null;
  const close = () => {
    setOpen(false);
    window.requestAnimationFrame(() => trigger.current?.focus());
  };
  return <div className={styles.host}>
    {notice.length > 0 && <div role="status" className="mb-2 max-w-sm rounded-2xl border bg-[var(--surface)] p-3 text-sm shadow-lg">
      <ul className="grid gap-1">{notice.map((message, index) => <li key={index} dir="auto">{message}</li>)}</ul>
      <button type="button" className="mt-2 underline" onClick={() => setNotice([])} aria-label={locale === "ar" ? "إغلاق التذكيرات" : "Dismiss reminders"}>×</button>
    </div>}
    {open && <Suspense fallback={null}><CompanionPanel key={boot.owner} zone={zone} name={name} greeting={greeting} onClose={close} selection={selection}
      onNamed={next => {
        try { sessionStorage.setItem(`focusly-companion-greeted:${boot.owner}`, "1"); } catch { /* optional storage */ }
        setBoot({ ...boot, preference: { companion_name: next, enabled: true, auto_greeting_enabled: true } });
        setGreeting(null);
      }} /></Suspense>}
    {!open && launcher && <button ref={trigger} type="button" className={styles.bubble} aria-label={name ? `${companionCopy[locale].open}: ${name}` : companionCopy[locale].open}
      onClick={() => { setGreeting(null); setOpen(true); }}><CompanionAvatar mood={notice.length ? "reminder" : "neutral"} size={43} /></button>}
  </div>;
}
