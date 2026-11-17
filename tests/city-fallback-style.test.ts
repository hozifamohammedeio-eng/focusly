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
