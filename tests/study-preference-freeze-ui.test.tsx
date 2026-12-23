import assert from "node:assert/strict";
import test from "node:test";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LocaleProvider } from "../src/features/i18n/locale-provider";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "./preference-actions" && context.parentURL?.includes("study-continuity/experience-settings")) {
      return { url: "data:text/javascript,export const saveExperience=async()=>true;", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
  load(url, context, nextLoad) {
    if (url.endsWith(".module.css")) return { format: "module", source: "export default {}", shortCircuit: true };
    return nextLoad(url, context);
  },
});
const { ExperienceSettings } = await import("../src/features/study-continuity/experience-settings");
const render = (locale: "ar" | "en", element: React.ReactNode) => renderToStaticMarkup(<LocaleProvider initial={locale}>{element}</LocaleProvider>);

test("City options are hidden by default (frozen) and shown only when the server passes cityControls", () => {
  for (const locale of ["en", "ar"] as const) {
    const hidden = render(locale, <ExperienceSettings />);
    const shown = render(locale, <ExperienceSettings cityControls />);
    assert.equal((hidden.match(/role="switch"/g) ?? []).length, 1, `${locale}: only the proactive switch remains`);
    assert.equal((shown.match(/role="switch"/g) ?? []).length, 4, `${locale}: proactive plus the three City options`);
  }
  assert.doesNotMatch(render("en", <ExperienceSettings />), /construction preview|Light city life/i);
  assert.match(render("en", <ExperienceSettings cityControls />), /Show construction preview with Focus/);
});

test("the appearance settings keep their six controls and the Save button when the City options are hidden", () => {
  const html = render("en", <ExperienceSettings />);
  assert.doesNotMatch(html, /type="range"|Glass opacity|عتامة/, "no glass opacity control any more");
  assert.equal((html.match(/<select/g) ?? []).length, 4);
  assert.match(html, /Background/); assert.match(html, /Motivational messages/);
  assert.match(html, /<button[^>]*type="button"/);
});
