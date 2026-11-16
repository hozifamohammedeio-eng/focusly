"use client";
import { useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useLab } from "./lab-shell";
import { Card, Icon } from "./primitives";
import { copy } from "./copy";
import { filterTasks, hrefFor, labels, subjects, tasks, type Section } from "./model";
import s from "./design-lab.module.css";
import { latinDigits } from "@/lib/format/latin";

function Frame({section,description,children}:{section:Section;description:string;children:ReactNode}) {
 const {locale,state,setState}=useLab(),t=copy[locale];
 return <><header className={s.pageHeading}><p className={s.eyebrow}>{locale==="ar"?"مساحة تجريبية مستقلة":"YOUR PERSONAL STUDY SPACE · PREVIEW"}</p><h1>{labels[locale][section]}</h1><p>{description}</p></header>
 {state==="loading"?<div role="status"><p>{t.loadingText}</p><div className={s.metrics} aria-hidden="true">{[1,2,3].map(v=><div key={v} className={s.skeleton}/>)}</div></div>:state==="empty"?<Card className={s.empty}><Icon name="subjects"/><h2>{t.emptyTitle}</h2><p>{t.emptyNote}</p><button className={s.primary} onClick={()=>setState("populated")}>{t.restore}</button></Card>:children}</>;
}

export function SectionView({section}:{section:Section}) {
 switch(section){case "tasks":return <TasksView/>;case "subjects":return <SubjectsView/>;case "focus":return <FocusView/>;case "progress":return <ProgressView/>;case "planner":return <PlannerView/>;case "calendar":return <CalendarView/>;case "settings":return <SettingsView/>;case "city":return <DeferredCity/>;}
}

function TasksView() {
 const {locale,completed,toggleTask}=useLab(),ar=locale==="ar";
 const [filter,setFilter]=useState("all"),[query,setQuery]=useState("");
 const [selected,setSelected]=useState<string>("integration");
 const dialog=useRef<HTMLDialogElement>(null);
 const rows=filterTasks(completed,filter,query,locale), detail=tasks.find(t=>t.id===selected)!;
 return <Frame section="tasks" description={ar?"خفّف الزحمة. خطوة واضحة، وبعدها اللي بعدها.":"Clear the noise. One intentional step, then the next."}>
  <Card className={s.taskPanel}><div className={s.taskToolbar}><div className={s.segmented} role="group" aria-label={ar?"تصفية المهام":"Filter tasks"}>{[["all",ar?"الكل":"All"],["open",ar?"المتبقية":"To do"],["done",ar?"المكتملة":"Completed"]].map(([key,label])=><button key={key} aria-pressed={filter===key} onClick={()=>setFilter(key!)}>{label}<span className={s.filterCount} aria-hidden="true">{new Intl.NumberFormat(latinDigits(locale)).format(key==="all"?tasks.length:key==="done"?completed.length:tasks.length-completed.length)}</span></button>)}</div><label className={s.searchLabel}>{ar?"ابحث في المهام":"Search tasks"}<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={ar?"عنوان المهمة…":"Task title…"}/></label></div>
  <p className={s.note} role="status">{new Intl.NumberFormat(latinDigits(locale)).format(rows.length)} {ar?"مهام تجريبية معروضة":"sample tasks shown"}</p>
  <ul className={s.taskRows}>{rows.map(task=><li key={task.id} data-complete={completed.includes(task.id)}><label className={s.taskCheck}><input type="checkbox" checked={completed.includes(task.id)} onChange={()=>toggleTask(task.id)} aria-label={`${ar?"إكمال":"Complete"}: ${task[locale]}`}/></label><div><button className={s.taskTitle} onClick={()=>{setSelected(task.id);dialog.current?.showModal();}}>{task[locale]}</button><div className={s.taskMeta}><span className={s.subjectLabel}>{subjects.find(v=>v.id===task.subject)![locale]}</span><span>{new Intl.NumberFormat(latinDigits(locale)).format(task.minutes)} {ar?"دقيقة":"min"}</span><span>{task.period==="today"?(ar?"اليوم":"Today"):(ar?"غدًا":"Tomorrow")}</span></div></div>{task.priority&&<span className={s.badge}>{ar?"أولوية":"Priority"}</span>}</li>)}</ul>
  {!rows.length&&<div className={s.empty}><h2>{ar?"لا توجد نتائج":"No matching tasks"}</h2><p>{ar?"جرّب كلمة أخرى أو غيّر التصفية.":"Try another search or change the filter."}</p><button onClick={()=>{setQuery("");setFilter("all");}}>{ar?"مسح التصفية":"Clear filters"}</button></div>}
  </Card>
  <dialog ref={dialog} className={s.dialog} aria-labelledby="lab-task-title" aria-describedby="lab-task-description"><div className={s.dialogBody}><p className={s.eyebrow}>{ar?"تفاصيل تجريبية":"SAMPLE TASK DETAILS"}</p><h2 id="lab-task-title">{detail[locale]}</h2><p id="lab-task-description">{ar?"قسّم المذاكرة إلى خطوة صغيرة، ثم راجع ما فهمته. هذه تفاصيل توضيحية فقط.":"Keep the study session small, then review what you understood. These are illustrative details only."}</p><p className={s.note}>{new Intl.NumberFormat(latinDigits(locale)).format(detail.minutes)} {ar?"دقيقة مقترحة":"suggested minutes"}</p><button autoFocus onClick={()=>dialog.current?.close()}>{ar?"إغلاق":"Close"}</button></div></dialog>
 </Frame>;
}

