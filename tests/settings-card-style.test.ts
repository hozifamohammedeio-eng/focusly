import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const tactile = read("../src/styles/tactile-app.css");
const auth = read("../src/styles/tactile-auth.css");
const globals = read("../src/app/globals.css");

test("the card primitive gives every card explicit padding inside @layer components (24-34px, 22px on phones), so utilities and component rules still win", () => {
  assert.match(tactile, /@layer components \{\s*\[data-fx-shell\] :is\(\.surface, \.card-neutral, \.card-paper, \.card-floating, \.card-accent\) \{ padding: var\(--fx-card-pad\); \}/);
  const tokens = read("../src/styles/tokens.css");
  assert.match(tokens, /--fx-card-pad: 30px;/);
  assert.match(tokens, /@media \(max-width: 560px\)\s*\{\s*:root\s*\{[^}]*--fx-card-pad: 22px;/);
});

test("root cause: the old `padding: 24px 0 !important` rule on Settings cards is gone, together with its Settings-only workaround", () => {
  assert.doesNotMatch(globals, /\.settings-editorial > \.surface[^{]*\{[^}]*padding: 24px 0 !important/);
  assert.doesNotMatch(globals, /padding:\s*24px 0 !important/);
  assert.doesNotMatch(tactile, /html body \[data-fx-shell\] \.settings-editorial > \.surface:hover/);
  assert.doesNotMatch(tactile + auth, /padding[^;{}]*!important/, "the Tactile layer never forces padding");
});

test("the onboarding card no longer zeroes its inline padding", () => {
  assert.doesNotMatch(globals, /\.onboarding-question \{ padding: 2rem 0; \}/);
  assert.match(auth, /\.onboarding-page \.onboarding-question \{ padding: clamp\(22px, 5vw, 34px\); \}/);
});

test("the Settings cards keep their raised chrome on hover (same rule as every other card)", () => {
  assert.match(tactile, /\[data-fx-shell\] :is\(\.surface, \.card-neutral[^)]*\):not\(\.card-accent\) \{\n  border: 1px solid var\(--fx-edge\) !important;\n  border-radius: var\(--fx-radius-xl\) !important;\n  background: var\(--fx-glass-fill\) !important;\n  box-shadow: var\(--fx-shadow\), var\(--fx-highlight\) !important;/);
});

test("the Settings page structure is untouched: same fields and logic components", () => {
  const ui = read("../src/features/profile/profile-ui.tsx");
  for (const piece of ["<ProfileForm", "<StudySettings", "<AppearanceSettings />", "<DisplaySettings />", "<ExperienceSettings cityControls={cityControls} />", "<LanguageSettings", "<CompanionSettings />", "<InstallSettings />", "<LogoutButton />"]) assert.ok(ui.includes(piece), piece);
});
