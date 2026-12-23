"use client";
import { useRef, useState, useTransition, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useCopy } from "@/features/i18n/use-copy";
import { useLocale } from "@/features/i18n/locale-provider";
import { arabicCount } from "@/features/i18n/plural";
import { subjectLabel } from "@/features/i18n/phase2";
import { useTheme } from "@/features/theme/theme-provider";
import { ACCENT_CHOICES, THEMES, accentChoice } from "@/features/theme/theme-types";
import { Field } from "@/components/ui/field";
import { LiquidStage } from "@/features/liquid/liquid-stage";
import styles from "@/styles/public.module.css";
import { SiteHeader } from "@/components/layout/site-header";
import { LogoutButton } from "@/features/auth/logout-button";
import { validName } from "@/features/auth/validation";
import type { ErrorCode } from "@/features/auth/state";
import type { Database } from "@/types/database";
import { saveStep } from "./actions";
import {
  educationFrom,
  changeEducation,
  suggestions,
  label,
  validEducation,
  type Stage,
} from "@/features/education/config";
import { EducationFields } from "@/features/education/fields";
import { latinDigits } from "@/lib/format/latin";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export function OnboardingWizard({ profile, notice }: { profile: Profile; notice?: string | undefined }) {
  const t = useCopy();
  const { locale } = useLocale();
  const { theme, accent, setTheme, setAccent } = useTheme();
  const router = useRouter();
  const [step, setStep] = useState(
    profile.onboarding_step > 3 && !validEducation(educationFrom(profile))
      ? 3
      : profile.onboarding_step,
  );
  const [name, setName] = useState(profile.display_name ?? "");
  const [education, setEducation] = useState(() => educationFrom(profile));
  const stage = education.school_stage;
  const [minutes, setMinutes] = useState(profile.daily_goal_minutes ?? 120);
  const [customGoal, setCustomGoal] = useState(
    ![60, 120, 180, 240].includes(profile.daily_goal_minutes ?? 120),
  );
  const [subjects, setSubjects] = useState(() =>
    profile.onboarding_subjects.length
      ? profile.onboarding_subjects
      : suggestions(educationFrom(profile)).map((s) => label(s.id, "en")),
  );
  const [suggestionsDirty, setSuggestionsDirty] = useState(false);
  const [custom, setCustom] = useState("");
  const [subjectError, setSubjectError] = useState(false);
  const [error, setError] = useState<ErrorCode | undefined>();
  const [complete, setComplete] = useState(false);
  const [pending, startTransition] = useTransition();
  const heading = useRef<HTMLHeadingElement>(null);
  const choices = Array.from(
    new Set([
      ...suggestions(education).map((s) => label(s.id, "en")),
      ...subjects,
    ]),
  );
  const titles = [t.step1, t.step2, t.step3, t.step4, t.step5, t.step6];
  const intros = [t.intro1, t.intro2, t.intro3, t.intro4, t.intro5, t.intro6];
  const format = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);

  function updateEducation(next: typeof education) {
    const previous = new Set(
      suggestions(education).map((s) => label(s.id, "en")),
    );
    setSubjects((current) => current.filter((name) => !previous.has(name)));
    setEducation(next);
    setSuggestionsDirty(true);
  }
  function addSubject() {
    const value = custom.trim();
    if (
      !validName(value) ||
      subjects.length >= 20 ||
      subjects.some((item) => item.toLowerCase() === value.toLowerCase())
    ) {
      setSubjectError(true);
      return;
    }
    setSubjects([...subjects, value]);
    setCustom("");
    setSubjectError(false);
  }
  function changeStep(next: number) {
    setStep(next);
    setError(undefined);
    setSubjectError(false);
    requestAnimationFrame(() => heading.current?.focus());
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    if (step === 3)
      for (const [key, value] of Object.entries(education))
        form.set(key, value ?? "");
    setError(undefined);
    startTransition(async () => {
      try {
        const result = await saveStep(form);
        if (result.error) {
          setError(result.error);
          return;
        }
        if (result.complete) {
          setComplete(true);
          return;
        }
        if (result.step) {
          if (step === 3 && suggestionsDirty) {
            setSubjects((current) =>
              Array.from(
                new Set([
                  ...suggestions(education).map((s) => label(s.id, "en")),
                  ...current,
                ]),
              ),
            );
            setSuggestionsDirty(false);
          }
          changeStep(result.step);
        }
      } catch {
        setError("unavailable");
      }
    });
  }

  return (
    <>
      <SiteHeader />
      <main id="main" className={`${styles.page} ${styles.steps}`}>
        {notice && <p role="status" className={styles.note}>{notice}</p>}
        <LiquidStage
          className={styles.stage!}
          level={complete ? 1.04 : step / 6}
          role="progressbar"
          aria-label={t.step}
          aria-valuemin={0}
          aria-valuemax={6}
          aria-valuenow={complete ? 6 : step - 1}
        />
          {complete ? (
            <div className={styles.titles} role="status">
              <h1>{t.ready}</h1>
              <p className={styles.sub}>{t.readyText}</p>
              <div className={styles.actions}><button
                type="button"
                className="lq-b lq-p"
                onClick={() => {
                  router.replace("/app");
                  router.refresh();
                }}
              >
                {t.home}
              </button></div>
            </div>
          ) : (
            <>
              <div className={styles.titles}>
                <p className={styles.small}>{t.step} {format(step)} {t.of} {format(6)}</p>
                <h1 ref={heading} tabIndex={-1}>{titles[step - 1]}</h1>
                <p className={styles.sub}>{intros[step - 1]}</p>
              </div>
              <form onSubmit={submit} aria-busy={pending}>
                <fieldset disabled={pending}>
                  <legend className="sr-only">{titles[step - 1]}</legend>
                  <input type="hidden" name="step" value={step} />
                  {step === 1 && (
                    <Field
                      label={t.name}
                      name="name"
                      autoComplete="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={80}
                      required
                    />
                  )}
                  {step === 2 && (
                    <div className={styles.choices}>
                      {(["preparatory", "secondary"] as const).map((value) => (
                        <label className={`lq-b ${styles.choice}`} key={value}>
                          <input
                            className={styles.hidden}
                            type="radio"
                            name="stage"
                            value={value}
                            checked={stage === value}
                            onChange={() => {
                              if (stage !== value) {
                                updateEducation(
                                  changeEducation(
                                    education,
                                    "school_stage",
                                    value,
                                  ),
                                );
                              }
                              if (stage === value)
                                setEducation({
                                  ...education,
                                  school_stage: value as Stage,
                                });
                            }}
                            required
                          />
                          <span>{t[value]}</span>
                        </label>
                      ))}
                    </div>
                  )}
                  {step === 3 && (
                    <EducationFields
                      value={education}
                      onChange={updateEducation}
                      showStage={false}
                    />
                  )}
                  {step === 4 && (
                    <div className={styles.stack}>
                      <div className={styles.choices}>
                        {[60, 120, 180, 240].map((value) => (
                          <label className={`lq-b ${styles.choice}`} key={value}>
                            <input
                              className={styles.hidden}
                              type="radio"
                              name="goalChoice"
                              checked={!customGoal && minutes === value}
                              onChange={() => {
                                setMinutes(value);
                                setCustomGoal(false);
                              }}
                            />
                            <span>
                              {locale === "ar"
                                ? arabicCount(value / 60, { one: "ساعة", two: "ساعتان", few: "ساعات", many: "ساعة" })
                                : `${format(value / 60)} ${value === 60 ? t.hour : t.hours}`}
                            </span>
                          </label>
                        ))}
                        <label className={`lq-b ${styles.choice}`}>
                          <input
                            className={styles.hidden}
                            type="radio"
                            name="goalChoice"
                            checked={customGoal}
                            onChange={() => setCustomGoal(true)}
                          />
                          <span>{t.custom}</span>
                        </label>
                      </div>
                      {customGoal ? (
                        <Field
                          type="number"
                          label={t.minutes}
                          name="minutes"
                          min={5}
                          max={720}
                          step={1}
                          hint={t.goalHint}
                          value={minutes || ""}
                          onChange={(event) =>
                            setMinutes(Number(event.target.value))
                          }
                          required
                        />
                      ) : (
                        <input type="hidden" name="minutes" value={minutes} />
                      )}
                    </div>
                  )}
                  {step === 5 && (
                    <div className={styles.stack}>
                      <div className={styles.choices}>
                        {choices.map((value) => (
                          <label className={`lq-b ${styles.choice}`} key={value}>
                            <input
                              className={styles.hidden}
                              type="checkbox"
                              name="subject"
                              value={value}
                              checked={subjects.includes(value)}
                              onChange={(event) => {
                                if (
                                  event.target.checked &&
                                  subjects.length >= 20
                                ) {
                                  setSubjectError(true);
                                  return;
                                }
                                setSubjects(
                                  event.target.checked
                                    ? [...subjects, value]
                                    : subjects.filter((item) => item !== value),
                                );
                              }}
                            />
                            <span>
                              {(() => {
                                const suggestion = suggestions(education).find(
                                  (s) => label(s.id, "en") === value,
                                );
                                return suggestion ? (
                                  <>
                                    {label(suggestion.id, locale)}
                                    <small>
                                      {
                                        {
                                          total:
                                            locale === "ar"
                                              ? "مواد مضافة للمجموع"
                                              : "Counted toward total",
                                          supporting:
                                            locale === "ar"
                                              ? "غير مضافة للمجموع"
                                              : "Not counted toward total",
                                          specialization:
                                            locale === "ar"
                                              ? "مادة تخصصية"
                                              : "Specialization",
                                          advanced:
                                            locale === "ar"
                                              ? "مستوى متقدم"
                                              : "Advanced level",
                                        }[suggestion.group]
                                      }
                                    </small>
                                  </>
                                ) : (
                                  subjectLabel(t, value)
                                );
                              })()}
                            </span>
                          </label>
                        ))}
                      </div>
                      <p className={styles.small}>{t.subjectHint}</p>
                      <div className={styles.add}>
                        <div>
                          <Field
                            label={t.customSubject}
                            value={custom}
                            maxLength={80}
                            id="custom-subject"
                            onChange={(event) => setCustom(event.target.value)}
                            onKeyDown={(event) => {
                              if (event.key === "Enter") {
                                event.preventDefault();
                                addSubject();
                              }
                            }}
                          />
                        </div>
                        <button type="button" className="lq-b" onClick={addSubject}>
                          {t.add}
                        </button>
                      </div>
                      {subjectError && (
                        <p role="alert" className="form-error">
                          {t.subjectError}
                        </p>
                      )}
                    </div>
                  )}
                  {step === 6 && (
                    <div className={styles.look}>
                      <input type="hidden" name="locale" value={locale} />
                      <fieldset>
                        <legend>
                          {t.themeLabel}
                        </legend>
                        <div className="lq-seg" data-seg="">
                          <span className="lq-lens" data-lens="" aria-hidden="true" />
                          {THEMES.map((value) => (
                            <label data-on={theme === value ? "1" : "0"} key={value}>
                              <input
                                className={styles.hidden}
                                type="radio"
                                name="theme"
                                value={value}
                                checked={theme === value}
                                onChange={() => setTheme(value)}
                              />
                              <span>{t[value]}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <fieldset>
                        <legend>
                          {t.accentLabel}
                        </legend>
                        <div className="lq-seg" data-seg="">
                          <span className="lq-lens" data-lens="" aria-hidden="true" />
                          {ACCENT_CHOICES.map((value) => (
                            <label data-on={accentChoice(accent) === value ? "1" : "0"} key={value}>
                              <input
                                className={styles.hidden}
                                type="radio"
                                name="accent"
                                value={value}
                                checked={accentChoice(accent) === value}
                                onChange={() => setAccent(value)}
                              />
                              <span
                                aria-hidden="true"
                                className={styles.dot}
                                style={{ background: `var(--accent-${value})` }}
                              />
                              <span>{t[value]}</span>
                            </label>
                          ))}
                        </div>
                      </fieldset>
                      <section className={styles.note}>
                        <p>{t.previewTitle}</p>
                        <p className={styles.sub}>{t.previewText}</p>
                      </section>
                    </div>
                  )}
                </fieldset>
                {error && (
                  <div role="alert">
                    <p className="form-error">{t.errors[error]}</p>
                    {error === "expired" && (
                      <a className={styles.link} href="/login">
                        {t.login}
                      </a>
                    )}
                  </div>
                )}
                <div className={styles.actions}>
                  {step > 1 && <button
                    type="button"
                    className={`lq-b ${styles.second}`}
                    disabled={pending}
                    onClick={() => changeStep(step - 1)}
                  >
                    {t.back}
                  </button>}
                  <button
                    type="submit"
                    className={`lq-b lq-p ${styles.next}`}
                    disabled={pending || (step === 5 && subjects.length === 0)}
                  >
                    {pending ? t.working : step === 6 ? t.finish : t.continue}
                  </button>
                </div>
              </form>
            </>
          )}
        <div className={styles.foot}><p className={styles.small}>{t.saved}</p><LogoutButton /></div>
      </main>
    </>
  );
}
