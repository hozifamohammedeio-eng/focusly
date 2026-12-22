"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { city3dCopy } from "@/features/i18n/city3d";
import { latinDigits } from "@/lib/format/latin";
import {
  BUILDINGS, MINUTES_PER_FLOOR, UPGRADE_COUNT, buildingStatus, completedBuildings, heightMetres, phase,
  type CityProgress, type Difficulty, type TimeOfDay,
} from "./model";
import type { CityScene } from "./scene";
import styles from "./city3d.module.css";

export type City3DProps = {
  locale: "ar" | "en";
  progress: CityProgress;
  /** Whether this account has already seen the intro. The intro never writes progress. */
  introSeen: boolean;
  /** The first, automatic intro is on screen. A replay never calls this. */
  onIntroShown?: () => void;
  /** Nothing covers the city any more: the intro or a replay ended, or the 3D view could not start. */
  onIntroOver?: () => void;
  /** Where the focus button goes for a building. Opening the timer never adds a floor by itself. */
  focusHref: (buildingId: string) => string;
  onUpgrade?: (k: number) => void;
  /** Real data only: balance, prices, measured focus time, and a purchase in progress. The preview leaves them out. */
  coins?: number;
  upgradeCosts?: Record<Difficulty, number[]>;
  focusSeconds?: number[];
  busy?: boolean;
  /** Preview only: pin the light instead of following the device clock. */
  todOverride?: TimeOfDay | null;
  className?: string;
};

/** Reduced motion from the system setting or the app setting (data-motion on <html>). */
export function reducedMotion() {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches || document.documentElement.dataset.motion === "reduce";
}

const IN = styles.in ?? "in";

