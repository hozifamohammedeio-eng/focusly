// Text a person wrote (titles, names) inside our own sentences: its direction, and the friendly dates next to it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const { isolate, textDirection, withoutIsolates } = await import("../src/lib/format/bidi");
const { friendlyDay, friendlyText, friendlyTime } = await import("../src/features/study-companion/friendly");
const { companionTone } = await import("../src/features/study-companion/tone");
const { companionCopy } = await import("../src/features/study-companion/copy");
const { FocusTaskPicker } = await import("../src/features/focus/task-picker");
const { privacy, terms, AI_NOTICE } = await import("../src/features/legal/content");
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const EN = "Revise chemistry chapter 4", AR = "مراجعة الفصل الرابع", TODAY = "2026-12-23";

test("a title is isolated in every message that names it, in both languages", () => {
  for (const locale of ["ar", "en"] as const) for (const title of [EN, AR]) for (const message of [
    companionTone.taskCreated(locale, title, TODAY, "15:30"), companionTone.blockPlaced(locale, title, TODAY, "15:30"), companionTone.reminderSet(locale, title, TODAY, "15:30"),
    companionCopy[locale].named(title), companionCopy[locale].greetingUpcoming(title), companionCopy[locale].reminderDue(title), companionCopy[locale].reminderConfirm(title, "x"),
  ]) assert.ok(message.includes(`\u2068${title}\u2069`), message);
  assert.equal(withoutIsolates(isolate(EN)), EN);
});
test("no message, label or option puts a bare title into a sentence", () => {
  for (const file of ["study-companion/tools/execute.ts", "study-companion/tools/preflight.ts", "study-companion/agent-actions.ts", "study-companion/tone.ts", "study-companion/copy.ts",
    "planning/workspace.tsx", "planning/editor.tsx", "focus/progress-ui.tsx", "i18n/dashboard.ts"])
    for (const line of read(`../src/features/${file}`).split("\n"))
      if (/[`][^`]*\$\{(?:title|name|[\w!?.]+\.(?:title|name|display_name))\}/u.test(line)) assert.fail(`${file}: ${line.trim()}`);
});
test("the home button keeps the verb whole and cuts the title at the title's own end", () => {
  const css = read("../src/features/dashboard/dashboard.module.css"), page = read("../src/features/dashboard/experience.tsx");
  assert.match(page, /<span>\{t\.startTask\}<\/span><bdi>\{suggest\.title\}<\/bdi>/);
  assert.match(css, /\.start > bdi \{[^}]*min-inline-size: 0;[^}]*overflow: hidden;[^}]*text-overflow: ellipsis;/);
  assert.match(css, /\.start > span \{[^}]*flex: none;/);
});
test("the task picker follows the direction of the chosen title", () => {
  const show = (title: string, value = "a") => renderToStaticMarkup(<FocusTaskPicker tasks={[{ id: "a", title, status: "pending", task_date: TODAY, due_at: null, subject_id: null, priority: "medium" } as never]} today={TODAY} zone="Africa/Cairo" locale="ar"
    value={value} onChange={() => {}} labels={{ linked: "", noTask: "", hint: "", empty: "" }} />);
  assert.match(show(EN), /<select[^>]*dir="ltr"/); assert.match(show(AR), /<select[^>]*dir="rtl"/); assert.doesNotMatch(show(EN, ""), /<select[^>]*dir=/);
  assert.equal(textDirection("123 – مراجعة"), "rtl"); assert.equal(textDirection("2026"), undefined);
});
test("days and times read like words", () => {
  assert.deepEqual(["2026-12-22", TODAY, "2026-12-24", "2026-12-30", "2027-01-02"].map(day => friendlyDay(day, "ar", TODAY)), ["أمس", "اليوم", "غدًا", "30 ديسمبر", "2 يناير 2027"]);
  assert.deepEqual(["2026-12-22", TODAY, "2026-12-24", "2026-12-30", "2027-01-02"].map(day => friendlyDay(day, "en", TODAY)), ["Yesterday", "Today", "Tomorrow", "December 30", "January 2, 2027"]);
  assert.equal(friendlyDay("2026-12-31", "ar", "2026-12-31"), "اليوم"); assert.equal(friendlyDay("2027-01-01", "en", "2026-12-31"), "Tomorrow");
  assert.deepEqual([friendlyTime("15:30", "ar"), friendlyTime("00:05", "en").replace(/\s/gu, " ")], ["3:30 م", "12:05 AM"]);
});
test("a message shows friendly dates, and a date the student wrote in a title stays as written", () => {
  const show = (text: string, locale: "ar" | "en") => withoutIsolates(friendlyText(text, locale, TODAY)).replace(/\u202f/gu, " ");
  assert.equal(show(companionTone.taskCreated("ar", EN, TODAY), "ar"), `أضفت «${EN}» لليوم`);
  assert.equal(show(companionTone.taskCreated("ar", EN, "2026-12-24"), "ar"), `أضفت «${EN}» ليوم الغد`);
  assert.equal(show(companionTone.taskCreated("ar", EN, "2026-12-30"), "ar"), `أضفت «${EN}» ليوم 30 ديسمبر`);
  assert.equal(show(companionTone.blockPlaced("ar", AR, TODAY, "17:00"), "ar"), `أصبح موعد «${AR}» الساعة 5:00 م اليوم.`);
  assert.equal(show(companionTone.blockPlaced("en", AR, "2026-12-24", "17:00"), "en"), `Done — ${AR} is at 5:00 PM tomorrow.`);
  assert.equal(show(companionTone.taskCreated("en", EN, TODAY), "en"), `Done — ${EN} is on your list for today`);
  assert.equal(show(`${isolate(EN)} (${TODAY}، اليوم)`, "ar"), `${EN} (اليوم)`);
  assert.equal(show(`${isolate(EN)} (2026-12-20، متأخرة)`, "ar"), `${EN} (20 ديسمبر، متأخرة)`);
  assert.equal(show(`${isolate("Report 2026-12-23 at 15:30")} (${TODAY})`, "en"), "Report 2026-12-23 at 15:30 (Today)");
});
test("the assistant card formats its own day and time, and the model gets the text without the marks", () => {
  const panel = read("../src/features/study-companion/panel.tsx");
  for (const part of ["day(call.args.day)", "time(call.args.time)", "shown(message.card.detail)", "shown(option.label)", "withoutIsolates(item.text)"]) assert.ok(panel.includes(part), part);
});
test("the next step comes before the optional note on the result screen", () => {
  const timer = read("../src/features/focus/timer.tsx"), result = timer.slice(timer.indexOf("className={styles.result}>"));
  const at = (part: string) => { const index = result.indexOf(part); assert.ok(index > 0, part); return index; };
  assert.ok(at('startBreak("short")') < at("<ReflectionEditor")); assert.ok(at("onClick={reset}") < at("<ReflectionEditor")); assert.ok(at("<ReflectionEditor") < at("<GoalCard"));
});
test("both legal documents carry the approved date in both languages, and the notice is the approved one", () => {
  for (const [name, document] of Object.entries({ privacy, terms })) { assert.equal(document.ar.updated, "آخر تحديث: 24 ديسمبر 2026", name); assert.equal(document.en.updated, "Last updated: 24 December 2026", name); }
  assert.match(AI_NOTICE.ar, /^لا تكتب معلومات شخصية أو حساسة\./);
});
