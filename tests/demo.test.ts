import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  DAILY_FLOOR_CAP, MIN_FLOOR_SECONDS, SPEED, acceptPlan, buyUpgrade, changeDemo, cityOf, createDemo, focusDemo, pointsOf, progressOf, readDemo, restartDemo, shiftAt, speedUp, type DemoState,
} from "../src/features/demo/rules.ts";
import { samplePlan, sampleSubjects, sessionRow } from "../src/features/demo/samples.ts";
import { calculateFocusRewards, calculateTaskRewards } from "../src/features/progression/rewards.ts";
import { dateAdd, dayInZone, overlaps } from "../src/features/planning/logic.ts";
import { buildingIndex } from "../src/features/city3d/state.ts";

const ZONE = "Africa/Cairo", NOW = Date.parse("2026-12-25T15:00:00Z"), MINUTE = 60_000;
const form = (values: Record<string, string>) => { const f = new FormData(); for (const [k, v] of Object.entries(values)) f.set(k, v); return f; };
const floors = (state: DemoState, now = NOW) => cityOf(state, now).progress.floors.reduce((a, b) => a + b, 0);
const start = (state: DemoState, now: number, more: Record<string, string> = {}) => focusDemo(state, form({ action: "start", id: `live-${now}`, minutes: "25", building: "needle", ...more }), now).state;
const finish = (state: DemoState, now: number) => focusDemo(state, form({ action: "finish", id: state.active?.id ?? "" }), now);

test("the two city rules are the ones in the database", () => {
  const sql = readFileSync(new URL("../supabase/migrations/20261222120000_city_v2_floors.sql", import.meta.url), "utf8");
  assert.match(sql, new RegExp(`min_floor_seconds\\b[^,\\n]*default ${MIN_FLOOR_SECONDS}\\b`));
  assert.match(sql, new RegExp(`daily_floor_cap\\b[^,\\n]*default ${DAILY_FLOOR_CAP}\\b`));
});

test("the sample numbers agree with each other, on any day and in any zone", () => {
  for (const zone of [ZONE, "America/Los_Angeles", "Pacific/Auckland", "UTC"]) for (const at of ["2026-12-25T15:00:00Z", "2026-12-25T22:05:00Z", "2027-03-01T00:01:00Z", "2027-04-30T12:00:00Z"]) {
    const now = Date.parse(at), state = createDemo(now, zone), city = cityOf(state, now), progress = progressOf(state, now), points = pointsOf(state);
    assert.equal(state.sessions.length, 20);
    assert.equal(floors(state, now), 20, "every sample session built one floor");
    assert.equal(progress.totalSessions, 20);
    assert.equal(progress.totalSeconds, state.sessions.reduce((sum, row) => sum + row.duration_seconds, 0));
    assert.equal(city.states.filter(s => s === "building_complete").length, 3);
    assert.equal(city.selected, "needle"); assert.equal(city.progress.floors[buildingIndex("needle")], 7);
    assert.ok(progress.streak >= 6); assert.ok(city.today.floors < DAILY_FLOOR_CAP);
    const xp = state.sessions.reduce((sum, row) => sum + calculateFocusRewards(row.duration_seconds / 60).xp, 0) + 2 * calculateTaskRewards().xp;
    assert.equal(points.xp, xp); assert.equal(city.coins, points.coins);
    assert.ok(state.sessions.every(row => Date.parse(row.ended_at!) <= now), "nothing ended in the future");
    assert.equal(state.tasks.length, 8); assert.ok(state.tasks.some(row => row.task_date === dayInZone(now, zone) && row.status === "todo"));
    assert.ok(state.blocks.every((row, i) => !overlaps(row, state.blocks.filter((_, j) => j !== i))));
    assert.equal(samplePlan(now, zone, state.blocks).length, 4, "the prepared plan fits beside the sample week");
  }
});

test("25 minutes add one floor, less than that none", () => {
  const begun = start(createDemo(NOW, ZONE), NOW);
  const short = finish(begun, NOW + 24 * MINUTE);
  assert.equal(floors(short.state), 20); assert.equal(cityOf(short.state, NOW).lastSession?.outcome, "too_short");
  const { state, reply } = finish(begun, NOW + 25 * MINUTE);
  assert.ok(!("error" in reply) && reply.session?.completed && reply.focusXp === calculateFocusRewards(25).xp);
  assert.equal(floors(state), 21);
  const city = cityOf(state, NOW);
  assert.deepEqual(city.lastSession, { sessionId: `live-${NOW}`, key: "needle", outcome: "floor" });
  assert.equal(city.states[buildingIndex("needle")], "building_complete"); assert.equal(city.selected, null, "a finished building asks for a new choice");
  assert.equal(progressOf(state, NOW).totalSessions, 21);
  assert.equal(pointsOf(state).coins - pointsOf(begun).coins, calculateFocusRewards(25).coins);
});

test("no more than eight floors in one day", () => {
  let state = createDemo(NOW, ZONE), now = NOW - 5 * 60 * MINUTE;
  for (let i = 0; i < 9; i++) { now += 26 * MINUTE; state = finish(start(state, now, { building: "deco" }), now + 25 * MINUTE).state; }
  const city = cityOf(state, now);
  assert.equal(city.today.floors, DAILY_FLOOR_CAP); assert.equal(city.lastSession?.outcome, "daily_cap");
  assert.equal(floors(state, now), 20 - 1 + DAILY_FLOOR_CAP, "one of today's eight is the sample session");
});

