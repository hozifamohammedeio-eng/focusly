"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useLocale } from "@/features/i18n/locale-provider";
import { announceStudyChange } from "@/features/planning/live-context";
import { saveReflection, sessionReflection } from "./actions";
import { reflectionCopy, reviewItems, type Assessment, type Reflection } from "./model";

export function ReflectionEditor({ sessionId, open = false }: { sessionId: string; open?: boolean }) {
  const { locale } = useLocale(); const t = reflectionCopy[locale];
  const [note, setNote] = useState(""); const [assessment, setAssessment] = useState<Assessment>(null);
  const [state, setState] = useState<"loading" | "ready" | "saving" | "saved" | "failed" | "offline" | "unavailable">("loading");
  const busy = useRef(false);
  useEffect(() => {
    let active = true;
    void sessionReflection(sessionId).then(row => {
      if (!active) return;
      if (row === null) { setState("unavailable"); return; }
      setNote(row.note); setAssessment(row.assessment); setState("ready");
    });
    return () => { active = false; };
  }, [sessionId]);
  async function save(remove = false) {
    if (busy.current) return;
    if (!navigator.onLine) { setState("offline"); return; }
    busy.current = true; setState("saving");
    try {
      const ok = await saveReflection(sessionId, note, assessment, remove);
      setState(ok ? "saved" : "failed");
      if (ok) { if (remove) { setNote(""); setAssessment(null); } announceStudyChange(); }
    } catch { setState("failed"); } finally { busy.current = false; }
  }
  return <details open={open} className="study-reflection mt-5 rounded-2xl border p-4">
    <summary className="cursor-pointer font-semibold">{t.title}</summary><p className="muted mt-3 text-sm">{t.optional}</p>
    {state === "unavailable" ? <p role="status">{t.unavailable}</p> : <fieldset disabled={state === "loading" || state === "saving"} className="mt-3 grid gap-3">
      <label className="grid gap-2">{t.note}<textarea className="field" dir="auto" rows={3} maxLength={1200} value={note} onChange={event => { setNote(event.target.value); setState("ready"); }} /></label>
      <label className="grid gap-2">{t.assessment}<select className="field" value={assessment ?? ""} onChange={event => { setAssessment(event.target.value ? event.target.value as Assessment : null); setState("ready"); }}>
        <option value="">{t.none}</option>{(["understood", "practice", "revisit"] as const).map(value => <option key={value} value={value}>{t[value]}</option>)}
      </select></label><div className="flex flex-wrap gap-3"><Button type="button" onClick={() => void save()}>{t.save}</Button>
        <Button type="button" variant="ghost" onClick={() => void save(true)}>{t.remove}</Button></div>
    </fieldset>}
    {["saving", "saved", "failed", "offline"].includes(state) && <p className="mt-3" role="status">{t[state as "saving" | "saved" | "failed" | "offline"]}</p>}
  </details>;
}

export function ResumeNote({ rows, taskId, subjectId }: { rows: Reflection[] | null; taskId: string | null; subjectId: string | null }) {
  const { locale } = useLocale(); const t = reflectionCopy[locale];
  const row = rows?.filter(item => item.note && (taskId ? item.taskId === taskId : subjectId ? item.subjectId === subjectId && item.taskId === null : false))
    .sort((a, b) => (b.endedAt ?? "").localeCompare(a.endedAt ?? ""))[0];
  return row ? <section className="study-reflection mt-4 rounded-2xl border p-4"><h2 className="font-semibold">{t.latest}</h2>
    <p dir="auto" className="mt-2 whitespace-pre-wrap break-words">{row.note}</p><ReflectionEditor key={row.sessionId} sessionId={row.sessionId} /></section> : null;
}

export function ReviewList({ rows }: { rows: Reflection[] | null }) {
  const { locale } = useLocale(); const t = reflectionCopy[locale];
  const review = rows ? reviewItems(rows) : null;
  return <section className="surface study-reflection mt-5 rounded-2xl border p-5"><h2 className="text-lg font-semibold">{t.review}</h2><p className="muted mt-2 text-sm">{t.reviewHint}</p>
    {!review ? <p role="status">{t.unavailable}</p> : !review.length ? <p>{t.empty}</p> : <ul className="mt-4 grid gap-4">{review.map(row => <li key={row.sessionId} className="min-w-0 border-b pb-3">
      <p dir="auto" className="break-words font-semibold">{row.title ?? t.untitled}</p><p>{row.assessment ? t[row.assessment] : ""}</p>
      {row.note && <p dir="auto" className="whitespace-pre-wrap break-words">{row.note}</p>}
      {row.taskCompleted && <p className="muted text-sm">{locale === "ar" ? "المهمة مكتملة. المراجعة تبدأ جلسة للمادة بدون إعادة فتح المهمة." : "The task is complete. Review starts a subject session without reopening the task."}</p>}
      <Link className="mt-2 inline-block underline" href={row.taskId && !row.taskCompleted ? `/app/focus?task=${row.taskId}` : row.subjectId ? `/app/focus?subject=${row.subjectId}` : "/app/focus"}>{t.start}</Link>
      <ReflectionEditor key={row.sessionId} sessionId={row.sessionId} />
    </li>)}</ul>}
  </section>;
}
