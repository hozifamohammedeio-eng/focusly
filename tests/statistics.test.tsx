import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import { statisticsWeek, subjectShare, weeklyGoal, wholeMinutes } from "../src/features/focus/statistics-view";
import { dashboardFocusWeek } from "../src/features/dashboard/overview";
import { groupSessions, weekDays, type Progress } from "../src/features/focus/logic";
import { dayInZone, weekStart, type Subject } from "../src/features/planning/logic";
import type { Reflection } from "../src/features/study-continuity/model";

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "./actions" && context.parentURL?.includes("study-continuity/reflections"))
    return { url: "data:text/javascript,export const saveReflection=async()=>false;export const sessionReflection=async()=>null;", shortCircuit: true };
  return nextResolve(specifier, context);
}, load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const { StatisticsExperience, PointsGuide } = await import("../src/app/app/statistics/statistics-experience");

const progress: Progress = {
  zone: "Africa/Cairo", today: "2026-10-01", weekStart: "2026-09-26", streak: 2,
  totalSeconds: 7200, totalSessions: 4,
  days: [{ day: "2026-09-26", seconds: 1800, sessions: 1 }, { day: "2026-10-01", seconds: 1200, sessions: 1 }],
  subjects: [{ subject_id: "math", seconds: 3600 }, { subject_id: null, seconds: 2400 }, { subject_id: "deleted", seconds: 1200 }],
  recent: [{ id: "session-1", subject_id: null, duration_seconds: 1200, ended_at: "2026-10-01T12:00:00Z" }],
};
const subjects = [{ id: "math", name: "Mathematics" }] as Subject[];
type Extra = Partial<Omit<Parameters<typeof StatisticsExperience>[0], "progress" | "subjects">>;
function html(data: Progress, locale: "en" | "ar" = "en", extra: Extra = {}) {
  return renderToStaticMarkup(<LocaleProvider initial={locale}><StatisticsExperience progress={data} subjects={subjects} {...extra} /></LocaleProvider>);
}
const guide = (locale: "en" | "ar", newCity: boolean) => renderToStaticMarkup(<PointsGuide locale={locale} newCity={newCity} />);

test("Statistics uses the Dashboard focus source and Saturday–Friday saved-zone week", () => {
  const result = statisticsWeek(progress);
  assert.equal(weekStart(progress.today), "2026-09-26");
  assert.equal(result.days[0]?.day, "2026-09-26");
  assert.equal(result.days[6]?.day, "2026-10-02");
  assert.deepEqual(result.days, weekDays(progress));
  assert.equal(result.seconds, 3000);
  assert.equal(result.sessions, 2);
  assert.equal(result.activeDays, 2);
  assert.equal(result.streak, dashboardFocusWeek(progress).streak);
  assert.equal(result.seconds, dashboardFocusWeek(progress).weekSeconds);
  assert.equal(dayInZone("2026-09-30T22:30:00Z", progress.zone), progress.today);
  const grouped = groupSessions([{ completed: true, duration_seconds: 1200, ended_at: "2026-09-30T22:30:00Z", subject_id: null }], progress.zone);
  assert.equal(grouped.days.get(progress.today), 1200);
});

test("weekly visualization names all seven days, marks today and keeps zero honest", () => {
  const rendered = html(progress);
  assert.equal((rendered.match(/role="listitem"/g) ?? []).length, 7);
  assert.match(rendered, /Saturday: 30 min/);
  assert.match(rendered, /Thursday: 20 min, Today/);
  assert.match(rendered, /Friday: 0 min/);
  assert.match(rendered, /<dt>Sessions<\/dt><dd>2<\/dd>.*<dt>Study days<\/dt><dd>2 <small>of 7<\/small>.*<dt>Streak<\/dt><dd>2 <small>days<\/small>/);
  assert.doesNotMatch(rendered, /from last week|vs last week|\+18%/i);
});

