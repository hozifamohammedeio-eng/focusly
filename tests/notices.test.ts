import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const root = new URL("../src/", import.meta.url), read = (p: string) => readFileSync(new URL(p, root), "utf8").replace(/\r\n/g, "\n");

test("every notice goes through the shared one: on the screen, never at the end of the page", () => {
  const raw = (readdirSync(root, { recursive: true }) as string[]).map(f => f.replaceAll("\\", "/")).filter(f => f.endsWith(".tsx") && read(f).includes("study-toast"));
  assert.deepEqual(raw, ["components/ui/notice.tsx"]);
  for (const f of ["challenges/reward-toast", "progression/achievement-toast", "city/growth-toast", "city3d/coins-toast", "planning/workspace", "schedule/schedule-manager", "focus/timer"]) assert.match(read(`features/${f}.tsx`), /<Notice>/, f);
  assert.match(read("components/ui/notice.tsx"), /createPortal\(notice, host\)/);
});

test("the notices' place is in the shell, outside the animated page, and it stacks them", () => {
  const shell = read("components/shell/app-shell.tsx");
  assert.match(shell, /\{children\}<\/div>\s*<div className=\{styles\.floor\} aria-hidden="true" \/>\s*<NoticeHost \/>/); assert.equal(shell.split("<NoticeHost").length, 2);
  const css = read("app/globals.css"), stack = css.match(/\.study-toasts \{[^}]*\}/)![0], one = css.match(/\.study-toast \{[^}]*\}/)![0];
  assert.match(stack, /position: fixed/); assert.match(stack, /flex-direction: column/); assert.match(stack, /pointer-events: none/);
  assert.doesNotMatch(one, /position: fixed/, "single notices no longer share one spot"); assert.match(one, /pointer-events: auto/);
});
