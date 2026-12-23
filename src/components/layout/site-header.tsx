"use client";
import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useLocale } from "@/features/i18n/locale-provider";
import { useCopy } from "@/features/i18n/use-copy";
import styles from "@/styles/public.module.css";
/**
 * `bare` is for the sign-in family (login, sign-up, forgot / reset password, email confirmation): their own
 * frame (features/auth/auth-frame.tsx) carries the logo and the language switch, so the page header renders only the skip link.
 */
export function SiteHeader({ authLinks = false, bare = false }: { authLinks?: boolean; bare?: boolean }) {
  const { locale, setLocale } = useLocale();
  const t = useCopy();
  return (
    <>
      <a className="skip-link" href="#main">
        {t.skip}
      </a>
      {!bare && <header className={styles.bar}>
        <Link href="/" aria-label="Focusly" dir="ltr"><Logo wordmark size={34} /></Link>
        <nav>
          <button type="button" className="lq-b lq-s" onClick={() => setLocale(locale === "en" ? "ar" : "en")} lang={locale === "en" ? "ar" : "en"}>
            {locale === "en" ? "العربية" : "English"}
          </button>
          {authLinks && (
            <>
              <Link className="lq-b lq-s" href="/login">{t.login}</Link>
              <Link className="lq-b lq-p lq-s" href="/signup">{t.getStarted}</Link>
            </>
          )}
        </nav>
      </header>}
    </>
  );
}
