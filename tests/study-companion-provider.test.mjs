import { test } from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

const fakeSdk = `
  export class ApiError extends Error { constructor(status) { super("private provider details"); this.status = status; } }
`;
registerHooks({ resolve(specifier, context, nextResolve) {
  if (specifier === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
  if (specifier === "@google/genai") return { url: `data:text/javascript,${encodeURIComponent(fakeSdk)}`, shortCircuit: true };
  return nextResolve(specifier, context);
} });
const { companionProviderBusy } = await import("../src/features/study-companion/provider.ts");
const { ApiError } = await import("@google/genai");

test("provider overload and outage are reported as busy; other errors are not", () => {
  assert.equal(companionProviderBusy(new ApiError(429)), true);
  assert.equal(companionProviderBusy(new ApiError(503)), true);
  assert.equal(companionProviderBusy(new ApiError(400)), false);
  assert.equal(companionProviderBusy(new Error("anything")), false);
});

test("the legacy single-reply companion path (askCompanion / requestCompanionReply) is gone", async () => {
  const { readFileSync } = await import("node:fs");
  const actions = readFileSync(new URL("../src/features/study-companion/actions.ts", import.meta.url), "utf8");
  const provider = readFileSync(new URL("../src/features/study-companion/provider.ts", import.meta.url), "utf8");
  const model = readFileSync(new URL("../src/features/study-companion/model.ts", import.meta.url), "utf8");
  assert.doesNotMatch(actions, /askCompanion|requestCompanionReply/);
  assert.doesNotMatch(provider, /generateContent|configuredGemini|requestCompanionReply/);
  assert.doesNotMatch(model, /parseAiReply|AiReply|AiIntent/);
});
