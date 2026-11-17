import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import ts from "typescript";
import { experienceDefaults, validExperience } from "../src/features/study-continuity/preferences.ts";

// Frozen City release. With only the study_continuity migration applied, study_experience_preferences has NO city_* columns.
const FLAG = "FOCUSLY_CITY_CONSTRUCTION";
const CITY = ["city_preview", "city_preview_motion", "city_life"];
const SIX = ["glass_opacity", "background", "density", "response_length", "motivation", "proactive"];

function moduleAt(path, require) {
  const source = fs.readFileSync(new URL(path, import.meta.url), "utf8");
  const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const exports = {}; new Function("require", "exports", code)(require, exports); return exports;
}
const flagModule = moduleAt("../src/features/city/flag.ts", () => ({}));
const withFlag = async (value, run) => {
  const prior = process.env[FLAG];
  if (value === undefined) delete process.env[FLAG]; else process.env[FLAG] = value;
  try { return await run(); } finally { if (prior === undefined) delete process.env[FLAG]; else process.env[FLAG] = prior; }
};

// Emulates PostgREST against a table WITHOUT the city_* columns: unknown columns are rejected.
function database({ hasCityColumns, row = null }) {
  const log = { upserts: [], updates: [], deletes: 0 };
  const known = new Set(["user_id", "updated_at", ...SIX, ...(hasCityColumns ? CITY : [])]);
  const reject = payload => Object.keys(payload).find(key => !known.has(key));
  const table = {
    select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: row, error: null }) }) }),
    upsert: async payload => {
      log.upserts.push(payload);
      const unknown = reject(payload);
      return unknown ? { error: { code: "PGRST204", message: `Could not find the '${unknown}' column` } } : { error: null };
    },
    update: payload => { log.updates.push(payload); return { eq: () => ({ select: () => ({ maybeSingle: async () => reject(payload) ? { error: { code: "PGRST204" } } : { data: { user_id: "owner" }, error: null } }) }) }; },
    delete: () => ({ eq: async () => { log.deletes++; return { error: null }; } }),
  };
  const student = { user: { id: "owner" }, client: { from: name => { assert.equal(name, "study_experience_preferences"); return table; } } };
  const actions = moduleAt("../src/features/study-continuity/preference-actions.ts", name => {
    if (name === "next/cache") return { revalidatePath() {} };
    if (name === "@/features/study-companion/data") return { companionStudent: async () => student };
    if (name === "./preferences") return { experienceDefaults, validExperience };
    if (name === "@/features/city/flag") return flagModule;
    return {};
  });
  return { actions, log };
}

test("flag OFF: saving appearance succeeds when only study_continuity exists and never writes city_* keys", async () => {
  await withFlag(undefined, async () => {
    const { actions, log } = database({ hasCityColumns: false });
    const value = { ...experienceDefaults, glass_opacity: 90, background: "gradient", density: "compact", response_length: "detailed", motivation: "off", proactive: false };
    assert.equal(await actions.saveExperience(value), true);
    assert.equal(log.upserts.length, 1);
    const payload = log.upserts[0];
    for (const key of CITY) assert.equal(key in payload, false, `${key} must be omitted`);
    for (const key of SIX) assert.equal(payload[key], value[key], key);
    assert.equal(payload.user_id, "owner"); assert.equal(typeof payload.updated_at, "string");
    assert.equal(await actions.saveExperience(experienceDefaults, true), true, "reset still deletes the row");
    assert.equal(log.deletes, 1);
  });
});

test("flag OFF: saveCityPreference is always false and writes nothing", async () => {
  await withFlag(undefined, async () => {
    const { actions, log } = database({ hasCityColumns: false });
    for (const key of CITY) assert.equal(await actions.saveCityPreference(key, true), false, key);
    assert.deepEqual(log.upserts, []); assert.deepEqual(log.updates, []);
  });
});

test("flag ON (current behavior): city_* keys are written, and need the living_city_memory columns", async () => {
  await withFlag("true", async () => {
    const withColumns = database({ hasCityColumns: true });
    const value = { ...experienceDefaults, city_preview: false, city_preview_motion: false, city_life: true };
    assert.equal(await withColumns.actions.saveExperience(value), true);
    for (const key of CITY) assert.equal(withColumns.log.upserts[0][key], value[key], key);
    assert.equal(await withColumns.actions.saveCityPreference("city_life", false), true);
    assert.equal(withColumns.log.updates[0].city_life, false);
    // The failure the freeze avoids: flag ON against a database that has not got the city_* columns.
    const without = database({ hasCityColumns: false });
    assert.equal(await without.actions.saveExperience(value), false);
  });
});

test("reading preferences keeps its fallbacks when the city_* columns do not exist", async () => {
  const row = { user_id: "owner", glass_opacity: 92, background: "plain", density: "compact", response_length: "short", motivation: "gentle", proactive: true, updated_at: "2026-10-10T00:00:00Z" };
  for (const flag of [undefined, "true"]) await withFlag(flag, async () => {
    const { actions } = database({ hasCityColumns: false, row });
    assert.deepEqual(await actions.experiencePreferences(), { glass_opacity: 92, background: "plain", density: "compact", response_length: "short", motivation: "gentle", proactive: true, city_preview: true, city_preview_motion: true, city_life: false });
    const none = database({ hasCityColumns: false, row: null });
    assert.deepEqual(await none.actions.experiencePreferences(), experienceDefaults);
  });
});

test("the Settings page passes the server flag; the panel and form default to hiding the City options", () => {
  const page = fs.readFileSync(new URL("../src/app/app/settings/page.tsx", import.meta.url), "utf8");
  assert.match(page, /cityControls=\{cityConstructionEnabled\(\)\}/);
  const panel = fs.readFileSync(new URL("../src/features/profile/profile-ui.tsx", import.meta.url), "utf8");
  assert.match(panel, /cityControls = false/); assert.match(panel, /<ExperienceSettings cityControls=\{cityControls\} \/>/);
  const form = fs.readFileSync(new URL("../src/features/study-continuity/experience-settings.tsx", import.meta.url), "utf8");
  assert.match(form, /cityControls = false/); assert.match(form, /\{cityControls && \(\["city_preview"/);
});
