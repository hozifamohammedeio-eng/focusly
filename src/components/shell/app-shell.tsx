"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { AppLink as Link, appPath, useArea } from "./area";
import { NoticeHost } from "@/components/ui/notice";
import { usePathname } from "next/navigation";

import { Logo } from "@/components/brand/logo";
import { NavigationProgress } from "@/components/layout/navigation-progress";
import { TimeZoneSetup } from "@/features/focus/settings";
import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { CompanionHost } from "@/features/study-companion/host";
import { useTheme } from "@/features/theme/theme-provider";
import type { ShellStats } from "@/features/shell/stats";
import type { Database } from "@/types/database";
import { activeDock, dockItems, meActive } from "./navigation";
import { Icon, MoreIcon } from "./icons";
import { PagesSheet } from "./pages-sheet";

import styles from "./app-shell.module.css";

function initials(name: string | null) {
  const text = (name ?? "").trim();
  return text ? Array.from(text)[0]!.toUpperCase() : "F";
}

/** What the public trial puts in the shell. Nothing that needs an account is mounted there. */
export type TrialShell = {
  /** The notice that stays at the top of every page. */
  bar: ReactNode;
  /** Beside the menu button. */
  actions: ReactNode;
  /** In place of the assistant. */
  companion: ReactNode;
};

export function AppShell({ settings, name, stats, trial, children }: {
  settings: Database["public"]["Tables"]["user_settings"]["Row"];
  name: string | null;
  stats: ShellStats;
  trial?: TrialShell;
  children: ReactNode;
}) {
  const { locale, setLocale } = useLocale();
  const { setTheme, setAccent } = useTheme();
  const { base } = useArea(), path = appPath(base, usePathname());
  const copy = shellCopy[locale];
  const t = trial ? { ...copy, me: copy.tabs.progress } : copy; // the trial has no challenges or achievements page
  const synced = useRef("");
  const [assistantAvailable, setAssistantAvailable] = useState(false);
  // The sheet is open only for the page it was opened on, so navigating closes it without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const pagesOpen = openAt === path;
  const dockActiveKey = activeDock(path);

  // Same one-way sync as the previous shell: the saved settings win over local state.
  useEffect(() => {
    if (trial) return;
    const key = JSON.stringify(settings);
    if (synced.current === key) return;
    synced.current = key;
    setLocale(settings.locale);
    setTheme(settings.theme);
    setAccent(settings.accent);
  }, [settings, setLocale, setTheme, setAccent, trial]);

  // The companion announces whether it is enabled; its tile in "All pages" only exists when it is.
  useEffect(() => {
    const onAvailability = (event: Event) => setAssistantAvailable((event as CustomEvent<unknown>).detail === true);
    window.addEventListener("focusly-companion-availability", onAvailability);
    return () => window.removeEventListener("focusly-companion-availability", onAvailability);
  }, []);

  return (
    <div className={styles.root} data-fx-shell data-trial={trial ? "" : undefined}>
      <NavigationProgress />
      <a className="skip-link" href="#main">{t.skip}</a>
      {trial?.bar}

      <header className={styles.topbar} aria-label={t.topbar}>
        <Link href="/app" className={styles.logo} aria-label={t.logo}><Logo size={34} wordmark /></Link>
        <div className={styles.actions}>
          <Link href="/app/statistics" className={`lq-b ${styles.stats}`} aria-current={meActive(path) ? "page" : undefined}
            aria-label={[t.me, stats.streak !== null && `${t.streak}: ${stats.streak}`, stats.coins !== null && `${t.coins}: ${stats.coins}`].filter(Boolean).join(" · ")}>
            {stats.streak !== null && <span className={styles.stat}><Icon name="streak" size={17} />{stats.streak}</span>}
            {stats.coins !== null && <span className={styles.stat}><Icon name="coins" size={17} />{stats.coins}</span>}
            <span className={styles.avatar} aria-hidden="true">{initials(name)}</span>
          </Link>
          {trial?.actions}
          <button type="button" className="lq-b lq-i" aria-label={t.allPages} aria-expanded={pagesOpen} aria-haspopup="dialog"
            aria-controls={pagesOpen ? "shell-pages" : undefined} onClick={() => setOpenAt(path)}>
            <MoreIcon />
          </button>
        </div>
      </header>

      <nav className={`lq-glass ${styles.dock}`} data-liquid-edge="" aria-label={t.dock}>
        <div className="lq-seg" data-seg="">
          <span className="lq-lens" data-lens="" aria-hidden="true" />
          <ul>
            {dockItems.map((item) => {
              const active = dockActiveKey === item.key;
              return (
                <li key={item.key}>
                  <Link href={item.href} data-on={active ? "1" : "0"} aria-current={active ? "page" : undefined} draggable={false}>
                    <Icon name={item.key} size={23} /><span>{t[item.key]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      </nav>

      {!trial && <TimeZoneSetup settings={settings} />}
      <div className={styles.content}>{children}</div>
      <div className={styles.floor} aria-hidden="true" />
      <NoticeHost />

      {trial ? trial.companion : <CompanionHost zone={settings.time_zone || "UTC"} launcher />}
      {pagesOpen && <PagesSheet name={(name ?? "").trim()} initial={initials(name)} level={stats.level} assistant={assistantAvailable} onClose={() => setOpenAt(null)} />}
    </div>
  );
}
