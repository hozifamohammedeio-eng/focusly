import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { askHidden, decrypt, download, encrypt, inspect, passwordProblem, PROJECT, run, usbLetter } from "../scripts/backup-accounts.mjs";

const PASSWORD = "correct horse battery", TOKEN = "sbp_made_up_token", HASH = "$2a$10$made-up-hash", MAIL = "student@example.test";
const accounts = (change = {}) => JSON.stringify({ users: [{ id: "u1", email: MAIL, encrypted_password: HASH, raw_user_meta_data: { name: "طالب" } }, { id: "u2", email: "b@example.test", encrypted_password: null }],
  identities: [{ id: "i1", user_id: "u1" }], users_count: 2, identities_count: 1, ...change });
const answer = (data, status = 200) => async () => new Response(JSON.stringify([{ data }]), { status });

function setup(t, typed, options = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "accounts-")), lines = [], asked = [];
  t.after(() => fs.rmSync(root, { recursive: true, force: true }));
  const deps = { ask: async (label) => { asked.push(label); return typed.shift(); }, busOf: () => "USB", laptopDir: path.join(root, "laptop"), usbRoot: () => path.join(root, "usb"),
    log: (line) => lines.push(line), now: new Date("2026-12-24T10:00:00Z"), fetcher: answer(accounts()), ...options };
  const files = () => fs.readdirSync(root, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => path.join(f.parentPath, f.name));
  return { root, deps, lines, asked, files, output: () => lines.join("\n") };
}

test("both copies open with the password, and nothing readable is saved or printed", async (t) => {
  const s = setup(t, [TOKEN, PASSWORD, PASSWORD]);
  await run(["E:"], s.deps);
  assert.equal(s.files().length, 2);
  for (const file of s.files()) {
    const content = fs.readFileSync(file, "utf8");
    assert.equal(decrypt(content, PASSWORD).text, accounts());
    for (const secret of [MAIL, HASH, PASSWORD, TOKEN]) assert.ok(!content.includes(secret) && !s.output().includes(secret));
  }
});
test("a wrong password, a changed byte or a changed header never opens", () => {
  const content = encrypt(accounts(), PASSWORD, { users: 2 });
  assert.throws(() => decrypt(content, `${PASSWORD}!`), /Wrong password/);
  const at = content.indexOf("\n") + 20;
  assert.throws(() => decrypt(content.slice(0, at) + (content[at] === "A" ? "B" : "A") + content.slice(at + 1), PASSWORD), /damaged/);
  assert.throws(() => decrypt(content.replace('"users":2', '"users":3'), PASSWORD), /damaged/);
  assert.throws(() => decrypt("hello", PASSWORD), /not an accounts backup/);
  assert.notEqual(content, encrypt(accounts(), PASSWORD, { users: 2 }));
});
test("one read-only request to the production project, and errors never repeat the answer", async () => {
  const calls = [];
  await download(TOKEN, async (url, options) => { calls.push([url, options]); return answer(accounts())(); });
  assert.equal(calls.length, 1);
  assert.equal(calls[0][0], `https://api.supabase.com/v1/projects/${PROJECT}/database/query/read-only`);
  assert.match(JSON.parse(calls[0][1].body).query, /^select /);
  await assert.rejects(download(TOKEN, answer(MAIL, 401)), (e) => /refused/.test(e.message) && !e.message.includes(TOKEN));
  await assert.rejects(download(TOKEN, answer(MAIL, 500)), (e) => /HTTP 500/.test(e.message) && !e.message.includes(MAIL));
});
test("incomplete accounts are refused and nothing is saved", async (t) => {
  for (const change of [{ users: [] }, { users_count: 3 }, { identities_count: 5 }, { users: [{ id: "u1" }, { id: "u2" }] }, { identities: [{ id: "i1", user_id: "other" }] }]) assert.throws(() => inspect(accounts(change)));
  const s = setup(t, [TOKEN, PASSWORD, PASSWORD], { fetcher: answer(accounts({ users_count: 3 })) });
  await assert.rejects(run(["E:"], s.deps), /does not match/);
  assert.equal(s.files().length, 0);
});
test("only a USB drive is accepted, before any secret is typed", async (t) => {
  assert.equal(usbLetter("e:\\", () => "USB"), "E");
  for (const value of [undefined, "", "D:\\folder", "\\\\server\\share", "OneDrive"]) assert.throws(() => usbLetter(value, () => "USB"), /drive letter/);
  const s = setup(t, [], { busOf: () => "NVMe" });
  await assert.rejects(run(["D:"], s.deps), /not a USB drive/);
  assert.deepEqual(s.asked, []);
});
test("weak, foreign-layout and mistyped passwords are asked again", async (t) => {
  assert.match(passwordProblem("short"), /12/); assert.match(passwordProblem("كلمة مرور طويلة"), /English/); assert.equal(passwordProblem(PASSWORD), null);
  const s = setup(t, [TOKEN, "short", PASSWORD, "different", PASSWORD, PASSWORD]);
  await run(["E:"], s.deps);
  assert.equal(s.asked.length, 6); assert.equal(s.files().length, 2);
});
test("a failed USB copy keeps the laptop copy and explains how to copy again", async (t) => {
  const s = setup(t, [TOKEN, PASSWORD, PASSWORD]);
  fs.writeFileSync(path.join(s.root, "usb"), "not a folder");
  await assert.rejects(run(["E:"], s.deps), /laptop copy is good[\s\S]*--copy/);
  const file = s.files().find((f) => f.endsWith(".enc"));
  fs.rmSync(path.join(s.root, "usb"));
  await run(["--copy", file, "E:"], s.deps);
  assert.equal(s.files().length, 2);
  await assert.rejects(run(["--copy", file, "E:"], s.deps), /already exists/);
});
test("practice uses made-up accounts, no token and no network; check counts only", async (t) => {
  const s = setup(t, [PASSWORD, PASSWORD, PASSWORD], { fetcher: () => assert.fail("network") });
  await run(["--practice", "E:"], s.deps);
  assert.ok(s.files().every((f) => path.basename(f).startsWith("practice-")));
  await run(["--check", s.files()[0]], s.deps);
  assert.match(s.lines.at(-1), /OK: 3 accounts.*PRACTICE/);
});
test("typing is hidden, editable, cancellable, and impossible to pipe in", async () => {
  const terminal = () => Object.assign(new EventEmitter(), { isTTY: true, raw: [], setRawMode(on) { this.raw.push(on); }, resume() {}, pause() {} });
  let shown = ""; const output = { write: (s) => { shown += s; } };
  const input = terminal(), typed = askHidden("Password", { input, output });
  input.emit("data", Buffer.from("abX")); input.emit("data", Buffer.from("\x7fc")); input.emit("data", Buffer.from("\x1b[200~def\x1b[201~\r"));
  assert.equal(await typed, "abcdef"); assert.deepEqual(input.raw, [true, false]); assert.ok(!/ab|def/.test(shown));
  const other = terminal(), stopped = askHidden("Password", { input: other, output });
  other.emit("data", Buffer.from("ab\x03")); await assert.rejects(stopped, /Nothing was saved/); assert.deepEqual(other.raw, [true, false]);
  await assert.rejects(askHidden("Password", { input: { isTTY: false }, output }), /your own terminal/);
});
