"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { useLocale } from "@/features/i18n/locale-provider";
import { AGE_CONSENT } from "@/features/legal/content";
import styles from "@/styles/public.module.css";
import { AuthFrame } from "./auth-frame";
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
  return <AuthFrame level={checked ? 1 : 0.5}>
        <h1>{t.title}</h1>
        <p className={styles.sub}>{t.intro}</p>
        <form action={action} className={styles.stack}>
          <label className={styles.check}>
            <input type="checkbox" name="age_consent" required checked={checked} onChange={event => setChecked(event.target.checked)} />
            <span>{AGE_CONSENT[locale]}</span>
          </label>
          <p className={`${styles.small} ${styles.inline}`}>{t.read} <Link href="/terms">{t.terms}</Link> {t.and}{locale === "ar" ? "" : " "}<Link href="/privacy">{t.privacy}</Link>.</p>
          {state.error && <p className="form-error" role="alert">{t[state.error]}</p>}
          <button type="submit" disabled={pending} className={`lq-b lq-p ${styles.wide}`}>{pending ? t.saving : t.go}</button>
        </form>
        <div className={styles.row}><span>{t.leave}</span><LogoutButton /></div>
  </AuthFrame>;
}
