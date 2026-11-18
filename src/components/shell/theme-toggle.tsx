"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { mutate } from "@/features/planning/actions";
import { useTheme } from "@/features/theme/theme-provider";

import styles from "./app-shell.module.css";

/**
 * Round moon/sun button for the top bar. Same behaviour as the previous quick
 * switcher: optimistic local change, saved through the existing settings
 * mutation, rolled back if the save fails.
 */
export function ThemeToggle({ menuItem = false }: { menuItem?: boolean } = {}) {
  const { theme, setTheme } = useTheme();
  const { locale } = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [systemDark, setSystemDark] = useState(false);
  const t = shellCopy[locale];

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const isDark = theme === "dark" || (theme === "system" && systemDark);

  function toggle() {
    if (pending) return;
    const previous = theme;
    const next = isDark ? "light" : "dark";
    setTheme(next);
    const form = new FormData();
    form.set("entity", "settings");
    form.set("action", "save");
    form.set("theme", next);
    startTransition(async () => {
      try {
        const response = await mutate(form);
        if (response.error) {
          setTheme(previous);
          return;
        }
        router.refresh();
      } catch {
        setTheme(previous);
      }
    });
  }

  return (
    <button type="button" className={menuItem ? styles.menuItem : styles.iconButton} onClick={toggle} aria-busy={pending}
      aria-label={isDark ? t.themeToLight : t.themeToDark}>
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" width="22" height="22" fill="none"
        stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <g className={styles.iconSun}><circle cx="12" cy="12" r="3.8" /><path d="M12 2.8v2.2m0 14v2.2M2.8 12H5m14 0h2.2M5.5 5.5l1.6 1.6m9.8 9.8 1.6 1.6m0-13-1.6 1.6M7.1 16.9l-1.6 1.6" /></g>
        <path className={styles.iconMoon} d="M20.2 15.2A8.3 8.3 0 0 1 8.8 3.8a8.55 8.55 0 1 0 11.4 11.4Z" />
      </svg>
      {menuItem && <span>{isDark ? t.themeToLight : t.themeToDark}</span>}
    </button>
  );
}
