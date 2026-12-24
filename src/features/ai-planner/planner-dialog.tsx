"use client";
import { newId } from "@/lib/new-id";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { generateAiPlan, saveAiPlan } from "./actions";
import { PlannerRequestTimeout, runGenerationOnce } from "./generation-control";
import { hasWorkload, type FixedEvent, type GeneratedPlan, type PlannerInput } from "./model";
import { aiPlannerCopy } from "@/features/i18n/ai-planner";
import { useLocale } from "@/features/i18n/locale-provider";
import { AI_NOTICE } from "@/features/legal/content";
import { subjectLabel } from "@/features/i18n/phase2";
import { useCopy } from "@/features/i18n/use-copy";
import { arabicCount, minuteCount } from "@/features/i18n/plural";
import { dateAdd, formatDay, formatTime, toInstant, type Subject } from "@/features/planning/logic";
import styles from "./planner.module.css";

const keys = ["subjects", "fixed", "backlog", "time", "priorities", "review"] as const;
const prefs = ["morning", "afternoon", "evening", "flexible"] as const;
const stylesList = ["balanced", "light", "productive", "catchup"] as const;
type ErrorKey = "required" | "invalid" | "conflict" | "provider" | "busy" | "expired" | "unavailable" | "ai_off" | "limit_day" | "limit_minute" | "nofit" | "past" | "rule_past" | "rule_length" | "rule_capacity" | "rule_overlap" | "rule_unscheduled";

