"use client";

import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";

import { AppShell } from "@/components/shell/app-shell";
import { AreaProvider } from "@/components/shell/area";
import { LocaleOverride, announceLocale } from "@/features/i18n/locale-provider";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import { ThemeOverride, announceTheme, applyLight } from "@/features/theme/theme-provider";
import type { Database } from "@/types/database";
import { DemoCompanion } from "./companion";
import { demoCopy } from "./copy";
import { cityOf, pointsOf, progressOf, restartDemo, type DemoState, type DemoTheme } from "./rules";
import { OWNER, localTitle, type Lang } from "./samples";
import { demoSnapshot, setDemoLang, setDemoTheme, subscribeDemo, takeAskedLang, updateDemo, type DemoSnapshot } from "./store";
import styles from "./demo.module.css";

const TRIAL = { base: "/demo", trial: true };
const never = () => null;

export function demoSettings(state: DemoState): Database["public"]["Tables"]["user_settings"]["Row"] {
  return {
    user_id: OWNER, locale: state.lang, theme: state.theme, accent: "violet", focus_minutes: 25, short_break_minutes: 5, long_break_minutes: 15,
    time_zone: state.zone, created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
  };
}

/** Everything the pages draw, counted once for each change. */
function derive({ state, at }: DemoSnapshot) {
  return {
    state, at, now: new Date(at).toISOString(), progress: progressOf(state, at), city: cityOf(state, at), points: pointsOf(state),
    tasks: state.tasks.map(row => localTitle(row, state.lang)), blocks: state.blocks.map(row => localTitle(row, state.lang)),
  };
}
const DemoContext = createContext<ReturnType<typeof derive> | null>(null);
export function useDemo() {
  const value = useContext(DemoContext);
  if (!value) throw new Error("useDemo must be used inside DemoShell.");
  return value;
}

/** The document wears the trial's language and light while the trial is open, and gets its own back afterwards. */
function usePageLook(lang: Lang, theme: DemoTheme | null) {
  useLayoutEffect(() => {
    const root = document.documentElement, before = { lang: root.lang, dir: root.dir, theme: root.dataset.theme };
    return () => {
      root.lang = before.lang; root.dir = before.dir;
      if (before.theme === undefined) delete root.dataset.theme; else root.dataset.theme = before.theme;
      applyLight(); announceLocale(); announceTheme();
    };
  }, []);
  useLayoutEffect(() => {
    const root = document.documentElement, dir = lang === "ar" ? "rtl" : "ltr";
    const apply = () => {
      if (root.lang !== lang) root.lang = lang;
      if (root.dir !== dir) root.dir = dir;
      if (theme && root.dataset.theme !== theme) root.dataset.theme = theme;
      if (theme) applyLight();
    };
    apply();
    // The site's own providers write the saved values when they start, and when another tab changes them.
    const watch = new MutationObserver(apply);
    watch.observe(root, { attributes: true, attributeFilter: ["lang", "dir", "data-theme"] });
    return () => watch.disconnect();
  }, [lang, theme]);
}

function Bar({ lang }: { lang: Lang }) {
  const t = demoCopy[lang];
  return <aside className={styles.bar} aria-label={t.region}>
    <p>{t.notice}</p>
    <button type="button" className="lq-b lq-s" onClick={() => updateDemo(state => restartDemo(state, Date.now()))}>{t.restart}</button>
    <Link className="lq-b lq-s lq-p" href="/signup" prefetch={false}>{t.signup}</Link>
  </aside>;
}

/** The frame of every page of the trial. The pages appear once the browser has made the sample data. */
export function DemoShell({ children }: { children: ReactNode }) {
  const snapshot = useSyncExternalStore<DemoSnapshot | null>(subscribeDemo, demoSnapshot, never);
  const value = useMemo(() => snapshot && derive(snapshot), [snapshot]);
  const lang = snapshot?.state.lang ?? "ar", theme = snapshot?.state.theme ?? null, t = demoCopy[lang];
  usePageLook(lang, theme);
  useEffect(takeAskedLang, []);

  if (!value) return <div className={styles.loading} lang="ar" dir="rtl" role="status">
    <LiquidStage className={styles.drop} level={0.4} aria-hidden="true" /><p>{t.loading}</p>
  </div>;

  const other: Lang = lang === "ar" ? "en" : "ar";
  return (
    <AreaProvider value={TRIAL}>
      <ThemeOverride theme={value.state.theme} setTheme={setDemoTheme}>
        <LocaleOverride locale={lang} setLocale={setDemoLang}>
          <DemoContext.Provider value={value}>
            <AppShell settings={demoSettings(value.state)} name={t.guest} stats={{ streak: value.progress.streak, coins: value.points.coins, level: value.points.level }}
              trial={{
                bar: <Bar lang={lang} />,
                actions: <button type="button" className={`lq-b lq-i ${styles.language}`} lang={other} aria-label={t.other} onClick={() => setDemoLang(other)}><span aria-hidden="true">{other === "en" ? "EN" : "ع"}</span></button>,
                companion: <DemoCompanion key={value.state.run} />,
              }}>
              {children}
            </AppShell>
          </DemoContext.Provider>
        </LocaleOverride>
      </ThemeOverride>
    </AreaProvider>
  );
}
