import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";
import ts from "typescript";
import { fileURLToPath } from "node:url";
import { explainPlan } from "../src/features/ai-planner/explain";
import { city3dCopy } from "../src/features/i18n/city3d";
import { arabicCount, dayCount, minuteCount } from "../src/features/i18n/plural";
import { challengesCopy } from "../src/features/i18n/challenges";
import { dashboardCopy } from "../src/features/i18n/dashboard";
import { statisticsCopy } from "../src/features/i18n/statistics";
import { companionCopy } from "../src/features/study-companion/copy";
import { fastDecision } from "../src/features/study-companion/tools/fast-path";
import { directToolCommand, resolveDay } from "../src/features/study-companion/tools/registry";
import type { AgentSnapshot } from "../src/features/study-companion/tools/snapshot";

const root = fileURLToPath(new URL("../", import.meta.url));
/**
 * Every Arabic text the app shows is Modern Standard Arabic, the legal pages included. Only the files that must
 * UNDERSTAND what a student types (input matching, and the examples in the model prompt) may hold dialect.
 */
const ALLOWED = new Set([
  "src/features/study-companion/tools/fast-path.ts", "src/features/study-companion/tools/registry.ts",
  "src/features/study-companion/tools/resolve.ts", "src/features/study-companion/agent-provider.ts",
]);
const WORDS = ["مش", "دلوقتي", "عايز", "عايزة", "اللي", "علشان", "عشان", "لسه", "النهارده", "النهاردة", "امبارح", "بكرة", "بكره", "كده",
  "إزاي", "ازاي", "مفيش", "زي", "ده", "دي", "دول", "إيه", "ايه", "تاني", "تانية", "تالت", "تلات", "كمان", "شوية", "بس", "جوه", "برّه", "عندك", "معاك",
  "حاجة", "حاجات", "شوف", "خلّي", "خلي", "خلينا", "خلّينا", "خد", "خُد", "ضيف", "لأ", "أنهي", "تحب", "تقدر", "الدور", "أدوار", "لحد", "قدامك",
  "وبعدين", "لوحدها", "كويس", "كويسة", "أكتر", "سوا", "ورا", "إنت", "الجاي", "الجاية", "اختار", "اعمل", "بتاع", "بتاعة", "ميعاد", "فاضي", "فاضية",
  "إيميل", "الإيميل", "إيميلك", "ذاكر", "مذاكرة", "المذاكرة", "للمذاكرة", "مذاكرتك", "استنى", "يلا", "قولّي", "دقايق", "بنجهّز", "بنحفظ", "كريستالة",
  "معرفتش", "معرفناش", "هتبني", "هنحفظ", "السر", "اتحفظ", "اتحفظت", "اتبنى", "تمام"];
const DIALECT = new RegExp(`(?<![\\p{L}\\p{M}])[وف]?(?:${WORDS.join("|")})(?![\\p{L}\\p{M}])`, "u");
const ARABIC = /[\u0600-\u06ff]/u;

