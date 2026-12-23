"use client";
import { lazy, Suspense, useState } from "react";
import { useLocale } from "@/features/i18n/locale-provider";
import { aiPlannerCopy } from "@/features/i18n/ai-planner";
import type { Subject } from "@/features/planning/logic";
import styles from "./planner.module.css";

const PlannerDialog = lazy(() => import("./planner-dialog"));
/** `available` is computed on the server from the AI master switch (never a client-side env read). */
export function AiPlannerLauncher({ subjects, weekStart, zone, available }: { subjects: Subject[] | null; weekStart: string; zone: string; available: boolean }) {
  const [open, setOpen] = useState(false);
  const { locale } = useLocale();
  const copy = aiPlannerCopy[locale];
  return <>
    <button type="button" className="lq-b" onClick={() => available && setOpen(true)} aria-haspopup="dialog" aria-disabled={!available} aria-describedby={available ? undefined : "ai-planner-off"}>
      <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true"><path d="M12 3l2 6.500L21 12l-7 2.500L12 21l-2-6.500L3 12l7-2.500z" /></svg>
      {copy.short}
    </button>
    {!available && <small id="ai-planner-off" className={styles.off}>{copy.ai_off}</small>}
    {available && open && <Suspense fallback={null}><PlannerDialog subjects={(subjects ?? []).filter(x => !x.archived_at)} weekStart={weekStart} zone={zone} onClose={() => setOpen(false)} /></Suspense>}
  </>;
}
