"use client";
import { useState, useTransition } from "react";
import { DisplaySettings } from "@/components/shell/display-settings";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { LogoutButton } from "@/features/auth/logout-button";
import { mutate } from "@/features/planning/actions";
import { saveProfileSettings } from "@/features/focus/actions";
import { StudySettings } from "@/features/focus/settings";
import { formatDuration, type Progress } from "@/features/focus/logic";
import { useLocale } from "@/features/i18n/locale-provider";
import { useCopy } from "@/features/i18n/use-copy";
import { phase3 } from "@/features/i18n/phase3";
import { phase5 } from "@/features/i18n/phase5";
import {
  educationFrom,
  validEducation,
  suggestions,
  label,
} from "@/features/education/config";
import { EducationFields } from "@/features/education/fields";
import { useTheme } from "@/features/theme/theme-provider";
import { ACCENT_CHOICES, accentChoice } from "@/features/theme/theme-types";
import { useInstallFocusly } from "@/features/pwa/install-provider";
import { CompanionSettings } from "@/features/study-companion/settings";
import { ExperienceSettings } from "@/features/study-continuity/experience-settings";
import type { Database } from "@/types/database";
import { latinDigits } from "@/lib/format/latin";
import frame from "@/styles/pages.module.css";
import styles from "./profile.module.css";

type Profile = Database["public"]["Tables"]["profiles"]["Row"];
type Settings = Database["public"]["Tables"]["user_settings"]["Row"];

function ProfileForm({
  profile,
  title,
  includeName = false,
}: {
  profile: Profile;
  title: string;
  includeName?: boolean;
}) {
  const { locale } = useLocale();
  const copy = useCopy();
  const t = phase5[locale];
  const router = useRouter();
  const [education, setEducation] = useState(() => educationFrom(profile));
  const [pending, start] = useTransition();
  const [result, setResult] = useState<boolean | null>(null);
  return (
    <Card>
      <h2>{title}</h2>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          for (const [key, value] of Object.entries(education))
            form.set(key, value ?? "");
          start(async () => {
            const response = await saveProfileSettings(form);
            setResult(response.ok);
            if (response.ok) router.refresh();
          });
        }}
      >
        {includeName && (
          <Field
            label={copy.name}
            name="name"
            required
            maxLength={80}
            defaultValue={profile.display_name ?? ""}
          />
        )}
        {!includeName && (
          <input
            type="hidden"
            name="name"
            value={profile.display_name ?? "Student"}
          />
        )}
        {!validEducation(educationFrom(profile)) && (
          <p className="muted" role="status">
            {locale === "ar"
              ? "أكمل بيانات نظامك الدراسي لتحصل على اقتراحات أدق. موادك وبياناتك السابقة محفوظة."
              : "Complete your education details for accurate suggestions. Your existing subjects and history are preserved."}
          </p>
        )}
        <EducationFields value={education} onChange={setEducation} />
        {validEducation(education) && (
          <fieldset key={JSON.stringify(education)}>
            <legend>
              {locale === "ar"
                ? "المواد المقترحة لنظامك الدراسي"
                : "Suggested subjects for your education system"}
            </legend>
            <p className={frame.small}>
              {locale === "ar"
                ? "اختَر المواد التي تريد إضافتها عند الحفظ. لن نحذف أو نغيّر أي مادة موجودة."
                : "Select subjects to add when saving. Existing subjects will not be removed or renamed."}
            </p>
            <div className={styles.suggestions}>{suggestions(education).map((s) => (
              <label key={s.id}>
                <input
                  type="checkbox"
                  name="suggested_subject"
                  value={label(s.id, "en")}
                />
                <span>{label(s.id, locale)}</span>
              </label>
            ))}</div>
          </fieldset>
        )}
        <Field
          label={t.dailyGoal}
          name="daily_goal_minutes"
          type="number"
          min={5}
          max={720}
          step={1}
          required
          defaultValue={profile.daily_goal_minutes ?? 120}
          hint={t.dailyGoalHint}
        />
        <Button type="submit" disabled={pending}>
          {pending ? copy.working : t.saveProfile}
        </Button>
        {result !== null && (
          <p className={result ? "muted" : "form-error"} role="status">
            {result ? t.profileSaved : t.profileError}
          </p>
        )}
      </form>
    </Card>
  );
}

