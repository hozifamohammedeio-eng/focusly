"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { useLocale } from "@/features/i18n/locale-provider";
import styles from "@/styles/public.module.css";
import { privacy, terms } from "./content";

const documents = { privacy, terms };

/** One readable column for /privacy and /terms, in the visitor's language. */
export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const { locale, setLocale } = useLocale();
  const ar = locale === "ar";
  const doc = documents[kind][ar ? "ar" : "en"];
  const other = kind === "privacy" ? "terms" : "privacy";
  return (
    <div className={styles.page}>
    <header className={styles.bar}>
      <Link href="/" aria-label="Focusly" dir="ltr"><Logo wordmark size={34} /></Link>
      <button type="button" className="lq-b lq-s" lang={ar ? "en" : "ar"} onClick={() => setLocale(ar ? "en" : "ar")}>{ar ? "English" : "العربية"}</button>
    </header>
    <main id="main" className={styles.legal}>
      <article>
        <div>
          <h1>{doc.title}</h1>
          <p className={styles.small}>{doc.updated}</p>
          <p>{doc.intro}</p>
        </div>
        {doc.sections.map(section => (
          <section key={section.title}>
            <h2>{section.title}</h2>
            {section.paragraphs?.map(text => <p key={text}>{text}</p>)}
            {section.items && <ul>{section.items.map(text => <li key={text}>{text}</li>)}</ul>}
          </section>
        ))}
      </article>
      <nav aria-label={ar ? "روابط إضافية" : "More"}>
        <Link className={styles.link} href={`/${other}`}>{documents[other][ar ? "ar" : "en"].title}</Link>
        <Link className={styles.link} href="/">{ar ? "الصفحة الرئيسية" : "Home"}</Link>
      </nav>
    </main>
    </div>
  );
}
