"use client";

import { useState } from "react";
import { useAppRouter } from "@/components/shell/area";
import { Dialog } from "@/components/ui/dialog";
import { Notice } from "@/components/ui/notice";
import { aiPlannerCopy } from "@/features/i18n/ai-planner";
import { phase3 } from "@/features/i18n/phase3";
import { subjectLabel } from "@/features/i18n/phase2";
import { minuteCount } from "@/features/i18n/plural";
import { useCopy } from "@/features/i18n/use-copy";
import { dayInZone, formatDay, formatTime } from "@/features/planning/logic";
import { demoCopy } from "./copy";
import { useDemo } from "./provider";
import { acceptPlan } from "./rules";
import { localTitle, samplePlan, sampleSubjects } from "./samples";
import { updateDemo } from "./store";
import styles from "./demo.module.css";

/** One prepared week, in place of the AI planner: a draft that joins the planner only when it is accepted. */
export function DemoPlan() {
  const { state, at } = useDemo(), { lang, zone } = state, t = demoCopy[lang], subjects = useCopy(), router = useAppRouter();
  const [open, setOpen] = useState(false), [added, setAdded] = useState(false);
  const draft = state.plan === "draft", rows = open && draft ? samplePlan(at, zone, state.blocks).map(row => localTitle(row, lang)) : [];
  const accept = () => {
    updateDemo(now => acceptPlan(now, Date.now()));
    setOpen(false); setAdded(true);
    if (rows[0]) router.push(`/app/planner?date=${dayInZone(rows[0].starts_at, zone)}`);
  };
  return <>
    <button type="button" className="lq-b" aria-haspopup="dialog" onClick={() => { setAdded(false); setOpen(true); }}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2 6.500L21 12l-7 2.500L12 21l-2-6.500L3 12l7-2.500z" /></svg>
      {aiPlannerCopy[lang].short}
    </button>
    {added && <Notice><p>{t.planAdded}</p><button type="button" className="min-h-11 shrink-0 px-2 font-semibold" onClick={() => setAdded(false)} aria-label={phase3[lang].close}>×</button></Notice>}
    {open && <Dialog title={t.planTitle} closeLabel={phase3[lang].close} onClose={() => setOpen(false)}>
      <div className={styles.plan}>
        <p className={styles.prepared}>{t.prepared}</p>
        {draft ? <>
          <ul>{rows.map(row => <li key={row.id}>
            <span><b>{formatDay(dayInZone(row.starts_at, zone), lang, { weekday: "long" })}</b><bdi>{formatTime(row.starts_at, lang, zone)}</bdi></span>
            <span><b>{subjectLabel(subjects, sampleSubjects.find(subject => subject.id === row.subject_id)?.name ?? "")}</b>
              <small><bdi>{row.title}</bdi> · {minuteCount((Date.parse(row.ends_at) - Date.parse(row.starts_at)) / 60_000, lang)}</small></span>
          </li>)}</ul>
          <p>{t.planHint}</p>
          <div className={styles.actions}><button type="button" className="lq-b lq-p" onClick={accept}>{t.accept}</button><button type="button" className="lq-b" onClick={() => setOpen(false)}>{t.dismiss}</button></div>
        </> : <p>{t.planNone}</p>}
      </div>
    </Dialog>}
  </>;
}