function AppearanceSettings() {
  const { locale } = useLocale();
  const { theme, accent, setTheme, setAccent } = useTheme();
  const t = phase5[locale],
    p3 = phase3[locale];
  const [pending, start] = useTransition();
  const [result, setResult] = useState<boolean | null>(null);
  const router = useRouter();
  function save(key: "theme" | "accent", value: string) {
    const previous = key === "theme" ? theme : accent;
    const preview = (next: string) =>
      key === "theme"
        ? setTheme(next as typeof theme)
        : setAccent(next as typeof accent);
    preview(value);
    setResult(null);
    const form = new FormData();
    form.set("entity", "settings");
    form.set("action", "save");
    form.set(key, value);
    start(async () => {
      try {
        const response = await mutate(form);
        if (response.error) {
          preview(previous);
          setResult(false);
          return;
        }
        setResult(true);
        router.refresh();
      } catch {
        preview(previous);
        setResult(false);
      }
    });
  }
  return (
    <>
      <h2>{t.appearanceSection}</h2>
      <fieldset disabled={pending} aria-busy={pending}>
        <div className="lq-seg" data-seg="" role="group" aria-label={p3.appearance}>
          <span className="lq-lens" data-lens="" aria-hidden="true" />
          {(["system", "light", "dark"] as const).map((value) => (
            <button key={value} type="button" data-on={theme === value ? "1" : "0"} aria-pressed={theme === value} onClick={() => { if (theme !== value) save("theme", value); }}>
              {p3[value]}
            </button>
          ))}
        </div>
        <p className={frame.small}>{t.themeHint}</p>
        <p data-label="">{p3.accent}</p>
        <div className="lq-seg" data-seg="" role="group" aria-label={p3.accent}>
          <span className="lq-lens" data-lens="" aria-hidden="true" />
          {ACCENT_CHOICES.map((value) => (
            <button key={value} type="button" data-on={accentChoice(accent) === value ? "1" : "0"} aria-pressed={accentChoice(accent) === value} onClick={() => { if (accentChoice(accent) !== value) save("accent", value); }}>
              <span data-dot="" aria-hidden="true" style={{ background: "var(--accent-" + value + ")" }} />
              {p3[value]}
            </button>
          ))}
        </div>
      </fieldset>
      {(pending || result !== null) && (
        <p className={result === false ? "form-error" : frame.small} role="status">
          {pending ? p3.saving : result ? t.saved : t.saveError}
        </p>
      )}
    </>
  );
}

function LanguageSettings() {
  const { locale, setLocale } = useLocale();
  const t = phase5[locale];
  const p3 = phase3[locale];
  const [pending, start] = useTransition();
  const [result, setResult] = useState<boolean | null>(null);
  const router = useRouter();
  function save(next: "en" | "ar") {
    const form = new FormData();
    form.set("entity", "settings");
    form.set("action", "save");
    form.set("locale", next);
    start(async () => {
      try {
        const response = await mutate(form);
        const ok = !response.error;
        setResult(ok);
        if (ok) {
          setLocale(next);
          router.refresh();
        }
      } catch {
        setResult(false);
      }
    });
  }
  return (
    <Card>
      <h2>{t.languageSection}</h2>
      <fieldset disabled={pending} aria-busy={pending}>
        <div className="lq-seg" data-seg="" role="group" aria-label={p3.language}>
          <span className="lq-lens" data-lens="" aria-hidden="true" />
          {(["ar", "en"] as const).map((value) => (
            <button key={value} type="button" lang={value} data-on={locale === value ? "1" : "0"} aria-pressed={locale === value} onClick={() => { if (locale !== value) save(value); }}>
              {value === "ar" ? "العربية" : "English"}
            </button>
          ))}
        </div>
      </fieldset>
      <p className={frame.small}>{t.languageHint}</p>
      {(pending || result !== null) && (
        <p className={result === false ? "form-error" : frame.small} role="status">
          {pending ? p3.saving : result ? t.saved : t.saveError}
        </p>
      )}
    </Card>
  );
}

