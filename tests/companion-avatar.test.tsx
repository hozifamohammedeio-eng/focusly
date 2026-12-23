import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { registerHooks } from "node:module";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  COMPANION_CELEBRATE_MS, COMPANION_IDLE_MS, COMPANION_STATES, COMPANION_TASK_COMPLETED_EVENT,
  focusEventEffect, resolveCompanionState, type CompanionState,
} from "../src/features/study-companion/state";
import { companionCopy } from "../src/features/study-companion/copy";

registerHooks({ load(url, context, nextLoad) {
  if (url.endsWith(".module.css")) return { format: "module", source: "export default new Proxy({}, { get: (_, key) => String(key) });", shortCircuit: true };
  return nextLoad(url, context);
} });
const { CompanionAvatar } = await import("../src/features/study-companion/avatar");

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8").replace(/\r\n/g, "\n");
const html = (state: CompanionState, size = 56, label?: string) => renderToStaticMarkup(<CompanionAvatar state={state} size={size} label={label} />);

test("state mapping: thinking > celebrate > focus > sleepy > happy, and happy is the default", () => {
  assert.equal(resolveCompanionState({}), "happy");
  assert.equal(resolveCompanionState({ idle: true }), "sleepy");
  assert.equal(resolveCompanionState({ idle: true, focusRunning: true }), "focus", "a running focus session is never sleepy");
  assert.equal(resolveCompanionState({ focusRunning: true, celebrating: true }), "celebrate");
  assert.equal(resolveCompanionState({ celebrating: true, thinking: true, focusRunning: true, idle: true }), "thinking");
  assert.deepEqual([...COMPANION_STATES], ["happy", "focus", "celebrate", "sleepy", "thinking"]);
});

test("focus events: only 'running' is focus; celebrate only on running/paused -> completed, never when loading an old completed session", () => {
  assert.deepEqual(focusEventEffect(null, "running"), { focusRunning: true, celebrate: false });
  assert.deepEqual(focusEventEffect("running", "paused"), { focusRunning: false, celebrate: false });
  assert.deepEqual(focusEventEffect("running", "completed"), { focusRunning: false, celebrate: true });
  assert.deepEqual(focusEventEffect("paused", "completed"), { focusRunning: false, celebrate: true });
  assert.deepEqual(focusEventEffect(null, "completed"), { focusRunning: false, celebrate: false });
  assert.deepEqual(focusEventEffect("running", "discarded"), { focusRunning: false, celebrate: false });
  assert.deepEqual(focusEventEffect("running", null), { focusRunning: false, celebrate: false });
});

test("timing constants are named: celebrate ~3.5s, sleepy after a long idle period", () => {
  assert.equal(COMPANION_CELEBRATE_MS, 3500);
  assert.ok(COMPANION_IDLE_MS >= 5 * 60 * 1000 && COMPANION_IDLE_MS <= 30 * 60 * 1000);
});

test("the shared SVG parts come in the specified order with the specified geometry", () => {
  const svg = html("happy");
  assert.match(svg, /viewBox="0 0 200 200"/);
  const order = [
    'cx="100" cy="178" rx="62" ry="10"',
    'd="M14 120 A86 26 0 0 1 186 120"',
    'cx="78" cy="164" rx="15" ry="8" fill="#C2710F"',
    'cx="100" cy="100" r="60"',
    'cx="78" cy="62" rx="17" ry="10"',
    'cx="64" cy="108" rx="9" ry="5.5" fill="#FF6B4A" opacity="0.35"',
    'd="M91 110 Q100 121 109 110"',
    'd="M14 120 A86 26 0 0 0 186 120"',
  ];
  let at = -1;
  for (const part of order) { const index = svg.indexOf(part, at + 1); assert.ok(index > at, `missing or out of order: ${part}`); at = index; }
  assert.match(svg, /stroke="#B3640A" stroke-width="11"/); assert.match(svg, /stroke="#FFEBC2" stroke-width="6.5"/);
  assert.match(svg, /transform="rotate\(-12 100 120\)"/);
  assert.match(svg, /cx="0.35" cy="0.28" r="0.8"/);
  assert.match(svg, /stop-color="#FFE6A6"/); assert.match(svg, /stop-color="#F9B94C"/); assert.match(svg, /stop-color="#D9811A"/);
  assert.match(svg, /stop-color="#7A3A00" stop-opacity="0.38"/);
  assert.doesNotMatch(svg, /<image|<img|href=/, "no images");
});

test("each state draws its own face and extras", () => {
  const faces: Record<CompanionState, RegExp[]> = {
    happy: [/cx="80" cy="94" rx="7.5" ry="10"/, /cx="123" cy="90" r="2.8"/, /M91 110 Q100 121 109 110/],
    focus: [/cx="80" cy="96" rx="8" ry="6.5"/, /cx="123" cy="94" r="2.3"/, /M69 82 L91 85/, /M109 85 L131 82/, /M93 113 L107 113/, /M18 52 L30 58/, /M186 72 L172 74/],
    celebrate: [/M72 97 Q80 83 88 97/, /M112 97 Q120 83 128 97/, /M88 106 Q100 134 112 106 Z/, /cx="100" cy="120" rx="6" ry="3.5" fill="#FF8F7A"/, /M26 29 Q26 42 39 42/],
    sleepy: [/M72 94 Q80 102 88 94/, /M112 94 Q120 102 128 94/, /M95 112 Q100 116 105 112/, />z</],
    thinking: [/cx="83" cy="90" rx="7.5" ry="10"/, /cx="126" cy="86" r="2.8"/, /M94 113 Q101 109 108 113/, /cx="181" cy="12" r="7.5"/, /cx="150" cy="40" r="4"/],
  };
  for (const state of COMPANION_STATES) for (const pattern of faces[state]) assert.match(html(state), pattern, `${state}: ${pattern}`);
  assert.match(html("sleepy"), /opacity="0.6"/, "the sleepy ring is dimmed");
  assert.doesNotMatch(html("happy"), /opacity="0.6"/);
  assert.doesNotMatch(html("happy"), /M72 97|M69 82/, "no other state's face leaks into happy");
});

