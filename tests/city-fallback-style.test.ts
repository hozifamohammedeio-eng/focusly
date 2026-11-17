import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const scene = read("../src/app/app/city/papercut-city.module.css");
const city = read("../src/app/app/city/city.module.css");

test("the Papercut fallback scene uses the design tokens, with light and dark palettes", () => {
  for (const token of ["--fx-glass-fill", "--fx-sheen", "--fx-edge", "--fx-ink", "--fx-muted", "--fx-link", "--fx-font-display"]) assert.ok(scene.includes(`var(${token})`), token);
  for (const ambient of ["dawn", "morning", "golden"]) {
    // dawn is the default; morning and golden override it in light, explicit dark and system dark.
    if (ambient !== "dawn") assert.equal((scene.match(new RegExp(`data-ambient="${ambient}"`, "g")) ?? []).length, 3, ambient);
  }
  assert.match(scene, /:global\(:root\[data-theme="dark"\]\) \.scene/);
  assert.match(scene, /@media \(prefers-color-scheme: dark\)[\s\S]*:global\(:root:not\(\[data-theme="light"\]\)\) \.scene/);
});

test("the Papercut scene stays accessible: reduced motion, focus ring, 44px target, no physical-direction layout", () => {
  assert.match(scene, /prefers-reduced-motion: reduce/);
  assert.match(scene, /html\[data-motion="reduce"\]/);
  assert.match(scene, /\.info button:focus-visible \{ outline: 3px solid var\(--fx-link\)/);
  assert.match(scene, /min-block-size: 44px/);
  const css = scene.replace(/\/\*[\s\S]*?\*\//g, "");
  assert.doesNotMatch(css, /(margin|padding)-(left|right)\s*:/);
  assert.doesNotMatch(css, /(^|[;{\s])(left|right)\s*:/);
  assert.doesNotMatch(css, /text-align\s*:\s*(left|right)/);
});

test("the City details card sits beside the map in the fallback and as a sheet only in the 3D layout", () => {
  assert.match(city, /\.workspace:not\(:has\(> \.mapPanel\)\) \.details \{[^}]*position: sticky;[^}]*inset-block-end/);
  assert.match(city, /\.workspace:has\(> \.mapPanel\) \.details \{ position: sticky; inset-block-start/);
  assert.match(city, /\.workspace:not\(:has\(> \.mapPanel\)\) \{ grid-template-columns: minmax\(0, 1fr\) !important; \}/);
  assert.match(city, /\.districtGround \{ fill: #d3e8de/);
  assert.match(city, /:global\(:root\[data-theme="dark"\]\) \.districtGround/);
});

test("the QA City page can render the frozen fallback (construction=null) with a tower stage", () => {
  const page = read("../src/app/qa/city/page.tsx");
  assert.match(page, /scene === "fallback"/);
  assert.match(page, /construction=\{fallback \? null : construction\}/);
  assert.match(page, /qaPreviewEnabled/);
});

test("contrast pass: the scene button uses the control-edge token, not the decorative edge", () => {
  assert.match(scene, /\.info button \{[^}]*border: 1px solid var\(--fx-control-edge\)/);
});

test("contrast pass: in dark the level chip and the status pill sit on --fx-surface (explicit and system dark)", () => {
  assert.match(city, /:global\(:root\[data-theme="dark"\]\) \.buildingLevel,\s*:global\(:root\[data-theme="dark"\]\) \.city \.status \{ background: var\(--fx-surface\); \}/);
  assert.match(city, /@media \(prefers-color-scheme: dark\) \{\s*:global\(:root:not\(\[data-theme="light"\]\)\) \.buildingLevel,\s*:global\(:root:not\(\[data-theme="light"\]\)\) \.city \.status \{ background: var\(--fx-surface\); \}/);
});

test("contrast pass: light trees are #a6cdb2 and dark trees are unchanged", () => {
  assert.match(city, /\n\.districtTrees \{ fill: #a6cdb2; stroke: #eaf5e6; \}/);
  assert.doesNotMatch(city, /fill: #7fb08f/);
  assert.match(city, /:global\(:root\[data-theme="dark"\]\) \.districtTrees \{ fill: #3e7f78; stroke: #1d3a3a; \}/);
});

test("contrast pass: the selected building ring is the full-alpha link color, also for a maxed building", () => {
  assert.match(city, /\.building\[aria-pressed="true"\]::before,\s*\.building\[data-state="max"\]\[aria-pressed="true"\]::before \{ border-color: var\(--fx-link\); \}/);
});

test("contrast pass 2: in dark the scene button hover uses the surface and a link-colored border (explicit and system dark)", () => {
  assert.match(scene, /:global\(:root\[data-theme="dark"\]\) \.info button:hover \{ background: var\(--fx-sheen\), var\(--fx-surface\); border-color: var\(--fx-link\); \}/);
  assert.match(scene, /@media \(prefers-color-scheme: dark\) \{ :global\(:root:not\(\[data-theme="light"\]\)\) \.info button:hover \{ background: var\(--fx-sheen\), var\(--fx-surface\); border-color: var\(--fx-link\); \} \}/);
  // Light keeps the mint tint, which measures 12:1 there.
  assert.match(scene, /\n\.info button:hover \{ background: var\(--fx-sheen\), var\(--fx-tint-mint\); transform: translateY\(-1px\); \}/);
});