test("the days add up to the week, and the subjects to the total", () => {
  assert.deepEqual(wholeMinutes([2020, 210]), [34, 3], "33:40 and 3:30 are 37 minutes together");
  for (const parts of [[], [0, 0], [59], [59, 59, 59], [30, 30], [61, 119, 0, 3599, 59, 1, 1500]]) {
    const shown = wholeMinutes(parts);
    assert.equal(shown.reduce((sum, value) => sum + value, 0), Math.floor(parts.reduce((sum, value) => sum + value, 0) / 60));
    shown.forEach((value, index) => assert.ok(Math.abs(value - parts[index]! / 60) < 1, "never a whole minute away from the truth"));
  }
  const week = { ...progress, days: [{ day: "2026-09-26", seconds: 2020, sessions: 1 }, { day: "2026-10-01", seconds: 210, sessions: 1 }] };
  const rendered = html(week);
  assert.match(rendered, /<span>37<\/span><small>min<\/small>/); assert.match(rendered, /Saturday: 34 min/); assert.match(rendered, /Thursday: 3 min, Today/);
  assert.match(html({ ...progress, days: [{ day: "2026-09-26", seconds: 40, sessions: 1 }] }), /Saturday: Less than 1 min/);
});

test("the Arabic streak is a word for one and two, and a number from three", () => {
  assert.match(html(progress, "ar"), /<dt>السلسلة<\/dt><dd><span class="word">يومان<\/span>/);
  assert.match(html({ ...progress, streak: 1 }, "ar"), /<span class="word">يوم واحد<\/span>/);
  assert.match(html({ ...progress, streak: 3 }, "ar"), /<dd>3 <small>أيام<\/small>/); assert.match(html({ ...progress, streak: 11 }, "ar"), /<dd>11 <small>يومًا<\/small>/);
});

test("subject shares preserve unassigned and removed-subject attribution", () => {
  assert.equal(subjectShare(2400, 7200), 33);
  assert.equal(subjectShare(0, 0), 0);
  const rendered = html(progress);
  assert.match(rendered, /Mathematics/);
  assert.match(rendered, /General \/ Unassigned/);
  assert.match(rendered, /Removed subject/);
  assert.match(rendered, /33%/);
  assert.match(rendered, /role="progressbar"/);
});

test("new users see a useful next action instead of a zero-card grid", () => {
  const rendered = html({ ...progress, totalSeconds: 0, totalSessions: 0, days: [], subjects: [], recent: [], streak: 0 }, "en", { dailyGoal: 120, report: <p>REPORT</p> });
  assert.match(rendered, /Your week starts here/);
  assert.doesNotMatch(rendered, /REPORT|Recent sessions|Your subjects/, "no empty cards");
  assert.match(rendered, /href="\/app\/focus"/);
  assert.doesNotMatch(rendered, /role="progressbar"|0 min/);
  assert.match(rendered, /How are points and coins counted\?/);
});

test("a genuine zero-study week remains distinct from unavailable progress", () => {
  const rendered = html({ ...progress, days: [], streak: 0 });
  assert.match(rendered, /No Focus sessions this week yet/);
  assert.match(rendered, /Focus this week<\/span><span>0<\/span><small>min<\/small>/);
  assert.doesNotMatch(rendered, /Your week starts here/);
  const source = readFileSync(new URL("../src/features/focus/data.ts", import.meta.url), "utf8");
  assert.match(source, /if \(result\.error \|\| !result\.data\) throw new Error\("Progress unavailable"\)/);
});

test("resource explanation and bilingual RTL rendering stay lightweight", () => {
  const ar = html(progress, "ar");
  assert.match(html(progress), /<button type="button"[^>]*aria-haspopup="dialog">How are points and coins counted\?<\/button>/);
  const old = guide("en", false);
  assert.match(old, /XP/);
  assert.match(old, /Coins/);
  assert.match(old, /Construction Points/);
  assert.match(old, /href="\/app\/city"/);
  assert.match(ar, /dir="rtl"/);
  assert.match(ar, /موادك/);
  assert.match(ar, /عام \/ بدون مادة/);
});

