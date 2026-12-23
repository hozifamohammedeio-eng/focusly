"use client";

import { useLocale } from "@/features/i18n/locale-provider";
import { shellCopy } from "@/features/i18n/shell";
import styles from "@/styles/public.module.css";

/**
 * Language picker for the Welcome / sign-in screens. It only sets the device
 * language (cookie + localStorage through the locale provider); it never writes
 * to the database, so it works before an account exists. The choice carries
 * into onboarding, which saves it to the account.
 */
export function LanguageChoice() {
  const { locale, setLocale } = useLocale();
  const t = shellCopy[locale];
  return (
    <div className={`lq-seg ${styles.language}`} data-seg="" role="group" aria-label={t.language}>
      <span className="lq-lens" data-lens="" aria-hidden="true" />
      <button type="button" lang="ar" data-on={locale === "ar" ? "1" : "0"} aria-pressed={locale === "ar"} onClick={() => setLocale("ar")}>العربية</button>
      <button type="button" lang="en" data-on={locale === "en" ? "1" : "0"} aria-pressed={locale === "en"} onClick={() => setLocale("en")}>English</button>
    </div>
  );
}
