import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import { livingPreview } from "../src/features/city/living-preview-model";
import { LivingCityPreview } from "../src/features/city/living-preview";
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
