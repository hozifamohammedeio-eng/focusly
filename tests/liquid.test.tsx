import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { runInNewContext } from "node:vm";
import { renderToStaticMarkup } from "react-dom/server";
import { dashboardCopy } from "../src/features/i18n/dashboard";
import { shellCopy } from "../src/features/i18n/shell";
import { LiquidBadge } from "../src/features/liquid/badge";
import { LiquidStage } from "../src/features/liquid/liquid-stage";
import { LIQUID_OF } from "../src/features/liquid/palette";
import { Body, type Frame } from "../src/features/liquid/physics";
import { lightAt, lightFor, LIGHT_SCRIPT } from "../src/features/theme/light";
import { ACCENT_CHOICES, accentChoice, ACCENTS } from "../src/features/theme/theme-types";

const read = (path: string) => readFileSync(new URL(`../src/${path}`, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const at = (h: number, m: number) => h * 60 + m;

test("Auto follows the clock: day 06:00-16:45, dusk 16:45-18:45, night otherwise", () => {
  for (const [h, m, light] of [[0, 0, "night"], [5, 59, "night"], [6, 0, "day"], [16, 44, "day"], [16, 45, "dusk"], [18, 44, "dusk"], [18, 45, "night"], [23, 59, "night"]] as const)
    assert.equal(lightAt(at(h, m)), light, `${h}:${m}`);
  const evening = new Date(2026, 11, 23, 17, 30);
  assert.equal(lightFor("light", evening), "day");
  assert.equal(lightFor("dark", evening), "night");
  assert.equal(lightFor("system", evening), "dusk");
});

test("the script before the first paint gives the same light as the app, for every theme and every quarter of an hour", () => {
  for (const theme of ["light", "dark", "system"]) for (let minute = 0; minute < 1440; minute += 15) {
    const now = new Date(2026, 11, 23, 0, minute), dataset: Record<string, string> = { theme };
    runInNewContext(LIGHT_SCRIPT, { document: { documentElement: { dataset } }, Date: class { getHours() { return now.getHours(); } getMinutes() { return now.getMinutes(); } } });
    assert.equal(dataset.light, lightFor(theme, now), `${theme} ${minute}`);
  }
  const layout = read("app/layout.tsx");
  assert.ok(layout.indexOf("__html: LIGHT_SCRIPT") > 0 && layout.indexOf("__html: LIGHT_SCRIPT") < layout.indexOf("<body"), "in <head>, before anything is painted");
  assert.doesNotMatch(layout, /data-light=/, "React never renders the attribute, so there is nothing to mismatch");
});

test("saved themes and accents keep their stored names; three colours are offered and a saved green shows as emerald", () => {
  assert.deepEqual([...ACCENT_CHOICES], ["violet", "blue", "orange"]);
  for (const accent of ACCENTS) assert.ok(ACCENT_CHOICES.includes(accentChoice(accent)), accent);
  assert.deepEqual([accentChoice("violet"), accentChoice("green"), accentChoice("blue"), accentChoice("orange")], ["violet", "violet", "blue", "orange"]);
  assert.equal(LIQUID_OF.violet, LIQUID_OF.green);
  assert.match(read("components/shell/light-switch.tsx"), /\["system", "light", "dark"\]/, "dusk is never stored");
});

test("the drop is a plain box with a level for React, and its contents stay real text", () => {
  const html = renderToStaticMarkup(<LiquidStage level={0.375} role="progressbar" aria-label="Goal" aria-valuenow={45}><b>45</b></LiquidStage>);
  assert.match(html, /data-liquid-stage=""/); assert.match(html, /--lv:38/); assert.match(html, /role="progressbar"/); assert.match(html, /<b>45<\/b>/);
  assert.match(renderToStaticMarkup(<LiquidStage level={7} />), /--lv:100/);
  assert.match(renderToStaticMarkup(<LiquidBadge percent={140} />), /data-liquid-badge="100"[^>]*aria-hidden="true"/);
});

test("without WebGL a sphere drawn by the stylesheet shows the same level", () => {
  const css = read("features/liquid/fallback.css");
  assert.match(css, /html:not\(\[data-liquid="on"\]\) \.liquid-stage::after \{[^}]*var\(--lv, 50\)/);
  assert.match(css, /html:not\(\[data-liquid="on"\]\) \[data-liquid-face\]::after \{/);
  const runtime = read("features/liquid/runtime.ts");
  assert.match(runtime, /webglcontextlost/); assert.match(runtime, /root\.dataset\.liquid = "off"/);
  const host = read("features/liquid/liquid-host.tsx");
  assert.match(host, /import\("\.\/runtime"\)/, "the engine is not part of the first load");
  assert.match(host, /startLiquid\(page\.current, screen\.current, again\)/, "glass the phone took away is made again");
  assert.match(host, /if \(quick < 3\)/, "but not for ever");
});

test("the engine never writes to an element React has not hydrated yet", () => {
  const touch = read("features/liquid/touch.ts");
  assert.match(touch, /key\.startsWith\("__reactFiber\$"\)/);
  assert.match(touch, /if \(!lens \|\| !hydrated\(group\) \|\| !hydrated\(lens\)\) return;/);
  assert.match(touch, /if \(!hydrated\(el\)\) return;/);
});

test("the new labels exist in both languages", () => {
  for (const copy of [shellCopy, dashboardCopy] as const) assert.deepEqual(Object.keys(copy.ar).sort(), Object.keys(copy.en).sort());
  for (const key of ["groups", "tiles", "lights"] as const) for (const [name, text] of Object.entries(shellCopy.ar[key])) assert.match(text, /[\u0600-\u06ff]/, `${key}.${name}`);
  assert.equal(dashboardCopy.ar.ofGoal("120"), "من 120 دقيقة اليوم");
});

test("the crystal is built only when one is near: it holds up the next page", () => {
  assert.match(read("features/liquid/physics.ts"), /\(crystal \|\| running \|\| \(s\?\.level \?\? 0\) >= CRYSTAL_NEAR\)\) this\.renderer\.prepareCrystal\(\)/);
});

test("the crystal's loop has no branch: some AMD drivers draw blocks where one is", () => {
  const shader = read("features/liquid/shader.ts");
  const crystal = [...shader.matchAll(/#if CR\n([\s\S]*?)#e(?:lse|ndif)/g)].map(match => match[1]!).find(part => part.includes("out1"));
  assert.ok(crystal, "the crystal has its own loop body");
  assert.match(crystal, /step\(\.01,dot\(u,u\)\)/);
  assert.doesNotMatch(crystal, /\bif\s*\(|\bbreak\b|\bcontinue\b/);
});

test("the assistant's face glides between the button and the panel, but never trails behind the one it is on", () => {
  Object.assign(globalThis, { innerHeight: 800, innerWidth: 400, devicePixelRatio: 1 });
  const rect = (left: number, top: number, side: number) => ({ left, top, width: side, height: side });
  const element = (left: number, top: number, side: number) => { const el = { at: rect(left, top, side), getBoundingClientRect: () => el.at }; return el; };
  const canvas = { style: { transform: "", opacity: "" } };
  const body = new Body({ getBoundingClientRect: () => rect(0, 0, 400), style: {} } as never, { canvas, paint() {}, prepareCrystal() {} } as never, true);
  const frame = (target: ReturnType<typeof element>) => {
    body.frame({ dt: 1 / 60, raw: 16, still: false, light: "day", liquid: "emerald", mood: "happy", pointer: { x: 0, y: 0 }, pull: null, target, values: null, exit: null } as unknown as Frame);
    const [, x, y, scale] = canvas.style.transform.match(/translate\((.+)px,(.+)px\) scale\((.+)\)/)!.map(Number);
    return Math.hypot(x! + scale! * 200 - target.at.left - target.at.width / 2, y! + scale! * 200 - target.at.top - target.at.height / 2);
  };
  const button = element(300, 700, 68), panel = element(150, 40, 150);
  for (let i = 0; i < 5; i++) assert.ok(frame(button) < 0.1);
  button.at = rect(300, 644, 68); // the address bar came back
  assert.ok(frame(button) < 0.1, "on the button in the same frame");
  assert.ok(frame(panel) > 300, "opening the panel: it glides there");
  for (let i = 0; i < 180; i++) frame(panel);
  panel.at = rect(150, 90, 150);
  assert.ok(frame(panel) < 0.1, "and then holds on to the panel");
  assert.ok(frame(button) > 300, "closing it: it glides back");
});

test("the face's layer and the assistant's button hang from the same edges", () => {
  const css = read("features/liquid/fallback.css"), host = read("features/study-companion/companion.module.css");
  assert.match(css, /\.liquid-screen-layer \{ position: fixed; z-index: 42; inset: auto 0 0; block-size: 100vh;/);
  assert.match(host, /\.host \{ position: fixed;[^}]*inset-block-end: calc\(16px/);
  assert.match(host, /\.host:dir\(ltr\) \{ inset-inline-end: calc\(100% - 100vw \+ 43px\); \}/, "a scrollbar that comes or goes does not move it");
});