export function City3DExperience({ locale, progress, introSeen, onIntroShown, onIntroOver, focusHref, onUpgrade, coins, upgradeCosts, focusSeconds, busy = false, todOverride = null, className }: City3DProps) {
  const t = city3dCopy[locale], dir = locale === "ar" ? "rtl" : "ltr";
  const canvas = useRef<HTMLCanvasElement>(null), tip = useRef<HTMLDivElement>(null), lead = useRef<SVGSVGElement>(null);
  const fade = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null), intro = useRef<HTMLElement>(null);
  const marks = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null), scene = useRef<CityScene | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [retry, setRetry] = useState(0), [sel, setSel] = useState(-1), [tour, setTour] = useState(-1);
  const [now, setNow] = useState<Date | null>(null), [fresh, setFresh] = useState(0), [shown, setShown] = useState(0);
  const latest = useRef({ progress, sel, tour, locale });
  useEffect(() => { latest.current = { progress, sel, tour, locale }; }, [progress, sel, tour, locale]);
  const [firstTour, setFirstTour] = useState(false);
  const firstRef = useRef(false), autoShown = useRef(false);

  const clockTod = useCallback((): TimeOfDay => todOverride ?? phase(new Date()).index, [todOverride]);

  // Device clock: refresh every 15 s and when the tab becomes visible again.
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick(); const id = setInterval(tick, 15000);
    const vis = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, []);
  useEffect(() => { if (now && tour < 0) scene.current?.setTod(clockTod()); }, [now, tour, clockTod]);

  const select = useCallback((k: number) => {
    setSel(k); scene.current?.select(k);
    if (k >= 0) { setFresh(f => f + 1); marks.current?.children[k]?.scrollIntoView({ block: "nearest", inline: "center" }); }
  }, []);

  const beginTour = useCallback(() => {
    firstRef.current = !latest.current.progress.floors.some(Boolean); setFirstTour(firstRef.current);
    if (latest.current.sel >= 0) select(-1);
    setTour(0);
  }, [select]);

  // Lazy 3D: three.js is only downloaded on this page. A failed import or lost WebGL shows a retry, never a broken page.
  useEffect(() => {
    let alive = true, instance: CityScene | null = null;
    const el = canvas.current; if (!el) return;
    setStatus("loading");
    void import("./scene").then(({ createCityScene }) => {
      if (!alive || !tip.current || !lead.current || !fade.current) return;
      try {
        instance = createCityScene(el, {
          progress: latest.current.progress, tod: todOverride ?? phase(new Date()).index, dir, calm: reducedMotion,
          overlay: {
            tip: tip.current, lead: lead.current, fade: fade.current, card: () => card.current, intro: () => intro.current,
            tipText: (k, floors) => { const c = city3dCopy[latest.current.locale], m = BUILDINGS[k]!; return [c.names[m.id], c.of(floors, m.need)]; },
          },
          onPick: k => select(k),
          onFailure: () => { instance?.dispose(); scene.current = null; if (alive) { setTour(-1); setStatus("failed"); } },
        });
      } catch { if (alive) setStatus("failed"); return; }
      scene.current = instance; setStatus("ready");
      if (!introSeen && !autoShown.current) { autoShown.current = true; beginTour(); onIntroShown?.(); }
    }).catch(() => { if (alive) setStatus("failed"); });
    return () => { alive = false; instance?.dispose(); scene.current = null; };
    // The scene is created once per retry; later prop changes are pushed through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry, dir]);

  useEffect(() => { scene.current?.setProgress(progress); }, [progress, status]);
  useEffect(() => { if (status === "failed") onIntroOver?.(); }, [status, onIntroOver]);
  useEffect(() => { if (tour >= 0) { scene.current?.tour(tour, clockTod()); intro.current?.classList.remove(IN); void intro.current?.offsetWidth; intro.current?.classList.add(IN); (tour ? next.current : intro.current)?.focus({ preventScroll: true }); } }, [tour, clockTod]);
  useEffect(() => { scene.current?.refit(); }, [sel, tour]);

  const finishTour = useCallback(() => {
    scene.current?.endTour(clockTod()); setTour(-1); onIntroOver?.();
    if (firstRef.current) select(1);
  }, [clockTod, onIntroOver, select]);

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (latest.current.tour >= 0) finishTour();
      else if (latest.current.sel >= 0) { const k = latest.current.sel; select(-1); (marks.current?.children[k] as HTMLElement | undefined)?.focus(); }
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  }, [finishTour, select]);

  // Card numbers count up when a building is opened, unless motion is reduced.
  const floors = sel >= 0 ? progress.floors[sel] ?? 0 : 0;
  useEffect(() => {
    if (sel < 0) return;
    let raf = 0; const t0 = performance.now(), ms = reducedMotion() ? 0 : 900;
    const f = (tm: number) => { const k = ms ? Math.min(1, (tm - t0) / ms) : 1; setShown(Math.round(floors * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [fresh, floors, sel]);
  useEffect(() => {
    if (sel < 0) return;
    for (const e of [card.current, lead.current]) { if (!e) continue; e.classList.remove(IN); void e.getBoundingClientRect(); e.classList.add(IN); }
  }, [fresh, sel]);

  const hero = progress.floors[0] ?? 0, others = BUILDINGS.length - 1, done = completedBuildings(progress);
  const ph = now ? (todOverride !== null ? ({ 0: "day", 1: "sunset", 2: "night" } as const)[todOverride] : phase(now).key) : null;
  const time = now ? new Intl.DateTimeFormat(latinDigits(locale), { hour: "2-digit", minute: "2-digit", hour12: false }).format(now) : "";
  const b = sel >= 0 ? BUILDINGS[sel] ?? null : null, st = sel >= 0 ? buildingStatus(progress, sel) : null;
  const ups = sel >= 0 ? progress.upgrades[sel] ?? 0 : 0, full = !!b && floors >= b.need, minutes = focusSeconds ? Math.round((focusSeconds[sel] ?? 0) / 60) : floors * MINUTES_PER_FLOOR;
  const cost = b && st?.kind === "upgrade" ? upgradeCosts?.[b.difficulty][st.next] ?? null : null;
  const missing = cost !== null && coins !== undefined ? Math.max(0, cost - coins) : 0;
  const tourStep = tour >= 0 ? t.tour[tour] ?? null : null, back = tour === 3 && !firstTour;

  return (
    <div className={[styles.city, tour >= 0 ? styles.touring : "", sel >= 0 ? styles.open : "", className ?? ""].join(" ")} dir={dir} lang={locale}>
      <canvas ref={canvas} className={styles.view} tabIndex={0} aria-label={t.canvasLabel} />
      <svg ref={lead} className={styles.lead} aria-hidden="true"><path pathLength={1} /><circle r={5} cx={-20} cy={-20} /></svg>
      <div ref={tip} className={styles.tip} hidden aria-hidden="true" />
      {status !== "ready" && (
        <div className={styles.status} role="status">
          <p>{status === "loading" ? t.loading : t.failed}</p>
          {status === "failed" && <button type="button" className={styles.again} onClick={() => setRetry(r => r + 1)}>{t.retry}</button>}
        </div>
      )}
      <header className={styles.header}>
        <div><h1 className={styles.title}>{t.title}</h1><p className={styles.sum}>{t.summary(hero, BUILDINGS[0]!.need, done, others)}</p></div>
        {ph && <div className={styles.tod}><b>{t.phases[ph]}</b><span dir="ltr">{time}</span></div>}
      </header>
      <div className={styles.dock}>
        {b && st && (
          <section ref={card} className={[styles.card, sel === 0 ? styles.hero : ""].join(" ")} aria-live="polite">
            <button type="button" className={styles.close} aria-label={t.close} onClick={() => { const k = sel; select(-1); (marks.current?.children[k] as HTMLElement | undefined)?.focus(); }}>×</button>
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
        )}
        <div ref={marks} className={styles.marks} role="group" aria-label={t.buildingsLabel}>
          {BUILDINGS.map((m, i) => <button key={m.id} type="button" aria-pressed={i === sel} onClick={() => select(i)}>{t.names[m.id]}</button>)}
        </div>
        <div className={styles.row}><button type="button" className={styles.again} onClick={beginTour} disabled={status !== "ready"}>{t.seeFinished}</button></div>
      </div>
      <div ref={fade} className={styles.fade} data-on="false" />
      {tourStep && (
        <section ref={intro} className={styles.intro} tabIndex={-1} role="dialog" aria-labelledby="city3d-intro-title" aria-describedby="city3d-intro-body">
          <div className={styles.dots} aria-hidden="true">{t.tour.map((_, i) => <i key={i} className={i === tour ? styles.on : ""} />)}</div>
          <h2 id="city3d-intro-title">{tourStep.title}</h2>
          <p id="city3d-intro-body">{back ? t.tourBack.body : tourStep.body}</p>
          <div className={styles.acts}>
            <button ref={next} type="button" className={styles.next} onClick={() => tour < 3 ? setTour(tour + 1) : finishTour()}>{back ? t.tourBack.next : tourStep.next}</button>
            {tour < 3 && <button type="button" className={styles.skip} onClick={finishTour}>{t.skip}</button>}
          </div>
        </section>
      )}
      <section className={styles.srOnly} aria-label={t.textAlternative}>
        <h2>{t.textAlternative}</h2>
        <ul>{BUILDINGS.map((m, i) => <li key={m.id}>{t.buildingLine(t.names[m.id], progress.floors[i] ?? 0, m.need, Math.min(UPGRADE_COUNT, progress.upgrades[i] ?? 0))}</li>)}</ul>
      </section>
    </div>
  );
}
