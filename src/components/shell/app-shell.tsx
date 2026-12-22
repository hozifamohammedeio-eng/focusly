"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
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
import { activeDock, dockItems, meActive, type DockKey } from "./navigation";
import { ThemeToggle } from "./theme-toggle";

import styles from "./app-shell.module.css";

type IconName = DockKey | "assistant" | "settings" | "streak" | "coin" | "pages" | "more";

const icons: Record<IconName, ReactNode> = {
  home: <><path d="m3 10.5 9-7 9 7" /><path d="M5.5 9.5V20h13V9.5" /><path d="M10 20v-5.5h4V20" /></>,
  tasks: <><rect x="4" y="4" width="16" height="16" rx="4" /><path d="m8.5 12.2 2.4 2.4 4.6-5" /></>,
  focus: <><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></>,
  planner: <><rect x="4" y="5" width="16" height="15" rx="4" /><path d="M8 3.5V7m8-3.5V7M4 10.5h16" /></>,
  city: <><path d="M3.5 20.5V10h6v10.5M9.5 20.5V4.5h6v16M15.5 20.5v-8h5v8M2.5 20.5h19" /><path d="M12.5 8h.01m-.01 3.5h.01m-.01 3.5h.01" /></>,
  assistant: <><path d="M12 3.5 13.8 9l5.7 1.8-5.7 1.8L12 18l-1.8-5.4L4.5 10.8 10.2 9Z" /><path d="M19 3.5v3m1.5-1.5h-3" /></>,
  settings: <><path d="M4 7h8m4 0h4M4 12h3m4 0h9M4 17h10m4 0h2" /><circle cx="14" cy="7" r="2" /><circle cx="9" cy="12" r="2" /><circle cx="16" cy="17" r="2" /></>,
  streak: <path d="M12 3c.6 3.2 4.6 5 4.6 9.3A4.6 4.6 0 0 1 12 17a4.6 4.6 0 0 1-4.6-4.7c0-2 1.2-3.3 2.2-4.4.1 1.2.6 2 1.4 2.4C11 7.4 10.9 5.2 12 3Z" />,
  coin: <><circle cx="12" cy="12" r="8" /><path d="M12 8v8m-2-6h3a1.4 1.4 0 0 1 0 2.8h-2a1.4 1.4 0 0 0 0 2.8h3.2" /></>,
  pages: <><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" /></>,
  more: <><circle cx="5.5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18.5" cy="12" r="1.4" /></>,
};

function Icon({ name, size = 22 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width={size} height={size} fill="none"
      stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      {icons[name]}
    </svg>
  );
}

function initials(name: string | null) {
  const text = (name ?? "").trim();
  return text ? Array.from(text)[0]!.toUpperCase() : "F";
}