function SubjectsView() {
 const {locale}=useLab(),ar=locale==="ar",n=(v:number)=>new Intl.NumberFormat(latinDigits(locale)).format(v);
 return <Frame section="subjects" description={ar?"الصورة الكبيرة، بدون ضغط. كل فصل يضيف لفهمك.":"See the bigger picture, without the pressure. Every chapter builds understanding."}>
 <div className={s.subjectGrid}>{subjects.map((subject,i)=><Card key={subject.id} className={s.subjectCard}><div className={s.subjectTop}><span className={s.subjectNumber}>{n(i+1).padStart(2,ar?"0":"0")}</span><Icon name="subjects"/></div><h2>{subject[locale]}</h2><p className={s.note}>{ar?subject.arTopic:subject.enTopic}</p><div className={s.subjectPercent}>{n(Math.round(subject.done/subject.total*100))}<small>%</small></div><progress value={subject.done} max={subject.total} aria-label={subject[locale]}/><p className={s.note}>{n(subject.done)} / {n(subject.total)} {ar?"فصول مكتملة · بيانات تجريبية":"chapters complete · sample data"}</p><details className={s.details}><summary>{ar?"الخطوة المقترحة":"Suggested next step"}</summary><p>{ar?"راجع ملخص الفصل، ثم حل تدريبًا قصيرًا.":"Review the chapter summary, then try a short practice exercise."}</p><Link className={s.inlineLink} href={hrefFor("tasks")}>{ar?"اذهب إلى المهام التجريبية":"Explore sample tasks"}</Link></details></Card>)}</div>
 </Frame>;
}

function FocusView() {
 const {locale,elapsed,running,toggleTimer,resetTimer}=useLab(),ar=locale==="ar";
 const seconds=1500-elapsed, clock=`${String(Math.floor(seconds/60)).padStart(2,"0")}:${String(seconds%60).padStart(2,"0")}`;
 return <Frame section="focus" description={ar?"مساحة هادئة لشيء واحد فقط. مؤقت محلي للتصميم، منفصل تمامًا عن جلسات فوكسلي.":"A quiet space for one thing. A local design timer, entirely separate from Focusly sessions."}>
  <div className={s.focusGrid}><Card className={s.focusCard}><span className={s.badge}>{ar?"مؤقت تجريبي · بدون حفظ أو مكافآت":"Demo timer · no saving or rewards"}</span><h2>{ar?"تدريبات التكامل":"Integration practice"}</h2><p className={s.note}>{ar?"جلسة مقترحة: 25 دقيقة":"Suggested session: 25 minutes"}</p><div className={s.timerFace}><svg viewBox="0 0 200 200" aria-hidden="true"><circle className={s.timerTrack} cx="100" cy="100" r="90"/><circle className={s.timerArc} cx="100" cy="100" r="90" pathLength="100" strokeDasharray="100" strokeDashoffset={elapsed/1500*100}/></svg><div><span className={s.timerDigits} dir="ltr" role="timer" aria-label={ar?"الوقت المتبقي":"Time remaining"}>{clock}</span><small>{seconds===0?(ar?"اكتملت المعاينة":"Preview complete"):running?(ar?"ركّز بهدوء":"Take your time"):elapsed?(ar?"متوقف مؤقتًا":"Paused"):(ar?"جاهز لما تكون جاهز":"Ready when you are")}</small></div></div><div className={s.timerButtons}><button className={s.primary} onClick={toggleTimer}>{running?(ar?"إيقاف مؤقت":"Pause"):elapsed&&seconds>0?(ar?"استئناف":"Resume"):(ar?"ابدأ المعاينة":"Start preview")}</button><button onClick={resetTimer}>{ar?"إعادة ضبط":"Reset"}</button></div><p role="status" className={s.note}>{running?(ar?"المعاينة تعمل، وتستمر عند التنقل داخل المختبر.":"Preview running; it continues while you explore the lab."):(ar?"هذه الحالة محلية فقط وتُمسح عند إعادة تحميل الصفحة.":"Local-only state resets when the page reloads.")}</p></Card>
  <div className={s.focusAside}><Card><p className={s.eyebrow}>{ar?"قبل البداية":"BEFORE YOU BEGIN"}</p><h2>{ar?"خلّي هدفك بسيط":"Keep your intention small"}</h2><ul className={s.checklist}><li>{ar?"افتح صفحة التمارين.":"Open your practice sheet."}</li><li>{ar?"ابعد المشتتات.":"Put distractions aside."}</li><li>{ar?"اختار مسألة واحدة تبدأ بها.":"Choose one problem to begin."}</li></ul></Card><Card><h2>{ar?"مش كل دقيقة لازم تكون مثالية":"Not every minute has to be perfect"}</h2><p className={s.note}>{ar?"وقت الراحة جزء من المذاكرة، مش خروج عنها.":"Rest is part of studying, not a detour from it."}</p></Card></div></div>
 </Frame>;
}

