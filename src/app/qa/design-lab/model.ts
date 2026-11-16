export const sections = ["tasks", "subjects", "focus", "progress", "planner", "calendar", "city", "settings"] as const;
export type Section = typeof sections[number];
export type LabPage = "dashboard" | Section;
export type Locale = "en" | "ar";
export type Mode = "light" | "dark";
export type ViewState = "populated" | "empty" | "loading";
export const base = "/qa/design-lab";
export const labels: Record<Locale, Record<LabPage,string>> = {
 en: {dashboard:"Dashboard",tasks:"Tasks",subjects:"Subjects",focus:"Focus",progress:"Progress",planner:"Planner",calendar:"Calendar",city:"City · deferred",settings:"Lab settings"},
 ar: {dashboard:"الرئيسية",tasks:"المهام",subjects:"المواد",focus:"التركيز",progress:"التقدم",planner:"المخطط",calendar:"التقويم",city:"المدينة · مؤجلة",settings:"إعدادات المختبر"},
};
export function pageFromPath(path:string): LabPage {
 const slug=path.replace(/\/$/,"").split("/").at(-1);
 return sections.includes(slug as Section) ? slug as Section : "dashboard";
}
export const hrefFor = (page:LabPage) => page === "dashboard" ? base : `${base}/${page}`;
export const tasks = [
 {id:"integration",en:"Work through integration practice",ar:"حل تدريبات التكامل",subject:"math",minutes:25,period:"today",priority:true},
 {id:"forces",en:"Review motion and forces",ar:"مراجعة الحركة والقوى",subject:"physics",minutes:20,period:"today",priority:false},
 {id:"vocabulary",en:"Practice academic vocabulary",ar:"تدريب على المفردات الأكاديمية",subject:"english",minutes:15,period:"tomorrow",priority:false},
 {id:"notes",en:"Organize last week’s notes",ar:"تنظيم ملاحظات الأسبوع الماضي",subject:"math",minutes:10,period:"today",priority:false},
] as const;
export const subjects = [
 {id:"math",en:"Mathematics",ar:"الرياضيات",done:6,total:10,enTopic:"Integration & applications",arTopic:"التكامل وتطبيقاته"},
 {id:"physics",en:"Physics",ar:"الفيزياء",done:3,total:8,enTopic:"Motion & forces",arTopic:"الحركة والقوى"},
 {id:"english",en:"English",ar:"الإنجليزية",done:7,total:10,enTopic:"Academic reading",arTopic:"القراءة الأكاديمية"},
] as const;
export function toggleCompleted(ids:string[], id:string) { return ids.includes(id) ? ids.filter(v=>v!==id) : [...ids,id]; }
export function filterTasks(ids:string[],filter:string,query:string,locale:Locale) {
 return tasks.filter(t=>(filter==="all" || (filter==="done" ? ids.includes(t.id) : !ids.includes(t.id))) && t[locale].toLocaleLowerCase(locale).includes(query.trim().toLocaleLowerCase(locale)));
}
export function elapsedSeconds(accumulated:number, startedAt:number|null, now:number) {
 return Math.min(25*60,Math.max(0,accumulated+(startedAt===null?0:Math.floor((now-startedAt)/1000))));
}