export function AppShell({ settings, name, stats, children }: {
  settings: Database["public"]["Tables"]["user_settings"]["Row"];
  name: string | null;
  stats: ShellStats;
  children: ReactNode;
}) {
  const { locale, setLocale } = useLocale();
  const { setTheme, setAccent } = useTheme();
  const path = usePathname();
  const t = shellCopy[locale];
  const synced = useRef("");
  const [assistantAvailable, setAssistantAvailable] = useState(false);
  // The menu is open only for the page it was opened on, so navigating closes it without an effect.
  const [openAt, setOpenAt] = useState<string | null>(null);
  const menuOpen = openAt === path;
  const menuRoot = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const dockActiveKey = activeDock(path);
  const firstName = (name ?? "").trim().split(/\s+/)[0] ?? "";

  // Same one-way sync as the previous shell: the saved settings win over local state.
  useEffect(() => {
    const key = JSON.stringify(settings);
    if (synced.current === key) return;
    synced.current = key;
    setLocale(settings.locale);
    setTheme(settings.theme);
    setAccent(settings.accent);
  }, [settings, setLocale, setTheme, setAccent]);

  // The companion announces whether it is enabled; its entry in the "more" menu only exists when it is.
  useEffect(() => {
    const onAvailability = (event: Event) => setAssistantAvailable((event as CustomEvent<unknown>).detail === true);
    window.addEventListener("focusly-companion-availability", onAvailability);
    return () => window.removeEventListener("focusly-companion-availability", onAvailability);
  }, []);

  // The menu closes on Escape (focus returns to its button) and on a click outside it.
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") { setOpenAt(null); menuButton.current?.focus(); } };
    const onPointer = (event: PointerEvent) => { if (!menuRoot.current?.contains(event.target as Node)) setOpenAt(null); };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => { document.removeEventListener("keydown", onKey); document.removeEventListener("pointerdown", onPointer); };
  }, [menuOpen]);

  return (
    <div className={styles.root} data-fx-shell>
      <NavigationProgress />
      <a className="skip-link" href="#main">{t.skip}</a>

      <nav className={styles.dock} aria-label={t.dock}>
        <Link href="/app" className={styles.logo} aria-label={t.logo}><Logo size={44} /></Link>
        <ul>
          {dockItems.map((item) => {
            const active = dockActiveKey === item.key;
            return (
              <li key={item.key}>
                <Link href={item.href} aria-current={active ? "page" : undefined}
                  className={`${styles.dockLink} ${active ? styles.dockActive : ""}`}>
                  <span className={styles.dockIcon}><Icon name={item.key} size={24} /></span>
                  <span className={styles.dockLabel}>{t[item.key]}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className={styles.main}>
        <header className={styles.topbar} aria-label={t.topbar}>
          <div className={styles.greeting}>
            <p className={styles.hello}>{firstName ? `${t.hello}${locale === "ar" ? "، " : ", "}${firstName}` : t.hello}</p>
            <p className={styles.sub}>{t.helloSub}</p>
          </div>
          <div className={styles.actions}>
            {stats.level !== null && (
              <span className={styles.chip} role="status" aria-label={`${t.level}: ${stats.level}`}>
                <span className={styles.levelLabel} aria-hidden="true">LV</span><span className={styles.num}>{stats.level}</span>
              </span>
            )}
            {stats.coins !== null && (
              <span className={styles.chip} role="status" aria-label={`${t.coins}: ${stats.coins}`}>
                <Icon name="coin" size={18} /><span className={styles.num}>{stats.coins}</span>
              </span>
            )}
            {stats.streak !== null && (
              <span className={styles.chip} role="status" aria-label={`${t.streak}: ${stats.streak}`}>
                <Icon name="streak" size={18} /><span className={styles.num}>{stats.streak}</span>
              </span>
            )}
            <div className={styles.moreWrap} ref={menuRoot}>
              <button type="button" ref={menuButton} className={styles.iconButton} aria-label={t.more}
                aria-expanded={menuOpen} aria-haspopup="true" aria-controls="shell-more-menu"
                onClick={() => setOpenAt(menuOpen ? null : path)}>
                <Icon name="more" />
              </button>
              {menuOpen && (
                <ul id="shell-more-menu" className={styles.menu}>
                  {assistantAvailable && (
                    <li>
                      <button type="button" className={styles.menuItem} aria-label={t.assistant}
                        onClick={() => { setOpenAt(null); window.dispatchEvent(new Event("focusly-companion-open")); }}>
                        <Icon name="assistant" /><span>{t.assistant}</span>
                      </button>
                    </li>
                  )}
                  <li><ThemeToggle menuItem /></li>
                  <li>
                    <Link href="/app/settings" className={styles.menuItem} aria-label={t.settings}
                      aria-current={path.startsWith("/app/settings") ? "page" : undefined}>
                      <Icon name="settings" /><span>{t.settings}</span>
                    </Link>
                  </li>
                </ul>
              )}
            </div>
            <Link href="/app/statistics" className={styles.avatar} aria-label={t.me}
              aria-current={meActive(path) ? "page" : undefined}>{initials(name)}</Link>
          </div>
        </header>

        <TimeZoneSetup settings={settings} />
        <div className={styles.content}>{children}</div>
        <NoticeHost />
      </div>

      <CompanionHost zone={settings.time_zone || "UTC"} launcher />
    </div>
  );
}
