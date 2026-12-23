import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const auth = read("../src/styles/tactile-auth.css");
const screens = read("../src/styles/public.module.css");
const app = read("../src/styles/tactile-app.css");
const layout = read("../src/app/layout.tsx");

test("every screen, public ones included, sits in the design scope and on the app's own background", () => {
  assert.match(layout, /<body data-fx-shell>/);
  assert.match(auth, /html body \{\s*background: var\(--fx-bg\);/);
  assert.doesNotMatch(screens, /(^|[ ;{])background: var\(--fx-bg\)|::before \{[^}]*blur/, "no separate page background, gradient or blob on public pages");
  assert.doesNotMatch(screens, /backdrop-filter/, "and no blur: only floating glass has it");
});

test("the sign-in family: the form beside a large drop, above it on phones; fields are 52px with a label above; the main action is full width", () => {
  assert.match(screens, /\.auth \{[^}]*flex-direction: column;[^}]*max-inline-size: 460px;/);
  assert.match(screens, /min-width: 900px\) and \(min-height: 560px\) \{\s*\.auth \{[^}]*grid-template-columns: minmax\(0, 420px\) minmax\(0, 1fr\);/);
  assert.match(app, /:is\(\.field, input\.field, select\.field, textarea\.field\) \{\s*min-height: 52px;[^}]*border: 1px solid var\(--fx-field-edge\) !important;[^}]*background: var\(--fx-field-bg\) !important;/);
  assert.match(screens, /\.wide\.wide \{ inline-size: 100%; min-block-size: 56px;/);
  for (const file of ["auth-form", "consent-screen", "confirmation-screen"]) assert.match(read(`../src/features/auth/${file}.tsx`), /className=\{`lq-b lq-p \$\{styles\.wide\}`\}/, file);
  const fieldSource = read("../src/components/ui/field.tsx");
  assert.ok(fieldSource.includes("<label") && fieldSource.includes("htmlFor={fieldId}"), "a visible label above the input");
});

test("secondary links on the public pages are underlined and keep a 44px target", () => {
  assert.match(screens, /\.link \{[^}]*min-block-size: 44px;[^}]*color: var\(--fx-accent-text\);[^}]*text-decoration: underline;/);
});

test("the drop counts filled fields only: it never learns whether a value is right", () => {
  const frame = read("../src/features/auth/auth-frame.tsx"), form = read("../src/features/auth/auth-form.tsx");
  const count = frame.slice(frame.indexOf("export function filledPart"));
  assert.doesNotMatch(count, /validity|checkValidity|matches\(|error/);
  assert.match(form, /mode === "login" \? 0\.42 \+ 0\.56 \* filled : 0\.06 \+ 0\.94 \* filled/);
});

test("onboarding: choices are glass and the chosen one is filled; the hidden control covers its label and keeps a visible focus", () => {
  assert.match(screens, /\.choice:has\(:checked\) \{ color: var\(--fx-accent-ink\) !important; background: var\(--fx-accent-fill\) !important;/);
  assert.match(screens, /\.hidden \{ position: absolute; inset: 0;[^}]*opacity: 0;/);
  assert.match(screens, /label:has\(:focus-visible\) \{ outline: 2px solid var\(--fx-accent-text\)/);
  const wizard = read("../src/features/onboarding/wizard.tsx");
  assert.match(wizard, /role="progressbar"/);
  for (const name of ["stage", "goalChoice", "subject", "theme", "accent"]) assert.ok(wizard.includes(`name="${name}"`), name);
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
