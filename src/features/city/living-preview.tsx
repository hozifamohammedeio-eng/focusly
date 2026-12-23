"use client";
import { useEffect, useRef, useState } from "react";
import type { FocusSession } from "../focus/logic";
import { useLocale } from "../i18n/locale-provider";
import { cityCopy } from "../i18n/city";
import { constructionCopy, type ConstructionState } from "./construction";
import { useCityPreferences } from "./use-city-preferences";
import { useConstruction } from "./use-construction";
import { livingPreview } from "./living-preview-model";
import type { BuildingKey } from "./domain";
import type { createPreviewEngine } from "./preview-engine";
function MiniBuilding({ building, count, fraction }: { building: BuildingKey; count: number; fraction: number }) {
  const {locale} = useLocale();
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
  return <div ref={host} style={{ height: 220, maxWidth: "100%", overflow: "hidden" }} role="img" aria-label={cityCopy[locale].names[building]}>{failed && <p>{locale === "ar" ? "العرض ثلاثي الأبعاد غير متاح؛ التقدم المحفوظ:" : "3D unavailable; saved progress:"} <bdi>{count} / 12</bdi></p>}</div>;
}
export function LivingCityPreview({ initial, session, elapsed }: { initial: ConstructionState | null; session: FocusSession | null; elapsed: number }) {
  const state = useConstruction(initial), { locale } = useLocale(), ar = locale === "ar";
  const { value, status, change } = useCityPreferences();
  const [reduced, setReduced] = useState(true);
  useEffect(() => { const media = matchMedia("(prefers-reduced-motion: reduce)"); const update = () => setReduced(media.matches); const timer = setTimeout(update, 0); media.addEventListener("change", update); return () => { clearTimeout(timer); media.removeEventListener("change", update); }; }, []);
  const hidden = !value.city_preview, still = !value.city_preview_motion;
  const key = state?.active?.sessionId === session?.id ? state?.active?.key : state?.activity.find(a => a.sessionId === session?.id)?.key ?? (state?.recent?.sessionId === session?.id ? state?.recent?.key : null);
  if (!state || !session) return null;
  if (!key) return state.pending === session.id ? <p role="status">{ar ? "بانتظار تأكيد الحفظ" : "Waiting for save confirmation"}</p> : null;
  const preview = livingPreview(state, key, session, elapsed), t = constructionCopy[locale];
  const text = preview.phase === "waiting" ? ar ? "بانتظار تأكيد الحفظ" : "Waiting for save confirmation" : preview.phase === "saved" ? t.awarded : preview.phase === "ineligible" ? ar ? "لم تستوفِ هذه الجلسة شروط جزء البناء." : "This session did not meet the part requirements." : preview.phase === "none" ? ar ? "الأجزاء المحفوظة لم تتغير." : "Saved parts are unchanged." : ar ? "معاينة مؤقتة للجزء القادم، وليست تقدّمًا محفوظًا." : "Temporary next-part preview; not saved progress.";
  return <aside className="study-reflection w-full max-w-md rounded-2xl border p-4 text-start" dir={ar ? "rtl" : "ltr"}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h3>{cityCopy[locale].names[key]}</h3><button className="min-h-11 px-3" type="button" disabled={status === "saving"} onClick={() => void change("city_preview", hidden)} aria-expanded={!hidden}>{hidden ? ar ? "إظهار المعاينة" : "Show preview" : ar ? "إخفاء المعاينة" : "Hide preview"}</button></div>
    {!hidden && <><MiniBuilding key={key} building={key} count={preview.saved} fraction={still || reduced ? 0 : preview.fraction} /><p>{t.parts}: <bdi dir="ltr">{preview.saved} / 12</bdi></p><p>{preview.next ? t.labels[preview.next - 1] : t.complete}</p><p role="status">{text}</p>
    {preview.open && ["active", "paused"].includes(preview.phase) && <p>{ar ? "بعد دقيقة من الدراسة تصبح مؤهلًا لجزء واحد عند إنهاء الجلسة واعتمادها. لا توجد نسبة اكتمال للجلسة المفتوحة." : "After one study minute, one part is eligible when you finish and it is approved. Open Study has no completion percentage."}</p>}
    <label className="choice min-h-11"><input type="checkbox" checked={still} disabled={status === "saving"} onChange={e => void change("city_preview_motion", !e.target.checked)} />{ar ? "معاينة ثابتة" : "Static preview"}</label></>}
    {status === "failed" && <p role="status">{ar ? "اختيار العرض محلي فقط ولم يُحفظ. احفظه من الإعدادات عند عودة الاتصال." : "Display choice is local only; it was not saved. Save it in Settings when connected."}</p>}
  </aside>;
}
