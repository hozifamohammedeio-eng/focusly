"use client";

import { useActionState, useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import styles from "@/styles/public.module.css";
import { AuthFrame } from "./auth-frame";
import { useLocale } from "@/features/i18n/locale-provider";
import { checkConfirmation, resendConfirmation, type ResendState } from "./actions";

const copy = {
  en: {
    title: "Confirm your email 📩",
    intro: "We sent you a confirmation email. Open it and press the confirmation button to continue setting up Focusly.",
    missing: "Can't find it? Check Spam, Junk, or Promotions.",
    sentTo: "Sent to",
    gmail: "Open Gmail",
    resend: "Resend email",
    change: "Change email",
    check: "I've confirmed my email",
    sent: "Sent again ✅ If it’s not in your Inbox, check Spam / Junk.",
    rateLimit: "Please wait before requesting another email.",
    unavailable: "We couldn't send the email right now. Please try again shortly.",
    waiting: "We haven't detected confirmation yet. Open the link in this browser, or try again shortly.",
    checking: "Checking…",
    cooldown: (seconds: number) => `Resend available in ${seconds}s`,
  },
  ar: {
    title: "أكّد بريدك الإلكتروني",
    intro: "افتح رسالة Focusly واضغط على زر التأكيد.",
    missing: "إذا لم تجد الرسالة، فابحث في مجلد Spam أو Promotions.",
    sentTo: "أُرسلت إلى",
    gmail: "فتح Gmail",
    resend: "إعادة إرسال الرسالة",
    change: "تغيير البريد",
    check: "أكّدت البريد",
    sent: "أُرسلت الرسالة مرة أخرى. إذا لم تظهر في Inbox، فراجع Spam أو Junk.",
    rateLimit: "انتظر قليلًا قبل طلب رسالة أخرى.",
    unavailable: "تعذّر إرسال الرسالة الآن. حاول مرة أخرى بعد قليل.",
    waiting: "لم يصلنا تأكيد البريد بعد. افتح الرابط في هذا المتصفح أو حاول مرة أخرى بعد قليل.",
    checking: "جارٍ التحقق…",
    cooldown: (seconds: number) => `إعادة الإرسال بعد ${seconds} ث`,
  },
} as const;

export function ConfirmationScreen({ email, gmail, resendAt, initialNotice = false }: { email: string; gmail: boolean; resendAt: number; initialNotice?: boolean }) {
  const { locale } = useLocale();
  const t = copy[locale];
  const [notice, setNotice] = useState(initialNotice);
  const title = useRef<HTMLHeadingElement>(null);
  const resendLock = useRef(false);
  const [now, setNow] = useState<number | null>(null);
  const [state, resend, sending] = useActionState<ResendState, FormData>(async (previous, form) => {
    try { return await resendConfirmation(previous, form); }
    catch { return { status: "unavailable" as const }; }
    finally { resendLock.current = false; }
  }, {});
  const [checking, startCheck] = useTransition();
  const [checkMessage, setCheckMessage] = useState<"waiting" | "unavailable" | null>(null);
  const lastAutomaticCheck = useRef(0);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    const checkOnReturn = () => {
      if (document.visibilityState !== "visible" || Date.now() - lastAutomaticCheck.current < 5000) return;
      lastAutomaticCheck.current = Date.now();
      startCheck(async () => setCheckMessage(await checkConfirmation()));
    };
    window.addEventListener("focus", checkOnReturn);
    document.addEventListener("visibilitychange", checkOnReturn);
    return () => {
      window.removeEventListener("focus", checkOnReturn);
      document.removeEventListener("visibilitychange", checkOnReturn);
    };
  }, [startCheck]);
  const seconds = now === null ? 0 : Math.max(0, Math.ceil((Math.max(resendAt, state.retryAt ?? 0) - now) / 1000));
  return <AuthFrame level={1.04}>
    {notice ? <>
      <h1>{locale === "ar" ? "أُرسلت رسالة التأكيد" : "Confirmation email sent 📩"}</h1>
      <p className={styles.sub}>{locale === "ar" ? "أرسلنا رسالة إلى:" : "We sent a confirmation email to:"} <b dir="ltr">{email}</b></p>
      <div className={styles.note} role="note">
        <strong>{locale === "ar" ? "ملاحظة مهمة" : "Good to know"}</strong>
        <p>{locale === "ar" ? "إذا لم تجد الرسالة في Inbox، فافتح Spam أو Junk، فقد تظهر رسالة التأكيد هناك." : "Can’t see it in your Inbox? Check Spam or Junk — confirmation emails can sometimes appear there."}</p>
      </div>
      <button type="button" className={`lq-b lq-p ${styles.wide}`} onClick={() => { setNotice(false); window.history.replaceState(null, "", "/confirm-email"); window.requestAnimationFrame(() => title.current?.focus()); }}>{locale === "ar" ? "فهمت" : "Got it"}</button>
    </> : <>
      <h1 ref={title} tabIndex={-1}>{t.title}</h1>
      <p className={styles.sub}>{t.intro}</p>
      <div className={styles.stack}>
        <div className={styles.note}>
          {email && <p><span className={styles.sub}>{t.sentTo}: </span><b dir="ltr">{email}</b></p>}
          <p>{t.missing}</p>
        </div>
        <button type="button" className={`lq-b lq-p ${styles.wide}`} disabled={checking} onClick={() => startCheck(async () => setCheckMessage(await checkConfirmation()))}>{checking ? t.checking : t.check}</button>
        {checkMessage && <p role="status">{t[checkMessage]}</p>}
        {gmail && <a className={`lq-b ${styles.wide}`} href="https://mail.google.com/mail/u/0/#inbox" target="_blank" rel="noopener noreferrer">{t.gmail}</a>}
        <form action={resend} onSubmit={event => { if (resendLock.current || seconds > 0) { event.preventDefault(); return; } resendLock.current = true; }}>
          <button type="submit" className={`lq-b ${styles.wide}`} disabled={!email || sending || now === null || seconds > 0}>{sending || now === null ? t.checking : seconds > 0 ? t.cooldown(seconds) : t.resend}</button>
        </form>
        {state.status && <p role={state.status === "sent" ? "status" : "alert"}>{t[state.status === "missing" ? "unavailable" : state.status]}</p>}
      </div>
      <p className={styles.row}><Link href="/signup" className={styles.link}>{t.change}</Link><Link href="/login" className={styles.link}>{locale === "ar" ? "العودة إلى تسجيل الدخول" : "Back to login"}</Link></p>
    </>}
  </AuthFrame>;
}
