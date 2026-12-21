// Google sign-in start and return, the age confirmation action and gate, and what e-mail sign-up sends.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { registerHooks } from "node:module";

process.env.NEXT_PUBLIC_SUPABASE_URL = "https://abcdefghijklmnop.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test_key_for_unit_tests";
process.env.SITE_URL = "http://localhost:3000";
const stubs = {
  "server-only": "",
  "@/lib/supabase/server": `export async function createClient(){return globalThis.__client;}`,
  "next/cache": `export const revalidatePath=()=>{};`,
  "next/navigation": `export function redirect(path){const e=new Error("redirect");e.path=path;throw e;}`,
  "next/server": `export const NextResponse={redirect(url){const headers=new Map();return {location:String(url),headers:{set:(k,v)=>headers.set(k,v),get:(k)=>headers.get(k)}}}};`,
};
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier in stubs) return { url: `data:text/javascript,${encodeURIComponent(stubs[specifier])}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { GET: startGoogle } = await import("../src/app/auth/google/route.ts");
const { GET: callback } = await import("../src/app/auth/callback/route.ts");
const { acceptAgeConsent } = await import("../src/features/auth/consent-actions.ts");
const { needsAgeConsent } = await import("../src/features/auth/consent.ts");

const request = (query) => ({ nextUrl: new URL("http://localhost:3000/auth/callback" + query) });
const path = (response) => response.location.replace("http://localhost:3000", "");

test("Continue with Google asks Supabase for the Google URL and returns to the existing callback", async () => {
  let asked;
  globalThis.__client = { auth: { signInWithOAuth: async (input) => { asked = input; return { data: { url: "https://abcdefghijklmnop.supabase.co/auth/v1/authorize?provider=google" }, error: null }; } } };
  const response = await startGoogle();
  assert.match(response.location, /provider=google/);
  assert.equal(asked.provider, "google");
  assert.equal(asked.options.redirectTo, "http://localhost:3000/auth/callback");
  assert.equal(asked.options.skipBrowserRedirect, true);
  globalThis.__client = { auth: { signInWithOAuth: async () => ({ data: {}, error: { message: "provider disabled" } }) } };
  assert.equal(path(await startGoogle()), "/login?status=oauthError");
});

test("callback: cancelled and failed provider sign-ins never exchange a code and say what happened", async () => {
  let exchanged = 0;
  globalThis.__client = { auth: { exchangeCodeForSession: async () => { exchanged++; return { error: null }; } } };
  assert.equal(path(await callback(request("?error=access_denied&error_description=user+denied"))), "/login?status=cancelled");
  assert.equal(path(await callback(request("?error=server_error"))), "/login?status=oauthError");
  assert.equal(path(await callback(request("?error=access_denied&code=abc"))), "/login?status=cancelled");
  assert.equal(path(await callback(request(""))), "/login?status=invalidLink");
  assert.equal(exchanged, 0);
});

test("callback: a successful Google return goes to onboarding or the app", async () => {
  for (const [done, expected] of [[false, "/onboarding?status=email-confirmed"], [true, "/app"]]) {
    globalThis.__client = { auth: { exchangeCodeForSession: async () => ({ error: null }), getUser: async () => ({ data: { user: { id: "u", email_confirmed_at: "2026-01-01" } }, error: null }) },
      from: () => ({ select() { return this; }, eq() { return this; }, single: async () => ({ data: { onboarding_completed: done }, error: null }) }) };
    assert.equal(path(await callback(request("?code=abc"))), expected);
  }
});

const consentClient = (row, error = null) => ({ from: () => ({ select() { return this; }, eq() { return this; }, maybeSingle: async () => ({ data: row, error }) }) });
test("gate: asks only when there is clearly no record", async () => {
  assert.equal(await needsAgeConsent(consentClient(null), "u"), true);
  assert.equal(await needsAgeConsent(consentClient({ user_id: "u" }), "u"), false);
  assert.equal(await needsAgeConsent(consentClient(null, { code: "x" }), "u"), false, "unreadable: the database still refuses writes");
});

test("consent action: needs the tick and a session, records through the database function", async () => {
  const form = (value) => { const f = new FormData(); if (value) f.set("age_consent", value); return f; };
  const calls = [];
  const client = (user, rpcError = null) => ({ auth: { getUser: async () => ({ data: { user }, error: null }) }, rpc: async (name) => { calls.push(name); return { error: rpcError }; } });
  globalThis.__client = client({ id: "u" });
  assert.deepEqual(await acceptAgeConsent({}, form()), { error: "required" });
  assert.deepEqual(await acceptAgeConsent({}, form("no")), { error: "required" });
  assert.deepEqual(calls, []);
  globalThis.__client = client(null);
  assert.deepEqual(await acceptAgeConsent({}, form("on")), { error: "expired" });
  globalThis.__client = client({ id: "u" }, { code: "x" });
  assert.deepEqual(await acceptAgeConsent({}, form("on")), { error: "unavailable" });
  globalThis.__client = client({ id: "u" });
  await assert.rejects(acceptAgeConsent({}, form("on")), (error) => error.path === "/app");
  assert.deepEqual(calls, ["accept_age_consent", "accept_age_consent"]);
});

test("wiring: e-mail sign-up sends the confirmation, the app and onboarding pages gate on it, buttons exist", () => {
  const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
  assert.match(read("../src/features/auth/actions.ts"), /data: \{ display_name: name, age_consent: true \}/);
  for (const page of ["../src/app/app/layout.tsx", "../src/app/onboarding/page.tsx"]) assert.match(read(page), /needsAgeConsent\([^)]*\)\)\s*redirect\("\/consent"\)/);
  const form = read("../src/features/auth/auth-form.tsx");
  assert.match(form, /\(mode === "login" \|\| signingUp\) && !qaUnavailable && <GoogleButton/);
  assert.match(read("../src/features/auth/google-button.tsx"), /href="\/auth\/google"/);
});
