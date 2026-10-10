import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const owner = "d0000000-0000-4000-8000-000000000001", session = "d1000000-0000-4000-8000-000000000001";
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "next/cache") return { url: "data:text/javascript,export const revalidatePath=()=>{}", shortCircuit: true };
  if (specifier === "@/features/study-companion/data") return { url: "data:text/javascript,export const companionStudent=async()=>globalThis.__continuityStudent", shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { saveReflection, sessionReflection, studyReflections } = await import("../src/features/study-continuity/actions.ts");
const { saveExperience, experiencePreferences } = await import("../src/features/study-continuity/preference-actions.ts");
const { experienceDefaults } = await import("../src/features/study-continuity/preferences.ts");
function setup({ canonical = true, failure = false, reflection = null } = {}) {
  const calls = [];
  globalThis.__continuityStudent = { user: { id: owner }, client: { from(table) {
    const query = { select() { return this; }, order() { return this; },
      eq(key, value) { calls.push({ table, filter: key, value }); return this; },
      upsert(value, options) { calls.push({ table, write: value, options }); return this; },
      delete() { calls.push({ table, remove: true }); return this; },
      maybeSingle: async () => ({ data: table === "focus_sessions" ? canonical ? { id: session } : null : table === "study_reflections" ? reflection : null, error: failure ? {} : null }),
      then(resolve) { resolve({ data: null, error: failure ? {} : null }); },
      range: async () => ({ data: [], error: failure ? {} : null }),
    }; return query;
  }, rpc() { throw new Error("Reflection/preferences may never call reward RPCs"); } } };
  return calls;
}
test("missing auth and unavailable reads never become a fabricated empty note", async () => {
  globalThis.__continuityStudent = null;
  assert.equal(await sessionReflection(session), null);
  assert.equal(await studyReflections(), null);
  assert.equal(await saveReflection(session, "page 32", "practice"), false);
  setup({ failure: true }); assert.equal(await sessionReflection(session), null);
  assert.equal(await studyReflections(), null); assert.equal(await experiencePreferences(), null);
});
test("only an owned completed canonical session can be annotated", async () => {
  const calls = setup({ canonical: false });
  assert.equal(await saveReflection(session, "page 32", "practice"), false);
  assert.equal(calls.some(row => row.write), false);
  assert.ok(calls.some(row => row.filter === "user_id" && row.value === owner));
  assert.ok(calls.some(row => row.filter === "completed" && row.value === true));
});
test("save derives owner and uses stable session conflict key for safe replay", async () => {
  const calls = setup();
  assert.equal(await saveReflection(session, " page 32 ", "practice"), true);
  const write = calls.find(row => row.write);
  assert.equal(write.write.user_id, owner); assert.equal(write.write.session_id, session);
  assert.equal(write.write.note, "page 32"); assert.equal(write.options.onConflict, "user_id,session_id");
});
test("a known empty note is distinguished from failed/unavailable read", async () => {
  setup(); assert.deepEqual(await sessionReflection(session), { note: "", assessment: null });
  setup({ reflection: { note: "page 32", assessment: "revisit" } });
  assert.deepEqual(await sessionReflection(session), { note: "page 32", assessment: "revisit" });
});
test("malformed notes, identifiers and assessments cannot write", async () => {
  const calls = setup();
  assert.equal(await saveReflection("invalid", "note", null), false);
  assert.equal(await saveReflection(session, "x".repeat(1201), null), false);
  assert.equal(await saveReflection(session, "note", "mastered"), false);
  assert.equal(calls.length, 0);
});
test("failed save reports failure and does not claim a reward or success", async () => {
  setup({ failure: true }); assert.equal(await saveReflection(session, "keep my draft", null), false);
  assert.equal(await saveExperience(experienceDefaults), false);
});
test("deleting notes and preferences is explicitly owner-scoped", async () => {
  const calls = setup();
  assert.equal(await saveReflection(session, "", null, true), true);
  assert.equal(await saveExperience(experienceDefaults, true), true);
  assert.ok(calls.some(row => row.remove && row.table === "study_reflections"));
  assert.ok(calls.some(row => row.filter === "session_id" && row.value === session));
  assert.ok(calls.some(row => row.table === "study_experience_preferences" && row.filter === "user_id" && row.value === owner));
});
test("appearance saves whitelist preferences and discard supplied ownership", async () => {
  const calls = setup();
  assert.equal(await saveExperience({ ...experienceDefaults, user_id: "foreign", secret: "not a preference" }), true);
  const write = calls.find(row => row.write);
  assert.equal(write.write.user_id, owner); assert.equal("secret" in write.write, false);
});
