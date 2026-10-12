import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import { ThemeProvider } from "../src/features/theme/theme-provider";

// Test the frame independently; existing tests exercise its real child views.
registerHooks({ resolve(specifier, context, nextResolve) {
 if (context.parentURL?.endsWith("/qa/preview.tsx")) {
  const name = specifier.endsWith("/dashboard/experience") ? "DashboardExperience" : specifier.endsWith("/focus/timer") ? "FocusDial" : specifier.endsWith("/city/construction-city") ? "ConstructionCity" : null;
  if (name) return { url: `data:text/javascript,export const ${name}=()=>null;`, shortCircuit: true };
 }
 return nextResolve(specifier, context);
}, load(url, context, nextLoad) {
 if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, {get:(_,key)=>String(key)});", shortCircuit: true };
 return nextLoad(url, context);
} });
const { QAPreview } = await import("../src/app/qa/preview");
for (const locale of ["en", "ar"] as const) for (const theme of ["light", "dark"] as const) {
 test(`QA controls stay in the content track: ${locale}/${theme}`, () => {
  const html = renderToStaticMarkup(<LocaleProvider initial={locale}><ThemeProvider initial={{theme, accent:"violet"}}><QAPreview/></ThemeProvider></LocaleProvider>);
  assert.match(html, new RegExp(`^<div class="study-shell" dir="${locale === "ar" ? "rtl" : "ltr"}"><aside class="study-sidebar desktopSidebar">`));
  assert.match(html, /<\/aside><div class="content"><header class="study-topbar topbar toolbar">/);
  assert.match(html, /class="controls"/);
  assert.match(html, /class="[^"]*focusly-button/);
  assert.match(html, /<nav class="mobileNavigation"/);
  assert.match(html, /<div inert="" aria-label=/);
  assert.doesNotMatch(html, /<main[^>]*study-shell|space-y-6|max-w-6xl/);
  assert.match(html, locale === "ar" ? /معاينة تجريبية/ : /Demo preview/);
 });
}
