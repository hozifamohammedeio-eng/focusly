"use client";

import { newId } from "@/lib/new-id";
import { useEffect, useRef, useState, useTransition, type FormEvent } from "react";
import Link from "next/link";
import { announceStudyChange } from "@/features/planning/live-context";
import { useRouter } from "next/navigation";
import { usePathname } from "next/navigation";
import { useLocale } from "@/features/i18n/locale-provider";
import { AI_NOTICE } from "@/features/legal/content";
import { Button } from "@/components/ui/button";
import { agentMessage, chooseAgentCandidate, confirmAgentCalls, type AgentOutcome } from "./agent-actions";
import { applyDayPlan, proposeDayPlan, saveCompanionName,
  suggestStudyNow, upcomingStudyReminders } from "./actions";
import { Icon } from "@/components/shell/icons";
import { textDirection, withoutIsolates } from "@/lib/format/bidi";
import { dayInZone } from "@/features/planning/logic";
import { friendlyDay, friendlyText, friendlyTime } from "./friendly";
import { setMood } from "@/features/liquid/state";
import { changeLabels, companionCopy } from "./copy";
import { validCompanionName, type DayPlan } from "./model";
import { COMPANION_TASK_COMPLETED_EVENT, type CompanionState } from "./state";
import type { AgentRef } from "./tools/resolve";
import type { AgentCard, AgentChoice } from "./tools/execute";
import type { AgentCall } from "./tools/registry";
import type { AgentMemory, AgentPage } from "./tools/memory";
import { companionTone } from "./tone";
import styles from "./companion.module.css";

type Message = { role: "student" | "companion"; text: string; taskId?: string | null; card?: AgentCard };
/** Our own words decide the side a message starts from, not the title at its beginning. */
const withoutTitles = (text: string) => text.replace(/\u2068[^\u2069]*\u2069/gu, "");
const keep = (items: Message[]) => items.slice(-12);
const pageFromPath = (path: string): AgentPage => {
  const part = path.split("/")[2];
  return (["tasks", "subjects", "planner", "calendar", "schedule", "focus", "statistics", "settings", "profile",
    "challenges", "achievements", "city"] as string[]).includes(part ?? "") ? part as AgentPage : part ? "other" : "home";
};

