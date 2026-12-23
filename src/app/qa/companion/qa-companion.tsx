"use client";

import { useEffect } from "react";
import { setMood } from "@/features/liquid/state";
import { CompanionAvatar } from "@/features/study-companion/avatar";
import CompanionPanel from "@/features/study-companion/panel";
import { companionCopy } from "@/features/study-companion/copy";
import { COMPANION_STATES, type CompanionState } from "@/features/study-companion/state";
import { useLocale } from "@/features/i18n/locale-provider";
import styles from "@/features/study-companion/companion.module.css";

const SIZES = [40, 56, 96, 200] as const;

/** Local QA only: the real launcher and panel markup, and a sheet of every state at every size. */
export function QACompanion({ view, state }: { view: string; state: CompanionState }) {
  const { locale } = useLocale();
  const t = companionCopy[locale];
  // After the shell's own assistant has set its mood.
  useEffect(() => { const timer = setTimeout(() => setMood(state), 300); return () => clearTimeout(timer); }, [state]);
  if (view === "sheet") {
    return <main id="main" style={{ padding: 24, display: "grid", gap: 20 }}>
      {COMPANION_STATES.map(name => <section key={name} data-fx-card style={{ display: "grid", gap: 8 }}>
        <h2 style={{ fontSize: 16, fontWeight: 700 }}>{name}</h2>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 28, flexWrap: "wrap" }}>
          {SIZES.map(size => <figure key={size} style={{ display: "grid", justifyItems: "center", gap: 6, margin: 0 }}>
            <CompanionAvatar state={name} size={size} label={size === 96 ? t.avatarLabel[name] : undefined} />
            <figcaption style={{ fontSize: 12, color: "var(--fx-muted)" }}>{size}px</figcaption>
          </figure>)}
        </div>
      </section>)}
    </main>;
  }
  return <main id="main" style={{ minHeight: "80vh", padding: 24 }}>
    <h1 className="sr-only">Study companion preview</h1>
    <div className={styles.host} data-open={view === "closed" ? undefined : true}>
      {view === "open"
        ? <CompanionPanel zone="Africa/Cairo" name="Sunny" greeting={t.greetingTasks(3)} ambient={state} onClose={() => undefined} onNamed={() => undefined} selection={null} />
        : view === "setup"
          ? <CompanionPanel zone="Africa/Cairo" name={null} greeting={null} ambient={state} onClose={() => undefined} onNamed={() => undefined} selection={null} />
          : <button type="button" className={`lq-glass ${styles.bubble}`} data-liquid-face="" aria-label={`${t.open}: Sunny`} />}
    </div>
  </main>;
}
