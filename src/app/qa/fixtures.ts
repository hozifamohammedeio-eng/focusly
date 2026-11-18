import type { DashboardData } from "@/features/dashboard/data";
import type { Task, Subject } from "@/features/planning/logic";
import { CONSTRUCTION_KEYS, type ConstructionState } from "@/features/city/construction";
const stamp="2026-10-12T10:00:00Z";
export const demoSubjects:Subject[]=[{id:"demo-subject",user_id:"demo-owner",created_at:stamp,updated_at:stamp,name:"رياضيات · Mathematics",color:"#ee9627",sort_order:0,archived_at:null}];
export const demoTasks:Task[]=["2026-10-11","2026-10-12","2026-10-13"].map((day,i)=>({id:"demo-task-"+i,user_id:"demo-owner",created_at:stamp,updated_at:stamp,title:["مراجعة مسائل الأمس","تفاضل · Chapter 2 — مراجعة خطوات حل المسائل الطويلة","تحضير الدرس القادم"][i]!,notes:null,status:"todo",priority:"medium",subject_id:"demo-subject",due_at:null,due_on:null,task_date:day,estimated_minutes:25,completed_at:null}));
export const demoCity:ConstructionState={parts:Object.fromEntries(CONSTRUCTION_KEYS.map((key,i)=>[key,[8,4,0,2,0,1][i]!])) as ConstructionState["parts"],target:null,pending:null,active:null,activity:[]};
export const demoDashboard:DashboardData={name:"Demo",now:stamp,today:"2026-10-12",zone:"Africa/Cairo",goal:60,tasks:demoTasks,subjects:demoSubjects,activeFocus:null,challenges:[],achievements:{unlocked:0,total:9,next:null},city:null,progress:{zone:"Africa/Cairo",today:"2026-10-12",weekStart:"2026-10-10",streak:2,totalSeconds:3600,totalSessions:3,days:[{day:"2026-10-12",seconds:1500,sessions:1}],subjects:[],recent:[]}};
