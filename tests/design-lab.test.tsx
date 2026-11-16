import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { qaPreviewEnabled } from "../src/features/qa/access";
import { sections, hrefFor, pageFromPath, filterTasks, toggleCompleted, elapsedSeconds, type LabPage } from "../src/app/qa/design-lab/model";

registerHooks({ resolve(specifier,context,next) {
  if(specifier === "next/navigation") return {url:'data:text/javascript,export const usePathname=()=>globalThis.__labPath; export const notFound=()=>{throw Error("QA_NOT_FOUND")};',shortCircuit:true};
  return next(specifier,context);
}, load(url, context, next) {
  if (url.endsWith("design-lab.module.css")) return { format: "module", source: "export default new Proxy({}, {get:(_,key)=>String(key)});", shortCircuit: true };
  return next(url, context);
} });
const { DesignLab } = await import("../src/app/qa/design-lab/design-lab");
const { LabProvider, LabShell } = await import("../src/app/qa/design-lab/lab-shell");
const { SectionView } = await import("../src/app/qa/design-lab/views");
Object.assign(globalThis,{__labPath:hrefFor("dashboard")});
for (const locale of ["en", "ar"] as const) for (const theme of ["light", "dark"] as const) for (const state of ["populated", "empty", "loading"] as const) {
  test(`Design Lab renders ${locale}/${theme}/${state} with explicit fixture semantics`, () => {
    Object.assign(globalThis,{__labPath:hrefFor("dashboard")});
    const html = renderToStaticMarkup(<LabProvider initialLocale={locale} initialTheme={theme} initialState={state}><LabShell><DesignLab/></LabShell></LabProvider>);
    assert.match(html, new RegExp(`data-theme="${theme}" dir="${locale === "ar" ? "rtl" : "ltr"}" lang="${locale}"`));
    assert.match(html, locale === "ar" ? /لا يتم حفظ أي شيء/ : /Nothing is saved/);
    assert.match(html, /aria-current="page"/);
    assert.doesNotMatch(html, /href="https?:|href="\/app|<form|<iframe/);
    if (state === "populated") {
      assert.equal((html.match(/<progress /g) ?? []).length, 4);
      assert.match(html, /role="img" aria-label=/);
      assert.match(html, locale === "ar" ? /جهّز جلسة تركيز/ : /Prepare a focus session/);
    } else if (state === "loading") assert.match(html, /role="status"/);
    else assert.match(html, locale === "ar" ? /عرض اليوم التجريبي/ : /Load sample day/);
  });
}
test("route retains the existing development AND unconfigured guard", () => {
  for(const file of ["page.tsx","layout.tsx","[section]/page.tsx"]) {
    const page = readFileSync(new URL(`../src/app/qa/design-lab/${file}`, import.meta.url), "utf8");
    assert.match(page, /if \(!qaPreviewEnabled\(process.env.NODE_ENV, isSupabaseConfigured\(\)\)\) notFound\(\)/);
  }
  assert.equal(qaPreviewEnabled("production", false), false);
  assert.equal(qaPreviewEnabled("development", true), false);
  assert.equal(qaPreviewEnabled("development", false), true);
});
test("prototype has no persistence, backend dependency or shared preference writes", () => {
  for(const file of ["design-lab.tsx","lab-shell.tsx","views.tsx","model.ts"]) {
    const source = readFileSync(new URL(`../src/app/qa/design-lab/${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(source, /fetch\(|localStorage|sessionStorage|document\.cookie|useTheme|useLocale|preference-actions|supabase|features\/city|features\/focus/);
  }
});
for (const locale of ["en","ar"] as const) for (const theme of ["light","dark"] as const) for(const section of sections) {
  test(`Distinct ${section} view: ${locale}/${theme}`,()=>{
    Object.assign(globalThis,{__labPath:hrefFor(section)});
    const html=renderToStaticMarkup(<LabProvider initialLocale={locale} initialTheme={theme}><LabShell><SectionView section={section}/></LabShell></LabProvider>);
    const activeLink=html.match(/<a\b[^>]*aria-current="page"[^>]*>/)?.[0];
    assert.ok(activeLink?.includes(`href="${hrefFor(section)}"`),`Active destination: ${activeLink}`);
    assert.equal((html.match(/<h1>/g)??[]).length,1);
    assert.doesNotMatch(html,/A little focus\. A meaningful step\./);
    const markers={tasks:'type="search"',subjects:'<details',focus:'role="timer"',progress:'class="breakdown"',planner:'class="plannerGrid"',calendar:'class="calendarGrid"',city:locale==="ar"?"مؤجلة عمدًا":"Intentionally deferred",settings:'class="card labSettings"'};
    assert.ok(html.includes(markers[section]),section);
  });
}
test("all local navigation destinations round-trip and use persistent Next links",()=>{
  for(const page of ["dashboard",...sections] as LabPage[]) assert.equal(pageFromPath(hrefFor(page)),page);
  const source=readFileSync(new URL("../src/app/qa/design-lab/lab-shell.tsx",import.meta.url),"utf8");
  assert.match(source,/import Link from "next\/link"/);
  const layout=readFileSync(new URL("../src/app/qa/design-lab/layout.tsx",import.meta.url),"utf8");
  assert.match(layout,/<LabProvider><LabShell>\{children\}<\/LabShell><\/LabProvider>/);
  assert.doesNotMatch(layout, /key=/);
});
test("sample task toggling and filtering share one data model",()=>{
  const ids=toggleCompleted(["notes"],"integration");
  assert.equal(filterTasks(ids,"done","","en").length,2);
  assert.equal(filterTasks(ids,"open","motion","en")[0]?.id,"forces");
  assert.equal(filterTasks(ids,"all","التكامل","ar")[0]?.id,"integration");
  assert.deepEqual(toggleCompleted(ids,"integration"),["notes"]);
});
test("demo timer derives elapsed time, freezes while paused and caps at 25 minutes",()=>{
  assert.equal(elapsedSeconds(10,1000,6000),15);
  assert.equal(elapsedSeconds(15,null,99999),15);
  assert.equal(elapsedSeconds(15,100000,103000),18);
  assert.equal(elapsedSeconds(0,1000,9999999),1500);
});
test("motion is content-only, reduced-motion is supported and mobile menu is semantic",()=>{
  const css=readFileSync(new URL("../src/app/qa/design-lab/design-lab.module.css",import.meta.url),"utf8");
  assert.match(css,/@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css,/--motion-fast: 160ms; --motion-page: 240ms/);
  const source=readFileSync(new URL("../src/app/qa/design-lab/lab-shell.tsx",import.meta.url),"utf8");
  assert.match(source,/aria-expanded=\{open\} aria-controls="lab-navigation"/);
  assert.match(source,/<div key=\{path\} className=\{s.pageEntrance\}>/);
});
function luminance(hex: string) {
  const rgb = hex.match(/[\da-f]{2}/gi)!.map(v => parseInt(v,16)/255).map(v => v <= .04045 ? v/12.92 : ((v+.055)/1.055)**2.4);
  return rgb[0]! * .2126 + rgb[1]! * .7152 + rgb[2]! * .0722;
}
test("semantic body text and CTA pairs meet AA contrast in both themes", () => {
  const css = readFileSync(new URL("../src/app/qa/design-lab/design-lab.module.css", import.meta.url), "utf8");
  const blocks = [css.slice(0,css.indexOf('.lab[data-theme')), css.slice(css.indexOf('.lab[data-theme'),css.indexOf('.lab[lang'))];
  for (const block of blocks) {
    const tokens = Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[\da-f]{6})/gi)].map(m => [m[1],m[2]]));
    for (const [fg,bg] of [["text","bg"],["text","surface"],["secondary","bg"],["secondary","surface"],["secondary","surface-soft"],["on-action","action"],["success","surface-soft"]]) {
      const a=luminance(tokens[fg!]!), b=luminance(tokens[bg!]!);
      assert.ok((Math.max(a,b)+.05)/(Math.min(a,b)+.05) >= 4.5, `${fg}/${bg}`);
    }
  }
});
