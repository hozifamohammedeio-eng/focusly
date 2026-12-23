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

const { FocusDial, stopwatchDigits, orbFill } = await import("../src/features/focus/timer");
const css = readFileSync(new URL("../src/features/focus/timer.module.css", import.meta.url), "utf8");

function dial(value: string, progress: number | null, ariaLabel = "Focus") {
  return renderToStaticMarkup(<FocusDial value={value} progress={progress} status="Running" ariaLabel={ariaLabel} />);
}
const fillOf = (html: string) => Number(html.match(/--orb-fill:([0-9.]+)%/)?.[1]);

test("Open Study renders the orb at a constant calm level with no progress semantics", () => {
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
  assert.match(dial(stopwatchDigits(4), null), /00:00:04/);
});

test("the orb is empty at the start, half full at the midpoint and full at completion", () => {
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
  assert.ok(resumed > paused, "the orb keeps filling after resume");
  assert.match(css, /transition: height 900ms linear/);
});

test("reduced motion steps the level in 5% increments; the Tactile orb has no decorative animation at all and its level transition stops", () => {
  assert.equal(orbFill(0.52, true), 50);
  assert.equal(orbFill(0.31, true), 70);
  assert.ok(css.includes("@media (prefers-reduced-motion: reduce) { .orbFill { transition: none; } }"));
  assert.ok(css.includes('html[data-motion="reduce"]) .orbFill { transition: none; }'));
  // The old waves, bubbles and shine are hidden, not animated.
  assert.ok(css.includes(".orbWave, .orbBubble, .orbShine { display: none; }"));
  assert.ok(!/@keyframes orb(Spin|Rise)/.test(css));
  // The level is an inset well with a flat accent fill, and the digits sit on a raised chip.
  assert.match(css, /\.orb \{[^}]*background: var\(--fx-inset-bg\);[^}]*box-shadow: var\(--fx-shadow-in\);/);
  assert.match(css, /\.orbFill \{[^}]*background: var\(--fx-accent-fill\);/);
  assert.match(css, /\.orb \.time \{[^}]*background: var\(--fx-raised\);/);
});

test("long digits remain LTR and receive responsive, tabular typography", () => {
  for (const value of ["00:00:00", "01:15:32", "12:34:56"]) {
    const html = dial(value, null, "التركيز");
    assert.match(html, new RegExp(`dir="ltr"[^>]*class="time timeLong"[^>]*>${value}`));
    assert.match(html, new RegExp(`التركيز: ${value}`));
  }
  assert.match(css, /font-variant-numeric:\s*tabular-nums/);
  assert.match(css, /\.timeLong\s*\{\s*font-size:\s*clamp\(/);
  assert.match(css, /white-space:\s*nowrap/);
  assert.match(css, /unicode-bidi:\s*isolate/);
});

test("desktop and 390px mobile dial sizes stay within the intended bounds", () => {
  assert.match(css, /\.dial\s*\{[^}]*clamp\(280px, 31vw, 340px\)/);
  assert.match(css, /@media \(max-width: 600px\)[\s\S]*?\.dial\s*\{[^}]*clamp\(220px, 68vw, 280px\)/);
  assert.match(css, /\.timeLong\s*\{\s*font-size:\s*clamp\(1\.65rem, 7\.5vw, 2rem\)/);
});

test("a late recovery never brings the finished session back after \"new session\"", () => {
  const source = readFileSync(new URL("../src/features/focus/timer.tsx", import.meta.url), "utf8");
  assert.match(source, /const asked = generation\.current;/);
  assert.match(source, /const stale = asked !== generation\.current;/);
  assert.match(source, /const reset = \(\) => \{\s*generation\.current \+= 1;/);
  assert.match(source, /if \(stale\) return;\s*current\.current =\s*result\.session;/);
});
