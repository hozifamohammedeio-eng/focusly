"use client";

import type { ReactNode } from "react";

import { Logo } from "@/components/brand/logo";
import { SiteHeader } from "@/components/layout/site-header";
import { useLocale } from "@/features/i18n/locale-provider";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import styles from "@/styles/public.module.css";
import { LanguageChoice } from "./language-choice";

/**
 * The sign-in family: the form, and the drop beside it (above it on phones). The drop fills by one step for each
 * field that has something in it. It never says whether a value is right or wrong.
 */
export function AuthFrame({ level, children }: { level: number; children: ReactNode }) {
  const { locale } = useLocale();
  return <>
    <SiteHeader bare />
    <div className={styles.page} dir={locale === "ar" ? "rtl" : "ltr"}>
      <div className={`auth-stack ${styles.top}`}><Logo size={34} wordmark /><LanguageChoice /></div>
      <main id="main" className={styles.auth}>
        <LiquidStage className={styles.stage!} level={level} aria-hidden="true" />
        <section className={styles.form}>{children}</section>
      </main>
    </div>
  </>;
}

/** How much of a form has been filled in, from 0 to 1. */
export function filledPart(form: HTMLFormElement): number {
  const fields = [...form.elements].filter((el): el is HTMLInputElement => el instanceof HTMLInputElement && el.type !== "hidden");
  return fields.length ? fields.filter(field => field.type === "checkbox" ? field.checked : field.value.trim()).length / fields.length : 0;
}
