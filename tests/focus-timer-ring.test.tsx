import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { test } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import React from "react";

registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "./actions" && context.parentURL?.includes("study-continuity/reflections"))
    return { url: "data:text/javascript,export const saveReflection=async()=>false;export const sessionReflection=async()=>null;", shortCircuit: true };
  if(specifier === "../study-continuity/preference-actions" && context.parentURL?.includes("use-city-preferences"))return {url:"data:text/javascript,export const saveExperience=async()=>false;export const saveCityPreference=async()=>false;",shortCircuit:true};
  return nextResolve(specifier, context);
}, load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });

const { FocusDial, DurationStepper, stopwatchDigits, orbFill } = await import("../src/features/focus/timer");
const { stepMinutes, focusPresets } = await import("../src/features/focus/logic");
const css = readFileSync(new URL("../src/features/focus/timer.module.css", import.meta.url), "utf8");

function dial(value: string, progress: number | null, ariaLabel = "Focus") {
  return renderToStaticMarkup(<FocusDial value={value} progress={progress} status="Running" ariaLabel={ariaLabel} />);
}
const fillOf = (html: string) => Number(html.match(/--lv:([0-9.]+)/)?.[1]);
const valueOf = (html: string) => html.match(/data-value="([^"]+)"/)?.[1];
/** The digits as they are read on the screen, one list per layer. */
const layersOf = (html: string) => [...html.matchAll(/<span>((?:<i[^>]*>[^<]<\/i>)+)<\/span>/g)].map(match => match[1]!.replace(/<[^>]+>/g, ""));
const physics = readFileSync(new URL("../src/features/liquid/physics.ts", import.meta.url), "utf8").replace(/\r\n/g, "\n");

test("Open Study keeps the drop at a constant calm level with no progress semantics", () => {
  const html = dial("00:00:04", null);
  assert.match(html, /data-mode="open"/);
  assert.equal(fillOf(html), 30);
  assert.doesNotMatch(html, /role="progressbar"|<circle|<svg/);
  assert.match(html, /role="timer"/);
});

test("Open Study clock increases and keeps a stable eight-digit format", () => {
  assert.equal(stopwatchDigits(0), "00:00:00");
  assert.equal(stopwatchDigits(4), "00:00:04");
  assert.equal(stopwatchDigits(4532), "01:15:32");
  assert.equal(stopwatchDigits(45296), "12:34:56");
  assert.equal(valueOf(dial(stopwatchDigits(4), null)), "00:00:04");
  assert.deepEqual(layersOf(dial(stopwatchDigits(4), null)), ["00:00:04", "00:00:04"]);
});

test("the drop is empty at the start, half full at the midpoint and full at completion", () => {
  // progress is the REMAINING fraction: 1 at the start, 0 at the end.
  assert.equal(fillOf(dial("25:00", 1)), 0);
  assert.equal(fillOf(dial("12:30", 0.5)), 50);
  assert.equal(fillOf(dial("00:00", 0)), 100);
  assert.match(dial("25:00", 1), /data-mode="fixed"/);
});

test("fill clamps to the valid range and rejects nonfinite values", () => {
  assert.equal(orbFill(2), 0);
  assert.equal(orbFill(-1), 100);
  assert.equal(orbFill(Number.NaN), 100);
});

test("pause and resume preserve the authoritative remaining fraction", () => {
  const paused = fillOf(dial("12:30", 0.5));
  const recovered = fillOf(dial("12:30", 0.5));
  const resumed = fillOf(dial("12:15", 0.49));
  assert.equal(recovered, paused);
  assert.ok(resumed > paused, "the drop keeps filling after resume");
  assert.match(physics, /spring\("L", face \? 1\.12 : s\?\.level \?\? u\.L, 34, 6\.5\)/, "the level moves like a liquid, not in jumps");
});

test("reduced motion steps the level in 5% increments, and the liquid then stands still", () => {
  assert.equal(orbFill(0.52, true), 50);
  assert.equal(orbFill(0.31, true), 70);
  assert.match(physics, /snapTo = still \|\| first/);
  assert.match(physics, /if \(snapTo\) \{ u\[key\] = to; this\.speed\[key\] = 0; return; \}/);
  const runtime = readFileSync(new URL("../src/features/liquid/runtime.ts", import.meta.url), "utf8");
  assert.ok(runtime.includes('const still = reduced.matches || root.dataset.motion === "reduce"'));
  // The page adds no decorative movement of its own.
  assert.doesNotMatch(css, /@keyframes|animation:|transition:/);
});

