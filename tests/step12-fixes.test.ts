import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { clearPasswordMismatch, markPasswordMismatch } from "../src/features/auth/password-match";
import { authError } from "../src/features/auth/state";
import { phase2 } from "../src/features/i18n/phase2";
import { phase5 } from "../src/features/i18n/phase5";
import { clearOfPill } from "../src/features/city3d/tip-place";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
// Behaves like the browser: a custom error blocks the submit event until it is cleared.
function fakeForm(password: string, confirm: string) {
  const field = (value: string) => ({ value, error: "", setCustomValidity(message: string) { this.error = message; } });
  const fields: Record<string, ReturnType<typeof field>> = { password: field(password), confirm: field(confirm) };
  return { fields, elements: { namedItem: (name: string) => fields[name] ?? null } };
}

test("after a password mismatch, correcting either field unblocks the form", () => {
  for (const corrected of ["password", "confirm"] as const) {
    const form = fakeForm("long-password-1", "long-password-2");
    markPasswordMismatch(form, "no match");
    assert.equal(form.fields.confirm!.error, "no match", "different passwords are still refused");
    form.fields[corrected]!.value = corrected === "password" ? "long-password-2" : "long-password-1";
    clearPasswordMismatch(form);
    assert.equal(form.fields.confirm!.error, "", "the browser lets the next submit through");
    markPasswordMismatch(form, "no match");
    assert.equal(form.fields.confirm!.error, "", "equal passwords are accepted");
  }
  const still = fakeForm("long-password-1", "long-password-2");
  clearPasswordMismatch(still);
  markPasswordMismatch(still, "no match");
  assert.equal(still.fields.confirm!.error, "no match", "a second mismatch is caught again");
});

test("the form clears the mismatch on every edit, and forms without a confirm field are left alone", () => {
  assert.match(read("../src/features/auth/auth-form.tsx"), /onInput=\{event => \{ clearPasswordMismatch\(event\.currentTarget\);/);
  assert.doesNotThrow(() => clearPasswordMismatch({ elements: { namedItem: () => null } }));
});

test("an address the server refuses is reported as an email problem, not a connection problem", () => {
  assert.equal(authError("email_address_invalid"), "email");
  assert.equal(authError("something_new"), "unavailable");
  for (const locale of ["ar", "en"] as const) {
    assert.ok(phase2[locale].errors.email);
    assert.notEqual(phase2[locale].errors.email, phase2[locale].errors.unavailable);
  }
});

test("on a phone the city message starts below the time-of-day pill", () => {
  const css = read("../src/features/city3d/city3d.module.css");
  const pill = css.match(/\.tod\.tod \{[^}]*var\(--fx-topbar-height\) \+ (\d+)px[^}]*min-block-size: (\d+)px/);
  const message = css.match(/@media \(max-width: 679px\) \{[\s\S]*?\.status\.status \{ inset-block-start: calc\(var\(--fx-topbar-height\) \+ (\d+)px\)/);
  assert.ok(pill && message);
  assert.ok(Number(message[1]) >= Number(pill[1]) + Number(pill[2]) + 8);
});

test("the building label moves under the time-of-day pill only when it would sit on it", () => {
  const pill = { offsetLeft: 20, offsetTop: 88, offsetWidth: 103, offsetHeight: 34 };
  assert.equal(clearOfPill(101, 96, 166, 34, pill), 130, "the phone case seen live");
  assert.equal(clearOfPill(130, 96, 166, 34, pill), 96, "beside the pill");
  assert.equal(clearOfPill(20, 300, 166, 34, pill), 300, "far below it");
  assert.equal(clearOfPill(20, 96, 166, 34, null), 96);
  assert.match(read("../src/features/city3d/city3d-experience.tsx"), /pill: \(\) => pill\.current/);
});

test("settings and subject buttons speak plain, localized words", () => {
  for (const locale of ["ar", "en"] as const) assert.doesNotMatch(JSON.stringify(phase5[locale]), /Supabase Auth/);
  const subjects = read("../src/features/planning/workspace.tsx");
  assert.doesNotMatch(subjects, /isolate\(s\.name\)/);
});
