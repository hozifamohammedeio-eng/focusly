import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const auth = read("../src/styles/tactile-auth.css");
const app = read("../src/styles/tactile-app.css");
const layout = read("../src/app/layout.tsx");

test("every screen, public ones included, sits in the design scope and on the app's own background", () => {
  assert.match(layout, /<body data-fx-shell>/);
  assert.match(auth, /html body \{\s*background: var\(--fx-bg\);/);
  assert.match(auth, /html body \.auth-page \{[^}]*background: transparent;/, "no separate page background, gradient or blob on auth pages");
  assert.match(auth, /\.auth-page::after \{ content: none; \}|\.auth-page::before,\n\.auth-page::after \{ content: none; \}/);
});

test("the auth card is a centred RAISED card; fields are 52px with a label above; the primary action is full width", () => {
  assert.match(auth, /\.auth-page \.auth-form \{[^}]*width: min\(480px, 100%\);[^}]*background: var\(--fx-raised\);[^}]*box-shadow: var\(--fx-shadow\), var\(--fx-highlight\);/);
  assert.match(app, /:is\(\.field, input\.field, select\.field, textarea\.field\) \{\s*min-height: 52px;[^}]*border: 1px solid var\(--fx-field-edge\) !important;[^}]*background: var\(--fx-field-bg\) !important;/);
  assert.match(auth, /\.focusly-button\.button-primary \{ width: 100%; min-height: 52px; \}/);
  const fieldSource = read("../src/components/ui/field.tsx");
  assert.ok(fieldSource.includes("<label") && fieldSource.includes("htmlFor={fieldId}"), "a visible label above the input");
});

test("secondary links on the auth pages are RAISED pills with a 44px target", () => {
  assert.match(auth, /\.auth-page \.auth-form a:not\(\.focusly-button\) \{[^}]*min-height: 44px;[^}]*border-radius: var\(--fx-radius-pill\);[^}]*box-shadow: var\(--fx-shadow-sm\), var\(--fx-highlight\);/);
});

test("onboarding: the card keeps its own padding (the old 2rem 0 rule is gone), choices are raised and the chosen one is inset", () => {
  const globals = read("../src/app/globals.css");
  assert.doesNotMatch(globals, /\.onboarding-question \{ padding: 2rem 0; \}/);
  assert.match(auth, /\.onboarding-page \.onboarding-question \{ padding: clamp\(22px, 5vw, 34px\); \}/);
  assert.match(auth, /\.onboarding-page \.choice:has\(input:checked\) \{[^}]*background: var\(--fx-inset-bg\);[^}]*box-shadow: var\(--fx-shadow-in\);/);
});

test("the stored 'violet' accent is labelled and drawn as emerald in every language file", () => {
  for (const file of ["messages.ts", "phase2.ts", "phase3.ts"]) {
    const source = read(`../src/features/i18n/${file}`);
    assert.ok(source.includes('violet: "Emerald"') && source.includes('violet: "زمردي"'), file);
    assert.ok(source.includes('orange: "Amber"') && source.includes('orange: "كهرماني"'), file);
    assert.ok(!source.includes('violet: "Violet"') && !source.includes('violet: "بنفسجي"'), file);
  }
  assert.match(read("../src/styles/tokens.css"), /--accent-violet: #1aa584;/);
});

test("auth and onboarding logic is untouched: this change adds no server action, redirect or env handling", () => {
  const actions = read("../src/features/auth/actions.ts");
  assert.ok(actions.includes('redirect("/confirm-email?notice=sent")') && actions.includes("siteUrl()") && actions.includes("authError(error.code)"));
});