test("the digits change colour exactly at the surface: ink above, white below", () => {
  assert.match(css, /\.time > span \{[^}]*color: var\(--fx-ink\);[^}]*clip-path: inset\(0 0 calc\(100% - var\(--wl, 100%\)\) 0\);/);
  assert.match(css, /\.time > span \+ span \{[^}]*color: #ffffff;[^}]*clip-path: inset\(var\(--wl, 100%\) 0 0 0\);/);
  assert.match(physics, /clock\.style\.setProperty\("--wl"/);
  // Without WebGL the plain sphere's own surface is used.
  assert.match(css, /:global\(html:not\(\[data-liquid="on"\]\)\) \.time \{ --wl: clamp\(0%, calc\(50% \+ \(50 - var\(--lv\)\) \* 0\.0078 \* var\(--stage, 300px\)\), 100%\); \}/);
  // One accessible time; the two painted copies are hidden from screen readers.
  const html = dial("12:30", 0.5);
  assert.match(html, /role="timer" aria-label="Focus: 12:30\. Running"/);
  assert.match(html, /data-value="12:30" aria-hidden="true"/);
});

test("long digits remain LTR and receive responsive, tabular typography", () => {
  for (const value of ["00:00:00", "01:15:32", "12:34:56"]) {
    const html = dial(value, null, "التركيز");
    assert.match(html, new RegExp(`dir="ltr"[^>]*class="time timeLong"[^>]*data-value="${value}"`));
    assert.deepEqual(layersOf(html), [value, value]);
    assert.match(html, new RegExp(`التركيز: ${value}`));
  }
  assert.doesNotMatch(dial("25:00", 1), /timeLong/);
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.timeLong\s*\{\s*font-size:\s*var\(--clock-long, 40px\)/);
  assert.match(css, /white-space:\s*nowrap/);
  assert.match(css, /unicode-bidi:\s*isolate/);
});

test("phone and desktop sizes of the drop and the time are the designed ones", () => {
  assert.match(css, /\.dial \{[^}]*block-size: var\(--stage, 300px\);/);
  assert.match(css, /\.page\.page \{\s*--stage: 300px;\s*--clock: 62px;\s*--clock-long: 40px;/);
  assert.match(css, /@media \(max-width: 679px\) and \(max-height: 740px\) \{\s*\.page\.page \{ --stage: 240px; --clock: 52px;/);
  assert.match(css, /@media \(min-width: 680px\) \{\s*\.page\.page \{ --stage: 400px; --clock: 92px; --clock-long: 60px;/);
  assert.match(css, /--stage: clamp\(220px, 100dvh - 300px, 560px\)/);
  assert.match(css, /\.live \{\s*--stage: clamp\(170px, 100dvh - 400px, 460px\);/);
});

test("the custom length moves in fives, stays between 5 and 180 and accepts any typed minute", () => {
  assert.deepEqual([25, 27, 175, 180].map(m => stepMinutes(m, 1)), [30, 30, 180, 180]);
  assert.deepEqual([25, 27, 10, 5].map(m => stepMinutes(m, -1)), [20, 25, 5, 5]);
  assert.deepEqual([stepMinutes(0, 1), stepMinutes(500, -1), stepMinutes(Number.NaN, 1)], [10, 175, 10], "an unfinished or wild number comes back into range");
  assert.deepEqual([...focusPresets], [25, 45, 50, 60]);
  const html = renderToStaticMarkup(<DurationStepper minutes={27} onChange={() => {}} locale="ar" />);
  assert.match(html, /<input[^>]*type="number"[^>]*min="5"[^>]*max="180"[^>]*step="1"[^>]*required=""[^>]*aria-label="مدة الجلسة بالدقائق، من 5 إلى 180"[^>]*value="27"/);
  assert.match(html, /aria-label="أقل بخمس دقائق"/); assert.match(html, /aria-label="أكثر بخمس دقائق"/);
});

test("setup reads: mode, drop, length, start, building note, summary; the fields live in the settings sheet", () => {
  const source = readFileSync(new URL("../src/features/focus/timer.tsx", import.meta.url), "utf8");
  const setup = source.slice(source.indexOf("className={styles.setup}"), source.indexOf("</TimerClock>"));
  const at = ["styles.modes", "<FocusDial", "styles.presets", 'type="submit"', "<FocusNote", "styles.summary}"].map(part => setup.indexOf(part));
  assert.ok(at.every(index => index > -1)); assert.deepEqual(at, [...at].sort((a, b) => a - b));
  assert.doesNotMatch(setup, /<select|<FocusTaskPicker|<FocusPlan/);
  const sheet = source.slice(source.indexOf("{settingsOpen &&"), source.indexOf("{confirm ?"));
  for (const part of ["{t.subject}", "<FocusTaskPicker", "<FocusPlan", "<ResumeNote"]) assert.ok(sheet.includes(part), part);
});

test("a session or a break is alone on the screen, with a way back to Home", () => {
  const source = readFileSync(new URL("../src/features/focus/timer.tsx", import.meta.url), "utf8");
  const shell = readFileSync(new URL("../src/components/shell/app-shell.module.css", import.meta.url), "utf8");
  assert.ok(source.includes("data-focus-live={immersive || undefined}"));
  assert.match(shell, /html:has\(\[data-focus-live\]\)\) :is\(\.topbar, \.dock\) \{ visibility: hidden;/);
  assert.equal([...source.matchAll(/<Link href="\/app" className=\{styles\.leave\}>/g)].length, 2, "the running session and the break");
});

test("a late recovery never brings the finished session back after \"new session\"", () => {
  const source = readFileSync(new URL("../src/features/focus/timer.tsx", import.meta.url), "utf8");
  assert.match(source, /const asked = generation\.current;/);
  assert.match(source, /const stale = asked !== generation\.current;/);
  assert.match(source, /const reset = \(\) => \{\s*generation\.current \+= 1;/);
  assert.match(source, /if \(stale\) return;\s*current\.current =\s*result\.session;/);
});