function files(dir: string): string[] {
  return readdirSync(join(root, dir), { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? files(`${dir}/${entry.name}`)
    : /\.(?:ts|tsx|js)$/u.test(entry.name) ? [`${dir}/${entry.name}`] : []);
}
/** Text in strings, templates and JSX; regular expressions and comments are not shown to anyone. */
function texts(file: string): { line: number; text: string }[] {
  const source = ts.createSourceFile(file, readFileSync(join(root, file), "utf8"), ts.ScriptTarget.Latest, true, file.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const found: { line: number; text: string }[] = [];
  const visit = (node: ts.Node) => {
    if ((ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node) || ts.isJsxText(node)) && ARABIC.test(node.text))
      found.push({ line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1, text: node.text.trim() });
    ts.forEachChild(node, visit);
  };
  visit(source);
  return found;
}
const shown = [...files("src"), ...files("supabase/functions"), "public/sw.js"].filter(file => !ALLOWED.has(file))
  .flatMap(file => texts(file).map(item => ({ ...item, file })));

test("no visible Arabic text uses dialect words", () => {
  assert.ok(shown.length > 1200, `the scan reads the dictionaries and the components (${shown.length})`);
  assert.deepEqual(shown.filter(item => DIALECT.test(item.text)).map(item => `${item.file}:${item.line} ${item.text}`), []);
  // The scan itself works: these must be caught.
  for (const text of ["جرّب تاني.", "مش متاح", "ابدأ دلوقتي", "المواد اللي تذاكرها", "وقت المذاكرة"]) assert.match(text, DIALECT);
  for (const text of ["حان دورك", "عنده", "زيادة", "أحبّ الدراسة"]) assert.doesNotMatch(text, DIALECT);
});
test("Arabic interface text has no emoji", () => {
  assert.deepEqual(shown.filter(item => /\p{Extended_Pictographic}/u.test(item.text)).map(item => `${item.file}:${item.line} ${item.text}`), []);
});
test("counted Arabic nouns follow the number", () => {
  const floors = { one: "طابق واحد", two: "طابقان", few: "طوابق", many: "طابقًا", other: "طابق" };
  assert.deepEqual([1, 2, 3, 10, 11, 60, 100, 103].map(n => arabicCount(n, floors)),
    ["طابق واحد", "طابقان", "3 طوابق", "10 طوابق", "11 طابقًا", "60 طابقًا", "100 طابق", "103 طوابق"]);
  assert.deepEqual([1, 2, 3, 5, 10, 11, 14, 100].map(n => dayCount(n, "ar")), ["يوم واحد", "يومان", "3 أيام", "5 أيام", "10 أيام", "11 يومًا", "14 يومًا", "100 يوم"]);
  assert.deepEqual([1, 2, 3, 10, 11, 37, 100].map(n => minuteCount(n, "ar")), ["دقيقة واحدة", "دقيقتان", "3 دقائق", "10 دقائق", "11 دقيقة", "37 دقيقة", "100 دقيقة"]);
  assert.deepEqual([1, 2, 3, 10, 11].map(n => statisticsCopy.ar.sessionCount(n)), ["جلسة واحدة", "جلستان", "3 جلسات", "10 جلسات", "11 جلسة"]);
  assert.deepEqual([60, 120, 180, 660, 90].map(m => city3dCopy.ar.minutes(m)), ["ساعة واحدة", "ساعتان", "3 ساعات", "11 ساعة", "1.5 ساعة"]);
  assert.deepEqual([5, 120].map(n => dashboardCopy.ar.ofGoal(String(n))), ["من 5 دقائق اليوم", "من 120 دقيقة اليوم"]);
  assert.equal(challengesCopy.ar.of("1", "2", challengesCopy.ar.entries.daily_tasks_2.unit), "1 من مهمتين"); assert.equal(challengesCopy.ar.of("1", "2", challengesCopy.ar.entries.weekly_subjects_2.unit), "1 من مادتين");
  assert.equal(challengesCopy.ar.of("5", "25", "دقيقة"), "5 من 25 دقيقة");
  const t = city3dCopy.ar;
  assert.equal(t.floorsOf(3, false), "من 3 طوابق"); assert.equal(t.floorsOf(60, false), "من 60 طابقًا");
  assert.equal(t.minutes(2), "دقيقتان"); assert.equal(t.plan.willOpen(2), "ستبني هذه الجلسة طابقًا إذا أكملت دقيقتين");
  assert.equal(t.locked(2, true), "أكمل مبنيين لمتابعة البرج"); assert.equal(t.locked(5, false), "أكمل 5 مبانٍ لبدء البرج");
  const greeting = companionCopy.ar.greetingTasks;
  assert.deepEqual([1, 2, 4, 12].map(n => greeting(n).split(" اليوم")[0]), ["لديك مهمة", "لديك مهمتان", "لديك 4 مهام", "لديك 12 مهمة"]);
});

const snapshot = { today: "2026-10-04", zone: "Africa/Cairo", tasks: [], blocks: [], subjects: [], schedule: [], reminders: [] } as unknown as AgentSnapshot;
const decide = (text: string) => fastDecision(text, snapshot, { page: "tasks", memory: {} })?.calls[0];
test("the companion's suggested messages are recognised, in the new and in the old wording", () => {
  const panel = readFileSync(join(root, "src/features/study-companion/panel.tsx"), "utf8");
  for (const text of ["اعرض مهام اليوم", "اعرض جدول الغد"]) assert.ok(panel.includes(`"${text}"`), `the panel sends: ${text}`);
  for (const text of ["اعرض مهام اليوم", "مهام اليوم", "مهامي النهاردة", "My tasks today"])
    assert.deepEqual(decide(text), { tool: "list_tasks", args: { day: "today" } }, text);
  for (const text of ["اعرض جدول الغد", "إيه اللي عندي بكرة؟", "What do I have tomorrow?"])
    assert.deepEqual(decide(text), { tool: "read_day", args: { day: "tomorrow" } }, text);
});
test("the reminder example works as written, in the new and in the old wording", () => {
  const example = /مثال: (.+)\.$/u.exec(companionCopy.ar.reminderPrompt)?.[1];
  assert.equal(example, "ذكّرني بمراجعة الكيمياء غدًا الساعة 6 مساءً");
  assert.deepEqual(decide(example!), { tool: "create_reminder", args: { title: "مراجعة الكيمياء", day: "tomorrow", time: "18:00" } });
  assert.deepEqual(decide("فكرني بمراجعة الكيمياء بكرة الساعة 6 م"), { tool: "create_reminder", args: { title: "مراجعة الكيمياء", day: "tomorrow", time: "18:00" } });
  assert.deepEqual(decide("ذكرني بالواجب اليوم الساعة 11:30 مساءً"), { tool: "create_reminder", args: { title: "الواجب", day: "today", time: "23:30" } });
  for (const text of ["ذكّرني بالكيمياء غدًا", "ذكرني بالكيمياء غدا", "فكرني بالكيمياء بكرة"]) assert.equal(directToolCommand({ tool: "create_reminder", args: {} }, text), true, text);
  assert.equal(directToolCommand({ tool: "create_block", args: {} }, "أضف جلسة دراسة غدًا"), true);
  for (const word of ["غدًا", "غدا", "بكرة"]) assert.equal(resolveDay(word, "2026-10-04"), "2026-10-05", word);
  assert.equal(resolveDay("بعد غد", "2026-10-04"), "2026-10-06"); assert.equal(resolveDay("السبت القادم", "2026-10-04"), resolveDay("السبت الجاي", "2026-10-04"));
});
test("the model is told to answer in Modern Standard Arabic and still to understand dialect", () => {
  const prompt = readFileSync(join(root, "src/features/study-companion/agent-provider.ts"), "utf8");
  assert.match(prompt, /Modern Standard Arabic/); assert.match(prompt, /may write in Egyptian dialect/); assert.doesNotMatch(prompt, /casual Egyptian/);
});
test("the plan explanation is formal and counts correctly", () => {
  const plan = { sessions: [{ start: "10:00", end: "10:45" }, { start: "11:00", end: "11:45" }] } as unknown as Parameters<typeof explainPlan>[0];
  const input = { locale: "ar", sessionMinutes: 45, dailyMinutes: 120, daysOff: [], preferred: "morning" } as unknown as Parameters<typeof explainPlan>[1];
  const text = explainPlan(plan, input);
  assert.equal(text.summary, "جلستان (إجمالي 90 دقيقة) هذا الأسبوع.");
  assert.ok(text.reasoning.includes("2 من جلستين في فترة الصباح، كما فضّلت."));
});
