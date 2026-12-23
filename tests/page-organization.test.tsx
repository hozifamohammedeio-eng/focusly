import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import { registerHooks } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";
import { LocaleProvider } from "../src/features/i18n/locale-provider";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
    if (specifier === "next/navigation") {
      return { url: "data:text/javascript,export function useRouter(){return {refresh(){}}};export function redirect(){}", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) return { format: "module", source: "export default {}", shortCircuit: true };
    return nextLoad(url, context);
  },
});

const { ScheduleManager } = await import("../src/features/schedule/schedule-manager");
const { liquidOf } = await import("../src/features/liquid/palette");
const { formatRange } = await import("../src/features/planning/logic");
const { ProfileView } = await import("../src/features/profile/profile-ui");

test("Schedule presents the timetable first and keeps editing behind its primary action", () => {
  const markup = renderToStaticMarkup(<ScheduleManager items={[]} subjects={[]} zone="Africa/Cairo" locale="en" />);
  assert.match(markup, /Add schedule item/);
  assert.match(markup, /No schedule items yet/);
  assert.match(markup, /Schedule notifications/);
  assert.doesNotMatch(markup, /<form/);
  assert.ok(markup.indexOf("No schedule items yet") < markup.indexOf("Schedule notifications"));
  const hidden = { id: "disabled", enabled: false, weekday: 6 } as Parameters<typeof ScheduleManager>[0]["items"][number];
  const withoutVisibleItems = renderToStaticMarkup(<ScheduleManager items={[hidden]} subjects={[]} zone="Africa/Cairo" locale="en" />);
  assert.match(withoutVisibleItems, /No schedule items yet/);
  const lesson = {
    id: "lesson", title: "Physics class", kind: "lesson", enabled: true, weekday: 6,
    local_time: "10:30:00", subject_id: null, remind_before_minutes: 30,
  } as Parameters<typeof ScheduleManager>[0]["items"][number];
  const withLesson = renderToStaticMarkup(<ScheduleManager items={[lesson]} subjects={[]} zone="Africa/Cairo" locale="en" />);
  assert.ok(withLesson.indexOf("Physics class") < withLesson.indexOf("Schedule notifications"));
  assert.match(withLesson, /10:30/);
  assert.match(withLesson, /30 minutes before/);
  const arabic = renderToStaticMarkup(<ScheduleManager items={[lesson]} subjects={[]} zone="Africa/Cairo" locale="ar" />);
  assert.match(arabic, /جدول الدروس والمحاضرات/);
  assert.match(arabic, /قبل 30 دقيقة/);
});

test("each lesson card has a reminder switch, and deleting asks inside the app", () => {
  const lesson = { id: "a", title: "حصة", kind: "lesson", enabled: true, weekday: 6, local_time: "17:30:00", subject_id: null, remind_before_minutes: 30, notifications_enabled: true };
  const items = [lesson, { ...lesson, id: "b", weekday: 1, local_time: null, notifications_enabled: false }] as unknown as Parameters<typeof ScheduleManager>[0]["items"];
  const markup = renderToStaticMarkup(<ScheduleManager items={items} subjects={[]} zone="Africa/Cairo" locale="ar" />);
  const switches = markup.match(/<button[^>]*role="switch"[^>]*>/g) ?? [];
  assert.equal(switches.length, 2);
  assert.match(switches[0]!, /aria-checked="true"/); assert.doesNotMatch(switches[0]!, /disabled/);
  assert.match(switches[1]!, /aria-checked="false"/); assert.match(switches[1]!, /disabled/, "no time, no reminder");
  assert.match(markup, /5:30 م/); assert.match(markup, /بدون وقت محدد/);
  assert.doesNotMatch(readFileSync(new URL("../src/features/schedule/schedule-manager.tsx", import.meta.url), "utf8"), /window\.confirm/);
});

test("a subject's drop wears the subject's own colour, and unknown colours stay drawable", () => {
  const green = liquidOf("#1aa584"), red = liquidOf("#d9577a");
  assert.ok(green.A1[1] > green.A1[0] && red.A1[0] > red.A1[1]);
  for (const tint of ["#6558d3", "not a colour", "emerald"]) for (const row of Object.values(liquidOf(tint))) assert.ok(row.every(Number.isFinite), tint);
});

test("the week range is readable Arabic", () => {
  assert.equal(formatRange("2026-12-19", "2026-12-25", "ar-EG-u-nu-latn"), "19 – 25 ديسمبر 2026");
});

test("Profile presents one study summary before its secondary edit form in both languages", () => {
  const profile = {
    display_name: "QA Student", school_stage: null, school_year: null, education_system: null,
    academic_branch: null, academic_track: null, specialization_subject: null, daily_goal_minutes: 120,
  } as Parameters<typeof ProfileView>[0]["profile"];
  const progress = {
    zone: "Africa/Cairo", today: "2026-10-02", weekStart: "2026-09-26", streak: 0,
    totalSeconds: 0, totalSessions: 0, days: [], subjects: [], recent: [],
  };
  for (const locale of ["en", "ar"] as const) {
    const markup = renderToStaticMarkup(<LocaleProvider initial={locale}>
      <ProfileView profile={profile} email="qa@example.test" subjectsCount={2} progress={progress} />
    </LocaleProvider>);
    assert.equal((markup.match(/<dt>/g) ?? []).length, 6);
    assert.equal((markup.match(/<dl/g) ?? []).length, 1);
    assert.ok(markup.indexOf("</dl>") > 0 && markup.indexOf("</dl>") < markup.indexOf("<form"), "the summary comes first");
    assert.equal((markup.match(/<form/g) ?? []).length, 1);
    assert.doesNotMatch(markup, /<details/, "the form is on the page, not folded away");
    assert.ok(markup.includes(locale === "ar" ? "ملخص الدراسة" : "Study at a glance"));
  }
});