test("under a minute nothing is kept, and a session without a building builds nothing", () => {
  const begun = start(createDemo(NOW, ZONE), NOW), quick = finish(begun, NOW + 30_000);
  assert.equal(quick.state.sessions.length, 20); assert.ok(!("error" in quick.reply) && quick.reply.session?.timer_state === "discarded");
  const none = finish(start(createDemo(NOW, ZONE), NOW, { building: "" }), NOW + 25 * MINUTE).state;
  assert.equal(floors(none), 20); assert.equal(cityOf(none, NOW).lastSession?.outcome, "no_building");
});

test("the fast clock passes 25 minutes in ten seconds, stops with a pause and ends with the session", () => {
  assert.equal(25 * 60 / SPEED, 10);
  let state = speedUp(start(createDemo(NOW, ZONE), NOW), NOW);
  assert.equal(state.active!.planned_seconds, 1500);
  state = focusDemo(state, form({ action: "pause", id: state.active!.id }), NOW + 4000).state;
  assert.equal(state.active!.accumulated_seconds, 600); assert.equal(state.clock.since, null);
  const shift = shiftAt(state.clock, NOW + 60_000); assert.equal(shift, shiftAt(state.clock, NOW + 90_000), "a paused clock keeps still");
  state = focusDemo(state, form({ action: "resume", id: state.active!.id }), NOW + 60_000).state;
  state = speedUp(state, NOW + 60_000);
  const done = finish(state, NOW + 66_000).state;
  assert.equal(done.active, null); assert.equal(done.clock.since, null); assert.equal(done.sessions.at(-1)!.duration_seconds, 1500); assert.equal(floors(done), 21);
  assert.equal(speedUp(done, NOW + 70_000), done, "without a running session there is nothing to speed up");
});

test("tasks: add, edit, finish once for points, delete", () => {
  const day = dayInZone(NOW, ZONE), base = createDemo(NOW, ZONE), send = (state: DemoState, values: Record<string, string>) => changeDemo(state, form({ entity: "tasks", ...values }), NOW, () => "new-1");
  const added = send(base, { action: "save", title: "Read chapter 5", date: day, time: "", priority: "high", subject_id: sampleSubjects[0]!.id, notes: "" });
  assert.equal(added.reply.success, "saved"); assert.equal(added.state.tasks.length, 9);
  const edited = send(added.state, { action: "save", id: "new-1", title: "Read chapter 6", date: dateAdd(day, 1), time: "18:00", priority: "low", subject_id: "", notes: "" });
  const row = edited.state.tasks.find(task => task.id === "new-1")!; assert.equal(row.title, "Read chapter 6"); assert.equal(row.due_at, "2026-12-26T16:00:00.000Z");
  const complete = send(edited.state, { action: "complete", id: "new-1", completed: "true" });
  assert.equal(complete.reply.cityCoins?.earned, calculateTaskRewards().coins); assert.equal(pointsOf(complete.state).xp - pointsOf(edited.state).xp, calculateTaskRewards().xp);
  const again = send(send(complete.state, { action: "complete", id: "new-1", completed: "false" }).state, { action: "complete", id: "new-1", completed: "true" });
  assert.equal(again.reply.cityCoins, undefined); assert.deepEqual(pointsOf(again.state), pointsOf(complete.state));
  assert.equal(send(again.state, { action: "delete", id: "new-1" }).state.tasks.length, 8);
  assert.equal(send(base, { action: "save", title: "", date: day, priority: "low" }).reply.error, "invalid");
  assert.equal(send(base, { action: "delete", id: "missing" }).reply.error, "notFound");
});

test("the prepared plan is added only when accepted, once, and study sessions report a clash", () => {
  const base = createDemo(NOW, ZONE), taken = acceptPlan(base, NOW);
  assert.equal(taken.blocks.length, base.blocks.length + 4); assert.equal(acceptPlan(taken, NOW), taken);
  const clash = { entity: "study_blocks", action: "save", title: "X", subject_id: sampleSubjects[0]!.id, date: dayInZone(NOW, ZONE), time: "17:10", duration: "25", zone: ZONE, repeat: "never" };
  assert.equal(changeDemo(base, form(clash), NOW, () => "b").reply.error, "overlap");
  assert.equal(changeDemo(base, form({ ...clash, allow_overlap: "true" }), NOW, () => "b").state.blocks.length, base.blocks.length + 1);
});

test("upgrades cost the app's prices and need a complete building", () => {
  const base = createDemo(NOW, ZONE), k = buildingIndex("lib"), bought = buyUpgrade(base, k, NOW);
  assert.equal(cityOf(bought, NOW).progress.upgrades[k], 1); assert.equal(cityOf(base, NOW).coins - cityOf(bought, NOW).coins, 10);
  assert.equal(buyUpgrade(base, buildingIndex("needle"), NOW), base);
});

test("restart brings back the sample data; a refresh keeps the trial; damaged or old data is dropped", () => {
  const changed = finish(start(createDemo(NOW, ZONE, "en", "dark"), NOW), NOW + 25 * MINUTE).state;
  const reset = restartDemo(changed, NOW);
  assert.equal(floors(reset), 20); assert.equal(reset.lang, "en"); assert.equal(reset.theme, "dark"); assert.equal(reset.run, 1); assert.equal(reset.active, null);
  assert.deepEqual(readDemo(JSON.stringify(changed), NOW), changed);
  for (const bad of [null, "", "{", "[]", "{\"version\":1}", JSON.stringify({ ...changed, sessions: null }), JSON.stringify({ ...changed, zone: "Nowhere" })]) assert.equal(readDemo(bad, NOW), null);
  assert.equal(readDemo(JSON.stringify(changed), NOW + 24 * 60 * MINUTE), null);
  assert.equal(sessionRow({ id: "x", planned: null, started: NOW, building: null }).timer_state, "running");
});
