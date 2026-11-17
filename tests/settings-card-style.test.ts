import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const glass = read("../src/styles/glass-app.css");
const globals = read("../src/app/globals.css");

test("Settings glass cards get the same inner padding as the other cards: 24px, 20px on phones", () => {
  assert.match(glass, /html body \[data-fx-shell\] \.settings-editorial > \.surface,\nhtml body \[data-fx-shell\] \.settings-editorial > \.surface:hover \{ padding: var\(--fx-space-6\) !important; \}/);
  assert.match(glass, /@media \(max-width: 560px\) \{\n  html body \[data-fx-shell\] \.settings-editorial > \.surface,\n  html body \[data-fx-shell\] \.settings-editorial > \.surface:hover \{ padding: var\(--fx-space-5\) !important; \}/);
  const tokens = read("../src/styles/tokens.css");
  assert.match(tokens, /--fx-space-6: 24px;/);
  assert.match(tokens, /--fx-space-5: 20px;/);
});

test("the Settings cards keep their glass chrome on hover", () => {
  assert.match(glass, /html body \[data-fx-shell\] \.settings-editorial > \.surface:hover \{\n  border: 1px solid var\(--fx-edge\) !important;\n  border-radius: var\(--fx-radius-xl\) !important;\n  background: var\(--fx-sheen\), var\(--fx-glass-fill\) !important;\n  box-shadow: var\(--fx-shadow\), var\(--fx-highlight\) !important;\n\}/);
});

test("the override out-ranks the editorial rule it replaces (specificity 0,3,2 vs 0,3,0, both !important)", () => {
  // The late editorial rule in globals.css is what forced padding 24px 0 and flattened the cards.
  assert.match(globals, /\.settings-editorial > \.surface,\n\.settings-editorial > \.surface:hover \{\n  padding: 24px 0 !important;/);
  const ours = "html body [data-fx-shell] .settings-editorial > .surface:hover";
  const count = (s: string) => ({ classes: (s.match(/\.|\[|:(?!:)/g) ?? []).length, elements: (s.match(/(^|[\s>])[a-z]+/gi) ?? []).length });
  const theirs = count(".settings-editorial > .surface:hover"), mine = count(ours);
  assert.ok(mine.classes >= theirs.classes && mine.elements > theirs.elements, JSON.stringify({ mine, theirs }));
});

test("the Settings page structure is untouched: same fields and logic components", () => {
  const ui = read("../src/features/profile/profile-ui.tsx");
  for (const piece of ["<ProfileForm", "<StudySettings", "<AppearanceSettings />", "<DisplaySettings />", "<ExperienceSettings cityControls={cityControls} />", "<LanguageSettings", "<CompanionSettings />", "<InstallSettings />", "<LogoutButton />"]) assert.ok(ui.includes(piece), piece);
});