export default function CompanionPanel({ name, greeting, onClose, onNamed, selection, zone, ambient = "happy" }: {
  ambient?: CompanionState;
  name: string | null; greeting: string | null; onClose: () => void; onNamed: (name: string) => void;
  selection: { id: string; title: string; day: string } | null;
  zone: string;
}) {
  const { locale } = useLocale();
  const router = useRouter();
  const page = pageFromPath(usePathname());
  const t = companionCopy[locale];
  const [displayName, setDisplayName] = useState(name);
  const [nameInput, setNameInput] = useState("");
  const [draft, setDraft] = useState("");
  const [available, setAvailable] = useState(90);
  const [planMode, setPlanMode] = useState(false);
  const [plan, setPlan] = useState<DayPlan | null>(null);
  const [agentPending, setAgentPending] = useState<Extract<AgentOutcome, { ok: true }>["pending"]>();
  const [memory, setMemory] = useState<AgentRef | null>(null);
  const [sessionMemory, setSessionMemory] = useState<AgentMemory>({});
  const [agentChoice, setAgentChoice] = useState<{ call: AgentCall; requestId: string; options: AgentChoice[] }>();
  const [offerNotification, setOfferNotification] = useState(false);
  const [upcoming, setUpcoming] = useState<{ id: string; title: string; remindAt: string }[]>([]);
  const [messages, setMessages] = useState<Message[]>(() => [{ role: "companion", text: name ? greeting ?? t.greetingEmpty : t.setup }]);
  const [pending, start] = useTransition();
  const inFlight = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  // A companion request in flight always wins; otherwise the host-provided ambient face (focus, celebrate, sleepy, happy).
  const state: CompanionState = pending ? "thinking" : ambient;
  useEffect(() => setMood(state), [state]);
  // The page behind the panel cannot be reached while it is open; notices still can.
  useEffect(() => {
    const host = panelRef.current?.parentElement;
    const behind = [...(host?.parentElement?.children ?? [])].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== host && el.id !== "focusly-notices" && !el.inert);
    behind.forEach(el => { el.inert = true; });
    return () => behind.forEach(el => { el.inert = false; });
  }, []);

  useEffect(() => { (displayName ? inputRef.current : nameRef.current)?.focus(); }, [displayName]);
  useEffect(() => { endRef.current?.scrollIntoView({ block: "nearest" }); }, [messages, planMode, plan, agentPending, agentChoice, offerNotification]);
  useEffect(() => {
    if (!selection) return;
    const timer = window.setTimeout(() => {
      const ref: AgentRef = { kind: "block", id: selection.id, title: selection.title };
      setMemory(ref);
      setSessionMemory(previous => ({ ...previous, refs: { ...previous.refs, block: ref }, lastDay: selection.day }));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [selection]);
  useEffect(() => {
    const onEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onEscape);
    return () => window.removeEventListener("keydown", onEscape);
  }, [onClose]);
  useEffect(() => {
    let active = true;
    void upcomingStudyReminders().then(result => { if (active && result.ok) setUpcoming(result.value); });
    return () => { active = false; };
  }, []);

  const say = (text: string, taskId?: string | null, card?: AgentCard) =>
    setMessages(previous => keep([...previous, { role: "companion", text, ...(taskId ? { taskId } : {}), ...(card ? { card } : {}) }]));
  const error = (code: string) => say(code === "busy" ? t.busy : t.tryAgain);

  async function setName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!validCompanionName(nameInput)) { say(t.invalidName); return; }
    start(async () => {
      const result = await saveCompanionName(nameInput);
      if (!result.ok) { error(result.error); return; }
      setDisplayName(result.value.name);
      onNamed(result.value.name);
      say(t.named(result.value.name));
    });
  }

  function quickStudy() {
    if (pending) return;
    setPlan(null); setAgentPending(undefined); setPlanMode(false);
    start(async () => {
      const result = await suggestStudyNow(locale);
      if (!result.ok) { error(result.error); return; }
      say(result.value.message, result.value.taskId);
    });
  }

  function generateDayPlan() {
    if (pending) return;
    start(async () => {
      const result = await proposeDayPlan(locale, available);
      if (!result.ok) { error(result.error); return; }
      setPlan(result.value.plan); setPlanMode(false); setAgentPending(undefined);
      say(result.value.message);
    });
  }

  function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const text = draft.trim();
    if (!text || pending || inFlight.current) return;
    inFlight.current = true;
    const recent = messages.slice(-4).map(item => ({ role: item.role, text: withoutIsolates(item.text).slice(0, 500) }));
    setMessages(previous => keep([...previous, { role: "student", text }]));
    setDraft(""); setPlan(null); setAgentPending(undefined); setAgentChoice(undefined); setPlanMode(false);
    start(async () => {
      try {
        const result = await agentMessage(text, locale, recent, memory, newId(), { page, memory: sessionMemory });
        showAgentResult(result);
        if (!result.ok) setDraft(text);
      }
      catch { setDraft(text); say(t.tryAgain); }
      finally { inFlight.current = false; }
    });
  }

  function showAgentResult(result: AgentOutcome) {
    say(result.text, null, result.ok ? result.card : undefined);
    if (result.memory) setSessionMemory(result.memory);
    if (!result.ok) return;
    if (result.ref) setMemory(result.ref);
    if (result.pending) setAgentPending(result.pending);
    if (result.choice) setAgentChoice(result.choice);
    if (result.companionSettingChanged) window.dispatchEvent(new Event("focusly-companion-settings"));
    if (result.companionName) { setDisplayName(result.companionName); onNamed(result.companionName); }
    if (result.reminderCreated && typeof Notification !== "undefined" && Notification.permission === "default") setOfferNotification(true);
    if (result.reminderCreated) void upcomingStudyReminders().then(next => { if (next.ok) setUpcoming(next.value); });
    if (result.taskCompleted) window.dispatchEvent(new Event(COMPANION_TASK_COMPLETED_EVENT)); // same event the Tasks view sends: the avatar celebrates
    if (result.changed) { announceStudyChange(true); router.refresh(); }
  }

  function confirmAgent() {
    if (!agentPending || pending || inFlight.current) return;
    inFlight.current = true;
    const proposal = agentPending;
    setAgentPending(undefined);
    start(async () => {
      try { showAgentResult(await confirmAgentCalls(proposal.calls, locale, memory, proposal.requestId, { page, memory: sessionMemory })); }
      catch { setAgentPending(proposal); say(t.tryAgain); }
      finally { inFlight.current = false; }
    });
  }

  function chooseAgent(ref: AgentRef) {
    if (!agentChoice || pending || inFlight.current) return;
    inFlight.current = true;
    const choice = agentChoice;
    setAgentChoice(undefined);
    start(async () => {
      try { showAgentResult(await chooseAgentCandidate(choice.call, ref, locale, choice.requestId, { page, memory: sessionMemory })); }
      catch { setAgentChoice(choice); say(t.tryAgain); }
      finally { inFlight.current = false; }
    });
  }

  function quickMessage(text: string) {
    setDraft(text);
    inputRef.current?.focus();
  }

  function apply() {
    if (!plan || pending) return;
    start(async () => {
      const result = await applyDayPlan(plan);
      if (!result.ok) { say(result.error === "conflict" ? t.planConflict : t.tryAgain); return; }
      setPlan(null); say(t.planSaved); announceStudyChange(true); router.refresh();
    });
  }

  const title = displayName ?? (locale === "ar" ? "رفيق الدراسة" : "Study companion");
  const dates = locale === "ar" ? "ar-EG-u-nu-latn" : "en-US";
  const today = dayInZone(new Date().toISOString(), zone);
  const shown = (text: string) => friendlyText(text, locale, today);
  const day = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) ? friendlyDay(value, locale, today) : value;
  const time = (value: string) => /^\d{2}:\d{2}$/.test(value) ? friendlyTime(value, locale) : value;
  const clock = (iso: string, timeZone: string) => new Intl.DateTimeFormat(dates, { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(iso));

  return <>
    <div className={styles.scrim} onClick={onClose} aria-hidden="true" />
    <section ref={panelRef} className={`lq-sheet ${styles.panel}`} role="dialog" aria-modal="true" aria-label={title} data-companion-panel="">
    <button type="button" className={`lq-b lq-i ${styles.close}`} onClick={onClose} aria-label={t.close}><Icon name="down" size={18} /></button>
    <header className={styles.header}>
      <div className={styles.face} data-liquid-face="" />
      <strong dir="auto">{title}</strong>
      <span role="status">{t.mood[state]}</span>
    </header>
    <div className={styles.messages} role="log" aria-live="polite" aria-relevant="additions" tabIndex={0} aria-label={title}>
      {messages.map((message, index) => { const text = message.role === "student" ? message.text : shown(message.text); return <div key={index} className={`${styles.message} ${message.role === "student" ? styles.student : ""}`} dir={message.role === "student" ? "auto" : textDirection(withoutTitles(text)) ?? "auto"}>
        {text.length > 240 ? <><p>{text.slice(0, 180)}…</p><details><summary>{locale === "ar" ? "التفاصيل" : "Details"}</summary><p className="whitespace-pre-wrap">{text}</p></details></> : <p className="whitespace-pre-wrap">{text}</p>}
        {message.card && <div className={styles.actionCard} aria-label={message.card.title}>
          <Icon name={message.card.kind === "task" ? "tasks" : message.card.kind === "reminder" ? "schedule" : "subjects"} size={22} />
          <span><strong dir="auto">{message.card.title}</strong><small>{shown(message.card.detail)}</small></span>
        </div>}
        {message.taskId && <div className={styles.links}>
          <Link className="lq-b lq-s" href={`/app/focus?task=${message.taskId}`} onClick={onClose}>{t.startFocus}</Link>
          <Link className="lq-b lq-s" href="/app/tasks" onClick={onClose}>{t.openTask}</Link>
        </div>}
      </div>; })}
      {pending && <p className={styles.working}><span className={styles.workingDot} />{companionTone.working(locale)}</p>}
      {displayName && planMode && <div className={styles.card}>
        <label className={styles.minutes}>{t.available}<input type="number" min={25} max={240} step={5} value={available}
          onChange={event => setAvailable(Number(event.target.value))} className="field" /></label>
        <Button type="button" onClick={generateDayPlan} disabled={pending || available < 25 || available > 240}>{t.planDay}</Button>
      </div>}
      {plan && <div className={styles.card} role="group" aria-label={t.proposed}>
        <h2>{t.proposed}</h2>
        {plan.blocks.map(block => <div className={styles.planRow} key={block.startsAt}>
          <time dateTime={block.startsAt}>{clock(block.startsAt, plan.zone)}</time>
          <span><bdi>{block.title}</bdi></span>
          <small><bdi>{Math.round((Date.parse(block.endsAt) - Date.parse(block.startsAt)) / 60_000)}</bdi> {locale === "ar" ? "د" : "min"}</small>
        </div>)}
        <div className={styles.cardActions}><Button type="button" onClick={apply} disabled={pending}>{t.applyPlan}</Button>
          <Button type="button" variant="secondary" onClick={() => setPlan(null)}>{t.cancel}</Button></div>
      </div>}
      {agentPending && <div className={styles.card} role="group" aria-label={t.confirm}>
        <h2 dir="auto">{agentPending.calls[0]?.args.title ?? agentPending.calls[0]?.args.query ??
          (locale === "ar" ? "مراجعة التغيير" : "Review this change")}</h2>
        <ul>{agentPending.calls.map((call, index) => <li key={index}>
          {changeLabels[call.tool] && <span className={styles.changeKind}>{changeLabels[call.tool]![locale === "ar" ? 1 : 0]}: </span>}
          <bdi>{call.args.title ?? (call.args.query === "it" ? memory?.title : call.args.query) ?? t.proposed}</bdi>
          {call.args.subject && call.args.subject !== "it" && <> · <bdi>{call.args.subject}</bdi></>}
          {call.args.day && <> · <bdi>{day(call.args.day)}</bdi></>}{call.args.time && <> · <bdi>{time(call.args.time)}</bdi></>}
          {call.args.duration && <> · <bdi>{call.args.duration}</bdi> {locale === "ar" ? "دقيقة" : "minutes"}</>}
        </li>)}</ul>
        <div className={styles.cardActions}><Button type="button" onClick={confirmAgent} disabled={pending}>{t.confirm}</Button>
          <Button type="button" variant="secondary" onClick={() => setAgentPending(undefined)}>{t.cancel}</Button></div>
      </div>}
      {agentChoice && <div className={styles.card} role="group" aria-label={companionTone.clarify(locale)}>
        <h2>{companionTone.clarify(locale)}</h2>
        <div className={styles.cardActions}>{agentChoice.options.map(option => <button key={option.ref.id} type="button" className="lq-b lq-s" disabled={pending}
          onClick={() => chooseAgent(option.ref)}>{shown(option.label)}</button>)}</div>
      </div>}
      {offerNotification && <div className={styles.card}>
        <p>{t.notificationsAsk}</p><div className={styles.cardActions}>
          <Button type="button" onClick={() => { setOfferNotification(false); void Notification.requestPermission(); }}>{t.notificationsEnable}</Button>
          <Button type="button" variant="secondary" onClick={() => setOfferNotification(false)}>{t.notificationsLater}</Button>
        </div>
      </div>}
      <div ref={endRef} />
    </div>
    {!displayName ? <form className={styles.inputRow} onSubmit={event => void setName(event)}>
      <label className="sr-only" htmlFor="companion-name">{t.nameLabel}</label>
      <input ref={nameRef} id="companion-name" className="field" value={nameInput} onChange={event => setNameInput(event.target.value)}
        placeholder={t.namePlaceholder} maxLength={40} disabled={pending} dir={nameInput ? "auto" : undefined} />
      <Button type="submit" disabled={pending || !validCompanionName(nameInput)}>{t.saveName}</Button>
    </form> : <>
      {upcoming.length > 0 && <details className={styles.upcoming}>
        <summary>{locale === "ar" ? "التذكيرات القادمة" : "Upcoming reminders"}</summary>
        <ul>{upcoming.map(item => <li key={item.id}><bdi>{item.title}</bdi> · {new Intl.DateTimeFormat(dates, { dateStyle: "short", timeStyle: "short", timeZone: zone }).format(new Date(item.remindAt))}</li>)}</ul>
      </details>}
      {!agentPending && !agentChoice && !plan && <div className={styles.quick}>
        <button type="button" className="lq-b lq-s" onClick={quickStudy} disabled={pending}>{t.studyNow}</button>
        <button type="button" className="lq-b lq-s" onClick={() => { setPlanMode(true); setPlan(null); setAgentPending(undefined); }} disabled={pending}>{t.planDay}</button>
        <button type="button" className="lq-b lq-s" onClick={() => quickMessage(page === "tasks" ? locale === "ar" ? "اعرض مهام اليوم" : "My tasks today"
          : locale === "ar" ? "اعرض جدول الغد" : "What do I have tomorrow?")} disabled={pending}>
          {page === "tasks" ? locale === "ar" ? "مهام اليوم" : "Today's tasks" : locale === "ar" ? "غدًا" : "Tomorrow"}</button>
        <button type="button" className="lq-b lq-s" onClick={() => { say(t.reminderPrompt); inputRef.current?.focus(); }} disabled={pending}>{t.remind}</button>
        <button type="button" className="lq-b lq-s" disabled={pending} onClick={() => { setMemory(null); setSessionMemory({}); setAgentPending(undefined); setAgentChoice(undefined); setMessages([{ role: "companion", text: locale === "ar" ? "مُسح سياق المحادثة المؤقت. تأتي المهام الحالية من التطبيق." : "Temporary conversation context cleared. Current tasks come from the app." }]); }}>
          {locale === "ar" ? "مسح سياق المحادثة" : "Clear conversation context"}</button>
      </div>}
      <form className={styles.inputRow} onSubmit={send}>
        <label className="sr-only" htmlFor="companion-message">{t.placeholder}</label>
        <textarea ref={inputRef} id="companion-message" className="field" value={draft} onChange={event => {
          setDraft(event.target.value);
          event.target.style.height = "auto";
          event.target.style.height = `${Math.min(event.target.scrollHeight, 120)}px`;
        }} onKeyDown={event => { if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
          event.preventDefault(); event.currentTarget.form?.requestSubmit();
        } }} placeholder={locale === "ar" ? "اكتب ما تريد إنجازه…" : "Ask me anything about your study day…"}
          maxLength={500} rows={1} disabled={pending} dir={draft ? "auto" : undefined} />
        <button type="submit" className={`lq-b lq-p lq-i ${styles.send}`} disabled={pending || !draft.trim()} aria-label={t.send}><Icon name="send" size={20} /></button>
      </form>
      <p className={styles.aiNotice}>{AI_NOTICE[locale]}</p>
    </>}
  </section></>;
}
