import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { registerHooks } from "node:module";
import test from "node:test";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { landingCopy } from "../src/features/i18n/landing";
import { clockAt, frameAt, type Screen } from "../src/features/landing/run-model";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const { PlannerDemo, CompanionDemo } = await import("../src/features/landing/demos");
const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const phone: Screen = { width: 390, height: 844, layerWidth: 390, layerHeight: 844, rtl: true }, desktop: Screen = { width: 1440, height: 900, layerWidth: 1440, layerHeight: 900, rtl: false };

test("the clock counts one real session: 25:00 down to 00:00, never outside", () => {
  assert.equal(clockAt(0), "25:00"); assert.equal(clockAt(0.215), "25:00");
  assert.equal(clockAt(0.53), "00:00"); assert.equal(clockAt(1), "00:00");
  let before = 1500;
  for (let q = 0; q <= 1; q += 0.01) { const [m, s] = clockAt(q).split(":").map(Number), left = m! * 60 + s!; assert.ok(left <= before && left >= 0); before = left; }
});

test("the moments follow each other: empty, filling, crystal, night, floor", () => {
  for (const screen of [phone, desktop]) {
    assert.deepEqual([frameAt(0, screen).level, frameAt(0, screen).satellites], [0.56, true]);
    assert.equal(frameAt(0.18, screen).level, 0);
    assert.ok(Math.abs(frameAt(0.3725, screen).level - 0.52) < 0.001);
    assert.equal(frameAt(0.54, screen).crystal, false); assert.equal(frameAt(0.55, screen).crystal, true);
    assert.equal(frameAt(0.68, screen).night, 0); assert.equal(frameAt(0.78, screen).night, 1);
    assert.equal(frameAt(0.885, screen).landed, false); assert.equal(frameAt(0.89, screen).landed, true);
    for (let q = 0; q <= 1; q += 0.01) assert.ok(frameAt(q, screen).steps.filter(step => step.opacity > 0.5).length <= 1, "one text at a time");
  }
});

test("the crystal lands exactly on the tower, inside the screen; the drop starts on the side the text leaves free", () => {
  for (const screen of [phone, desktop, { ...desktop, width: 844, height: 390, layerWidth: 844, layerHeight: 390 }]) {
    const f = frameAt(0.885, screen);
    assert.ok(Math.abs(f.x - f.tower.x) < 0.5 && Math.abs(f.y - f.tower.y) < 0.5 && Math.abs(f.size - 34) < 0.5);
    assert.ok(f.tower.x > 0 && f.tower.x < screen.width && f.tower.y > 0 && f.tower.y < screen.height);
  }
  assert.ok(frameAt(0, desktop).x > 720); assert.ok(frameAt(0, { ...desktop, rtl: true }).x < 720); assert.equal(frameAt(0, phone).x, 195);
});

test("both demos are complete in the server HTML and are clearly a draft and a request, never a saved action", () => {
  for (const locale of ["en", "ar"] as const) {
    const t = landingCopy[locale], plan = renderToStaticMarkup(<PlannerDemo t={t.plan} />), chat = renderToStaticMarkup(<CompanionDemo t={t.chat} />);
    for (const [day, name] of t.plan.rows) assert.ok(plan.includes(day) && plan.includes(name));
    assert.ok(plan.includes(t.plan.done) && plan.includes(`</svg>${t.plan.make}`));
    assert.ok(chat.includes(t.chat.request) && chat.includes(t.chat.offer) && chat.includes(`>${t.chat.yes}<`) && chat.includes(`>${t.chat.no}<`));
    assert.ok(!chat.includes(t.chat.added), "nothing is added before the visitor says so");
  }
  assert.doesNotMatch(read("../src/features/landing/demos.tsx"), /fetch\(|actions"|supabase|localStorage|cookie/, "the demos send and keep nothing");
});

test("the first visit is readable without JavaScript and calm with reduced motion", () => {
  const css = read("../src/features/landing/landing.module.css"), page = read("../src/features/landing/landing.tsx"), run = read("../src/features/landing/focus-run.tsx");
  const question = "(scripting: enabled) and (prefers-reduced-motion: no-preference)";
  assert.ok(css.includes(`@media ${question}`) && run.includes(`"${question}"`), "the stylesheet and the script ask the same question");
  assert.match(css, /:global\(html:not\(\[data-motion="reduce"\]\)\)/); assert.match(run, /dataset\.motion !== "reduce"/);
  assert.doesNotMatch(run, /preventDefault|"wheel"|"touchmove"|scrollTo/, "the scroll is never taken over");
  assert.doesNotMatch(page, /^"use client"/);
  assert.ok(!existsSync(new URL("../src/app/loading.tsx", import.meta.url)), "a loading screen above this page would hide it until JavaScript runs");
  assert.match(page, /loading="lazy"/);
});

test("the page promises the city only where the app has it, and keeps every link it had", () => {
  const page = read("../src/features/landing/landing.tsx");
  assert.match(page, /const city = cityV2Live\(\)/);
  assert.match(page, /\{city && <div className=\{styles\.city\}/); assert.match(page, /\{city && <div className=\{`\$\{styles\.step\} \$\{styles\.built\}`\}/);
  for (const href of ["/", "/app", "/login", "/signup", "/privacy", "/terms", "#features", "#how-it-works"]) assert.ok(page.includes(`"${href}"`), href);
  for (const id of ["features", "how-it-works"]) assert.ok(page.includes(`id="${id}"`), id);
});
