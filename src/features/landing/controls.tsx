"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import { useTheme } from "@/features/theme/theme-provider";
import styles from "./landing.module.css";

export function LandingLanguage({ ar }: { ar: boolean }) {
  const { setLocale } = useLocale();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return <button type="button" className="lq-b lq-s" lang={ar ? "en" : "ar"} disabled={pending} aria-busy={pending}
    onClick={() => { setLocale(ar ? "en" : "ar"); startTransition(() => router.refresh()); }}>{ar ? "English" : "العربية"}</button>;
}

/** Auto, day or night, kept on this device: a visitor has no account to save it to. */
export function LandingLight({ ar }: { ar: boolean }) {
  const { theme, setTheme } = useTheme();
  const t = shellCopy[ar ? "ar" : "en"];
  return <div className={`lq-seg ${styles.light}`} data-seg="" role="group" aria-label={t.groups.light}>
    <span className="lq-lens" data-lens="" aria-hidden="true" />
    {(["system", "light", "dark"] as const).map(value => <button key={value} type="button" data-on={theme === value ? "1" : "0"} aria-pressed={theme === value} onClick={() => setTheme(value)}>{t.lights[value]}</button>)}
  </div>;
}
