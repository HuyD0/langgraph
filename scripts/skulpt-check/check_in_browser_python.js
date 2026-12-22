// Runs every exercise's reference solution through Skulpt (the in-browser Python the page uses),
// with the page's own test harness. Usage (from scripts/skulpt-check, after `uv run drill build-page`):
//   npm install && node check_in_browser_python.js
const fs = require("fs"), path = require("path"), vm = require("vm");
const ctx = { console, setTimeout, clearTimeout, Promise }; ctx.window = ctx; ctx.self = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
const sk = path.join(__dirname, "node_modules/skulpt/dist");
vm.runInContext(fs.readFileSync(path.join(sk, "skulpt.min.js"), "utf8"), ctx);
vm.runInContext(fs.readFileSync(path.join(sk, "skulpt-stdlib.js"), "utf8"), ctx);
const html = fs.readFileSync(path.join(__dirname, "../../dist/daily-drill.html"), "utf8");
const data = html.slice(html.indexOf("const D = ") + 10, html.indexOf(";\nconst BANK = D.bank"));
const pyFn = html.slice(html.indexOf("function py(v)"), html.indexOf("const short ="));
// The harness, plus the JSON helper (PY_JSON) it pastes into every run.
const harnessFn = html.slice(html.indexOf("const PY_JSON = String.raw`"), html.indexOf("async function runPython"));
vm.runInContext(`var D = ${data};\n${pyFn}\n${harnessFn}`, ctx);
async function run(src) {
  let out = "";
  ctx.Sk.configure({ output: t => { out += t; }, read: f => { if (!ctx.Sk.builtinFiles || !ctx.Sk.builtinFiles.files[f]) throw new Error("not found " + f); return ctx.Sk.builtinFiles.files[f]; }, __future__: ctx.Sk.python3, execLimit: 4000 });
  try { await ctx.Sk.misceval.asyncToPromise(() => ctx.Sk.importMainWithBody("<stdin>", false, src, true)); } catch (e) { return { out, error: e.toString() }; }
  return { out };
}
(async () => {
  let bad = 0;
  const labs = html.slice(html.indexOf("const quickLabs = ["), html.indexOf("const quickDrafts = "));
  const examples = vm.runInContext(labs + "\nquickLabs", ctx);
  if (examples.length !== 3) throw new Error("Missing practice examples");
  const projects = vm.runInContext(html.slice(html.indexOf("function projectChoice("),
    html.indexOf("const projectExperiments = ")) + "\nPROJECTS", ctx);
  if (projects.length !== 8) throw new Error("Missing project");
  for (const project of projects) {
    let prior = "";
    for (const step of project.stages.filter(s => s.fn)) {
      examples.push({ ...step, starter: prior + step.starter, solution: prior + step.solution });
      prior += step.solution + "\n\n";
    }
  }
  for (const p of examples) {
    const first = await run(ctx.harness(p, p.starter));
    if (first.error || !first.out.includes("|fail|") || !first.out.includes("|ok|")) {
      bad++;
      console.log("FAIL practice starter", p.fn, first.error || first.out);
    }
  }
  for (const p of [...ctx.D.bank, ...examples]) {
    const r = await run(ctx.harness(p, p.solution));
    const ok = r.out.split("\n").filter(l => l.startsWith("@@") && l.includes("|ok|")).length;
    if (ok !== p.cases.length || r.error) { bad++; console.log("FAIL", p.id, ok + "/" + p.cases.length, r.error || ""); }
  }
  console.log(bad ? "FAILURES: " + bad : "ALL " + (ctx.D.bank.length + examples.length) + " SOLUTIONS PASS IN SKULPT");
  process.exit(bad ? 1 : 0);
})();
