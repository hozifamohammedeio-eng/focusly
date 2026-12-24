"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { city3dCopy } from "@/features/i18n/city3d";
import { latinDigits } from "@/lib/format/latin";
import { lightMode } from "@/features/performance/device";
import { BuildingCard, reducedMotion, type CityActions } from "./building-card";
import { BUILDINGS, UPGRADE_COUNT, TOUR_SKY, completedBuildings, skyAt, type TimeOfDay } from "./model";
import type { CityScene } from "./scene";
import styles from "./city3d.module.css";

export type City3DProps = CityActions & {
  /** Whether this account has already seen the intro. The intro never writes progress. */
  introSeen: boolean;
  /** The first, automatic intro is on screen. A replay never calls this. */
  onIntroShown?: () => void;
  /** Nothing covers the city any more: the intro or a replay ended, or the 3D view could not start. */
  onIntroOver?: () => void;
  /** The building open when this view appears, and every change after that. */
  initialSel?: number; onSelect?: (k: number) => void;
  /** 3D could not start, stopped, or is too slow. Without a handler the view offers a retry itself. */
  onProblem?: (what: "failed" | "slow") => void;
  on2D?: () => void;
  /** Preview only: pin the light instead of following the device clock. */
  todOverride?: TimeOfDay | null;
  className?: string;
};

const IN = styles.in ?? "in";

