#!/usr/bin/env node
// Builds the deck into one HTML file. Needs only Node (no packages).
//
//   node build.mjs                 -> dist/deck.html (the page to publish) and dist/deck.local.html (open from disk)
//   node build.mjs --out <folder>  -> same, into another folder
//   node build.mjs --lint          -> only check the scenes, write nothing (was --check)
//   node build.mjs --verify        -> build in memory and compare with the page already written
//                                     (<out>/deck.html): exit 1 if they differ; writes nothing
//   node build.mjs --words <file>  -> the words a viewer reads for the branch, the environment, the
//                                     repos and the stacks, from <file> over words.json (section 0)
//   node build.mjs --only a.js,b.js -> build only these files from src/scenes/
//   node build.mjs --only a.js --standins -> the same, with placeholder stops for everything else
//   node build.mjs --taught        -> also list every codex word a step uses before the step that teaches
//                                     it, the allowed ones too, and every one in a codex meaning (D152)
//
// Only where the deck is authored (LAYOUT.legacy below; a copy made by tools/export-to-dd.mjs
// has none of these and stops on them as unknown options):
//   node build.mjs --legacy-ok     -> for the whole deck while the Round 7 scenes are still in it:
//                                     the Round 7 sources (the parent repo's folders, content/captured,
//                                     content/answered) may be used, and the Round 8 rules (mood, zone,
//                                     model, banned phrases, removed parts, panels, terms) are listed
//                                     as warnings and do not stop the build
//   node build.mjs --no-legacy     -> the normal build, said out loud: no Round 7 sources. It also
//                                     wins over --legacy-ok for the sources (the rules stay warnings)
//   node build.mjs --repo <folder> -> where the Round 7 sources are (default: the folder above this one)
//
// The normal build (no flag) is the Round 8 build: one overview, no levels and no detail pages
// needed, only the sources under example/ and content/captured-r8/. A scene that names a Round 7
// source stops it.
//
// It checks every scene before writing: ids, steps, narration, the words on screen, the
// `model`, `mood`, `zone`, `cams` and `term` options, calls to parts that were removed, a
// kit.panel too long for a phone, and that each file or output on show really exists with the
// line numbers it names. The rules are in design/api/build.md.

