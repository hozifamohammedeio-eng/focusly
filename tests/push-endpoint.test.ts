import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isSupportedPushEndpoint } from "../supabase/functions/_shared/push-endpoint";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const cases = JSON.parse(read("./push-endpoint-cases.json")) as { accepted: string[]; rejected: string[] };

test("the push services of Chrome, Firefox, Safari and Edge are supported", () => {
  for (const endpoint of cases.accepted) assert.equal(isSupportedPushEndpoint(endpoint), true, endpoint);
});

test("every other address is not supported", () => {
  for (const endpoint of cases.rejected) assert.equal(isSupportedPushEndpoint(endpoint), false, JSON.stringify(endpoint));
  for (const value of [null, undefined, 1, {}, "", `https://fcm.googleapis.com/${"a".repeat(4096)}`]) assert.equal(isSupportedPushEndpoint(value), false);
});

test("both senders check the address before each send", () => {
  for (const name of ["send-test-push", "send-scheduled-push"]) {
    const source = read(`../supabase/functions/${name}/index.ts`);
    assert.match(source, /import \{ isSupportedPushEndpoint \} from "\.\.\/_shared\/push-endpoint\.ts"/);
    const check = source.indexOf("if (!isSupportedPushEndpoint("), send = source.indexOf("webpush.sendNotification(");
    assert.ok(check > 0 && check < send, name);
    assert.equal(source.split("webpush.sendNotification(").length, 2, `${name} has one place that sends`);
    assert.doesNotMatch(source, /\bfetch\(/);
  }
});

test("a test notification is counted before devices are read, and refused without a counter", () => {
  const source = read("../supabase/functions/send-test-push/index.ts");
  const count = source.indexOf('rpc("consume_push_test_quota")');
  assert.ok(count > source.indexOf("auth.getUser(") && count < source.indexOf('.from("study_push_subscriptions")'));
  assert.match(source, /if \(quotaError \|\| !quota\) return jsonResponse\([^\n]+, 503\)/);
  assert.match(source, /if \(quota\.allowed !== true\) return jsonResponse\([^\n]+, 429\)/);
});