function InstallSettings() {
  const { locale } = useLocale();
  const { canInstall, showIosInstructions, install } = useInstallFocusly();
  if (!canInstall && !showIosInstructions) return null;
  return (
    <Card>
      <h2>
        {locale === "ar" ? "تثبيت التطبيق" : "Install the app"}
      </h2>
      {canInstall ? (
        <Button type="button" variant="secondary" onClick={() => void install()}>
          {locale === "ar" ? "تثبيت Focusly" : "Install Focusly"}
        </Button>
      ) : (
        <p className={frame.sub}>
          {locale === "ar"
            ? "في Safari، اضغط مشاركة ثم إضافة إلى الشاشة الرئيسية."
            : "In Safari, tap Share, then Add to Home Screen."}
        </p>
      )}
    </Card>
  );
}

export function SettingsPanel({
  profile,
  settings,
  email,
  cityControls = false,
}: {
  profile: Profile;
  settings: Settings;
  email: string;
  /** Server flag FOCUSLY_CITY_CONSTRUCTION: shows the City options in the appearance settings. */
  cityControls?: boolean;
}) {
  const { locale } = useLocale();
  const t = phase5[locale];
  return (
    <>
      <header className={frame.head}>
        <h1 className={frame.title}>{t.settingsTitle}</h1>
        <p className={frame.sub}>{t.settingsSubtitle}</p>
      </header>
      <div className={styles.columns}>
        <div>
          <Card>
            <AppearanceSettings />
            <DisplaySettings />
          </Card>
          <StudySettings settings={settings} />
          <ProfileForm profile={profile} title={t.educationSection} />
        </div>
        <div>
          <CompanionSettings />
          <ExperienceSettings cityControls={cityControls} />
          <LanguageSettings />
          <InstallSettings />
          <Card>
            <h2>{t.account}</h2>
            <p><bdi>{profile.display_name}</bdi></p>
            <p className={frame.grow}><small>{t.email}</small><bdi>{email}</bdi><small>{t.emailReadOnly}</small></p>
            <h3 className="sr-only">{t.securitySection}</h3>
            <div className={styles.actions}>
              <Link href="/forgot-password" className="lq-b">
                {locale === "ar" ? "إعادة تعيين كلمة المرور" : "Reset password"}
              </Link>
              <LogoutButton />
            </div>
          </Card>
        </div>
      </div>
    </>
  );
}

export function ProfileView({
  profile,
  email,
  subjectsCount,
  progress,
  level = null,
  coins = null,
}: {
  profile: Profile;
  email: string;
  subjectsCount: number;
  progress: Progress;
  /** null: not available right now, so it is left out. */
  level?: number | null;
  coins?: number | null;
}) {
  const { locale } = useLocale();
  const t = phase5[locale];
  const copy = useCopy();
  const number = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);
  const facts = [
    [t.educationSection, profile.school_stage ? copy[profile.school_stage] : "—"],
    [t.schoolYear, profile.school_year ? copy[profile.school_year] : "—"],
    [t.dailyGoal, `${number(profile.daily_goal_minutes ?? 0)} ${phase3[locale].minutes}`],
    [t.subjectCount, number(subjectsCount)],
    [t.completedFocus, progress.totalSeconds ? formatDuration(progress.totalSeconds, locale) : t.noStudyYet],
    [t.currentStreak, t.dayCount(progress.streak)],
  ];
  return (
    <main id="main" className={`study-main ${frame.page}`}>
      <div className={frame.two}>
        <section className={styles.who} aria-labelledby="profile-name">
          <span className={styles.avatar} aria-hidden="true">{[...(profile.display_name ?? "").trim()][0]?.toLocaleUpperCase() ?? "F"}</span>
          <h1 className={frame.title} id="profile-name"><span className="sr-only">{t.profileTitle}: </span><bdi>{profile.display_name}</bdi></h1>
          <p className={frame.sub}>{t.profileLine(level, coins, progress.streak)}</p>
          <p className={`${frame.small} ${frame.grow}`}><bdi>{email}</bdi></p>
          <h2 className="sr-only">{locale === "ar" ? "ملخص الدراسة" : "Study at a glance"}</h2>
          <dl className={styles.facts}>
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <Link href="/app/settings" className="lq-b">{t.settingsTitle}</Link>
        </section>
        <div className={styles.editor}>
          <ProfileForm profile={profile} title={locale === "ar" ? "تعديل بياناتك" : "Edit your details"} includeName />
        </div>
      </div>
    </main>
  );
}
