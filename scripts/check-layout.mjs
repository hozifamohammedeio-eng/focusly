/**
 * Layout check in a real Chrome: fails on any sideways overflow or off-centre page.
 *
 *   npm run check:layout -- [--base http://localhost:3000] [--only app|public] [--shots <dir>] (pictures at 390 and 1440) [--pages /app/tasks,/login]
 *
 * It needs a running app. The signed-in pages also need FOCUSLY_LAYOUT_LOGIN: a file outside git with
 * "Email: ..." and "Password: ..." lines of a TEST account. It only looks: it never writes to the database.
 * Before the pages it breaks one on purpose, three ways, to prove that a broken layout is really caught.
 */
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const WIDTHS = [[360, 740], [390, 844], [768, 1024], [1280, 800], [1440, 900], [1920, 1080]];
const APP = ["/app", "/app/tasks", "/app/subjects", "/app/planner", "/app/calendar", "/app/schedule", "/app/focus", "/app/city", "/app/statistics", "/app/challenges", "/app/achievements", "/app/profile", "/app/settings"];
const PUBLIC = ["/", "/login", "/signup", "/forgot-password", "/reset-password", "/confirm-email", "/privacy", "/terms", "/no-such-page"];

const option = (name, fallback) => { const at = process.argv.indexOf(`--${name}`); return at < 0 ? fallback : process.argv[at + 1]; };
const base = option("base", "http://localhost:3000"), only = option("only", ""), shots = option("shots", ""), picked = option("pages", "")?.split(",").filter(Boolean);
if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(base)) throw new Error("This check runs on a local app only.");
const pages = picked.length ? picked : [...(only === "app" ? [] : PUBLIC), ...(only === "public" ? [] : APP)];
if (shots) fs.mkdirSync(shots, { recursive: true });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const binary = [process.env.CHROME_PATH, "C:/Program Files/Google/Chrome/Application/chrome.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome"].find((file) => file && fs.existsSync(file));
if (!binary) throw new Error("Chrome was not found. Set CHROME_PATH.");
const home = fs.mkdtempSync(path.join(os.tmpdir(), "focusly-layout-"));
const chrome = spawn(binary, ["--headless=new", "--hide-scrollbars", "--ignore-gpu-blocklist", "--no-first-run", "--remote-debugging-port=0", `--user-data-dir=${home}`, "about:blank"], { stdio: "ignore" });

/** Runs inside the page. Returns every layout problem as a short sentence. */
function inspect() {
  const wide = document.documentElement.clientWidth, middle = wide / 2, found = [], near = (a, b) => Math.abs(a - b) <= 1.5;
  const box = (element) => element.getBoundingClientRect(), centre = (element) => box(element).left + box(element).width / 2;
  const name = (element) => `${element.tagName.toLowerCase()}.${String(element.className.baseVal ?? element.className).split(" ")[0]}`;
  if (innerWidth !== window.__width) found.push(`the page forced the screen to ${innerWidth}px`);
  if (document.documentElement.scrollWidth > wide) found.push(`the page is ${document.documentElement.scrollWidth}px wide`);
  if (Math.round(scrollX)) found.push(`the page is scrolled sideways by ${scrollX}px`);
  if (!near(box(document.body).left, 0) || !near(box(document.body).width, wide)) found.push(`body sits at ${box(document.body).left}, ${box(document.body).width}px wide`);

  // Anything drawn outside the screen, unless a scrolling or clipping parent holds it on purpose.
  const held = (element) => { for (let up = element.parentElement; up && up !== document.body; up = up.parentElement) if (getComputedStyle(up).overflowX !== "visible") return true; return false; };
  const lost = [...document.body.querySelectorAll("*")].filter((element) => {
    const { left, right, width, height } = box(element);
    if (!width || !height || (left >= -1.5 && right <= wide + 1.5)) return false;
    const style = getComputedStyle(element);
    return style.visibility !== "hidden" && style.opacity !== "0" && !element.closest("[aria-hidden=true], .sr-only, .skip-link") && !held(element);
  });
  for (const element of lost.slice(0, 3)) found.push(`${name(element)} is outside the screen (${Math.round(box(element).left)} to ${Math.round(box(element).right)})`);

  // A label of a segmented group must fit inside its own button, or it runs into the next one.
  for (const button of document.querySelectorAll("[data-seg] [data-on]")) {
    if (!box(button).width) continue;
    const text = document.createRange(); text.selectNodeContents(button);
    const spill = Math.round(text.getBoundingClientRect().width - box(button).width);
    if (spill > 1) found.push(`the label "${button.textContent.trim()}" is ${spill}px wider than its button`);
  }

  // First visit: a text of the pinned part is always completely on the screen, under the header and beside the drop.
  if (document.querySelector("[data-liquid-pinned]")) for (const step of document.querySelectorAll("[data-step]")) {
    if (getComputedStyle(step).opacity < 0.95) continue;
    const lines = [...step.children].filter((child) => box(child).height).map(box), top = Math.min(...lines.map((line) => line.top)), bottom = Math.max(...lines.map((line) => line.bottom));
    if (top < 70 || bottom > innerHeight) found.push(`the text of moment ${step.dataset.step} runs from ${Math.round(top)} to ${Math.round(bottom)} on a ${innerHeight}px screen`);
  }

  // Blocks that must share the middle of the screen.
  const shown = (selector) => [...document.querySelectorAll(selector)].filter((element) => box(element).width && getComputedStyle(element).visibility !== "hidden");
  for (const element of shown("main, nav:not([data-liquid-edge]) > [data-seg]")) if (!near(centre(element), middle)) found.push(`${name(element)} is ${Math.round(centre(element) - middle)}px off centre`);
  const dock = shown("[data-fx-shell] > nav")[0], header = shown("[data-fx-shell] > header")[0];
  if (dock && box(dock).top < 100 && !near(centre(dock), middle)) found.push(`the navigation is ${Math.round(centre(dock) - middle)}px off centre`);
  if (header) {
    const [logo, actions] = [header.firstElementChild, header.lastElementChild].map(box), rtl = document.documentElement.dir === "rtl";
    const start = rtl ? wide - logo.right : logo.left, end = rtl ? actions.left : wide - actions.right;
    if (!logo.width || !near(start, end)) found.push(`the logo and the account are not at equal distances from the edges (${Math.round(start)} and ${Math.round(end)})`);
  }
  return found;
}

