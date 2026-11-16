"use client";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { copy } from "./copy";
import { Icon } from "./primitives";
import { elapsedSeconds, hrefFor, labels, pageFromPath, sections, toggleCompleted, type Locale, type Mode, type ViewState } from "./model";
import s from "./design-lab.module.css";

function useLabState(initialLocale:Locale,initialTheme:Mode,initialState:ViewState) {
 const [locale,setLocale]=useState(initialLocale), [theme,setTheme]=useState(initialTheme), [state,setState]=useState(initialState);
 const [completed,setCompleted]=useState<string[]>(["notes"]);
 const [timer,setTimer]=useState<{seconds:number;startedAt:number|null}>({seconds:0,startedAt:null});
 const [now,setNow]=useState(0);
 useEffect(()=>{if(timer.startedAt===null)return;const tick=setInterval(()=>{const time=Date.now();setNow(time);if(elapsedSeconds(timer.seconds,timer.startedAt,time)>=1500)clearInterval(tick);},250);return()=>clearInterval(tick);},[timer.startedAt,timer.seconds]);
 const elapsed=elapsedSeconds(timer.seconds,timer.startedAt,now);
 return {locale,setLocale,theme,setTheme,state,setState,completed,toggleTask:(id:string)=>setCompleted(v=>toggleCompleted(v,id)),
  elapsed,running:timer.startedAt!==null&&elapsed<1500,
  toggleTimer:()=>{const time=Date.now();setNow(time);setTimer(old=>elapsedSeconds(old.seconds,old.startedAt,time)>=1500?{seconds:0,startedAt:time}:old.startedAt!==null?{seconds:elapsedSeconds(old.seconds,old.startedAt,time),startedAt:null}:{seconds:old.seconds,startedAt:time});},
  resetTimer:()=>{setTimer({seconds:0,startedAt:null});setNow(0);}};
}
const Context=createContext<ReturnType<typeof useLabState>|null>(null);
export function useLab(){const value=useContext(Context);if(!value)throw Error("Design Lab provider missing");return value;}
export function LabProvider({children,initialLocale="en",initialTheme="light",initialState="populated"}:{children:ReactNode;initialLocale?:Locale;initialTheme?:Mode;initialState?:ViewState}) {
 const value=useLabState(initialLocale,initialTheme,initialState);
 return <Context.Provider value={value}>{children}</Context.Provider>;
}
export function LabShell({children}:{children:ReactNode}) {
 const {locale,setLocale,theme,setTheme,state,setState}=useLab(), path=usePathname(), page=pageFromPath(path);
 const t=copy[locale],ar=locale==="ar";
 const [open,setOpen]=useState(false);
 const main=useRef<HTMLElement>(null),lastPath=useRef(path);
 useEffect(()=>{if(lastPath.current!==path){main.current?.focus({preventScroll:true});lastPath.current=path;}},[path]);
 return <div className={s.lab} data-theme={theme} dir={ar?"rtl":"ltr"} lang={locale}>
  <a className={s.skip} href="#lab-main">{ar?"انتقل للمحتوى":"Skip to content"}</a>
  <aside className={s.sidebar}>
   <div className={s.brandRow}><Link href={hrefFor("dashboard")} className={s.brand} aria-label="Focusly"><span className={s.brandMark}>f</span><span dir="ltr">focusly<span className={s.dot}>.</span></span></Link><button className={s.mobileToggle} aria-expanded={open} aria-controls="lab-navigation" onClick={()=>setOpen(v=>!v)}>{ar?"القائمة":"Menu"}</button></div>
   <p className={s.eyebrow}>{t.space}</p>
   <nav id="lab-navigation" className={s.navigation} data-open={open} aria-label={t.nav}>{(["dashboard",...sections] as const).map(key=><Link key={key} prefetch={false} href={hrefFor(key)} aria-current={page===key?"page":undefined} onClick={()=>setOpen(false)}><Icon name={key==="dashboard"?"overview":key}/><span>{labels[locale][key]}</span></Link>)}</nav>
   <div className={s.sideNote}><Icon name="subjects"/><p>{t.plan}</p><small>{t.planNote}</small></div>
   <div className={s.profile}><span className={s.avatar} aria-hidden="true">{ar?"ن":"N"}</span><span>{t.profile}</span></div>
  </aside>
  <div className={s.content}>
   <header className={s.toolbar}><p>{t.demo}</p><div className={s.tools}><button onClick={()=>setLocale(ar?"en":"ar")}>{ar?"English":"العربية"}</button><button onClick={()=>setTheme(theme==="light"?"dark":"light")}>{theme==="light"?t.theme:t.light}</button></div></header>
   <main ref={main} tabIndex={-1} id="lab-main" className={s.main}>
    <div className={s.routeMeta}><span>{ar?"مختبر التصميم / ":"Design Lab / "}{labels[locale][page]}</span><label className={s.fixtureControl}>{t.state}<select value={state} onChange={e=>setState(e.target.value as ViewState)}>{(["populated","empty","loading"] as const).map(v=><option key={v} value={v}>{t[v]}</option>)}</select></label></div>
    <div key={path} className={s.pageEntrance}>{children}</div>
    <footer className={s.footer}>{t.plan}</footer>
   </main>
  </div>
 </div>;
}
