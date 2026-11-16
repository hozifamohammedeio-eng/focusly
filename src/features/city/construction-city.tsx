"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useCityPreferences } from "./use-city-preferences";
import { BuildingStoryCard } from "./building-story";
import { Button } from "@/components/ui/button";
import { cityCopy } from "@/features/i18n/city";
import type { BuildingKey } from "./domain";
import { CONSTRUCTION_KEYS, PART_COUNT, PART_STORAGE_KEY, confirmedPart, constructionCopy, type ConstructionAward, type ConstructionState } from "./construction";
import type { CityEngine } from "./city-engine";
import styles from "./construction-city.module.css";
import { latinDigits } from "@/lib/format/latin";

function takeReceipt(state: ConstructionState) {
  try {
    const receipt = confirmedPart(sessionStorage.getItem(PART_STORAGE_KEY), state, Date.now());
    sessionStorage.removeItem(PART_STORAGE_KEY);
    return receipt;
  } catch { return null; }
}

export function ConstructionCity({ readOnly = false, timezone = "UTC", state, selected, onSelect, saveTarget, locale }: {
  readOnly?: boolean; timezone?: string; state: ConstructionState; selected: BuildingKey; onSelect: (key: BuildingKey) => void;
  saveTarget: (key: string) => Promise<{ ok: boolean }>; locale: "ar" | "en";
}) {
  const {value: preferences, status: preferenceStatus, change} = useCityPreferences();
  const t = constructionCopy[locale], names = cityCopy[locale].names;
  const router = useRouter(), host = useRef<HTMLDivElement>(null), engine = useRef<CityEngine | null>(null);
  const latestSelect = useRef(onSelect); const latestKey = useRef(selected);
  const latestState = useRef(state);
  useEffect(() => { latestSelect.current = onSelect; latestKey.current = selected; engine.current?.select(selected); }, [onSelect, selected]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [retry, setRetry] = useState(0), [night, setNight] = useState<boolean | null>(null);
  const [touch, setTouch] = useState(false), [pending, setPending] = useState(false), [error, setError] = useState(false);
  const [award, setAward] = useState<ConstructionAward | null>(null);
  const saveLock = useRef(false);
  useEffect(() => {
    latestState.current = state;
    if (!engine.current) return;
    const receipt = readOnly ? null : takeReceipt(state);
    engine.current.update(state, receipt);
    if (receipt) queueMicrotask(() => setAward(receipt));
  }, [state, status, readOnly]);
  useEffect(() => {
    let alive = true, instance: CityEngine | null = null;
    const element = host.current;
    if (!element) return;
    // The engine is not imported by the timer or by SSR. Failed import/WebGL
    // always leaves the native building buttons and real read model usable.
    void import("./city-engine").then(({ createCityEngine }) => {
      if (!alive) return;
      setStatus("loading");
      const receipt = readOnly ? null : takeReceipt(latestState.current);
      instance = createCityEngine(element, latestState.current, { selected: latestKey.current, award: receipt, onSelect: key => latestSelect.current(key), onFailure: () => { instance?.dispose(); engine.current = null; if (alive) setStatus("failed"); } });
      engine.current = instance; setAward(receipt); setStatus("ready");
    }).catch(() => { if (alive) setStatus("failed"); });
    return () => { alive = false; instance?.dispose(); engine.current = null; };
  }, [retry, readOnly]);
  useEffect(() => {
    const update = () => engine.current?.theme(night ?? (getComputedStyle(document.documentElement).colorScheme === "dark"));
    update(); const observer = new MutationObserver(update); observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-accent", "style"] });
    const media = matchMedia("(prefers-color-scheme: dark)"); media.addEventListener("change", update);
    return () => { observer.disconnect(); media.removeEventListener("change", update); };
  }, [night, status]);
  useEffect(() => { engine.current?.setInteraction(touch); }, [touch, status]);
  useEffect(() => { engine.current?.setLife(preferences.city_life); }, [preferences.city_life, status]);
  async function choose() {
    if (readOnly || saveLock.current || state.parts[selected] === PART_COUNT) return;
    saveLock.current = true; setPending(true); setError(false);
    try { const result = await saveTarget(selected); if (result.ok) router.refresh(); else setError(true); }
    catch { setError(true); }
    finally { saveLock.current = false; setPending(false); }
  }
  const count = state.parts[selected], total = CONSTRUCTION_KEYS.reduce((sum, key) => sum + state.parts[key], 0);
  const complete = total === PART_COUNT * CONSTRUCTION_KEYS.length;
  return <section className={styles.section} aria-labelledby="construction-title" dir={locale === "ar" ? "rtl" : "ltr"}>
    <header className={styles.header}><h2 id="construction-title">{t.title}</h2><span>{t.parts} <bdi dir="ltr">{total} / 72</bdi></span></header>
    <p className={styles.muted}>{t.hint}</p>
    <div className={styles.scene}><div ref={host} className={styles.host} dir="ltr" role="img" aria-label={t.title} />
      {status !== "ready" && <div className={styles.fallback} role="status"><p>{status === "loading" ? t.loading : t.unavailable}</p>{status === "failed" && <button className={styles.retry} onClick={() => { setStatus("loading"); setRetry(n => n + 1); }}>{t.retry}</button>}</div>}
    </div>
    <div className={styles.toolbar} role="group" aria-label={t.title}>
      <button disabled={status !== "ready"} aria-label={t.zoomIn} onClick={() => engine.current?.zoom(1)}>＋</button>
      <button disabled={status !== "ready"} aria-label={t.zoomOut} onClick={() => engine.current?.zoom(-1)}>−</button>
      <button disabled={status !== "ready"} onClick={() => engine.current?.rotate()}>{t.rotate}</button>
      <button disabled={status !== "ready"} onClick={() => engine.current?.reset()}>{t.reset}</button>
      <button disabled={status !== "ready"} aria-pressed={night === false} onClick={() => setNight(false)}>{t.day}</button>
      <button disabled={status !== "ready"} aria-pressed={night === true} onClick={() => setNight(true)}>{t.night}</button>
      <button disabled={status !== "ready"} aria-pressed={touch} onClick={() => setTouch(v => !v)}>{locale === "ar" ? "تدوير باللمس" : "Touch orbit"}</button>
    </div>
    <label className="choice"><input type="checkbox" checked={preferences.city_life} disabled={readOnly || preferenceStatus === "saving"} onChange={event => void change("city_life", event.target.checked)} />{locale === "ar" ? "سكان وحركة خفيفة (اختياري)" : "Light city life (optional)"}</label>
    {preferenceStatus === "failed" && <p role="status">{locale === "ar" ? "اختيار العرض لم يُحفظ. احفظه من الإعدادات عند الاتصال." : "Display choice was not saved. Save it in Settings when connected."}</p>}
    {award && <p className={styles.success} role="status">✓ {t.awarded}: {names[award.key]} · {t.labels[award.part - 1]}</p>}
    <div className={styles.list} role="group" aria-label={cityCopy[locale].buildings}>
      {CONSTRUCTION_KEYS.map(key => <button key={key} className={styles.building} aria-pressed={selected === key} aria-controls="construction-details" onClick={() => onSelect(key)}>
        <strong>{names[key]}</strong><span><bdi dir="ltr">{state.parts[key]} / 12</bdi> · {state.parts[key] === PART_COUNT ? t.complete : state.parts[key] === 0 ? t.empty : t.labels[state.parts[key] - 1]}</span>
      </button>)}
    </div>
    <div id="construction-details" className={styles.selection}>
      <div aria-live="polite"><h3>{names[selected]}</h3><p>{t.parts}: <bdi dir="ltr">{count} / 12</bdi></p>
        <div className={styles.track} role="progressbar" aria-label={names[selected]} aria-valuemin={0} aria-valuemax={12} aria-valuenow={count}><i style={{ width: `${count / 12 * 100}%` }} /></div>
        <p>{count === PART_COUNT ? t.complete : `${t.next}: ${t.labels[count]}`}</p>
      </div>
      {count < PART_COUNT && <Button disabled={readOnly || pending || state.target === selected} onClick={() => void choose()}>{pending ? t.saving : state.target === selected ? `✓ ${t.chosen}` : t.target}</Button>}
      {error && <p role="alert">{t.failed} <button className={styles.retry} disabled={pending} onClick={() => void choose()}>{t.retry}</button></p>}
      <p className={styles.muted}>{complete ? t.allComplete : !state.target ? t.choose : `${t.chosen}: ${names[state.target]}`}</p>
      <p className={styles.muted}>{t.frozen}</p><p className={styles.muted}>{t.rule}</p><p className={styles.muted}>{t.legacy}</p>
    </div>
    {!readOnly && <BuildingStoryCard key={selected} building={selected} locale={locale} timezone={timezone} />}
    {!readOnly && state.target === selected && <Link href="/app/focus">{locale === "ar" ? "ابدأ جلسة للمبنى ده" : "Start a session for this building"}</Link>}
    <h3 className={styles.muted} style={{ marginBlockStart: 18 }}>{t.activity}</h3>
    {state.activity.length ? <ol className={styles.activity}>{state.activity.map(a => <li key={a.sessionId}><span>{names[a.key]} · {t.labels[a.part - 1]}</span><time dateTime={a.at}>{new Intl.DateTimeFormat(latinDigits(locale), { dateStyle: "medium", timeZone: timezone }).format(new Date(a.at))}</time></li>)}</ol> : <p className={styles.muted}>{t.noActivity}</p>}
  </section>;
}
