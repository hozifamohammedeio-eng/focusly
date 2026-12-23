"use client";

import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { challengeCatalog, challengeRewards, type ChallengeKey } from "@/features/challenges/catalog";
import type { ChallengeProgress } from "@/features/challenges/data";
import { challengeViews, nextChallenge, type ChallengeView } from "@/features/challenges/overview";
import { challengesCopy } from "@/features/i18n/challenges";
import { useLocale } from "@/features/i18n/locale-provider";
import frame from "@/styles/pages.module.css";
import styles from "./challenges.module.css";
import { latinDigits } from "@/lib/format/latin";

type ChallengeKind = "daily" | "weekly";
const KINDS = ["daily", "weekly"] as const;

const destination: Record<ChallengeKey, string> = {
  daily_focus_25: "/app/focus",
  daily_tasks_2: "/app/tasks",
  weekly_focus_180: "/app/focus",
  weekly_subjects_2: "/app/subjects",
};
const kindOf = (key: ChallengeKey): ChallengeKind => challengeCatalog.find((entry) => entry.key === key)!.kind;

export function ChallengesExperience({ challenges, timeZone = "UTC" }: { challenges: readonly ChallengeProgress[] | null; timeZone?: string }) {
  const { locale } = useLocale();
  const t = challengesCopy[locale];
  const number = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);
  const date = (value: string) => new Intl.DateTimeFormat(latinDigits(locale), { dateStyle: locale === "ar" ? "long" : "medium", timeStyle: "short", timeZone }).format(new Date(value));
  const [filter, setFilter] = useState<"all" | ChallengeKind>("all");
  const [selectedKey, setSelectedKey] = useState<ChallengeKey | null>(null);
  const views = challengeViews(challenges);
  const kinds = filter === "all" ? KINDS : [filter];
  const visible = views.filter((view) => kinds.some((kind) => kind === kindOf(view.key)));
  const next = nextChallenge(views, kinds[0]!) ?? nextChallenge(views, kinds.at(-1)!);
  const selected = views.find((view) => view.key === selectedKey) ?? null;
  const allDone = visible.every((view) => view.state === "completed");
  const started = visible.some((view) => (view.percent ?? 0) > 0);

  /** The average of a period's challenges, or null while the period is not active or could not be read. */
  const period = (kind: ChallengeKind) => {
    const rows = views.filter((view) => kindOf(view.key) === kind);
    return { total: rows.length, completed: rows.filter((view) => view.state === "completed").length,
      percent: rows.every((view) => view.current !== null) ? Math.round(rows.reduce((sum, view) => sum + (view.percent ?? 0), 0) / rows.length) : null };
  };
  const progressText = (view: ChallengeView) => view.current
    ? t.of(number(Math.min(view.current.progress, view.current.target)), number(view.current.target), t.entries[view.key].unit) : null;
  const stateText = (view: ChallengeView) => view.state === "completed" ? t.completed
    : view.state === "pending" ? t.pending : view.state === "in_progress" ? t.inProgress
      : view.state === "unavailable" ? t.unavailable : t.inactive;
  const reward = (kind: ChallengeKind) => <><bdi dir="ltr">+{number(challengeRewards(kind).xp)} XP</bdi> · <bdi dir="ltr">+{number(challengeRewards(kind).coins)}</bdi> {t.coins}</>;
  const bar = (view: ChallengeView) => view.current && { role: "progressbar", "aria-label": `${t.entries[view.key].name}: ${t.progress}`,
    "aria-valuemin": 0, "aria-valuemax": view.current.target, "aria-valuenow": Math.min(view.current.progress, view.current.target),
    "aria-valuetext": view.state === "completed" ? t.completed : progressText(view) ?? undefined };

  return <main id="main" className={`study-main ${frame.page}`} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className={frame.head}>
      <h1 className={frame.title}>{t.title}</h1>
      <p className={frame.sub}>{challenges === null ? <span role="status">{t.unavailable}</span> : t.automatic}</p>
    </header>

    <div className={`lq-seg ${frame.filter}`} data-seg="" role="group" aria-label={t.activeWindow}>
      <span className="lq-lens" data-lens="" aria-hidden="true" />
      {(["all", ...KINDS] as const).map((item) => <button key={item} type="button" data-on={filter === item ? "1" : "0"} aria-pressed={filter === item}
        onClick={() => setFilter(item)}>{t[item]}</button>)}
    </div>

    <section className={frame.grid} aria-label={t.title}>{visible.map((view) => {
      const entry = t.entries[view.key], kind = kindOf(view.key);
      return <article key={view.key} className={`${frame.card} ${styles.card}`} data-state={view.state}>
        <div className="lq-tube" {...(bar(view) || { "aria-hidden": true })}>{!!view.percent && <span style={{ blockSize: `${view.percent}%` }} />}</div>
        <div className={styles.text}>
          <span className={frame.small}>{t[kind]}</span>
          <h2><button type="button" className={frame.open} aria-haspopup="dialog" onClick={() => setSelectedKey(view.key)}>{entry.name}</button></h2>
          <p className={styles.muted}>{entry.description}</p>
          <p>{view.state === "in_progress" ? progressText(view) : stateText(view)}</p>
          <span className={frame.small}>{reward(kind)}{view.current && <> · {t.ends} <time dateTime={view.current.ends_at}>{date(view.current.ends_at)}</time></>}</span>
        </div>
      </article>;
    })}</section>

    <section className={`${frame.card} ${styles.next}`} aria-labelledby="challenge-next-title">
      <div className={styles.nextTop}>
        <div>{next && <span className={frame.small}>{t.next}</span>}
          <h2 id="challenge-next-title">{next ? t.entries[next.key].name : allDone ? t.allDone : t.noNext}</h2>
          {next && <p className={frame.sub}>{started ? t.entries[next.key].left(next.remaining ?? 0) : t.start}</p>}</div>
        {next && <Link href={destination[next.key]} className="lq-b lq-p">{t.goTo} {t.entries[next.key].action}</Link>}
      </div>
      {kinds.map((kind) => { const { percent, completed, total } = period(kind); return percent !== null && <div key={kind} className={styles.period}>
        <div className={frame.pair}><span>{t.periodProgress}: {kind === "daily" ? t.daily : t.weekly}</span><span>{t.done(number(completed), number(total))} · {number(percent)}%</span></div>
        <div className="lq-tube lq-flat" role="progressbar" aria-label={`${t.periodProgress}: ${t[kind]}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}><span style={{ inlineSize: `${percent}%` }} /></div>
      </div>; })}
    </section>

    <aside className={frame.small}>{t.automaticDetail}<br />{t.daily}: {t.dailyDescription}. {t.weekly}: {t.weeklyDescription}. <bdi dir="ltr">({timeZone})</bdi></aside>

    {selected && <Dialog title={t.details} closeLabel={t.close} onClose={() => setSelectedKey(null)}>
      <div className={frame.detail} dir={locale === "ar" ? "rtl" : "ltr"}>
        <span className={frame.small}>{t[kindOf(selected.key)]} · {stateText(selected)}</span>
        <h3>{t.entries[selected.key].name}</h3><p>{t.entries[selected.key].description}</p>
        <h4>{t.requirement}</h4><p>{t.entries[selected.key].requirement}</p>
        {selected.current && <><h4>{t.progress}</h4><p>{progressText(selected)}</p>
          <div className="lq-tube lq-flat" {...bar(selected)}><span style={{ inlineSize: `${selected.percent}%` }} /></div>
          <h4>{t.activeWindow}</h4>
          <p>{t.starts}: <time dateTime={selected.current.starts_at}>{date(selected.current.starts_at)}</time><br />
            {t.ends}: <time dateTime={selected.current.ends_at}>{date(selected.current.ends_at)}</time> <bdi dir="ltr">({timeZone})</bdi></p>
        </>}
        <h4>{t.reward}</h4><p>{reward(kindOf(selected.key))}</p>
        {selected.state === "in_progress" && <Link href={destination[selected.key]} className="lq-b lq-p">{t.goTo} {t.entries[selected.key].action}</Link>}
      </div>
    </Dialog>}
  </main>;
}
