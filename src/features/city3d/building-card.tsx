"use client";
import { useEffect, useState, type Ref } from "react";
import Link from "next/link";
import { city3dCopy } from "@/features/i18n/city3d";
import { BUILDINGS, MINUTES_PER_FLOOR, UPGRADE_COUNT, buildingStatus, heightMetres, type CityProgress, type Difficulty } from "./model";
import styles from "./city3d.module.css";

/** Everything both views need: the account's numbers and what the student can do with them. */
export type CityActions = {
  locale: "ar" | "en";
  progress: CityProgress;
  /** Where the focus button goes for a building. Opening the timer never adds a floor by itself. */
  focusHref: (buildingId: string) => string;
  onUpgrade?: (k: number) => void;
  /** Real data only: balance, prices, measured focus time, and a purchase in progress. The preview leaves them out. */
  coins?: number;
  upgradeCosts?: Record<Difficulty, number[]>;
  focusSeconds?: number[];
  busy?: boolean;
};

/** Reduced motion from the system setting or the app setting (data-motion on <html>). */
export function reducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
}

/** The one building card, shared by the 3D and the 2D city, so both always show and offer the same things. */
export function BuildingCard({ sel, fresh, cardRef, onClose, className = "", locale, progress, focusHref, onUpgrade, coins, upgradeCosts, focusSeconds, busy = false }:
  CityActions & { sel: number; fresh: number; cardRef: Ref<HTMLElement>; onClose: () => void; className?: string }) {
  const t = city3dCopy[locale], b = BUILDINGS[sel]!, st = buildingStatus(progress, sel);
  const floors = progress.floors[sel] ?? 0, ups = progress.upgrades[sel] ?? 0, full = floors >= b.need;
  const minutes = focusSeconds ? Math.round((focusSeconds[sel] ?? 0) / 60) : floors * MINUTES_PER_FLOOR;
  const cost = st.kind === "upgrade" ? upgradeCosts?.[b.difficulty][st.next] ?? null : null;
  const missing = cost !== null && coins !== undefined ? Math.max(0, cost - coins) : 0;

  // The number counts up when a building is opened, unless motion is reduced.
  const [shown, setShown] = useState(0);
  useEffect(() => {
    let raf = 0; const t0 = performance.now(), ms = reducedMotion() ? 0 : 900;
    const f = (tm: number) => { const k = ms ? Math.min(1, (tm - t0) / ms) : 1; setShown(Math.round(floors * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [fresh, floors, sel]);

  return (
    <section ref={cardRef} className={[styles.card, sel === 0 ? styles.hero : "", className].join(" ")} aria-live="polite">
      <button type="button" className={styles.close} aria-label={t.close} onClick={onClose}>×</button>
      <span className={styles.kind}>{t.difficulty[b.difficulty]}</span>
      <h2>{t.names[b.id]}</h2><p className={styles.desc}>{t.descriptions[b.id]}</p>
      <div className={styles.big}><b>{shown}</b><span>{t.floorsOf(b.need, full)}</span></div>
      <div className={styles.bar}><i style={{ width: `${floors / b.need * 100}%` }} /></div>
      <dl className={styles.facts}>
        <div><dt>{t.height}</dt><dd>{t.metres(heightMetres(sel, floors))}</dd></div>
        <div><dt>{t.focusTime}</dt><dd>{t.minutes(minutes)}</dd></div>
        <div><dt>{t.remaining}</dt><dd>{full ? t.complete : t.sessionsLeft(b.need - floors)}</dd></div>
      </dl>
      <div className={styles.upgrades}><p>{t.upgradesDone(ups, UPGRADE_COUNT)}</p>
        <ul className={styles.ups}>{t.upgrades.map((u, i) => <li key={u} className={i < ups ? styles.on : ""}>{u}</li>)}</ul></div>
      {cost !== null && coins !== undefined && <p className={styles.price}>{t.price(cost, coins)}{missing > 0 && <> {t.missing(missing)}</>}</p>}
      {st.kind === "build"
        ? <Link className={styles.go} href={focusHref(b.id)}>{t.startFocus}</Link>
        : <button type="button" className={styles.go} disabled={st.kind !== "upgrade" || !onUpgrade || busy || missing > 0} onClick={() => onUpgrade?.(sel)}>
          {busy ? t.saving : st.kind === "upgrade" ? t.upgrade(t.upgrades[st.next] ?? "") : st.kind === "maxed" ? t.maxed : t.locked(st.buildingsLeft, st.started)}
        </button>}
    </section>
  );
}
