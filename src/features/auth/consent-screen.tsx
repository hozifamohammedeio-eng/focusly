"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { SiteHeader } from "@/components/layout/site-header";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";
import { AGE_CONSENT } from "@/features/legal/content";
import { LanguageChoice } from "./language-choice";
import { LogoutButton } from "./logout-button";
import { acceptAgeConsent, type ConsentState } from "./consent-actions";

const copy = {
  en: { title: "One more step", intro: "Before using Focusly, please confirm your age.", terms: "Terms of use", privacy: "Privacy policy", read: "Please read the", and: "and",
    go: "Confirm and continue", saving: "Saving…", required: "Tick the box to continue.", unavailable: "We couldn't save this right now. Please try again.", expired: "Your session expired. Sign in again.", leave: "If you don't agree, you can sign out:" },
  ar: { title: "خطوة أخيرة", intro: "قبل استخدام Focusly، نحتاج إلى تأكيد عمرك.", terms: "شروط الاستخدام", privacy: "سياسة الخصوصية", read: "اقرأ", and: "و",
    go: "تأكيد ومتابعة", saving: "جارٍ الحفظ…", required: "ضع علامة في المربع للمتابعة.", unavailable: "تعذّر الحفظ الآن. حاول مرة أخرى.", expired: "انتهت جلستك. سجّل الدخول مرة أخرى.", leave: "إذا كنت لا توافق، يمكنك تسجيل الخروج:" },
} as const;

export function ConsentScreen() {
  const { locale } = useLocale();
  const t = copy[locale];
  const [checked, setChecked] = useState(false);
  const [state, action, pending] = useActionState<ConsentState, FormData>(acceptAgeConsent, {});
  return <>
    <SiteHeader bare />
    <main id="main" className="auth-page" data-fx-shell>
      <section className="auth-form" dir={locale === "ar" ? "rtl" : "ltr"}>
        <div className="auth-stack"><Logo size={44} wordmark /><LanguageChoice /></div>
        <h1 className="text-3xl font-semibold tracking-tight">{t.title}</h1>
        <p className="muted mt-3 leading-6">{t.intro}</p>
        <form action={action} className="mt-6 grid gap-5">
          <label className="flex min-h-11 cursor-pointer items-start gap-3 text-sm leading-6">
            <input type="checkbox" name="age_consent" required checked={checked} onChange={event => setChecked(event.target.checked)} className="mt-1 h-5 w-5 shrink-0 accent-[var(--accent)]" />
            <span>{AGE_CONSENT[locale]}</span>
          </label>
          <p className="auth-consent muted text-sm leading-6">{t.read} <Link className="underline" href="/terms">{t.terms}</Link> {t.and}{locale === "ar" ? "" : " "}<Link className="underline" href="/privacy">{t.privacy}</Link>.</p>
          {state.error && <p className="form-error" role="alert">{t[state.error]}</p>}
          <Button type="submit" disabled={pending} className="!h-12 w-full">{pending ? t.saving : t.go}</Button>
        </form>
        <div className="muted mt-7 grid justify-items-start gap-2 text-sm"><span>{t.leave}</span><LogoutButton /></div>
      </section>
    </main>
  </>;
}
