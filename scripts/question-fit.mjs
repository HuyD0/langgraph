// Checks the platform deck's questions on a phone, in a real browser (Chrome, no installs):
//   node scripts/question-fit.mjs            (after `node deck/build.mjs`)
// For every question with choices, at six phone sizes, it opens the step, taps a wrong choice, asks
// for the answer, misses twice, and answers right, and it fails when:
//   - a choice that can still be tapped moves when the clue appears (measured on every frame);
//   - the coach's line is on the wrong side of the choices for the state;
//   - the open question, a right answer or the answer shown does not fit above the controls;
//   - a panel row is cut that was not cut before the tap;
//   - "What each choice does" does not open as a sheet, or closing it loses the keyboard's place;
//   - "See it again" leaves the fresh question with something still given up;
//   - a wide window (1366x860) draws any of the phone's folds, rows or links;
//   - a choice moves when a situation gives way to its panel, or is opened again under a clue.
// It prints where a clue or a second miss still runs over on the smallest screens (allowed: it scrolls).
// The rule is in docs/DESIGN_SYSTEM.md, "A question on a phone". Not part of `make check`: it needs Chrome.
import { spawn, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const CHROME = process.env.CHROME || ["/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser", "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe"].find(existsSync);
if (!CHROME) (console.error("Chrome was not found. Set CHROME to its program file."), process.exit(2));

const work = mkdtempSync(join(tmpdir(), "question-fit-"));
// the deck inside its wrapper, as the server sends it (the phone layout lives in the wrapper)
writeFileSync(join(work, "deck.html"), execFileSync("uv", ["run", "python", join("src", "drill", "server", "wrapper.py"), join("src", "drill", "content", "deck.html")], { cwd: root, maxBuffer: 1 << 28 }));
const page = pathToFileURL(join(work, "deck.html")).href;

const chrome = spawn(CHROME, ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${join(work, "profile")}`, "--no-first-run", "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const wsUrl = await new Promise((ok, no) => {
  let buf = "";
  chrome.stderr.on("data", (d) => { buf += d; const m = buf.match(/DevTools listening on (ws:\/\/\S+)/); if (m) ok(m[1]); });
  setTimeout(() => no(new Error("Chrome did not start")), 20000);
});
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener("open", r));
let n = 0;
const waiting = new Map();
ws.addEventListener("message", (ev) => { const m = JSON.parse(ev.data), w = m.id && waiting.get(m.id); if (w) (waiting.delete(m.id), m.error ? w[1](new Error(JSON.stringify(m.error))) : w[0](m.result)); });
const send = (method, params = {}, sessionId) => new Promise((ok, no) => { const id = ++n; waiting.set(id, [ok, no]); ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })); });
// every frame for 1.2 s after a tap: how far any choice that can still be tapped has moved
const WATCH = `window.__moved = 0; (() => { const bs = [...document.querySelectorAll("#choice ol button")], y0 = bs.map((x) => x.getBoundingClientRect().top), t0 = performance.now();
  const f = () => { bs.forEach((x, i) => { if (!x.disabled && x.getClientRects().length) window.__moved = Math.max(window.__moved, Math.abs(x.getBoundingClientRect().top - y0[i])); }); if (performance.now() - t0 < 1200) requestAnimationFrame(f); };
  requestAnimationFrame(f); })()`;

let latest = null;
async function open(key, W, H) {
  const { browserContextId } = await send("Target.createBrowserContext");
  const { targetId } = await send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await send("Target.attachToTarget", { targetId, flatten: true });
  const ev = async (expression) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  // a fixed function called in the page with values as arguments: no value is ever written into code
  const call = async (fn, ...args) => {
    const g = await send("Runtime.evaluate", { expression: "globalThis" }, sessionId);
    const r = await send("Runtime.callFunctionOn", { functionDeclaration: fn, objectId: g.result.objectId, arguments: args.map((value) => ({ value })), returnByValue: true, awaitPromise: true }, sessionId);
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: W > 760 ? 1 : 2, mobile: W <= 760 }, sessionId);
  // "@<n>" names the step as it is numbered today (a bare "#job.9" may be an older name for another step)
  await send("Page.navigate", { url: `${page}?from=drill&mode=normal#${key}${latest === null ? "" : "@" + latest}` }, sessionId);
  let there = false;
  for (let i = 0; i < 160 && !there; i++) {
    await sleep(150);
    try { there = await call(`function (key, any, wide) { return !!(window.Deck && Deck.order?.length && Deck.current() && (any || Deck.current().id + "." + Deck.state.beat === key) && document.querySelector("#choice[data-kind=predict] ol button") && (wide || document.body.classList.contains("station-lesson"))); }`, key, latest === null, W > 760); } catch {}
  }
  if (!there) throw new Error("the step did not open");
  // a situation that repeats the panel stays until the panel shows its facts: no choice moves when it goes
  if (W <= 760 && (await ev(`!!document.querySelector("#choice .pq-lead.rep")`))) {
    await ev(WATCH.replace("< 1200", "< 15000"));
    for (let i = 0; i < 100 && !(await ev(`document.getElementById("choice").classList.contains("rep-seen")`)); i++) await sleep(150);
    await sleep(600);
    const moved = Math.round(await ev("window.__moved || 0"));
    if (!(await ev(`document.getElementById("choice").classList.contains("rep-seen")`))) throw new Error("the panel never showed the facts the situation repeats");
    if (moved > 1) throw new Error(`a choice moved ${moved}px when the situation gave way to the panel`);
  }
  await sleep(3000); // the step's arrival has played
  return { ev, call, close: () => send("Target.disposeBrowserContext", { browserContextId }) };
}
const STATE = `JSON.stringify((() => {
  const c = document.getElementById("choice"), mid = document.getElementById("mid"), ol = c.querySelector("ol"), why = c.querySelector(".why");
  return { over: Math.max(0, mid.scrollHeight - mid.clientHeight), moved: Math.round(window.__moved || 0),
    whyFirst: !!why && !why.hidden && !!(why.compareDocumentPosition(ol) & Node.DOCUMENT_POSITION_FOLLOWING),
    cut: (JSON.stringify(Deck.kit._panelRects ? Deck.kit._panelRects() : []).match(/not shown/g) || []).length,
    inline: !!c.querySelector(".pq-res") && c.querySelector(".pq-res").getClientRects().length > 0,
    tiers: [...document.body.classList].filter((x) => /^q-t/.test(x)).join(" "),
    extras: [...c.querySelectorAll(".q-sit, .q-all, .q-miss")].filter((x) => x.getClientRects().length).map((x) => x.className).join(" ") };
})())`;
const SIZES = [[375, 667], [390, 690], [360, 740], [375, 812], [390, 844], [402, 874]];
// "shown" misses with the first wrong choice and "twice" with the last, so each wrong choice's clue is seen
const PATHS = ["right", "shown", "twice", "then-right", "again"];
const problems = [], notes = [];
async function run(key, W, H, path) {
  const t = await open(key, W, H), at = `${key} at ${W}x${H}, ${path}`;
  try {
    const pr = JSON.parse(await t.ev(`JSON.stringify((() => { const p = Deck.current().beats[Deck.state.beat].predict; return { answer: p.answer, n: p.options.length, whatIf: Array.isArray(p.whatIf), results: Array.isArray(p.results) }; })())`));
    const state = async () => JSON.parse(await t.ev(STATE));
    const tap = async (sel) => { await t.ev(WATCH); const ok = await t.call(`function (sel) { const e = document.querySelector(sel); if (e) e.click(); return !!e; }`, sel); await sleep(1500); return ok; };
    const pick = (i) => tap(`#choice ol li:nth-child(${i + 1}) button`);
    const a = await state();
    if (a.over) problems.push(`${at}: the open question is ${a.over}px taller than its room`);
    if (a.extras) problems.push(`${at}: the open question already draws ${a.extras}`);
    if (W > 760) {
      // a wide window: the card is whole, with none of the phone's folds, rows or links
      await pick(pr.whatIf ? 0 : pr.answer);
      const d = await state();
      if (d.extras || d.tiers) problems.push(`${at}: a wide window draws the phone's parts (${d.extras} ${d.tiers})`);
      if (!pr.whatIf && (await t.ev(`[...document.querySelectorAll("#choice ol li")].filter((x) => x.getClientRects().length).length`)) !== pr.n) problems.push(`${at}: a wide window folded a choice away`);
      return;
    }
    if (pr.whatIf) return; // (a decision with no wrong answer has its own way of answering)
    const wrong = [...Array(pr.n).keys()].filter((i) => i !== pr.answer);
    const answered = async (what) => {
      const s = await state();
      if (s.whyFirst) problems.push(`${at}: ${what}, and the coach's line is still before the choices`);
      if (s.inline) problems.push(`${at}: ${what}, and the list of what each choice does is drawn in the page`);
      if (s.cut > a.cut) problems.push(`${at}: ${what}, and a panel row is cut`);
      return s;
    };
    if (path === "right") {
      await pick(pr.answer);
      const s = await answered("a right answer");
      if (s.over) problems.push(`${at}: a right answer is ${s.over}px taller than its room`);
      if (pr.results) {
        await tap("#choice button[data-res]");
        if (!(await t.call(`function (n) { return !document.getElementById("qsheet").hidden && document.activeElement.classList.contains("qs-x") && document.querySelectorAll("#qsheet li").length === n; }`, pr.n))) problems.push(`${at}: "What each choice does" did not open as a sheet with every choice and the keyboard on Close`);
        await tap("#qsheet .qs-x");
        if (!(await t.ev(`document.getElementById("qsheet").hidden && !!document.activeElement.dataset.res`))) problems.push(`${at}: closing the sheet did not give the keyboard back to its link`);
      }
      return;
    }
    await pick(wrong[path === "twice" ? wrong.length - 1 : 0]);
    const c = await state();
    if (c.moved > 1) problems.push(`${at}: a choice moved ${c.moved}px when the clue appeared`);
    if (!c.whyFirst) problems.push(`${at}: the clue is not above the choices`);
    if (c.cut > a.cut) problems.push(`${at}: the clue cut a panel row`);
    if (c.over) notes.push(`${at}: the clue runs over by ${c.over}px (it scrolls)`);
    if (path === "shown" && /q-t3/.test(c.tiers)) {
      // the situation, folded for the clue, opened again by the learner: the choices stay under the finger
      await tap("#choice button[data-sit]");
      const o = await state();
      if (o.moved > 1) problems.push(`${at}: a choice moved ${o.moved}px when the situation was opened under a clue`);
      await tap("#choice button[data-sit]");
    }
    if (path === "again") {
      // "See it again" draws the question afresh: nothing the clue made it give up stays given up
      if (!(await tap("#choice button[data-retry]"))) return;
      for (let i = 0; i < 60 && !(await t.ev(`!!document.querySelector("#choice ol button:not([disabled])") && !document.body.classList.contains("clued") && document.querySelectorAll("#choice ol button[disabled]").length === 0`)); i++) await sleep(200);
      await sleep(2500);
      const s = await state();
      if (s.tiers !== a.tiers || s.extras) problems.push(`${at}: after "See it again" the open question is drawn as "${s.tiers} ${s.extras}", not "${a.tiers}" as when first opened`);
      return;
    }
    if (path === "shown") {
      await tap("#choice button[data-show]");
      const s = await answered("the answer shown");
      if (s.over) notes.push(`${at}: the answer shown runs over by ${s.over}px (it scrolls)`);
    } else if (path === "twice") {
      await pick(wrong[0]);
      const s = await answered("a second miss");
      if (s.over) notes.push(`${at}: a second miss runs over by ${s.over}px (it scrolls)`);
    } else if (path === "then-right") {
      await pick(pr.answer);
      const s = await answered("right after a miss");
      if (s.over) notes.push(`${at}: right after a miss runs over by ${s.over}px (it scrolls)`);
    }
  } finally {
    await t.close();
  }
}
let code = 0;
try {
  // the steps that ask a question with choices, from the built deck itself
  const first = await open("path.13", 390, 844);
  const keys = JSON.parse(await first.ev(`JSON.stringify(Deck.order.flatMap((sc) => sc.beats.map((b, i) => (b.predict ? sc.id + "." + i : null)).filter(Boolean)))`));
  latest = await first.ev(`Deck.stepMovesLatest ? Deck.stepMovesLatest() : 0`);
  await first.close();
  if (!keys.length) throw new Error("no question with choices was found in the deck");
  const jobs = keys.flatMap((key) => SIZES.flatMap(([W, H]) => PATHS.map((path) => [key, W, H, path])).concat([[key, 1366, 860, "wide"]]));
  for (let i = 0; i < jobs.length; i += 12) await Promise.all(jobs.slice(i, i + 12).map((j) => run(...j).catch((e) => problems.push(`${j[0]} at ${j[1]}x${j[2]}, ${j[3]}: ${String(e.message || e).slice(0, 160)}`))));
  console.log(`checked ${keys.length} question(s) (${keys.join(", ")}) at ${SIZES.length} phone sizes, ${PATHS.length} ways through each`);
  for (const x of notes) console.log("note: " + x);
  for (const x of problems) console.log("PROBLEM: " + x);
  console.log(problems.length ? `${problems.length} problem(s)` : "no problems");
  code = problems.length ? 1 : 0;
} catch (e) {
  console.error(String(e.stack || e));
  code = 2;
} finally {
  try { ws.close(); } catch {}
  chrome.kill();
  try { rmSync(work, { recursive: true, force: true }); } catch {}
}
process.exit(code);
