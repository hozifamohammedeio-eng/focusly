"use client";

import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";
import { privacy, terms } from "./content";

const documents = { privacy, terms };

/** One readable column for /privacy and /terms, in the visitor's language. */
export function LegalPage({ kind }: { kind: "privacy" | "terms" }) {
  const { locale, setLocale } = useLocale();
  const ar = locale === "ar";
  const doc = documents[kind][ar ? "ar" : "en"];
  const other = kind === "privacy" ? "terms" : "privacy";
  return (
    <main id="main" className="mx-auto grid w-full max-w-3xl gap-6 px-4 py-8 sm:py-12">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/" aria-label="Focusly" className="inline-flex min-h-11 items-center"><Logo wordmark /></Link>
        <Button variant="secondary" type="button" onClick={() => setLocale(ar ? "en" : "ar")}>
          <span lang={ar ? "en" : "ar"}>{ar ? "English" : "العربية"}</span>
        </Button>
      </header>
      <article className="surface grid gap-7 p-6 leading-8 sm:p-10">
        <div className="grid gap-2">
          <h1 className="text-3xl font-semibold">{doc.title}</h1>
          <p className="muted text-sm">{doc.updated}</p>
          <p>{doc.intro}</p>
        </div>
        {doc.sections.map(section => (
          <section key={section.title} className="grid gap-3">
            <h2 className="text-xl font-semibold">{section.title}</h2>
            {section.paragraphs?.map(text => <p key={text} className="break-words">{text}</p>)}
            {section.items && <ul className="grid list-disc gap-2 ps-6">{section.items.map(text => <li key={text} className="break-words">{text}</li>)}</ul>}
          </section>
        ))}
      </article>
      <nav aria-label={ar ? "روابط إضافية" : "More"} className="flex flex-wrap gap-6">
        <Link className="inline-flex min-h-11 items-center underline" href={`/${other}`}>{documents[other][ar ? "ar" : "en"].title}</Link>
        <Link className="inline-flex min-h-11 items-center underline" href="/">{ar ? "الصفحة الرئيسية" : "Home"}</Link>
      </nav>
    </main>
  );
}