test("the points and coins sheet says what the code really does", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const city = read("../supabase/migrations/20261222120000_city_v2_floors.sql"), focus = read("../supabase/migrations/20260925192000_focusly2_focus_rewards.sql");
  const seconds = Number(city.match(/min_floor_seconds integer not null default (\d+)/)![1]), cap = Number(city.match(/daily_floor_cap integer not null default (\d+)/)![1]);
  assert.match(focus, /reward_coins :=\s*floor\(\s*whole_minutes \/ 5\.0/);
  for (const locale of ["ar", "en"] as const) {
    const text = guide(locale, true);
    assert.match(text, new RegExp(locale === "ar" ? `${seconds / 60} دقيقة أو أكثر تبني طابقًا واحدًا.*حتى ${cap} طوابق في اليوم` : `${seconds / 60} minutes or more builds one floor.*up to ${cap} floors a day`));
    assert.match(text, locale === "ar" ? /عملة عن كل 5 دقائق.*ولا تبني طوابق/ : /1 coin for every 5 minutes.*don&#x27;t build floors/);
    assert.doesNotMatch(text, /Construction Points|نقاط البناء|تلقائي|automatic/, "the new city has neither");
  }
});

test("the goal bar uses the goal the student saved, and is hidden without one", () => {
  assert.deepEqual(weeklyGoal(3000, 120), { goalSeconds: 50400, percent: 6 });
  for (const none of [null, undefined, 0]) assert.equal(weeklyGoal(3000, none), null);
  assert.match(html(progress, "ar", { dailyGoal: 120 }), /aria-valuenow="6"[^>]*>.*6% من هدفك.*الهدف 14 س/);
  assert.match(html({ ...progress, days: [{ day: "2026-09-26", seconds: 90000, sessions: 9 }] }, "en", { dailyGoal: 120 }), /aria-valuenow="100"[^>]*>.*179% of your goal/, "the bar stops at full, the number stays true");
  assert.doesNotMatch(html(progress), /of your goal|Weekly goal/);
});

test("the page reads: the week, the weekly report, then subjects and sessions", () => {
  const rendered = html(progress, "en", { report: <p>REPORT</p> });
  const at = ["This week", 'role="list"', "REPORT", "Your subjects", "Recent sessions", "How are points and coins counted?"].map(part => rendered.indexOf(part));
  assert.ok(at.every(index => index > -1)); assert.deepEqual(at, [...at].sort((a, b) => a - b));
});

test("a subject the student marked for review carries a small tag, and nothing else does", () => {
  const row: Reflection = { sessionId: "a", taskId: null, subjectId: "math", note: "", assessment: "revisit", title: null, endedAt: "2026-09-30T12:00:00Z" };
  const rendered = html(progress, "en", { reflections: [row] });
  assert.equal((rendered.match(/>To review<\/button>/g) ?? []).length, 1);
  assert.match(rendered, /Mathematics<\/bdi><button[^>]*aria-haspopup="dialog"[^>]*aria-label="To review: [^"]*Mathematics/);
  assert.doesNotMatch(html(progress, "en", { reflections: [{ ...row, assessment: "understood" }] }), /To review/);
  assert.match(html(progress, "en", { reflections: null }), /unavailable right now/, "unread notes are not shown as nothing to review");
});

test("three recent sessions first, the rest on request", () => {
  const recent = Array.from({ length: 5 }, (_, i) => ({ id: `s${i}`, subject_id: "math", duration_seconds: 1500, ended_at: "2026-10-01T12:00:00Z" }));
  const rendered = html({ ...progress, recent });
  assert.equal((rendered.match(/<li><div class="grow">/g) ?? []).length, 3);
  assert.match(rendered, /aria-expanded="false"[^>]*>Show more/);
  assert.doesNotMatch(html({ ...progress, recent: recent.slice(0, 3) }), /Show more/);
});

