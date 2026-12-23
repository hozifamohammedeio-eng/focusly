"use client";
import { useActionState, useRef, useState } from "react";
import Link from "next/link";
import { emailCopy } from "./email-copy";
import { useLocale } from "@/features/i18n/locale-provider";
import { AGE_CONSENT } from "@/features/legal/content";
import { GoogleButton } from "./google-button";
import { login, signup, forgot, reset } from "./actions";
import type { FormState } from "./state";
import { useCopy } from "@/features/i18n/use-copy";
import { Field } from "@/components/ui/field";
import { PasswordField } from "./password-field";
import styles from "@/styles/public.module.css";
import { AuthFrame, filledPart } from "./auth-frame";
const actions = { login, signup, forgot, reset };
export type AuthMode = keyof typeof actions;
export function AuthForm({
  mode,
  status,
  qaUnavailable = false,
}: {
  mode: AuthMode;
  status?: string | undefined;
  qaUnavailable?: boolean;
}) {
  const { locale } = useLocale();
  const e = emailCopy[locale];
  const t = useCopy();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  // Controlled so a server error does not silently untick it.
  const [consent, setConsent] = useState(false);
  const [filled, setFilled] = useState(0);
  const submitting = useRef(false);
  const [state, action, pending] = useActionState<FormState, FormData>(
    async (previous, form) => {
      try { return await actions[mode](previous, form); }
      finally { submitting.current = false; }
    },
    {},
  );
  const signingUp = mode === "signup";
  return (
    <AuthFrame level={state.success ? 1.04 : mode === "login" ? 0.42 + 0.56 * filled : 0.06 + 0.94 * filled}>
          <h1>
            {mode === "forgot"
              ? e.forgotTitle
              : mode === "reset"
                ? e.resetTitle
                : signingUp
                  ? t.signupTitle
                  : locale === "ar" ? "أهلًا بعودتك" : "Welcome back 👋"}
          </h1>
          <p className={styles.sub}>
            {mode === "forgot"
              ? e.forgotHint
              : mode === "reset"
                ? e.resetHint
                : signingUp
                  ? t.signupSubtitle
                  : locale === "ar" ? "لنكمل من حيث توقفت." : "Let’s get you back to your study plan."}
          </p>
          {status &&
            ["confirmed", "changed", "invalidLink", "cancelled", "oauthError"].includes(status) && (
              <p role="status" className={styles.note}>
                {e[status as "confirmed" | "changed" | "invalidLink" | "cancelled" | "oauthError"]}
              </p>
            )}
          {qaUnavailable && <div className={`${styles.note} ${styles.stack}`} role="status"><p lang="ar" dir="rtl">تسجيل الدخول واستعادة كلمة المرور غير متاحين حتى تجهيز بيئة الاختبار. لا توجد مشكلة في بريدك أو كلمة المرور.</p>{locale === "en" && <p>The test backend is not configured. Sign-in and password recovery are unavailable.</p>}<Link href="/qa" className={styles.link}>{locale === "ar" ? "راجع الواجهات ببيانات تجريبية" : "Review interfaces with demo data"}</Link></div>}
          {(mode === "login" || signingUp) && !qaUnavailable && <GoogleButton locale={locale} />}
          {state.success ? (
            <div role="status" className={styles.note}>
              <h2>{e.check}</h2>
              <p className={styles.sub}>{e[state.success]}</p>
            </div>
          ) : (
            <form
              action={action}
              className={styles.stack}
              onInput={event => setFilled(filledPart(event.currentTarget))}
              aria-busy={pending}
              onSubmit={event => {
                if (qaUnavailable || submitting.current) { event.preventDefault(); return; }
                const form = event.currentTarget;
                if (signingUp || mode === "reset") {
                  const password = form.elements.namedItem("password") as HTMLInputElement;
                  const confirm = form.elements.namedItem("confirm") as HTMLInputElement;
                  confirm.setCustomValidity(password.value === confirm.value ? "" : locale === "ar" ? "كلمتا المرور غير متطابقتين." : "Passwords don’t match.");
                  if (!form.reportValidity()) { event.preventDefault(); return; }
                }
                submitting.current = true;
              }}
            >
              <fieldset disabled={pending || qaUnavailable} className={styles.stack}>
                {signingUp && (
                  <Field
                    label={t.name}
                    name="name"
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    maxLength={80}
                    required
                  />
                )}
                {mode !== "reset" && (
                  <Field
                    label={t.email}
                    name="email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    dir="ltr"
                    maxLength={254}
                    required
                  />
                )}
                {mode !== "forgot" && (
                  <PasswordField label={mode === "reset" ? locale === "ar" ? "كلمة المرور الجديدة" : "New password" : t.password}
                    name="password" fresh={signingUp || mode === "reset"}
                    hint={signingUp || mode === "reset" ? t.passwordHint : undefined} />
                )}
                {(signingUp || mode === "reset") && (
                  <PasswordField label={t.confirm} name="confirm" fresh />
                )}
                {signingUp && (
                  <label className={styles.check}>
                    <input type="checkbox" name="age_consent" required checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>{AGE_CONSENT[locale]}</span>
                  </label>
                )}
              </fieldset>
              {state.error && !qaUnavailable && (
                <p className="form-error" role="alert">
                  {state.error === "unconfirmed" ? e.unconfirmed : state.error === "credentials" ? locale === "ar" ? "البريد الإلكتروني أو كلمة المرور غير صحيحة." : "The email or password isn’t right." : t.errors[state.error]}
                </p>
              )}
              {state.error === "unconfirmed" && <div className={`${styles.note} ${styles.stack}`}>
                <p>{locale === "ar" ? "إذا لم تجد الرسالة، فراجع مجلد Spam أو Junk." : "Can’t find it? Check Spam / Junk."}</p>
                <Link className={styles.link} href="/confirm-email">{locale === "ar" ? "إعادة إرسال الرسالة" : "Resend confirmation email"}</Link>
                <button type="button" className={styles.link} onClick={() => { setEmail(""); document.getElementById("email")?.focus(); }}>{locale === "ar" ? "تغيير البريد" : "Change email"}</button>
              </div>}
              {signingUp && (
                <p className={`${styles.small} ${styles.inline}`}>
                  {locale === "ar" ? "بإنشاء الحساب، فإنك توافق على " : "By creating an account you agree to the "}
                  <Link href="/terms">{locale === "ar" ? "شروط الاستخدام" : "Terms of use"}</Link>
                  {locale === "ar" ? " و" : " and "}
                  <Link href="/privacy">{locale === "ar" ? "سياسة الخصوصية" : "Privacy policy"}</Link>.
                </p>
              )}
              <button type="submit" disabled={pending} className={`lq-b lq-p ${styles.wide}`}>
                {pending
                  ? t.working
                  : mode === "forgot"
                    ? e.send
                    : mode === "reset"
                      ? e.reset
                      : signingUp
                        ? t.signup
                        : t.login}
              </button>
            </form>
          )}
          <p className={styles.row}>
            <span>{mode === "login" ? t.noAccount : t.already}{" "}
            <Link
              className={styles.link}
              href={mode === "login" ? "/signup" : "/login"}
            >
              {mode === "login" ? t.signup : t.login}
            </Link></span>
            {mode === "login" && <Link href="/forgot-password" className={styles.link}>{e.forgot}</Link>}
          </p>
    </AuthFrame>
  );
}
