import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import type { Reflection } from "../src/features/study-continuity/model";

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "./actions" && context.parentURL?.includes("study-continuity/reflections"))
    return { url: "data:text/javascript,export const saveReflection=async()=>false;export const sessionReflection=async()=>null;", shortCircuit: true };
  if (specifier === "./preference-actions" && context.parentURL?.includes("study-continuity/experience-settings"))
    return { url: "data:text/javascript,export const saveExperience=async()=>false;", shortCircuit: true };
  return nextResolve(specifier, context);
},
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) return { format: "module", source: "export default {}", shortCircuit: true };
    return nextLoad(url, context);
  },
});
const { ReviewList, ResumeNote, ReflectionEditor } = await import("../src/features/study-continuity/reflections");
const { ExperienceSettings } = await import("../src/features/study-continuity/experience-settings");
const row: Reflection = { sessionId: "a", taskId: "task-a", subjectId: "subject-a", note: "page 32; <script>never execute</script>", assessment: "practice", title: "A long task title ".repeat(20), endedAt: "2026-10-10T12:00:00Z" };
function render(locale: "ar" | "en", element: React.ReactNode) { return renderToStaticMarkup(<LocaleProvider initial={locale}>{element}</LocaleProvider>); }
test("review copy distinguishes personal assessment from activity and keeps full task text", () => {
  const html = render("en", <ReviewList rows={[row]} />);
  assert.match(html, /your assessments, not mastery/); assert.match(html, /Needs practice/);
  assert.match(html, /\/app\/focus\?task=task-a/);
  assert.ok(row.title); assert.ok(html.includes(row.title)); assert.match(html, /&lt;script&gt;/);
});
test("unavailable review is never rendered as an empty review list", () => {
  assert.match(render("en", <ReviewList rows={null} />), /unavailable right now/);
  assert.doesNotMatch(render("en", <ReviewList rows={null} />), /No assessments need review/);
});
test("resume note belongs to the selected task, never another task in the same subject", () => {
  assert.equal(render("en", <ResumeNote rows={[row]} taskId="task-b" subjectId="subject-a" />), "");
  assert.match(render("en", <ResumeNote rows={[row]} taskId="task-a" subjectId="subject-a" />), /Last time you stopped here/);
});
test("completed-task review uses subject session without reopening completed task", () => {
  const html = render("en", <ReviewList rows={[{ ...row, taskCompleted: true }]} />);
  assert.match(html, /without reopening the task/); assert.match(html, /\/app\/focus\?subject=subject-a/);
  assert.doesNotMatch(html, /\/app\/focus\?task=task-a/);
});
test("Arabic notes/review/appearance actions are localized and inputs have labels", () => {
  const html = render("ar", <><ReviewList rows={[row]} /><ReflectionEditor sessionId="b" /><ExperienceSettings /></>);
  for (const copy of ["تقييمك لفهمك", "أحتاج إلى تدريب", "ملاحظة للجلسة التالية", "مسح التفضيلات", "الخلفية", "طول الرد"])
    assert.ok(html.includes(copy), copy);
  assert.doesNotMatch(html, /min="88"|عتامة الزجاج/); assert.match(html, /maxlength="1200"/i);
  assert.doesNotMatch(html, /Needs practice|No assessment|Delete preferences/);
});