test("the created report shows its period and a short summary built from its own content", async () => {
  const { changeText, reportPeriod, reportSummary } = await import("../src/features/focus/weekly-ai-report");
  // The function answers with full timestamps; the days are the reader's own.
  const row = (from: string | undefined, to: string, more = {}) => ({ ...(from === undefined ? {} : { period_start: from }), period_end: to, ...more }) as Parameters<typeof reportPeriod>[0];
  // Seven dates, today included: the window of 7 × 24 hours touches an eighth.
  assert.equal(reportPeriod(row("2026-12-17T12:46:15.337+00:00", "2026-12-24T12:46:15.337+00:00"), false, "Africa/Cairo"), "Dec 18 – 24, 2026");
  assert.equal(reportPeriod(row("2026-12-17T22:30:00Z", "2026-12-24T22:30:00Z"), false, "Africa/Cairo"), "Dec 19 – 25, 2026");
  assert.match(reportPeriod(row("2026-12-17T12:46:15Z", "2026-12-24T12:46:15Z"), true, "Africa/Cairo")!, /18.*24 ديسمبر 2026/);
  for (const bad of [undefined, "", "nonsense"]) assert.equal(reportPeriod(row(bad, "2026-12-24T12:46:15Z"), true, "Africa/Cairo"), null);
  // The function's own seven days win; time from the part of the eighth day is in the total, so then the hours are named.
  const days = Array.from({ length: 7 }, (_, i) => ({ date: `2026-12-${18 + i}`, minutes: i === 5 ? 34 : i === 6 ? 3 : 0 }));
  const saved = (total: number, sessions: number) => row("2026-12-17T12:46:15Z", "2026-12-24T12:46:15Z", { source_summary: { days }, report: { metrics: { total_minutes: total, focus_sessions: sessions } } });
  assert.equal(reportPeriod(saved(37, 2), false, "Africa/Cairo"), "Dec 18 – 24, 2026"); assert.equal(reportPeriod(saved(36, 2), false, "Africa/Cairo"), "Dec 18 – 24, 2026");
  assert.match(reportPeriod(saved(62, 3), false, "Africa/Cairo")!, /December 17.*2:46 PM.*December 24.*2:46 PM/);
  assert.deepEqual([35, 2, 1, 0, -2, -5].map(n => changeText(n, true)), ["أكثر بـ35 دقيقة", "أكثر بدقيقتين", "أكثر بدقيقة واحدة", "بدون تغيير", "أقل بدقيقتين", "أقل بـ5 دقائق"]);
  assert.deepEqual([35, 0, -5].map(n => changeText(n, false)), ["+35 min", "No change", "-5 min"]);
  const content = { metrics: { best_day: { date: "2026-12-23", minutes: 75 }, subjects: [{ name: "Physics", minutes: 20 }, { name: "Mathematics", minutes: 55 }] }, next_week: ["Study on three days."] } as unknown as Parameters<typeof reportSummary>[0];
  assert.deepEqual(reportSummary(content, false), [["Strongest day", "Wednesday, 1h 15m"], ["Top subject", "Mathematics"], ["For next week", "Study on three days."]]);
  assert.deepEqual(reportSummary({ metrics: { best_day: { date: "2026-12-23", minutes: 0 }, subjects: [] }, next_week: [] } as unknown as Parameters<typeof reportSummary>[0], true), [], "an empty week claims nothing");
});

test("the PDF is drawn with real colours: a canvas can't read a CSS variable", () => {
  const source = readFileSync(new URL("../src/features/focus/weekly-ai-report.tsx", import.meta.url), "utf8");
  const pdf = source.slice(source.indexOf("async function downloadPdf"), source.indexOf("pdf.save("));
  assert.match(pdf, /const paper = "#ffffff"/);
  assert.match(pdf, /onclone: [^\n]*dataset\.light = "day"/, "a report to print is never a dark sheet");
  assert.match(pdf, /backgroundColor: paper/); assert.match(pdf, /fillStyle = paper/);
  assert.doesNotMatch(pdf, /var\(--/);
});

test("responsive, focus and reduced-motion styles are present without a chart package", () => {
  const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
  const frame = read("../src/styles/pages.module.css"), liquid = read("../src/styles/liquid.css");
  assert.match(read("../src/app/app/statistics/statistics.module.css"), /repeat\(7, minmax\(0, 1fr\)\)/, "seven days share any width");
  assert.match(frame, /min-width: 680px/);
  assert.match(frame, /min-width: 1024px/);
  assert.match(frame, /:is\(a, button, summary\):focus-visible \{ outline: 2px solid var\(--fx-accent-text\)/);
  assert.match(liquid, /prefers-reduced-motion: reduce\) \{[^}]*\.lq-tube > span \{ animation: none; \}/);
});
