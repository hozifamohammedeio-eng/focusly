import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import { qaPreviewEnabled } from "../src/features/qa/access";
import { isSupabaseConfigured } from "../src/lib/env/client";

// The auth form imports server actions (Supabase); the render tests only need the markup.
registerHooks({
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
    return nextLoad(url, context);
  },
  resolve(specifier, context, nextResolve) {
  if (specifier === "./actions" && context.parentURL?.includes("features/auth/auth-form"))
    return { url: "data:text/javascript,const a=async()=>({});export const login=a,signup=a,forgot=a,reset=a;", shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { AuthForm } = await import("../src/features/auth/auth-form");
const { SiteHeader } = await import("../src/components/layout/site-header");

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const render = (locale: "ar" | "en", element: React.ReactNode) => renderToStaticMarkup(<LocaleProvider initial={locale}>{element}</LocaleProvider>);
const env = process.env as Record<string, string | undefined>;
function withEnv<T>(values: Record<string, string | undefined>, run: () => T): T {
  const saved = Object.fromEntries(Object.keys(values).map(key => [key, env[key]]));
  for (const [key, value] of Object.entries(values)) { if (value === undefined) delete env[key]; else env[key] = value; }
  try { return run(); } finally { for (const [key, value] of Object.entries(saved)) { if (value === undefined) delete env[key]; else env[key] = value; } }
}
const CONFIGURED = { NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnop.supabase.co", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key_for_unit_tests" };
const UNCONFIGURED = { NEXT_PUBLIC_SUPABASE_URL: undefined, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined };
// The exact expression every auth page passes to <AuthForm qaUnavailable={...}>.
const gate = () => qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured());
const NOTICE = /test backend is not configured|تجهيز بيئة الاختبار/;

test("the test-environment notice gate is development AND no Supabase env; it is false whenever the URL and publishable key are set", () => {
  for (const nodeEnv of ["development", "production", "test", undefined]) {
    assert.equal(withEnv({ ...CONFIGURED, NODE_ENV: nodeEnv }, gate), false, `configured, NODE_ENV=${nodeEnv}`);
  }
  assert.equal(withEnv({ ...UNCONFIGURED, NODE_ENV: "production" }, gate), false, "a production build is never the fixture mode");
  assert.equal(withEnv({ ...UNCONFIGURED, NODE_ENV: "test" }, gate), false);
  assert.equal(withEnv({ ...UNCONFIGURED, NODE_ENV: "development" }, gate), true, "the only state that renders the notice");
  // One variable alone is still "not configured" (isSupabaseConfigured needs both), so it stays development-only too.
  assert.equal(withEnv({ NEXT_PUBLIC_SUPABASE_URL: CONFIGURED.NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: undefined, NODE_ENV: "production" }, gate), false);
});

test("the notice renders only through qaUnavailable, which defaults to false, and no page can pass anything else but the gate", () => {
  const form = read("../src/features/auth/auth-form.tsx");
  assert.match(form, /qaUnavailable = false/);
  assert.equal((form.match(/\{qaUnavailable && /g) ?? []).length, 1, "the notice is rendered in exactly one place");
  for (const page of ["login", "signup", "forgot-password"]) {
    const source = read(`../src/app/${page}/page.tsx`);
    assert.ok(source.includes("qaUnavailable={qaPreviewEnabled(process.env.NODE_ENV, isSupabaseConfigured())}"), `${page} passes the gate`);
  }
  assert.ok(!read("../src/app/reset-password/page.tsx").includes("qaUnavailable"), "reset-password never shows it");
  assert.ok(!read("../src/features/auth/confirmation-screen.tsx").includes("qaUnavailable"));
  assert.equal(read("../src/features/qa/access.ts").includes('environment === "development" && !configured'), true);
});

test("rendered: the notice is absent when the gate is false (Supabase configured) and present only when it is true", () => {
  for (const locale of ["en", "ar"] as const) for (const mode of ["login", "signup", "forgot"] as const) {
    const real = withEnv({ ...CONFIGURED, NODE_ENV: "development" }, () => render(locale, <AuthForm mode={mode} qaUnavailable={gate()} />));
    assert.doesNotMatch(real, NOTICE, `${mode}/${locale} with Supabase configured`);
    assert.doesNotMatch(real, /Review interfaces with demo data|راجع الواجهات/);
    assert.doesNotMatch(real, /disabled=""/, "the form is usable when the notice is off");
    const production = withEnv({ ...UNCONFIGURED, NODE_ENV: "production" }, () => render(locale, <AuthForm mode={mode} qaUnavailable={gate()} />));
    assert.doesNotMatch(production, NOTICE, `${mode}/${locale} in a production build`);
    const fixture = withEnv({ ...UNCONFIGURED, NODE_ENV: "development" }, () => render(locale, <AuthForm mode={mode} qaUnavailable={gate()} />));
    assert.match(fixture, NOTICE, `${mode}/${locale} in the /qa fixture mode`);
  }
});

test("auth pages show ONE logo and ONE language switch, both inside the card; the page header is bare", () => {
  for (const mode of ["login", "signup", "forgot", "reset"] as const) for (const locale of ["en", "ar"] as const) {
    const html = render(locale, <AuthForm mode={mode} />);
    assert.equal((html.match(/viewBox="0 0 48 48"/g) ?? []).length, 1, `${mode}/${locale}: one logo`);
    assert.equal((html.match(/<header/g) ?? []).length, 0, `${mode}/${locale}: no page header`);
    assert.equal((html.match(/role="group"/g) ?? []).length, 1, `${mode}/${locale}: one segmented switch`);
    assert.equal((html.match(/<button[^>]*lang="(ar|en)"/g) ?? []).length, 2, `${mode}/${locale}: the switch has exactly two language buttons`);
    assert.equal((html.match(/>(English|العربية)</g) ?? []).length, 2, `${mode}/${locale}: no extra language link`);
    assert.match(html, /class="skip-link"/, "the skip link stays");
    assert.ok(html.indexOf("auth-stack") < html.indexOf("<h1"), "logo and switch sit at the top of the card");
  }
  const confirmation = read("../src/features/auth/confirmation-screen.tsx");
  assert.ok(confirmation.includes("<SiteHeader bare />") && confirmation.includes("<LanguageChoice />") && confirmation.includes("<Logo size={44} wordmark />"));
});

test("switching language keeps the current route: it only updates the cookie, localStorage and <html>, with no navigation", () => {
  const choice = read("../src/features/auth/language-choice.tsx");
  assert.match(choice, /setLocale\("ar"\)/); assert.match(choice, /setLocale\("en"\)/);
  assert.doesNotMatch(choice, /router|location\.|href|navigate|redirect/);
  const provider = read("../src/features/i18n/locale-provider.tsx");
  const setter = provider.slice(provider.indexOf("function setStoredLocale"), provider.indexOf("export function LocaleProvider"));
  assert.match(setter, /document\.cookie/); assert.match(setter, /localStorage/);
  assert.doesNotMatch(setter, /router|location\.(href|assign|replace)|history\./);
});

test("the full site header (landing-style and onboarding pages) still has its logo and language switch", () => {
  const html = render("en", <SiteHeader />);
  assert.match(html, /<header/); assert.match(html, /viewBox="0 0 48 48"/); assert.match(html, />العربية</);
  assert.doesNotMatch(render("en", <SiteHeader bare />), /<header/);
});

// ---- inset field boundaries -------------------------------------------------------------------------------------
const hex = (value: string): [number, number, number] => [1, 3, 5].map(i => parseInt(value.slice(i, i + 2), 16)) as [number, number, number];
const luminance = ([r, g, b]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r!) + 0.7152 * f(g!) + 0.0722 * f(b!); };
const contrast = (a: number[], b: number[]) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

test("inset field edges reach 3:1 against BOTH ends of the raised card gradient, in light and dark", () => {
  const tokens = read("../src/styles/tokens.css");
  const light = tokens.slice(0, tokens.indexOf('html[data-theme="dark"]'));
  const dark = tokens.slice(tokens.indexOf('html[data-theme="dark"]'), tokens.indexOf("@media (prefers-color-scheme: dark)"));
  for (const [name, block] of [["light", light], ["dark", dark]] as const) {
    const edge = hex(block.match(/--fx-field-edge: (#[0-9a-f]{6});/i)![1]!);
    const stops = block.match(/--fx-raised: linear-gradient\(145deg, (#[0-9a-f]{6}), (#[0-9a-f]{6})\)/i)!.slice(1, 3).map(hex);
    for (const stop of stops) assert.ok(contrast(edge, stop) >= 3, `${name}: field edge vs card stop = ${contrast(edge, stop).toFixed(2)}`);
  }
  assert.ok(tokens.includes("html[data-theme=\"system\"]") && /prefers-color-scheme: dark[\s\S]*--fx-field-edge: #8e8b85/.test(tokens), "system-dark uses the dark edge");
  const app = read("../src/styles/tactile-app.css");
  assert.match(app, /:is\(\.field, input\.field, select\.field, textarea\.field\) \{\s*min-height: 54px;\s*border: 1px solid var\(--fx-field-edge\) !important;/);
  // Only fields changed: the shared edge token every other surface uses is untouched.
  assert.ok(light.includes("--fx-edge: rgb(110 95 70 / 0.16);") && dark.includes("--fx-edge: rgb(255 255 255 / 0.08);"));
});