test("gradient ids are unique per instance (useId) so several avatars on one page never share a gradient", () => {
  const both = renderToStaticMarkup(<><CompanionAvatar state="happy" /><CompanionAvatar state="focus" /></>);
  const ids = [...both.matchAll(/<(?:radial|linear)Gradient id="([^"]+)"/g)].map(match => match[1]);
  assert.equal(ids.length, 6);
  assert.equal(new Set(ids).size, 6);
  for (const id of ids) assert.match(id!, /^[A-Za-z0-9]+$/, "ids are safe inside url(#...)");
});

test("accessibility: decorative by default; standalone uses an i18n label (AR and EN) for every state; bob only on large instances", () => {
  assert.match(html("happy"), /aria-hidden="true"/); assert.doesNotMatch(html("happy"), /role="img"/);
  for (const locale of ["en", "ar"] as const) for (const state of COMPANION_STATES) {
    const label = companionCopy[locale].avatarLabel[state];
    assert.ok(label.length > 3);
    assert.match(html(state, 96, label), new RegExp(`role="img" aria-label="${label}"`));
    assert.doesNotMatch(html(state, 96, label), /aria-hidden/);
  }
  assert.notEqual(companionCopy.ar.avatarLabel.happy, companionCopy.en.avatarLabel.happy);
  for (const size of [40, 56]) assert.doesNotMatch(html("happy", size), /class="bob"/);
  for (const size of [96, 200]) assert.match(html("happy", size), /class="bob"/);
  const css = read("../src/features/study-companion/avatar.module.css");
  assert.match(css, /prefers-reduced-motion: reduce\) \{ \.bob \{ animation: none; \} \}/);
  assert.match(css, /html\[data-motion="reduce"\]\) \.bob \{ animation: none; \}/);
});

test("the old avatar is gone and the new one is wired: host provides the ambient face, the panel adds 'thinking', launcher stays collapsed", () => {
  const model = read("../src/features/study-companion/model.ts");
  assert.doesNotMatch(model, /Mood/);
  const avatar = read("../src/features/study-companion/avatar.tsx");
  assert.doesNotMatch(avatar, /mood|var\(--foreground|8874c9|study lamp/i);
  const host = read("../src/features/study-companion/host.tsx");
  assert.ok(host.includes("useAmbientCompanionState()") && host.includes("ambient={ambient}"));
  assert.ok(host.includes("useEffect(() => { if (!open) setMood(ambient); }, [open, ambient]);") && /className=\{`lq-glass \$\{styles\.bubble\}`\} data-liquid-face=""/.test(host), "launcher: the drop wears the ambient face");
  const runtime = read("../src/features/liquid/runtime.ts");
  assert.ok(runtime.includes("mood: currentMood()") && runtime.includes('"[data-liquid-face]"'));
  assert.ok(host.includes("<LiquidBadge percent={70} size={40} />"), "notice toast");
  assert.ok(host.includes("const [open, setOpen] = useState(false);"), "starts collapsed");
  assert.doesNotMatch(host, /useEffect\([^)]*setOpen\(true\)/, "never auto-opens");
  const panel = read("../src/features/study-companion/panel.tsx");
  assert.ok(panel.includes('const state: CompanionState = pending ? "thinking" : ambient;'));
  assert.ok(panel.includes("useEffect(() => setMood(state), [state]);") && panel.includes('<div className={styles.face} data-liquid-face="" />'), "the panel wears the living face");
  assert.ok(panel.includes('<span role="status">{t.mood[state]}</span>'), "the mood is also written");
  for (const locale of ["en", "ar"] as const) assert.equal(new Set(COMPANION_STATES.map(state => companionCopy[locale].mood[state])).size, 5);
  assert.match(read("../src/features/study-companion/companion.module.css"), /html:has\(\[data-companion-panel\]\)\) :global\(\.liquid-screen-layer\) \{ z-index: 61; \}/, "the face is drawn above the open panel");
  const hook = read("../src/features/study-companion/use-companion-state.ts");
  assert.ok(hook.includes("COMPANION_FOCUS_STATE_EVENT") && hook.includes("COMPANION_TASK_COMPLETED_EVENT") && hook.includes("COMPANION_IDLE_MS"));
  const timer = read("../src/features/focus/timer.tsx");
  assert.ok(timer.includes('"focusly-focus-state"'), "the Focus timer already emits the event the companion listens to");
  const workspace = read("../src/features/planning/workspace.tsx");
  assert.ok(workspace.includes("new Event(COMPANION_TASK_COMPLETED_EVENT)") && workspace.includes('task.status !== "completed"'));
  assert.equal(COMPANION_TASK_COMPLETED_EVENT, "focusly-task-completed");
  assert.ok(!existsSync(new URL("../public/companion.png", import.meta.url)));
});
