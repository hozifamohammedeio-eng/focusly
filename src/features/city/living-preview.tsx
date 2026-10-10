"use client";
import { useEffect, useRef, useState } from "react";
import type { FocusSession } from "../focus/logic";
import { useLocale } from "../i18n/locale-provider";
import { cityCopy } from "../i18n/city";
import { constructionCopy, type ConstructionState } from "./construction";
import { useConstruction } from "./use-construction";
import { livingPreview } from "./living-preview-model";
import type { BuildingKey } from "./domain";
import type { createPreviewEngine } from "./preview-engine";
function MiniBuilding({ building, count, fraction }: { building: BuildingKey; count: number; fraction: number }) {
  const host = useRef<HTMLDivElement>(null), engine = useRef<ReturnType<typeof createPreviewEngine> | null>(null);
  const latest = useRef({ count, fraction });
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    const node = host.current;
    const fail = () => { engine.current?.dispose(); engine.current = null; if (active) setFailed(true); };
    node?.addEventListener("preview-unavailable", fail);
    void import("./preview-engine").then(({ createPreviewEngine }) => {
      if (!active || !node) return;
      try { engine.current = createPreviewEngine(node, building); engine.current.update(latest.current.count, latest.current.fraction); } catch { fail(); }
    }).catch(fail);
    return () => { active = false; node?.removeEventListener("preview-unavailable", fail); engine.current?.dispose(); engine.current = null; };
  }, [building]);
  useEffect(() => { latest.current = { count, fraction }; try { engine.current?.update(count, fraction); } catch { engine.current?.dispose(); engine.current = null; } }, [count, fraction]);
  return <div ref={host} style={{ height: 220, maxWidth: "100%", overflow: "hidden" }} role="img" aria-label={cityCopy.en.names[building]}>{failed && <p>3D — {count} / 12</p>}</div>;
}
export function LivingCityPreview({ initial, session, elapsed }: { initial: ConstructionState | null; session: FocusSession | null; elapsed: number }) {
  const state = useConstruction(initial), { locale } = useLocale(), ar = locale === "ar";
  const [hidden, setHidden] = useState(false), [still, setStill] = useState(false);
  const key = state?.active?.sessionId === session?.id ? state?.active?.key : state?.activity.find(a => a.sessionId === session?.id)?.key;
  if (!state || !session) return null;
  if (!key) return state.pending === session.id ? <p role="status">{ar ? "بانتظار تأكيد الحفظ" : "Waiting for save confirmation"}</p> : null;
  const preview = livingPreview(state, key, session, elapsed), t = constructionCopy[locale];
  const text = preview.phase === "waiting" ? ar ? "بانتظار تأكيد الحفظ" : "Waiting for save confirmation" : preview.phase === "saved" ? t.awarded : preview.phase === "ineligible" ? ar ? "الجلسة دي لم تستوفِ شروط جزء البناء." : "This session did not meet the part requirements." : preview.phase === "none" ? ar ? "الأجزاء المحفوظة لم تتغير." : "Saved parts are unchanged." : ar ? "معاينة مؤقتة للجزء القادم؛ مش تقدم محفوظ." : "Temporary next-part preview; not saved progress.";
  return <aside className="study-reflection w-full max-w-md rounded-2xl border p-4 text-start" dir={ar ? "rtl" : "ltr"}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3>{cityCopy[locale].names[key]}</h3><button type="button" onClick={() => setHidden(v => !v)} aria-expanded={!hidden}>{hidden ? ar ? "إظهار المعاينة" : "Show preview" : ar ? "إخفاء المعاينة" : "Hide preview"}</button></div>
    {!hidden && <><MiniBuilding key={key} building={key} count={preview.saved} fraction={still ? 0 : preview.fraction} /><p>{t.parts}: <bdi dir="ltr">{preview.saved} / 12</bdi></p><p>{preview.next ? t.labels[preview.next - 1] : t.complete}</p><p role="status">{text}</p>
    {preview.open && ["active", "paused"].includes(preview.phase) && <p>{ar ? "بعد دقيقة مذاكرة، تبقى مؤهل لجزء واحد عند إنهاء الجلسة واعتمادها. مفيش نسبة اكتمال لجلسة مفتوحة." : "After one study minute, one part is eligible when you finish and it is approved. Open Study has no completion percentage."}</p>}
    <label className="choice"><input type="checkbox" checked={still} onChange={e => setStill(e.target.checked)} />{ar ? "معاينة ثابتة" : "Static preview"}</label></>}
  </aside>;
}