export function City3DExperience({ introSeen, onIntroShown, onIntroOver, initialSel = -1, onSelect, onProblem, on2D, todOverride = null, className, ...city }: City3DProps) {
  const { locale, progress } = city;
  const t = city3dCopy[locale], dir = locale === "ar" ? "rtl" : "ltr";
  const canvas = useRef<HTMLCanvasElement>(null), tip = useRef<HTMLDivElement>(null), pill = useRef<HTMLDivElement>(null), lead = useRef<SVGSVGElement>(null);
  const fade = useRef<HTMLDivElement>(null), card = useRef<HTMLElement>(null), intro = useRef<HTMLElement>(null);
  const marks = useRef<HTMLDivElement>(null), next = useRef<HTMLButtonElement>(null), scene = useRef<CityScene | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [retry, setRetry] = useState(0), [sel, setSel] = useState(initialSel), [tour, setTour] = useState(-1);
  const [now, setNow] = useState<Date | null>(null), [fresh, setFresh] = useState(0);
  const latest = useRef({ progress, sel, tour, locale });
  useEffect(() => { latest.current = { progress, sel, tour, locale }; }, [progress, sel, tour, locale]);
  const [firstTour, setFirstTour] = useState(false);
  const firstRef = useRef(false), autoShown = useRef(false);

  const clockTod = useCallback((): TimeOfDay => skyAt(new Date(), todOverride).index, [todOverride]);

  // Device clock: refresh every 15 s and when the tab becomes visible again.
  useEffect(() => {
    const tick = () => setNow(new Date());
    tick(); const id = setInterval(tick, 15000);
    const vis = () => { if (!document.hidden) tick(); };
    document.addEventListener("visibilitychange", vis);
    return () => { clearInterval(id); document.removeEventListener("visibilitychange", vis); };
  }, []);
  useEffect(() => { if (now && tour < 0 && status === "ready") scene.current?.setTod(skyAt(now, todOverride).index); }, [now, tour, todOverride, status]);

  const select = useCallback((k: number) => {
    setSel(k); onSelect?.(k); scene.current?.select(k);
    if (k >= 0) { setFresh(f => f + 1); marks.current?.children[k]?.scrollIntoView({ block: "nearest", inline: "center" }); }
  }, [onSelect]);

  const beginTour = useCallback(() => {
    firstRef.current = !latest.current.progress.floors.some(Boolean); setFirstTour(firstRef.current);
    if (latest.current.sel >= 0) select(-1);
    setTour(0);
  }, [select]);

  // Lazy 3D: three.js is only downloaded on this page. A failed import or lost WebGL shows a retry, never a broken page.
  useEffect(() => {
    let alive = true, failed = false, instance: CityScene | null = null;
    const el = canvas.current; if (!el) return;
    setStatus("loading");
    void import("./scene").then(async ({ createCityScene, HIGH_QUALITY, LIGHT_QUALITY }) => {
      if (!alive || !tip.current || !lead.current || !fade.current) return;
      try {
        instance = createCityScene(el, {
          progress: latest.current.progress, tod: clockTod(), dir, calm: reducedMotion, quality: lightMode() ? LIGHT_QUALITY : HIGH_QUALITY,
          overlay: {
            tip: tip.current, lead: lead.current, fade: fade.current, card: () => card.current, intro: () => intro.current, pill: () => pill.current,
            tipText: (k, floors) => { const c = city3dCopy[latest.current.locale], m = BUILDINGS[k]!; return [c.names[m.id], c.of(floors, m.need)]; },
          },
          onPick: k => select(k),
          onSlow: () => onProblem?.("slow"),
          onFailure: () => { failed = true; instance?.dispose(); scene.current = null; if (alive) { setTour(-1); setStatus("failed"); } },
        });
      } catch { if (alive) setStatus("failed"); return; }
      await instance.ready;
      if (!alive || failed) return;
      scene.current = instance; setStatus("ready");
      if (!introSeen && !autoShown.current) { autoShown.current = true; beginTour(); onIntroShown?.(); }
      else if (latest.current.sel >= 0) instance.select(latest.current.sel);
    }).catch(() => { if (alive) setStatus("failed"); });
    return () => { alive = false; instance?.dispose(); scene.current = null; };
    // The scene is created once per retry; later prop changes are pushed through the effects below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [retry, dir]);

  useEffect(() => { scene.current?.setProgress(progress); }, [progress, status]);
  useEffect(() => { if (status === "failed") { onIntroOver?.(); onProblem?.("failed"); } }, [status, onIntroOver, onProblem]);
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

  useEffect(() => {
    if (sel < 0) return;
    for (const e of [card.current, lead.current]) { if (!e) continue; e.classList.remove(IN); void e.getBoundingClientRect(); e.classList.add(IN); }
  }, [fresh, sel]);

  const hero = progress.floors[0] ?? 0, others = BUILDINGS.length - 1, done = completedBuildings(progress);
  const sky = now ? skyAt(now, TOUR_SKY[tour] ?? todOverride) : null;
  const time = now ? new Intl.DateTimeFormat(latinDigits(locale), { hour: "2-digit", minute: "2-digit", hour12: false }).format(now) : "";
  const tourStep = tour >= 0 ? t.tour[tour] ?? null : null, back = tour === 3 && !firstTour;

  return (
    <div className={[styles.city, tour >= 0 ? styles.touring : "", sel >= 0 ? styles.open : "", className ?? ""].join(" ")} data-city-full="" data-sky={sky?.key} dir={dir} lang={locale}>
      <canvas ref={canvas} className={styles.view} tabIndex={0} aria-label={t.canvasLabel} />
      <svg ref={lead} className={styles.lead} aria-hidden="true"><path pathLength={1} /><circle r={5} cx={-20} cy={-20} /></svg>
      <div ref={tip} className={`lq-glass ${styles.tip}`} hidden aria-hidden="true" />
      {status !== "ready" && (
        <div className={`lq-glass ${styles.status}`} role="status">
          <p>{status === "loading" ? t.loading : t.failed}</p>
          {status === "failed" && <button type="button" className="lq-b" onClick={() => setRetry(r => r + 1)}>{t.retry}</button>}
        </div>
      )}
      <header className={styles.header}>
        <h1 className={styles.title}>{t.title}</h1><p className={styles.sum}>{t.summary(hero, BUILDINGS[0]!.need, done, others)}</p>
      </header>
      {sky && <div ref={pill} className={`lq-glass ${styles.tod}`}><b>{t.phases[sky.key]}</b>{sky.live && <span dir="ltr">{time}</span>}</div>}
      <div className={styles.dock}>
        {sel >= 0 && <BuildingCard {...city} sel={sel} fresh={fresh} cardRef={card} onClose={() => { const k = sel; select(-1); (marks.current?.children[k] as HTMLElement | undefined)?.focus(); }} />}
        <div className={styles.chips}>
          <button type="button" className="lq-b lq-glass" onClick={beginTour} disabled={status !== "ready"}>{t.seeFinished}</button>
          <div ref={marks} className={styles.marks} role="group" aria-label={t.buildingsLabel}>
            {BUILDINGS.map((m, i) => <button key={m.id} type="button" className="lq-b lq-glass" aria-pressed={i === sel} onClick={() => select(i)}>{t.names[m.id]}</button>)}
          </div>
          {on2D && <button type="button" className="lq-b lq-glass" onClick={on2D}>{t.view2D}</button>}</div>
      </div>
      <div ref={fade} className={styles.fade} data-on="false" />
      {tourStep && (
        <section ref={intro} className={`lq-glass ${styles.intro}`} tabIndex={-1} role="dialog" aria-labelledby="city3d-intro-title" aria-describedby="city3d-intro-body">
          <div className={styles.dots} aria-hidden="true">{t.tour.map((_, i) => <i key={i} className={i === tour ? styles.on : ""} />)}</div>
          <h2 id="city3d-intro-title">{tourStep.title}</h2>
          <p id="city3d-intro-body">{back ? t.tourBack.body : tourStep.body}</p>
          <div className={styles.acts}>
            <button ref={next} type="button" className="lq-b lq-p" onClick={() => tour < 3 ? setTour(tour + 1) : finishTour()}>{back ? t.tourBack.next : tourStep.next}</button>
            {tour < 3 && <button type="button" className="lq-b" onClick={finishTour}>{t.skip}</button>}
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
