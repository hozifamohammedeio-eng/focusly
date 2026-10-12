import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import { buildingStory } from "../src/features/city/building-story-model";
import { livingPreview } from "../src/features/city/living-preview-model";
import { registerHooks } from "node:module";
registerHooks({resolve(specifier,context,nextResolve){if(specifier === "../study-continuity/preference-actions" && context.parentURL?.includes("use-city-preferences"))return {url:"data:text/javascript,export const saveExperience=async()=>false;export const saveCityPreference=async()=>false;",shortCircuit:true};if(specifier==="next/navigation")return {url:"data:text/javascript,export const useRouter=()=>({refresh(){}});",shortCircuit:true};return nextResolve(specifier,context);},load(url,context,nextLoad){if(url.endsWith(".module.css"))return {format:"module",source:"export default new Proxy({}, {get:(_,key)=>String(key)});",shortCircuit:true};return nextLoad(url,context);}});
const {ConstructionTarget}=await import("../src/features/city/construction-target");
import {ExperienceProvider} from "../src/features/study-continuity/experience-provider";
import {experienceDefaults} from "../src/features/study-continuity/preferences";
const {LivingCityPreview}=await import("../src/features/city/living-preview");
import { elapsedSeconds, type FocusSession } from "../src/features/focus/logic";
import { CONSTRUCTION_KEYS, type ConstructionState } from "../src/features/city/construction";
const state: ConstructionState = { parts: Object.fromEntries(CONSTRUCTION_KEYS.map(k => [k, 2])) as ConstructionState["parts"], target: "science_lab", pending: null, active: { sessionId: "s", key: "focus_tower" }, activity: [] };
const session = { id: "s", timer_state: "running", planned_seconds: 300, accumulated_seconds: 0, running_since: "2026-10-10T10:00:00Z", duration_seconds: 0, completed: false } as FocusSession;
test("preview uses canonical elapsed time and one next part without changing durable counts", () => {
 const seconds = elapsedSeconds(session, Date.parse("2026-10-10T10:02:30Z"));
 assert.deepEqual(livingPreview(state,"focus_tower",session,seconds), { saved:2,next:3,fraction:.5,phase:"active",open:false });
 assert.equal(state.parts.focus_tower,2);
});
test("pause/recovery keeps canonical fraction; changing next target cannot redirect current preview", () => {
 const paused = {...session,timer_state:"paused",accumulated_seconds:150} as FocusSession;
 assert.equal(livingPreview(state,"focus_tower",paused,elapsedSeconds(paused,Date.now())).fraction,.5);
 assert.equal(livingPreview(state,"science_lab",session,150).phase,"none");
});
test("Open Study eligibility threshold is not a session completion percentage", () => {
 const open = {...session,planned_seconds:null};
 assert.equal(livingPreview(state,"focus_tower",open,30).open,true);
 assert.equal(livingPreview(state,"focus_tower",open,600).fraction,1);
 assert.equal(livingPreview(state,"focus_tower",open,600).phase,"active");
});
test("cancel removes ghost only; ended sessions wait for receipt or remain ineligible", () => {
 assert.equal(livingPreview(state,"focus_tower",{...session,timer_state:"discarded"},200).fraction,0);
 assert.equal(livingPreview(state,"focus_tower",{...session,timer_state:"completed",completed:true},300).phase,"waiting");
 assert.equal(livingPreview(state,"focus_tower",{...session,timer_state:"completed",completed:true},200).phase,"ineligible");
});
test("last-part receipt is authoritative; duplicate render cannot change saved state", () => {
 const final={...state,parts:{...state.parts,focus_tower:12},activity:[{sessionId:"s",key:"focus_tower" as const,part:12,at:"2026-10-10T10:05:00Z"}]};
 assert.equal(livingPreview(final,"focus_tower",{...session,timer_state:"completed",completed:true},300).phase,"saved");
 assert.equal(livingPreview(final,"focus_tower",session,300).fraction,0);
});
for(const locale of ["ar","en"] as const) test("localized temporary preview preserves real count in "+locale,()=>{
 const html=renderToStaticMarkup(<LocaleProvider initial={locale}><LivingCityPreview initial={state} session={session} elapsed={150}/></LocaleProvider>);
 assert.ok(html.includes("2 / 12"));assert.doesNotMatch(html,/aria-valuenow="3"/);
 assert.match(html,locale==="ar"?/معاينة مؤقتة/:/Temporary next-part/);
});

test("unavailable historical evidence never becomes fake zero or duplicate sessions",()=>{
 assert.equal(buildingStory(null),null);assert.equal(buildingStory({key:"focus_tower"}),null);
 const incomplete={key:"focus_tower",recordedSessions:0,recordedSeconds:0,historyComplete:false,firstRecordedAt:null,completedAt:null,contributions:[]};
 assert.equal(buildingStory(incomplete)?.historyComplete,false);
 assert.equal(buildingStory({...incomplete,contributions:[{session_id:"s"},{session_id:"s"}]}),null);
});

test("recovering an approved session renders saved state without celebration",()=>{
 const recovered={...state,active:null,recent:{sessionId:"s",key:"focus_tower" as const},activity:[{sessionId:"s",key:"focus_tower" as const,part:2,at:"2026-10-10T10:05:00Z"}]};
 const html=renderToStaticMarkup(<LocaleProvider initial="ar"><LivingCityPreview initial={recovered} session={{...session,timer_state:"completed",completed:true,duration_seconds:300}} elapsed={300}/></LocaleProvider>);
 assert.match(html,/اتحفظ جزء جديد/);assert.doesNotMatch(html,/بانتظار تأكيد/);
});

test("pre-start building selection is native and disappears during the pinned session",()=>{
 const render=(initial:ConstructionState)=>renderToStaticMarkup(<LocaleProvider initial="en"><ConstructionTarget state={initial} chooseTarget={async()=>({ok:true})} retryReward={async()=>({ok:false})}/></LocaleProvider>);
 const before=render({...state,active:null});assert.match(before,/<select/);assert.equal((before.match(/<option/g)??[]).length,7);
 const running=render(state);assert.doesNotMatch(running,/<select/);assert.match(running,/This session/);
});
test("completed reward pending state never claims confirmed construction",()=>{
 const html=renderToStaticMarkup(<LocaleProvider initial="ar"><LivingCityPreview initial={{...state,active:null,recent:{sessionId:"s",key:"focus_tower"},pending:"s"}} session={{...session,timer_state:"completed",completed:true,duration_seconds:300}} elapsed={300}/></LocaleProvider>);
 assert.match(html,/بانتظار تأكيد الحفظ/);assert.doesNotMatch(html,/اتحفظ جزء جديد/);
});
test("saved hidden-preview preference omits the WebGL host",()=>{
 const html=renderToStaticMarkup(<LocaleProvider initial="en"><ExperienceProvider initial={{...experienceDefaults,city_preview:false}}><LivingCityPreview initial={state} session={session} elapsed={150}/></ExperienceProvider></LocaleProvider>);
 assert.match(html,/Show preview/);assert.doesNotMatch(html,/role="img"/);
});
