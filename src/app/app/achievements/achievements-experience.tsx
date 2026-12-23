"use client";

import { useEffect, useMemo, useState } from "react";
import { Dialog } from "@/components/ui/dialog";
import { useLocale } from "@/features/i18n/locale-provider";
import { achievementCopy } from "@/features/i18n/achievements";
import { NEW_ACHIEVEMENTS_KEY, recentAchievementKeys } from "@/features/progression/achievement-receipt";
import { almostThere, recentlyUnlocked, confirmedNewlyUnlockedKeys, type AchievementState, type AchievementView } from "@/features/progression/achievement-view";
import type { AchievementKey } from "@/features/progression/achievements";
import frame from "@/styles/pages.module.css";
import { LiquidBadge } from "@/features/liquid/badge";
import styles from "./achievements.module.css";
import { latinDigits } from "@/lib/format/latin";

type Filter = "all" | AchievementState;

export function AchievementsExperience({ views }: { views: readonly AchievementView[] | null }) {
  const { locale } = useLocale();
  const t = achievementCopy[locale];
  const number = (value: number) => new Intl.NumberFormat(latinDigits(locale)).format(value);
  const [filter, setFilter] = useState<Filter>("all");
  const [selectedKey, setSelectedKey] = useState<AchievementKey | null>(null);
  const [newKeys, setNewKeys] = useState<AchievementKey[]>([]);
  useEffect(() => {
    let raw: string | null = null;
    try {
      raw = window.sessionStorage.getItem(NEW_ACHIEVEMENTS_KEY);
      window.sessionStorage.removeItem(NEW_ACHIEVEMENTS_KEY);
    } catch { /* Optional one-time visual hint. */ }
    const keys = confirmedNewlyUnlockedKeys(views ?? [], recentAchievementKeys(raw, Date.now()));
    if (!keys.length) return;
    const show = window.setTimeout(() => setNewKeys(keys), 0);
    const settle = window.setTimeout(() => setNewKeys([]), 6000);
    return () => { window.clearTimeout(show); window.clearTimeout(settle); };
  }, [views]);

  const unlockedCount = views?.filter((view) => view.unlockedAt).length ?? 0;
  const near = views ? almostThere(views) : [];
  const recent = views ? recentlyUnlocked(views) : [];
  // Complete ones first, then the fullest: the shelf reads from crystal to empty drop.
  const visible = useMemo(() => (views ?? []).filter((view) => filter === "all" || view.state === filter)
    .sort((a, b) => {
      const rank = (view: AchievementView) => newKeys.includes(view.definition.key) && view.unlockedAt ? 0
        : view.state === "unlocked" ? 1 : view.state === "in_progress" ? 2 : 3;
      return rank(a) - rank(b) || (rank(a) === 2 ? b.percent - a.percent : 0);
    }), [views, filter, newKeys]);
  const selected = views?.find((view) => view.definition.key === selectedKey);
  const isNew = (view: AchievementView) => newKeys.includes(view.definition.key) && !!view.unlockedAt;
  const displayProgress = (view: AchievementView) => t.of(number(Math.min(view.progress, view.target)), number(view.target), t.entries[view.definition.key].unit);
  const status = (view: AchievementView) => isNew(view) ? t.newlyUnlocked : t[view.state === "in_progress" ? "inProgress" : view.state];
  // Only a confirmed achievement is a crystal: a reached requirement that still waits for its reward stays a nearly full drop.
  const drop = (view: AchievementView, size: number) => <LiquidBadge percent={view.unlockedAt ? 100 : Math.min(97, view.percent)} size={size} />;
  const bar = (view: AchievementView) => <span className="lq-tube lq-flat" role="progressbar" aria-label={`${t.entries[view.definition.key].name}: ${t.progress}`}
    aria-valuenow={Math.min(view.progress, view.target)} aria-valuemin={0} aria-valuemax={view.target}><span style={{ inlineSize: `${view.percent}%` }} /></span>;
  const reward = (view: AchievementView) => <><bdi dir="ltr">+{number(view.definition.rewards.xp)} XP</bdi> · <bdi dir="ltr">+{number(view.definition.rewards.coins)}</bdi> {t.coins}</>;
  const day = (value: string, dateStyle: "medium" | "long") => <time dateTime={value}>{new Intl.DateTimeFormat(latinDigits(locale), { dateStyle }).format(new Date(value))}</time>;

  return <main id="main" className={`study-main ${frame.page}`} dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className={frame.head}>
      <h1 className={frame.title} id="achievements-collection-title">{t.title}</h1>
      <p className={frame.sub}>{views ? unlockedCount === views.length ? t.allDone : unlockedCount ? t.unlockedOf(number(unlockedCount), number(views.length)) : t.starting
        : <span role="status">{t.unavailable}</span>}</p>
    </header>

    {views && <>
      <div className={`lq-seg ${frame.filter}`} data-seg="" role="group" aria-label={t.collection}>
        <span className="lq-lens" data-lens="" aria-hidden="true" />
        {(["all", "unlocked", "in_progress", "locked"] as const).map((item) => <button key={item} type="button" data-on={filter === item ? "1" : "0"} aria-pressed={filter === item}
          onClick={() => setFilter(item)}>{item === "in_progress" ? t.inProgress : t[item]}</button>)}
      </div>

      <section aria-label={t.collection}>
        {visible.length ? <div className={styles.shelf}>{visible.map((view) =>
          <button key={view.definition.key} type="button" className={`${frame.open} ${styles.item}`} data-state={isNew(view) ? "new" : view.state} aria-haspopup="dialog"
            onClick={() => setSelectedKey(view.definition.key)} aria-label={`${t.entries[view.definition.key].name}, ${status(view)}, ${displayProgress(view)}`}>
            {drop(view, 92)}
            <span>{t.entries[view.definition.key].name}</span>
            <span>{view.state === "in_progress" ? `${number(view.percent)}%` : status(view)}</span>
          </button>)}</div> : <p className={frame.sub}>{t.noneHere}</p>}
      </section>

      {(near.length > 0 || recent.length > 0) && <div className={frame.two}>
        {near.length > 0 && <section className={frame.card} aria-labelledby="achievements-almost-title">
          <h2 id="achievements-almost-title">{t.almost}</h2>
          <ul className={frame.rows}>{near.map((view) => <li key={view.definition.key}><div className={`${frame.grow} ${styles.near}`}>
            <button type="button" className={`${frame.open} ${frame.pair}`} aria-haspopup="dialog" onClick={() => setSelectedKey(view.definition.key)}>
              <span>{t.entries[view.definition.key].name}</span> <span>{displayProgress(view)}</span></button>
            {bar(view)}
            <small>{reward(view)}</small>
          </div></li>)}</ul>
        </section>}
        {recent.length > 0 && <section className={frame.card} aria-labelledby="achievements-recent-title">
          <h2 id="achievements-recent-title">{t.recent}</h2>
          <ul className={frame.rows}>{recent.map((view) => <li key={view.definition.key}>
            <button type="button" className={`${frame.open} ${styles.line}`} aria-haspopup="dialog" onClick={() => setSelectedKey(view.definition.key)}>
              {drop(view, 34)}<span className={frame.grow}>{t.entries[view.definition.key].name}<small>{day(view.unlockedAt!, locale === "ar" ? "long" : "medium")} · {reward(view)}</small></span>
            </button></li>)}</ul>
        </section>}
      </div>}
      <p className={frame.small}>{t.automatic}</p>
    </>}

    {selected && <Dialog title={t.details} closeLabel={t.close} onClose={() => setSelectedKey(null)}>
      <div className={frame.detail} dir={locale === "ar" ? "rtl" : "ltr"}>
        {drop(selected, 132)}
        <span className={frame.small}>{t.categories[selected.definition.category]} · {status(selected)}</span>
        <h3>{t.entries[selected.definition.key].name}</h3>
        <p>{t.entries[selected.definition.key].description}</p>
        <h4>{t.requirement}</h4><p>{t.entries[selected.definition.key].requirement}</p>
        <h4>{t.progress}</h4><p>{displayProgress(selected)}</p>
        {bar(selected)}
        {!selected.unlockedAt && selected.progress >= selected.target && <p>{t.reached}</p>}
        <h4>{t.reward}</h4><p>{reward(selected)}</p>
        {selected.unlockedAt && <p>{t.earned} {day(selected.unlockedAt, "long")}</p>}
        <p className={frame.sub}>{t.entries[selected.definition.key].encouragement}</p>
      </div>
    </Dialog>}
  </main>;
}