function ProgressView() {
 const {locale,completed}=useLab(),ar=locale==="ar";
 return <Frame section="progress" description={ar?"لاحظ خطواتك الصغيرة. الأرقام هنا للتجربة، وليست نتائج حسابك.":"Notice the small steps. These numbers illustrate the design, not your account."}>
 <div className={s.metrics}>{[[ar?"تركيز الأسبوع":"Weekly focus",ar?"4 س و30 د":"4h 30m"],[ar?"جلسات تجريبية":"Sample sessions",ar?"12":"12"],[ar?"مهام النموذج المكتملة":"Completed fixture tasks",new Intl.NumberFormat(latinDigits(locale)).format(completed.length)]].map(([label,value])=><Card key={label}><p className={s.caption}>{label}</p><div className={s.metric}>{value}</div></Card>)}</div>
 <div className={s.bento}><Card><h2>{ar?"الوقت حسب المادة":"Time by subject"}</h2><p className={s.note}>{ar?"توزيع متوازن على أسبوع تجريبي":"A balanced sample week"}</p><div className={s.breakdown}>{subjects.map((v,i)=><div key={v.id}><div><strong>{v[locale]}</strong><span>{[120,90,60][i]} {ar?"دقيقة":"min"}</span></div><progress aria-label={v[locale]} max={120} value={[120,90,60][i]}/></div>)}</div></Card><Card><p className={s.eyebrow}>{ar?"محطات صغيرة":"SMALL MILESTONES"}</p><h2>{ar?"الاستمرارية تستحق التقدير":"Consistency deserves recognition"}</h2><ol className={s.milestones}><li><span aria-hidden="true">✓</span><div><strong>{ar?"أول أسبوع منتظم":"First steady week"}</strong><p className={s.note}>{ar?"مثال مكتمل · خمسة أيام مذاكرة":"Completed example · five study days"}</p></div></li><li><span aria-hidden="true">○</span><div><strong>{ar?"خطوة نحو عشر جلسات":"Toward ten focused sessions"}</strong><p className={s.note}>{ar?"مثال قيد التقدم · 7 من 10":"In-progress example · 7 of 10"}</p></div></li></ol><p className={s.note}>{ar?"تصور أفق المساهمات مؤجل لمرحلة لاحقة.":"Contribution Skyline is reserved for a later milestone."}</p></Card></div>
 </Frame>;
}