export default function PlannerDialog({ subjects, weekStart, zone, onClose }: {
  subjects: Subject[]; weekStart: string; zone: string; onClose: () => void;
}) {
  const { locale } = useLocale();
  const t = aiPlannerCopy[locale];
  const subjectCopy = useCopy();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const requestId = useRef(newId());
  const generationInFlight = useRef(false);
  const [step, setStep] = useState(0);
  const [input, setInput] = useState<PlannerInput>({ weekStart, zone, locale, workload: {}, backlog: "", exams: "",
    fixed: [], dailyMinutes: 120, preferred: "flexible", sessionMinutes: 45, daysOff: [], busyDays: [], prioritySubjects: [], style: "balanced" });
  const [plan, setPlan] = useState<GeneratedPlan | null>(null);
  const [busy, setBusy] = useState<"generate" | "save" | null>(null);
  const [error, setError] = useState<ErrorKey | null>(null);
  const [selectedDay, setSelectedDay] = useState(weekStart);
  const [adjustment, setAdjustment] = useState("");
  const [saved, setSaved] = useState(false);
  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => dateAdd(weekStart, i)), [weekStart]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    dialog.current?.showModal();
    return () => previous?.focus();
  }, []);
  const patch = (change: Partial<PlannerInput>) => { setInput(previous => ({ ...previous, ...change })); setError(null); };
  const toggle = (field: "daysOff" | "busyDays" | "prioritySubjects", value: string) =>
    patch({ [field]: input[field].includes(value) ? input[field].filter(x => x !== value) : [...input[field], value] });
  const field = (label: string | undefined, name: string, value: string, onChange: (value: string) => void, placeholder: string | undefined = "", rows = 3) =>
    <label className={styles.field}><span>{label}</span><textarea className="field" name={name} value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder} rows={rows} maxLength={2000} /></label>;
  /** One choice out of a few: the shared segmented group. */
  const pick = <T extends string | number>(label: string | undefined, options: readonly T[], value: T, text: (option: T) => string | undefined, choose: (option: T) => void) =>
    <fieldset><legend>{label}</legend><div className="lq-seg" data-seg=""><span className="lq-lens" data-lens="" aria-hidden="true" />
      {options.map(option => <button type="button" key={option} data-on={value === option ? "1" : "0"} aria-pressed={value === option} onClick={() => choose(option)}>{text(option)}</button>)}</div></fieldset>;
  const hours = (count: number) => locale === "ar" ? arabicCount(count, { one: "ساعة", two: "ساعتان", few: "ساعات", many: "ساعة" }) : `${count} ${t.hours}`;
  const counted = (count: number, label: string | undefined) => locale === "ar" ? `${label}: ${count}` : `${count} ${label}`;
  const shortDay = (day: string) => { const label = formatDay(day, locale, { weekday: "short" }); return locale === "ar" ? label.replace(/^ال/, "") : label; };
  function next() {
    if (!form.current?.reportValidity()) return;
    if (step === 1 && input.fixed.some(f => !f.title.trim() || !f.subjectId || !f.date || !f.start || !f.end ||
      !toInstant(f.date, f.start, zone) || !toInstant(f.date, f.end, zone) || f.end <= f.start)) {
      setError("invalid"); return;
    }
    setError(null); setStep(value => Math.min(5, value + 1));
  }
  async function generate(current?: GeneratedPlan, instruction?: string) {
    if (!hasWorkload(input)) { setError("required"); return; }
    if (busy || generationInFlight.current) return;
    setBusy("generate"); setError(null);
    try {
      const execution = await runGenerationOnce(generationInFlight,
        () => generateAiPlan({ ...input, locale }, current, instruction), 35000);
      if (!execution.started) return;
      const result = execution.result;
      if (result.ok) { setPlan(result.plan); requestId.current = newId(); setSelectedDay(result.plan.sessions[0]?.date ?? weekStart); setAdjustment(""); }
      else setError(result.error === "invalid" ? "invalid" : result.error);
    } catch (error) { setError(error instanceof PlannerRequestTimeout ? "provider" : "unavailable"); }
    finally { setBusy(null); }
  }
  async function save() {
    if (!plan || busy) return;
    setBusy("save"); setError(null);
    try {
      const result = await saveAiPlan({ ...input, locale }, plan, requestId.current);
      if (result.ok) setSaved(true);
      else setError(result.error);
    } catch { setError("unavailable"); }
    finally { setBusy(null); }
  }
  const updateFixed = (id: string, change: Partial<FixedEvent>) => patch({ fixed: input.fixed.map(f => f.id === id ? { ...f, ...change } : f) });
  const dayEntries = plan ? [
    ...input.fixed.filter(x => x.date === selectedDay).map(x => ({ id: x.id, subjectId: x.subjectId, title: x.title, start: x.start, end: x.end, fixed: true, backlog: false })),
    ...plan.sessions.filter(x => x.date === selectedDay).map(x => ({ id: x.id, subjectId: x.subjectId, title: x.title, start: x.start, end: x.end, fixed: false,
      backlog: plan.items.find(item => item.id === x.workItemId)?.isBacklog ?? false })),
  ].sort((a, b) => a.start.localeCompare(b.start)) : [];
  return <dialog ref={dialog} className={`lq-sheet ${styles.dialog}`} dir={locale === "ar" ? "rtl" : "ltr"} aria-labelledby="ai-planner-heading"
    onCancel={e => { e.preventDefault(); if (!busy) onClose(); }}>
    <div className={styles.header}><h2 id="ai-planner-heading">{saved ? t.saved : plan ? t.ready : `${t.step}\u00a0${step + 1}\u00a0${t.of}\u00a0${keys.length}: ${t[keys[step] ?? "review"]}`}</h2>
      <button type="button" className={`lq-b lq-i ${styles.close}`} onClick={onClose} disabled={!!busy} aria-label={t.close}>×</button></div>
    {!plan && !saved && <div className={styles.progress}><span className="lq-tube lq-flat" role="progressbar" aria-valuenow={step + 1} aria-valuemin={1} aria-valuemax={keys.length} aria-label={t.title}>
      <span style={{ inlineSize: `${Math.round((step + 1) / keys.length * 100)}%` }} /></span></div>}
    {saved ? <div className={styles.saved}><Link className="lq-b lq-p" href="/app/planner" onClick={onClose}>{t.viewPlanner}</Link>
      <button className="lq-b" type="button" onClick={onClose}>{t.close}</button></div> :
    <form ref={form} onSubmit={e => e.preventDefault()} className={styles.content}>
      <p className={styles.aiNotice}>{AI_NOTICE[locale]}</p>
      {!plan && step === 0 && <section className={styles.stack} aria-label={t.subjects}>
        {subjects.length === 0 ? <p>{t.noSubjects}</p> : subjects.map(subject => <div className={styles.subject} key={subject.id}>
          <strong><bdi>{subjectLabel(subjectCopy, subject.name)}</bdi></strong>
          {field(t.subjectPrompt, `subject-${subject.id}`, input.workload[subject.id] ?? "", value => patch({ workload: { ...input.workload, [subject.id]: value } }), t.subjectPlaceholder)}
        </div>)}
      </section>}
      {!plan && step === 1 && <section className={styles.stack} aria-label={t.fixed}><p>{t.fixedPrompt}</p><p className={styles.hint}>{t.fixedHelp}</p>
        {input.fixed.map(f => <div className={styles.fixedCard} key={f.id}>
          <div className={styles.two}><label className={styles.field}><span>{t.subject}</span><select className="field" value={f.subjectId} required onChange={e => updateFixed(f.id, { subjectId: e.target.value })}>
            <option value="">—</option>{subjects.map(s => <option key={s.id} value={s.id}>{subjectLabel(subjectCopy, s.name)}</option>)}</select></label>
            <label className={styles.field}><span>{t.eventTitle}</span><input className="field" value={f.title} required maxLength={200} onChange={e => updateFixed(f.id, { title: e.target.value })} /></label></div>
          <div className={styles.three}><label className={styles.field}><span>{t.date}</span><select className="field" value={f.date} onChange={e => updateFixed(f.id, { date: e.target.value })}>
            {week.map(day => <option key={day} value={day}>{formatDay(day, locale, { weekday: "short", month: "short", day: "numeric" })}</option>)}</select></label>
            <label className={styles.field}><span>{t.start}</span><input className="field" type="time" required value={f.start} onChange={e => updateFixed(f.id, { start: e.target.value })} /></label>
            <label className={styles.field}><span>{t.end}</span><input className="field" type="time" required value={f.end} onChange={e => updateFixed(f.id, { end: e.target.value })} /></label></div>
          <label className={styles.field}><span>{t.notes}</span><input className="field" value={f.notes} maxLength={1000} onChange={e => updateFixed(f.id, { notes: e.target.value })} /></label>
          <button type="button" className="lq-b lq-s" onClick={() => patch({ fixed: input.fixed.filter(x => x.id !== f.id) })}>{t.remove}</button>
        </div>)}
        <button type="button" className="lq-b" onClick={() => patch({ fixed: [...input.fixed, { id: newId(), subjectId: subjects[0]?.id ?? "", title: "", date: weekStart, start: "16:00", end: "17:00", notes: "" }] })} disabled={!subjects.length || input.fixed.length >= 20}>{t.addFixed}</button>
      </section>}
      {!plan && step === 2 && <section className={styles.stack} aria-label={t.backlog}>{field(t.backlogPrompt, "backlog", input.backlog, value => patch({ backlog: value }), t.backlogPlaceholder, 6)}</section>}
      {!plan && step === 3 && <section className={styles.stack} aria-label={t.time}>
        {pick(t.capacity, [60, 120, 180, 240], input.dailyMinutes, n => hours(n / 60), n => patch({ dailyMinutes: n }))}
        <label className={styles.inlineField}><span>{t.minutes}</span><input type="number" className="field" min="30" max="480" value={input.dailyMinutes} onChange={e => patch({ dailyMinutes: Number(e.target.value) })} required /></label>
        {pick(t.preferred, prefs, input.preferred, p => t[p], p => patch({ preferred: p }))}
        {pick(t.sessionLength, [25, 45, 60, 90] as const, input.sessionMinutes, n => `${n} ${t.minutes}`, n => patch({ sessionMinutes: n }))}
        {(["daysOff", "busyDays"] as const).map(key => <fieldset key={key}><legend>{t[key]}</legend><div className={styles.week}>{week.map(day => <button className={styles.chip} type="button" aria-pressed={input[key].includes(day)} key={day} onClick={() => toggle(key, day)}>{shortDay(day)}</button>)}</div></fieldset>)}
      </section>}
      {!plan && step === 4 && <section className={styles.stack} aria-label={t.priorities}>
        <fieldset><legend>{t.priorityPrompt}</legend><div className={styles.chips}>{subjects.map(s => <button className={styles.chip} type="button" aria-pressed={input.prioritySubjects.includes(s.id)} key={s.id} onClick={() => toggle("prioritySubjects", s.id)}><bdi>{subjectLabel(subjectCopy, s.name)}</bdi></button>)}</div></fieldset>
        {field(t.examPrompt, "exams", input.exams, value => patch({ exams: value }), t.examPlaceholder)}
        <fieldset><legend>{t.style}</legend><div className={styles.chips}>{stylesList.map(k => <button className={styles.chip} type="button" aria-pressed={input.style === k} key={k} onClick={() => patch({ style: k })}>{t[k]}</button>)}</div></fieldset>
      </section>}
      {!plan && step === 5 && <section className={styles.stack} aria-label={t.review}><h3>{t.summary}</h3>
        <div className={styles.reviewGrid}><span>{counted(Object.values(input.workload).filter(Boolean).length, t.subjectsCount)}</span><span>{counted(input.fixed.length, t.fixedCount)}</span>
          <span>{counted(input.daysOff.length, t.dayOffCount)}</span><span>{input.dailyMinutes} {t.minutes} {t.perDay}</span>
          {input.backlog.trim() && <span>{t.backlogStatus}</span>}</div>
        {keys.slice(0, 5).map((key, i) => <button type="button" className={styles.reviewRow} key={key} onClick={() => setStep(i)}><span>{t[key]}</span><span>{t.edit}</span></button>)}
      </section>}
      {plan && <section className={styles.preview} aria-label={t.ready}>
        <p className={styles.hint}>{plan.summary}</p>
        {plan.shortfall && <div className={styles.shortfall} role="note"><strong>{t.shortfall}</strong>
          <ul>{plan.shortfall.items.map((row, i) => <li key={i}><bdi>{row.title}</bdi> · <bdi>{minuteCount(row.minutes, locale)}</bdi></li>)}</ul></div>}
        <div className={`lq-seg ${styles.days}`} data-seg="" role="group" aria-label={t.date}><span className="lq-lens" data-lens="" aria-hidden="true" />
          {week.map(day => <button type="button" key={day} data-on={selectedDay === day ? "1" : "0"} aria-pressed={selectedDay === day} aria-label={formatDay(day, locale, { dateStyle: "full" })} onClick={() => setSelectedDay(day)}>{shortDay(day)}<b>{Number(day.slice(-2))}</b></button>)}</div>
        <div className={styles.timeline}>{dayEntries.length === 0 ? <p className={styles.hint}>{t.emptyDay}</p> : dayEntries.map(entry => <article className={styles.timelineRow} key={entry.id}>
          <bdi className={styles.timelineTime}>{formatTime(`2026-01-01T${entry.start}:00Z`, locale, "UTC")}</bdi><div><strong><bdi>{subjectLabel(subjectCopy, subjects.find(s => s.id === entry.subjectId)?.name ?? "")}</bdi></strong><p><bdi>{entry.title}</bdi></p>
            {(entry.fixed || entry.backlog) && <small>{entry.fixed ? t.fixedLabel : t.backlogLabel}</small>}</div></article>)}</div>
        <details className={styles.why}><summary>{t.why}</summary><ul>{plan.reasoning.map((reason, i) => <li key={i}>{reason}</li>)}</ul></details>
        {field(t.adjustPrompt, "adjustment", adjustment, setAdjustment, t.adjustPlaceholder, 2)}
        <div className={styles.previewActions}><button className="lq-b" type="button" disabled={!!busy || !adjustment.trim()} onClick={() => generate(plan, adjustment)}>{t.adjust}</button>
          <button className="lq-b" type="button" disabled={!!busy} onClick={() => { setPlan(null); setStep(5); }}>{t.summary}</button></div>
      </section>}
      {busy === "generate" && <p role="status" className={styles.loading}>{t.generating}</p>}
      {error && <p role="alert" className="form-error">{t[error]}</p>}
      <div className={styles.footer}>{plan ? <><button className="lq-b lq-p" type="button" disabled={!!busy} onClick={save}>{busy === "save" ? t.saving : t.save}</button>
          <button className="lq-b" type="button" disabled={!!busy} onClick={() => generate()}>{t.regenerate}</button></>
        : <>{step < 5 ? <button className="lq-b lq-p" type="button" onClick={next} disabled={!!busy}>{t.next}</button> : <button className="lq-b lq-p" type="button" onClick={() => generate()} disabled={!!busy || !subjects.length}>{t.generate}</button>}
          <button className="lq-b" type="button" onClick={() => setStep(s => Math.max(0, s - 1))} disabled={step === 0 || !!busy}>{t.back}</button></>}</div>
    </form>}
  </dialog>;
}
