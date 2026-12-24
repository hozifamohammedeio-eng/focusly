// Fixes from the manual TEST pass: provider errors, sibling keys, the off-screen PDF node, Arabic wording.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { ApiError } = await import("@google/genai");
const { companionProviderBusy, providerFailureKind } = await import("../src/features/study-companion/provider.ts");
const { dayCount } = await import("../src/features/i18n/plural.ts");
const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const apiError = (status) => new ApiError({ status, message: "secret student text" });

test("overload, deadline and our own timeout all read as 'busy', not as 'I did not understand'", () => {
  for (const status of [429, 503, 504]) assert.equal(companionProviderBusy(apiError(status)), true, String(status));
  for (const name of ["AbortError", "TimeoutError"]) assert.equal(companionProviderBusy(Object.assign(new Error("x"), { name })), true, name);
  for (const other of [apiError(400), apiError(500), new Error("bad json"), null]) assert.equal(companionProviderBusy(other), false);
});
test("the server log carries only the error kind and status", () => {
  const logged = providerFailureKind(apiError(503));
  assert.deepEqual(Object.keys(logged), ["name", "status"]); assert.equal(logged.status, 503);
  assert.doesNotMatch(JSON.stringify(logged), /secret/);
});
test("Arabic uses أيام only for 3 to 10 and يومًا for 11 to 99", () => {
  const ar = [0, 1, 2, 3, 10, 11, 100, 103].map((n) => dayCount(n, "ar"));
  assert.deepEqual(ar, ["0 يوم", "يوم واحد", "يومان", "3 أيام", "10 أيام", "11 يومًا", "100 يوم", "103 أيام"]);
  assert.equal(dayCount(1, "en"), "1 day"); assert.equal(dayCount(2, "en"), "2 days");
});
test("the completion card and the reflection editor no longer share a React key", () => {
  const timer = read("../src/features/focus/timer.tsx");
  assert.match(timer, /<CompletionMoment key=\{`moment-\$\{session\.id\}`\}/);
  assert.match(timer, /<ReflectionEditor key=\{`reflection-\$\{session\.id\}`\}/);
});
test("the off-screen PDF copy lives in <body>, and a rate-limit answer is not logged as an error", () => {
  const report = read("../src/features/focus/weekly-ai-report.tsx");
  assert.match(report, /createPortal\(\s*<div\s+aria-hidden="true"[\s\S]*?left: "-10000px"[\s\S]*?document\.body,\s*\) : null\}/);
  assert.match(report, /if \(!limited\) console\.error\("Weekly report error"/);
});
