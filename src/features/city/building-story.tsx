"use client";
import { useRef, useState } from "react";
import { constructionCopy } from "./construction";
import type { BuildingKey } from "./domain";
import { getBuildingStory } from "./building-story-actions";
import type { BuildingStory } from "./building-story-model";
import { latinDigits } from "@/lib/format/latin";
export function BuildingStoryCard({ building, locale, timezone }: { building: BuildingKey; locale: "ar" | "en"; timezone: string }) {
 const ar=locale==="ar";
 const [story,setStory]=useState<BuildingStory|null>(null),[status,setStatus]=useState<"idle"|"loading"|"ready"|"failed">("idle");
 const busy=useRef(false);
 async function load(){if(busy.current)return;busy.current=true;setStatus("loading");try{const result=await getBuildingStory(building);setStory(result);setStatus(result?"ready":"failed");}catch{setStatus("failed");}finally{busy.current=false;}}
 const number=(n:number)=>new Intl.NumberFormat(latinDigits(locale)).format(n);
 return <details className="study-reflection rounded-2xl border p-4" onToggle={event=>{if(event.currentTarget.open)void load();}}>
 <summary>{ar?"قصة المبنى":"Building story"}</summary>
 {status==="loading"&&<p role="status">{ar?"جارٍ قراءة المساهمات المحفوظة…":"Reading saved contributions…"}</p>}
 {status==="failed"&&<p role="status">{ar?"تفاصيل المساهمات غير متاحة الآن.":"Contribution details are unavailable right now."}<button type="button" onClick={()=>void load()}>{ar?"حاول مرة أخرى":"Retry"}</button></p>}
 {story&&<div className="mt-3 grid gap-3">
 {!story.historyComplete&&<p>{ar?"تفاصيل المساهمات السابقة غير متاحة. التقدم المعروف محفوظ؛ الأرقام التالية تخص المساهمات المسجلة فقط.":"Previous contribution details are unavailable. Known progress is preserved; these totals cover recorded contributions only."}</p>}
 <p>{ar?"جلسات مسجلة":"Recorded sessions"}: <bdi>{number(story.recordedSessions)}</bdi> · {ar?"وقت مسجل (دقيقة)":"Recorded time (minutes)"}: <bdi>{number(Math.floor(story.recordedSeconds/60))}</bdi></p>
 {story.firstRecordedAt&&<p>{ar?"أول مساهمة مسجلة":"First recorded contribution"}: <bdi>{new Intl.DateTimeFormat(latinDigits(locale),{dateStyle:"medium",timeZone:timezone}).format(new Date(story.firstRecordedAt))}</bdi></p>}
 {story.completedAt&&<p>{ar?"اكتمل البناء":"Construction completed"}: <bdi>{new Intl.DateTimeFormat(latinDigits(locale),{dateStyle:"medium"}).format(new Date(story.completedAt))}</bdi></p>}
 <ol className="grid gap-3">{story.contributions.map(c=><li key={c.session_id} className="min-w-0 break-words rounded-xl border p-3"><strong>{constructionCopy[locale].labels[c.part-1]}</strong><p dir="auto">{c.task_title??(ar?"جلسة بدون مهمة مسجلة":"No task recorded")}</p><p dir="auto">{c.subject_name??(ar?"دراسة عامة":"General study")}</p><p><bdi>{number(Math.floor(c.duration_seconds/60))}</bdi> {ar?"دقيقة":"min"}</p></li>)}</ol>
 </div>}
 </details>;
}