let failed = 0, checked = 0, code = 0;
try {
  const portFile = path.join(home, "DevToolsActivePort");
  for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await sleep(100);
  await sleep(100);
  const port = fs.readFileSync(portFile, "utf8").split("\n")[0];
  const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((item) => item.type === "page");
  const socket = new WebSocket(tab.webSocketDebuggerUrl), waiting = new Map();
  let id = 0;
  await new Promise((resolve) => { socket.onopen = resolve; });
  socket.onmessage = ({ data }) => { const message = JSON.parse(data); waiting.get(message.id)?.(message.result ?? {}); waiting.delete(message.id); };
  const send = (method, params = {}) => new Promise((resolve) => { waiting.set(++id, resolve); socket.send(JSON.stringify({ id, method, params })); });
  const run = async (expression) => {
    const { result, exceptionDetails } = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
    if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? "page error");
    return result?.value;
  };
  const until = async (expression, ms = 30000) => { for (const start = Date.now(); Date.now() - start < ms;) { try { if (await run(expression)) return; } catch { /* the page is changing */ } await sleep(100); } throw new Error(`Timed out: ${expression}`); };
  const size = async ([width, height]) => { await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width < 700 }); await run(`window.__width = ${width}`); };
  const open = async (url) => { await send("Page.navigate", { url: base + url }); await sleep(250); await until(`location.origin === ${JSON.stringify(base)} && document.readyState === "complete" && !!document.querySelector("main") && !document.querySelector("[aria-busy=true], .app-loading")`); await sleep(700); await run("window.__width ??= innerWidth"); };
  /** The same event the language button sends. Nothing is saved. */
  const speak = (locale) => run(`document.documentElement.lang="${locale}";document.documentElement.dir="${locale === "ar" ? "rtl" : "ltr"}";dispatchEvent(new Event("focusly-locale-change"))`);
  const problems = () => run(`(${inspect})()`);
  /** A slow computer may need a few frames after a change of size; whatever is still wrong after that is a real problem. */
  const settled = async () => { let found = await problems(); for (let i = 0; i < 5 && found.length; i++) { await sleep(300); found = await problems(); } return found; };
  const report = (label, found) => { checked++; if (found.length) { failed++; console.log(`FAIL ${label}\n     ${found.join("\n     ")}`); } };
  /** The whole page as one picture. The screen is made as tall as the page: Chrome's "beyond the viewport" mode shifts right-to-left pages. */
  const picture = async (file, [width, height], whole) => {
    if (whole) { const tall = await run("document.documentElement.scrollHeight"); if (tall > height) { await size([width, Math.min(tall, 4000)]); await sleep(500); } }
    const { data } = await send("Page.captureScreenshot", { format: "jpeg", quality: 82 });
    fs.writeFileSync(path.join(shots, `${file}.jpg`), Buffer.from(data, "base64"));
  };

  await send("Page.enable");
  if (pages.some((page) => page.startsWith("/app"))) {
    if (!process.env.FOCUSLY_LAYOUT_LOGIN) throw new Error("Set FOCUSLY_LAYOUT_LOGIN to the TEST account file, or use --only public.");
    const text = fs.readFileSync(process.env.FOCUSLY_LAYOUT_LOGIN, "utf8");
    await open("/login");
    for (const [type, key] of [["email", "Email"], ["password", "Password"]]) { await run(`document.querySelector("input[type=${type}]").focus()`); await send("Input.insertText", { text: text.match(new RegExp(`${key}:\\s+(\\S+)`))[1] }); }
    await run('document.querySelector("form button[type=submit]").click()');
    await until('location.pathname.startsWith("/app")');
  }

  // The check checks itself: these broken pages must all be caught.
  await size(WIDTHS[4]); await open(pages[0]);
  for (const locale of ["ar", "en"]) {
    await speak(locale); await sleep(200);
    const mistakes = { "a block that is too wide": "const b=document.createElement('p');b.textContent='x';b.style.width='1700px';document.querySelector('main').append(b);return()=>b.remove()", "a page pushed aside": "document.body.style.translate='150px';return()=>document.body.style.translate=''", "a label wider than its button": "const s=document.createElement('div');s.dataset.seg='';s.innerHTML='<button data-on style=\"width:40px;white-space:nowrap\">a very long label</button>';document.querySelector('main').append(s);return()=>s.remove()", "main off centre": "const m=document.querySelector('main');m.style.position='relative';m.style.left='40px';return()=>{m.style.left='';m.style.position=''}" };
    for (const [label, body] of Object.entries(mistakes)) {
      await run(`window.__undo=(()=>{${body}})();1`);
      if (!(await problems()).length) throw new Error(`The check did not notice ${label} (${locale}).`);
      await run("window.__undo();1");
    }
  }

  for (const page of pages) {
    await size(WIDTHS[0]); await open(page);
    const landed = await run("location.pathname");
    if (landed !== page) { console.log(`SKIP ${page}: this account is sent to ${landed}`); continue; }
    for (const locale of ["ar", "en"]) {
      // Public pages are written by the server in the language of this cookie, so they are opened once per language.
      if (!page.startsWith("/app")) { await run(`document.cookie="focusly-locale=${locale}; Path=/"`); await open(page); }
      await speak(locale);
      const text = await run("document.querySelector('main').innerText"), arabic = (text.match(/[\u0621-\u064a]/g) ?? []).length > (text.match(/[a-z]/gi) ?? []).length;
      if (!page.startsWith("/app") && arabic !== (locale === "ar") && page !== "/no-such-page") report(`${page} ${locale}`, ["the page is not in this language"]);
      for (const screen of WIDTHS) {
        await size(screen); await sleep(300);
        report(`${page} ${locale} ${screen[0]}`, await settled());
        // The first visit changes while it scrolls, so every moment of it is looked at.
        if (page === "/") for (const at of [0.17, 0.37, 0.62, 0.95]) {
          await run(`(() => { const run = document.querySelector("main section"); scrollTo(0, (run.offsetHeight - innerHeight) * ${at}); })()`); await sleep(900);
          report(`${page} ${locale} ${screen[0]} at ${at}`, await settled());
        }
        if (page === "/") { await run("scrollTo(0, 0)"); await sleep(200); }
        if (shots && [390, 1440].includes(screen[0])) { await sleep(900); await picture(`${page === "/" ? "landing" : page.slice(1).replaceAll("/", "-")}-${locale}-${screen[0]}`, screen, page !== "/app/city"); await size(screen); }
      }
    }
  }
  // The same pages reached by pressing links, without a fresh load, right to left on a wide screen.
  if (pages.includes("/app/tasks")) {
    await size(WIDTHS[4]); await open("/app"); await speak("ar");
    for (const href of ["/app/tasks", "/app/subjects", "/app/planner", "/app/calendar", "/app/schedule", "/app/tasks", "/app"]) {
      await until(`!!document.querySelector('a[href="${href}"]')`);
      await run(`document.querySelector('nav a[href="${href}"], a[href="${href}"]').click()`);
      await until(`location.pathname === "${href}"`); await sleep(700);
      report(`${href} ar 1440 by link`, await settled());
    }
  }
  console.log(`${checked} layouts checked, ${failed} failed`);
  code = failed ? 1 : 0;
} catch (error) { console.log(`STOPPED: ${error.message}`); code = 2; }
chrome.kill();
for (let i = 0; i < 10; i++) { await sleep(300); try { fs.rmSync(home, { recursive: true, force: true }); break; } catch { /* Chrome is still closing */ } }
process.exit(code);
