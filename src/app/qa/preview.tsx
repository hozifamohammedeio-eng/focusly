"use client";
import { useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Logo } from "@/components/brand/logo";
import shell from "@/features/planning/planner-navigation.module.css";
import styles from "./preview.module.css";
import { Card } from "@/components/ui/card";
import { useLocale } from "@/features/i18n/locale-provider";
import { useTheme } from "@/features/theme/theme-provider";
import { DashboardExperience } from "@/features/dashboard/experience";
import { FocusDial } from "@/features/focus/timer";
import { FocusTaskPicker } from "@/features/focus/task-picker";
import { ConstructionCity } from "@/features/city/construction-city";
import type { BuildingKey } from "@/features/city/domain";
import { taskPeriod } from "@/features/planning/task-context";
import { demoCity, demoDashboard, demoSubjects, demoTasks } from "./fixtures";
function PreviewHeading({ title, description }: { title: string; description?: string }) {
 return <header className={styles.heading}><h1 className={styles.title}>{title}</h1>{description && <p className={styles.description}>{description}</p>}</header>;
}
const pickerTasksFor=(ar:boolean)=>[...demoTasks,{...demoTasks[1]!,id:"demo-task-3",title:(ar?"حل مسائل الفيزياء":"Physics problem set")},{...demoTasks[1]!,id:"demo-task-4",title:(ar?"ملخص الكيمياء":"Chemistry summary"),status:"in_progress" as const},{...demoTasks[1]!,id:"demo-task-5",title:"Done today",status:"completed" as const}];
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
  <span className={shell.logo} dir="ltr"><Logo wordmark size={28} /></span>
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
  {tab!=="dashboard" && <main id="main" className={`study-main ${styles.page}`}>

 {tab==="tasks"&&<Card className={styles.card}><PreviewHeading title={labels.tasks}/>{demoSubjects.map(s=><h2 className={styles.sectionTitle} key={s.id} dir="auto">{s.name}</h2>)}<ul className={styles.taskList}>{demoTasks.map(task=><li key={task.id} className={styles.taskRow}><div className={styles.taskText}><strong dir="auto">{task.title}</strong><span className={styles.taskMeta}>{periods[taskPeriod(task,"2026-10-12","Africa/Cairo")]} · <bdi>{task.task_date}</bdi></span></div><input type="checkbox" disabled aria-label={ar?"إتمام المهمة معطل في المعاينة":"Completion disabled in preview"}/></li>)}</ul></Card>}
 {tab==="focus"&&<Card className={styles.card}><PreviewHeading title={labels.focus} description={ar?"عرض المؤقت الفعلي بقيمة ثابتة؛ لا تبدأ جلسة أو تُمنح مكافآت هنا.":"Actual timer with a fixed example; no session starts or rewards are granted here."}/><Button variant="secondary" onClick={()=>setOpenStudy(v=>!v)}>{openStudy?"Pomodoro":"Open Study"}</Button><FocusDial value={openStudy?"00:12:00":"12:30"} progress={openStudy?null:.5} status={ar?"تجريبي ثابت":"Static demo"} ariaLabel={ar?"مؤقت تجريبي":"Demo timer"}/></Card>}
 {tab==="focus"&&<Card className={styles.card}><PreviewHeading title={ar?"اختيار مهمة الجلسة":"Session task picker"} description={ar?"عرض ثابت من بيانات /qa: اليوم هو 12 أكتوبر؛ متأخرة وقادمة ومكتملة موجودة في البيانات ولا تظهر.":"Static /qa fixtures: today is 12 Oct; overdue, upcoming and completed tasks exist in the data and are not offered."}/><div className={styles.pickerDemo}>{([["tasks",pickerTasksFor(ar),""],["overdue-selected",pickerTasksFor(ar),"demo-task-0"],["none",demoTasks.filter(t=>t.task_date!=="2026-10-12"),""]] as const).map(([key,list,sel])=><div key={key} data-picker={key}><FocusTaskPicker tasks={list} today="2026-10-12" zone="Africa/Cairo" locale={locale==="ar"?"ar":"en"} value={sel} onChange={()=>{}} listSize={key==="none"?2:6} labels={{linked:ar?"المهمة المرتبطة":"Linked task",noTask:ar?"بدون مهمة":"No task",hint:ar?"مهام النهارده اللي لسه ما خلصتش. الجلسة مش بتكمّل المهمة لوحدها.":"Today's unfinished tasks. A session does not complete the task automatically.",empty:ar?"مفيش مهام النهارده. ضيف مهمة من صفحة المهام أو ابدأ من غير مهمة.":"No tasks for today. Add one from Tasks or start without a task."}}/></div>)}</div></Card>}
 {tab==="city"&&<ConstructionCity readOnly state={demoCity} selected={selected} onSelect={setSelected} saveTarget={async()=>({ok:false})} locale={locale} timezone="Africa/Cairo"/>}
 {tab==="planner"&&<Card className={styles.card}><PreviewHeading title={labels.planner} description={ar?"أسبوع تجريبي: السبت–الجمعة، بتوقيت القاهرة. ليس جدولًا محفوظًا.":"Illustrative Saturday–Friday week in Cairo timezone. This is not a saved schedule."}/><div className={styles.week}>{[10,11,12,13,14,15,16].map(day=><section key={day} className={styles.day}><h2 className={styles.sectionTitle}><bdi>{day} / 10</bdi></h2>{day===12&&<p dir="auto">رياضيات · <bdi>19:00–19:25</bdi></p>}</section>)}</div></Card>}
 {tab==="progress"&&<Card className={styles.card}><PreviewHeading title={labels.progress} description={ar?"أرقام تجريبية للتقدم والإنجازات، مش ناتجة عن جلسات محفوظة.":"Illustrative progress and achievements, not recorded sessions."}/><p>Focus · <bdi>12 / 25</bdi></p><progress max={25} value={12} aria-label="Demo focus progress"/><p>{ar?"مثال: خطوة نحو الإنجاز التالي":"Example: approaching the next achievement"}</p><p>{ar?"إحصائيات توضيحية: 3 جلسات — 60 دقيقة":"Illustrative statistics: 3 sessions — 60 minutes"}</p></Card>}
 {tab==="settings"&&<Card className={styles.card}><PreviewHeading title={labels.settings} description={ar?"تبديل اللغة والمظهر يخص المتصفح فقط؛ لا يوجد حفظ إعدادات حساب.":"Language/theme changes affect this browser only; no account settings are saved."}/><p>{ar?"المظهر الحالي":"Current theme"}: <bdi>{theme}</bdi></p></Card>}
  </main>}
  {tab==="dashboard" && <div inert aria-label={ar?"واجهة فعلية ببيانات تجريبية؛ الروابط والأزرار معطلة":"Actual interface with demo data; links and buttons are disabled"}><DashboardExperience data={demoDashboard}/></div>}
 </div>
 </div>;
}