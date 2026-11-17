import test from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { registerHooks } from "node:module";
import { LocaleProvider } from "../src/features/i18n/locale-provider";
import type { FocusSession } from "../src/features/focus/logic";

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "../study-continuity/preference-actions" && context.parentURL?.includes("use-city-preferences")) {
      return { url: "data:text/javascript,export const saveExperience=async()=>false;export const saveCityPreference=async()=>false;", shortCircuit: true };
    }
    return nextResolve(specifier, context);
  },
});
const { LivingCityPreview } = await import("../src/features/city/living-preview");
const session = { id: "s", timer_state: "running", planned_seconds: 300, accumulated_seconds: 0, running_since: "2026-10-10T10:00:00Z", duration_seconds: 0, completed: false } as FocusSession;

test("with the city frozen (construction state is null) the timer Living City preview renders nothing", () => {
  for (const locale of ["en", "ar"] as const) {
    const html = renderToStaticMarkup(<LocaleProvider initial={locale}><LivingCityPreview initial={null} session={session} elapsed={150} /></LocaleProvider>);
    assert.equal(html, "", locale);
  }
});
