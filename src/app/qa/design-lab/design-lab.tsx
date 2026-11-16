"use client";
import { useState } from "react";
import { useLab } from "./lab-shell";
import { copy } from "./copy";
import { Card, Icon } from "./primitives";
import s from "./design-lab.module.css";
import { latinDigits } from "@/lib/format/latin";
export function DesignLab() {
 const { locale, state, setState, completed, toggleTask } = useLab();
 const complete = completed.includes("integration");
 const setComplete = () => toggleTask("integration");
 const [prepared,setPrepared] = useState(false);
 const t=copy[locale];
 const number=(n:number)=>new Intl.NumberFormat(latinDigits(locale)).format(n);
 return <>
        <div id="lab-overview" className={s.welcome}><div><p className={s.eyebrow}>{t.greeting}</p><h1>{t.welcome}</h1><p className={s.subtitle}>{t.intro}</p></div><p className={s.date}>{t.date}</p></div>
        <div className={s.sectionHead}><h2>{t.today}</h2></div>
        {state === "empty" ? <Card className={s.empty}><Icon name="subjects"/><h2>{t.emptyTitle}</h2><p>{t.emptyNote}</p><button className={s.primary} onClick={() => setState("populated")}>{t.restore}</button></Card> : state === "loading" ? <div role="status" className={s.loading}><p>{t.loadingText}</p><div className={s.metrics} aria-hidden="true">{[1,2,3].map(i => <div key={i} className={s.skeleton}/>)}</div></div> : <>
          <div className={s.dailySummary}>
            <Card><p className={s.caption}>{t.minutes}</p><div className={s.metric}>{number(75)}<span>/ {number(120)}</span></div><progress max={120} value={75} aria-label={t.minutes}/><p className={s.note}>{t.minutesNote}</p></Card>
            <Card><p className={s.caption}>{t.completed}</p><div className={s.metric}>{number(completed.length)}<span>/ {number(4)}</span></div><p className={s.note}>{t.completedNote}</p></Card>
            <Card><p className={s.caption}>{t.streak}</p><div className={s.metric}>{number(5)}<span>{t.days}</span></div><p className={s.note}>{t.streakNote}</p></Card>
          </div>
          <div className={s.dashboardGrid}>
            <Card id="lab-tasks" className={s.priority}><div className={s.priorityHeader}><span className={s.eyebrow}>{t.priority}</span><span className={s.prioritySymbol} aria-hidden="true"><Icon name="focus"/></span></div><h2>{t.task}</h2><p className={s.caption}>{t.taskNote}</p><p>{t.taskBody}</p><div id="lab-focus" className={s.focusActions}>
              <button type="button" className={s.primary} onClick={() => setPrepared(v => !v)}>{prepared ? t.cancel : t.start}<span className={s.arrow}><Icon name="arrow"/></span></button>
              <button type="button" className={s.textButton} aria-pressed={complete} onClick={() => setComplete()}>{complete ? t.undo : t.mark}</button>
            </div><div role="status" className={s.feedback}>{prepared && <p><strong>{t.ready}</strong><br/>{t.readyNote}</p>}{complete && <p>✓ {t.done}</p>}</div></Card>
            <Card className={s.weekCard}><h2>{t.week}</h2><p className={s.note}>{t.weekNote}</p><div className={s.weekTotal}>{t.weekTotal}<small>{t.weekSub}</small></div><div className={s.chart} role="img" aria-label={`${t.chart}: ${[45,60,75,30,40,20,0].map((v,i) => `${t.dayNames[i]} ${number(v)}`).join(", ")}`}>
              {[45,60,75,30,40,20,0].map((v,i) => <div key={i}><span className={s.barTrack}><span className={i === 2 ? s.currentBar : s.bar} style={{height:`${v / 90 * 100}%`}}/></span><small>{t.dayNames[i]}</small></div>)}
            </div></Card>
            <Card id="lab-subjects" className={s.subjectPanel}><h2>{t.progress}</h2><p className={s.note}>{t.progressNote}</p><div className={s.subjects}>{[[t.math,6,10],[t.science,3,8],[t.language,7,10]].map(([name,done,total]) => <div key={name} className={s.subject}><div><strong>{name}</strong><small><bdi>{number(Number(done))} / {number(Number(total))}</bdi> {t.chapters}</small></div><progress max={Number(total)} value={Number(done)} aria-label={String(name)}/></div>)}</div></Card>
            <Card className={s.upcomingPanel}><h2>{t.upcoming}</h2><p className={s.note}>{t.upcomingNote}</p><ol className={s.upcoming}>{[[t.later,t.review,t.science],[t.tomorrow,t.vocabulary,t.language]].map(([when,title,subject],i) => <li key={title}><span className={s.order} aria-hidden="true">{number(i+1)}</span><div><small>{when}</small><h3>{title}</h3><p className={s.note}>{subject}</p></div></li>)}</ol></Card>
          </div>
        </>}
 </>;
}