function PlannerView() {
 const {locale}=useLab(),ar=locale==="ar",t=copy[locale];
 return <Frame section="planner" description={ar?"تصور أولي لأسبوعك من السبت للجمعة. للعرض فقط، بدون إنشاء مواعيد.":"An early Saturday–Friday week concept. Read-only, with no scheduling writes."}><Card><div className={s.sectionHead}><h2>{ar?"10–16 أكتوبر · أسبوع تجريبي":"10–16 October · Sample week"}</h2><span className={s.badge}>{ar?"تصور أولي":"Early concept"}</span></div><div className={s.plannerGrid}>{t.dayNames.map((day,i)=><section key={day} className={s.plannerDay}><h3>{day}</h3><small>{new Intl.NumberFormat(latinDigits(locale)).format(10+i)}</small>{i===2||i===4?<div className={s.planBlock}><bdi>18:00</bdi><strong>{i===2?t.math:t.science}</strong><small>{ar?"25 دقيقة · تجريبي":"25 min · sample"}</small></div>:<p className={s.note}>{ar?"مساحة للراحة":"Room to rest"}</p>}</section>)}</div></Card></Frame>;
}

function CalendarView() {
 const {locale}=useLab(),ar=locale==="ar",[day,setDay]=useState(12);
 return <Frame section="calendar" description={ar?"نظرة شهرية أولية. اختر يومًا لاستعراض بيانات توضيحية فقط.":"An early month view. Select a day to explore illustrative entries only."}><div className={s.bento}><Card><h2>{ar?"أكتوبر 2026":"October 2026"}</h2><div className={s.calendarGrid} role="group" aria-label={ar?"أيام أكتوبر التجريبية":"Sample October days"}>{copy[locale].dayNames.map(v=><small key={v}>{v}</small>)}{Array.from({length:5},(_,i)=><span key={`blank${i}`} aria-hidden="true"/>)}{Array.from({length:31},(_,i)=><button key={i} aria-pressed={day===i+1} aria-label={`${ar?"أكتوبر":"October"} ${i+1}`} onClick={()=>setDay(i+1)}>{new Intl.NumberFormat(latinDigits(locale)).format(i+1)}</button>)}</div></Card><Card><span className={s.eyebrow}>{ar?"اليوم المختار":"SELECTED DAY"}</span><h2>{new Intl.NumberFormat(latinDigits(locale)).format(day)} {ar?"أكتوبر":"October"}</h2><p className={s.note} role="status">{day===12?(ar?"18:00 · تدريبات التكامل · إدخال تجريبي":"18:00 · Integration practice · sample entry"):(ar?"لا توجد إدخالات تجريبية لهذا اليوم.":"No sample entries for this day.")}</p><p className={s.note}>{ar?"تغيير اليوم لا يغير بيانات أو مواعيد حقيقية.":"Changing the selection does not change real schedules or data."}</p></Card></div></Frame>;
}

function SettingsView() {
 const {locale,setLocale,theme,setTheme}=useLab(),ar=locale==="ar";
 return <Frame section="settings" description={ar?"إعدادات هذه المعاينة فقط. لا تؤثر على مظهر التطبيق الحقيقي أو إعدادات حسابك.":"These controls belong only to this preview. Your real app and account settings are untouched."}><Card className={s.labSettings}><label>{ar?"اللغة":"Language"}<select value={locale} onChange={e=>setLocale(e.target.value as "ar"|"en")}><option value="en">English</option><option value="ar">العربية</option></select></label><label>{ar?"المظهر":"Appearance"}<select value={theme} onChange={e=>setTheme(e.target.value as "light"|"dark")}><option value="light">{ar?"فاتح":"Light"}</option><option value="dark">{ar?"داكن":"Dark"}</option></select></label><p className={s.note}>{ar?"تستمر اختياراتك أثناء التنقل داخل المختبر، وتُمسح عند إعادة التحميل.":"Your choices remain during lab navigation and reset on reload."}</p></Card></Frame>;
}

function DeferredCity() {
 const {locale}=useLab(),ar=locale==="ar";
 return <Frame section="city" description={ar?"المدينة الحقيقية محفوظة كما هي. لا يتم تحميل محرك الرسوم أو بيانات الحساب هنا.":"The real City is preserved. No rendering engine or account data is loaded here."}><Card className={s.empty}><span className={s.badge}>{ar?"مؤجلة عمدًا":"Intentionally deferred"}</span><h2>{ar?"مكان مدينتك في التجربة القادمة":"A place for your City in the next chapter"}</h2><p>{ar?"نثبت الآن لغة التصميم والتنقل. دمج المدينة يحتاج مراجعة مستقلة وموافقة لاحقة.":"We’re establishing the visual language and navigation first. City integration needs its own review and later approval."}</p><Link className={s.inlineLink} href={hrefFor("progress")}>{ar?"استكشف التقدم التجريبي":"Explore sample progress"}</Link></Card></Frame>;
}