import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from "node:fs";
import { join, dirname, relative, basename, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";
import { userInfo, homedir } from "node:os";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
// ---- where things are. tools/export-to-dd.mjs rewrites this one block for Daily Drill's copy ----
//   ddDir   Daily Drill's horizon.js and horizon.css (the guide's drawing code)
//   out     the default --out: a folder (deck.html, deck.local.html, manifest.json), or with
//           single: true the one page file
//   single  write only the page, to the file --out names
//   needDD  a missing horizon.js or horizon.css stops the build
//   legacy  the Round 7 sources and their flags (--legacy-ok, --no-legacy, --repo)
const LAYOUT = { ddDir: "../src/drill/content/page", out: "../src/drill/content/deck.html", single: true, needDD: true, legacy: false };
const argv = process.argv.slice(2);
const VALUE_FLAGS = ["out", "only", "words"].concat(LAYOUT.legacy ? ["repo"] : []), PLAIN_FLAGS = ["lint", "verify", "standins", "taught"].concat(LAYOUT.legacy ? ["legacy-ok", "no-legacy"] : []);
for (let i = 0; i < argv.length; i++) {
  const a = argv[i];
  if (!a.startsWith("--")) continue;
  const name = a.slice(2);
  if (name === "check") {
    console.error("ERROR: --check is now --lint (only check the scenes, write nothing). --verify builds in memory and compares with the page already written.");
    process.exit(1);
  }
  if (VALUE_FLAGS.includes(name)) i++;
  else if (!PLAIN_FLAGS.includes(name)) {
    console.error(`ERROR: unknown option ${a}. Options: ${VALUE_FLAGS.map((f) => "--" + f + " <value>").concat(PLAIN_FLAGS.map((f) => "--" + f)).join(", ")}`);
    process.exit(1);
  }
}
const arg = (name, def) => {
  const i = argv.indexOf("--" + name);
  return i >= 0 && argv[i + 1] ? argv[i + 1] : def;
};
const flag = (name) => argv.includes("--" + name);
const outPath = resolve(arg("out", join(here, LAYOUT.out)));
const repo = LAYOUT.legacy ? resolve(arg("repo", join(here, ".."))) : ""; // the Round 7 sources (section 1a)
const checkOnly = flag("lint"), verifyOnly = flag("verify"), legacyOk = flag("legacy-ok"), noLegacy = flag("no-legacy");
const rawRead = (p) => readFileSync(p, "utf8");
const posix = (p) => p.split("\\").join("/");
const fatal = (msg) => {
  console.error("ERROR: " + msg);
  process.exit(1);
};

// ---- 0. the words: what a viewer reads for things that differ from one platform to another ----
// words.json holds every key and its public default; --words <file> gives other values for some of
// them. In the sources a word is a token, __DECK_<KEY>__ (the key in capitals, dots as
// underscores), or __DECK_<KEY>_CAP__ for the word with a capital first letter. Tokens stand only
// in words a viewer reads (narration, labels, titles, the example files' comments and branch
// lines); never in a source key, a code name or a regular expression. read() puts the words in, so
// every check below sees the words the page will show; w(key) gives one word to build.mjs's own
// tables. An unknown key, a value of the wrong shape, or a token left over stops the build.
const WORDS_FILE = join(here, "words.json");
if (!existsSync(WORDS_FILE)) fatal("words.json is missing: it holds every word key and its default");
let words;
try {
  words = JSON.parse(rawRead(WORDS_FILE));
} catch (e) {
  fatal("words.json is not JSON: " + e.message);
}
const WORD_KEYS = Object.keys(words);
const overlay = arg("words", "");
if (overlay) {
  let mine;
  try {
    mine = JSON.parse(rawRead(resolve(overlay)));
  } catch (e) {
    fatal(`--words ${overlay}: ` + (e.code === "ENOENT" ? "no such file" : "not JSON: " + e.message));
  }
  if (!mine || typeof mine !== "object" || Array.isArray(mine)) fatal(`--words ${overlay}: must be one object of "key": "value" pairs`);
  for (const k of Object.keys(mine)) if (!WORD_KEYS.includes(k)) fatal(`--words ${overlay}: unknown key "${k}". The keys are those of words.json: ${WORD_KEYS.join(", ")}`);
  words = Object.assign({}, words, mine);
}
// the shape each value must have (a word on screen, never markup); every one fits
// ^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,39}$, a title (shown in a 44-character header) is 16 or fewer,
// and drill.link is empty or a link a page may follow in the same tab
const WORD_SHAPES = [
  [/\.title$/, /^[A-Za-z0-9][A-Za-z0-9 ._/-]{0,15}$/, "letters, digits, spaces and . _ / -, 16 characters or fewer"],
  [/^branch$/, /^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$/, "a branch name: letters, digits and . _ / -, no spaces, 40 characters or fewer"],
  [/^drill\.link$/, /^(?:|(?:\.{1,2}\/|\/(?!\/)|https:\/\/[A-Za-z0-9.-]+\/?)[A-Za-z0-9._~/#?=&%+-]{0,160})$/, 'empty, or a relative link ("./"), a path ("/x") or an https:// address'],
  [/./, /^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/, "a name: letters, digits and . _ -, no spaces, 40 characters or fewer"],
];
for (const k of WORD_KEYS) {
  const v = words[k];
  const [, re, say] = WORD_SHAPES.find(([kr]) => kr.test(k));
  if (typeof v !== "string" || !re.test(v)) fatal(`word "${k}" is ${JSON.stringify(v)}${overlay ? ` (from ${overlay} or words.json)` : ""}: it must be ${say}`);
}
const tokenName = (k) => k.toUpperCase().replace(/\./g, "_");
const TOKEN_RE = new RegExp("__DECK_(" + WORD_KEYS.map(tokenName).sort((a, b) => b.length - a.length).join("|") + ")(_CAP)?__", "g");
const byToken = Object.fromEntries(WORD_KEYS.map((k) => [tokenName(k), k]));
const tokensSeen = new Set();
const subst = (text) =>
  text.replace(TOKEN_RE, (m, name, cap) => {
    tokensSeen.add(byToken[name]);
    const v = words[byToken[name]];
    return cap ? v.charAt(0).toUpperCase() + v.slice(1) : v;
  });
// a token's shape: __DECK_ <capitals, digits, _> __ (the page's own globals, window.__DECK_SOURCES
// and the like, never end in __)
const LEFT_RE = /__DECK_[A-Z0-9_]+__/;
const read = (p) => {
  const t = subst(rawRead(p));
  const left = LEFT_RE.exec(t);
  if (left) fatal(`${posix(relative(here, p))} has a token build.mjs does not know: "${left[0]}". The words are the keys of words.json`);
  return t;
};
const w = (k) => {
  if (!(k in words)) throw new Error("build.mjs asks for word " + k + ", which words.json does not have");
  tokensSeen.add(k);
  return words[k];
};
// a path as a viewer reads it: the environment's folder, and the file named after it, in its words
// (environments/dev.yml, environments/dev/README.md). The key itself never changes.
const shownPath = (path) => path.split("/").map((seg) => seg.replace(/^dev(?=\.|$)/, () => w("env.dev"))).join("/");

// ---- 1. everything a panel may show ----
function walk(dir, out = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (e.name.startsWith(".terraform") || e.name === "__pycache__" || e.name === "node_modules" || e.name === ".DS_Store") continue;
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}
const lineCount = (t) => t.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n").length;
const linesOf = (t) => t.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
const sources = {};

// ---- 1a. Round 7 sources: the parent repo's files, content/captured, content/answered ----
// Kept while the Round 7 scenes exist, and used only with --legacy-ok. Their keys are always
// known, so a scene that asks for one in the normal build gets a clear error.
const legacy = {};
if (LAYOUT.legacy) {
  const read = rawRead;
  const exts = new Set([".tf", ".hcl", ".yml", ".yaml", ".py", ".json", ".ps1", ".md"]);
  for (const d of ["terraform-runbook", "terraform-workspace-module", "terraform-sandbox-config", "src/config_validation", "stacks", "scripts", ".github/workflows", "docs"]) {
    const abs = join(repo, d);
    if (!existsSync(abs)) continue;
    for (const f of walk(abs)) {
      if (!exts.has(extname(f))) continue;
      const key = posix(relative(repo, f));
      legacy[key] = { text: read(f), display: key };
    }
  }
  for (const f of [".gitignore", ".gitattributes"]) if (existsSync(join(repo, f))) legacy[f] = { text: read(join(repo, f)), display: f };
  const capDir = join(here, "content/captured"), ansDir = join(here, "content/answered");
  if (existsSync(capDir))
    for (const f of readdirSync(capDir)) legacy["captured/" + basename(f, extname(f))] = { text: read(join(capDir, f)), display: f };
  if (existsSync(ansDir))
    for (const f of readdirSync(ansDir)) {
      const path = f.split("__").join("/");
      legacy[path + "@answered"] = { text: read(join(ansDir, f)), display: path };
    }
}
const useLegacy = legacyOk && !noLegacy;
if (useLegacy) Object.assign(sources, legacy);

// ---- 1b. Round 8 sources: example/ (the four repos) and content/captured-r8/ ----
// Keys (design/api/build.md):
//   example/<path under presentation/example>     example/config-repo/environments/dev.yml
//   captured-r8/<file name without .txt>          captured-r8/plan-create
// A file's title is the repo, a dot, the path inside the repo (ROUND8.md D7). The "before" copy
// and the gotcha copies are titled like the real file: their folder names never reach the page.
// (the words: words.json, section 0)
const REPOS = { "config-repo": w("repo.config.title"), "admin-wrapper": w("repo.admin.title"), "runbook-repo": w("repo.runbook.title"), "module-repo": w("repo.module.title") };
// A capture's title says where a developer would read that output: the stack and the kind of run,
// the check's name on the pull request, or the repo and the command (ROUND8-GROUNDED 3.4 to 3.8;
// names from content/FACTS-R8.md section 1). A title is at most 44 characters, so it fits a
// phone's header on one line. First match wins; a new capture with no row here gets a title made
// from its header, and the build says so.
const RUN = w("stack.service") + " · tracked run · ";
const CAPTURE_TITLES = [
  [/^plan-no-changes$/, w("stack.service") + " · proposed run · plan"], // what a pull request's plan prints (FACTS-R8 section 3)
  [/^plan-practice-proposed$/, w("stack.service") + " · proposed run · plan"], // (D139) your own ticket's pull request
  // the service layer's new setting, max_clusters (FACTS-R8 section 10)
  [/^plan-branch-max-clusters$/, w("stack.service") + " · your branch's plan"], // the stack pointed at your branch, before the merge
  [/^plan-max-clusters-3$/, RUN + "plan"], // after the merge: team analytics' line asks for 3
  [/^test-service-pass-max-clusters$/, w("repo.runbook.title") + " · databricks-service · tests"],
  [/^plan-tag-warehouse$/, RUN + "plan"], // week 3: your next runbook change, each warehouse tagged with its name
  // (D165) another team's workspace: the sales team's own config repo and stacks, the same runbook code
  [/^plan-.*-sales$/, "sales team's " + w("env.dev") + " service stack · plan"],
  // (D165) a run's first phase: which release of the workspace module the range picked
  [/^init-/, RUN + "init"],
  [/^plan-/, RUN + "plan"],
  [/^sample-plan-/, RUN + "plan"],
  [/^sample-apply-/, RUN + "apply"],
  // the foundation layer's own plans (its Azure code: FACTS-R8 section 15)
  [/^foundation-plan-/, w("stack.foundation") + " · plan"],
  [/^sample-foundation-plan-/, w("stack.foundation") + " · plan"],
  [/^check-config-/, "ci / config keys match the layers"],
  [/^test-service-/, w("repo.runbook.title") + " · databricks-service · tests"],
  [/^test-module-/, w("repo.module.title") + " · tests"],
  [/^validate-service$/, w("repo.runbook.title") + " · databricks-service"],
  [/^validate-admin-wrapper$/, w("repo.admin.title")],
  [/^validate-module(-[0-9.]+)?$/, w("repo.module.title")],
  [/^fmt-module(-[0-9.]+)?$/, w("repo.module.title")],
  [/^validate-account$/, w("repo.runbook.title") + " · databricks-account"],
  [/^schema-sql-endpoint$/, "provider schema · databricks_sql_endpoint"],
  [/^version$/, "terraform version"],
];
const untitled = [];
{
  const exDir = join(here, "example");
  const exts = new Set([".tf", ".hcl", ".yml", ".yaml", ".py", ".json", ".md", ".rego", ".sh", ".txt", ".toml", ".cfg"]);
  if (existsSync(exDir))
    for (const f of walk(exDir).sort()) {
      const rel = posix(relative(exDir, f));
      // not part of the four repos: how the captures were made, and the folder's own note
      if (rel.startsWith("_capture/") || rel === "README.md") continue;
      if (!exts.has(extname(f))) continue;
      // (D139) practice/: the config repo after your own ticket (the deck's last part), titled like the real file
      // (D165) teams/<team>/: another team's config repo, read by the same runbook code and module
      const copy = /^(before|practice)\//.test(rel) ? rel.split("/")[0] : /^teams\//.test(rel) ? rel.split("/").slice(0, 2).join("/") : (/^gotchas\/([^/]+)\//.exec(rel) || [])[1] || "";
      const inRepo = rel.replace(/^(before|practice)\//, "").replace(/^teams\/[^/]+\//, "").replace(/^gotchas\/[^/]+\//, "");
      const dir = inRepo.split("/")[0];
      if (!REPOS[dir]) fatal(`example/${rel} is not inside one of the four repo folders (${Object.keys(REPOS).join(", ")}), so it has no title. Move it, or teach build.mjs the folder.`);
      // what a viewer reads of the path: the environment's folder in its words (section 0)
      const inside = shownPath(inRepo.slice(dir.length + 1));
      const rec = { text: read(f), display: dir + "/" + inside, title: REPOS[dir] + " · " + inside, r8: "file", copy };
      // for a narrow screen: a title over 44 characters keeps the repo, the file's name, and as
      // many of the folders just above the file as still fit
      if (rec.title.length > 44 && inside.includes("/")) {
        const segs = inside.split("/");
        let keep = 1;
        while (keep + 1 < segs.length && (REPOS[dir] + " · \u2026/" + segs.slice(-(keep + 1)).join("/")).length <= 44) keep++;
        rec.short = REPOS[dir] + " · \u2026/" + segs.slice(-keep).join("/");
      }
      sources["example/" + rel] = rec;
    }
  const capDir = join(here, "content/captured-r8");
  if (existsSync(capDir))
    for (const f of readdirSync(capDir).sort()) {
      if (extname(f) !== ".txt") continue;
      const text = read(join(capDir, f));
      const header = text.split(/\r?\n/)[0];
      const rec = { text, display: "", r8: "capture", header };
      if (/^SAMPLE OUTPUT/.test(header)) {
        // no tool printed this: the panel carries the tag "sample output" (ROUND8.md D10.6)
        rec.sample = true;
        rec.tag = "sample output";
      } else if (/^# /.test(header)) {
        // "# <the command>   (how it ran)": the command, without the note in brackets
        const full = header.slice(2).split(/\s{3,}\(/)[0].trim();
        rec.fullCmd = full;
        // a plan was printed through a test run with pretend providers: its panel shows no command line
        rec.plan = /output of run "plan"/.test(header);
        if (!rec.plan) rec.cmd = full.split(", ")[0];
      } else fatal(`content/captured-r8/${f}: line 1 must be a header: "# <the command>   (how it ran)" or "SAMPLE OUTPUT: ..."`);
      const name = basename(f, ".txt");
      const row = CAPTURE_TITLES.find(([re]) => re.test(name));
      rec.title = row ? row[1] : rec.plan ? RUN + "plan" : rec.cmd || "output";
      if (!row) untitled.push(name);
      // a run's title without the stack's name: for a header that names the stack on a line of its
      // own (ROUND8-GROUNDED 3.6, phone), or beside a tag on a narrow screen
      const run = /^[^·]+ · ((?:tracked|proposed) run · .+)$/.exec(rec.title);
      if (run) rec.short = run[1];
      if (rec.title.length > 44) fatal(`content/captured-r8/${f}: its title "${rec.title}" is ${rec.title.length} characters; at most 44 (CAPTURE_TITLES in build.mjs)`);
      sources["captured-r8/" + name] = rec;
    }
}

// ---- 1c. display redactions: what the viewer sees of a source (the deck is all they get) ----
// Every source is shown with one redaction, and keeps its line count, so every line number a
// scene names stays right (recorded in content/FACTS.md, "Display redactions"):
//  - exercise markers: a line with TODO(stage...), and the comment lines that continue that note,
//    becomes a neutral comment; a ">>> ANSWER" or "<<< ANSWER" line becomes an empty comment.
//    The lines between the two ANSWER markers are left as they are. (Comment lines only.)
// A Round 8 capture also loses its line 1 (the header: the command, or "SAMPLE OUTPUT: ..."):
// the line stays, empty, so the numbers hold, and its words never reach the page.
const NOTE = "(note left out)";
function forDisplay(text) {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const lines = text.split(/\r?\n/);
  const isComment = (l) => /^\s*(#|\/\/)/.test(l);
  let inNote = false;
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // only comment lines carry the markers in code; prose (a .md file) is left alone
    const todo = isComment(l) ? l.indexOf("TODO(stage") : -1;
    const mark = isComment(l) ? l.search(/(>>>|<<<) ANSWER/) : -1;
    if (todo >= 0) {
      lines[i] = l.slice(0, todo).replace(/\s+$/, "") + " " + NOTE;
      inNote = true;
    } else if (mark >= 0) {
      lines[i] = l.slice(0, mark).replace(/\s+$/, "");
      inNote = false;
    } else if (inNote && isComment(l)) {
      lines[i] = l.match(/^\s*(#|\/\/)/)[0];
    } else inNote = false;
  }
  return lines.join(eol);
}
for (const k of Object.keys(sources)) {
  const src = sources[k];
  let shown = forDisplay(src.text);
  if (src.r8 === "capture") {
    const eol = shown.includes("\r\n") ? "\r\n" : "\n";
    const lines = shown.split(/\r?\n/);
    lines[0] = "";
    shown = lines.join(eol);
  }
  if (lineCount(shown) !== lineCount(src.text)) throw new Error("display redaction changed the line count of " + k);
  src.text = shown;
  if (src.r8 === "capture") {
    // the lines a panel may show: from 2, and not the "[exit code N]" line the capture script added
    const ls = linesOf(shown);
    src.exitLine = /^\[exit code \d+\]$/.test(ls[ls.length - 1]) ? ls.length : 0;
    src.range = [2, src.exitLine ? ls.length - 1 : ls.length];
  }
}

// ---- 1d. nothing real may reach the screen (Round 8 sources; every identifier is synthetic) ----
// The example and its captures use made-up ids only. Anything that looks real stops the build.
const SYNTHETIC = {
  storage: ["sttfstatedev0000", "dbxdevuc"], // storage accounts the example names
  githubOrgs: ["example-org"],
  workspaceHost: "adb-1000000000000000.0.azuredatabricks.net",
};
function looksReal(text) {
  const found = [];
  const add = (n, what, m) => found.push(`line ${n} looks like ${what}: ${m}`);
  let me = "";
  try {
    me = userInfo().username || "";
  } catch (e) {}
  const meRe = me.length >= 4 && !/^(root|admin|user|users|test|build|runner|guest|dev|developer|ubuntu|node)$/i.test(me) ? new RegExp(me.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") : null;
  text.split(/\r?\n/).forEach((l, i) => {
    const n = i + 1;
    for (const m of l.matchAll(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi)) if (!/^0{8}-0{4}-0{4}-0{4}-0{10}[0-9a-f]{2}$/i.test(m[0])) add(n, "a real id (not the all-zero form)", m[0]);
    for (const m of l.matchAll(/(?<![\w.-])\d{9,}(?![\w-])/g)) if (!/^[01]0+\d?$/.test(m[0])) add(n, "a real number id", m[0]);
    // (the domain ends in letters, as Daily Drill's scrub reads it: "none@0.12-0.2", a minimap beat, is not one)
    for (const m of l.matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}\b/g)) if (!/@(example\.(com|org|net)|[a-z0-9]+\.(dfs|blob)\.core\.windows\.net)$/i.test(m[0])) add(n, "an e-mail address", m[0]);
    // "%s.dfs.core.windows.net" is a format string, not an account
    for (const m of l.matchAll(/([a-z0-9]+)\.(?:dfs|blob|file|queue|table)\.core\.windows\.net/gi)) if (!SYNTHETIC.storage.includes(m[1]) && !(m[1] === "s" && l[m.index - 1] === "%")) add(n, "a real storage account", m[0]);
    for (const m of l.matchAll(/adb-\d+\.\d+\.azuredatabricks\.net/g)) if (m[0] !== SYNTHETIC.workspaceHost) add(n, "a real workspace URL", m[0]);
    for (const m of l.matchAll(/github\.com[/:]([A-Za-z0-9][\w.-]*)\//g)) if (!SYNTHETIC.githubOrgs.includes(m[1])) add(n, "a real GitHub organisation", m[0]);
    for (const m of l.matchAll(/(?:\/Users\/|\/home\/|[A-Za-z]:\\Users\\|\/var\/folders\/|\/private\/(?:tmp|var)\/)[^\s"']*/g)) add(n, "a path on someone's machine", m[0]);
    for (const m of l.matchAll(/\b(?:dapi[0-9a-f]{20,}|gh[pousr]_[A-Za-z0-9]{20,}|AKIA[0-9A-Z]{12,}|eyJ[A-Za-z0-9_-]{20,})|-----BEGIN [A-Z ]*PRIVATE KEY/g)) add(n, "a secret", m[0].slice(0, 12) + "...");
    if (meRe && meRe.test(l)) add(n, "the name of the account that ran this build", "(not repeated here)");
  });
  return found;
}
{
  const bad = [];
  for (const [k, src] of Object.entries(sources)) if (src.r8) for (const f of looksReal(src.text)) bad.push(`${k}: ${f}`);
  if (bad.length) {
    for (const b of bad) console.error("ERROR: " + b);
    fatal(`${bad.length} thing(s) in the Round 8 sources look real. Every identifier on screen must be synthetic. Nothing was written.`);
  }
}

// ---- 1e. Deck.lines and Deck.source: real lines of an embedded source, for a scene's own panels ----
// These two functions run in the page: the build writes their source into the page's script,
// before the engine. A scene (or a screen builder) uses them in build() or update() so a file or
// a plan on screen is never retyped:
//   kit.panel(Deck.lines("example/config-repo/environments/dev.yml", [[41, 44]], { typed: [44] }), { parent, title })
//   Deck.lines("plan-create", [[8, 11], 22, 50], { strong: [50] })      // a capture by its name alone
// Deck.lines returns what kit.panel takes: [{ t: "text", no: 41 }, ...]. A file's lines carry their
// real line number (`no`); output has none. Between two ranges it puts one dim "..." row.
// A capture's header (line 1) and its "[exit code N]" line are never given.
// Deck.source(key) returns the embedded record ({ text, title, short, tag, cmd, range, display }),
// with the same short form of a capture's key, or null.
function pageSource(key) {
  var all = window.Deck.sources || window.__DECK_SOURCES || {};
  if (typeof key !== "string") return null;
  if (all[key]) return all[key];
  // a capture may be named without its folder: "plan-create" (or "plan-create.txt")
  return (key.indexOf("/") < 0 && all["captured-r8/" + key.replace(/\.txt$/, "")]) || null;
}
function pageLines(key, ranges, o) {
  var D = window.Deck;
  var fail = function (msg) {
    if (D.fail) D.fail("Deck.lines", new Error(msg));
  };
  var src = D.source(key);
  if (!src) {
    fail('unknown source "' + key + '"');
    return [];
  }
  o = o || {};
  var all = src.text.replace(/\r\n/g, "\n").replace(/\n$/, "").split("\n");
  var first = src.range ? src.range[0] : 1, last = src.range ? src.range[1] : all.length;
  // ranges: left out (everything), one pair [from, to], or a list whose items are pairs or single
  // line numbers: [[8, 11], 22, 50]. Two bare numbers are always one pair: [8, 50] is 8 to 50.
  if (!ranges) ranges = [[first, last]];
  else if (ranges.length === 2 && typeof ranges[0] === "number" && typeof ranges[1] === "number") ranges = [ranges];
  var numbers = o.numbers == null ? !src.range : !!o.numbers;
  var has = function (list, n) {
    return !!list && list.indexOf(n) >= 0;
  };
  var out = [], prev = 0;
  for (var i = 0; i < ranges.length; i++) {
    var r = typeof ranges[i] === "number" ? [ranges[i], ranges[i]] : ranges[i];
    var a = r[0], b = r.length > 1 ? r[1] : r[0];
    if (!(a >= first && b <= last && a <= b && a > prev)) {
      fail("lines " + JSON.stringify(ranges[i]) + " of " + key + " are not inside " + first + ".." + last + ", going upwards");
      a = Math.max(a, first, prev + 1);
      b = Math.min(b, last);
    }
    if (prev && a > prev + 1 && o.gaps !== false) out.push({ t: "⋯", dim: true });
    for (var n = a; n <= b; n++) {
      var line = { t: all[n - 1] };
      if (numbers) line.no = n;
      if (has(o.typed, n)) line.typed = true;
      if (has(o.strong, n)) line.strong = true;
      if (has(o.dim, n)) line.dim = true;
      out.push(line);
    }
    prev = Math.max(prev, b);
  }
  return out;
}

// ---- 2. the code ----
const engineDir = join(here, "src/engine"), sceneDir = join(here, "src/scenes");
const engine = readdirSync(engineDir).filter((f) => f.endsWith(".js")).sort();
let sceneFiles = existsSync(sceneDir) ? readdirSync(sceneDir).filter((f) => f.endsWith(".js")).sort() : [];
// --only a.js,b.js builds just those scene files (so one person can work on a stop while others work on theirs)
if (arg("only", "")) {
  const want = arg("only", "").split(",").map((f) => (f.endsWith(".js") ? f : f + ".js"));
  for (const f of want) if (!sceneFiles.includes(f)) fatal("--only names " + f + ", which is not in src/scenes/");
  sceneFiles = sceneFiles.filter((f) => want.includes(f));
}
// --standins fills in every stop you did not include with a placeholder from examples/standins/,
// so the world has all its places while you work on your own.
const standDir = join(here, "examples/standins");
const dirOf = {};
for (const f of sceneFiles) dirOf[f] = sceneDir;
if (flag("standins")) {
  const all = existsSync(sceneDir) ? readdirSync(sceneDir) : [];
  for (const f of existsSync(standDir) ? readdirSync(standDir).filter((f) => f.endsWith(".js")) : []) {
    if (sceneFiles.includes(f)) continue;
    if (!arg("only", "") && all.includes(f)) continue;
    dirOf[f] = standDir;
    sceneFiles.push(f);
  }
  sceneFiles.sort();
}
// Engine files numbered under 50 are loaded before the scenes (so scene files may use what they
// define at the top level), the rest after. The build's own checks run the data files below.
const early = engine.filter((f) => parseInt(f, 10) < 50), late = engine.filter((f) => !(parseInt(f, 10) < 50));
const wrap = (dir, f) => `/* ---- ${posix(relative(here, join(dir, f)))} ---- */\n(function (Deck, THREE) {\n"use strict";\n${read(join(dir, f))}\n})(window.Deck, window.THREE);\n`;

// ---- 3. check the scenes without a browser ----
// errors stop the build. "New" errors are the Round 8 rules: --legacy-ok lists them as warnings.
const errors = [], warnings = [];
let levelReport = ""; // (D162) the count of new cases on each card, said with the report
let downgraded = 0;
const warn = (kind, msg) => warnings.push({ kind, msg });
const newError = (msg) => {
  if (legacyOk) {
    downgraded++;
    warn("legacy", msg);
  } else errors.push(msg);
};
const sandbox = vm.createContext({ console });
const run = (dir, f, Deck) => {
  const fn = new vm.Script(`(function (Deck, THREE) {"use strict";\n${read(join(dir, f))}\n})`, { filename: join(dir, f) }).runInContext(sandbox);
  fn(Deck, undefined);
};
const Deck = {};
// The engine's data files: no THREE, no page. 00-core.js: the scene registry, Deck.zones,
// Deck.moods. 05-model.js: Deck.platformModel. Both are numbered under 50, so the page has
// them before any scene file runs.
const DATA_FILES = ["00-core.js", "05-model.js"];
for (const f of DATA_FILES) {
  if (!engine.includes(f)) fatal(`src/engine/${f} is missing: the build reads it to check the scenes`);
  if (!early.includes(f)) fatal(`src/engine/${f} must be numbered under 50, so it loads before the scenes`);
  run(engineDir, f, Deck);
}
// (D54, the minimap) the map's grammar: Deck.map.parse checks each step's map below
if (engine.includes("34-map.js")) run(engineDir, "34-map.js", Deck);
const model = Deck.platformModel;
if (!model || !Array.isArray(model.parts) || !Array.isArray(model.zones) || !Array.isArray(model.labelKinds)) fatal("src/engine/05-model.js must set Deck.platformModel = { zones, parts, lamps, notes, you, labelKinds }");
for (const p of model.parts) if (!model.zones.includes(p.zone) || !Deck.zones[p.zone]) fatal(`Deck.platformModel: part "${p.id}" names zone "${p.zone}", which is not a zone`);
if (new Set(model.parts.map((p) => p.id)).size !== model.parts.length) fatal("Deck.platformModel: two parts share an id");

for (const f of sceneFiles) {
  const before = Deck.scenes.length;
  try {
    run(dirOf[f], f, Deck);
  } catch (e) {
    errors.push(`${f}: ${e.message} (scene files must not use THREE or the page outside build() and update())`);
  }
  for (const d of Deck.scenes.slice(before)) d._file = f;
}

// With --only, a detail scene may be built without its story scene: a stand-in stop is added for it.
const stubs = [];
if (arg("only", "")) {
  const have = new Set(Deck.scenes.filter((s) => s.act !== "detail").map((s) => s.station || s.id));
  for (const d of Deck.scenes.filter((s) => s.act === "detail"))
    if (!have.has(d.station)) {
      have.add(d.station);
      const def = { id: d.station, act: "story", station: d.station, stationName: d.station, title: d.station + " (stand-in)", beats: [{ words: "Stand-in stop.", note: "A stand-in so the details can be built alone." }] };
      stubs.push("Deck.scene(" + JSON.stringify(def) + ");");
      Deck.scene(Object.assign({ _file: "(stand-in)", build() {}, update() {} }, def));
    }
  if (stubs.length) console.log("added " + stubs.length + " stand-in stop(s) for the details");
}
// the stand-in stops come first, as in the page (their code is written before the scene files),
// so the manifest lists the scenes in the order the deck walks them
const story = Deck.scenes.filter((s) => s.act !== "detail" && s._file === "(stand-in)").concat(Deck.scenes.filter((s) => s.act !== "detail" && s._file !== "(stand-in)"));
const detail = Deck.scenes.filter((s) => s.act === "detail");
const stationOf = {};
story.forEach((s) => {
  if (!s.station) s.station = s.id;
  if (!(s.station in stationOf)) stationOf[s.station] = Object.keys(stationOf).length;
});
// a placeholder stop is not part of the deck: the Round 8 word and model rules leave it alone
const isStandIn = (s) => s._file === "(stand-in)" || dirOf[s._file] === standDir;

// ---- 3a. words ----
// an exclamation mark is allowed only inside backticks (a quoted real line such as `Apply complete!`)
const badText = (s) => (/!/.test(s.replace(/`[^`]*`/g, "")) ? "an exclamation mark (outside a quoted `line`)" : /\p{Extended_Pictographic}/u.test(s) ? "an emoji" : null);

// Banned on screen (ROUND8.md D1, D8, D11, D12, D13.6). Matched as whole words, any letter case:
// "at workspace level" is not "at work", "timestamp" is not "stamp", the mood "firstlight" is not
// "first light". A space in a phrase also matches a hyphen or a line break; a hyphen also matches
// a space or nothing ("hand made", "handmade").
const BANNED = [
  "at work", "in the lab", "this example's", "the example's", "helper script", "lab.ps1", "laptop", "stands in for",
  "in a simple set-up", "in this set-up", "approve", "hand change", "by hand", "hand-made", "hand-written", "hero",
  "blueprint", "stamp", "trick", "answer lamp", "lectern", "unveil", "first light", "gotcha",
  // Version 7 (design/ROUND8-V7-PLAN.md 3: the build's banned list): whole words; "endpoint" only in
  // prose (a `databricks_sql_endpoint` in backticks is code and passes)
  "lab", "lamp", "break-glass", "point it back", "point the stack", "read at", "endpoint",
  // (D119, first shipped as D113, the owner, 2026-12-04, at "Left out gives 1": "This language is confusing"):
  // say what is missing in a full sentence ("an entry with no `max_clusters`", "a setting that is not set")
  "left out", "leave it out", "leave the option out",
  // (D150, the owner, 2026-12-05): the requester is a data scientist on the data science team, and nobody in
  // the story has a job title ("someone from the reports team", never "who leads the reports team")
  "priya", "who leads", "team lead",
  // (D164, the owner, 2026-12-06: "let's just leave a name and keep it a data scientist", confirmed: no name):
  // the requester is "a data scientist" (then "the data scientist"), and your own ticket's asker "someone from
  // the reports team" (then "the reports team"). The names D150 gave them are refused as the old one is
  "harry", "sam",
];
// phrases that are allowed inside a backtick code span (they are banned only in prose)
const PROSE_ONLY = new Set(["endpoint"]);
// other forms of the same words
const SP = "[\\s-]+"; // (\s already holds the no-break space)
const FORMS = {
  approve: "approv(?:e|es|ed|ing|al|als)", laptop: "laptops?", hero: "hero(?:es)?", "helper script": "helper" + SP + "scripts?", "hand change": "hand" + SP + "change[sd]?",
  // (Version 8: the noun "stand-in", the story's plain word for the mock provider, is not the verb:
  // "a stand-in for Databricks" passes; "stands in for", "stand in for" do not)
  "stands in for": "(?:stands|stood|standing|stand(?=\\s))" + SP + "in" + SP + "for",
  blueprint: "blueprints?", stamp: "stamp(?:s|ed|ing)?", trick: "tricks?", "answer lamp": "answer" + SP + "lamps?", lectern: "lecterns?", unveil: "unveil(?:s|ed|ing)?", gotcha: "gotchas?",
  lab: "labs?", lamp: "lamps?", endpoint: "endpoints?",
  "leave it out": "leav(?:e|es|ing)" + SP + "(?:it|them|one|this|that)" + SP + "out",
  "leave the option out": "leav(?:e|es|ing)" + SP + "(?:the|an?|its|your|their|that|this)" + SP + "[\\w`]+" + SP + "out",
  "who leads": "who" + SP + "(?:leads?|led)", "team lead": "team" + SP + "leads?",
};
// what to write instead, said with the refusal
const BANNED_HINT = {
  priya: 'the requester has no name: "a data scientist", then "the data scientist" (D164)',
  harry: 'the requester has no name: "a data scientist", then "the data scientist" (D164)',
  sam: 'your own ticket\'s asker has no name: "someone from the reports team", then "the reports team" (D164)',
  "who leads": 'no job titles: name the team, as "someone from the reports team" (D150, D164)',
  "team lead": 'no job titles: name the team, as "someone from the reports team" (D150, D164)',
};
const reEsc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bannedRe = BANNED.map((p) => {
  const body = FORMS[p] || p.split(" ").map((w) => w.split("-").map(reEsc).join("[\\s-]?")).join("[\\s-]+").replace(/'/g, "['\u2019]");
  return [p, new RegExp("(?<![A-Za-z0-9_])(?:" + body + ")(?![A-Za-z0-9_])", "i")];
});
const bannedIn = (s) => {
  const hits = [];
  const prose = s.replace(/`[^`]*`/g, " ");
  for (const [phrase, re] of bannedRe) {
    const m = re.exec(PROSE_ONLY.has(phrase) ? prose : s);
    if (m) hits.push({ phrase, found: m[0] });
  }
  return hits;
};
const quote = (s) => (s.length > 70 ? s.slice(0, 67) + "..." : s).replace(/\s+/g, " ");

// (D144) A word that stands for a thing it never names (the owner, 2026-12-05, at rename.0's why, "a
// rename back after Confirm makes one more": "Makes one more? Not sure about this explanation"). In the
// text a learner reads after a tap (a why, a clue, a choice's second line, what each choice does or
// would have done, a practice move's clue), these are refused where no noun follows them:
//   "one more"             at a sentence's or a clause's end, or before a little word ("makes one more.",
//                          "one more in prod"); "one more line" passes
//   "this one", "that one" at a clause's end or before a little word or a verb ("adds this one to
//                          state", "what tells Terraform this one is it?"); "that one setting" passes
//   "another"              at a clause's end ("delete one and make another."); "another run" passes
// Nothing else is refused: "the other", "the first" or "the last" can be clear ("the first is yours"),
// so a reader judges those. Prose only: a quoted `line` is the tool's own words.
// (D154) the owner, 2026-12-05, at path.2's "the entry sits two spaces under `warehouses:`, its values two
// more": "Is this proper English, 'its values two more'?" The same ending with any count: "two more",
// "3 more", "a few more", "several more" with nothing named after it is refused as "one more" is ("its
// values two more."); "two more spaces" passes. And these endings are now refused in every step's own words
// too (headline, objective, caption, narration, card rows, ticket lines, ⊕ notes, a move's lines and what
// its update() draws: the check of words taught before use reads them, below), not only after a tap.
const LITTLE = "a|an|the|in|on|at|of|for|to|into|and|or|but|so|then|than|with|by|from|after|before|until|when|if|as|is|was|are|were|be|been|will|would|can|could|never|too|also|back|again|gets|got|has|had|comes|returns|makes|stays|keeps|does|did";
const COUNT = "one|two|three|four|five|six|seven|eight|nine|ten|a few|several|many|some|\\d+";
const VAGUE = [
  ["<a count> more", new RegExp("\\b(?:" + COUNT + ") more\\b(?=\\s*(?:[.,;:!?)]|$)|\\s+(?:" + LITTLE + ")\\b)", "i")],
  ["this one", new RegExp("\\bthis one\\b(?=\\s*(?:[.,;:!?)]|$)|\\s+(?:" + LITTLE + ")\\b)", "i")],
  ["that one", new RegExp("\\bthat one\\b(?=\\s*(?:[.,;:!?)]|$)|\\s+(?:" + LITTLE + ")\\b)", "i")],
  ["another", /\banother\b(?=\s*(?:[.,;:!?)]|$))/i],
];
const vagueIn = (s) => {
  const prose = String(s == null ? "" : s).replace(/`[^`]*`/g, " ");
  const hits = [];
  for (const [, re] of VAGUE) {
    const m = re.exec(prose);
    if (m) hits.push(`"${m[0]}" with nothing named after it ("…${prose.slice(Math.max(0, m.index - 24), m.index + m[0].length + 8).trim()}…"): name the thing ("two more spaces", "one more warehouse", "that warehouse", "another run")`);
  }
  return hits;
};

// (D111) EVERY QUESTION STANDS ON ITS OWN (design/ROUND8.md D111). A question of any kind (a card's,
// a sheet's, the final card's, Go deeper's, a step's own) shows, in this order: its situation
// (lead), the lines the learner would be looking at (ctx, under src), the ask (q), its choices, each
// with a second line where they are names (sub). What the build can check of that:
//   lead   there is one; 170 characters and two sentences at most; it does not open with "It",
//          "This" or "They" (nothing on the card has been named yet)
//   ctx    one to five lines, 72 characters at most each, under a src line
//   sub    44 characters at most; every choice has one, or none has (some would point at the answer)
//   a stand-in word ("your option", "the option", "your rule", "your tests") in the lead or the ask
//          only once the card has named the thing: a `name` in backticks before it or straight after
//          it; in the ask, the lines above it count too
// (D112) the reviews of D111 found three holes, closed here:
//   - the choices and their second lines are read too (C2.9's choice was "Your option's tests")
//   - any code span counted as the name, and any lines did: a name is now an identifier in backticks,
//     alone or with its value (`max_clusters`, `max_clusters: 3`; not `terraform test`); "your rule" is
//     named only once the rule is said with its numbers ("a rule: 1 to 4", "its rule of 1 to 4"); lines
//     name "your tests" only when they are a test run's (run "...", passed, failed)
//   - a lead that opens with "An entry" names nothing either (H17's did): which entry, in which file
// What it still cannot see: whether the name is the right thing's (a warehouse's name before "your
// option" passes), a stand-in it has no word for ("an entry" in the middle of a lead, "the team",
// "the run"), or whether the lines shown are the ones the ask is about. Those stay a reader's job.
// Returns what is wrong, as a list of sentences (empty: nothing).
const STAND_IN_WORDS = /\b(?:your|the) option\b|\byour rule\b|\byour tests\b/gi;
const NAME_SPAN = /`[A-Za-z_][\w-]*(?::[^`]*)?`/;
const RULE_SAID = /\brule\b[^.?!]*\d/i;
const TEST_LINES = /\brun "|\bpassed\b|\bfailed\b/;
function setupProblems(c) {
  const out = [];
  const lead = typeof c.lead === "string" ? c.lead.trim() : "", ask = typeof c.q === "string" ? c.q : "";
  if (c.wrong && (!Array.isArray(c.wrong) || c.wrong.length !== c.options.length ||
      c.options.some((_, i) => i === c.answer ? c.wrong[i] !== null : typeof c.wrong[i] !== "string" || !c.wrong[i].trim() || c.wrong[i].length > 180)))
    out.push("each incorrect choice needs feedback, and the correct choice takes null");
  if (!lead) out.push("it has no lead: every question first says its situation (who did what and where, by real names) in one or two plain sentences");
  else {
    if (lead.length > 170) out.push(`its lead is ${lead.length} characters; at most 170`);
    if ((lead.match(/[.!?](\s|$)/g) || []).length > 2) out.push("its lead is two sentences at most");
    const open = /^(It|This|They|An entry)\b/.exec(lead);
    if (open) out.push(`its lead opens with "${open[1]}": nothing on the card has been named yet, so name the thing or the person` + (open[1] === "An entry" ? " (which entry, in which file)" : ""));
    // (D171) STORY's "A question makes sense where it is asked", rule 3: no pointing word with nothing named. C1.11 said
    // "Here, a stack runs only when ...": here pointed at nothing (and the rule it stated was the answer). Say "In your
    // team's setup", or name the stack, file or folder
    const point = /(?:^|[.;:!?]\s+)(Here),|\b(this setup|in this case)\b/i.exec(lead);
    if (point) out.push(`its lead says "${point[1] || point[2]}" with nothing named: say whose setup ("In your team's setup") or name the stack, file or folder`);
    for (const h of bannedIn(lead)) out.push(`its lead contains ${sayBanned(h)}`);
  }
  const hasLines = Array.isArray(c.ctx) && c.ctx.length > 0;
  if (c.ctx != null) {
    if (!Array.isArray(c.ctx) || !c.ctx.length || c.ctx.length > 5 || !c.ctx.every((l) => typeof l === "string")) out.push(`its ctx is one to five lines, not ${Array.isArray(c.ctx) ? c.ctx.length : JSON.stringify(c.ctx)}`);
    else for (const l of c.ctx) if (l.length > 72) out.push(`its ctx line "${l.slice(0, 30)}…" is ${l.length} characters; at most 72`);
    if (hasLines && !(typeof c.src === "string" && c.src.trim())) out.push("its ctx needs a src: one line that says what the lines are (and \"an illustration\" where no tool printed them)");
  }
  if (c.sub != null) {
    const n = Array.isArray(c.options) ? c.options.length : 0;
    const have = Array.isArray(c.sub) ? c.sub.filter((t) => typeof t === "string" && t.trim()).length : 0;
    if (!Array.isArray(c.sub) || have !== n || c.sub.length !== n) out.push(`${have} of its ${n} choices have a second line (sub): every choice has one, or none has, so the lines never point at the answer`);
    else for (const t of c.sub) {
      if (t.length > 44) out.push(`its second line "${t}" is ${t.length} characters; at most 44`);
      for (const h of bannedIn(t)) out.push(`its second line "${t}" contains ${sayBanned(h)}`);
    }
  }
  // (D146) the words each line turns on, named so the walk can find them on a 390x690 phone: a spot
  // question's `key`, one for each line, a piece of that line; a question with lines to read, `ctxKey`,
  // pieces of its lines. A piece is 40 characters or fewer, and has no run of spaces before "=" (a phone
  // drops those)
  const pieceOk = (k, line) => typeof k === "string" && k.trim() && k.length <= 40 && !/ {2,}=/.test(k) && typeof line === "string" && line.includes(k);
  if (c.spot) {
    if (!Array.isArray(c.key) || !Array.isArray(c.options) || c.key.length !== c.options.length) out.push("a tap-the-line question names the words each line turns on: key, one for each line");
    else c.key.forEach((k, j) => { if (!pieceOk(k, c.options[j])) out.push(`its key ${JSON.stringify(k)} is not a piece of line ${j + 1} of 40 characters or fewer, with no run of spaces before "="`); });
  } else if (c.key != null) out.push("key is for a tap-the-line question's lines");
  if (hasLines) {
    if (!Array.isArray(c.ctxKey) || !c.ctxKey.length) out.push("a question with lines to read names the words they turn on: ctxKey");
    else for (const k of c.ctxKey) if (!c.ctx.some((l) => pieceOk(k, l))) out.push(`its ctxKey ${JSON.stringify(k)} is not a piece of one of its lines of 40 characters or fewer, with no run of spaces before "="`);
  } else if (c.ctxKey != null) out.push("ctxKey is for a question with lines to read (ctx)");
  // (a tap-the-line question's choices are lines of a file, not words)
  const choices = !c.spot && Array.isArray(c.options) ? c.options.filter((t) => typeof t === "string").map((t, k) => [`choice ${k + 1}`, t]) : [];
  const seconds = Array.isArray(c.sub) ? c.sub.filter((t) => typeof t === "string").map((t, k) => [`choice ${k + 1}'s second line`, t]) : [];
  const testLines = hasLines && c.ctx.some((l) => typeof l === "string" && TEST_LINES.test(l));
  for (const [where, text] of [["lead", lead], ["ask", ask]].concat(choices, seconds))
    for (const m of text.matchAll(STAND_IN_WORDS)) {
      // what the card has said by then: the lead; for the ask, the lead; for a choice, the lead and the ask
      const before = (where === "lead" ? "" : where === "ask" ? lead + " " : lead + " " + ask + " ") + text.slice(0, m.index);
      const rule = /rule/i.test(m[0]), tests = /tests/i.test(m[0]);
      const named = rule ? RULE_SAID.test(before) : NAME_SPAN.test(before) || new RegExp("^\\s*" + NAME_SPAN.source).test(text.slice(m.index + m[0].length)) || (tests && where !== "lead" && testLines);
      if (!named) out.push(`its ${where} says "${m[0]}" before the card has named the thing: write its real name (\`max_clusters\`, "the rule that allows 1 to 4 clusters")`);
    }
  return out;
}
const sayBanned = (h) => `the banned phrase "${h.phrase}"` + (h.found.toLowerCase() !== h.phrase ? ` (as "${h.found}")` : "") + (BANNED_HINT[h.phrase] ? `: ${BANNED_HINT[h.phrase]}` : "");

// every string a scene carries as data, with where it sits. Keys that name things (ids, sources,
// cameras) are not words on screen and are left out.
// (D54) "map" holds the minimap's beats ("go service"): names, not words on screen
const NOT_WORDS = new Set(["key", "ctxKey", "id", "station", "objs", "place", "source", "cam", "camFrom", "cams", "mood", "zone", "chapter", "kind", "lang", "backdrop", "face", "show", "focus", "_file", "target", "coach", "map", "modeSwitch", "askNot"]); // (D179) modeSwitch: a place; askNot: an author's reason
function stringsOf(value, path, out, depth = 0) {
  if (depth > 8) return out; // scene data is shallow; this only guards against an object that holds itself
  if (typeof value === "string") out.push({ path, text: value });
  else if (Array.isArray(value)) value.forEach((v, i) => stringsOf(v, `${path}[${i}]`, out, depth + 1));
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) {
      if (NOT_WORDS.has(k) || typeof v === "function") continue;
      stringsOf(v, path ? `${path}.${k}` : k, out, depth + 1);
    }
  return out;
}
// "beats[2].note" -> "step 2: note"; "panels.plan.title" -> "panel plan: title"
const sayPath = (p) => p.replace(/^beats\[(\d+)\]\.?/, "step $1: ").replace(/^panels\.([^.[]+)\.?/, "panel $1: ").replace(/^model\[(\d+)\]\.?/, "model entry $1: ");

// Reads a scene file's code once. Returns:
//   strings  the string literals, [{ text, line }] (labels and lettering are made in build() and
//            update(), so they are not in the scene's data). Comments are skipped
//   plain    the code with every comment blanked
//   bare     the code with comments, the insides of strings and of regular expressions blanked,
//            so brackets and names found in it are code
// plain and bare are as long as the code, with its line breaks: an index is the same place in all.
function scanCode(code) {
  const out = [];
  const n = code.length;
  const plain = code.split(""), bare = code.split("");
  const blank = (arr, a, b) => {
    for (let k = a; k < Math.min(b, n); k++) if (arr[k] !== "\n") arr[k] = " ";
  };
  let i = 0, line = 1, prev = "", prevWord = "";
  const regexMayStart = () => prev === "" || "(,=:[!&|?{};+-*%<>~^".includes(prev) || (prev === "w" && ["return", "typeof", "case", "in", "of", "delete", "void", "throw", "do", "else"].includes(prevWord));
  while (i < n) {
    const c = code[i], d = code[i + 1];
    if (c === "\n") {
      line++;
      i++;
    } else if (c === "/" && d === "/") {
      const i0 = i;
      while (i < n && code[i] !== "\n") i++;
      blank(plain, i0, i);
      blank(bare, i0, i);
    } else if (c === "/" && d === "*") {
      const i0 = i;
      i += 2;
      while (i < n && !(code[i] === "*" && code[i + 1] === "/")) {
        if (code[i] === "\n") line++;
        i++;
      }
      i += 2;
      blank(plain, i0, i);
      blank(bare, i0, i);
    } else if (c === '"' || c === "'" || c === "`") {
      const start = line, i0 = i;
      let s = "";
      i++;
      while (i < n && code[i] !== c) {
        if (code[i] === "\\") {
          const e = code[i + 1];
          const hex = e === "u" ? /^[0-9a-fA-F]{4}/.exec(code.slice(i + 2, i + 6)) : e === "x" ? /^[0-9a-fA-F]{2}/.exec(code.slice(i + 2, i + 4)) : null;
          if (e === "\n") line++;
          if (hex) {
            s += String.fromCharCode(parseInt(hex[0], 16));
            i += 2 + hex[0].length;
          } else {
            s += e === "n" || e === "t" || e === "\n" ? " " : e;
            i += 2;
          }
        } else if (c === "`" && code[i] === "$" && code[i + 1] === "{") {
          // an expression inside a template: skip to its closing brace
          let depth = 1;
          i += 2;
          while (i < n && depth > 0) {
            const q = code[i];
            if (q === "{") depth++;
            else if (q === "}") depth--;
            else if (q === '"' || q === "'" || q === "`") {
              i++;
              while (i < n && code[i] !== q) i += code[i] === "\\" ? 2 : 1;
            } else if (q === "\n") line++;
            i++;
          }
          s += " ";
        } else {
          if (code[i] === "\n") line++;
          s += code[i];
          i++;
        }
      }
      blank(bare, i0 + 1, i);
      i++;
      out.push({ text: s, line: start, at: i0 });
      prev = '"';
      prevWord = "";
    } else if (c === "/" && regexMayStart()) {
      let inClass = false;
      const i0 = i;
      i++;
      while (i < n && code[i] !== "\n") {
        if (code[i] === "\\") i++;
        else if (code[i] === "[") inClass = true;
        else if (code[i] === "]") inClass = false;
        else if (code[i] === "/" && !inClass) break;
        i++;
      }
      blank(bare, i0 + 1, i);
      i++;
      prev = '"';
      prevWord = "";
    } else if (/\s/.test(c)) i++;
    else if (/[A-Za-z_$]/.test(c)) {
      let w = "";
      while (i < n && /[\w$]/.test(code[i])) w += code[i++];
      prev = "w";
      prevWord = w;
    } else {
      prev = c;
      prevWord = "";
      i++;
    }
  }
  return { strings: out, plain: plain.join(""), bare: bare.join("") };
}
const scanned = new Map();
const scanFile = (path) => {
  if (!scanned.has(path)) scanned.set(path, scanCode(read(path)));
  return scanned.get(path);
};
const lineAt = (code, index) => code.slice(0, index).split("\n").length;

// Brackets in bare code. closeOf: the index of the bracket that closes the one at `open`, or -1.
// piecesOf: what stands between the two, cut at its top-level commas: [[from, to], ...].
function closeOf(bare, open) {
  let depth = 0;
  for (let k = open; k < bare.length; k++) {
    const c = bare[k];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") {
      depth--;
      if (depth === 0) return k;
    }
  }
  return -1;
}
function piecesOf(bare, open, close) {
  const out = [];
  let depth = 0, a = open + 1;
  for (let k = open + 1; k < close; k++) {
    const c = bare[k];
    if (c === "(" || c === "[" || c === "{") depth++;
    else if (c === ")" || c === "]" || c === "}") depth--;
    else if (c === "," && depth === 0) {
      out.push([a, k]);
      a = k + 1;
    }
  }
  if (bare.slice(a, close).trim()) out.push([a, close]);
  return out;
}
// [from, to] without the white space at its ends
const trimPiece = (bare, [a, b]) => {
  while (a < b && /\s/.test(bare[a])) a++;
  while (b > a && /\s/.test(bare[b - 1])) b--;
  return [a, b];
};
// A list of line numbers written out in code, as Deck.lines takes it: "[[8, 11], 22, 50]" ->
// [[8, 11], [22, 22], [50, 50]]; two bare numbers are one pair. Returns null when it is not that.
function rangesOf(text) {
  if (!/^\[[\d\s,[\]]*\]$/.test(text.trim())) return null;
  let v;
  try {
    v = JSON.parse(text.replace(/,(\s*\])/g, "$1"));
  } catch (e) {
    return null;
  }
  if (!Array.isArray(v)) return null;
  if (v.length === 2 && typeof v[0] === "number" && typeof v[1] === "number") return [v];
  return v.map((r) => (typeof r === "number" ? [r, r] : Array.isArray(r) && r.length === 1 ? [r[0], r[0]] : r));
}

// (D179) the narration's first sentence, cut as the page cuts it (30-ui.js splitNote): a code span and "e.g." never end one
const splitFirst = (s) => {
  const mask = String(s).replace(/`[^`]*`/g, (m) => "x".repeat(m.length)).replace(/\b(e\.g|i\.e|etc|vs)\./g, (m) => m.slice(0, -1) + "x");
  const m = /[.?!]["')\]\u201d]*\s+(?=\S)/.exec(mask);
  return m ? String(s).slice(0, m.index + m[0].length).trimEnd() : String(s);
};
// how long a text is, for the budgets: backticks are not counted; a code span's words are
const wordCount = (s) => s.replace(/`/g, "").split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
const sentenceCount = (s) => {
  // a question followed by its short answer of one or two words ("in place? Else Discard.") is
  // read as one sentence
  const plain = s.replace(/`[^`]*`/g, "code").replace(/\b(e\.g|i\.e|etc|vs)\./g, "$1").replace(/\?(\s+[^\s.?!]+(?:\s+[^\s.?!]+)?[.!])/g, ",$1").trim();
  const ends = (plain.match(/[.?!]+["')\]\u201d]*(?=\s|$)/g) || []).length;
  return ends + (/[.?!]["')\]\u201d]*$/.test(plain) || !plain ? 0 : 1);
};

// ---- 3b. a source and its lines, wherever a scene names them ----
const used = new Set();
// A capture may be named without its folder ("plan-create", as a screen builder's plan.source):
// the key it stands for, or the name as given.
// a stop whose steps are held to the story's rules: every main stop, and the next level (optional: true, level: "next")
const teaches = (s) => !s.optional || s.level === "next";
const keyOf = (k) => (typeof k === "string" && !sources[k] && !k.includes("/") && sources["captured-r8/" + k.replace(/\.txt$/, "")] ? "captured-r8/" + k.replace(/\.txt$/, "") : k);
const checkedSources = new Set(); // "key lines" already checked from a scene's data: the code is not checked again for it
// Checks { source, lines } and returns the ranges on show, or null when the source is unknown.
// loose: the lines come from code or from a step's data, where single line numbers are allowed
// ([[8, 11], 22, 50]) as Deck.lines takes them; a detail panel's lines are pairs only.
function checkSource(where, given, loose) {
  const p = Object.assign({}, given, { source: keyOf(given.source) });
  if (loose && Array.isArray(p.lines)) p.lines = p.lines.length === 2 && p.lines.every((x) => typeof x === "number") ? [p.lines] : p.lines.map((r) => (typeof r === "number" ? [r, r] : r));
  checkedSources.add(p.source + " " + JSON.stringify(p.lines || null));
  const src = sources[p.source];
  if (!src) {
    if (!useLegacy && legacy[p.source])
      errors.push(`${where}: source "${p.source}" is a Round 7 source, and the build leaves those out${noLegacy ? " (--no-legacy)" : ""}. Use a Round 8 source: "example/<path under example/>" or "captured-r8/<name>" (design/api/build.md). Only the Round 7 scenes may still use one, with --legacy-ok.`);
    else {
      const guess = typeof p.source === "string" ? Object.keys(sources).filter((k) => k === p.source.replace(/\.txt$/, "") || k.endsWith("/" + p.source.split("/").slice(-2).join("/").replace(/\.txt$/, ""))) : [];
      errors.push(`${where}: unknown source "${p.source}"` + (guess.length ? `. Did you mean "${guess[0]}"?` : ""));
    }
    return null;
  }
  used.add(p.source);
  const n = lineCount(src.text);
  if (src.r8 === "capture" && !p.lines) {
    errors.push(`${where}: say which lines of ${p.source} to show (lines: [[2, ${src.range[1]}]] is all of it). Line 1 of a capture is its header and is never shown.`);
    return null;
  }
  const ranges = p.lines || [[1, n]];
  if (!Array.isArray(ranges) || !ranges.length) {
    errors.push(`${where}: lines must be a list of [from, to] pairs`);
    return null;
  }
  let last = 0;
  for (const r of ranges) {
    if (!Array.isArray(r) || r.length !== 2 || !Number.isInteger(r[0]) || !Number.isInteger(r[1]) || r[0] < 1 || r[1] > n || r[0] > r[1]) {
      errors.push(`${where}: lines ${JSON.stringify(r)} is outside 1..${n} of ${p.source}`);
      continue;
    }
    if (r[0] <= last) errors.push(`${where}: line ranges must go upwards and not overlap`);
    last = r[1];
    if (src.r8 === "capture" && r[0] < 2) errors.push(`${where}: lines ${JSON.stringify(r)} starts at line 1 of ${p.source}. Line 1 of a capture is its header (the command, or "SAMPLE OUTPUT"), not output: start at 2`);
  }
  const srcLines = linesOf(src.text);
  if (/^captured(-r8)?\//.test(p.source) && /^\[exit code \d+\]$/.test(srcLines[n - 1]) && ranges.some((r) => r[1] === n) && !p.showExit)
    errors.push(`${where}: line ${n} of ${p.source} is "[exit code N]", added by the capture script, not printed by the tool. End the range at ${n - 1} (or set showExit: true when the step is about the exit code)`);
  // a real file may carry a banned word (a rule's own name, say): the build cannot change it, so it only says so
  for (const r of ranges)
    if (Array.isArray(r) && src.r8)
      for (let k = r[0]; k <= Math.min(r[1], n); k++)
        for (const h of bannedIn(srcLines[k - 1] || "")) warn("other", `${where}: line ${k} of ${p.source} is on show and contains "${h.found}" (${sayBanned(h)}). Pick lines without it, or make sure the words beside it never use it`);
  return ranges;
}

// The tag and the command line of a Round 8 capture, on a panel or on one step of it.
function checkTag(where, key, tag) {
  const src = sources[key];
  if (src && src.sample && tag !== undefined && !/sample output/i.test(String(tag))) errors.push(`${where}: no tool printed ${key}, so its tag must say "sample output" (leave tag out, or write "sample output · ...")`);
}
function checkCmd(where, key, given) {
  const src = sources[key];
  if (!src || src.r8 !== "capture" || given === undefined || given === false) return;
  const cmd = String(given);
  if (src.plan) errors.push(`${where}: a plan panel shows no command line (the plan was printed through a test run with pretend providers; the tag says so). Take cmd out`);
  else if (src.sample) {
    if (!/^(terraform|python3?)\b/.test(cmd) || !src.header.includes(cmd)) errors.push(`${where}: cmd "${cmd}" is not the command ${key} stands for. Its header says: "${quote(src.header.replace(/^SAMPLE OUTPUT:\s*/, ""))}"`);
  } else if (!(src.fullCmd === cmd || src.fullCmd.startsWith(cmd + " ") || src.fullCmd.startsWith(cmd + ","))) errors.push(`${where}: cmd "${cmd}" is not the command that printed ${key}. Leave cmd out to show "${src.cmd}"`);
}

// ---- 3c. every scene ----
const moodNames = Object.keys(Deck.moods || {}), zoneNames = Object.keys(Deck.zones || {});
const MODEL_KEYS = ["at", "tile", "add", "lamp", "note", "label", "you", "hold", "pulse", "land", "goal"];
const placed = new Map(), lit = new Map(), noted = new Map(), taught = new Map(), goalAt = new Map();
// Version 7: the moves, cards and ⊕ names of the whole build (design/ROUND8-V7-PLAN.md 2.1)
const nextMoves = [], moves = [], cardSteps = [], practiceMoves = [];
// (D179) the steps that place the questions' mode switch (modeSwitch): one in a whole deck
const modeSteps = [];
const PLACE_KEYS = Deck.place && Array.isArray(Deck.place.keys) ? new Set(Deck.place.keys) : null;
const isWord = (v) => typeof v === "string" && v.trim().length > 0;
let youAt = "", anyModel = false, termProblems = 0;

// A camera pose's numbers (design/api/world.md, section 1). `phone` is the pose on a narrow screen:
// { pos, look, fov, fog, exact, k } with any of them left out, or the short form [k, dx, dy, dz].
const fin = (v) => typeof v === "number" && Number.isFinite(v);
const vec = (v, n) => Array.isArray(v) && v.length === n && v.every(fin);
const showValue = (v) => (Array.isArray(v) ? "[" + v.map(showValue).join(", ") + "]" : typeof v === "number" || v === undefined ? String(v) : JSON.stringify(v));
const PHONE_KEYS = ["pos", "look", "fov", "fog", "exact", "k"];
function checkPose(where, p, phone) {
  if (phone && Array.isArray(p)) {
    if (!p.length || p.length > 4 || !p.every(fin)) newError(`${where}: the short form is [k, dx, dy, dz], one to four finite numbers, not ${showValue(p)}`);
    else if (!(p[0] > 0)) newError(`${where}: k (the first number) must be more than 0, not ${showValue(p[0])}`);
    return;
  }
  if (!p || typeof p !== "object" || Array.isArray(p)) {
    newError(`${where}: must be ${phone ? "{ pos, look, fov, fog, exact, k } or [k, dx, dy, dz]" : "{ pos, look, fov }"}, not ${showValue(p)}`);
    return;
  }
  for (const k of ["pos", "look"]) if (p[k] !== undefined && !vec(p[k], 3)) newError(`${where}: ${k} must be three finite numbers [x, y, z], not ${showValue(p[k])}`);
  if (p.fov !== undefined && !(fin(p.fov) && p.fov >= 5 && p.fov <= 120)) newError(`${where}: fov must be a number of degrees from 5 to 120, not ${showValue(p.fov)}`);
  if (p.fog !== undefined && !(vec(p.fog, 2) && p.fog[0] < p.fog[1])) newError(`${where}: fog must be [near, far], two finite numbers with near first, not ${showValue(p.fog)}`);
  if (vec(p.pos, 3) && vec(p.look, 3) && p.pos.every((x, i) => x === p.look[i])) newError(`${where}: the camera stands on the point it looks at (${showValue(p.pos)})`);
  if (!phone) return;
  if (p.k !== undefined && !(fin(p.k) && p.k > 0)) newError(`${where}: k must be a finite number over 0, not ${showValue(p.k)}`);
  for (const k of Object.keys(p)) if (!PHONE_KEYS.includes(k)) newError(`${where}: unknown key "${k}". A phone pose takes ${PHONE_KEYS.join(", ")}`);
}
function checkCam(where, c) {
  if (!c || typeof c !== "object" || Array.isArray(c)) return; // not a plain entry: the page and tools/walk.mjs check it
  checkPose(where, c, false);
  if (c.phone !== undefined) checkPose(`${where}: phone`, c.phone, true);
}
const reportedText = {}; // per file: the strings already checked as scene data

for (const s of Deck.scenes) {
  const at = `${s._file} [${s.id}]`;
  if (!s.title) errors.push(`${at}: needs a title`);
  if (!s.beats.length) errors.push(`${at}: needs at least one step in beats`);
  for (const [i, b] of s.beats.entries()) {
    const where = `${at} step ${i}`;
    // (Version 7: a card step has no narration: the card is all it says)
    if (!b.note && !(b.card && typeof b.card === "object")) errors.push(`${where}: needs a note (the narration)`);
    for (const k of ["words", "caption", "note", "callout", "part", "objective"]) {
      if (typeof b[k] !== "string") continue;
      const bad = badText(b[k]);
      if (bad) errors.push(`${where}: ${k} contains ${bad}`);
    }
    // a part's opening line (ROUND8-OVERVIEW section 2): one short line, on the first step of a stop
    if (b.part !== undefined) {
      if (typeof b.part !== "string" || !b.part.trim()) newError(`${where}: part is the part's opening line, a string`);
      else if (b.part.length > 52) newError(`${where}: part is ${b.part.length} characters; at most 52 (one line on a 400px phone)`);
      if (i !== 0) newError(`${where}: part belongs on the first step of a stop (the part's opening line)`);
      if (s.act === "detail") newError(`${where}: part belongs on a story step`);
    }
    if (typeof b.note === "string" && !isStandIn(s)) {
      const w = wordCount(b.note), n = sentenceCount(b.note);
      if (w > 40) warn("note", `${where}: note is ${w} words; at most 40`);
      if (n > 3) warn("note", `${where}: note is ${n} sentences; at most three`);
      // (D179, the opening plan 1.2 and 1.5) the narration's first sentence is all a step shows before More: the plain
      // meaning of its new words, in one whole sentence of 32 words at most (cut as the page cuts it, 30-ui.js splitNote)
      const first = splitFirst(b.note), fw = wordCount(first);
      if (fw > 32) warn("note", `${where}: the narration's first sentence is ${fw} words; at most 32 (it is all a step shows before More)`);
    }
    // Round 8: mood and zone on a step. zone: false on a step says "no zone in the top line for
    // this step" (all four are in view), whatever the scene's zone is
    if (b.mood !== undefined && !Deck.moods[b.mood]) newError(`${where}: mood "${b.mood}" is not in Deck.moods (${moodNames.join(", ")})`);
    if (b.zone !== undefined && b.zone !== false && !Deck.zones[b.zone]) newError(`${where}: zone ${JSON.stringify(b.zone)} is not in Deck.zones (${zoneNames.join(", ")}; or zone: false for a step with no zone)`);
    // Round 8: the term a step teaches (the page's Terms list): { word, means }, or a list of them.
    // A word is taught once in the whole deck
    if (b.term !== undefined && !isStandIn(s)) {
      const list = Array.isArray(b.term) ? b.term : [b.term];
      const before = errors.length + downgraded;
      if (s.act === "detail") newError(`${where}: term belongs on a story step: the Terms list reads the story's steps only`);
      if (!list.length) newError(`${where}: term is an empty list. Leave term out, or give { word: "...", means: "..." }`);
      for (const [k, t] of list.entries()) {
        const tw = list.length > 1 ? `${where}: term ${k}` : `${where}: term`;
        if (!t || typeof t !== "object" || Array.isArray(t)) {
          newError(`${tw} must be { word: "...", means: "..." }, not ${JSON.stringify(t)}`);
          continue;
        }
        const word = typeof t.word === "string" ? t.word.trim() : "", means = typeof t.means === "string" ? t.means.trim() : "";
        if (!word) newError(`${tw} needs word (the term, as the step writes it)${means ? `: it only says what it means ("${quote(means)}")` : ""}`);
        if (!means) newError(`${tw}${word ? ` "${word}"` : ""} needs means (what it is, in plain words)`);
        for (const [name, text] of [["word", word], ["means", means]]) {
          const bad = text && badText(text);
          if (bad) errors.push(`${tw}: ${name} contains ${bad}`);
        }
        // one plain line in the Terms list (the page's own limit: Deck.termList)
        // (Version 8: 150, not 120: the binding story's term 13, "your branch's plan", is 142)
        if (means.length > 150) newError(`${tw} "${word}": means is ${means.length} characters; at most 150 (one plain line)`);
        // (D169) code: the word as code writes it (the moved block's four lines), shown under its meaning in its popover
        // and its codex row: two to six lines of 48 characters or fewer (a phone's popover shows one that long whole),
        // and codeSrc, one line of 70 or fewer that says whose lines they are
        if (t.code !== undefined) {
          if (!Array.isArray(t.code) || t.code.length < 2 || t.code.length > 6 || !t.code.every((l) => typeof l === "string" && l.length <= 48)) newError(`${tw} "${word}": code is two to six lines of 48 characters or fewer`);
          if (!isWord(t.codeSrc) || t.codeSrc.length > 70) newError(`${tw} "${word}": code needs codeSrc, one line of 70 characters or fewer that says whose lines they are`);
          else for (const h of bannedIn(t.codeSrc)) newError(`${tw} "${word}": codeSrc contains ${sayBanned(h)}`);
        } else if (t.codeSrc !== undefined) newError(`${tw} "${word}": codeSrc is for a term with code`);
        if (word) {
          const key = word.toLowerCase().replace(/[`\s]+/g, " ").trim();
          if (taught.has(key)) newError(`${tw} "${word}" is taught twice (first at ${taught.get(key).at}). A word is taught once in the deck: keep the step where it is first needed`);
          else taught.set(key, { at: `${s.id}.${i}`, word, means });
        }
      }
      termProblems += errors.length + downgraded - before;
    }
  }
  // Round 8: mood and zone on a scene
  if (s.mood !== undefined && !Deck.moods[s.mood]) newError(`${at}: mood "${s.mood}" is not in Deck.moods (${moodNames.join(", ")})`);
  if (s.zone === false) newError(`${at}: zone: false belongs on a step. Leave zone off the scene and put it on the steps that have one`);
  else if (s.zone !== undefined && !Deck.zones[s.zone]) newError(`${at}: zone "${s.zone}" is not in Deck.zones (${zoneNames.join(", ")})`);
  // Round 8: every plain cams entry, and its phone pose, must hold finite numbers
  if (s.cams && typeof s.cams === "object") for (const [name, c] of Object.entries(s.cams)) checkCam(`${at} cam "${name}"`, c);
  for (const k of ["cam", "backdrop"]) if (s.act === "detail" && s[k] && typeof s[k] === "object") checkCam(`${at} ${k}`, s[k]);

  // Round 8: banned phrases in the scene's own words
  if (!isStandIn(s)) {
    const seen = (reportedText[s._file] = reportedText[s._file] || new Set());
    for (const { path, text } of stringsOf(s, "", [])) {
      seen.add(text);
      for (const h of bannedIn(text)) newError(`${at} ${sayPath(path)} contains ${sayBanned(h)}: "${quote(text)}"`);
    }
  }

  // Round 8: the model option (design/ROUND8-STORY.md 2.9): what this scene adds to "the platform so far"
  if (s.model !== undefined && !isStandIn(s)) {
    anyModel = true;
    if (s.act === "detail") newError(`${at}: model belongs on a story scene; a detail page changes nothing on the strip`);
    else if (!Array.isArray(s.model)) newError(`${at}: model must be a list: model: [{ at: 3, tile: "github", add: ["config"], label: "part: the config file" }]`);
    else {
      const stepsSeen = new Set();
      for (const [i, m] of s.model.entries()) {
        const mw = `${at} model entry ${i}`;
        if (!m || typeof m !== "object" || Array.isArray(m)) {
          newError(`${mw}: must be an object with at and any of ${MODEL_KEYS.slice(1).join(", ")}`);
          continue;
        }
        for (const k of Object.keys(m)) if (!MODEL_KEYS.includes(k)) newError(`${mw}: unknown key "${k}". Allowed: ${MODEL_KEYS.join(", ")}`);
        if (!Number.isInteger(m.at) || m.at < 0) newError(`${mw}: at must be a step index (0 is the first step)`);
        else if (m.at >= s.beats.length) newError(`${mw}: at ${m.at} is beyond the scene's steps (it has ${s.beats.length}: 0 to ${s.beats.length - 1})`);
        else if (m.label !== undefined) {
          // the strip merges two entries on one step, and a step has room for one label only
          if (stepsSeen.has(m.at)) warn("other", `${mw}: a second label at step ${m.at}; only one shows. Keep the one that matters ("safeguard:" wins over "part:")`);
          stepsSeen.add(m.at);
        }
        const stepId = `${s.id}.${m.at}`;
        if (m.pulse !== undefined) {
          // a mark may carry its own delay after the landing: "light:2~2.1" (seconds, 0 to 9.9)
          const nGoals = Deck.goals ? Deck.goals.list.length : 0;
          const ok = (k0) => typeof k0 === "string" && /^[^~]+(~\d(\.\d)?)?$/.test(k0) && ((k) => k === "all" || k === "you" || (/^tile:/.test(k) && model.zones.includes(k.slice(5))) || (/^part:/.test(k) && model.parts.some((p) => p.id === k.slice(5))) || (/^light:\d+$/.test(k) && +k.slice(6) >= 1 && +k.slice(6) <= model.lamps) || (/^goal:\d$/.test(k) && +k.slice(5) >= 1 && +k.slice(5) <= nGoals))(k0.split("~")[0]);
          if (!Array.isArray(m.pulse) || !m.pulse.length || !m.pulse.every(ok)) newError(`${mw}: pulse must be a list of marks already on the strip ("tile:github", "part:config", "light:1", "goal:1", "you", "all"), not ${JSON.stringify(m.pulse)}`);
        }
        if (m.land !== undefined && !(typeof m.land === "number" && m.land >= 0 && m.land <= 1)) newError(`${mw}: land must be a number from 0 to 1 (when in the step the entry lands), not ${JSON.stringify(m.land)}`);
        if (m.land !== undefined && s.beats[m.at] && s.beats[m.at].predict) newError(`${mw}: land on a question step does nothing (its entry lands when the viewer picks)`);
        if (m.tile !== undefined && !model.zones.includes(m.tile)) newError(`${mw}: tile "${m.tile}" is not a zone of the model (${model.zones.join(", ")})`);
        if (m.add !== undefined) {
          if (!Array.isArray(m.add)) newError(`${mw}: add must be a list of part ids, for example add: ["config"]`);
          else
            for (const id of m.add) {
              if (!model.parts.some((p) => p.id === id)) newError(`${mw}: unknown part id "${id}". Parts: ${model.parts.map((p) => p.id).join(", ")}`);
              else if (placed.has(id)) newError(`${mw}: part "${id}" is added twice (first at ${placed.get(id)})`);
              else placed.set(id, stepId);
            }
        }
        if (m.lamp !== undefined) {
          if (!Number.isInteger(m.lamp) || m.lamp < 1 || m.lamp > model.lamps) newError(`${mw}: lamp must be 1 to ${model.lamps}, not ${JSON.stringify(m.lamp)}`);
          else if (lit.has(m.lamp)) newError(`${mw}: lamp ${m.lamp} is lit twice (first at ${lit.get(m.lamp)})`);
          else lit.set(m.lamp, stepId);
        }
        if (m.note !== undefined) {
          if (!Number.isInteger(m.note) || m.note < 1 || m.note > model.notes) newError(`${mw}: note must be a checklist line, 1 to ${model.notes}, not ${JSON.stringify(m.note)}`);
          else if (noted.has(m.note)) newError(`${mw}: checklist line ${m.note} is gained twice (first at ${noted.get(m.note)})`);
          else noted.set(m.note, stepId);
        }
        if (m.goal !== undefined) {
          const nGoals = Deck.goals ? Deck.goals.list.length : 0;
          if (!nGoals) newError(`${mw}: goal ${JSON.stringify(m.goal)}, but the deck has no goals: call Deck.goals.define({ goals: [...] }) beside Deck.platform.define (05-place.js)`);
          else if (!Number.isInteger(m.goal) || m.goal < 1 || m.goal > nGoals) newError(`${mw}: goal must be 1 to ${nGoals} (the ring it reaches), not ${JSON.stringify(m.goal)}`);
          else if (goalAt.has(m.goal)) newError(`${mw}: goal ${m.goal} is reached twice (first at ${goalAt.get(m.goal)})`);
          else goalAt.set(m.goal, stepId);
        }
        if (m.you !== undefined) {
          if (m.you !== true) newError(`${mw}: you must be true (it fills the last mark)`);
          else if (youAt) newError(`${mw}: you is placed twice (first at ${youAt})`);
          else youAt = stepId;
        }
        if (m.label !== undefined) {
          if (typeof m.label !== "string" || !model.labelKinds.some((k) => m.label.startsWith(k + " "))) newError(`${mw}: label ${JSON.stringify(m.label)} must start with one of ${model.labelKinds.map((k) => '"' + k + ' "').join(", ")}`);
          // 41: the story's longest label, "safeguard: the plan after the admin stack" (ROUND8-OVERVIEW section 3)
          if (typeof m.label === "string" && m.label.length > 41) newError(`${mw}: label "${m.label}" is ${m.label.length} characters; at most 41`);
        }
      }
    }
  }

  if (s.act !== "detail") {
    if (s.objs) {
      const src = story.find((x) => x.id === s.objs);
      if (!src) errors.push(`${at}: objs names "${s.objs}", which is not a story scene`);
      else if (story.indexOf(src) > story.indexOf(s)) errors.push(`${at}: objs names "${s.objs}", which is built later; it must come earlier in file order`);
      else if (typeof src.build !== "function") errors.push(`${at}: objs names "${s.objs}", which has no build`);
    } else if (typeof s.build !== "function") warn("other", `${at}: no build(ctx), so this stop has no picture`);
    if (s.build && !s.objs && typeof s.update !== "function") warn("other", `${at}: no update(s, objs), so nothing moves between steps`);
    const cams = typeof s.cams === "function" ? null : s.cams || {};
    // (Version 12, ROUND8.md D51 point 3; ROUND8-INTERACTION 11) an optional stop (Go deeper) comes
    // after the story and is no part of it: no goal, no ring segment, no move, no question, no ⊕
    if (s.optional) {
      if (s.optional !== true) errors.push(`${at}: optional is true or left out`);
      for (const e of Array.isArray(s.model) ? s.model : []) if (e && (e.goal !== undefined || e.lamp !== undefined)) newError(`${at}: an optional stop reaches no goal and lights no ring segment (model: { goal } or { lamp })`);
    }
    for (const [i, b] of s.beats.entries()) {
      const where = `${at} step ${i}`;
      if (!teaches(s)) for (const k of ["doit", "predict", "explore", "ask", "act", "coach"]) if (b[k] !== undefined) newError(`${where}: an optional stop's step has no ${k} (Go deeper: watched steps and one check; ROUND8-INTERACTION 11)`);
      if (b.recap !== undefined) {
        if (!s.optional || i !== s.beats.length - 1 || !Array.isArray(b.check)) newError(`${where}: recap is the Done row of an optional stop's last step, under its check`);
        if (!isWord(b.recap) || b.recap.length > 150) newError(`${where}: recap is one Done row, 150 characters or fewer`);
        else for (const h of bannedIn(b.recap)) newError(`${where}: recap contains ${sayBanned(h)}`);
      }
      if (!b.words) errors.push(`${where}: needs words (the headline)`);
      else if (b.words.length > 60 && !isStandIn(s)) warn("headline", `${where}: headline is ${b.words.length} characters; at most 60`);
      // (D179, the opening plan 1.5) 160, not 70: reasons were cut to fit 70. The caption is the step's why, in whole sentences
      // (D182, the owner's decision 6 by inference) 180: where the headline uses a word whose meaning stood on the bottom
      // line, read last on a desktop, that sentence moved up into the caption beside the why (path.3's is 172 characters).
      // Four rows at 1366x860 and at 390 wide, as a 160-character caption already took
      if (typeof b.caption === "string" && b.caption.length > 180 && !isStandIn(s)) warn("caption", `${where}: caption is ${b.caption.length} characters; at most 180`);
      if (typeof b.caption === "string" && !isStandIn(s) && !/[.?!]["')\]\u201d`]*$/.test(b.caption.trim())) warn("caption", `${where}: caption is the step's why, in whole sentences: it ends with a full stop`);
      // (D79) the objective line: what the learner is doing on this step, as a goal ("Add your team's
      // entry"). Every story step that is not a card has one, 48 characters at most, starting with a
      // verb; a card has none. On an optional stop (Go deeper) a missing one is only a warning.
      if (b.objective !== undefined) {
        if (b.card) newError(`${where}: a card step has no objective (the card says what the chapter is for)`);
        else if (!isWord(b.objective)) newError(`${where}: objective is one short line, a string ("Add your team's entry")`);
        else {
          if (b.objective.length > 48) newError(`${where}: objective is ${b.objective.length} characters; at most 48 (one line on a 400px phone)`);
          if (/[.?!]$/.test(b.objective.trim())) newError(`${where}: objective is a goal, not a sentence: no full stop or question mark at its end`);
          if (!/^[A-Z]/.test(b.objective)) newError(`${where}: objective starts with a verb and a capital ("Read the plan before anyone confirms")`);
        }
      } else if (!b.card && s.act !== "detail" && !isStandIn(s)) {
        if (s.optional) warn("other", `${where}: no objective (the goal line over the headline); an optional stop may leave it out, but the line helps`);
        else newError(`${where}: a story step needs an objective: what the learner is doing, as a goal, 48 characters at most ("Add your team's entry")`);
      }
      // (D149) book: the codex page a practice stop's last step plants, opened by a quiet button beside Do it
      // again (30-ui.js); only a page this very step plants, so the button never opens one that says Not met yet
      if (b.book !== undefined) {
        const planted = { "check how your team does it": Deck.teamCheck && Deck.teamCheck.at };
        if (!s.practice || !b.again) newError(`${where}: book belongs on a practice stop's last step (again: true), beside Do it again`);
        if (!(b.book in planted) || planted[b.book] !== s.id + "." + i) newError(`${where}: book "${b.book}" must name a codex page this step plants (${Object.keys(planted).join(", ")})`);
      }
      // (D158) lens: the review lens on a practice stop's move (ticket.2), a quiet button under the move that
      // opens the codex at the page it names; only A good change, and only once the story has planted it
      if (b.lens !== undefined) {
        const lenses = { "a good change": Deck.goodChange && Deck.goodChange.at };
        if (!s.practice || !b.doit) newError(`${where}: lens belongs on a practice stop's move (doit), under the move`);
        if (!(b.lens in lenses) || !lenses[b.lens]) newError(`${where}: lens "${b.lens}" must name a codex page the deck has (${Object.keys(lenses).join(", ")})`);
      }
      // (D140) seen: your own ticket's last step when most of its moves were played by Next: the headline and
      // the goal it shows then ("You saw a whole ticket."), held to the same rules as words and objective
      if (b.seen !== undefined) {
        const sn = b.seen || {};
        if (!s.practice || !b.again) newError(`${where}: seen belongs on a practice stop's last step (again: true)`);
        if (!isWord(sn.words) || sn.words.length > 60) newError(`${where}: seen.words is the headline shown instead, 60 characters at most`);
        if (!isWord(sn.objective) || sn.objective.length > 48 || /[.?!]$/.test(sn.objective.trim()) || !/^[A-Z]/.test(sn.objective)) newError(`${where}: seen.objective is the goal shown instead: 48 characters at most, a capital first, no full stop`);
        for (const k of ["words", "objective"]) {
          const bad = typeof sn[k] === "string" && badText(sn[k]);
          if (bad) errors.push(`${where}: seen.${k} contains ${bad}`);
          for (const h of bannedIn(sn[k] || "")) newError(`${where}: seen.${k} contains ${sayBanned(h)}`);
        }
      }
      if (b.cam && cams && !cams[b.cam]) errors.push(`${where}: cam "${b.cam}" is not in cams`);
      if (b.predict) {
        const pr = b.predict;
        if (!Array.isArray(pr.options) || pr.options.length < 2 || pr.options.length > 4) errors.push(`${where}: predict needs 2 to 4 options`);
        else {
          // the answer must be one of the options, named by its place in the list
          if (typeof pr.answer === "string" && pr.options.includes(pr.answer)) errors.push(`${where}: predict.answer must be the index of the right option: use ${pr.options.indexOf(pr.answer)}, not the option's words`);
          else if (!(Number.isInteger(pr.answer) && pr.answer >= 0 && pr.answer < pr.options.length)) errors.push(`${where}: predict.answer ${JSON.stringify(pr.answer)} is not one of the ${pr.options.length} options (use the index of the right one, 0 to ${pr.options.length - 1})`);
          for (const [k, o] of pr.options.entries()) if (typeof o === "string" && o.length > 28 && !isStandIn(s)) warn("option", `${where}: option ${k} is ${o.length} characters; at most 28 ("${quote(o)}")`);
        }
        if (!pr.why) errors.push(`${where}: predict needs why (one or two sentences shown after the pick)`);
        // (D111) the question stands on its own card: its situation (predict.lead), then the ask
        // (predict.q), which ends with a question mark. It was the headline (or the caption, or the
        // narration's last sentence), with what it turned on left in the narration
        if (!isStandIn(s)) {
          if (!(typeof pr.q === "string" && /\?$/.test(pr.q.trim()))) newError(`${where}: predict needs q, the ask: one short question on the question's own card, ending with ?`);
          else {
            if (pr.q.length > 70) newError(`${where}: predict.q is ${pr.q.length} characters; at most 70`);
            for (const h of bannedIn(pr.q)) newError(`${where}: predict.q contains ${sayBanned(h)}`);
          }
          for (const p of setupProblems(pr)) newError(`${where}: the step's question: ${p}`);
          // (D112) predict.screen: the lines the step's own screen shows above the card while the question
          // is open, as a phone shows them. Data for tools/cards.mjs (the page reviewers read cold);
          // the walk checks the screen says each
          // (D139) whatIf: your own ticket's decision. For each wrong choice, what would have happened, in
          // plain words (shown with Go back, nothing kept); null for the right one. Only on a practice stop
          if (pr.whatIf !== undefined) {
            if (!s.practice) newError(`${where}: predict.whatIf belongs to a practice stop's decision (practice: true)`);
            if (!Array.isArray(pr.whatIf) || !Array.isArray(pr.options) || pr.whatIf.length !== pr.options.length) newError(`${where}: predict.whatIf has one entry for each option`);
            else
              pr.whatIf.forEach((w, k) => {
                if (k === pr.answer) {
                  if (w != null) newError(`${where}: predict.whatIf[${k}] is null: it is the right choice`);
                  return;
                }
                if (!isWord(w) || w.length > 170 || (w.match(/[.!?](\s|$)/g) || []).length > 2) newError(`${where}: predict.whatIf[${k}] says what that choice would have done, in two sentences at most, 170 characters or fewer`);
                { const bad = typeof w === "string" && badText(w); if (bad) errors.push(`${where}: predict.whatIf[${k}] contains ${bad}`); }
                for (const h of bannedIn(w || "")) newError(`${where}: predict.whatIf[${k}] contains ${sayBanned(h)}`);
              });
          }
          // (D144) results: what each choice does, in the choices' order, shown under the why once the
          // question is answered (never before: as second lines they would give the answer away). Each a
          // full sentence or two, 150 characters at most, that names its choice's move ("Confirm
          // destroys ..."). Not with whatIf: your own ticket's decision says only what a wrong choice would do
          // (D187) leadRepeats: the lead only repeats what the step's own screen shows, so a phone does not draw it
          if (pr.leadRepeats !== undefined && (pr.leadRepeats !== true || !pr.lead || !Array.isArray(pr.screen))) newError(`${where}: predict.leadRepeats is true, and only where the question has a lead and a screen that shows the same facts`);
          if (pr.results !== undefined) {
            if (pr.whatIf !== undefined) newError(`${where}: predict.results and predict.whatIf both say what the choices do: one or the other`);
            if (!Array.isArray(pr.results) || !Array.isArray(pr.options) || pr.results.length !== pr.options.length) newError(`${where}: predict.results has one entry for each option, in their order`);
            else
              pr.results.forEach((r, k) => {
                if (!isWord(r) || r.length > 150 || (r.match(/[.!?](\s|$)/g) || []).length > 2 || !/[.!?]$/.test(r.trim())) newError(`${where}: predict.results[${k}] says what choice ${k + 1} does, in one or two full sentences, 150 characters or fewer`);
                { const bad = typeof r === "string" && badText(r); if (bad) errors.push(`${where}: predict.results[${k}] contains ${bad}`); }
                for (const h of bannedIn(r || "")) newError(`${where}: predict.results[${k}] contains ${sayBanned(h)}`);
              });
          }
          // (D144) the why, the clue, the second lines and what each choice does name what they speak of
          for (const [what, t] of [["why", pr.why], ["clue", pr.clue]].concat(
            (Array.isArray(pr.sub) ? pr.sub : []).map((t, k) => [`sub[${k}]`, t]),
            (Array.isArray(pr.whatIf) ? pr.whatIf : []).map((t, k) => [`whatIf[${k}]`, t]),
            (Array.isArray(pr.results) ? pr.results : []).map((t, k) => [`results[${k}]`, t])))
            if (typeof t === "string") for (const p of vagueIn(t)) newError(`${where}: predict.${what} has ${p}`);
          if (pr.screen !== undefined && !(Array.isArray(pr.screen) && pr.screen.length >= 1 && pr.screen.length <= 5 && pr.screen.every((l) => typeof l === "string" && l.trim() && l.length <= 72))) newError(`${where}: predict.screen is one to five lines of the step's screen, each 72 characters at most`);
          if (typeof pr.why === "string") {
            if (pr.why.length > 170) newError(`${where}: predict.why is ${pr.why.length} characters; at most 170`);
            if ((pr.why.match(/[.!?](\s|$)/g) || []).length > 2) newError(`${where}: predict.why is two sentences at most`);
          }
        }
      }
      // (D82) an encounter is a mistake's question: true, on a question step of the story
      if (b.encounter !== undefined) {
        if (b.encounter !== true) newError(`${where}: encounter is true or left out`);
        else if (!b.predict || b.card || !teaches(s)) newError(`${where}: encounter marks a mistake's question: a story step with predict`);
      }
      if (b.act && typeof b.act !== "string") errors.push(`${where}: act must be the button's text, a short imperative like "Open the pull request"`);
      if (b.act && i === s.beats.length - 1) errors.push(`${where}: an act step cannot be the last step; its result is the next step`);
      if (b.act && !isStandIn(s)) warn("other", `${where}: act is retired (Version 7): a viewer's move is doit: { at, target, say, done } on the step it happens in`);
      // ---- Version 7: card, doit, explore, coach (design/ROUND8-V7-PLAN.md 2.1) ----
      const stepId = `${s.id}.${i}`;
      const textOk = (what, v) => {
        const bad = typeof v === "string" && badText(v.replace(/\u2713/g, ""));
        if (bad) errors.push(`${where}: ${what} contains ${bad}`);
      };
      if (b.card !== undefined) {
        const c = b.card;
        cardSteps.push({ stepId, kind: c && c.kind, s, i });
        if (!c || typeof c !== "object" || Array.isArray(c)) newError(`${where}: card must be { kind: "mission" | "chapter" | "final", ... }`);
        else {
          // R12: the mission card may carry the deck's first term (it enters the Terms list; nothing draws it)
          for (const k of ["note", "caption", "predict", "doit", "explore", "term", "act", "ask"]) if (b[k] !== undefined && !(k === "term" && c && c.kind === "mission")) newError(`${where}: a card step has no ${k} (the card is all it says; ROUND8-V7-PLAN 2.1)`);
          if (!isWord(b.words)) newError(`${where}: a card step still needs words (its headline, for Review a chapter and links; not drawn while the card shows)`);
          if (c.kind === "mission") {
            // (D179, the opening plan's E4) the journey: `lead` over the three chapters' titles (the page draws them from
            // the chapter cards), then `after`, what comes after them. `how` is optional and left out: the stop line
            // stands alone (Next shows its word, the first move's chip names its line, the coach mark says what ⊕ is)
            const allowed = ["kind", "header", "title", "rows", "lead", "after", "how", "button"];
            for (const k of Object.keys(c)) if (!allowed.includes(k)) newError(`${where}: card (mission) has an unknown key "${k}". It takes ${allowed.join(", ")}`);
            if (c.header !== "YOUR MISSION") newError(`${where}: card.header is "YOUR MISSION" (the overview's 1.1), not ${JSON.stringify(c.header)}`);
            if (!isWord(c.title)) newError(`${where}: card.title is the mission's title ("You've joined the AI/ML platform team.")`);
            if (!Array.isArray(c.rows) || c.rows.length !== 2 || !c.rows.every(isWord)) newError(`${where}: card.rows is the overview's 1.1 rows 1 and 2, two strings`);
            if (!isWord(c.lead) || !/:\**$/.test(c.lead.trim())) newError(`${where}: card.lead is the line over the journey, ending with a colon ("**Your journey has three chapters:**")`);
            if (c.after !== undefined && (!isWord(c.after) || c.after.length > 90 || !/[.!?]$/.test(c.after.trim()))) newError(`${where}: card.after is one whole sentence of 90 characters or fewer, under the journey ("After them, you take a ticket of your own.")`);
            if (c.how !== undefined && !isWord(c.how)) newError(`${where}: card.how is optional; when given it is a line of words`);
            if (c.button !== "Start") newError(`${where}: card.button is "Start", not ${JSON.stringify(c.button)}`);
            if (i !== 0) newError(`${where}: the mission card is the first step of its stop`);
          } else if (c.kind === "chapter" && c.optional) {
            // (Version 12) an optional stop's own card (Go deeper): no goal; its header is its own
            const allowed = ["kind", "optional", "header", "title", "youll"];
            for (const k of Object.keys(c)) if (!allowed.includes(k)) newError(`${where}: card (optional chapter) has an unknown key "${k}". It takes ${allowed.join(", ")}`);
            if (!s.optional || i !== 0) newError(`${where}: an optional chapter card is the first step of an optional stop (optional: true)`);
            if (!isWord(c.header)) newError(`${where}: card.header is its own header line ("GO DEEPER · OPTIONAL")`);
            if (!isWord(c.title) || c.title.length > 40) newError(`${where}: card.title is the chapter's title, 40 characters or fewer`);
            if (!isWord(c.youll) || c.youll.length > (s.level === "next" ? 200 : 150)) newError(`${where}: card.youll is its "You'll" line, ${s.level === "next" ? 200 : 150} characters or fewer`);
            textOk("card.header", c.header);
          } else if (c.kind === "chapter") {
            // (D131) recap: the "Last chapter:" line, one line of what the chapter before did (every chapter
            // card after the first has one; the first has none)
            // (D132) quest: the label the page draws in front of the "You'll" line: true for the main quest's
            // ticket ("Main quest, ticket <goal>.", numbered by the goal, as the header is), or a short label
            // of another kind (chapter 3's "Next: your week on call."), quieter
            // (D180, the opening plan's E6) lookIntro: the look-back's line (moment 1), on a card whose step asks the last
            // chapter's questions (lookBack), one or two whole sentences that say what the questions are and that Skip goes on
            const allowed = ["kind", "goal", "title", "quest", "youll", "recap", "lookIntro"];
            for (const k of Object.keys(c)) if (!allowed.includes(k)) newError(`${where}: card (chapter) has an unknown key "${k}". It takes ${allowed.join(", ")} (the header and the length are computed)`);
            if (b.lookBack === true && (!isWord(c.lookIntro) || c.lookIntro.length > 120 || !/[.!?]$/.test(c.lookIntro.trim()) || !/\bSkip\b/.test(c.lookIntro)))
              newError(`${where}: card.lookIntro is the look-back's line (moment 1): whole sentences, 120 characters or fewer, that say what the questions are and that Skip goes on`);
            if (c.lookIntro !== undefined && b.lookBack !== true) newError(`${where}: card.lookIntro is for a card whose step asks the last chapter's questions (lookBack: true)`);
            textOk("card.lookIntro", c.lookIntro);
            if (c.quest !== undefined && c.quest !== true && !(isWord(c.quest) && c.quest.length <= 32 && /\.$/.test(c.quest) && !/^main quest/i.test(c.quest))) newError(`${where}: card.quest is true (the page writes "Main quest, ticket ${c.goal}.") or a short label of another kind, 32 characters or fewer, ending with a full stop`);
            if (typeof c.youll === "string" && /^\*\*/.test(c.youll)) newError(`${where}: card.youll opens with a bold label: the page draws the quest's label (card.quest)`);
            textOk("card.quest", typeof c.quest === "string" ? c.quest : undefined);
            if (Number.isInteger(c.goal) && c.goal > 1 && (!isWord(c.recap) || c.recap.length > 90)) newError(`${where}: card.recap is its "Last chapter:" line, one line of what chapter ${c.goal - 1} did, 90 characters or fewer`);
            if (c.goal === 1 && c.recap !== undefined) newError(`${where}: chapter 1's card has no "Last chapter:" line (recap)`);
            const nGoals = Deck.goals ? Deck.goals.list.length : 0;
            if (!Number.isInteger(c.goal) || c.goal < 1 || c.goal > Math.max(1, nGoals)) newError(`${where}: card.goal must be 1 to ${nGoals || 3} (the goal this chapter serves), not ${JSON.stringify(c.goal)}`);
            if (!isWord(c.title)) newError(`${where}: card.title is the chapter's title`);
            // (the plan's cap was 32; the binding overview's chapter 3 title, "Three mistakes, and how to
            // spot them", is 36: two lines at most on a phone's sheet, which 40 keeps)
            else if (c.title.length > 40) newError(`${where}: card.title is ${c.title.length} characters; at most 40 (two lines on a phone's sheet)`);
            if (!isWord(c.youll)) newError(`${where}: card.youll is the chapter's "You'll" line`);
            // (D132) 150 again: the quest's label is the page's (card.quest), not the line's. (D131 had made it
            // 170 for a "**Main quest, ticket 2.**" written into the line)
            // (D179, the opening plan 1.5) 200: chapter 1's line says what an entry is, and chapter 2's what a cluster is
            else if (c.youll.length > 200) newError(`${where}: card.youll is ${c.youll.length} characters; at most 200`);
          } else if (c.kind === "final") {
            const allowed = ["kind", "title", "last", "header", "deeper", "celebrate", "watched", "nextLevel"];
            for (const k of Object.keys(c)) if (!allowed.includes(k)) newError(`${where}: card (final) has an unknown key "${k}". It takes ${allowed.join(", ")} (the rows come from Deck.goals; the buttons are the engine's)`);
            if (!isWord(c.title)) newError(`${where}: card.title is "Mission complete."`);
            if (!isWord(c.last)) newError(`${where}: card.last is the final card's last line`);
            // (Version 12) the line into an optional stop (Go deeper), its minutes computed
            for (const [k, cap] of [["celebrate", 200], ["watched", 200], ["nextLevel", 100]]) if (!isWord(c[k]) || c[k].length > cap) newError(`${where}: card.${k} is needed, ${cap} characters or fewer`);
            if (c.deeper !== undefined && (!isWord(c.deeper) || c.deeper.length > 100)) newError(`${where}: card.deeper is one line, 100 characters or fewer`);
            if (i !== s.beats.length - 1) newError(`${where}: the final card is the last step of its stop`);
          } else if (c.kind === "ticket") {
            // (D139) your own ticket's card (a practice stop's first step): "Last chapter:" (recap), its title,
            // a quiet label (quest), who asks and why now (youll), what is asked (ask), what is different this
            // time (how). The header is the page's ("A TICKET OF YOUR OWN"); no length or minutes are drawn
            const allowed = ["kind", "recap", "title", "quest", "youll", "ask", "how"];
            for (const k of Object.keys(c)) if (!allowed.includes(k)) newError(`${where}: card (ticket) has an unknown key "${k}". It takes ${allowed.join(", ")}`);
            if (!s.practice || i !== 0) newError(`${where}: a ticket card is the first step of a practice stop (practice: true)`);
            if (!isWord(c.recap) || c.recap.length > 90) newError(`${where}: card.recap is its "Last chapter:" line, 90 characters or fewer`);
            if (!isWord(c.title) || c.title.length > 40) newError(`${where}: card.title is the ticket's title, 40 characters or fewer`);
            if (!(isWord(c.quest) && c.quest.length <= 32 && /\.$/.test(c.quest) && !/^main quest/i.test(c.quest))) newError(`${where}: card.quest is a short label, 32 characters or fewer, ending with a full stop, never the main quest`);
            for (const k of ["youll", "ask", "how"]) if (!isWord(c[k]) || c[k].length > 150) newError(`${where}: card.${k} is one line of 150 characters or fewer`);
            if (/\b(test|exam|quiz|score|points?)\b/i.test([c.title, c.quest, c.youll, c.ask, c.how].join(" "))) newError(`${where}: your own ticket is practice: never a test, an exam, a quiz or a score`);
            textOk("card.quest", c.quest);
            textOk("card.ask", c.ask);
          } else newError(`${where}: card.kind must be "mission", "chapter", "ticket" or "final", not ${JSON.stringify(c.kind)}`);
          for (const k of ["title", "youll", "how", "last", "lead", "deeper", "recap", "celebrate", "watched", "nextLevel"]) textOk("card." + k, c[k]);
          for (const r of Array.isArray(c.rows) ? c.rows : []) textOk("card.rows", r);
        }
      }
      // (D54, the minimap: 34-map.js) map: ["go service", "plan yard~change:analytics"]: each beat a verb and a place
      if (b.map !== undefined) {
        if (!Array.isArray(b.map) || !b.map.length) newError(`${where}: map is a list of beats, like ["go service", "plan yard"]`);
        else if (Deck.map && Deck.map.parse)
          for (const [k, m] of b.map.entries()) {
            const r = Deck.map.parse(m);
            if (r.error) newError(`${where}: map beat ${k}: ${r.error}`);
          }
      }
      if (b.doit !== undefined) {
        const d = b.doit;
        // (D139) your own ticket's moves are its own: the chapters keep their seven (below)
        if (!s.practice) (s.level === "next" ? nextMoves : moves).push(stepId);
        else practiceMoves.push(stepId);
        if (!d || typeof d !== "object" || Array.isArray(d)) newError(`${where}: doit must be { at, target, say, done }`);
        else {
          // (D139) clue: on your own ticket (a practice stop) every move has one, shown only when asked for
          // (nothing glows before it); a chapter's move has none (its control glows at the hold)
          const dk = s.practice ? ["at", "target", "say", "done", "clue", "also", "miss"] : ["at", "target", "say", "done"];
          for (const k of Object.keys(d)) if (!dk.includes(k)) newError(`${where}: doit has an unknown key "${k}". It takes ${dk.join(", ")}`);
          if (s.practice && (!isWord(d.clue) || d.clue.length > 110 || (d.clue.match(/[.!?](\s|$)/g) || []).length > 2)) newError(`${where}: doit.clue is the clue a practice move gives when asked: one or two sentences, 110 characters at most`);
          textOk("doit.clue", d.clue);
          // also: other lines that are right too; miss: { "<line id>": "why it is not the one" }
          if (d.also !== undefined && !(Array.isArray(d.also) && d.also.every(isWord))) newError(`${where}: doit.also is a list of ids of the lines that are right too`);
          for (const [id, t] of Object.entries(d.miss || {})) {
            if (!isWord(t) || t.length > 90) newError(`${where}: doit.miss "${id}" is one line, 90 characters at most`);
            textOk(`doit.miss "${id}"`, t);
          }
          if (typeof d.clue === "string") for (const p of vagueIn(d.clue)) newError(`${where}: doit.clue has ${p}`); // (D144)
          if (!(typeof d.at === "number" && d.at >= 0.15 && d.at <= 0.6)) newError(`${where}: doit.at is the step's progress where it holds, 0.15 to 0.6, not ${JSON.stringify(d.at)}`);
          if (!isWord(d.target) || !/^[a-z0-9][a-z0-9_-]*$/i.test(d.target)) newError(`${where}: doit.target is the id of a control on the step's screen ("trigger", "row-44"), not ${JSON.stringify(d.target)}`);
          if (!isWord(d.say) || !d.say.startsWith("Your move:")) newError(`${where}: doit.say starts with "Your move:", not ${JSON.stringify(d.say)}`);
          else if (d.say.length > 36) newError(`${where}: doit.say is ${d.say.length} characters; at most 36 (one line on a phone)`);
          if (!isWord(d.done) || !d.done.startsWith("\u2713")) newError(`${where}: doit.done starts with "\u2713", not ${JSON.stringify(d.done)}`);
          else if (d.done.length > 60) newError(`${where}: doit.done is ${d.done.length} characters; at most 60`);
          // (D111) a task stands on its own too: its line names the thing to tap, not how it looks
          if (isWord(d.say) && /\bglowing\b|\bhighlighted\b|\bthis line\b/i.test(d.say)) newError(`${where}: doit.say names what to tap by what it is ("tap the new entry's line"), not by how it looks ("${d.say}")`);
          textOk("doit.say", d.say);
          textOk("doit.done", d.done);
          if (b.predict) newError(`${where}: a step is never both a move and a question (doit and predict)`);
          if (b.explore && isWord(d.target) && Object.prototype.hasOwnProperty.call(b.explore, "cell." + d.target)) newError(`${where}: doit.target "${d.target}" is also an explore key: a viewer tapping it for its meaning would make the move`);
        }
      }
      if (b.explore !== undefined) {
        const ex = b.explore;
        if (!ex || typeof ex !== "object" || Array.isArray(ex)) newError(`${where}: explore must be { "<label key>" | "cell.<id>": "one plain line", ... }`);
        else {
          if (b.predict) newError(`${where}: no ⊕ on a question step (its why uses the narration's place)`);
          for (const [k, line] of Object.entries(ex)) {
            if (!/^cell\./.test(k) && PLACE_KEYS && !PLACE_KEYS.has(k)) newError(`${where}: explore key "${k}" is not a label of the place (Deck.place.keys: ${[...PLACE_KEYS].join(", ")}) nor "cell.<id>"`);
            if (/^cell\.$/.test(k)) newError(`${where}: explore key "cell." needs the cell's id`);
            if (!isWord(line)) newError(`${where}: explore "${k}" needs its one plain line`);
            else if (line.length > 90) newError(`${where}: explore "${k}" is ${line.length} characters; at most 90`);
            textOk(`explore "${k}"`, line);
          }
        }
      }
      if (b.coach !== undefined) {
        if (typeof b.coach !== "string" || !b.explore || !Object.prototype.hasOwnProperty.call(b.explore, b.coach)) newError(`${where}: coach names one key of this step's explore (the ⊕ the one-time hint points at), not ${JSON.stringify(b.coach)}`);
      }
      if (b.ask && !/\?$/.test(b.words || "")) errors.push(`${where}: a question step (ask: true) needs words that end with a question mark`);
      // (D109) a move's step may ask in its headline: the move is how the learner answers it (path.3)
      // (D179, the opening plan E13) or a watch step says why it takes no "Think first" (askNot: "<reason>", a sentence):
      // its caption starts the answer at once, and the chip would be a second instruction where nothing takes an answer
      if (b.askNot !== undefined && (b.ask || b.predict || b.doit || !/\?$/.test(b.words || "") || typeof b.askNot !== "string" || b.askNot.trim().length < 20 || !/[.!?]$/.test(b.askNot.trim())))
        newError(`${where}: askNot is the reason a watch step whose headline is a question takes no ask: true, one sentence of 20 characters or more`);
      if (!b.ask && !b.predict && !b.doit && b.askNot === undefined && /\?$/.test(b.words || "")) warn("other", `${where}: the headline is a question; add ask: true so the learner is told to think first (or askNot: its reason)`);
      // (D179, the opening plan E7) where the questions' mode switch stands: "card" on a chapter card, "check" under the
      // first question's choices of a card's check (job.0's look-back). One step in the deck has it (also under "?")
      if (b.modeSwitch !== undefined) {
        if (b.modeSwitch === "card" ? !(b.card && b.card.kind === "chapter" && !b.card.optional) : b.modeSwitch === "check" ? !(b.card && Array.isArray(b.check) && b.check.length) : true)
          newError(`${where}: modeSwitch is "card" (on a chapter card) or "check" (under the first question of a card's check), not ${JSON.stringify(b.modeSwitch)} here`);
        modeSteps.push(`${s.id}.${i}`);
      }
    }
  } else {
    if (!(s.station in stationOf)) errors.push(`${at}: station "${s.station}" has no story scene`);
    const panels = s.panels || {};
    if (!Object.keys(panels).length) errors.push(`${at}: a detail scene needs panels`);
    const visible = {};
    for (const [key, p] of Object.entries(panels)) {
      const pw = `${at} panel ${key}`;
      if (!["file", "term", "table"].includes(p.kind)) errors.push(`${pw}: kind must be file, term or table`);
      // folder names of the example never show (ROUND8.md D7): a copy is titled like the real file
      for (const k of ["title", "tag"])
        if (typeof p[k] === "string" && /example\/|gotchas|_capture|before\/|practice\/|captured-r8/.test(p[k])) newError(`${pw}: ${k} "${p[k]}" shows a folder name of the example. Name the repo and the path inside it ("config repo · environments/dev.yml"); say what differs in the tag`);
      if (p.kind === "table") {
        if (!Array.isArray(p.rows) || !p.rows.length) errors.push(`${pw}: a table needs rows`);
        visible[key] = [[1, (p.rows || []).length]];
        continue;
      }
      const ranges = checkSource(pw, p);
      if (!ranges) {
        visible[key] = null; // already reported: do not also complain about each focus on it
        continue;
      }
      visible[key] = ranges;
      const src = sources[keyOf(p.source)];
      if (src.r8 === "capture") {
        // Round 8 output: line 1 is the header and gives the command and whether a tool printed it
        if (p.kind !== "term") errors.push(`${pw}: ${p.source} is output; its panel must be kind: "term"`);
        checkTag(pw, p.source, p.tag);
        checkCmd(pw, p.source, p.cmd);
      } else if (src.r8 === "file") {
        if (p.kind !== "file") errors.push(`${pw}: ${p.source} is a file; its panel must be kind: "file"`);
        if (src.copy && !p.tag) errors.push(`${pw}: ${p.source} is a changed copy of the real file, shown under the real file's title. Give the panel a tag that says what differs (for example tag: "${src.copy === "before" ? "before the change" : "with the mistyped key"}")`);
      } else {
        // Round 7 sources
        if (p.kind === "term" && !p.cmd) errors.push(`${pw}: a term panel needs cmd, the real command that produced the output`);
        if (p.kind === "term" && p.cmd && !/^(terraform|python3?|find|cat|shasum|ls|\.\\scripts\\lab\.ps1)\b/.test(p.cmd)) errors.push(`${pw}: cmd must be the real command that produced the output (terraform, python, python3, find, cat, ls, shasum, or .\\scripts\\lab.ps1 for a captured/lab-* file; see content/FACTS.md), not "${p.cmd}".`);
        if (p.kind === "term" && /^\.\\scripts\\lab\.ps1/.test(p.cmd || "") && !/^captured\/lab-/.test(p.source)) errors.push(`${pw}: only a captured/lab-* file may be shown as lab.ps1 output`);
        if (p.kind === "term" && /^captured\/lab-/.test(p.source) && !/^\.\\scripts\\lab\.ps1/.test(p.cmd || "")) errors.push(`${pw}: ${p.source} is lab.ps1 output; cmd must start with .\\scripts\\lab.ps1`);
        if (p.kind === "term" && !/^captured\//.test(p.source)) errors.push(`${pw}: a term panel must show a captured output (source "captured-r8/..." or, for Round 7, "captured/...")`);
      }
    }
    for (const [i, b] of s.beats.entries()) {
      const where = `${at} step ${i}`;
      if (!b.callout) errors.push(`${where}: needs a callout (one sentence)`);
      const show = b.show || Object.keys(panels);
      if (show.length > 2) errors.push(`${where}: shows ${show.length} panels; at most 2 fit`);
      for (const k of show) if (!panels[k]) errors.push(`${where}: show names unknown panel "${k}"`);
      // a step may give a panel its own tag or command line for that step: tag: { <panel key>: "..." }
      for (const name of ["tag", "cmd"])
        if (b[name] && typeof b[name] === "object")
          for (const [k, v] of Object.entries(b[name])) {
            if (!panels[k]) errors.push(`${where}: ${name} names unknown panel "${k}"`);
            else if (name === "tag") checkTag(`${where} tag of panel ${k}`, panels[k].source, v);
            else checkCmd(`${where} cmd of panel ${k}`, panels[k].source, v);
          }
      for (const [k, ranges] of Object.entries(b.focus || {})) {
        if (!panels[k]) {
          errors.push(`${where}: focus names unknown panel "${k}"`);
          continue;
        }
        if (!show.includes(k)) errors.push(`${where}: focus is on panel "${k}" but it is not shown in this step`);
        if (visible[k] === null) continue;
        for (const r of ranges) {
          const inside = (visible[k] || []).some((v) => r[0] >= v[0] && r[1] <= v[1]);
          if (!inside) errors.push(`${where}: focus ${JSON.stringify(r)} on "${k}" is not inside the lines that panel shows`);
        }
      }
    }
  }

  // A source named anywhere else in a scene's data ({ source: "example/...", lines: [[a, b]] } on
  // a step, say) gets the same check as a panel's, so its line numbers are right too.
  (function find(v, path, inPanels, depth) {
    if (!v || typeof v !== "object" || depth > 8) return;
    if (Array.isArray(v)) return v.forEach((x, i) => find(x, `${path}[${i}]`, inPanels, depth + 1));
    if (!inPanels && typeof v.source === "string" && (/^(example|captured-r8)\//.test(v.source) || sources[keyOf(v.source)] || legacy[v.source])) checkSource(`${at} ${sayPath(path).replace(/[: ]+$/, "")}`, v, true);
    for (const [k, x] of Object.entries(v)) if (typeof x !== "function" && k !== "_file") find(x, path ? `${path}.${k}` : k, inPanels || (path === "" && k === "panels" && s.act === "detail"), depth + 1);
  })(s, "", false, 0);
}

// ---- 3d. what a scene file does in code (build() and update() are not run here, so these
// checks read the file's text; comments never count) ----
const relOf = (f) => posix(relative(here, join(dirOf[f], f)));

// Parts that were removed (ROUND8-GROUNDED 9.2 and 9.4, ROUND8.md D12 and D13). A scene that
// still uses one stops the build, by name, with what to use now.
const REMOVED_PARTS = {
  warehouse: "use Deck.parts.unit(kit, { units: 1, scale: 1 }) and w.set({ ... })",
  warehouseToken: "use Deck.parts.unit(kit, { scale: 0.4 })",
  blueprint: "nobody carries the change: line 44 is blue on the editor screen, then it travels as a dot (kit.travel)",
  lectern: "the dashed outline comes from the plan: one dashed teal line from the stack to the bay",
  cable: "the creature has no cable: use Deck.parts.creature(kit) and sitOn(point)",
  site: 'use the yard\'s own bay: P.bay("analytics") of Deck.parts.platform',
};
// the guide's stances and carrying: not reachable through Deck.parts.developer
const REMOVED_GUIDE = ["carry", "present", "setDown", "openArms", "stepBack", "setStance"];
const partNames = Object.keys(REMOVED_PARTS).join("|");
const removedPartRes = [
  new RegExp("\\bparts\\s*\\.\\s*(" + partNames + ")\\b(?![\\w$])", "g"), // Deck.parts.warehouse(kit)
  new RegExp("\\bparts\\s*\\[\\s*[\"'`](" + partNames + ")[\"'`]\\s*\\]", "g"), // Deck.parts["warehouse"]
];
const removedTakeRe = /\{([^{}]*)\}\s*=\s*(?:(?:Deck|D)\s*\.\s*)?parts\b/g; // const { warehouse } = Deck.parts
const removedGuideRe = new RegExp("\\.\\s*(" + REMOVED_GUIDE.join("|") + ")\\s*\\(", "g");
const definesGuideRe = /\bparts\s*\.\s*guide\s*=(?!=)/;

// How many lines a kit.panel's first argument holds, when the file says so in plain sight: a list
// written out, a Deck.lines call with its line numbers written out, or a name that one `const`
// in the file gives to either. Anything else: null (the build cannot see it; the audit's
// `panel-lines` rule catches it in the page).
function countLines(view, piece, consts, depth = 0) {
  const [a, b] = trimPiece(view.bare, piece);
  const text = view.bare.slice(a, b);
  if (!text || depth > 4) return null;
  if (text[0] === "[") {
    const close = closeOf(view.bare, a);
    if (close !== b - 1) return null; // [..].concat(..) and the like
    let n = 0;
    for (const el of piecesOf(view.bare, a, close)) {
      const [x, y] = trimPiece(view.bare, el);
      const t = view.bare.slice(x, y);
      if (t.startsWith("...")) {
        const more = countLines(view, [x + 3, y], consts, depth + 1);
        if (more === null) return null;
        n += more;
      } else if (!(t[0] === "{" && /\bphone\s*:\s*false\b/.test(t))) n++; // a line marked phone: false is left out on a phone
    }
    return n;
  }
  const call = /^Deck\s*\.\s*lines\s*\(/.exec(text);
  if (call) {
    const open = a + call[0].length - 1, close = closeOf(view.bare, open);
    if (close !== b - 1) return null;
    const args = piecesOf(view.bare, open, close).map((p) => trimPiece(view.bare, p));
    const key = args[0] && /^(["'`])([^"'`\n]+)\1$/.exec(view.plain.slice(args[0][0], args[0][1]));
    const src = key && sources[keyOf(key[2])];
    if (!src) return null;
    const ranges = args[1] ? rangesOf(view.plain.slice(args[1][0], args[1][1])) : [src.range || [1, lineCount(src.text)]];
    if (!ranges || !ranges.every((r) => Array.isArray(r) && r.length === 2 && r[0] <= r[1])) return null;
    const gaps = !(args[2] && /\bgaps\s*:\s*false\b/.test(view.bare.slice(args[2][0], args[2][1])));
    let n = 0, prev = 0;
    for (const r of ranges) {
      if (gaps && prev && r[0] > prev + 1) n++; // the dim row for lines left out
      n += r[1] - r[0] + 1;
      prev = r[1];
    }
    return n;
  }
  if (/^[A-Za-z_$][\w$]*$/.test(text) && consts.get(text)) return countLines(view, consts.get(text), consts, depth + 1);
  return null;
}
// the names a file gives, once, to a list or a Deck.lines call: name -> [from, to] of the value
function constsOf(view) {
  const out = new Map();
  for (const m of view.bare.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*/g)) {
    const a = m.index + m[0].length;
    let b = -1;
    if (view.bare[a] === "[") b = closeOf(view.bare, a);
    else {
      const call = /^Deck\s*\.\s*lines\s*\(/.exec(view.bare.slice(a, a + 40));
      if (call) b = closeOf(view.bare, a + call[0].length - 1);
    }
    // a name given twice in one file (in two functions, say) is not followed
    out.set(m[1], out.has(m[1]) || b < 0 ? null : [a, b + 1]);
  }
  return out;
}
// does an options object, written out, have this key at its top level? true, false, or null (cannot tell)
function hasKey(view, piece, name) {
  const [a, b] = trimPiece(view.bare, piece);
  if (view.bare[a] !== "{" || closeOf(view.bare, a) !== b - 1) return null;
  let spread = false;
  for (const el of piecesOf(view.bare, a, b - 1)) {
    const [x, y] = trimPiece(view.bare, el);
    const t = view.plain.slice(x, y);
    if (t.startsWith("...")) spread = true;
    else if (new RegExp("^(?:" + name + "|[\"'`]" + name + "[\"'`])\\s*(?::|$)").test(t)) return true;
  }
  return spread ? null : false;
}

for (const f of sceneFiles) {
  if (dirOf[f] === standDir) continue;
  const rel = relOf(f);
  const view = scanFile(join(dirOf[f], f));
  const at = (i) => `${rel} line ${lineAt(view.bare, i)}`;

  // Round 8: removed parts, by name
  const told = new Set();
  const removed = (i, name) => {
    const key = lineAt(view.bare, i) + " " + name;
    if (told.has(key)) return;
    told.add(key);
    newError(`${at(i)}: Deck.parts.${name} was removed (ROUND8-GROUNDED 9.2): ${REMOVED_PARTS[name]}`);
  };
  for (const m of view.bare.matchAll(removedPartRes[0])) removed(m.index, m[1]);
  for (const m of view.plain.matchAll(removedPartRes[1])) removed(m.index, m[1]);
  for (const m of view.bare.matchAll(removedTakeRe)) for (const name of Object.keys(REMOVED_PARTS)) if (new RegExp("(?:^|[\\s,])" + name + "\\s*(?:[,:=]|$)").test(m[1].trim())) removed(m.index, name);
  // the guide's own file may still hold these inside the guide; a scene may not call them
  if (!definesGuideRe.test(view.bare))
    for (const m of view.bare.matchAll(removedGuideRe))
      newError(`${at(m.index)}: the guide's ${m[1]}() was removed (ROUND8-GROUNDED 9.4): the developer carries nothing and has no stances. Use Deck.parts.developer(kit) and dev.pose("typing" | "reading" | "still", k)`);

  // Round 8: a kit.panel with more than five lines needs a phone list (design/api/page.md, section 4)
  const consts = constsOf(view);
  for (const m of view.bare.matchAll(/\bkit\s*\.\s*panel\s*\(/g)) {
    const open = m.index + m[0].length - 1, close = closeOf(view.bare, open);
    if (close < 0) continue;
    const args = piecesOf(view.bare, open, close);
    if (!args.length) continue;
    const n = countLines(view, args[0], consts);
    if (n === null || n <= 5) continue;
    const phone = args[1] ? hasKey(view, args[1], "phone") : false;
    if (phone === false) newError(`${at(m.index)}: kit.panel is given ${n} lines and no phone list. A phone shows five rows at most (four above choices): add phone: [...] to its options, with the lines a phone shows`);
  }

  // Deck.lines("key", [[a, b]]): the key and the line numbers are checked here when they are
  // written out in the call (a key held in a variable is checked by the page)
  for (const m of view.plain.matchAll(/\bDeck\s*\.\s*lines\s*\(\s*(["'`])([^"'`\n]+)\1\s*(?:,\s*(\[[\d\s,[\]]*\]))?/g)) {
    const lines = m[3] ? rangesOf(m[3]) : undefined;
    const src = sources[keyOf(m[2])];
    // with no lines given, the page takes all of a file, or all of a capture's output
    checkSource(`${at(m.index)}: Deck.lines("${m[2]}")`, { source: m[2], lines: lines || (src && src.range ? [src.range] : undefined) }, true);
  }
  // { source: "plan-create", lines: [...], phone: [...] } written out in code (a screen builder's
  // plan, say): the same check, unless the scene's data already carried it
  for (const m of view.plain.matchAll(/\bsource\s*:\s*(["'`])([^"'`\n]+)\1/g)) {
    const key = keyOf(m[2]);
    if (!sources[key] && !/^(example|captured-r8)\//.test(m[2]) && !legacy[m[2]]) continue; // some other thing called source
    // the object this key sits in: back to its opening brace
    let open = -1, depth = 0;
    for (let k = m.index - 1; k >= 0; k--) {
      const c = view.bare[k];
      if (c === "}" || c === "]" || c === ")") depth++;
      else if (c === "{" || c === "[" || c === "(") {
        if (depth === 0) {
          open = c === "{" ? k : -1;
          break;
        }
        depth--;
      }
    }
    const close = open >= 0 ? closeOf(view.bare, open) : -1;
    const found = {};
    if (close > 0)
      for (const el of piecesOf(view.bare, open, close)) {
        const [x, y] = trimPiece(view.bare, el);
        const kv = /^(lines|phone)\s*:\s*([\s\S]+)$/.exec(view.plain.slice(x, y));
        if (kv) found[kv[1]] = rangesOf(kv[2]) || "held"; // "held": the numbers are in a variable, so the page checks them
      }
    const src = sources[key];
    for (const name of ["lines", "phone"]) {
      if (found[name] === "held" || (name === "phone" && !found.phone)) continue;
      const lines = found[name] || (src && src.range ? [src.range] : undefined);
      if (checkedSources.has(key + " " + JSON.stringify(lines || null))) continue;
      checkSource(`${at(m.index)}: source "${m[2]}"${name === "phone" ? " (phone)" : ""}`, { source: m[2], lines }, true);
    }
  }
}

const allKeys = Object.keys(sources).concat(useLegacy ? [] : Object.keys(legacy));
// a source key, or a piece of one with no space in it ("plan-hand-change"), is not words on screen
const isKeyPart = (t) => !/\s/.test(t) && t.length > 3 && allKeys.some((k) => k.includes(t));
// Round 8: banned phrases in the words a scene file makes in code (labels, lettering). A string
// that is exactly a scene's id (s.of("plan")) or a source's key names a thing and is not words on screen.
for (const f of sceneFiles) {
  if (dirOf[f] === standDir) continue;
  const seen = reportedText[f] || new Set();
  for (const str of scanFile(join(dirOf[f], f)).strings) {
    if (seen.has(str.text) || Deck.byId[str.text] || str.text in stationOf || isKeyPart(str.text)) continue;
    for (const h of bannedIn(str.text)) newError(`${relOf(f)} line ${str.line}: "${quote(str.text)}" contains ${sayBanned(h)}`);
  }
}
// The engine's own words (the colour key, a kit part's lettering) and parts are not a scene's, so
// the build only lists them, for whoever owns the file.
for (const f of engine) {
  const view = scanFile(join(engineDir, f));
  const hits = [];
  // a one-token string in engine code ("lamp", a CSS class, an id) is a key, not words on screen
  for (const str of view.strings) if (!/^[A-Za-z_$][\w$.-]*$/.test(str.text)) for (const h of bannedIn(str.text)) hits.push(`line ${str.line} "${h.found}"`);
  if (hits.length) warn("engine", `src/engine/${f}: ${hits.length} string(s) contain a banned phrase: ${hits.slice(0, 6).join(", ")}${hits.length > 6 ? ", ..." : ""}`);
  const still = [...new Set([...view.bare.matchAll(new RegExp("\\bparts\\s*\\.\\s*(" + partNames + ")\\s*=(?!=)", "g"))].map((m) => m[1]))];
  if (still.length) warn("engine", `src/engine/${f} still defines ${still.map((n) => "Deck.parts." + n).join(", ")}: removed by ROUND8-GROUNDED 9.2, and a scene that calls one stops the build`);
}
for (const name of untitled) warn("other", `content/captured-r8/${name}.txt has no row in CAPTURE_TITLES (build.mjs), so its title is "${sources["captured-r8/" + name].title}"`);

// the whole deck's model: say what is still missing (only when the whole deck is built)
if (anyModel && !arg("only", "")) {
  const missing = model.parts.filter((p) => !placed.has(p.id)).map((p) => p.id);
  const lamps = [], notes = [];
  for (let i = 1; i <= model.lamps; i++) if (!lit.has(i)) lamps.push(i);
  for (let i = 1; i <= model.notes; i++) if (!noted.has(i)) notes.push(i);
  const gaps = [missing.length ? "parts never added: " + missing.join(", ") : "", lamps.length ? "lamps never lit: " + lamps.join(", ") : "", notes.length ? "checklist lines never gained: " + notes.join(", ") : "", youAt || placed.has(model.you) ? "" : "you is never placed"].filter(Boolean);
  if (gaps.length) warn("other", `the deck's model is not complete yet: ${gaps.join("; ")}`);
}

// ---- Version 7: moves, cards, goals and minutes over the whole build (ROUND8-V7-PLAN 2.1, 2.2, 3) ----
{
  const real = story.filter((s) => !isStandIn(s));
  // (Version 8, ROUND8.md D46: at most four "Your move" taps: add the entry, see your branch's plan, start the run after a merge, Discard;
  // D94 adds a fifth, a reading one: tap the line that drifted in a plan; D109 a sixth, a reading one
  // too: tap the runbook code's line that reads your entry's key, to look the keys up)
  // (D125) seven: merge.3's tap on the line that says what to fix is the skill chapter 3 adds
  if (moves.length > 7) newError(`the main path has ${moves.length} moves (doit): at most 7 (${moves.join(", ")})`);
  if (nextMoves.length > 3) newError(`the next level has ${nextMoves.length} moves (doit): at most 3 (${nextMoves.join(", ")})`);
  // (D139) your own ticket: one practice stop, after the last chapter's goal and before the final card; its
  // moves are its stages (at most 8), each with a clue
  {
    const prac = real.filter((s) => s.practice);
    if (prac.length > 1) newError(`only one stop is your own ticket (practice: true): ${prac.map((s) => s.id).join(", ")}`);
    if (practiceMoves.length > 8) newError(`your own ticket has ${practiceMoves.length} moves: at most 8, one a stage`);
    if (prac.length && Deck.goalList && arg("only", "") === "") {
      const st = Deck.stepList(real), gl = Deck.goalList(real), first = st.findIndex((x) => x.scene === prac[0].id);
      const lastGoal = gl.goals.length ? gl.goals[gl.goals.length - 1].reached : null;
      if (!lastGoal || first <= lastGoal.index || !gl.final || first >= gl.final.index) newError(`${prac[0].id}: your own ticket comes after the last chapter's goal is reached and before the final card`);
    }
  }
  const steps = Deck.stepList ? Deck.stepList(real) : [];
  const idx = (id) => steps.findIndex((x) => x.scene + "." + x.beat === id);
  const whole = !arg("only", "");
  for (const c of cardSteps) {
    if (c.kind === "mission" && idx(c.stepId) !== 0 && (whole || c.s !== real[0])) newError(`${c.stepId}: the mission card is the first step of the whole deck`);
    // (Version 12) the last step of the story: an optional stop after it (Go deeper) is no part of it
    if (c.kind === "final" && whole && idx(c.stepId) !== steps.filter((x) => !x.optional).length - 1) newError(`${c.stepId}: the final card is the last step of the whole story (only an optional stop may follow it)`);
  }
  // (D179, the opening plan E7) the questions' mode switch stands on one step of the deck (and under "?")
  if (whole && modeSteps.length !== 1) newError(`the questions' mode switch (modeSwitch) is on ${modeSteps.length ? modeSteps.join(", ") : "no step"}: one step has it, "card" on chapter 1's card or "check" on job.0's look-back`);
  // (D179, the opening plan E8) the coach mark says what ⊕ marks (the mission card no longer does): it stands on the
  // first step of the story that has a ⊕
  if (whole) {
    const firstX = steps.find((x) => !x.optional && x.def.explore && !x.def.card && !x.def.predict && Object.keys(x.def.explore).length);
    const coachAt = steps.filter((x) => x.def.coach !== undefined).map((x) => x.scene + "." + x.beat);
    if (firstX && (coachAt.length !== 1 || coachAt[0] !== firstX.scene + "." + firstX.beat)) newError(`the coach mark (coach) stands on the first step with a ⊕, ${firstX.scene}.${firstX.beat}, and only there (it is on ${coachAt.join(", ") || "no step"}): it says what ⊕ marks`);
  }
  if (Deck.goals && Deck.goals.list.length && Deck.goalList) {
    const gl = Deck.goalList(real);
    for (const p of gl.problems) newError(`goals: ${p}`);
    for (const g of Deck.goals.list) {
      const cap = g.n < Deck.goals.list.length ? 150 : 180; // (Version 8: goal 2's lesson is 141, D45)
      if (g.learned.length > cap) newError(`goals: goal ${g.n}'s learned is ${g.learned.length} characters; at most ${cap}`);
      for (const k of ["short", "long", "learned"]) for (const h of bannedIn(g[k])) newError(`goals: goal ${g.n}'s ${k} contains ${sayBanned(h)}`);
    }
    // ring 3's segments (the lamp entries) light in order
    const order = [...lit.entries()].sort((a, b) => idx(a[1]) - idx(b[1])).map((x) => x[0]);
    if (order.some((n, k) => n !== k + 1)) newError(`goals: the last ring's segments (lamp) light in deck order 1, 2, 3 ...; this deck lights ${order.join(", ")}`);
    if (whole) {
      for (const g of gl.goals) {
        if (!g.card) newError(`goals: goal ${g.n} has no chapter card (card: { kind: "chapter", goal: ${g.n}, title, youll })`);
        if (!g.reached) newError(`goals: goal ${g.n} is never reached (a model entry { at, goal: ${g.n} })`);
      }
      const lens = gl.goals.map((g) => g.steps);
      const want = [15, 11]; // (D180: the opening plan, chapter 1's 15 steps, one idea and at most two new words each)
      // was [8, 14, 11]: (D173: chapter 2 gains job.8, the module's numbered versions, before the release)
      // was [8, 13, 11]: (D131: chapter 3 ends with Friday's look back, rename.3)
      // was [8, 13, 10]: (D125: chapter 3's failed run gets two steps, merge.3 the log and merge.4 what to do)
      // was [8, 13, 9]: (D121: chapter 2's tests get two steps, job.6 and job.7)
      // was [8, 12, 9]: (D117: chapter 2 gains the module's own step, job.5, and its release, job.7)
      // was [8, 10, 9]: (D109: chapter 1 gains path.3, how you know the entry is right)
      // was [7, 10, 9]: (D72, D74: chapter 3 gains merge.2, the plan lines that are not yours, and merge.3, a failed run)
      // was [7, 10, 7]: // (Version 8: chapter 2 has the map of where a feature goes and the growth as steps of their own)
      if (gl.goals.length === 2 && gl.goals.every((g) => g.card && g.reached) && lens.some((n, k) => n !== want[k])) warn("other", `goals: the chapters are ${lens.join(", ")} steps after their cards; OUTLINE.md's are ${want.join(", ")}`);
      if (Deck.minutes) {
        const m = Deck.minutes(real);
        // (Version 8) the mission card's figure is computed (30-ui.js howMinutes): only a deck far
        // from a short lesson is reported
        if (m < 8 || m > 15) warn("other", `the deck takes about ${m.toFixed(1)} minutes (Deck.minutes, R11: each step the longer of its dur and its words at 3.3 a second, + 12 s a question, 6 s a move, 8 s a card, 10 s a check and the reading of its situation); a self-guided lesson here is 8 to 15`);
        else console.log(`note: the deck takes about ${m.toFixed(1)} minutes (the mission card shows the computed figure)`);
        for (const g of gl.goals) if (g.card && g.reached) {
          const cm = Deck.minutes(real, g.card.index + 1, g.reached.index);
          // R11: the chapter lengths only inform. (D179, decision 3) The card shows its steps, no minutes
          console.log(`note: chapter ${g.n} takes about ${cm.toFixed(1)} minutes at a fluent reader's pace; its card says "${g.steps} steps", no minutes (D179)`);
        }
      }
    }
  } else if (cardSteps.some((c) => c.kind === "chapter")) newError("goals: a chapter card names a goal, but the deck has none: call Deck.goals.define({ goals: [...] }) beside Deck.platform.define (05-place.js)");
  // (Version 8, ROUND8.md D47; ROUND8-INTERACTION 5.5) Check yourself and the final check
  // (D107) the seven kinds of question: the last two test how the platform fits together
  const CHECK_KINDS = ["Where a change goes", "Reading a plan", "Runs and confirming", "Before you merge", "Finding a setting", "How it connects", "Which check catches it"];
  // (D136) each kind is a role on the team (Deck.roles, 05-place.js): one role for each kind, its name
  // one word of 14 characters or fewer, its mark one SVG path the page can draw. Its lead says no
  // number: a role is lit or not, never counted (no level, no count)
  if (Deck.roles !== undefined && !arg("only", "")) {
    const R = Deck.roles;
    if (!Array.isArray(R) || !R.length) newError("roles: Deck.roles lists one role for each kind of question");
    else {
      for (const k of CHECK_KINDS) if (R.filter((r) => r && r.cat === k).length !== 1) newError(`roles: the kind "${k}" needs exactly one role in Deck.roles`);
      const names = new Set();
      for (const r of R) {
        if (!r || !CHECK_KINDS.includes(r.cat)) {
          newError(`roles: "${r && r.cat}" is not a kind of question (${CHECK_KINDS.join(", ")})`);
          continue;
        }
        if (!isWord(r.name) || r.name.length > 14 || /\s/.test(r.name)) newError(`roles: the role for "${r.cat}" is one word, 14 characters or fewer ("${r.name}")`);
        else for (const h of bannedIn(r.name)) newError(`roles: ${r.name} is ${sayBanned(h)}`);
        if (names.has(r.name)) newError(`roles: two kinds share the role ${r.name}`);
        names.add(r.name);
        if (typeof r.mark !== "string" || !/^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/.test(r.mark)) newError(`roles: ${r.name}'s mark is one SVG path: its commands' letters, numbers, spaces, commas and dots`);
      }
      const lead = Deck.rolesLead;
      if (lead !== undefined) {
        if (!isWord(lead) || lead.length > 150) newError("roles: the codex's line over them (Deck.rolesLead) is one or two sentences, 150 characters or fewer");
        else if (/\d/.test(lead)) newError("roles: the codex's line over them (Deck.rolesLead) says no number: a role is lit or not, never counted");
        else for (const h of bannedIn(lead)) newError(`roles: the codex's line over them contains ${sayBanned(h)}`);
      }
    }
  }
  if (Deck.checks && Deck.checks.defined) {
    const used = new Map();
  // one question's own rules, wherever it stands (a step's check, or (D129) the final card's trace)
  function lintQuestion(c, id, i, b, where) {
      if (c.q.length > 70) newError(`check ${id}: the question is ${c.q.length} characters; at most 70`);
      // (D111) every question stands on its own: its situation, its lines, its ask, its choices
      for (const p of setupProblems(c)) newError(`check ${id}: ${p}`);
      if (!CHECK_KINDS.includes(c.cat)) newError(`check ${id}: its kind (cat) "${c.cat}" is not one of: ${CHECK_KINDS.join(", ")}`);
      // (D162) what it asks of the learner: 1 recall, 2 the deck's own example, 3 a new case (05-model.js)
      if (![1, 2, 3].includes(c.level)) newError(`check ${id}: its level is 1 (recall), 2 (the deck's own example) or 3 (a new case), not ${JSON.stringify(c.level || null)}`);
      // The existing drift exercises still share one clue. New choices each explain the consequence.
      if (!c.wrong && c.kind !== "order" && !["C3.1", "C3.2", "H15", "H33", "H23", "D1"].includes(id))
        newError(`check ${id}: give each wrong choice its own feedback`);
      if (!(c.clue || c.wrong) || !c.term) newError(`check ${id}: every question has a clue and a term (the codex word its why leans on)`);
      // (D107) the term is a word the codex has, taught before the question is asked (its "In the
      // codex" link would open on an unlit row otherwise), or "the safety net"
      else if (c.term.toLowerCase() === "the safety net") {
        if (!Array.isArray(Deck.safetyNet)) newError(`check ${id}: its term is "the safety net", but the deck has none (Deck.safetyNet, 05-place.js)`);
      } else if (c.term.toLowerCase() === "how it connects") {
        // (D131) the codex's repo map: planted at Deck.repoMap.at, so a question leaning on it comes after
        if (!Deck.repoMap) newError(`check ${id}: its term is "how it connects", but the deck has no Deck.repoMap (05-place.js)`);
        else if (idx(Deck.repoMap.at) > i) newError(`check ${id}: its term "how it connects" is planted at ${Deck.repoMap.at}, after the question (${where})`);
      } else if (c.term.toLowerCase() === "reading a plan's symbols") {
        // (D146) the codex's page on a plan's marks: planted at Deck.planSymbols.at, so a question leaning on it comes after
        if (!Deck.planSymbols) newError(`check ${id}: its term is "reading a plan's symbols", but the deck has no Deck.planSymbols (05-place.js)`);
        else if (idx(Deck.planSymbols.at) > i) newError(`check ${id}: its term "reading a plan's symbols" is planted at ${Deck.planSymbols.at}, after the question (${where})`);
      } else if (c.term.toLowerCase() === "how terraform makes a change") {
        // (D176) the codex's page on the model: planted at Deck.terraformModel.at, so a question leaning on it comes after
        if (!Deck.terraformModel) newError(`check ${id}: its term is "how terraform makes a change", but the deck has no Deck.terraformModel (05-place.js)`);
        else if (idx(Deck.terraformModel.at) > i) newError(`check ${id}: its term "how terraform makes a change" is planted at ${Deck.terraformModel.at}, after the question (${where})`);
      } else if (c.term.toLowerCase() === "where is the problem?") {
        // (D125) the codex's ladder of layers: planted at Deck.ladder.at, so a question leaning on it comes after
        if (!Deck.ladder) newError(`check ${id}: its term is "where is the problem?", but the deck has no Deck.ladder (05-place.js)`);
        else if (idx(Deck.ladder.at) > i) newError(`check ${id}: its term "where is the problem?" is planted at ${Deck.ladder.at}, after the question (${where})`);
      } else if (!termAt.has(c.term.toLowerCase())) newError(`check ${id}: its term "${c.term}" is not a word in the codex (a step's term), nor "the safety net"`);
      else if (idx(termAt.get(c.term.toLowerCase())) > i) newError(`check ${id}: its term "${c.term}" is taught at ${termAt.get(c.term.toLowerCase())}, after the question (${where})`);
      if (c.spot) {
        if (c.options.length < 3 || c.options.length > 8) newError(`check ${id}: a spot question has 3 to 8 lines, not ${c.options.length}`);
        if (c.show) newError(`check ${id}: a spot question's lines stand in their file's order: no "show"`);
        // (D147) measured without its indent: a line wider than its box goes on in the next row (D146), and
        // the indent says what is inside what (H4's setting line, six spaces in, under `-/+ resource`)
        for (const op of c.options) if (op.trimStart().length > 72) newError(`check ${id}: line "${op.trim().slice(0, 30)}…" is ${op.trimStart().length} characters without its indent; at most 72`);
        // (D118) from: the place each line is from, one for every line or none (short: it stands over its line)
        if (c.from && (c.from.length !== c.options.length || !c.from.every((t) => typeof t === "string" && t.trim() && t.length <= 30))) newError(`check ${id}: "from" names the place of every line (${c.options.length} of them), each at most 30 characters`);
      } else {
        if (c.from) newError(`check ${id}: "from" is for a spot question's lines`);
        // (D129) a Trace the change task's stages: 5 to 10, each with its second line, shuffled by show
        if (c.kind) {
          if (c.options.length < 5 || c.options.length > 10) newError(`check ${id}: a ${c.kind} task has 5 to 10 stages, not ${c.options.length}`);
          if (!c.sub) newError(`check ${id}: every stage of a ${c.kind} task has a second line (sub)`);
          if (c.kind === "order" && (!c.show || c.show.every((x, k) => x === k))) newError(`check ${id}: an order task's stages start shuffled: give a "show" that is not their right order`);
        } else if (c.options.length !== 3) newError(`check ${id}: three options, not ${c.options.length}`);
        for (const op of c.options) if (op.length > (c.kind ? 28 : 52)) newError(`check ${id}: option "${op}" is ${op.length} characters; at most ${c.kind ? 28 : 52}`);
      }
      if (!(c.answer >= 0 && c.answer < c.options.length)) newError(`check ${id}: answer ${c.answer} is not one of its options`);
      if (c.why.length > 170) newError(`check ${id}: its why is ${c.why.length} characters; at most 170`);
      if ((c.why.match(/[.!?](\s|$)/g) || []).length > 2) newError(`check ${id}: its why is two sentences at most`);
      for (const r of c.replay) {
        const j = idx(r);
        if (j < 0) newError(`check ${id}: replay step "${r}" is not a step of the deck`);
        // (its own step, on a story step: the check rises after the step's picture, which it may replay)
        else if (j > i || (j === i && b.card)) newError(`check ${id}: replay step "${r}" comes after the check (${where})`);
      }
      for (const t of [c.q, c.why].concat(c.spot ? [] : c.options)) for (const h of bannedIn(t)) newError(`check ${id}: contains ${sayBanned(h)}`);
      // (D144) the why, the clue and the second lines name what they speak of
      for (const [what, t] of [["why", c.why], ["clue", c.clue]].concat((Array.isArray(c.sub) ? c.sub : []).map((t, k) => [`choice ${k + 1}'s second line`, t])))
        for (const p of vagueIn(t)) newError(`check ${id}: its ${what} has ${p}`);
  }
    // (D107) the codex words a question's term may be, each with the step that teaches it; "the safety
    // net" is the codex's list of checks, there from the first step
    const termAt = new Map();
    if (typeof Deck.termList === "function") for (const t of Deck.termList(real).list) termAt.set(t.word.toLowerCase(), t.scene + "." + t.step);
    // (D107) an id that once named a question is never given to a new one: picks are stored under ids
    for (const id of Array.isArray(Deck.checks.retired) ? Deck.checks.retired : []) if (Deck.checks.byId(id)) newError(`check ${id}: this id is retired (Deck.checks.retired, 05-place.js): it named another question once, so a new question takes a new id`);
    steps.forEach((st, i) => {
      const b = st.def, where = `${st.scene}.${st.beat}`;
      if (b.check === undefined) return;
      if (!Array.isArray(b.check) || !b.check.length) return void newError(`${where}: check is a list of check ids (Deck.checks), not ${JSON.stringify(b.check)}`);
      if (b.predict) newError(`${where}: do not ask two questions on the same step`);
      for (const list of [b.check, b.checkHard]) {
        if (list === undefined) continue;
        const limit = b.card?.kind === "final" ? 3 : b.recap || where === "rename.2" ? 2 : 1;
        if (!Array.isArray(list) || !list.length || list.length > limit) newError(`${where}: expected one to ${limit} checks after the lesson`);
      }
      // (D171) STORY's "A question makes sense where it is asked", rule 4: a chapter card's check asks the last
      // chapter's questions under the new chapter's quest, so its line ("looking back on ...") stands over every
      // question, not only the first (lookBack: true; 33-check.js). Every check has its line (ticket)
      if (typeof b.ticket !== "string" || !b.ticket.trim()) newError(`${where}: a Check yourself has its line, ticket: what the questions are about ("questions on ..."), over its first question`);
      if (b.card && b.card.kind === "chapter" && b.lookBack !== true) newError(`${where}: a chapter card's check asks the last chapter's questions, so its line says which work they look back on over every question: lookBack: true, and a ticket that says it ("looking back on ...")`);
      if (b.lookBack !== undefined && (b.lookBack !== true || !/^looking back\b/i.test(String(b.ticket || "")))) newError(`${where}: lookBack is true or absent, and its ticket says which work the questions look back on ("looking back on ...")`);
      // (D98) Hard mode's questions (checkHard) follow the same rules; a spot question's options are
      // lines of a plan, a log or a file (3 to 8 of them, 72 characters at most, not counting the indent: D147)
      for (const l of [b.check, b.checkHard]) if (Array.isArray(l) && new Set(l).size !== l.length) newError(`${where}: a check list names a question twice`);
      for (const id of new Set(b.check.concat(Array.isArray(b.checkHard) ? b.checkHard : []))) {
        const c = Deck.checks.byId(id);
        if (!c) { newError(`${where}: check "${id}" is not defined (Deck.checks.define in 05-place.js)`); continue; }
        if (used.has(id) && used.get(id) !== where) newError(`${where}: check "${id}" is used twice (first at ${used.get(id)})`);
        used.set(id, where);
        if (c.final && !(b.card && b.card.kind === "final")) newError(`${where}: check "${id}" is the final check's: it goes on the final card`);
        lintQuestion(c, id, i, b, where);
      }
    });
    // (D129) Trace the change: the final card's trace (Normal) and traceHard lists. Each holds its order
    // task(s), one sort task and its where-to-look cases (pick-one questions); the two lists may share
    // a task. No id of theirs stands in a check list, and every one obeys a question's rules
    steps.forEach((st, i) => {
      const b = st.def, where = `${st.scene}.${st.beat}`, mine = new Set();
      for (const k of ["trace", "traceHard"]) {
        const list = b[k];
        if (list === undefined) continue;
        if (!Array.isArray(list) || !list.length) { newError(`${where}: ${k} is a list of check ids (Deck.checks)`); continue; }
        // (D139) your own ticket's opening task (it stood on the final card, D129)
        if (!(b.card && b.card.kind === "ticket")) newError(`${where}: ${k}: Trace the change stands on your own ticket's card (card.kind "ticket")`);
        const cs = list.map((x) => Deck.checks.byId(x));
        const kinds = cs.map((c) => (c ? c.kind || "pick" : "?")).join(" ");
        // (D130) an order task may follow the sort (Hard: chapter 2's route after chapter 1's stages are sorted)
        if (!/^(order )+sort (order )*(pick ){2,4}$/.test(kinds + " ")) newError(`${where}: ${k} holds its order task(s), one sort task (an order task may follow it), then two to four where-to-look cases (got ${kinds})`);
        for (const id of list) {
          const c = Deck.checks.byId(id);
          if (!c) { newError(`${where}: ${k}: "${id}" is not defined (Deck.checks.define in 05-place.js)`); continue; }
          if (used.has(id) && !mine.has(id)) newError(`${where}: ${k}: "${id}" also stands at ${used.get(id)}`);
          if (c.final) newError(`check ${id}: a Trace the change task is not the final check's`);
          if (mine.has(id)) continue;
          mine.add(id);
          used.set(id, where);
          lintQuestion(c, id, i, b, where);
        }
      }
    });
    for (const st of steps) for (const id of [].concat(st.def.check || [], st.def.checkHard || [])) if (Deck.checks.byId(id) && Deck.checks.byId(id).kind) newError(`${st.scene}.${st.beat}: check "${id}" is a Trace the change task: it goes in trace, not check`);
    const tt = Deck.trainingTrace, ttAt = tt ? idx(tt.at) : -1;
    if (whole && tt) {
      if (ttAt < 0) newError(`training: Deck.trainingTrace's "at" must be a story step; "${tt.at}" is not one`);
      else for (const id of new Set([].concat(tt.tasks || [], tt.tasksHard || []))) {
        const c = Deck.checks.byId(id), w = "training's trace";
        if (!c || c.kind !== "order") { newError(`${w}: "${id}" is not an order task of the bank`); continue; }
        if (used.has(id)) newError(`${w}: "${id}" also stands at ${used.get(id)}`);
        used.set(id, w);
        lintQuestion(c, id, ttAt, {}, w);
      }
    }
    for (const item of Deck.practice?.items || []) {
      if (item.opens !== "cases") continue;
      if (!Array.isArray(item.cases) || !item.cases.length) newError(`${item.id}: missing practice questions`);
      for (const id of item.cases || []) {
        const c = Deck.checks.byId(id);
        if (!c || c.kind || used.has(id)) newError(`${item.id}: unknown or repeated practice question ${id}`);
        else {
          used.set(id, item.id);
          lintQuestion(c, id, idx(item.at), {}, "Practice");
        }
      }
    }
    if (whole) for (const hard of [false, true]) {
      const route = steps.filter(st => !st.def?.optional && !Deck.byId[st.scene]?.optional)
        .flatMap(({def: b}) => [...(hard && b.checkHard || b.check || []), ...(hard && b.traceHard || b.trace || []), ...(b.predict ? [b.predict] : [])]);
      const positions = route.map(id => typeof id === "string" ? Deck.checks.byId(id) : id)
        .filter(c => c && !c.spot && !c.kind).map(c => c.show ? c.show.indexOf(c.answer) : c.answer);
      for (const i of [0, 1, 2]) if (positions.filter(pos => pos === i).length * 2 > positions.length)
        newError("More than half the answers in a mode are in the same position");
      if (route.length !== 20 || new Set(route).size !== route.length) newError(`${hard ? "Hard" : "Normal"} needs 20 different decisions, found ${route.length}`);
    }
    if (whole) for (const c of Deck.checks.list) if (!used.has(c.id)) newError(`check ${c.id} is defined but on no step`);
    // (D162) understanding, not recall: how many of each card's Normal questions are new cases (level 3), in
    // play order; each chapter's card or sheet holds two or more. The final card, your own ticket's Trace the
    // change and Go deeper are counted and said, not held to it
    if (whole) {
      const rows = [];
      let ch = 0;
      steps.forEach((st) => {
        const b = st.def, where = `${st.scene}.${st.beat}`;
        const list = Array.isArray(b.check) ? b.check : Array.isArray(b.trace) ? b.trace : null;
        if (!list) return;
        const cs = list.map((x) => Deck.checks.byId(x)).filter(Boolean);
        const n3 = cs.filter((c) => c.level === 3).length;
        const by = [1, 2, 3].map((l) => cs.filter((c) => c.level === l).length).join("/");
        const fin = b.card && b.card.kind === "final";
        const name = !teaches(st) ? "Go deeper" : st.optional ? "the next level" : fin ? "the final card" : b.trace ? "your own ticket's Trace the change" : `chapter ${++ch}`;
        rows.push(`${name} (${where}): ${n3} of ${cs.length} Normal questions are new cases (levels 1/2/3: ${by})`);
      });
      const all = Deck.checks.list.filter((c) => !c.hard);
      levelReport = `question levels (D162), Normal questions: ${all.filter((c) => c.level === 1).length} recall, ${all.filter((c) => c.level === 2).length} the deck's own example, ${all.filter((c) => c.level === 3).length} new cases; Hard: ${Deck.checks.list.filter((c) => c.hard && c.level === 3).length} of ${Deck.checks.list.filter((c) => c.hard).length} new cases\n` + rows.map((r) => "  " + r).join("\n");
    }
  }
}

// (D107) the codex's safety net: the checks in the order a change meets them, each a story step's
{
  const net = Deck.safetyNet;
  if (net !== undefined && !arg("only", "")) {
    if (!Array.isArray(net) || net.length < 3) newError("safety net: Deck.safetyNet lists the checks a change meets, three or more");
    else
      for (const [i, r] of net.entries()) {
        const w = `safety net row ${i + 1}`;
        if (!r || !isWord(r.name) || r.name.length > 32) newError(`${w}: name is one short name, 32 characters or fewer`);
        for (const k of ["catches", "cant"]) {
          if (!r || !isWord(r[k])) newError(`${w}: ${k} is one line`);
          else {
            if (r[k].length > 70) newError(`${w}: ${k} is ${r[k].length} characters; at most 70`);
            for (const h of bannedIn(r[k])) newError(`${w}: ${k} contains ${sayBanned(h)}`);
          }
        }
        if (!r || !story.filter(teaches).some((s) => s.beats.some((_, j) => s.id + "." + j === r.at))) newError(`${w}: "at" must be a story step ("path.3"); "${r && r.at}" is not one`);
      }
    const note = Deck.safetyNetNote;
    if (note !== undefined) {
      if (!isWord(note) || note.length > 110) newError(`safety net: its note (Deck.safetyNetNote) is one or two short sentences, 110 characters or fewer`);
      else for (const h of bannedIn(note)) newError(`safety net: its note contains ${sayBanned(h)}`);
      // (D153) the step it shows from, read by the check of words taught before use against it
      const at = Deck.safetyNetNoteAt;
      if (!story.filter(teaches).some((s) => s.beats.some((_, j) => s.id + "." + j === at))) newError(`safety net: its note's step (Deck.safetyNetNoteAt) must be a story step ("job.6"); "${at}" is not one`);
    }
  }
}
// (D131) "How it connects" (Deck.repoMap): the three repos, each what it holds and who reads it, then
// how far a change in each reaches, each reach row lit at a story step after the page's own
if (!arg("only", "")) {
  const M = Deck.repoMap;
  if (M) {
    const isStep = (id) => story.filter(teaches).some((s) => s.beats.some((_, j) => s.id + "." + j === id));
    const at = Deck.stepList ? Deck.stepList(story.filter((s) => !isStandIn(s))).map((x) => x.scene + "." + x.beat) : [];
    if (!isStep(M.at)) newError(`repo map: "at" must be a story step; "${M.at}" is not one`);
    if (!Array.isArray(M.repos) || M.repos.length !== 3) newError("repo map: Deck.repoMap.repos lists the three repos");
    for (const r of M.repos || []) {
      if (!r || !isWord(r.name)) newError("repo map: a repo needs its name");
      for (const k of ["holds", "read"]) {
        if (!r || !isWord(r[k]) || r[k].length > 80) newError(`repo map, ${r && r.name}: ${k} is one sentence, 80 characters or fewer`);
        else for (const h of bannedIn(r[k])) newError(`repo map, ${r.name}: ${k} contains ${sayBanned(h)}`);
      }
    }
    // (D167) the four roles and an environment's stacks: each a name and one sentence, lit at a story step no earlier
    // than the page's own
    const sentences = (t) => (String(t).replace(/`[^`]*`/g, "x").match(/[.!?](\s|$)/g) || []).length;
    for (const [list, say] of [[M.roles, "role"], [M.stacks, "stack"]]) for (const r of list || []) {
      if (!r || !isWord(r.what) || r.what.length > 24) newError(`repo map: a ${say} row needs its name, 24 characters or fewer`);
      if (!r || !isWord(r.t) || r.t.length > 100 || sentences(r.t) !== 1) newError(`repo map, ${r && r.what}: its line is one sentence, 100 characters or fewer`);
      else for (const h of bannedIn(r.t)) newError(`repo map, ${r.what}: contains ${sayBanned(h)}`);
      if (!r || !isStep(r.at)) newError(`repo map, ${r && r.what}: "at" must be a story step; "${r && r.at}" is not one`);
      else if (at.indexOf(r.at) < at.indexOf(M.at)) newError(`repo map, ${r.what}: lit at ${r.at}, before the page is planted (${M.at})`);
    }
    if (M.roles && M.roles.length !== 4) newError("repo map: Deck.repoMap.roles lists the four roles (the config repos, the runbook code, a module, the provider)");
    for (const r of M.reach || []) {
      if (!r || !isWord(r.what) || r.what.length > 24) newError("repo map: a reach row needs what changes, 24 characters or fewer");
      if (!r || !isWord(r.t) || r.t.length > 96) newError(`repo map, ${r && r.what}: its line is one sentence, 96 characters or fewer`);
      else for (const h of bannedIn(r.t)) newError(`repo map, ${r.what}: contains ${sayBanned(h)}`);
      if (!r || !isStep(r.at)) newError(`repo map, ${r && r.what}: "at" must be a story step; "${r && r.at}" is not one`);
      else if (at.indexOf(r.at) < at.indexOf(M.at)) newError(`repo map, ${r.what}: lit at ${r.at}, before the page is planted (${M.at})`);
    }
  }
}
// (D156) "What's in each repo" (Deck.repoFiles): the three repos' folders and files, each a name and one
// or two sentences, lit at a story step no earlier than the page's own; one row at most for each name a
// story's running text may write (`link`); the lines on how files get their names, one or two sentences
// each; and the names a line calls HashiCorp's standard ones (`std`) are among the style guide's own, as
// words.json gives them (a work copy with other names has that line to rewrite)
if (!arg("only", "")) {
  const F = Deck.repoFiles;
  if (F) {
    const isStep = (id) => story.filter(teaches).some((s) => s.beats.some((_, j) => s.id + "." + j === id));
    const order = Deck.stepList ? Deck.stepList(story.filter((s) => !isStandIn(s))).map((x) => x.scene + "." + x.beat) : [];
    const sentences = (t) => (String(t).replace(/`[^`]*`/g, "x").match(/[.!?](\s|$)/g) || []).length;
    const lit = (w, at) => {
      if (!isStep(at)) newError(`${w}: "at" must be a story step; "${at}" is not one`);
      else if (order.indexOf(at) < order.indexOf(F.at)) newError(`${w}: lit at ${at}, before the page is planted (${F.at})`);
    };
    if (!isStep(F.at)) newError(`what's in each repo: "at" must be a story step; "${F.at}" is not one`);
    if (!isWord(F.lead) || F.lead.length > 130 || sentences(F.lead) > 2) newError("what's in each repo: its lead is one or two sentences, 130 characters or fewer");
    if (!Array.isArray(F.repos) || F.repos.length !== 3) newError("what's in each repo: Deck.repoFiles.repos lists the three repos");
    const ids = new Set(), links = new Map();
    for (const r of F.repos || []) {
      if (!r || !isWord(r.name)) newError("what's in each repo: a repo needs its name");
      for (const x of (r && r.rows) || []) {
        const w = `what's in each repo, ${r.name} "${x && x.f}"`;
        if (!x || typeof x.id !== "string" || !x.id || ids.has(x.id)) newError(`${w}: a row needs an id of its own`);
        else ids.add(x.id);
        if (!x || typeof x.f !== "string" || !/^[\w./<>-]{2,40}$/.test(x.f)) newError(`${w}: f is the file's or folder's name as the repo shows it, 40 characters or fewer`);
        if (!x || !Number.isInteger(x.d) || x.d < 0 || x.d > 3) newError(`${w}: d is how deep it sits, 0 to 3`);
        if (!x || !isWord(x.t) || x.t.length > 130 || sentences(x.t) > 2 || !/[.!?]$/.test(x.t.trim())) newError(`${w}: its line is one or two full sentences, 130 characters or fewer`);
        else for (const h of bannedIn(x.t)) newError(`${w}: contains ${sayBanned(h)}`);
        if (x) lit(w, x.at);
        if (x && x.link) {
          if (links.has(x.f)) newError(`${w}: "${x.f}" is the name a text's link means on two rows (${links.get(x.f)} and ${x.id}); one row only`);
          else links.set(x.f, x.id);
        }
      }
    }
    // HashiCorp's style guide, "File names" (FACTS-R8 section 19)
    const STYLE = new Set(["backend.tf", "main.tf", "outputs.tf", "providers.tf", "terraform.tf", "variables.tf", "locals.tf", "override.tf"]);
    for (const r of F.names || []) {
      const w = `what's in each repo, a line on names at ${r && r.at}`;
      if (!r || !isWord(r.t) || r.t.length > 230 || sentences(r.t) > 2) newError(`${w}: one or two sentences, 230 characters or fewer`);
      else for (const h of bannedIn(r.t)) newError(`${w}: contains ${sayBanned(h)}`);
      if (r) lit(w, r.at);
      for (const s of (r && r.std) || []) {
        if (!STYLE.has(s)) newError(`${w}: it calls "${s}" a standard name, but HashiCorp's style guide names ${[...STYLE].join(", ")}. With these words (words.json or --words), rewrite the line`);
        if (r && typeof r.t === "string" && !r.t.includes("`" + s + "`")) newError(`${w}: std names "${s}", which its line does not show`);
      }
      // (D157) and the names a line says are not the guide's (`own`) are not among them
      for (const s of (r && r.own) || []) {
        if (STYLE.has(s)) newError(`${w}: it says "${s}" is not one of the style guide's names, but it is. With these words (words.json or --words), rewrite the line`);
        if (r && typeof r.t === "string" && !r.t.includes("`" + s + "`")) newError(`${w}: own names "${s}", which its line does not show`);
      }
    }
  }
}
// (D133) "Look it up" (Deck.lookItUp): the questions people ask while they work, each a short question
// with a plain answer and its links (a step of the deck, or a page of the codex), each row lit at a
// story step after the page's own. The checklist (Deck.checklist): chapter 1's stages in Trace the
// change's own words (T1's), each with one line of what you do. Deck.linksFrom: a step-moves number
if (!arg("only", "")) {
  const isStep = (id) => story.filter(teaches).some((s) => s.beats.some((_, j) => s.id + "." + j === id));
  const anyStep = (id) => story.some((s) => s.beats.some((_, j) => s.id + "." + j === id));
  const order = Deck.stepList ? Deck.stepList(story.filter((s) => !isStandIn(s))).map((x) => x.scene + "." + x.beat) : [];
  const PAGES = ["how it connects", "what's in each repo", "how spacelift runs your change", "reading a plan's symbols", "a good change", "the safety net", "before you merge", "checklist for a change", "where is the problem?", "check how your team does it", "words"];
  const sentences = (t) => (String(t).replace(/`[^`]*`/g, "x").match(/[.!?](\s|$)/g) || []).length;
  // (D158) the rows of What's in each repo, by id: a Look it up link { file } opens one, once it is lit
  const fileRowsById = new Map(((Deck.repoFiles && Deck.repoFiles.repos) || []).flatMap((r) => (r.rows || []).map((x) => [x.id, x])));
  const L = Deck.lookItUp;
  if (L) {
    if (!isStep(L.at)) newError(`look it up: "at" must be a story step; "${L.at}" is not one`);
    if (!isWord(L.lead) || L.lead.length > 110) newError("look it up: its lead is one sentence, 110 characters or fewer");
    else for (const h of bannedIn(L.lead)) newError(`look it up: its lead contains ${sayBanned(h)}`);
    if (!Array.isArray(L.rows) || L.rows.length < 5) newError("look it up: Deck.lookItUp.rows lists the questions, five or more");
    for (const r of L.rows || []) {
      const w = `look it up, "${r && r.q}"`;
      if (!r || !isWord(r.q) || r.q.length > 60 || !/\?$/.test(r.q)) newError(`${w}: q is a question of 60 characters or fewer, ending in "?"`);
      if (!r || !isWord(r.a) || r.a.length > 150 || sentences(r.a) > 2) newError(`${w}: a is one or two sentences, 150 characters or fewer`);
      for (const t of [r && r.q, r && r.a]) if (isWord(t)) for (const h of bannedIn(t)) newError(`${w}: contains ${sayBanned(h)}`);
      if (!r || !isStep(r.at)) newError(`${w}: "at" must be a story step; "${r && r.at}" is not one`);
      else if (order.indexOf(r.at) < order.indexOf(L.at)) newError(`${w}: lit at ${r.at}, before the page is planted (${L.at})`);
      // (D141) a row of Practice's items may list each of them (up to four); any other row one or two links
      const allPractice = !!r && Array.isArray(r.go) && r.go.length > 0 && r.go.every((g) => g && g.practice != null);
      if (!r || !Array.isArray(r.go) || !r.go.length || r.go.length > (allPractice ? 4 : 2)) newError(`${w}: go lists one or two links (up to four of Practice's items)`);
      for (const g of (r && r.go) || []) {
        if (g && g.practice != null) {
          const items = Deck.practice && Array.isArray(Deck.practice.items) ? Deck.practice.items : [];
          if (!items.some((x) => x && x.id === g.practice)) newError(`${w}: a link's practice item "${g.practice}" is not one of Deck.practice's items`);
        } else if (g && g.step != null) {
          if (!anyStep(g.step)) newError(`${w}: a link's step "${g.step}" is not a step of the deck`);
        } else if (g && g.file != null) {
          const fr = fileRowsById.get(g.file);
          if (!fr) newError(`${w}: a link's file "${g.file}" is not a row of What's in each repo (Deck.repoFiles)`);
          else if (r && isStep(r.at) && isStep(fr.at) && order.indexOf(fr.at) > order.indexOf(r.at)) newError(`${w}: its file row "${g.file}" is lit at ${fr.at}, after this row (${r.at}), so its link would not show`);
        } else if (!g || !PAGES.includes(g.page)) newError(`${w}: a link is { step }, { file } or { page } (one of: ${PAGES.join(", ")}); got ${JSON.stringify(g)}`);
        if (g && g.page === "checklist for a change" && !Deck.checklist) newError(`${w}: it links to the checklist, but the deck has no Deck.checklist`);
        if (g && g.page === "a good change" && !Deck.goodChange) newError(`${w}: it links to A good change, but the deck has no Deck.goodChange`);
        if (g && g.page === "check how your team does it" && !Deck.teamCheck) newError(`${w}: it links to Check how your team does it, but the deck has no Deck.teamCheck`);
        if (g && g.say != null && (!isWord(g.say) || g.say.length > 40)) newError(`${w}: a link's words (say) are 40 characters or fewer`);
      }
    }
  }
  // (D146) Reading a plan's symbols: planted at a story step, each row lit at a story step no earlier,
  // a mark and one full sentence (150 characters or fewer); its notes and its why, one or two sentences,
  // 210 characters or fewer
  const PS = Deck.planSymbols;
  if (PS) {
    if (!isStep(PS.at)) newError(`plan symbols: "at" must be a story step; "${PS.at}" is not one`);
    if (!isWord(PS.lead) || PS.lead.length > 170 || sentences(PS.lead) > 2) newError("plan symbols: its lead is one or two sentences, 170 characters or fewer");
    for (const [part, list] of [["resource", PS.resource], ["setting", PS.setting]]) {
      if (!Array.isArray(list) || list.length < 2) newError(`plan symbols: ${part} lists two or more marks`);
      for (const r of list || []) {
        const w = `plan symbols, ${part} "${r && r.mark}"`;
        if (!r || typeof r.mark !== "string" || !r.mark.trim() || r.mark.length > 24) newError(`${w}: a mark of 24 characters or fewer`);
        if (!r || !isWord(r.t) || r.t.length > 150 || sentences(r.t) !== 1) newError(`${w}: its line is one full sentence, 150 characters or fewer`);
        else for (const h of bannedIn(r.t)) newError(`${w}: contains ${sayBanned(h)}`);
        if (!r || !isStep(r.at)) newError(`${w}: "at" must be a story step; "${r && r.at}" is not one`);
        else if (order.indexOf(r.at) < order.indexOf(PS.at)) newError(`${w}: lit at ${r.at}, before the page is planted (${PS.at})`);
      }
    }
    for (const [part, list] of [["note", PS.note], ["why", PS.why]])
      for (const r of list || []) {
        const w = `plan symbols, ${part} at ${r && r.at}`;
        if (!r || !isWord(r.t) || r.t.length > 210 || sentences(r.t) > 2) newError(`${w}: one or two sentences, 210 characters or fewer`);
        else for (const h of bannedIn(r.t)) newError(`${w}: contains ${sayBanned(h)}`);
        if (!r || !isStep(r.at)) newError(`${w}: "at" must be a story step; "${r && r.at}" is not one`);
        else if (order.indexOf(r.at) < order.indexOf(PS.at)) newError(`${w}: lit before the page is planted (${PS.at})`);
      }
  }
  const C = Deck.checklist;
  if (C) {
    if (!isStep(C.at)) newError(`checklist: "at" must be a story step; "${C.at}" is not one`);
    if (!isWord(C.lead) || C.lead.length > 130 || sentences(C.lead) > 2) newError("checklist: its lead is one or two sentences, 130 characters or fewer");
    const t1 = Deck.checks && Deck.checks.byId ? Deck.checks.byId("T1") : null;
    const stages = (C.rows || []).map((r) => r && r.stage);
    if (t1 && JSON.stringify(stages) !== JSON.stringify(t1.options)) newError(`checklist: its stages are chapter 1's, in Trace the change's own words and order (T1: ${t1.options.join(", ")}); got ${stages.join(", ")}`);
    for (const r of C.rows || []) {
      if (!r || !isWord(r.t) || r.t.length > 80) newError(`checklist, ${r && r.stage}: its line is 80 characters or fewer`);
      else for (const h of bannedIn(r.t)) newError(`checklist, ${r.stage}: contains ${sayBanned(h)}`);
    }
  }
  // (D148) "Check how your team does it" (Deck.teamCheck): planted at a story step; a lead of one or two
  // sentences; groups, each a title and rows; the first group, what to ask in your first week, exactly five
  // rows; every row one sentence that starts "Ask", 200 characters or fewer, with no banned phrase; its
  // `from`, when it has one, a story step met by the time the page is (so its link shows with the row)
  const T = Deck.teamCheck;
  if (T) {
    if (!isStep(T.at)) newError(`team check: "at" must be a story step; "${T.at}" is not one`);
    if (!isWord(T.lead) || T.lead.length > 130 || sentences(T.lead) > 2) newError("team check: its lead is one or two sentences, 130 characters or fewer");
    else for (const h of bannedIn(T.lead)) newError(`team check: its lead contains ${sayBanned(h)}`);
    if (!Array.isArray(T.groups) || !T.groups.length) newError("team check: Deck.teamCheck.groups lists the groups of questions");
    else if (!Array.isArray(T.groups[0].rows) || T.groups[0].rows.length !== 5) newError(`team check: the first group (what to ask in your first week) has exactly five rows; it has ${(T.groups[0].rows || []).length}`);
    for (const g of T.groups || []) {
      if (g && g.at !== undefined && !isStep(g.at)) newError(`team check: the group "${g.title}" has "at" "${g.at}", which is not a story step`);
      if (!g || !isWord(g.title) || g.title.length > 40) newError("team check: a group needs a title, 40 characters or fewer");
      for (const r of (g && g.rows) || []) {
        const w = `team check, "${String(r && r.t).slice(0, 48)}..."`;
        if (!r || !isWord(r.t) || !/^Ask /.test(r.t) || r.t.length > 200 || sentences(r.t) !== 1) newError(`${w}: a row is one sentence that starts "Ask", 200 characters or fewer`);
        else for (const h of bannedIn(r.t)) newError(`${w}: contains ${sayBanned(h)}`);
        if (r && r.from !== undefined) {
          if (!isStep(r.from)) newError(`${w}: "from" must be a story step; "${r.from}" is not one`);
          else if (order.indexOf(r.from) > order.indexOf(g.at || T.at)) newError(`${w}: its step ${r.from} comes after the page is planted (${T.at}), so its link would not show`);
        }
      }
    }
  }
  // (D158) "A good change" (Deck.goodChange): planted at a story step; a lead of one or two sentences; exactly
  // six qualities, each a name, one full sentence (130 characters or fewer), its phone form for job.1's card (one
  // line: 40 characters or fewer, no full stop) and its link: the story step that shows it, no earlier than the
  // page, with words of 40 characters or fewer
  const G = Deck.goodChange;
  if (G) {
    if (!isStep(G.at)) newError(`a good change: "at" must be a story step; "${G.at}" is not one`);
    // (D177) 220: the lead names which code every team's warehouses come from and what the six are (it said "the same
    // code" and "Each is shown", and a newcomer could tell neither)
    if (!isWord(G.lead) || G.lead.length > 220 || sentences(G.lead) > 2) newError("a good change: its lead is one or two sentences, 220 characters or fewer");
    else for (const h of bannedIn(G.lead)) newError(`a good change: its lead contains ${sayBanned(h)}`);
    // (D159) entry: how the six apply to an entry like your own (the practice ticket's lens opens the page)
    if (G.entry !== undefined && (!isWord(G.entry) || G.entry.length > 160 || sentences(G.entry) !== 1)) newError("a good change: its entry line is one sentence, 160 characters or fewer");
    else if (G.entry) for (const h of bannedIn(G.entry)) newError(`a good change: its entry line contains ${sayBanned(h)}`);
    if (!Array.isArray(G.rows) || G.rows.length !== 6) newError(`a good change: Deck.goodChange.rows lists the six qualities; it lists ${Array.isArray(G.rows) ? G.rows.length : "none"}`);
    for (const r of G.rows || []) {
      const w = `a good change, "${r && r.name}"`;
      if (!r || !isWord(r.name) || r.name.length > 40 || /[.!?]$/.test(r.name)) newError(`${w}: a name of 40 characters or fewer, no full stop`);
      if (!r || !isWord(r.t) || r.t.length > 130 || sentences(r.t) !== 1 || !/[.!?]$/.test(r.t.trim())) newError(`${w}: its line is one full sentence, 130 characters or fewer`);
      if (!r || !isWord(r.short) || r.short.length > 40 || /[.!?]$/.test(r.short)) newError(`${w}: short is its line on job.1's card on a phone, 40 characters or fewer, no full stop`);
      for (const t of [r && r.name, r && r.t, r && r.short]) if (isWord(t)) for (const h of bannedIn(t)) newError(`${w}: contains ${sayBanned(h)}`);
      const g = r && r.go;
      if (!g || !isStep(g.at)) newError(`${w}: go.at must be the story step that shows it; "${g && g.at}" is not one`);
      else if (order.indexOf(g.at) < order.indexOf(G.at)) newError(`${w}: its step ${g.at} comes before the page is planted (${G.at})`);
      if (!g || !isWord(g.say) || g.say.length > 40) newError(`${w}: its link's words (go.say) are 40 characters or fewer`);
      // (D169) also: more of the quality, each one full sentence of 110 characters or fewer, lit at a story step (its
      // words are checked against that step with the page's, below), with a link only to a codex page (go: { page, say })
      if (r && r.also !== undefined) {
        if (!Array.isArray(r.also) || !r.also.length || r.also.length > 3) newError(`${w}: also lists one to three more examples of the quality`);
        for (const x of Array.isArray(r.also) ? r.also : []) {
          const xw = `${w}, also "${x && typeof x.t === "string" ? x.t.slice(0, 40) : ""}…"`;
          if (!x || !isStep(x.at)) newError(`${xw}: its at must be the story step that shows it; "${x && x.at}" is not one`);
          if (!x || !isWord(x.t) || x.t.length > 110 || sentences(x.t) !== 1 || !/[.!?]$/.test(x.t.trim())) newError(`${xw}: it is one full sentence, 110 characters or fewer`);
          else for (const h of bannedIn(x.t)) newError(`${xw}: contains ${sayBanned(h)}`);
          if (x && x.go !== undefined) {
            const PAGE_NAMES = ["how it connects", "what's in each repo", "how terraform makes a change", "how spacelift runs your change", "reading a plan's symbols", "the safety net", "before you merge", "checklist for a change", "where is the problem?", "check how your team does it"];
            if (!x.go || !PAGE_NAMES.includes(x.go.page)) newError(`${xw}: its link names a codex page (go: { page }), one of: ${PAGE_NAMES.join(", ")}`);
            if (x.go && x.go.say !== undefined && (!isWord(x.go.say) || x.go.say.length > 40)) newError(`${xw}: its link's words (go.say) are 40 characters or fewer`);
          }
        }
      }
    }
  }
  // (D160) "How Spacelift runs your change" (Deck.spaceliftRun): planted at a story step; a lead of one or two
  // sentences (why Spacelift, first); groups, each a title and rows; one group (`steps`) the statuses a run
  // shows, each a name Spacelift gives a run (26-screens.js RUN_STATES); every row an id of its own, a name of 28
  // characters or fewer, one or two full sentences of 200 characters or fewer, lit at a story step no earlier
  // than the page; the notes the same with no name. A term's `see` and a question's `see` (predict.see) name a
  // row, lit at or before the step that links to it, so the link never opens a row not met yet
  const SR = Deck.spaceliftRun;
  if (SR) {
    const w0 = "how spacelift runs your change";
    if (!isStep(SR.at)) newError(`${w0}: "at" must be a story step; "${SR.at}" is not one`);
    if (!isWord(SR.lead) || SR.lead.length > 180 || sentences(SR.lead) > 2) newError(`${w0}: its lead is one or two sentences, 180 characters or fewer`);
    else for (const h of bannedIn(SR.lead)) newError(`${w0}: its lead contains ${sayBanned(h)}`);
    const ids = new Map();
    const runStates = (Deck.screens && Deck.screens.RUN_STATES) || ["Queued", "Ready", "Preparing", "Initializing", "Planning", "Unconfirmed", "Confirmed", "Applying", "Finished", "Discarded", "Failed", "Stopped", "Canceled", "Skipped"];
    const rowOk = (x, w, named) => {
      if (!x || typeof x.id !== "string" || !/^[a-z][a-z-]*$/.test(x.id) || ids.has(x.id)) newError(`${w}: a row needs an id of its own (lower-case words joined by "-")`);
      else ids.set(x.id, x.at);
      if (named && (!isWord(x.name) || x.name.length > 28 || /[.!?]$/.test(x.name))) newError(`${w}: a name of 28 characters or fewer, no full stop`);
      if (!x || !isWord(x.t) || x.t.length > 200 || sentences(x.t) < 1 || sentences(x.t) > 2 || !/[.!?]$/.test(x.t.trim())) newError(`${w}: its line is one or two full sentences, 200 characters or fewer`);
      for (const t of [x && x.name, x && x.t]) if (isWord(t)) { for (const h of bannedIn(t)) newError(`${w}: contains ${sayBanned(h)}`); const bad = badText(t); if (bad) newError(`${w}: contains ${bad}`); }
      if (!x || !isStep(x.at)) newError(`${w}: "at" must be a story step; "${x && x.at}" is not one`);
      else if (order.indexOf(x.at) < order.indexOf(SR.at)) newError(`${w}: lit at ${x.at}, before the page is planted (${SR.at})`);
    };
    if (!Array.isArray(SR.groups) || !SR.groups.length) newError(`${w0}: Deck.spaceliftRun.groups lists its groups of rows`);
    if ((SR.groups || []).filter((g) => g && g.steps).length !== 1) newError(`${w0}: one group (steps: true) is a run's statuses, in the order a run shows them`);
    for (const g of SR.groups || []) {
      if (!g || !isWord(g.title) || g.title.length > 40) newError(`${w0}: a group needs a title of 40 characters or fewer`);
      if (!g || !Array.isArray(g.rows) || !g.rows.length) newError(`${w0}, "${g && g.title}": a group lists its rows`);
      for (const x of (g && g.rows) || []) {
        const w = `${w0}, "${g.title}" "${x && x.name}"`;
        rowOk(x, w, true);
        if ((g.steps || g.status) && x && !runStates.includes(x.name)) newError(`${w}: a status is named as Spacelift names it (${runStates.join(", ")})`);
      }
      if (g && g.steps && Array.isArray(g.rows)) {
        const at = g.rows.map((x) => runStates.indexOf(x && x.name));
        if (at.some((k, i) => i > 0 && k <= at[i - 1])) newError(`${w0}, "${g.title}": the statuses stand in the order a run shows them (${runStates.join(", ")})`);
      }
    }
    for (const x of SR.notes || []) rowOk(x, `${w0}, a note "${quote(String((x && x.t) || ""))}"`, false);
    // the links to it: a term's see (at the term's step) and a question's see (at its step)
    for (const s of story.filter((sc) => teaches(sc) && !isStandIn(sc)))
      s.beats.forEach((b, j) => {
        const here = s.id + "." + j;
        const links = [].concat(b.term || []).filter((t) => t && t.see !== undefined).map((t) => [`term "${t.word}"`, t.see]).concat(b.predict && b.predict.see !== undefined ? [["predict.see", b.predict.see]] : []);
        for (const [what, id] of links) {
          if (!ids.has(id)) newError(`${here}: ${what}'s see "${id}" is not a row of How Spacelift runs your change (Deck.spaceliftRun)`);
          else if (order.indexOf(ids.get(id)) > order.indexOf(here)) newError(`${here}: ${what}'s see "${id}" is a row lit at ${ids.get(id)}, after this step: the link would open a row not met yet`);
        }
      });
    for (const s of story.filter((sc) => !teaches(sc)))
      s.beats.forEach((b, j) => { if ([].concat(b.term || []).some((t) => t && t.see !== undefined) || (b.predict && b.predict.see !== undefined)) newError(`${s.id}.${j}: see belongs on a main-path step`); });
  }
  // (D175) "How Terraform makes a change" (Deck.terraformModel): the Spacelift page's rules (planted at a story step; a
  // lead of one or two sentences, why first; groups, each a title and rows; every row an id of its own, a name of 28
  // characters or fewer, one or two full sentences of 200 characters or fewer, lit at a story step no earlier than the
  // page; the notes the same with no name). A row's `code` is lines of an embedded file (never retyped): its source, its
  // lines, a head of 90 characters or fewer, and its reading, each part a piece of the lines shown and one plain line
  // of 80 characters or fewer
  const TF = Deck.terraformModel;
  if (TF) {
    const w0 = "how terraform makes a change", tids = new Set();
    if (!isStep(TF.at)) newError(`${w0}: "at" must be a story step; "${TF.at}" is not one`);
    if (!isWord(TF.lead) || TF.lead.length > 180 || sentences(TF.lead) > 2) newError(`${w0}: its lead is one or two sentences, 180 characters or fewer`);
    else for (const h of bannedIn(TF.lead)) newError(`${w0}: its lead contains ${sayBanned(h)}`);
    const tfRow = (x, w, named) => {
      if (!x || typeof x.id !== "string" || !/^[a-z][a-z-]*$/.test(x.id) || tids.has(x.id)) newError(`${w}: a row needs an id of its own (lower-case words joined by "-")`);
      else tids.add(x.id);
      if (named && (!isWord(x.name) || x.name.length > 28 || /[.!?]$/.test(x.name))) newError(`${w}: a name of 28 characters or fewer, no full stop`);
      if (!x || !isWord(x.t) || x.t.length > 200 || sentences(x.t) < 1 || sentences(x.t) > 2 || !/[.!?]$/.test(x.t.trim())) newError(`${w}: its line is one or two full sentences, 200 characters or fewer`);
      for (const t of [x && x.name, x && x.t]) if (isWord(t)) { for (const h of bannedIn(t)) newError(`${w}: contains ${sayBanned(h)}`); const bad = badText(t); if (bad) newError(`${w}: contains ${bad}`); }
      if (!x || !isStep(x.at)) newError(`${w}: "at" must be a story step; "${x && x.at}" is not one`);
      else if (order.indexOf(x.at) < order.indexOf(TF.at)) newError(`${w}: lit at ${x.at}, before the page is planted (${TF.at})`);
      const c = x && x.code;
      if (c !== undefined) {
        const src = c && sources[c.source];
        if (!src) newError(`${w}: its code's source "${c && c.source}" is not an embedded file`);
        else {
          const all = src.text.split("\n");
          const ranges = (Array.isArray(c.lines) && c.lines.length === 2 && c.lines.every(Number.isInteger) ? [c.lines] : c.lines || []).map((r) => (Array.isArray(r) ? r : [r, r]));
          const shown = ranges.flatMap(([a, b]) => all.slice(a - 1, b)).join("\n");
          if (!ranges.length || ranges.some(([a, b]) => !(a >= 1 && b <= all.length && a <= b))) newError(`${w}: its code's lines ${JSON.stringify(c.lines)} are not lines of ${c.source}`);
          if (!isWord(c.head) || c.head.length > 90) newError(`${w}: its code's head says whose lines they are, 90 characters or fewer`);
          if (!Array.isArray(c.reading) || !c.reading.length) newError(`${w}: its code's reading says what each part of the lines is`);
          for (const r of c.reading || []) {
            if (!r || typeof r.find !== "string" || !shown.includes(r.find)) newError(`${w}: its reading's part "${r && r.find}" is not in the lines shown`);
            if (!r || !isWord(r.t) || r.t.length > 80) newError(`${w}: its reading of "${r && r.find}" is one plain line, 80 characters or fewer`);
            else for (const h of bannedIn(r.t)) newError(`${w}: its reading contains ${sayBanned(h)}`);
          }
        }
      }
    };
    if (!Array.isArray(TF.groups) || !TF.groups.length) newError(`${w0}: Deck.terraformModel.groups lists its groups of rows`);
    for (const g of TF.groups || []) {
      if (!g || !isWord(g.title) || g.title.length > 40) newError(`${w0}: a group needs a title of 40 characters or fewer`);
      if (!g || !Array.isArray(g.rows) || !g.rows.length) newError(`${w0}, "${g && g.title}": a group lists its rows`);
      for (const x of (g && g.rows) || []) tfRow(x, `${w0}, "${g.title}" "${x && x.name}"`, true);
    }
    for (const x of TF.notes || []) tfRow(x, `${w0}, a note "${quote(String((x && x.t) || ""))}"`, false);
  }
  // (D158) a file's own table in What's in each repo (`table`): lines of the file itself, its head and its rows
  // each a table's row ("| ... |"), each row lit at a story step no earlier than the page
  for (const r of ((Deck.repoFiles && Deck.repoFiles.repos) || []).flatMap((x) => x.rows || [])) {
    const tb = r && r.table;
    if (!tb) continue;
    const w = `what's in each repo, "${r.f}"'s table`, src = sources[tb.source];
    if (!src) { newError(`${w}: its source "${tb.source}" is not an embedded file`); continue; }
    const ln = src.text.split("\n"), shownLines = (tb.lines || []).flatMap((x) => (Array.isArray(x) ? Array.from({ length: x[1] - x[0] + 1 }, (_, k) => x[0] + k) : [x]));
    if (!Array.isArray(tb.head) || tb.head.length !== 2 || !tb.head.every(isWord)) newError(`${w}: head is the words over its two columns`);
    for (const no of (tb.rows || []).map((x) => x && x.line)) {
      if (!Number.isInteger(no) || !/^\|.*\|$/.test((ln[no - 1] || "").trim())) newError(`${w}: line ${no} of ${tb.source} is not a row of a table`);
      else if (!shownLines.includes(no)) newError(`${w}: line ${no} is not in its lines, which the build checks are on show`);
    }
    for (const x of tb.rows || []) {
      if (!x || !isStep(x.at)) newError(`${w}: a row's "at" must be a story step; "${x && x.at}" is not one`);
      else if (Deck.repoFiles && order.indexOf(x.at) < order.indexOf(Deck.repoFiles.at)) newError(`${w}: a row is lit at ${x.at}, before the page is planted (${Deck.repoFiles.at})`);
    }
  }
  const lf = Deck.linksFrom, latest = Deck.stepMovesLatest ? Deck.stepMovesLatest() : 0;
  if (lf !== undefined && !(Number.isInteger(lf) && lf >= 0 && lf <= latest)) newError(`links: Deck.linksFrom is the step moves' number when links began (0 to ${latest}); got ${lf}`);
}
// (D125) "Where is the problem?" (Deck.ladder): the layers, each a short name, one line of what goes
// wrong there and one of what a log says; the five questions; the habits, each lit at a story step.
// A step's `layer` names one of its rows; a step's `prevent` is one short sentence
if (!arg("only", "")) {
  const L = Deck.ladder;
  if (L) {
    const isStep = (id) => story.filter(teaches).some((s) => s.beats.some((_, j) => s.id + "." + j === id));
    if (!isStep(L.at)) newError(`ladder: "at" must be a story step; "${L.at}" is not one`);
    const ids = new Set();
    for (const r of L.rows || []) {
      const w = `ladder row ${r && r.name}`;
      if (!r || !r.id || !isWord(r.name) || r.name.length > 24) newError(`${w}: an id and a name of 24 characters or fewer`);
      else ids.add(r.id);
      for (const k of ["what", "log"]) {
        if (!r || !isWord(r[k]) || r[k].length > 76) newError(`${w}: ${k} is one line, 76 characters or fewer`);
        else for (const h of bannedIn(r[k])) newError(`${w}: ${k} contains ${sayBanned(h)}`);
      }
    }
    if ((L.routine || []).length !== 5) newError("ladder: the routine is five questions");
    for (const t of L.routine || []) if (!isWord(t) || t.length > 76) newError(`ladder: a routine question is one line, 76 characters or fewer: "${t}"`);
    for (const h of L.before || []) {
      if (!isStep(h.at)) newError(`ladder: a habit's "at" must be a story step; "${h.at}" is not one`);
      if (!isWord(h.t) || h.t.length > 96) newError(`ladder: a habit is one sentence, 96 characters or fewer: "${h.t}"`);
      else for (const x of bannedIn(h.t)) newError(`ladder: a habit contains ${sayBanned(x)}`);
    }
    for (const s of story) s.beats.forEach((b, j) => {
      if (b.layer != null && !ids.has(b.layer)) newError(`${s.id}.${j}: layer "${b.layer}" is not a row of Deck.ladder`);
      if (b.prevent != null) {
        if (!isWord(b.prevent) || b.prevent.length > 80) newError(`${s.id}.${j}: prevent is one sentence, 80 characters or fewer`);
        else for (const x of bannedIn(b.prevent)) newError(`${s.id}.${j}: prevent contains ${sayBanned(x)}`);
      }
    });
  }
}
// (ROUND8.md D81) the codex's tool cards: four, each with a name and exactly three short rows
if (!arg("only", "")) {
  const cards = Deck.toolCards;
  if (!Array.isArray(cards) || cards.length !== 4) newError(`tool cards: Deck.toolCards must list four cards (GitHub, Spacelift, Terraform, Databricks); it lists ${Array.isArray(cards) ? cards.length : "none"}`);
  else for (const c of cards) {
    if (!c || !c.name || !c.zone) { newError("tool cards: a card needs a name and a zone"); continue; }
    // (ROUND8.md D84) the step that lights the card: a story step, as a term's is
    if (c.at != null && !story.filter(teaches).some((s) => s.beats.some((_, i) => s.id + "." + i === c.at))) newError(`tool card ${c.name}: "at" must be a story step ("path.5"); "${c.at}" is not one`);
    // (D106) the step whose mistake lights the "Watch for" row: a story step too
    if (c.watchAt != null && !story.filter(teaches).some((s) => s.beats.some((_, i) => s.id + "." + i === c.watchAt))) newError(`tool card ${c.name}: "watchAt" must be a story step ("merge.0"); "${c.watchAt}" is not one`);
    // (D160) kindLine: what kind of tool it is, one line under its name, as short as a row
    if (c.kindLine !== undefined) {
      if (!isWord(c.kindLine) || c.kindLine.length > 70 || /[.!?]$/.test(c.kindLine)) newError(`tool card ${c.name}: its kindLine is one line, 70 characters or fewer, no full stop`);
      else for (const h of bannedIn(c.kindLine)) newError(`tool card ${c.name}: its kindLine contains ${sayBanned(h)}`);
    }
    for (const k of ["does", "never", "watch"]) {
      const t = c[k];
      if (typeof t !== "string" || !t.trim()) newError(`tool card ${c.name}: its "${k}" row is missing`);
      else {
        if (t.length > 70) newError(`tool card ${c.name}: its "${k}" row is ${t.length} characters; at most 70`);
        if (/[.!?]$/.test(t)) newError(`tool card ${c.name}: its "${k}" row ends in a full stop; a row is a line, not a sentence`);
        for (const h of bannedIn(t)) newError(`tool card ${c.name}: contains ${sayBanned(h)}`);
      }
    }
  }
}

// (ROUND8.md D83) Training: your first feature: each row an id, a short action, one plain line and
// the story step that taught it
if (!arg("only", "")) {
  const list = Deck.training;
  const stepIds = new Set(story.filter(teaches).flatMap((s) => s.beats.map((_, i) => s.id + "." + i)));
  if (!Array.isArray(list) || list.length < 6) newError(`training: Deck.training must list the real steps of a first feature (at least 6); it lists ${Array.isArray(list) ? list.length : "none"}`);
  else {
    const ids = new Set();
    list.forEach((r, i) => {
      const at = `training row ${i + 1}${r && r.id ? ` (${r.id})` : ""}`;
      if (!r || !r.id || !/^[a-z0-9-]+$/.test(r.id)) return void newError(`${at}: needs an id of small letters, digits or -`);
      if (ids.has(r.id)) newError(`${at}: its id is used twice`);
      ids.add(r.id);
      if (typeof r.do !== "string" || !r.do.trim()) newError(`${at}: its "do" line is missing`);
      else {
        if (r.do.length > 52) newError(`${at}: its "do" line is ${r.do.length} characters; at most 52`);
        if (/[.!?]$/.test(r.do)) newError(`${at}: its "do" line ends in a full stop; it is a line, not a sentence`);
      }
      if (typeof r.how !== "string" || !r.how.trim()) newError(`${at}: its "how" line is missing`);
      else {
        if (r.how.length > 120) newError(`${at}: its "how" line is ${r.how.length} characters; at most 120`);
        if ((r.how.match(/[.!?](\s|$)/g) || []).length > 2) newError(`${at}: its "how" line is two sentences at most`);
      }
      if (!stepIds.has(r.at)) newError(`${at}: "at" must be the story step that taught it ("job.3"); "${r.at}" is not one`);
      // (D107) its Test yourself question, where it has one, is a question of the bank
      if (r.test != null && !(Deck.checks && Deck.checks.byId(r.test))) newError(`${at}: its test "${r.test}" is not a check (Deck.checks.define, 05-place.js)`);
      for (const t of [r.do, r.how]) if (typeof t === "string") for (const h of bannedIn(t)) newError(`${at}: contains ${sayBanned(h)}`);
      // (D130) the rows are chapter 2's steps, done in the sandbox: Trace the change is not one of them
      if (r.trace) newError(`${at}: Trace the change is not a row to tick: it is an item of Practice (Deck.practice, D141)`);
    });
  }
  // (D130) Trace the change's own line under Training's list: what to do, one plain line, the exercise
  const tt = Deck.trainingTrace;
  if (tt !== undefined) {
    if (!tt || !tt.trace || !/^[a-z0-9-]+$/.test(tt.id || "") || (Array.isArray(list) && list.some((r) => r && r.id === tt.id))) newError("training: Deck.trainingTrace is { id, trace: true, do, how }, its id not a row's");
    else {
      if (typeof tt.do !== "string" || !tt.do.trim() || tt.do.length > 52 || /[.!?]$/.test(tt.do)) newError(`training: Deck.trainingTrace's "do" is a line of at most 52 characters, with no full stop`);
      if (typeof tt.how !== "string" || !tt.how.trim() || tt.how.length > 120 || (tt.how.match(/[.!?](\s|$)/g) || []).length > 2) newError(`training: Deck.trainingTrace's "how" is at most 120 characters, two sentences at most`);
      for (const t of [tt.do, tt.how]) if (typeof t === "string") for (const h of bannedIn(t)) newError(`training: Deck.trainingTrace contains ${sayBanned(h)}`);
    }
  }
}

// (D141) Practice (Deck.practice): its lead, and each item an id (its link "#practice/<id>", kept in this
// browser: small letters, digits and -, never two the same), a name (one name everywhere: 48 characters at
// most, no full stop), what it is for (one sentence, 120 characters at most), the story step where it opens
// (`at`), and what it opens (one of steps, trace, ticket, review, cases, each once). (D142) And what a row not open
// yet says (`when`: "Opens ...", 48 characters at most, no full stop); the items in the order they open (the
// story's), so the one just opened is the last open row; and the steps to tick off open only once the
// story has taught every one of their rows, so no "Taught in" link points ahead of the learner
if (!arg("only", "")) {
  const P = Deck.practice;
  if (P !== undefined) {
    const stepList = story.filter(teaches).flatMap((s) => s.beats.map((_, i) => s.id + "." + i));
    const stepIds = new Set(stepList);
    const sentences = (t) => (String(t).replace(/`[^`]*`/g, "x").match(/[.!?](\s|$)/g) || []).length;
    if (!P || typeof P.lead !== "string" || !P.lead.trim() || P.lead.length > 130 || sentences(P.lead) > 2) newError("practice: its lead is one or two sentences, 130 characters or fewer");
    else for (const h of bannedIn(P.lead)) newError(`practice: its lead contains ${sayBanned(h)}`);
    const items = P && Array.isArray(P.items) ? P.items : [];
    if (!items.length) newError("practice: Deck.practice.items lists what the learner can practise");
    const ids = new Set(), opens = new Set();
    for (const [i, it] of items.entries()) {
      const w = `practice item ${i + 1}${it && it.id ? ` (${it.id})` : ""}`;
      if (!it || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(it.id || "")) { newError(`${w}: needs an id of small letters, digits and -`); continue; }
      if (ids.has(it.id)) newError(`${w}: its id is used twice`);
      ids.add(it.id);
      if (typeof it.name !== "string" || !it.name.trim() || it.name.length > 48 || /[.!?]$/.test(it.name)) newError(`${w}: its name is 48 characters or fewer, with no full stop`);
      if (typeof it.why !== "string" || !it.why.trim() || it.why.length > 120 || sentences(it.why) !== 1) newError(`${w}: "why" is one sentence of 120 characters or fewer: what it is for`);
      for (const t of [it.name, it.why]) if (typeof t === "string") for (const h of bannedIn(t)) newError(`${w}: contains ${sayBanned(h)}`);
      if (!stepIds.has(it.at)) newError(`${w}: "at" must be the story step where it opens; "${it.at}" is not one`);
      if (typeof it.when !== "string" || !/^Opens \S/.test(it.when) || it.when.length > 48 || /[.!?]$/.test(it.when)) newError(`${w}: "when" says when it opens, "Opens ...", 48 characters or fewer, with no full stop`);
      else for (const h of bannedIn(it.when)) newError(`${w}: contains ${sayBanned(h)}`);
      if (!["steps", "trace", "ticket", "review", "cases"].includes(it.opens)) newError(`${w}: "opens" is one of steps, trace, ticket, review, cases`);
      else if (it.opens !== "cases" && opens.has(it.opens)) newError(`${w}: "${it.opens}" is opened by two items`);
      opens.add(it.opens);
      if (i > 0 && stepIds.has(it.at) && items[i - 1] && stepIds.has(items[i - 1].at) && stepList.indexOf(it.at) < stepList.indexOf(items[i - 1].at)) newError(`${w}: the items are listed in the order they open (the story's); it opens at ${it.at}, before the item above it (${items[i - 1].at})`);
      if (it.opens === "steps" && stepIds.has(it.at))
        for (const r of Array.isArray(Deck.training) ? Deck.training : [])
          if (r && stepIds.has(r.at) && stepList.indexOf(r.at) > stepList.indexOf(it.at)) newError(`${w}: it opens at ${it.at}, before the story teaches its row "${r.id}" (${r.at}): its "Taught in" link would point ahead`);
    }
  }
}

// (D109) Deck.stepMoves: the steps that moved when a step was added inside a stop (05-model.js
// section 6). The page brings every step name this browser kept forward by it, so a slip here would
// send a returning learner to the wrong step. Checked: the changes are numbered 1, 2, 3 ...; every
// name is "<stop>.<step>"; of the steps a stop had before a change (`was`), no two end up with one
// name; and every new name, brought to today by the changes after it, is a step of the deck
if (!arg("only", "")) {
  const list = Deck.stepMoves;
  if (list !== undefined && !Array.isArray(list)) newError("step moves: Deck.stepMoves is a list of { v, was, map }");
  else {
    const today = new Map(story.map((s) => [s.id, s.beats.length]));
    const KEY = /^([a-z][a-z0-9-]*)\.(\d+)$/;
    (list || []).forEach((m, i) => {
      const w = `step moves, change ${i + 1}`;
      if (!m || m.v !== i + 1) return void newError(`${w}: v must be ${i + 1} (the changes are numbered 1, 2, 3 ... in the order they were made, and never renumbered)`);
      if (!m.map || typeof m.map !== "object" || Array.isArray(m.map) || !Object.keys(m.map).length) return void newError(`${w}: map lists every step that moved, { "<its name before>": "<its name after>" }`);
      const was = m.was && typeof m.was === "object" && !Array.isArray(m.was) ? m.was : null;
      if (!was) newError(`${w}: was says how many steps each stop it touches had before the change ({ path: 8 })`);
      for (const [a, b] of Object.entries(m.map)) {
        const ka = KEY.exec(a);
        if (!ka || typeof b !== "string" || !KEY.test(b)) {
          newError(`${w}: "${a}": ${JSON.stringify(b)} is not a pair of step names ("path.3": "path.4")`);
          continue;
        }
        if (a === b) newError(`${w}: "${a}" is given as moved to itself; leave out a step that kept its name`);
        if (was && !Number.isInteger(was[ka[1]])) newError(`${w}: "${a}" moved, but was does not say how many steps "${ka[1]}" had`);
        else if (was && +ka[2] >= was[ka[1]]) newError(`${w}: "${a}" was not a step: "${ka[1]}" had ${was[ka[1]]} steps (0 to ${was[ka[1]] - 1})`);
        // the new name, brought to today by the changes after this one, is a step of the deck
        const now = Deck.stepKeyNow(b, m.v), kn = KEY.exec(now);
        if (!kn || !today.has(kn[1]) || +kn[2] >= today.get(kn[1])) newError(`${w}: "${a}" moved to "${b}", which is "${now}" today: not a step of the deck`);
      }
      // of the steps the stops had, no two end up with one name (a step left out of the map keeps its own)
      const names = new Set();
      for (const [id, n] of Object.entries(was || {})) {
        if (!Number.isInteger(n) || n < 1) {
          newError(`${w}: was.${id} is the number of steps that stop had before the change`);
          continue;
        }
        for (let j = 0; j < n; j++) {
          const a = id + "." + j, b = Object.prototype.hasOwnProperty.call(m.map, a) ? m.map[a] : a;
          if (names.has(b)) newError(`${w}: two steps end up named "${b}" (a step that kept its name, and one moved onto it?)`);
          names.add(b);
        }
      }
    });
  }
}

// The page makes its Terms list with Deck.termList (src/engine/05-model.js) and reports its
// problems when the deck opens. Whatever it would report must stop the build first: if the checks
// above found nothing and the page's own function still does, say what it says.
if (typeof Deck.termList === "function" && !termProblems) {
  let found = [];
  try {
    found = Deck.termList(story.filter((s) => !isStandIn(s))).problems || [];
  } catch (e) {
    found = ["Deck.termList failed: " + e.message];
  }
  for (const msg of found) newError(`terms: ${msg}`);
}

// ---- (D173) at most three new words a step (STORY.md rule 13). The owner, 2026-12-06, at the release (then job.8) of
// version 57: "Where is this coming from, they might have never seen version or know of it?" That step taught six codex
// words at once (release, version tag, backward compatible, reach, module registry, range). A step that teaches four is
// warned about unless it says, in a sentence, why each of the four is needed there (`fourWords: "<why>"`, read by a
// person; ROUND8.md D173 has path.2's and path.3's); five or more stop the build: split the step, or teach each word at
// the step where the story first needs it ----
// (D179, the opening plan 1.4 and E13) the opening (the mission and chapter 1, the stops `mission` and `path`): at most
// TWO new words a step, each said in plain words on the same screen; three or more stop the build, and fourWords is
// refused there. Elsewhere as above until chapters 2 and 3 are planned again. The steps the opening plan splits are
// listed in OPENING_SPLIT until the part that splits them lands: each is a warning while it is over the cap, and an
// entry for a step that is within it stops the build, so the list only shrinks. (D180) The steps' part emptied it:
// chapter 1 is the plan's 15 steps, each within the cap
const TWO_WORDS = new Set(["mission", "path"]);
const OPENING_SPLIT = {};
// (D182, the opening plan 1.4) a tool's name is a new word too, counted on the step whose own words (headline,
// objective, caption, narration) first name it: D180 counted path.2's Terraform and Spacelift as none, so an edit
// could have put two codex words beside them and the build said nothing. (The route bar names the three places on
// every step: the plan counts the names where a sentence first says them)
const TOOL_NAMES = ["GitHub", "Spacelift", "Terraform"];
const toolsFirst = {};
{
  const met = new Set();
  for (const s of story.filter((x) => !isStandIn(x)))
    s.beats.forEach((b, i) => {
      if (!b) return;
      const said = [b.words, b.objective, b.caption, b.note].filter((t) => typeof t === "string").join(" ");
      for (const t of TOOL_NAMES)
        if (!met.has(t) && new RegExp("\\b" + t + "\\b").test(said)) {
          met.add(t);
          (toolsFirst[`${s.id}.${i}`] = toolsFirst[`${s.id}.${i}`] || []).push(t);
        }
    });
}
if (!arg("only", "")) {
  for (const s of story.filter((x) => !isStandIn(x)))
    s.beats.forEach((b, i) => {
      if (!b) return;
      const where = `${s.id}.${i}`, codex = b.term == null ? [] : [].concat(b.term).filter((t) => t && t.word).map((t) => t.word);
      // (D182) in the opening, the tools' names a step first says count with its codex words
      const words = TWO_WORDS.has(s.id) ? codex.concat(toolsFirst[where] || []) : codex;
      if (TWO_WORDS.has(s.id)) {
        const pending = OPENING_SPLIT[where];
        if (words.length >= 3 && pending) warn("other", `${where}: teaches ${words.length} new words (${words.join(", ")}): at most two a step in the opening (D179); waiting: ${pending}`);
        else if (words.length >= 3) newError(`${where}: teaches ${words.length} new words (${words.join(", ")}): at most two a step in the opening, the mission and chapter 1, each said in plain words on the screen (D179, the opening plan 1.4). Split the step, or teach a word where the story first needs it`);
        else if (pending) newError(`${where}: OPENING_SPLIT names it, but it teaches ${words.length} new word(s), within the cap: take its entry out of the list`);
        if (b.fourWords !== undefined && !pending) newError(`${where}: fourWords is refused in the opening (the mission and chapter 1): a step there teaches at most two new words (D179)`);
        return;
      }
      if (b.fourWords !== undefined && (words.length !== 4 || typeof b.fourWords !== "string" || b.fourWords.trim().length < 20))
        newError(`${where}: fourWords is the reason a step teaches four new words, a sentence of 20 characters or more; this step teaches ${words.length}`);
      if (words.length >= 5) newError(`${where}: teaches ${words.length} new words (${words.join(", ")}): at most three a step, four with the reason in fourWords (STORY.md rule 13). Split the step, or teach each word where the story first needs it`);
      else if (words.length === 4 && b.fourWords === undefined) warn("other", `${where}: teaches four new words (${words.join(", ")}): at most three a step (STORY.md rule 13), or say in fourWords why each one is needed there`);
    });
  for (const k of Object.keys(OPENING_SPLIT)) if (!story.some((s) => s.id === k.split(".")[0] && s.beats[+k.split(".")[1]])) newError(`OPENING_SPLIT names ${k}, which is not a step: take its entry out of the list`);
}

// ---- (D152) taught before used (STORY.md rule 2) ----
// The owner, 2026-12-05, at path.4's "before the stacks run it": "How would they even know what this means
// at this point? Runs a stack?" A word the codex teaches (Deck.termList) that a main-path step's own words
// use is taught at that step or before it: its headline, objective, caption, narration, card (the mission
// card's goals too), ticket and question lines, its move's lines, its ⊕ notes, and the words its update()
// draws (labels, screen rows, heads and glosses: a string with a space in it, inside the `if (b === n)`
// block of its step). The words are found by Deck.codexFinder (05-model.js): whole, with their plural and
// verb forms (stacks, runs, ran, planned), the longest first, so "proposed run" is one word and "module
// repo" is not "module". A step lets a use stand only by naming it in
//   taughtLater: { "<the words as written>": "<why they can stand>" }
// as when the sentence itself says what the word means, or the word is plain English there ("run the
// config check"). The same for the codex: a word's meaning uses only words taught by the step that teaches
// it, or names the use in the term's own taughtLater. What the engine draws (the top line, a district's
// sign, a callout, a run's states) is read by the layout audit's rule "taught", against the same lists.
// --taught lists every use, the allowed ones too.
if (typeof Deck.codexFinder === "function" && !arg("only", "")) {
  const real = story.filter((s) => !isStandIn(s));
  const steps = Deck.stepList(real), finder = Deck.codexFinder(real);
  // the words a step's update() draws: each scene's own update(), its `if (b === n)` blocks
  const NOT_TEXT = new Set(["term", "check", "checkHard", "trace", "traceHard", "layer", "book", "lens", "taughtLater", "at", "answer", "fourWords", "askNot", "modeSwitch"]);
  const drawn = new Map(); // scene id -> Map(step -> [{ path, text }])
  for (const f of new Set(real.map((s) => s._file))) {
    const view = scanFile(join(dirOf[f], f)), mine = Deck.scenes.filter((s) => s._file === f);
    const ups = [...view.bare.matchAll(/\bupdate\s*\([^()]*\)\s*\{/g)];
    if (ups.length !== mine.length) {
      newError(`${f}: ${ups.length} update() functions for ${mine.length} stop(s); the check of words taught before use (D152) reads one a stop, in the stops' order`);
      continue;
    }
    mine.forEach((s, k) => {
      const open = ups[k].index + ups[k][0].length - 1, close = closeOf(view.bare, open);
      const blocks = [];
      for (const im of view.bare.slice(open, close).matchAll(/\bif\s*\(/g)) {
        const po = open + im.index + im[0].length - 1, pc = closeOf(view.bare, po);
        const ns = [...view.plain.slice(po, pc + 1).matchAll(/(?:(?<![\w.$])b|\bs\.beat)\s*===\s*(\d+)/g)].map((x) => +x[1]);
        let q = pc + 1;
        while (/\s/.test(view.bare[q] || "")) q++;
        if (ns.length && view.bare[q] === "{") blocks.push({ from: q, to: closeOf(view.bare, q), ns });
      }
      // what no block holds is drawn on the steps no block names (path.8, after path.7's block returns)
      const named = new Set(blocks.flatMap((x) => x.ns)), rest = s.beats.map((_, i) => i).filter((i) => !named.has(i));
      const byStep = new Map();
      for (const str of view.strings) {
        if (str.at < open || str.at > close || !/\s/.test(str.text.trim()) || !/\p{L}{2}/u.test(str.text)) continue;
        const inner = blocks.filter((x) => str.at > x.from && str.at < x.to).sort((a, b) => a.to - a.from - (b.to - b.from))[0];
        const at = inner ? Math.min(...inner.ns) : rest.length ? rest[0] : 0;
        if (!byStep.has(at)) byStep.set(at, []);
        byStep.get(at).push({ path: `${relOf(f)} line ${str.line}`, text: str.text });
      }
      drawn.set(s.id, byStep);
    });
  }
  // the goals' lines a card shows (05-place.js, Deck.goals): the mission card each chapter's title (D179, its
  // journey: 30-ui.js chapterTitle), the final card each goal's lesson (a chapter's card shows neither: 30-ui.js)
  const goalLines = (st) => {
    const c = st.def.card, out = [];
    if (!c || !Deck.goalList) return out;
    for (const g of Deck.goalList(real).goals) {
      const at = g.card && real.find((x) => x.id === g.card.scene), title = at && at.beats[g.card.beat] && at.beats[g.card.beat].card ? at.beats[g.card.beat].card.title : "";
      if (c.kind === "mission") out.push({ path: `the mission card's chapter ${g.n}`, text: title || g.long || "" });
      else if (c.kind === "final") out.push({ path: `the final card's goal ${g.n} lesson`, text: g.learned || "" });
    }
    return out;
  };
  const shown = (st) => {
    const out = [];
    const collect = (v, path, depth) => {
      if (depth > 8) return;
      if (typeof v === "string") out.push({ path, text: v });
      else if (Array.isArray(v)) v.forEach((x, i) => collect(x, `${path}[${i}]`, depth + 1));
      else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (!NOT_WORDS.has(k) && !NOT_TEXT.has(k) && typeof x !== "function") collect(x, path ? `${path}.${k}` : k, depth + 1);
    };
    collect(st.def, "", 0);
    return out.concat(goalLines(st), (drawn.get(st.scene) || new Map()).get(st.beat) || []);
  };
  // a step's (or a term's) taughtLater: each entry's words hold a codex word taught after it, and say why
  const allowsOf = (where, o, i) => {
    if (o.taughtLater === undefined) return [];
    if (!o.taughtLater || typeof o.taughtLater !== "object" || Array.isArray(o.taughtLater)) return void newError(`${where}: taughtLater is { "<the words as written>": "<why they can stand>" }`), [];
    const out = Deck.taughtLater(o);
    for (const a of out) {
      if (typeof a.why !== "string" || a.why.trim().length < 20) newError(`${where}: taughtLater "${a.says}" needs its reason, a sentence (at least 20 characters)`);
      if (/`|\*\*/.test(a.says)) newError(`${where}: taughtLater "${a.says}": the words as the page shows them, with no backticks or ** (the layout audit reads the drawn page)`);
      if (!finder.find(a.says).some((h) => h.index > i)) newError(`${where}: taughtLater "${a.says}" holds no codex word taught after this step, so it lets nothing stand: take it out`);
    }
    return out;
  };
  const report = [];
  const judge = (where, i, texts, allows) => {
    for (const { path, text } of texts)
      for (const h of finder.find(text)) {
        if (h.index <= i) continue;
        const ok = Deck.allowedBy(h, text, allows);
        report.push(`${ok ? "allowed " : "UNTAUGHT"}  ${where}  ${path}: "${h.found}" (the codex word "${h.word}", taught at ${h.at})${ok ? ` · ${ok.why}` : ""}: "${quote(text)}"`);
        if (!ok) newError(`${where}: ${path} uses "${h.found}", the codex word "${h.word}" taught at ${h.at}, after this step: "${quote(text)}". Say it in words taught by now, teach it at the step that first needs it, or move the sentence (STORY.md rule 2); where the sentence itself says what it means, name its words in the step's taughtLater with why (D152)`);
      }
  };
  for (const st of steps) {
    const where = `${st.scene}.${st.beat}`;
    if (!teaches(st)) {
      if (st.def.taughtLater !== undefined) newError(`${where}: taughtLater is for a main-path step; Go deeper comes after the whole codex`);
      continue;
    }
    judge(where, st.index, shown(st), allowsOf(where, st.def, st.index));
  }
  // (D154) a word with nothing named after it ("its values two more.", "makes one more.") in any step's own
  // words, Go deeper's too: the same refusal as after a tap (vagueIn). A question's texts and a move's clue
  // are refused where they are checked already, so they are not read twice here
  for (const st of steps)
    for (const { path, text } of shown(st)) {
      if (/^(?:predict|doit\.clue)\b/.test(path)) continue;
      for (const p of vagueIn(text)) newError(`${st.scene}.${st.beat}: ${path} has ${p} (D154: every step's sentences say what they count)`);
    }
  // (D177) a codex word's meaning wedged into a sentence (STORY.md rule 7; the owner, 2026-12-06, at C1.9's "state,
  // Terraform's record of what it made, lists it": "the wording here is weird"). What the build can tell without a
  // false alarm: a codex word, then a comma or a bracket, then the opening words of that word's own codex meaning
  // ("state, Terraform's record ...", "state (Terraform's record ..."); and the same turned round, the meaning's
  // opening words and then the word alone between two commas ("Terraform's record of what it made, state, lists it").
  // Refused in every step's words (what its update() draws too), every codex meaning and page, and every question.
  // Say the plain words with the term after them ("Terraform's record of what it made, called state, still lists
  // it"), or give the meaning a sentence of its own. A list ("the module, the provider, Databricks") is never refused:
  // nothing after its commas opens a meaning. Other shapes of the rule (a name between commas after plain words, as in
  // "A tool, Terraform, makes") are read by a person: the build cannot tell them from a list
  const wordsOf = (t) => String(t).toLowerCase().replace(/`/g, "").match(/[\p{L}\p{N}][\p{L}\p{N}'\u2019_.-]*/gu) || [];
  const opening = new Map(Deck.termList(real).list.map((t) => [t.word, wordsOf(t.means).slice(0, 3).join(" ")]));
  const wedgeIn = (text) => {
    const hits = [], str = String(text == null ? "" : text);
    for (const h of finder.find(str)) {
      const open = opening.get(h.word);
      if (!open || open.split(" ").length < 3) continue;
      const after = /^\s*(?:,|\()\s*/.exec(str.slice(h.to));
      if (after && wordsOf(str.slice(h.to + after[0].length)).slice(0, 3).join(" ") === open)
        hits.push(`"${h.found}" with its meaning wedged in after it ("…${str.slice(Math.max(0, h.from - 12), h.to + after[0].length + 30).trim()}…")`);
      // turned round: ", state," straight after the plain words that open its meaning
      else if (/,\s*$/.test(str.slice(0, h.from)) && /^\s*,/.test(str.slice(h.to)) && wordsOf(str.slice(Math.max(0, h.from - 90), h.from)).join(" ").includes(open))
        hits.push(`"${h.found}" wedged between commas after the words that say what it is ("…${str.slice(Math.max(0, h.from - 40), h.to + 12).trim()}…")`);
    }
    return hits;
  };
  const WEDGE_FIX = `: say the plain words with the term after them ("Terraform's record of what it made, called state, still lists it"), or give the meaning a sentence of its own (STORY.md rule 7, D177)`;
  for (const st of steps) for (const { path, text } of shown(st)) for (const w of wedgeIn(text)) newError(`${st.scene}.${st.beat}: ${path} has ${w}${WEDGE_FIX}`);
  for (const c of (Deck.checks && Deck.checks.list) || [])
    for (const [k, v] of Object.entries({ lead: c.lead, q: c.q, options: c.spot ? [] : c.options, sub: c.sub, why: c.why, clue: c.clue, wrong: c.wrong, results: c.results }))
      for (const t of [].concat(v || [])) if (typeof t === "string") for (const w of wedgeIn(t)) newError(`check ${c.id}: its ${k} has ${w}${WEDGE_FIX}`);
  // each codex meaning, against the step that teaches it (a word taught on the same step is taught)
  for (const st of steps)
    for (const t of [].concat(st.def.term || [])) {
      if (!t || typeof t.means !== "string") continue;
      const where = `${st.scene}.${st.beat} term "${t.word}"`;
      judge(where, st.index, [{ path: "its meaning", text: t.means }], allowsOf(where, t, st.index));
      for (const w of wedgeIn(t.means)) newError(`${where}: its meaning has ${w}${WEDGE_FIX}`); // (D177)
    }
  // the codex's pages (05-place.js): each line against the step that lights it, its own `at` (or `<key>At`
  // for one key, as a tool card's `watchAt`) or its page's (a row not met yet shows no words of its own);
  // a page or a row lets a use stand by its own taughtLater
  // (D153) and the lines a page draws outside its rows, each against the step it first shows on: the safety
  // net's note (its own step), Training's line under the checklist (the checklist's), and Your roles (the
  // first step whose card asks a question with a role, as the page's rolesAt() finds it)
  const rolesAt = Deck.rolesAt;
  const PAGES = { "look it up": Deck.lookItUp, "check how your team does it": Deck.teamCheck, "checklist for a change": Deck.checklist, "tool cards": Deck.toolCards, "the safety net": Deck.safetyNet, "how it connects": Deck.repoMap, "what's in each repo": Deck.repoFiles, "how terraform makes a change": Deck.terraformModel, "how spacelift runs your change": Deck.spaceliftRun, "reading a plan's symbols": Deck.planSymbols, "a good change": Deck.goodChange, "where is the problem?": Deck.ladder,
    "the safety net's note": Deck.safetyNetNote && { at: Deck.safetyNetNoteAt, t: Deck.safetyNetNote },
    "your first real ticket": Deck.firstTicket && { at: "end.0", t: [Deck.firstTicket.title, ...Deck.firstTicket.rows, Deck.firstTicket.note].join(" ") },
    "the checklist's last line": Deck.checklistAfter && Deck.checklist && { at: Deck.checklist.at, t: Deck.checklistAfter },
    "training's last line": Deck.trainingAfter && { at: "merge.2", t: Deck.trainingAfter },
    "your roles": Array.isArray(Deck.roles) && { at: rolesAt, lead: Deck.rolesLead, rows: Deck.roles.map((r) => ({ name: r.name, cat: r.cat })) } };
  // (D156) f: a file's name, std: names a line calls standard (a name is not a word to teach)
  const PAGE_NOT = new Set(["at", "id", "test", "link", "layer", "replay", "kind", "key", "to", "icon", "mark", "steps", "zone", "taughtLater", "f", "d", "std", "source", "lines", "find"]); // (D175) a code part: its file, its lines, the piece of them a reading names
  const stepIndex = (at) => (typeof at === "string" ? steps.findIndex((x) => x.scene + "." + x.beat === at) : -1);
  for (const [name, page] of Object.entries(PAGES)) {
    if (!page) continue;
    const walkPage = (v, path, at, allows, depth) => {
      if (depth > 8 || v == null) return;
      if (typeof v === "string") {
        if (stepIndex(at) >= 0) judge(`codex: ${name}`, stepIndex(at), [{ path: `${path} (lit at ${at})`, text: v }], allows);
        for (const w of wedgeIn(v)) newError(`codex: ${name}: ${path} has ${w}${WEDGE_FIX}`); // (D177)
        return;
      }
      if (Array.isArray(v)) return v.forEach((x, k) => walkPage(x, `${path}[${k}]`, at, allows, depth + 1));
      if (typeof v === "object") {
        const own = typeof v.at === "string" ? v.at : at;
        const mine = v.taughtLater !== undefined ? allows.concat(allowsOf(`codex: ${name} ${path || "page"}`, v, stepIndex(own))) : allows;
        for (const [k, x] of Object.entries(v))
          if (!PAGE_NOT.has(k) && !/At$/.test(k) && typeof x !== "function") walkPage(x, path ? `${path}.${k}` : k, typeof v[k + "At"] === "string" ? v[k + "At"] : own, mine, depth + 1);
      }
    };
    walkPage(page, "", null, [], 0);
  }
  // (report only, with --taught) the questions on a card, against the step whose card asks them
  const asked = [];
  if (flag("taught") && Deck.checks && Deck.checks.byId)
    for (const st of steps) {
      if (!teaches(st)) continue;
      for (const id of [].concat(st.def.check || [], st.def.checkHard || [], st.def.trace || [], st.def.traceHard || [])) {
        const c = Deck.checks.byId(id);
        if (!c) continue;
        for (const [k, v] of Object.entries({ lead: c.lead, q: c.q, options: c.options, sub: c.sub, ctx: c.ctx, why: c.why, clue: c.clue, wrong: c.wrong, results: c.results }))
          for (const t of [].concat(v || [])) if (typeof t === "string") for (const h of finder.find(t)) if (h.index > st.index) asked.push(`question ${id} on ${st.scene}.${st.beat}  ${k}: "${h.found}" (the codex word "${h.word}", taught at ${h.at}): "${quote(t)}"`);
      }
    }
  if (flag("taught")) {
    for (const a of asked) report.push("question " + a.slice(9));
    console.log(`taught before used (D152): ${report.length} use(s) of a codex word before the step that teaches it, ${report.filter((r) => r.startsWith("allowed")).length} of them allowed`);
    for (const r of report) console.log("  " + r);
  }
}

// one overview (ROUND8.md D16, sized by D18.3): about 34 steps, never more than 36. Only said for the whole deck.
// (D60) The cap counts the story the viewer must walk; an optional stop (Go deeper) has its own cap of 8.
if (!arg("only", "")) {
  const count = (list) => list.filter((s) => !isStandIn(s)).reduce((n, s) => n + s.beats.length, 0);
  const steps = count(story.filter((s) => !s.optional)), extra = count(story.filter((s) => !teaches(s))), next = count(story.filter((s) => s.level === "next"));
  if (steps > 36) warn("other", `the deck has ${steps} story steps; one overview is about 34 and never more than 36 (ROUND8.md D16 and D18)`);
  if (next > 18) warn("other", `the next level has ${next} steps; at most 18`);
  if (extra > 8) warn("other", `the optional stops have ${extra} steps; at most 8 (ROUND8.md D60)`);
}

// ---- 3e. report: the warnings, then the errors, then one line with the counts ----
// (D162) first, the count of new cases on each card (said, whatever else the build finds)
if (levelReport) console.log(levelReport);
for (const w of warnings) console.log("warning: " + w.msg);
for (const e of errors) console.error("ERROR: " + e);
{
  const count = (k) => warnings.filter((w) => w.kind === k).length;
  const kinds = ["note", "option", "headline", "caption"];
  // "engine" warnings are about files in src/engine/ (their owners'), not about a scene
  const rest = warnings.length - kinds.reduce((n, k) => n + count(k), 0) - count("legacy") - count("engine");
  const line =
    `checks: ${errors.length} error(s), ${warnings.length} warning(s) (${kinds.map((k) => k + " " + count(k)).join(", ")}, other ${rest}` +
    (count("engine") ? `, engine files ${count("engine")}` : "") +
    (legacyOk ? `, Round 8 rules broken ${downgraded}: listed as warnings because of --legacy-ok` : "") +
    ")";
  if (errors.length) console.error("\n" + line);
  else console.log(line);
}
if (errors.length) {
  console.error(`${errors.length} problem(s). Nothing was written.`);
  process.exit(1);
}
detail.sort((a, b) => stationOf[a.station] - stationOf[b.station]);
const order = story.concat(detail);
console.log(`checked ${story.length} story scene(s) and ${detail.length} detail scene(s), ${order.reduce((n, s) => n + s.beats.length, 0)} steps`);
if (checkOnly) process.exit(0);

// ---- 4. write the page ----
const safe = (s) => s.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "<\\!--");
// What the page gets of a source: text (a capture's line 1 is empty), display (a file's path inside
// its repo), and for Round 8 sources: title and short (a file's title, and a shorter one for a
// narrow screen), tag ("sample output"), cmd (the command a capture's header names), range (a
// capture's first and last line of output).
// Every Round 8 source is embedded, used by a panel or not, so any scene can read
// Deck.sources[key]. A Round 7 source is embedded only when a panel shows it.
const embedded = {};
for (const k of Object.keys(sources).sort()) {
  const src = sources[k];
  if (!src.r8 && !used.has(k)) continue;
  const rec = { text: src.text, display: src.display };
  for (const f of ["title", "short", "tag", "cmd", "range"]) if (src[f] !== undefined) rec[f] = src[f];
  embedded[k] = rec;
}
// Thumbnails for the cards of "Review a chapter": thumbs/<scene id>.jpg, made by tools/thumbs.mjs (they show the
// default words; a scene's hash is of its file as written, so the words never change a match). Only a picture
// whose scene is in this build is embedded. When thumbs/thumbs.json is there (thumbs.mjs writes
// it), a picture made from another scene file or another number of steps is left out: an old
// picture under a reused id must not show.
const hashOf = (s) => (s._file === "(stand-in)" ? "" : createHash("sha1").update(rawRead(join(dirOf[s._file], s._file))).digest("hex").slice(0, 12));
const thumbs = {};
const thumbDir = join(here, "thumbs");
const thumbNotes = { noScene: 0, other: [], older: [], byIdOnly: false };
if (existsSync(thumbDir)) {
  let index = null;
  try {
    if (existsSync(join(thumbDir, "thumbs.json"))) index = JSON.parse(rawRead(join(thumbDir, "thumbs.json"))).scenes || {};
  } catch (e) {
    console.log("note: thumbs/thumbs.json could not be read (" + e.message + "); thumbnails are matched by scene id only");
  }
  const byId = new Map(order.map((s) => [s.id, s]));
  for (const f of readdirSync(thumbDir).sort()) {
    if (!f.endsWith(".jpg")) continue;
    const id = basename(f, ".jpg"), s = byId.get(id);
    if (!s) {
      thumbNotes.noScene++;
      continue;
    }
    if (index) {
      const rec = index[id];
      if (!rec || rec.file !== s._file || rec.beats !== s.beats.length) {
        thumbNotes.other.push(id);
        continue;
      }
      if (rec.hash && rec.hash !== hashOf(s)) thumbNotes.older.push(id);
    }
    thumbs[id] = "data:image/jpeg;base64," + readFileSync(join(thumbDir, f)).toString("base64");
  }
  thumbNotes.byIdOnly = !index && Object.keys(thumbs).length > 0;
}

const vendor = readdirSync(join(here, "vendor")).find((f) => /^three-.*\.iife\.min\.js$/.test(f));
if (!vendor) fatal("vendor/three-*.iife.min.js is missing: three.js, pinned in vendor/three.version (where the deck is authored, tools/vendor-three.mjs vendors it)");
// three.js's generateUUID must take its ids from crypto, not Math.random() (tools/vendor-three.mjs
// patches it), so code scanning finds no insecure randomness in the page
if (!readFileSync(join(here, "vendor", vendor), "utf8").includes("crypto.getRandomValues(new Uint32Array(4))")) fatal(`vendor/${vendor}: generateUUID is not patched to use crypto.getRandomValues (tools/vendor-three.mjs does it)`);
const js =
  "window.Deck = window.Deck || {};\n" +
  "/* ---- build.mjs: Deck.source, Deck.lines ---- */\nwindow.Deck.source = " + pageSource.toString() + ";\nwindow.Deck.lines = " + pageLines.toString() + ";\n" +
  early.map((f) => wrap(engineDir, f)).join("") +
  stubs.map((code) => `(function (Deck, THREE) {\n${code}\n})(window.Deck, window.THREE);\n`).join("") +
  sceneFiles.map((f) => wrap(dirOf[f], f)).join("") +
  late.map((f) => wrap(engineDir, f)).join("");
// Daily Drill's own drawing code for the guide, embedded unchanged and exposed as window.__DD.
// The four functions the guide calls must be there: the wrapped code is run once here to see.
const ddDir = join(here, LAYOUT.ddDir);
const hasDD = existsSync(join(ddDir, "horizon.js")) && existsSync(join(ddDir, "horizon.css"));
if (!hasDD && LAYOUT.needDD) fatal(`${posix(relative(here, ddDir))}/horizon.js and horizon.css are missing: the guide is drawn with them`);
const DD_NAMES = ["hzSorcerer", "hzFace", "hzDriftStack", "hzSpirit"];
// The course also has banner interactions and saved state. The standalone
// deck needs only the self-contained drawing functions and their constants.
function guideSource() {
  const source = rawRead(join(ddDir, "horizon.js"));
  const sections = [...source.matchAll(/^\/\/ BEGIN deck drawing\r?\n([\s\S]*?)^\/\/ END deck drawing\r?$/gm)];
  if (!sections.length) fatal("horizon.js is missing its deck drawing sections");
  return sections.map(match => match[1]).join("\n");
}
const ddWrapped = hasDD ? "(function(){\n" + guideSource() + "\nreturn {" + DD_NAMES.map((n) => n + ":" + n).join(",") + "};})()" : "";
if (hasDD) {
  let got = null, why = "";
  try {
    got = new vm.Script(ddWrapped, { filename: join(ddDir, "horizon.js") }).runInContext(vm.createContext({ Math, console: { log() {}, warn() {}, error() {} } }));
  } catch (e) {
    why = e.message;
  }
  const missing = got ? DD_NAMES.filter((n) => typeof got[n] !== "function") : DD_NAMES;
  if (missing.length) fatal(`${posix(relative(here, ddDir))}/horizon.js: ${why ? "running it failed (" + why + ")" : "no function " + missing.join(", ")}. The guide calls ${DD_NAMES.join(", ")}`);
}
const ddJs = hasDD ? "window.__DD=" + ddWrapped + ";window.__DD_CSS=" + JSON.stringify(rawRead(join(ddDir, "horizon.css"))) + ";" : "";
const data = ddJs + "window.__DECK_SOURCES=" + JSON.stringify(embedded).replace(/\u2028|\u2029/g, " ") + ";window.__DECK_THUMBS=" + JSON.stringify(thumbs) + ";";

// Every question a learner can answer, for the server that saves the answers and the thumbs (src/drill/server/
// deck_feedback.py reads this block; 35-feedback.js reads the ids). The words a report shows come from here, so they
// are plain: no code marks. chapter: the one the question is about (0: the end of the deck, or an optional stop)
const plainWords = (t) => String(t).replace(/`/g, "").replace(/\*\*/g, "");
function questionList() {
  const steps = Deck.stepList(story), gl = Deck.goalList(story), out = [], seen = new Set();
  const chapterOf = (i) => gl.goals.filter((g) => g.card && g.card.index <= i && g.reached && i <= g.reached.index).map((g) => g.n).pop() || 0;
  // changes with the question's words, its choices or its right answer: from then on it is a new question to the reports
  const codeOf = (q) => createHash("sha256").update(JSON.stringify([q.q, q.options, q.answer])).digest("hex").slice(0, 8);
  const add = (id, q, chapter, step, scored) => {
    if (seen.has(id) || !Array.isArray(q.options) || !Number.isInteger(q.answer)) return;
    seen.add(id);
    out.push(Object.assign({ id, q: plainWords(q.q), options: q.options.map(plainWords), answer: q.answer, chapter, step }, { code: codeOf(q) }, scored ? {} : { scored: false }));
  };
  steps.forEach((st, i) => {
    const b = st.def, where = st.scene + "." + st.beat;
    const chapter = b.lookBack === true && b.card ? b.card.goal - 1 : chapterOf(i);
    if (b.predict) add(where, b.predict, chapter, where, !Array.isArray(b.predict.whatIf));
    for (const k of ["check", "checkHard", "trace", "traceHard"])
      for (const id of [].concat(b[k] || [])) {
        const c = Deck.checks.byId(id);
        if (c && !c.kind) add(id, c, chapter, where, true);
      }
  });
  for (const item of Deck.practice?.items || []) {
    for (const id of item.cases || []) add(id, Deck.checks.byId(id), 0, item.at, true);
  }
  return { chapters: gl.goals.map((g) => plainWords((g.card && steps[g.card.index].def.card.title) || g.long)), questions: out };
}

let page = read(join(here, "src/page.html"));
const put = (marker, value) => {
  if (!page.includes(marker)) throw new Error("page.html is missing " + marker);
  page = page.replace(marker, () => value);
};
put("/*__CSS__*/", ["style.css", "friday.css", "first-train.css", "night-watch.css"].map(file => read(join(here, "src", file))).join("\n"));
put("<!--__THREE__-->", "<script>" + safe(rawRead(join(here, "vendor", vendor))) + "</script>");
put("/*__DATA__*/", safe(data));
put("/*__QUESTIONS__*/", JSON.stringify(questionList()).replace(/</g, "\\u003c"));
put("/*__JS__*/", safe(js));
if (LEFT_RE.test(page)) fatal(`the page still holds a token (${LEFT_RE.exec(page)[0]}): every word token must be one of words.json's keys, in a file build.mjs reads`);
for (const k of WORD_KEYS) if (!tokensSeen.has(k)) console.log(`warning: word "${k}" is in words.json, but no source uses its token (__DECK_${tokenName(k)}__)`);
if (overlay) console.log(`words: ${Object.keys(JSON.parse(rawRead(resolve(overlay)))).length} of ${WORD_KEYS.length} from ${posix(relative(process.cwd(), resolve(overlay)))}, the rest from words.json`);

// ---- 5. what leaves the build: nothing real in the page ----
// (a) shapes that are real whoever you are, over the whole page (three.js and the engine too).
// The same rules as Daily Drill's scrub (src/drill/scrub.py, GENERIC), with the deck's made-up ids.
const FAKE_WORKSPACE_IDS = ["1234567890123456", "1000000000000000"];
const PLACEHOLDER_DOMAINS = ["example.com", "example.org", "example.net", "corp.com", "corp.io", "shop.com", "onlineshop.com"];
const PLACEHOLDER_ORGS = ["example", "your-org", "yourorg", "org", "contoso", "acme", "fictional", "myorg", "my-org", "company"];
const GENERIC = [
  // (the host is checked with startsWith, not in the regex: a host in a regex reads to CodeQL as URL validation)
  ["an Azure Databricks workspace address", /adb-(\d{10,})\.\d+\./g, (m, t) => t.startsWith("azuredatabricks.net", m.index + m[0].length) && !FAKE_WORKSPACE_IDS.includes(m[1]) && new Set(m[1]).size > 1],
  ["a 32-character application id", /\b[0-9a-f]{32}\b/g, () => true],
  [
    "an email address at a company",
    /[A-Za-z0-9._%+-]+@((?:[A-Za-z0-9-]+\.)+[A-Za-z]{2,})\b/g,
    (m, t) => {
      const domain = m[1].toLowerCase();
      // an escaped line break in JSON before a decorator ("\n@") is not an address
      const escapedBreak = ["\\n", "\\t", "\\r"].includes(t.slice(m.index - 1, m.index + 1)) && t[m.index + 1] === "@";
      return !PLACEHOLDER_DOMAINS.includes(domain) && !domain.endsWith(".windows.net") && !escapedBreak;
    },
  ],
  ["a Databricks personal access token", /\bdapi[0-9a-f]{32}\b/g, () => true],
  ["a Databricks workspace address", /\b(dbc-[0-9a-f]{8}-[0-9a-f]{4})\.(cloud|gcp)\./g, (m, t) => t.startsWith("databricks.com", m.index + m[0].length)],
  // the example's subscription is all zeros but its last two characters
  ["an Azure resource id with a subscription", /\/subscriptions\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\b/g, (m) => !/^0{8}-0{4}-0{4}-0{4}-0{10}[0-9a-f]{2}$/.test(m[1])],
  ["an organisation's address at a SaaS provider", /\b([a-z0-9-]+)\.(?:atlassian\.net|app\.spacelift\.io)\b|\bdev\.azure\.com\/([A-Za-z0-9_-]+)/g, (m) => !PLACEHOLDER_ORGS.includes((m[1] || m[2]).toLowerCase())],
];
const leaks = [];
for (const [what, re, keep] of GENERIC) {
  const n = [...page.matchAll(re)].filter((m) => keep(m, page)).length;
  if (n) leaks.push(`the page has ${n} thing(s) that look like ${what}`);
}
// (b) what a viewer reads (the sources a panel shows, the scenes' words, the strings in the code,
// the page's own HTML), never three.js or the engine's numbers: the build's own rules (section 1d)
{
  const viewer = [];
  for (const [k, rec] of Object.entries(embedded)) for (const f of ["text", "title", "short", "tag", "cmd", "display"]) if (typeof rec[f] === "string") viewer.push([`source ${k} (${f})`, rec[f]]);
  for (const s of order) for (const { path, text } of stringsOf(s, "", [])) viewer.push([`${s._file} [${s.id}] ${sayPath(path)}`, text]);
  for (const f of engine) for (const str of scanFile(join(engineDir, f)).strings) viewer.push([`src/engine/${f} line ${str.line}`, str.text]);
  for (const f of sceneFiles) for (const str of scanFile(join(dirOf[f], f)).strings) viewer.push([`${relOf(f)} line ${str.line}`, str.text]);
  viewer.push(["src/page.html", read(join(here, "src/page.html"))]);
  for (const [where, text] of viewer) for (const f of looksReal(text)) leaks.push(`${where}: ${f}`);
}
// (c) your own denylist (Daily Drill's: words only real for you, one per line, "re:" starts a
// pattern), over the whole page, unless the words came from --words: an overlay is where those
// names belong. The file never lives in a repository; without it only (a) and (b) run.
const denyFile = process.env.DRILL_DENYLIST_FILE || join(homedir(), ".config/daily-drill/denylist.txt");
if (!overlay && existsSync(denyFile)) {
  let n = 0, rules = 0;
  for (const raw of rawRead(denyFile).split(/\r?\n/)) {
    n++;
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    rules++;
    let re;
    try {
      re = new RegExp(line.startsWith("re:") ? line.slice(3).trim() : line.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    } catch (e) {
      leaks.push(`denylist line ${n} is not a pattern this build can read (${e.message})`);
      continue;
    }
    if (re.test(page)) leaks.push(`the page matches denylist line ${n}`);
  }
  console.log(`leaks: the generic shapes, the viewer's words and your denylist (${rules} line(s)) checked`);
} else console.log(`leaks: the generic shapes and the viewer's words checked${overlay ? " (no denylist with --words)" : " (no denylist file here)"}`);
if (leaks.length) {
  for (const l of leaks) console.error("ERROR: " + l);
  fatal(`${leaks.length} thing(s) in the page look real. Nothing was written.`);
}

const pageFile = LAYOUT.single ? outPath : join(outPath, "deck.html");
const shown = posix(relative(process.cwd(), pageFile));
if (verifyOnly) {
  const have = existsSync(pageFile) ? rawRead(pageFile) : null;
  if (have === page) {
    console.log(`verify: ${shown} is what this build makes (${Math.round(page.length / 1024)} KB)`);
    process.exit(0);
  }
  console.error(`ERROR: verify: ${shown} ${have === null ? "is missing" : "is not what this build makes"}. Build it again (node ${posix(relative(process.cwd(), fileURLToPath(import.meta.url))) || "build.mjs"}${overlay ? " --words " + overlay : ""}${arg("out", "") ? " --out " + arg("out", "") : ""}) and commit the result.`);
  process.exit(1);
}
// Daily Drill reads every folder a content pack setting names as a pack: a page written into a
// content-packs/<pack>/ folder that has no pack.yaml would make a folder the app can't start with
{
  const segs = posix(pageFile).split("/"), at = segs.lastIndexOf("content-packs");
  if (at >= 0 && at + 2 < segs.length) {
    const packDir = segs.slice(0, at + 2).join("/");
    if (!existsSync(join(packDir, "pack.yaml"))) fatal(`--out ${arg("out", "")}: ${packDir} has no pack.yaml. The deck goes only into a pack that already exists (the app would stop at start-up on a pack folder without one). Nothing was written.`);
  }
}
mkdirSync(dirname(pageFile), { recursive: true });
writeFileSync(pageFile, page);
if (!LAYOUT.single) {
  // The published page is wrapped by the host. This copy adds the same wrapper so it opens from disk.
  const local =
    '<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">' +
    "<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style></head><body>\n" +
    page +
    "\n</body></html>\n";
  writeFileSync(join(outPath, "deck.local.html"), local);
  // The manifest is what the tools read: the scenes in deck order. `file` and `hash` let
  // tools/thumbs.mjs record which version of a scene a thumbnail was made from; `partial` says
  // the deck was built with --only (so a tool must not treat a missing scene as gone); `terms` is
  // every step's `term`, for a tool that wants the Terms list without opening the page.
  writeFileSync(
    join(outPath, "manifest.json"),
    JSON.stringify(
      {
        partial: !!arg("only", ""),
        scenes: order.map((s) => ({ id: s.id, act: s.act, station: s.station, title: s.title, beats: s.beats.length, file: s._file, hash: hashOf(s) })),
        // every term the deck teaches, in the order the steps were checked: { word, means, at: "<scene id>.<step>" }
        terms: [...taught.values()].map((t) => ({ word: t.word, means: t.means, at: t.at })),
        // (D179) the opening (its stops) and its steps still waiting to be split: the audit holds the opening to the
        // plan's phone rules now, and these steps to them once they are split (OPENING_SPLIT)
        opening: { stops: [...TWO_WORDS], split: Object.keys(OPENING_SPLIT) },
      },
      null,
      2
    )
  );
}
const r8Count = Object.keys(embedded).filter((k) => sources[k].r8).length;
console.log(
  `wrote ${shown} (${Math.round(page.length / 1024)} KB), ${Object.keys(embedded).length} embedded source(s) (${r8Count} Round 8${useLegacy ? `, ${Object.keys(embedded).length - r8Count} Round 7` : ""}), ${Object.keys(thumbs).length} thumbnail(s)`
);
const THUMBS_HOW = "Thumbnails are made by tools/thumbs.mjs where the deck is authored";
if (thumbNotes.byIdOnly) console.log(`note: thumbs/thumbs.json is missing, so thumbnails are matched by scene id only: a scene that reuses an old id shows the old picture. ${THUMBS_HOW}`);
if (thumbNotes.other.length) console.log(`note: ${thumbNotes.other.length} thumbnail(s) left out, made from another version of their scene (${thumbNotes.other.slice(0, 8).join(", ")}${thumbNotes.other.length > 8 ? ", ..." : ""}). ${THUMBS_HOW}`);
if (thumbNotes.older.length) console.log(`note: ${thumbNotes.older.length} thumbnail(s) are older than their scene file (${thumbNotes.older.slice(0, 8).join(", ")}${thumbNotes.older.length > 8 ? ", ..." : ""}). ${THUMBS_HOW}`);
