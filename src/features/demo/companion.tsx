"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import { AppLink as Link } from "@/components/shell/area";
import { Icon } from "@/components/shell/icons";
import { suggestedTasks } from "@/features/planning/task-context";
import { dateAdd } from "@/features/planning/logic";
import styles from "@/features/study-companion/companion.module.css";
import { companionCopy } from "@/features/study-companion/copy";
import { newId } from "@/lib/new-id";
import { demoCopy } from "./copy";
import { useDemo } from "./provider";
import { changeDemo } from "./rules";
import { updateDemo } from "./store";
import own from "./demo.module.css";

type Ask = "remind" | "next" | "exam";
type Line = { ask: Ask; task?: string | undefined };

/** The study companion with three ready requests and ready answers: no text box, and no AI behind it. */
export function DemoCompanion() {
  const { state, progress, tasks } = useDemo(), t = demoCopy[state.lang], c = companionCopy[state.lang];
  const [open, setOpen] = useState(false), [lines, setLines] = useState<Line[]>([]);
  const panel = useRef<HTMLElement>(null), opener = useRef<HTMLButtonElement>(null), log = useRef<HTMLDivElement>(null);
  const close = useCallback(() => { setOpen(false); requestAnimationFrame(() => opener.current?.focus()); }, []);
  useEffect(() => { if (open) panel.current?.querySelector<HTMLElement>("[data-ask]")?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => { if (log.current) log.current.scrollTop = log.current.scrollHeight; }, [lines]);
  const keys = (event: KeyboardEvent) => {
    if (event.key === "Escape") { close(); return; }
    if (event.key !== "Tab") return;
    const all = [...panel.current!.querySelectorAll<HTMLElement>("a, button:not(:disabled)")], first = all[0], last = all.at(-1);
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
  };
  const say = (ask: Ask) => {
    if (ask === "remind") {
      const form = new FormData();
      for (const [key, value] of Object.entries({ entity: "tasks", action: "save", title: t.reminderTitle, notes: "", subject_id: "demo-chemistry", date: dateAdd(progress.today, 1), time: "18:00", priority: "medium" })) form.set(key, value);
      updateDemo(now => changeDemo(now, form, Date.now(), newId).state);
    }
    // A used request leaves the list: keep the keyboard inside the panel.
    if (ask === "remind") panel.current?.querySelector<HTMLElement>("[data-ask]:nth-of-type(2)")?.focus({ preventScroll: true });
    setLines(all => [...all, { ask, task: ask === "next" ? suggestedTasks(tasks, progress.today, state.zone)[0]?.id : undefined }]);
  };
  const left = (["remind", "next", "exam"] as const).filter(ask => ask !== "remind" || !lines.some(line => line.ask === "remind"));

  if (!open) return <div className={styles.host}><button ref={opener} type="button" className={`lq-glass ${styles.bubble}`} data-liquid-face="" aria-label={c.open} aria-haspopup="dialog" onClick={() => setOpen(true)} /></div>;
  return <div className={styles.host} data-open="">
    <div className={styles.scrim} onClick={close} aria-hidden="true" />
    <section ref={panel} className={`lq-sheet ${styles.panel}`} role="dialog" aria-modal="true" aria-labelledby="demo-companion" data-companion-panel="" onKeyDown={keys}>
      <button type="button" className={`lq-b lq-i ${styles.close}`} onClick={close} aria-label={c.close}><Icon name="down" size={18} /></button>
      <header className={styles.header}>
        <div className={styles.face} data-liquid-face="" />
        <strong id="demo-companion">{state.lang === "ar" ? "رفيق الدراسة" : "Study companion"}</strong><span>{t.chatHint}</span>
      </header>
      <div ref={log} className={styles.messages} role="log" aria-live="polite" aria-relevant="additions">
        {lines.map((line, index) => {
          const task = tasks.find(row => row.id === line.task);
          return <div key={index} className={own.exchange}>
            <div className={`${styles.message} ${styles.student}`}><p>{t.asks[line.ask]}</p></div>
            <div className={styles.message}>
              <p>{line.ask === "remind" ? t.remindReply : line.ask === "exam" ? t.examReply : task ? t.nextReply(task.title) : t.nextNone}</p>
              {line.ask === "remind" && <><div className={styles.actionCard}><Icon name="tasks" size={22} /><span><strong>{t.reminderTitle}</strong><small>{t.tomorrow}</small></span></div>
                <div className={styles.links}><Link className="lq-b lq-s" href={`/app/tasks?date=${dateAdd(progress.today, 1)}`} onClick={close}>{c.openTask}</Link></div></>}
              {task && <div className={styles.links}><Link className="lq-b lq-s" href={`/app/focus?task=${task.id}`} onClick={close}>{c.startFocus}</Link></div>}
            </div>
          </div>;
        })}
      </div>
      <div className={own.asks} role="group" aria-label={t.chatHint}>{left.map(ask => <button key={ask} type="button" className="lq-b lq-s" data-ask="" onClick={() => say(ask)}>{t.asks[ask]}</button>)}</div>
      <p className={styles.aiNotice}>{t.prepared}</p>
    </section>
  </div>;
}
