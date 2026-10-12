"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import shell from "@/features/planning/liquid-navigation.module.css";
import styles from "./preview.module.css";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/features/i18n/locale-provider";
import { useTheme } from "@/features/theme/theme-provider";
import { DashboardExperience } from "@/features/dashboard/experience";
import { FocusDial } from "@/features/focus/timer";
import { ConstructionCity } from "@/features/city/construction-city";
import type { BuildingKey } from "@/features/city/domain";
import { taskPeriod } from "@/features/planning/task-context";
import { demoCity, demoDashboard, demoSubjects, demoTasks } from "./fixtures";
const tabs=["dashboard","tasks","focus","city","planner","progress","settings"] as const;
export function QAPreview(){
 const {locale,setLocale}=useLocale(),{theme,setTheme}=useTheme(),ar=locale==="ar";
 const [tab,setTab]=useState<(typeof tabs)[number]>("dashboard"),[selected,setSelected]=useState<BuildingKey>("focus_tower"),[openStudy,setOpenStudy]=useState(true);
 const labels=ar?{dashboard:"الرئيسية",tasks:"المواد والمهام",focus:"المؤقت",city:"المدينة",planner:"التخطيط والتقويم",progress:"التقدم",settings:"المظهر"}:{dashboard:"Dashboard",tasks:"Subjects and Tasks",focus:"Focus",city:"City",planner:"Planner and Calendar",progress:"Progress",settings:"Appearance"};
 const periods=ar?{today:"اليوم",overdue:"متأخرة",upcoming:"قادمة",completed:"مكتملة"}:{today:"Today",overdue:"Overdue",upcoming:"Upcoming",completed:"Completed"};
 function navigation(mobile = false) {
  return <nav className={mobile ? styles.mobileNavigation : shell.navigation} aria-label={ar?"واجهات تجريبية":"Demo interfaces"}>
   {tabs.map(key=><Button key={key} variant="ghost" className={mobile ? "" : shell.groupButton} aria-pressed={key===tab} onClick={()=>setTab(key)}>{labels[key]}</Button>)}
  </nav>;
 }
 return <div className="study-shell" dir={ar?"rtl":"ltr"}>
 <aside className={`study-sidebar ${shell.desktopSidebar}`}>
  <span className={shell.logo} dir="ltr">focusly<span>.</span></span>
  {navigation()}
 </aside>
 <div className={shell.content}>
  <header className={`study-topbar ${shell.topbar} ${styles.toolbar}`}>
   <p className={styles.notice}>{ar?"معاينة تجريبية — بيانات توضيحية، بدون حساب أو حفظ":"Demo preview — illustrative data, no account or saving"}</p>
   <div className={styles.controls}>
    <Button variant="secondary" onClick={()=>setLocale(ar?"en":"ar")}>{ar?"English":"العربية"}</Button>
    <Button variant="secondary" onClick={()=>setTheme(theme==="dark"?"light":"dark")}>{ar?"تبديل فاتح / داكن":"Switch Light / Dark"}</Button>
    <Link href="/login" className={styles.backLink}>{ar?"رجوع للدخول":"Back to sign-in"}</Link>
   </div>
  </header>
  {navigation(true)}
  {tab!=="dashboard" && <main id="main" className="study-main">

 {tab==="tasks"&&<Card><h1>{labels.tasks}</h1>{demoSubjects.map(s=><h2 key={s.id} dir="auto">{s.name}</h2>)}<ul className="mt-4 grid gap-3">{demoTasks.map(task=><li key={task.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4"><span className="min-w-0 break-words" dir="auto">{task.title}</span><span>{periods[taskPeriod(task,"2026-10-12","Africa/Cairo")]} · <bdi>{task.task_date}</bdi></span><input type="checkbox" disabled aria-label={ar?"إتمام المهمة معطل في المعاينة":"Completion disabled in preview"}/></li>)}</ul></Card>}
 {tab==="focus"&&<Card><h1>{ar?"عرض المؤقت الفعلي، بقيمة توضيحية ثابتة":"Actual timer dial, with a fixed illustrative value"}</h1><p>{ar?"لا يبدأ جلسة ولا يمرّ وقت أو تُمنح مكافآت هنا.":"No session starts, time runs or rewards are granted here."}</p><Button variant="secondary" onClick={()=>setOpenStudy(v=>!v)}>{openStudy?"Pomodoro":"Open Study"}</Button><FocusDial value={openStudy?"00:12:00":"12:30"} progress={openStudy?null:.5} status={ar?"تجريبي ثابت":"Static demo"} ariaLabel={ar?"مؤقت تجريبي":"Demo timer"}/></Card>}
 {tab==="city"&&<ConstructionCity readOnly state={demoCity} selected={selected} onSelect={setSelected} saveTarget={async()=>({ok:false})} locale={locale} timezone="Africa/Cairo"/>}
 {tab==="planner"&&<Card><h1>{labels.planner}</h1><p>{ar?"أسبوع تجريبي: السبت–الجمعة، بتوقيت القاهرة. ليس جدولًا محفوظًا.":"Illustrative Saturday–Friday week in Cairo timezone. This is not a saved schedule."}</p><div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">{[10,11,12,13,14,15,16].map(day=><section key={day} className="min-w-0 rounded-xl border p-3"><h2><bdi>{day} / 10</bdi></h2>{day===12&&<p dir="auto">رياضيات · <bdi>19:00–19:25</bdi></p>}</section>)}</div></Card>}
 {tab==="progress"&&<Card><h1>{ar?"أمثلة توضيحية للتقدم والإنجازات":"Illustrative progress and achievement examples"}</h1><p>{ar?"أرقام تجريبية، مش ناتجة عن جلسات محفوظة.":"Example values, not recorded sessions."}</p><p>Focus · <bdi>12 / 25</bdi></p><progress max={25} value={12} aria-label="Demo focus progress"/><p>{ar?"مثال: خطوة نحو الإنجاز التالي":"Example: approaching the next achievement"}</p><p>{ar?"إحصائيات توضيحية: ٣ جلسات — ٦٠ دقيقة":"Illustrative statistics: 3 sessions — 60 minutes"}</p></Card>}
 {tab==="settings"&&<Card><h1>{labels.settings}</h1><p>{ar?"تبديل اللغة والمظهر يخص المتصفح فقط؛ لا يوجد حفظ إعدادات حساب.":"Language/theme changes affect this browser only; no account settings are saved."}</p><p>{ar?"المظهر الحالي":"Current theme"}: <bdi>{theme}</bdi></p></Card>}
  </main>}
  {tab==="dashboard" && <div inert aria-label={ar?"واجهة فعلية ببيانات تجريبية؛ الروابط والأزرار معطلة":"Actual interface with demo data; links and buttons are disabled"}><DashboardExperience data={demoDashboard}/></div>}
 </div>
 </div>;
}