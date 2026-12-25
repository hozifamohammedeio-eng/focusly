"use client";
import { Fragment, useEffect, useRef, useState } from "react";
import { city3dCopy } from "@/features/i18n/city3d";
import { latinDigits } from "@/lib/format/latin";
import { BuildingCard, reducedMotion, type CityActions } from "./building-card";
import type { ViewReason } from "./capability";
import { BuildingArt } from "./city2d-art";
import { BUILDINGS, UPGRADE_COUNT, buildingStatus, completedBuildings, skyAt, type BuildingId, type TimeOfDay } from "./model";
import palette from "./city3d.module.css";
import styles from "./city2d.module.css";

/** Three streets: the main tower among the easy buildings, then medium, then hard. Reading order = visual order. */
const STREETS: BuildingId[][] = [["lib", "hero", "arch", "wave"], ["needle", "deco", "hex", "park"], ["sail", "twin", "gem", "arena"]];
const LIGHT = ["day", "sunset", "night"] as const;

export function City2DView({ sel, onSelect, reason, on3D, todOverride = null, ...city }: CityActions & {
  sel: number; onSelect: (k: number) => void; reason: ViewReason; on3D?: () => void; todOverride?: TimeOfDay | null;
}) {
  const { locale, progress } = city, t = city3dCopy[locale];
  const card = useRef<HTMLElement>(null), root = useRef<HTMLDivElement>(null), [fresh, setFresh] = useState(0);
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 15000); return () => clearInterval(id); }, []);
  const sky = skyAt(now, todOverride), light = LIGHT[sky.index], done = completedBuildings(progress);

  const close = () => { const k = sel; onSelect(-1); root.current?.querySelector<HTMLElement>(`[data-building="${k}"]`)?.focus(); };
  const pick = (k: number) => { if (k === sel) { close(); return; } onSelect(k); setFresh(f => f + 1); };
  // The card opens under the street that was pressed on a phone: bring it into view. Beside the city it already is.
  useEffect(() => { if (fresh) card.current?.scrollIntoView({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" }); }, [fresh]);
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape" && sel >= 0) { e.preventDefault(); close(); return; }
    if (!(e.target instanceof HTMLElement) || !e.target.dataset.building) return;
    const all = [...root.current!.querySelectorAll<HTMLElement>("[data-building]")], at = all.indexOf(e.target), next = locale === "ar" ? -1 : 1;
    const to = ({ ArrowRight: at + next, ArrowLeft: at - next, ArrowDown: at + 4, ArrowUp: at - 4, Home: 0, End: all.length - 1 } as Record<string, number>)[e.key];
    if (to === undefined) return;
    e.preventDefault(); all[to]?.focus();
  };

  return (
    <div ref={root} className={styles.city} data-light={light} data-sky={sky.key} data-open={sel >= 0} dir={locale === "ar" ? "rtl" : "ltr"} lang={locale} onKeyDown={onKeyDown}>
      <header className={styles.header}>
        <div><h1>{t.title}</h1><p>{t.summary(progress.floors[0] ?? 0, BUILDINGS[0]!.need, done, BUILDINGS.length - 1)}</p>
          {on3D && <button type="button" className="lq-b lq-p" onClick={on3D}>{t.view3D}</button>}</div>
        <p className={`lq-glass ${styles.clock}`}><b>{t.phases[sky.key]}</b>{sky.live && <span dir="ltr">{new Intl.DateTimeFormat(latinDigits(locale), { hour: "2-digit", minute: "2-digit", hour12: false }).format(now)}</span>}</p>
      </header>
      <div className={styles.sky} aria-hidden="true"><i /><i /></div>
      <div className={styles.streets}>
        {STREETS.map((street, row) => (
          <Fragment key={row}>
            <div className={styles.street} data-row={row} role="group" aria-label={t.districts[row] ?? ""}>
              {street.map(id => {
                const k = BUILDINGS.findIndex(b => b.id === id), b = BUILDINGS[k]!, floors = progress.floors[k] ?? 0, ups = Math.min(UPGRADE_COUNT, progress.upgrades[k] ?? 0);
                const st = buildingStatus(progress, k), full = floors >= b.need;
                return (
                  <button key={id} type="button" className={styles.building} data-building={k} data-hero={k === 0} data-full={full} aria-pressed={k === sel} onClick={() => pick(k)}>
                    <BuildingArt k={k} floors={floors} upgrades={ups} />
                    <span className={styles.label} aria-hidden="true"><b>{t.names[id]}</b><small>{st.kind === "locked" && <><svg className={styles.lock} viewBox="0 0 12 14"><path d="M3 6V4a3 3 0 0 1 6 0v2" /><rect x="1" y="6" width="10" height="7.5" rx="1.5" /></svg><span className={styles.lockWord}>{t.lockedShort} · </span></>}<bdi>{full ? "✓ " : ""}{t.of(floors, b.need)}</bdi></small></span>
                    {/* What a screen reader hears: the full status in words. */}
                    <span className={palette.srOnly}>{t.buildingLine(t.names[id], floors, b.need, ups)}. {st.kind === "locked" ? t.locked(st.buildingsLeft, st.started) : full ? t.complete : ""}</span>
                  </button>
                );
              })}
            </div>
            {street.some(id => BUILDINGS[sel]?.id === id) && <BuildingCard {...city} key={sel} sel={sel} fresh={fresh} cardRef={card} onClose={close} className={[styles.card, palette.in].join(" ")} />}
          </Fragment>
        ))}
        {sel < 0 && <p className={`lq-glass ${styles.hint}`}>{t.pickHint}</p>}
      </div>
      <footer className={styles.shore}>
        {reason && reason !== "choice" && <p role="status">{t.why2D[reason]}</p>}
      </footer>
    </div>
  );
}
