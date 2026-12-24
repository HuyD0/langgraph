// 33-check.js: "Check yourself" and the final check (ROUND8.md D47; ROUND8-INTERACTION 5.5).
//
// A step carries its checks by id (Deck.checks, 05-model.js): check: ["C1.1", "C1.2"]. They are
// drawn as one block, one question at a time:
//   - on a chapter card (job.0): inside the card's sheet, under the Done row;
//   - on a story step (job.14, rename.2; Go deeper's deep.7): its own bottom sheet, once the step's
//     picture has played (S.p 1);
//   - on the final card (end.0): the final questions, in place of the goals' rows, which come once
//     the block is done or skipped, with "Steps worth another look" under them (never a count: D107).
// Never blocking: Skip, Next, Go on or a swipe at any moment goes on, and what was not answered
// stays blank (never marked wrong). After a pick: the right option green, a wrong pick red, the
// why, and one replay link per step that taught it ("↺ step 6 · Your entry meets the code.").
// A replay link goes to that step and plays it; "↩ Back to the check" (and Next) come back.
// (D108) Never passed unseen: on a story step the first Next brings its sheet up, even before the
// picture has played; a sheet passed with questions left is kept as skipped or not finished, and the
// step then shows one line, "Check yourself: skipped · Take it". After every tap the thing to read
// next (the clue, or the why and Next question) is scrolled into view, and the keyboard follows:
// the next question's words after Next question; the arrows move between a question's answers.
// (D110) A chapter card's closed block leaves one line: done, or how many more questions with Take it
// (never a count of answers). Next question goes to the next question with no answer yet. A card put
// up on a block already begun brings its question into view. The warm-up asks only what was met.
// (D111) Every question stands on its own: its block shows the situation (lead), the lines the
// learner would be looking at (ctx, under src), the ask (q) and the choices, always in that order;
// a choice that is a name carries a second line saying what that thing is (sub).
// (D112) What comes back after a tap (the clue with its two links; then the why, Next question and
// the links) stands between the ask and the choices, and the choices keep the place they had: under
// them it pushed them up a phone's card by 105 to 170px, and Show the answer or the codex link landed
// where the missed choice had been. A second tap in the same place within 0.7 s is a double tap
// and does nothing. A card that opens on a question none of whose choices is in sight brings the
// question into view. The final card's "Steps worth another look" lists steps, by their headlines.
// (D129) Trace the change (TRACE, below): the final card's exercise and Training's "Any time" line (D130); its
// where-to-look cases are drawn here as a block under the key "trace:<host>".
// The picks live in this browser, localStorage "deck.check", every access in try/catch. Start from the
// beginning and Start again clear them. Where Daily Drill's own server sent the page, each answer is told to
// it as well (35-feedback.js); anywhere else nothing is sent.

(() => {
  const D = Deck, UI = (D.ui = D.ui || {});
  const KEY = "deck.check";
  const CK = (UI.checks = { picks: Object.create(null), done: Object.create(null), pos: Object.create(null), replayFrom: null });
  const esc = D.esc; // the one escaper (00-core.js)
  const rich = (s) => (D.rich ? D.rich(s) : esc(s));
  const still = () => !!(D.state && D.state.still);
  // (D105) a question's own words: inline code may break after a "/", never inside a hyphenated
  // name (environments/uat/data-science-team/ broke as "data-" and "science")
  const richQ = (s) =>
    rich(s).replace(/<code>([^<]*)<\/code>/g, (m, t) => "<code>" + t.replace(/\//g, "/<wbr>").replace(/([A-Za-z0-9_.]+(?:-[A-Za-z0-9_.]+)+)/g, '<span class="ck-nw">$1</span>') + "</code>");
  // (D105) a line of a plan, a log or a file, as the screens show it: only the mark is coloured
  // (+ add, - destroy, ~ change, -/+ replace, -> becomes); the rest keeps the normal ink
  // (D175) a line `terraform init` prints ("- Installing databricks/databricks v1.141.0...") starts with a dash too: it
  // is a list's bullet, not a destroy, so it keeps the normal ink (red means a mistake or a destroy, and nothing else)
  const INIT_LINE = /^\s*- (?:Finding|Installing|Installed|Using|Reusing|Downloading) /;
  const tint = (t) =>
    INIT_LINE.test(t) ? esc(t) : esc(t)
      .replace(/^(\s*)(-\/\+|[+~-])(?= )/, (m, s, k) => s + '<b class="pm ' + ({ "+": "add", "~": "chg" }[k] || "del") + '">' + k + "</b>")
      .replace(/ -&gt; /g, ' <b class="pm chg">-&gt;</b> ');
  UI.tintLine = tint; // (D111) a step's own question shows its lines the same way (30-ui.js)
  // (D146) a question's line is read whole: the owner, at H4 on a phone, never saw the "# forces
  // replacement" that made its line the answer, because the line ran on past the card's edge (D105's
  // sideways scroll, which nobody found). Now a line wider than its box goes on in the next row, under
  // its own start and two characters in (--hang), breaking only at a space, or inside a long name after
  // a "/", after a "." before a letter, before a "[" (as the screens break an address: kit._wbr) and
  // before a "..." (a test run's `run "max_clusters_above_four_is_refused"... fail`),
  // never inside a word, a number or a hyphenated name. A line that fits keeps its one row. On a phone
  // (760px wide or less, where the code is 12px) the runs of spaces before "=" go, as the screens' plan
  // lines lose them there (26-screens.js squeeze): Terraform's alignment cost a phone's row its words.
  // The indentation stays: it shows what is inside what (a resource's settings under its line, a YAML
  // entry's keys under its name)
  const phoneCode = () => {
    try {
      return window.matchMedia("(max-width: 760px)").matches;
    } catch (e) {
      return false;
    }
  };
  const breaks = (html) => html.replace(/\S{25,}/g, (w) => w.replace(/\/(?=\S)/g, "/<wbr>").replace(/\.(?=[A-Za-z_…])/g, ".<wbr>").replace(/(?=\[)/g, "<wbr>").replace(/([^.])(?=\.\.\.)/g, "$1<wbr>"));
  const codeLine = (t, tag) => {
    const s = phoneCode() ? String(t).replace(/ {2,}=/g, " =") : String(t);
    const lead = /^ */.exec(s)[0].length;
    // (a hyphenated name stays whole, as in a question's words: "in-place" broke after its hyphen)
    const html = breaks(tint(s)).replace(/([A-Za-z0-9_.]+(?:-[A-Za-z0-9_.]+)+)/g, '<span class="ck-nw">$1</span>');
    return "<" + tag + ' class="ck-l" style="--hang:' + (lead + 2) + 'ch">' + html + "</" + tag + ">";
  };
  UI.codeLine = codeLine; // (D146) a step's own question's lines, the same way (30-ui.js)
  // (D105) a stack of options, one a row, when one holds a long name that must not break (a path)
  // (D111) and when each option has a second line (c.sub): a name over what it is
  const stacked = (c) => !!c.sub || c.options.some(t => t.length > 24) || c.options.some((t) => /[/`]/.test(t) || t.split(" ").some((w) => w.length > 15));
  // (D108) where each option stands on the page: a question's `show` (05-model.js), else as written.
  // A pick is always kept as the option's own index (data-i), so an answer stored before an order
  // changed still means the same option. A spot question's lines stay in their file's order
  const orderOf = (c) => (!c.spot && Array.isArray(c.show) ? c.show : c.options.map((_, j) => j));
  // (D108) the codex link beside a clue would give the answer away when the term's words stand in the
  // right option and in no other ("In the codex: config check" beside "The config check"): there it
  // waits for the answer, and comes with the why
  const namesAnswer = (c) => {
    const t = String(c.term || "").toLowerCase(), has = (x) => String(x).toLowerCase().includes(t);
    return !!t && has(c.options[c.answer]) && !c.options.some((o, j) => j !== c.answer && has(o));
  };

  // (D136) question kinds as roles (Deck.roles, 05-place.js). The chip shows the kind's mark and its
  // role's name; the plain kind stays its tooltip and its accessible name, and (D137) shows under the
  // name. A role is lit once a question of its kind has been answered, right or not, wherever it was
  // asked (a card, a sheet, the final card, a warm-up, Training, Trace the change), or (D137) once an
  // answer kept from before lights it; "Your roles" in the codex shows it (30-ui.js). Kept in this
  // browser only, localStorage "deck.roles" (the kinds lit), every access in try/catch: without storage
  // it lasts while the page is open. An unknown kind in the store is ignored. Never a count, never a
  // level. Start again leaves it, as it leaves the districts lit (D80) and Training's ticks: what was
  // done stays done. A still picture never lights one
  const ROLE_KEY = "deck.roles";
  const ROLES = { lit: null };
  const roleOf = (cat) => (Array.isArray(D.roles) && cat ? D.roles.find((r) => r && r.cat === cat) || null : null);
  const keepRoles = (lit) => {
    if (still()) return;
    try {
      localStorage.setItem(ROLE_KEY, JSON.stringify([...lit]));
    } catch (e) {}
  };
  function rolesLit() {
    if (!ROLES.lit) {
      ROLES.lit = new Set();
      try {
        const v = JSON.parse(localStorage.getItem(ROLE_KEY) || "[]");
        if (Array.isArray(v)) for (const k of v) if (typeof k === "string" && roleOf(k)) ROLES.lit.add(k);
      } catch (e) {}
    }
    // (D137) the answers this browser already keeps light their kinds too: a learner who answered
    // before roles existed (deck.check, with no deck.roles) found every role unlit. Read each time (the
    // questions are defined after this file loads); an id the bank does not know is passed over. What
    // it adds is kept, so Start again, which clears the answers, leaves it lit
    const n = ROLES.lit.size;
    if (D.checks && D.checks.byId)
      for (const id of Object.keys(CK.picks)) {
        const c = D.checks.byId(id);
        if (c && roleOf(c.cat)) ROLES.lit.add(c.cat);
      }
    if (ROLES.lit.size > n) keepRoles(ROLES.lit);
    return ROLES.lit;
  }
  function roleAnswered(c) {
    const cat = c && c.cat;
    if (still() || !roleOf(cat)) return;
    const lit = rolesLit();
    if (lit.has(cat)) return;
    lit.add(cat);
    keepRoles(lit);
  }
  // the role's mark: one line drawing in the ink around it, never read aloud
  const roleMark = (r, cls) => (r && /^[MmLlHhVvCcSsQqTtAaZz0-9 .,-]+$/.test(String(r.mark || "")) ? '<svg class="' + (cls || "ck-mark") + '" viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + r.mark + '"/></svg>' : "");
  UI.roleOf = roleOf;
  UI.roleLit = (cat) => rolesLit().has(cat);
  UI.roleMark = roleMark;
  // the chip over a question: the mark and the role's name, then the plain kind (a kind with no role
  // keeps its plain words). (D137) The kind stays in sight, under the name (style.css): it was only
  // the tooltip and the spoken words, and a phone has no tooltip, so a touch screen showed "Pathfinder"
  // and no meaning. A screen reader says the kind, as before
  const catChip = (c) => {
    if (!c.cat) return "";
    const r = roleOf(c.cat);
    if (!r) return '<span class="ck-cat">' + esc(c.cat) + "</span>";
    return '<span class="ck-cat ck-role" title="' + esc(c.cat) + '" data-cat="' + esc(c.cat) + '">' + roleMark(r) + '<span class="ck-rn" aria-hidden="true">' + esc(r.name) + '</span><span class="ck-kn">' + esc(c.cat) + "</span></span>";
  };

  const hardMode = () => UI.mode() === "hard";
  const hintFor = (c, pick) => c.wrong?.[pick] || c.clue;
  // A clue belongs to this attempt. A mode switch must not request one.
  const requested = new Set();

  function load() {
    try {
      // only what this file writes is taken back: a check id or a step key, with a pick (an option's
      // index) or a done flag; anything else in the store is left out (the checks are defined later,
      // by the scenes, so the ids are checked by shape here and by Deck.checks.byId when used)
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      const keyOk = (k) => /^[A-Za-z0-9][\w.-]{0,39}$/.test(k);
      if (v && v.picks && typeof v.picks === "object") for (const [k, n] of Object.entries(v.picks)) if (keyOk(k) && Number.isInteger(n) && n >= 0 && n < 10) CK.picks[k] = n;
      if (v && v.done && typeof v.done === "object") for (const [k, d] of Object.entries(v.done)) if (keyOk(k) && d === true) CK.done[k] = true;
    } catch (e) {}
  }
  function save() {
    if (still()) return;
    try {
      // (D94) a question asked again (W.) and its block are never kept
      const keep = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !/^W\.|^train\.|^mission\./.test(k)));
      // (D107) a pick stored under an id the bank no longer has (a replaced question) is dropped here,
      // so it never comes back; until then nothing reads it (every list asks Deck.checks.byId first)
      const known = (o) => Object.fromEntries(Object.entries(o).filter(([k]) => !(D.checks && D.checks.defined) || !!D.checks.byId(k)));
      // (D142) Trace the change opened again done, with no move made yet: its last task's answers stay kept
      let held = { picks: {}, done: {} };
      try {
        held = TRACE.held();
      } catch (e) {}
      localStorage.setItem(KEY, JSON.stringify({ picks: known(keep(Object.assign({}, held.picks, CK.picks))), done: keep(Object.assign({}, held.done, CK.done)) }));
    } catch (e) {}
  }
  // (D109) a block is kept under its step's name ("job.14"): when steps have moved since this
  // browser kept it (Deck.stepMoves), the page brings each name forward once as it opens
  // (90-boot.js), here for the blocks finished. now(key) gives today's name. The answers
  // themselves are kept under the questions' ids, which never move
  UI.checksRekey = function (now) {
    // (every name is worked out before any is written: one step's new name may be another's old one)
    const was = Object.keys(CK.done), to = was.map((k) => String(now(k)));
    if (was.every((k, i) => to[i] === k)) return;
    for (const k of was) delete CK.done[k];
    for (const k of to) CK.done[k] = true;
    save();
  };
  UI.checksForget = function () {
    for (const k of Object.keys(CK.picks)) delete CK.picks[k];
    for (const k of Object.keys(CK.done)) delete CK.done[k];
    for (const k of Object.keys(CK.pos)) delete CK.pos[k];
    UI.finalAsked = false;
    CK.replayFrom = null;
    CK.offered = null; // (D104) a fresh visit: a card's untouched check is offered again
    requested.clear();
    CK.miss = null; // (D108) and no first miss, no sheet brought up early, is left from before
    CK.raised = "";
    TRACE.forget(); // (D129)
    try {
      localStorage.removeItem(KEY);
    } catch (e) {}
    // a card on show draws again without the answers
    try {
      if (D.current && D.current() && UI.refreshCard) UI.refreshCard(D.current(), D.state.beat);
    } catch (e) {}
  };

  // the checks of a step, and the step's block key
  const beatOf = (sc, b) => (sc && sc.beats ? sc.beats[b] : null);
  // (D94) the mission card, on a return: one warm-up question from where they were
  const idsOf = (beat) => {
    if (beat && beat.card && beat.card.kind === "mission") return warmUp() ? [warmUp()] : [];
    // (D98) Hard mode: the card's Hard questions, where it has them
    const list = UI.mode && UI.mode() === "hard" && beat && Array.isArray(beat.checkHard) ? beat.checkHard : beat && beat.check;
    return Array.isArray(list) && D.checks ? list.filter((id) => D.checks.byId(id)) : [];
  };
  // The button and the announcement use the same list as the question counter.
  UI.finalQuestions = (sc, b) => {
    const count = idsOf(beatOf(sc, b)).length;
    return count + (count === 1 ? " question" : " questions");
  };
  // the question: from the steps before the saved place, the latest chapter's; one answered wrong
  // first, else one never answered, else the latest one. Worked out once a visit
  // (D110) "From last time" is only what this browser has met: a question answered before, or one
  // whose teaching step (its first replay step) was played to its end here. A step added since the
  // last visit is neither (chapter 1's look-up, for a place kept before it existed: its question was
  // the warm-up of every such learner, on a step they had never seen). None met: no warm-up
  function warmUp() {
    if (CK.warm !== undefined) return CK.warm;
    const key = D.state && D.state.resumeKey, n = UI.resumeAt || 0;
    if (!key || n <= 1 || !D.order || !D.checks) return null;
    CK.warm = null;
    const [rid, rb] = String(key).split(".");
    const ri = D.order.findIndex((s) => s.id === rid);
    const learned = (D.state && D.state.learned) || {};
    const met = (c) => CK.picks[c.id] != null || !c.replay.length || !!learned[c.replay[0]];
    const pool = [];
    for (let i = 0; i <= ri; i++)
      D.order[i].beats.forEach((bt, b) => {
        if (i === ri && b > (parseInt(rb, 10) || 0)) return;
        if (Array.isArray(bt.check)) for (const id of bt.check) if (D.checks.byId(id) && !D.checks.byId(id).final && met(D.checks.byId(id))) pool.push(id);
      });
    const rev = pool.slice().reverse();
    const pick = rev.find((id) => CK.picks[id] != null && CK.picks[id] !== D.checks.byId(id).answer) || rev.find((id) => CK.picks[id] == null) || rev[0];
    return (CK.warm = pick ? "W." + pick : null);
  }
  const keyOf = (sc, b) => sc.id + "." + b;
  // a still picture: ?check=open (the first question), ?check=N (N answered with their right
  // answer), ?check=wrong (the first answered wrongly); default: the block as a viewer with no
  // picks sees it
  const stillMode = () => {
    try {
      const m = /[?&]check=([a-z0-9]+)/.exec(location.search);
      return m ? m[1] : "";
    } catch (e) {
      return "";
    }
  };

  // the step number and headline of a step id ("path.2"), for a replay link
  function stepWords(id) {
    const [sid, bs] = String(id).split(".");
    const sc = D.byId && D.byId[sid];
    const b = parseInt(bs, 10) || 0;
    if (!sc || !sc.beats || !sc.beats[b]) return null;
    const n = UI.stepNumber ? UI.stepNumber(sc, b) : 0;
    const beat = sc.beats[b];
    // (Version 12) "step 6", or in Go deeper its own count: "Go deeper 4"
    const label = UI.stepLabel ? UI.stepLabel(sc, b) : "step " + n;
    return { n, label, words: String(beat.words || sc.title || "").replace(/`/g, "") };
  }

  // where the viewer is in a block: the first question not answered, unless they are reading an
  // answered one (its why), which they leave with "Next question"
  function posOf(key, ids) {
    if (CK.pos[key] != null) return Math.min(CK.pos[key], ids.length - 1);
    const i = ids.findIndex((id) => CK.picks[id] == null);
    return i < 0 ? ids.length - 1 : i;
  }
  const finished = (key) => !!CK.done[key];
  // (D110) the next question after the one on show that has no answer yet, or -1: Next question goes
  // there, and reads Done when none is left. Asked in order it is simply the next one; in a block
  // opened again (Take it, on a card that gained a question) it passes the answers already given
  const nextLeft = (ids, i) => ids.findIndex((x, k) => k > i && CK.picks[x] == null);

  // the block's html: one question, its options; after a pick, the why, the replay links, Next question
  // (D107) a Hard tap-the-line question is an encounter, as a mistake's question is in chapter 3: the
  // "Encounter" tag in the mistake red, the creature beside it and a dark mist round the block. Any
  // reveal (the right line, a third pick or Show the answer) sends the creature off: it leaves once,
  // for about a second, then the block is drawn without it. Nothing counts against the learner.
  const LEAVE_MS = 1100;
  function encounterRow(c, picked) {
    if (!(c.hard && c.spot)) return "";
    // (an answer kept from an earlier visit: the creature has already gone)
    const at = CK.leftAt && CK.leftAt[c.id];
    const leaving = picked && at != null && Date.now() - at < LEAVE_MS;
    const mark = D.parts && D.parts.creatureMark ? D.parts.creatureMark(26) : "";
    const cr = !picked || leaving ? '<span class="ck-cr' + (leaving ? " leave" : "") + '" aria-hidden="true">' + mark + "</span>" : "";
    return '<p class="ck-encrow">' + cr + '<span class="ck-enctag">Encounter</span></p>';
  }
  // the reveal: the creature's leaving plays once; then it is taken off the page (an animation that did
  // not run, in a page drawing no frames, never leaves it standing there)
  function creatureLeaves(id) {
    const c = D.checks.byId(id);
    if (!(c && c.hard && c.spot)) return; // (only an encounter has a creature)
    (CK.leftAt = CK.leftAt || Object.create(null))[id] = Date.now();
    setTimeout(() => document.querySelectorAll(".ck-cr.leave").forEach((el) => el.remove()), LEAVE_MS);
  }
  function blockHtml(key, ids, final) {
    const i = posOf(key, ids), id = ids[i], c = D.checks.byId(id);
    const inFinal = c.final; // (D71: one count for the card, so the final and chapter lists are no longer counted apart)
    // (D71) one count for the whole card (the final card holds chapter 3's questions, then the final
    // check's: two counts, "1 of 3" then "1 of 5", read as a wrong number); the question's kind beside it
    // (a phone drops the words before the count, so the count, the kind and Skip share one row)
    // (D129) Trace the change's last task: its where-to-look cases, one at a time
    // (D140) it is your own ticket's opening task, where nothing is counted: its name and the task's, no "N OF M"
    const head = key.indexOf("trace:") === 0 ? '<i class="ck-kind">TRACE THE CHANGE · </i>WHERE TO LOOK FIRST' : c.again ? (key.indexOf("train.") === 0 ? "TEST YOURSELF" : "WARM-UP · FROM LAST TIME") : '<i class="ck-kind">' + (inFinal ? "FINAL CHECK · " : "CHECK YOURSELF · ") + "</i>" + (i + 1) + " OF " + ids.length;
    // (D94) the chapter's ticket, once, over its first question
    const ks = key.split("."), bt = D.byId && D.byId[ks[0]] ? D.byId[ks[0]].beats[parseInt(ks[1], 10) || 0] : null;
    // (D108) on a phone the final card's ticket line also names the block ("Final check": the header
    // there has no room for it), so the frame of the final questions is said at every size
    // (D131) one main quest: the chapter card's ticket is the story's; the line over a check's first
    // question is in the quiet ink, so two tickets never stand side by side. (D142) It was headed "Practice",
    // the name of the bar's home for the rehearsal (D141), which does not hold these questions: one name for
    // one thing. A phone's line now names the block, which its header has no room for ("Check yourself", or
    // "Final check" on the final card); a wide screen's header names it, so there the line is its words alone
    const cap = (t) => String(t).charAt(0).toUpperCase() + String(t).slice(1);
    // (D171) the owner, at C1.8 on chapter 2's card on a phone: "I don't understand where this change is coming from".
    // A sheet of one chapter's questions on the next chapter's card (beat.lookBack: true, its line saying which work:
    // "looking back on your first entry.") says so over EVERY question, at every size, not only over the
    // first: by question 5 the card has scrolled, and what stood in sight was chapter 2's quest. Over the first
    // question a phone's line still names the block, as every sheet's does; over the others it is the words alone
    const every = !!(bt && bt.lookBack === true);
    const ticket = bt && bt.ticket && (i === 0 || every) && !c.again ? '<p class="ck-ticket' + (every ? " ck-back" : "") + '">' +
      (i === 0 ? '<b class="ck-tk-ph">' + (inFinal ? "Final check" : "Check yourself") + '</b> <span class="ck-tk-ph">' + rich(bt.ticket) + '</span><span class="ck-tk-wd">' + rich(cap(bt.ticket)) + "</span>" : rich(cap(bt.ticket))) + "</p>" : "";
    const cat = catChip(c); // (D136) the kind as a role
    const pick = CK.picks[id];
    const picked = pick != null;
    // (D93) a clue first, then the answer: after a first wrong pick (kept this visit only), that choice
    // is struck, the clue shows, and the others stay open; "Show the answer" keeps the first pick
    // In Hard mode the first miss prompts another look before the clue.
    const miss = !picked && CK.miss && CK.miss[id] ? CK.miss[id] : [];
    const clued = miss.length ? miss[miss.length - 1] : null;
    const opts = orderOf(c)
      .map((j) => {
        const t = c.options[j];
        const cls = picked ? (j === c.answer ? "right" : j === pick ? "wrong" : "") : miss.includes(j) ? "wrong" : "";
        const off = picked || miss.includes(j);
        // (D98) a spot question's options are lines of a plan, a log or a file: code, one a row
        // (D105) each keeps its indentation, its marks tinted. (D146) A line wider than its box goes on
        // in the next row, indented under its start (codeLine), so the words it turns on are in sight
        // (D111) an option that is a name (a check, a tool, a stack, a repo) carries a second line:
        // what that thing is or looks at, so the learner reasons from it instead of recalling the name
        // (D118) a spot question whose lines come from several places says each line's place over it
        // (c.from, one for each line: "the entry", "runbook code · main.tf"), as the deck's screens do
        const from = c.spot && Array.isArray(c.from) && c.from[j] ? '<span class="ck-from">' + esc(c.from[j]) + "</span>" : "";
        const words = c.spot ? '<span class="ck-number" aria-hidden="true">' + (j + 1) + "</span>" + (from ? '<span class="ck-ln">' + from + codeLine(t, "code") + "</span>" : codeLine(t, "code")) : c.sub ? '<span class="ck-o">' + rich(t) + '</span><span class="ck-sub">' + rich(c.sub[j] || "") + "</span>" : rich(t);
        return '<li><button type="button" data-ck="pick" data-i="' + j + '"' + (cls ? ' class="' + cls + '"' : "") + (off ? " disabled" : "") + ">" + words + "</button></li>";
      })
      .join("");
    const termBtn = c.term && UI.openTermAt ? '<button type="button" class="ck-term" data-ck="term" data-term="' + esc(c.term) + '">In the codex: ' + rich(c.term) + "</button>" : "";
    let after = "";
    if (clued != null && hardMode() && !requested.has(id))
      after = '<p class="ck-why clue"><b>Not quite.</b></p><p class="ck-go ck-cluego"><button type="button" class="ck-show" data-ck="hint">Ask for a clue</button></p>';
    else if (clued != null)
      after =
        '<p class="ck-why clue"><b>A clue</b> ' + rich(hintFor(c, clued)) + "</p>" +
        '<p class="ck-go ck-cluego">' + (namesAnswer(c) ? "" : termBtn) + '<button type="button" class="ck-show" data-ck="show">Show the answer</button></p>';
    if (picked) {
      const links = c.replay
        .map((r) => {
          const w = stepWords(r);
          return w ? '<button type="button" class="ck-replay" data-ck="replay" data-step="' + esc(r) + '">↺ ' + esc(w.label) + " · " + esc(w.words) + "</button>" : "";
        })
        .join("");
      const last = nextLeft(ids, i) < 0;
      // (D180, the opening plan's E6) a chapter card's look-back (job.0's moment 1): after the last why, the card's one
      // primary button says where it goes, "Go on to chapter 2", and shows the chapter's start (moment 2)
      const onward = last && every && bt.card && bt.card.kind === "chapter" ? "Go on to chapter " + bt.card.goal : "";
      after =
        '<p class="ck-why ' + (pick === c.answer ? "pass" : "fail") + '"><b>' + (pick === c.answer ? "Right." : c.spot ? "Line " + (c.answer + 1) + "." : "The answer: " + rich(c.options[c.answer].replace(/[.]$/, "")) + ".") + "</b> " + (pick !== c.answer && c.wrong ? rich(c.wrong[pick]) + " " : "") + rich(c.why) + "</p>" +
        // (D77) Next comes straight after the why, before the replay links: under them it fell below
        // the card's fold on a phone and had to be scrolled to
        '<p class="ck-go"><button type="button" class="ck-next' + (onward ? " primary" : "") + '" data-ck="next">' + (onward || (last ? "Done" : "Next question ›")) + "</button></p>" +
        (links || termBtn ? '<p class="ck-links"><span class="ck-again">Look again:</span>' + links + termBtn + "</p>" : "");
    }
    return (
      '<div class="ck' + (c.hard && c.spot ? " ck-enc" + (picked ? " ck-enc-done" : "") : "") + '" data-block="' + esc(key) + '" data-q="' + esc(id) + '"' + (final ? ' data-final="1"' : "") + ">" +
      '<div class="ck-head"><span class="ck-count">' + head + "</span>" + cat + '<button type="button" class="ck-skip" data-ck="skip">' + (bt && bt.card && (bt.card.kind === "chapter" || final) ? "Skip review" : "Skip") + '</button></div>' +
      ticket + encounterRow(c, picked) +
      // (D111) every question stands on its own, always in this order: the situation (lead), what
      // you are looking at (the lines, under what they are), the ask, then the choices. A tap-the-line
      // question's lines are its choices: they come after the ask, under what they are
      (c.lead ? '<p class="ck-lead">' + richQ(c.lead) + "</p>" : "") +
      (c.src && c.ctx ? '<p class="ck-src">' + esc(c.src) + "</p>" : "") +
      // (D103) lines to read before answering (not to tap)
      // (D105) one block (.ck-code), its lines as printed, a fade at the edge where more lies; the swipes
      // and the arrow keys leave it alone (30-ui.js). (D146) Each line is a row of its own that goes on
      // under its start when it is wider than the block; only a name too long for any row scrolls it
      (c.ctx ? '<div class="ck-code" role="region" tabindex="0" aria-label="' + esc(c.src || "Output") + '"><pre class="ck-ctx">' + c.ctx.map((t) => codeLine(t, "span")).join("") + "</pre></div>" : "") +
      '<p class="ck-q" tabindex="-1">' + richQ(c.q) + "</p>" +
      // (D112) what comes back after a tap stands here, between the ask and the choices, so the
      // choices never move: a card or a sheet is held at its bottom edge and grows upward, and under
      // the choices the clue pushed them up by its own height (keepPlace, below, holds them when the
      // card scrolls instead of growing)
      (after ? '<div class="ck-fb">' + after + "</div>" : "") +
      (c.src && c.spot && !c.ctx ? '<p class="ck-src ck-select">' + esc(c.src) + (picked ? "" : "<span>Select one line</span>") + "</p>" : "") +
      (c.spot ? '<div class="ck-code"><ol class="ck-opts ck-spot">' + opts + "</ol></div>" : '<ol class="ck-opts' + (stacked(c) ? " ck-stack" : "") + (c.sub ? " ck-subs" : "") + '">' + opts + "</ol>") +
      // (D179, the opening plan's E7) the questions' mode under the first question's choices, at every size, on a card
      // whose step says so (modeSwitch: "check"): where the choice first matters, never between the learner and the
      // question. The same switch as under "?"
      (i === 0 && bt && bt.modeSwitch === "check" && UI.modeSwitch ? '<div class="ck-mode">' + UI.modeSwitch("check") + "</div>" : "") +
      "</div>"
    );
  }

  // (Version 12, ROUND8-INTERACTION 11) a story step's recap (Go deeper's last step, deep.6): once its
  // check is done or skipped, its sheet keeps one Done row and the stop's two buttons, Back to
  // Mission complete (the primary, what Next gives the keyboard to) and Start again
  const tick = '<svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 6.6l2.7 2.7L10 3.2"/></svg>';
  function recapHtml(key, ids, beat) {
    const n = ids.filter((x) => CK.picks[x] != null).length;
    const back = UI.finalStep && UI.finalStep();
    return (
      '<div class="ck-recap" data-block="' + esc(key) + '">' +
      '<p class="ck-doneline">' + (n ? "✓ Check yourself · " + n + " of " + ids.length + " answered" : "Check yourself · skipped") + "</p>" +
      '<p class="cd-done"><i class="cd-tick">' + tick + '</i><span><b>Done</b> ' + rich(beat.recap) + "</span></p>" +
      '<div class="ck-btns">' + (back ? '<button type="button" class="primary" data-ck="back">Back to Mission complete</button>' : "") + '<button type="button"' + (back ? "" : ' class="primary"') + ' data-ck="again">Start again</button></div>' +
      "</div>"
    );
  }

  // the final card's line under the goals' rows. (D107) Never a count of right answers, which reads as
  // a grade: skipped or not finished (with Take it), or done, with the steps worth another look.
  // (D142) The words, then Take it on a row of its own, a 44px quiet button: no "·" left at a line's end
  function scoreHtml(ids) {
    const fin = ids.filter((x) => D.checks.byId(x) && D.checks.byId(x).final);
    if (!fin.length) return "";
    const answered = fin.filter((x) => CK.picks[x] != null);
    if (!answered.length) return '<p class="ck-score"><span>Final check: skipped.</span><button type="button" data-ck="take">Take it</button></p>';
    if (answered.length < fin.length) return '<p class="ck-score"><span>Your review questions are ready when you want them.</span><button type="button" data-ck="take">Take it</button></p>';
    const misses = fin.filter((x) => CK.picks[x] !== D.checks.byId(x).answer);
    if (!misses.length) return '<p class="ck-score"><b>Final check: done.</b> Nothing to look at again.</p>';
    // (D112) the steps alone, each once, by its number and headline, as the heading says. A row also
    // showed its question's ask, which no longer stands on its own ("Which check can stop the
    // destroy?": the situation that names the destroy is the card's, and this list does not show it)
    // (in the story's order, not the questions')
    const steps = [...new Set(misses.map((x) => D.checks.byId(x).replay).map((r) => r[r.length - 1]))].sort((a, b) => ((stepWords(a) || {}).n || 0) - ((stepWords(b) || {}).n || 0));
    const rows = steps
      .map((r) => {
        const w = stepWords(r);
        return w ? '<li><button type="button" class="ck-replay" data-ck="replay" data-step="' + esc(r) + '">↺ ' + esc(w.label) + " · " + esc(w.words) + "</button></li>" : "";
      })
      .join("");
    return '<div class="ck-score"><p><b>Final check: done.</b> Steps worth another look:</p><ol class="ck-miss">' + rows + "</ol></div>";
  }

  // ---- the card's part (30-ui.js cardHtml asks): the block, or for the final card the rows' gate ----
  // An open review comes before the new chapter or the final summary.
  // (D94) a block outside a card (Training's Test yourself): its html, or "" once done
  UI.checkBlock = function (key) {
    // (D129) Training's Trace the change opens the whole exercise, asked again and never kept
    // (D130) its own line under Training's list, Deck.trainingTrace
    const row = key.indexOf("train.") === 0 ? (D.training || []).concat(D.trainingTrace ? [D.trainingTrace] : []).find((x) => "train." + x.id === key) : null;
    if (row && row.trace) return TRACE.html(key, "row");
    const ids = idsOfKey(key);
    return ids.length && !finished(key) ? blockHtml(key, ids, false) : "";
  };
  UI.checkReset = function (key) {
    TRACE.reset(key); // (D129) a Training row's Trace the change starts again
    for (const id of idsOfKey(key)) { requested.delete(id); delete CK.picks[id]; }
    if (CK.miss) for (const id of idsOfKey(key)) delete CK.miss[id];
    delete CK.done[key];
    delete CK.pos[key];
  };
  // (D180, the opening plan's E6) a chapter card that asks the last chapter's questions (lookBack: job.0) has two moments:
  // the look-back, while its check is neither done nor skipped, then the chapter's start (30-ui.js cardHtml). True while
  // the look-back is open. Skip, the last question's "Go on to chapter 2", Next, Space, Right and a swipe (checkPending)
  // all close it, keeping the answers given; Take it on the chapter's start opens it again on the questions left
  UI.lookBackOpen = function (sc, b) {
    const beat = beatOf(sc, b);
    return !!(beat && beat.card && beat.card.kind === "chapter" && beat.lookBack === true && idsOf(beat).length && !finished(keyOf(sc, b)));
  };
  UI.checkForCard = function (c, sc, b) {
    // (D139) your own ticket's card: Trace the change's line, its opening task (no check of its own)
    if (c && c.kind === "ticket") return { html: TRACE.html(keyOf(sc, b), "card"), gate: false, score: "" };
    const beat = beatOf(sc, b), ids = idsOf(beat);
    if (!ids.length) return { html: "", gate: false, score: "" };
    const key = keyOf(sc, b);
    applyStill(key, ids);
    const fin = finished(key);
    // (D129) Trace the change's line on the final card. (D130) In the story's order: before the final
    // check (over its first question, while nobody has touched it, until the exercise is skipped or
    // done), and past it, after the card's summary, so a short phone still shows the summary's words
    // (D139) Trace the change is your own ticket's opening task now (ticket.0's card): the final card keeps its check
    if (c.kind === "final") return { html: fin ? "" : blockHtml(key, ids, true), gate: !fin, score: fin ? scoreHtml(ids) : "", after: "" };
    if (c.kind === "mission") return { html: fin ? "" : blockHtml(key, ids, false), gate: false, score: "" };
    if (fin) return { html: cardLineHtml(ids), gate: false, score: "" };
    return { html: blockHtml(key, ids, false), gate: false, score: "" };
  };
  // (D110) a chapter card's line once its block is closed. Never a count of answers: it went down by
  // itself when the card gained a question ("5 of 6 answered", to a learner who had answered all six
  // it had, and no way in to the new one). All answered: done. Questions left, new since or passed:
  // how many more, and Take it, which opens the block on the first of them (as a sheet's line does)
  // (D143) a sentence, then Take it on a row of its own, the quiet 44px button of the final card's line and
  // your own ticket's card (D142): a "·" joined them, and on a phone it ended one line with Take it alone on
  // the next ("✓ Check yourself · 5 more questions ·")
  function cardLineHtml(ids) {
    const left = ids.filter((x) => CK.picks[x] == null).length;
    if (!left) return '<p class="ck-doneline">✓ Check yourself · done</p>';
    const words = left < ids.length ? "Check yourself: " + left + " more " + (left === 1 ? "question" : "questions") + "." : "Check yourself: skipped.";
    return '<p class="ck-doneline has-take"><span>' + words + '</span><button type="button" data-ck="take">Take it</button></p>';
  }

  // a still picture's block state (?check=...)
  function applyStill(key, ids) {
    if (!still()) return;
    const m = stillMode();
    if (!m) return;
    if (m === "open") return;
    if (m === "wrong") {
      const c = D.checks.byId(ids[0]);
      CK.picks[ids[0]] = (c.answer + 1) % c.options.length;
      CK.pos[key] = 0;
      return;
    }
    if (m === "done") {
      ids.forEach((id, j) => (CK.picks[id] = j === 1 ? (D.checks.byId(id).answer + 1) % 3 : D.checks.byId(id).answer));
      CK.done[key] = true;
      return;
    }
    const n = Math.min(ids.length, parseInt(m, 10) || 0);
    for (let j = 0; j < n; j++) CK.picks[ids[j]] = D.checks.byId(ids[j]).answer;
    CK.pos[key] = Math.max(0, n - 1);
  }

  // ---- the story step's sheet (job.14, rename.2) ----
  // (D108) the line a sheet leaves on its step once it was passed with questions left: skipped (none
  // answered) or not finished, with Take it, as the final card's line says it. Nothing counts
  function leftHtml(key, ids) {
    const n = ids.filter((x) => CK.picks[x] != null).length;
    return '<div class="ck-left" data-block="' + esc(key) + '"><p>Check yourself: ' + (n ? "not finished" : "skipped") + ' · <button type="button" data-ck="take">Take it</button></p></div>';
  }
  // the block of the step on screen when it is a story step's own (a sheet, not a card's), or null
  function sheetStep() {
    const sc = D.current && D.order ? D.current() : null;
    if (!sc || sc.act === "detail") return null;
    const b = D.state.beat, beat = beatOf(sc, b);
    if (!beat || beat.card || D.waiting()) return null;
    const ids = idsOf(beat);
    return ids.length ? { beat, ids, key: keyOf(sc, b) } : null;
  }
  // nobody has answered or tried any of these questions
  const untouched = (ids) => !ids.some((id) => CK.picks[id] != null || (CK.miss && CK.miss[id] && CK.miss[id].length));
  // (D108) what is to be read next, brought into view inside whatever scrolls the block (a card's
  // words, a phone's sheet, Training's list). `sel`: the piece that must show whole, moved no further
  // than needed; no `sel`: the block's own top to the top (a new question)
  function paneOf(el) {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const o = getComputedStyle(p).overflowY;
      if ((o === "auto" || o === "scroll") && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return null;
  }
  const blockEl = (key) => [...document.querySelectorAll('.ck[data-block="' + key + '"]')].find((x) => x.getClientRects().length) || null;
  // (D112) FADE: the height of the fade at a scrolling card's edge (style.css). A piece brought into
  // view stops clear of it (it stopped 8px inside the edge, under the fade: Show the answer was
  // drawn half faded)
  const FADE = 32;
  function intoView(el, top) {
    const pane = el && paneOf(el);
    if (!pane) return;
    const pr = pane.getBoundingClientRect(), r = el.getBoundingClientRect();
    if (top) {
      if (r.top < pr.top || r.bottom > pr.bottom) pane.scrollTop += r.top - pr.top - 8;
    } else if (r.bottom > pr.bottom - FADE) pane.scrollTop += r.bottom - pr.bottom + FADE;
    else if (r.top < pr.top + FADE) pane.scrollTop += r.top - pr.top - FADE;
  }
  // (D112) the choices keep their place when what comes back after a tap is drawn above them.
  // placeOf(key): where the choices stand now; keepPlace(key, y): after the block was drawn again,
  // the card or the sheet is scrolled by however far they moved (a card at its full height does not
  // grow: its words scroll), then what came back is brought into view from its first line, clear of
  // the fade. Only where there is no room above the choices for it do they move down
  const optsOf = (key) => {
    const box = blockEl(key);
    return box ? box.querySelector(".ck-opts") : null;
  };
  const placeOf = (key) => {
    const l = optsOf(key);
    return l ? l.getBoundingClientRect().top : null;
  };
  function keepPlace(key, y) {
    const reply = blockEl(key)?.querySelector(".ck-why");
    if (reply) D.mentor.show(reply, reply.classList.contains("pass") ? "pass" : "clue");
    const list = optsOf(key), pane = list && paneOf(list);
    if (!pane) return;
    if (y != null) pane.scrollTop += list.getBoundingClientRect().top - y;
    const fb = blockEl(key).querySelector(".ck-fb");
    if (!fb) return;
    const pr = pane.getBoundingClientRect(), r = fb.getBoundingClientRect();
    if (r.top < pr.top + FADE) pane.scrollTop += r.top - pr.top - FADE;
  }
  // (D112) a double tap: a second tap in the place of the tap that has just changed a question (within
  // 30px, inside 0.7 s, on the same question: `on` names it) does nothing. Whatever stands there now
  // was not there when the finger came down the first time. A tap on another question (after Next
  // question, on another step) is never held back, nor is a key press, which has no place (30-ui.js
  // asks too, for a step's own question)
  let lastTap = null;
  UI.tapNote = function (e, on) {
    lastTap = e && e.detail ? { t: Date.now(), x: e.clientX, y: e.clientY, on: String(on) } : null;
  };
  UI.tapTwice = function (e, on) {
    return !!(e && e.detail && lastTap && lastTap.on === String(on) && Date.now() - lastTap.t < 700 && Math.abs(e.clientX - lastTap.x) < 30 && Math.abs(e.clientY - lastTap.y) < 30);
  };
  function bring(key, sel) {
    const box = blockEl(key);
    intoView(box && (sel ? box.querySelector(sel) : box), !sel);
  }
  // (D110) a card put up on a block already begun (answers kept from before: the card left and come
  // back to, a replay's way back, a later visit): the question on show is brought into view, as Next
  // question brings it. The card opened at its top, and a tap-the-line question's last lines, the right
  // one among them, lay under its fold. A block nobody has touched stays where the card puts it, under
  // the chapter's title and purpose, which a first look reads first (30-ui.js showCard asks)
  UI.checkOpened = function (sc, b) {
    const beat = beatOf(sc, b);
    if (still() || !beat || !beat.card || beat.card.kind === "mission") return;
    const ids = idsOf(beat), key = keyOf(sc, b);
    if (!ids.length || finished(key)) return;
    if (!untouched(ids)) return void bring(key);
    // (D132) a chapter card opens at its top, every size and mode: its chapter, "Last chapter:" and its
    // quest are read first (the orientation at the boundary), and the check under them follows with one
    // scroll, its edge faded where more lies below. D112's scroll hid all three on a phone in Hard (H16:
    // scrolled 155px at 400x860, 182px at 390x690). The final card, whose check is its first content, keeps it
    if (beat.card.kind === "chapter") return;
    // (D112) an untouched block whose choices are out of sight: none of them, or, for a tap-the-line
    // question, any of its lines (Hard's first question on chapter 2's card, "Which line shows the target environment?",
    // stood with every line under the card's fold). The card is scrolled no further than the block's
    // end needs, and never past its head, so the ask and its lines show together; a pick-one block
    // whose first choice shows stays under the chapter's title, as before. Measured
    // by layout offsets, on a card just put up (nothing scrolled yet): its parts may still be sliding
    // in, and a box's rectangle moves with them
    const box = blockEl(key), pane = box && box.closest(".cd-scroll"), all = box ? box.querySelectorAll(".ck-opts button") : [];
    const first = all.length ? (box.querySelector(".ck-spot") ? all[all.length - 1] : all[0]) : null;
    if (!pane || !first || pane.scrollTop > 0 || pane.scrollHeight <= pane.clientHeight + 1) return;
    const off = (el) => {
      let y = 0;
      for (let n = el; n; n = n.offsetParent) y += n.offsetTop;
      return y;
    };
    const fy = off(first) - off(pane), by = off(box) - off(pane);
    if (fy + first.offsetHeight <= pane.clientHeight) return;
    pane.scrollTop = Math.max(0, Math.min(by - 8, by + box.offsetHeight + 8 - pane.clientHeight));
  };
  // the keyboard goes to a piece of the block (never scrolling the page for it: bring does that)
  function focusIn(key, sel) {
    const box = blockEl(key), el = box && box.querySelector(sel);
    if (el && !still()) el.focus({ preventScroll: true });
    return !!el;
  }
  function sheet() {
    let el = document.getElementById("cksheet");
    if (!el) {
      el = document.createElement("div");
      el.id = "cksheet";
      el.setAttribute("role", "dialog");
      el.setAttribute("aria-label", "Check yourself");
      el.hidden = true;
      document.body.appendChild(el);
      el.addEventListener("click", onClick);
    }
    return el;
  }
  // every frame (30-ui.js UI.frame): the sheet rises once the step has played; the replay chip
  // (D105) a code block's edges: data-more says where more lies off-screen ("l", "r", "lr" or ""),
  // and the CSS fades that edge. Set once a new block is laid out (each frame looks only at blocks
  // not yet marked), and again on its scroll and on a resize.
  function markEdge(el) {
    const w = el.clientWidth;
    if (!w) return; // not laid out yet: the next frame tries again
    const x = el.scrollLeft, max = el.scrollWidth - w;
    const m = (x > 2 ? "l" : "") + (x < max - 2 ? "r" : "");
    if (el.dataset.more !== m) el.dataset.more = m;
  }
  UI.codeEdges = function (all) {
    for (const el of document.querySelectorAll(all ? ".ck-code" : ".ck-code:not([data-more])")) markEdge(el);
  };
  document.addEventListener("scroll", (e) => e.target && e.target.classList && e.target.classList.contains("ck-code") && markEdge(e.target), true);
  window.addEventListener("resize", () => UI.codeEdges(true));

  // (D111) a card or a sheet that scrolls never looks cut off: where more of it lies above or below
  // its edge, that edge fades (data-more "t", "b" or "tb"; the CSS does the rest). With its situation
  // and its lines a question is taller, and a phone's card shows its last choices only once scrolled
  function markFold(el) {
    if (!el || !el.clientHeight) return;
    const y = el.scrollTop, more = el.scrollHeight - el.clientHeight;
    const m = more > 1 ? (y > 2 ? "t" : "") + (y < more - 2 ? "b" : "") : "";
    if ((el.dataset.more || "") !== m) el.dataset.more = m;
  }
  UI.checkFrame = function () {
    UI.codeEdges(false);
    markFold(document.querySelector("#card:not([hidden]) .cd-scroll"));
    markFold(document.querySelector("#cksheet:not([hidden]) .ck-in"));
    // (D112) a tall card on a short phone reaches up to the goal rings (a card with its check may
    // take the window's height less 124px): while it does, the rings give way (body.card-high), so
    // the card's words never run under them
    {
      const cardIn = window.innerWidth <= 760 ? document.querySelector("#card:not([hidden]) .cd-in") : null, rings = cardIn && document.querySelector("#platform .st-rings");
      let high = false;
      if (rings) {
        const a = cardIn.getBoundingClientRect(), r = rings.getBoundingClientRect();
        high = r.height > 0 && a.height > 0 && a.top < r.bottom + 4 && a.bottom > r.top;
      }
      if (document.body.classList.contains("card-high") !== high) document.body.classList.toggle("card-high", high);
    }
    const sc = D.current && D.order ? D.current() : null;
    if (!sc) return;
    const S = D.state, b = S.beat, beat = beatOf(sc, b);
    const ids = sc.act !== "detail" && beat && !beat.card ? idsOf(beat) : [];
    const el = sheet();
    const key = sc.id ? keyOf(sc, b) : "";
    if (still() && ids.length) applyStill(key, ids);
    // (D108) a replay of the check's own step (its link on the sheet) ends when the picture has played:
    // the sheet comes back (it stayed away for good, and Next went on past the questions left)
    if (CK.replayFrom && ids.length && CK.replayFrom.id === sc.id && CK.replayFrom.beat === b && S.p >= 1) { CK.replayFrom = null; CK.raised = key; }
    // (D108) a sheet brought up early (the first Next, Take it) stays up on its own step only
    if (CK.raised && CK.raised !== key) CK.raised = "";
    const fin = ids.length > 0 && finished(key);
    const recap = !!(beat && beat.recap) && fin;
    // (D108) passed with questions left: one line stays on the step, with Take it
    const left = fin && !recap && !still() && ids.some((x) => CK.picks[x] == null);
    const want = ids.length && (!fin || recap || left) && ((beat.recap && S.p >= 1) || CK.raised === key || (still() && stillMode())) && !CK.replayFrom;
    if (!want) {
      if (!el.hidden) {
        el.hidden = true;
        el._key = "";
        document.body.classList.remove("has-cksheet");
      }
    } else {
      const k2 = key + ":" + UI.mode() + ":" + JSON.stringify(CK.picks) + ":" + (CK.pos[key] == null ? "" : CK.pos[key]) + (recap ? ":recap" : left ? ":left" : "");
      if (el._key !== k2) {
        el._key = k2;
        // (D108) the sheet's own box is kept from one drawing to the next: a phone's sheet keeps its
        // place when an answer is tapped (it jumped back to its top, the clue or the why under its
        // fold), and it rises once, not at every tap
        let box = el.firstElementChild;
        const q = key + ":" + (recap ? "recap" : left ? "left" : posOf(key, ids));
        const sy = box && el._q === q ? box.scrollTop : 0;
        if (!box) {
          box = document.createElement("div");
          el.appendChild(box);
        }
        box.className = "ck-in";
        el.classList.toggle("is-left", left); // (the one line: as wide as its words, no wider)
        box.innerHTML = recap ? recapHtml(key, ids, beat) : left ? leftHtml(key, ids) : blockHtml(key, ids, false);
        if (UI.feedbackDraw) UI.feedbackDraw(); // (35-feedback.js)
        box.scrollTop = sy;
        el._q = q;
        // the recap's first button takes the keyboard, as a card's does
        if (recap && !still()) {
          const first = el.querySelector(".ck-recap button.primary");
          if (first) requestAnimationFrame(() => first.focus({ preventScroll: true }));
        }
      }
      if (el.hidden) {
        el.hidden = false;
        document.body.classList.add("has-cksheet");
      }
      // (V9 final, art MUST-FIX 1) a wide screen: the sheet stands clear above the narration where the
      // two would meet (job.14, deep.7: it covered the narration's first line)
      let lift = "";
      const note = document.getElementById("note");
      // (D108) the one line a passed sheet leaves stands above the narration on a phone too (the
      // sheet itself covers it there, as before)
      if ((window.innerWidth > 760 || left) && note && !note.hidden && !document.body.classList.contains("no-notes")) {
        const nr = note.getBoundingClientRect(), sr = el.getBoundingClientRect();
        if (nr.height > 1 && (note.innerText || "").trim() && nr.right > sr.left && nr.left < sr.right) lift = Math.max(88, Math.round(window.innerHeight - nr.top + 12)) + "px";
      }
      if (el.style.bottom !== lift) el.style.bottom = lift;
      // (D108) how far the sheet stands above the window's bottom, for the room it may take (style.css)
      if (el.style.getPropertyValue("--ck-lift") !== lift) lift ? el.style.setProperty("--ck-lift", lift) : el.style.removeProperty("--ck-lift");
    }
    // the way back from a replay
    let back = document.getElementById("ckback");
    if (!back) {
      back = document.createElement("button");
      back.id = "ckback";
      back.type = "button";
      back.textContent = "↩ Back to the check";
      back.hidden = true;
      back.addEventListener("click", (e) => {
        e.stopPropagation();
        UI.checkReturn();
      });
      document.body.appendChild(back);
    }
    const showBack = !!CK.replayFrom && !(CK.replayFrom.id === sc.id && CK.replayFrom.beat === b);
    if (back.hidden === showBack) back.hidden = !showBack;
  };

  // ---- taps ----
  function blockOf(t) {
    const box = t.closest(".ck, .ck-recap, .ck-left");
    return box ? box.dataset.block : "";
  }
  function idsOfKey(key) {
    // (D129) Trace the change's where-to-look cases: "trace:<host>"
    if (key.indexOf("trace:") === 0) return TRACE.where(key.slice(6));
    if (key.startsWith("cases.")) return D.practice.items.find(it => "cases." + it.id === key)?.cases || [];
    // (D94) Training's Test yourself: "train.<row id>"
    if (key.indexOf("train.") === 0) {
      const r = (D.training || []).find((x) => "train." + x.id === key);
      return r && r.test && D.checks.byId("W." + r.test) ? ["W." + r.test] : [];
    }
    const [sid, bs] = key.split(".");
    const sc = D.byId && D.byId[sid];
    return sc ? idsOf(beatOf(sc, parseInt(bs, 10) || 0)) : [];
  }
  // (D108) a block closed (its last Done, or Skip): the keyboard goes to the way on, the card's main
  // button or Next (Training's own block leaves it where it is)
  function focusWayOn(key) {
    if (still() || key.indexOf("train.") === 0) return;
    const b = document.querySelector("#card:not([hidden]) :is(.cd-btns button.primary, .cd-title[tabindex])") || document.getElementById("b-next");
    if (b) b.focus({ preventScroll: true });
  }
  function redraw() {
    const sc = D.current();
    if (UI.refreshCard) UI.refreshCard(sc, D.state.beat);
    if (UI.refreshTraining) UI.refreshTraining();
    const el = document.getElementById("cksheet");
    if (el) el._key = "";
    UI.checkFrame();
  }
  function onClick(e) {
    const t = e.target.closest("[data-ck]");
    if (!t) return;
    e.stopPropagation();
    e.preventDefault();
    const act = t.dataset.ck;
    const key = blockOf(t) || keyOf(D.current(), D.state.beat);
    const ids = idsOfKey(key);
    // (D112) a double tap never answers, shows the answer, opens the codex or leaves the question
    const on = key + ":" + (ids.length ? ids[posOf(key, ids)] : "");
    if (UI.tapTwice(e, on)) return;
    // (any other tap that got this far was meant: what it brings up is new, and is never held back)
    if (act !== "pick" && act !== "show") UI.tapNote(null);
    // (D142) a pick on Trace the change's last task, opened again done: the new try's first move
    if ((act === "pick" || act === "show") && key.indexOf("trace:") === 0) TRACE.commit(key.slice(6));
    if (act === "hint") {
      const id = ids[posOf(key, ids)], y = placeOf(key);
      requested.add(id);
      if (UI.feedbackMiss) UI.feedbackMiss(id, null, true);
      redraw();
      focusIn(key, ".ck-opts button:not([disabled])");
      keepPlace(key, y);
      return;
    }
    if (act === "pick") {
      const i = posOf(key, ids), id = ids[i], c = D.checks.byId(id), j = parseInt(t.dataset.i, 10) || 0;
      CK.miss = CK.miss || {};
      // (D93) a first wrong pick on a question with a clue: the clue, not the answer (this visit only);
      // Hard questions keep a second retry.
      const ms = CK.miss[id] || [], room = hardMode() ? c.options.length - 1 : 1;
      if (CK.picks[id] == null && c && hintFor(c, j) && j !== c.answer && ms.length < room && !ms.includes(j) && !still()) {
        const y = placeOf(key);
        CK.miss[id] = ms.concat([j]);
        requested.delete(id);
        if (UI.feedbackMiss) UI.feedbackMiss(id, j, !hardMode()); // (35-feedback.js)
        CK.pos[key] = i;
        UI.tapNote(e, on);
        redraw();
        focusIn(key, ".ck-opts button:not([disabled])");
        // (D108) "Not quite", the clue and Show the answer in view (a phone's card kept them under its fold)
        // (D112) above the choices, which stay where they stood
        keepPlace(key, y);
        return;
      }
      const y = placeOf(key);
      if (CK.picks[id] == null) {
        CK.picks[id] = j;
        if (UI.feedbackAnswered) UI.feedbackAnswered(id, { pick: j, shown: false });
        creatureLeaves(id); // (D107)
        roleAnswered(c); // (D136)
      }
      CK.pos[key] = i;
      UI.tapNote(e, on);
      save();
      redraw();
      focusIn(key, ".ck-next");
      keepPlace(key, y); // (D108) the why and Next question in view; (D112) the choices where they stood
      return;
    }
    if (act === "show") {
      const i = posOf(key, ids), id = ids[i], y = placeOf(key);
      if (CK.picks[id] == null && CK.miss && CK.miss[id] && CK.miss[id].length) {
        CK.picks[id] = CK.miss[id][0];
        if (UI.feedbackAnswered) UI.feedbackAnswered(id, { pick: null, shown: true });
        creatureLeaves(id); // (D107)
        roleAnswered(D.checks.byId(id)); // (D136)
      }
      CK.pos[key] = i;
      UI.tapNote(e, on);
      save();
      redraw();
      focusIn(key, ".ck-next");
      keepPlace(key, y);
      return;
    }
    if (act === "term") {
      // (D108) the codex gives the keyboard back to this link when it closes
      if (UI.openTermAt) UI.openTermAt(t.dataset.term || "", t);
      return;
    }
    if (act === "next") {
      const i = posOf(key, ids), j = nextLeft(ids, i);
      if (j < 0 && key.startsWith("cases.")) return void UI.closeTraining();
      if (j < 0) CK.done[key] = true;
      else CK.pos[key] = j;
      if (j < 0 && key.indexOf("trace:") === 0) {
        TRACE.end(key.slice(6)); // (D129) the last case: done, and the way back has the keyboard
        save();
        redraw();
        const back = document.querySelector('#training:not([hidden]) [data-tr="close"]');
        if (back) return void back.focus({ preventScroll: true });
        return void focusWayOn(key);
      }
      save();
      redraw();
      // (D108) the keyboard follows: the next question's words (it was left nowhere, and the next key
      // moved the deck on with questions unasked); after the last one, the way on
      if (j < 0) focusWayOn(key);
      else {
        focusIn(key, ".ck-q");
        bring(key);
      }
      return;
    }
    if (act === "skip") {
      if (key.startsWith("cases.")) return void UI.closeTraining();
      CK.done[key] = true;
      if (key.indexOf("trace:") === 0) {
        TRACE.end(key.slice(6)); // (D129) Skip closes the whole exercise (and its panel)
        if (document.querySelector("#training:not([hidden]) .train-trace:not([hidden])") && UI.closeTraining) UI.closeTraining();
      }
      save();
      redraw();
      focusWayOn(key);
      return;
    }
    if (act === "take") {
      delete CK.done[key];
      const j = ids.findIndex((x) => CK.picks[x] == null);
      CK.pos[key] = j < 0 ? 0 : j;
      // (D108) on a story step the sheet comes back up at once
      const st = sheetStep();
      if (st && st.key === key) CK.raised = key;
      save();
      redraw();
      focusIn(key, ".ck-q");
      bring(key);
      return;
    }
    if (act === "back") return void (UI.backToFinal && UI.backToFinal());
    if (act === "again") return void (UI.askRestart ? UI.askRestart(t) : D.nav.restart()); // (D104) asks a second time
    if (act === "replay") {
      const [sid, bs] = String(t.dataset.step).split(".");
      if (!D.byId[sid]) return;
      // (D130) asked from inside the Training panel (Trace the change, a Test yourself): the panel
      // steps aside, so the step plays in sight, and Back to the check brings it back as it was
      CK.replayFrom = { id: D.current().id, beat: D.state.beat, panel: UI.trainingAside ? UI.trainingAside(t) : null };
      const target = D.byId[sid].beats[parseInt(bs, 10) || 0];
      // a replayed step's move is already done: it plays for you
      if (target && target.doit) D.state.done[sid + "." + (parseInt(bs, 10) || 0)] = D.state.done[sid + "." + (parseInt(bs, 10) || 0)] || "auto";
      D.nav.goto(sid, parseInt(bs, 10) || 0);
    }
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest && e.target.closest("#card [data-ck], #training [data-ck]")) onClick(e); // (D94) and Training's Test yourself
  });

  // back to the check (the chip, or Next on the replayed step)
  UI.checkReturn = function () {
    const from = CK.replayFrom;
    if (!from) return false;
    CK.replayFrom = null;
    D.nav.goto(from.id, from.beat);
    if (from.panel && UI.trainingBack) UI.trainingBack(from.panel); // (D130)
    return true;
  };
  // Next (90-boot.js asks first): on a replayed step, back to the check; on the final card while
  // its block waits, straight to the rows (what was not answered stays blank)
  // (D108) on a story step whose sheet has questions left: a replay of this very step ends (the sheet
  // is back); a sheet nobody has seen yet comes up first, even before the picture has played (Next
  // stays, once a visit); a sheet that is up is passed, and kept as skipped or not finished, so the
  // step says so with Take it when it is seen again
  UI.checkNext = function () {
    const sc = D.current(), b = D.state.beat;
    if (CK.replayFrom && !(CK.replayFrom.id === sc.id && CK.replayFrom.beat === b)) return UI.checkReturn();
    if (UI.checkPending()) {
      const look = UI.lookBackOpen(sc, b);
      CK.done[keyOf(sc, b)] = true;
      save();
      redraw();
      // (D180) from the look-back, the keyboard goes to the chapter's start's Go on (the question it was on is gone)
      if (look || sc.beats[b].card) focusWayOn(keyOf(sc, b));
      return true;
    }
    const st = sheetStep();
    if (st && !st.beat.recap && !still() && !finished(st.key)) {
      if (CK.replayFrom) {
        CK.replayFrom = null;
        CK.raised = st.key;
        redraw();
        focusIn(st.key, ".ck-q");
        return true;
      }
      CK.offered = CK.offered || Object.create(null);
      if (!blockEl(st.key)) return offerSheet(st);
      CK.done[st.key] = true;
      save();
    }
    return false;
  };
  // the sheet comes up now, its first question has the keyboard, and a hidden status says what it is
  function offerSheet(st) {
    CK.offered[st.key] = true;
    CK.raised = st.key;
    redraw();
    if (!focusIn(st.key, ".ck-q")) return false;
    if (UI.say) UI.say("Check yourself: " + st.ids.length + (st.ids.length === 1 ? " question" : " questions") + " on this step. Press again to go on without answering.");
    return true;
  }
  // (D108) a sheet with questions left asks for the viewer: Next does not breathe, nor say "Next"
  UI.checkWaits = function () {
    const st = sheetStep();
    return !!st && !finished(st.key) && !CK.replayFrom;
  };
  // the final card's block still waits (Next goes past it, not to Start again); (Version 12) so does
  // a story step's with a recap (Go deeper's last): Next goes past it to the recap row
  // (D180) and a chapter card's look-back (job.0's moment 1): Next shows the chapter's start, never the next step
  UI.checkPending = function () {
    const sc = D.current(), b = D.state.beat, beat = beatOf(sc, b);
    if (!(beat && idsOf(beat).length && !finished(keyOf(sc, b)))) return false;
    return !!((beat.card && beat.card.kind === "final") || (!beat.card && beat.recap) || UI.lookBackOpen(sc, b));
  };
  // (D104) a chapter card whose check nobody has touched (no pick, no miss, not skipped): the first
  // Space, Enter or Right brings its first question into view and gives it the keyboard, once a
  // visit; the next press goes on. The question itself takes the keyboard, not an option, so one
  // more Space never picks an answer by accident. True when it took the key press
  // (D108) the same on a story step with a sheet (job.14, rename.2): the sheet comes up for it, even
  // before the step's picture has played
  UI.checkOffer = function () {
    const sc = D.current(), b = D.state.beat, beat = beatOf(sc, b);
    if (still() || !beat) return false;
    if (!beat.card) {
      const st = sheetStep();
      CK.offered = CK.offered || Object.create(null);
      if (!st || st.beat.recap || finished(st.key) || CK.offered[st.key] || CK.replayFrom || !untouched(st.ids)) return false;
      return offerSheet(st);
    }
    if (beat.card.kind !== "chapter") return false;
    const ids = idsOf(beat), key = keyOf(sc, b);
    CK.offered = CK.offered || Object.create(null);
    if (!ids.length || finished(key) || CK.offered[key]) return false;
    if (!untouched(ids)) return false;
    const box = document.querySelector('#card:not([hidden]) .ck[data-block="' + key + '"]'), qn = box && box.querySelector(".ck-q");
    if (!qn) return false;
    CK.offered[key] = true;
    const pane = box.closest(".cd-scroll");
    if (pane) {
      const pr = pane.getBoundingClientRect(), br = box.getBoundingClientRect();
      if (br.top < pr.top || br.bottom > pr.bottom) pane.scrollTop += br.top - pr.top - 8;
    }
    qn.focus({ preventScroll: true });
    if (UI.say) UI.say("Chapter review. Tab to the answers. Use Skip review to continue.");
    return true;
  };
  // (D108) the deck's keys while the keyboard is inside an open block (30-ui.js onKey asks first).
  // On one of its buttons (an answer, Next question, a link) the arrows move between the block's
  // buttons and never the deck: Down on a plan's line went to the next step. Right or Page Down on
  // Next question presses it (the key that means "next" asks the next question). On the question's
  // words (where the keyboard lands after Next question) in a block already begun, Down or Right go
  // to its first answer, and Space, Enter or Page Down stay: one more key no longer drops the questions
  // left. A block nobody has touched keeps D104's promise: the next press goes on. True when the key
  // was taken (Space and Enter on a button are the button's own press, and not asked here)
  UI.checkKey = function (e) {
    const t = e.target, box = t && t.closest ? t.closest(".ck:not(.tr-box)") : null, k = e.key; // (D129) Trace the change keeps its own keys
    if (!box || still() || !/^(Arrow(Right|Left|Down|Up)|Page(Down|Up)|Home|End|Backspace| |Enter)$/.test(k)) return false;
    const onButton = t.tagName === "BUTTON" || t.tagName === "A";
    if (onButton && (k === " " || k === "Enter")) return false;
    if (t.classList.contains("ck-next") && (k === "ArrowRight" || k === "PageDown")) return t.click(), true;
    const inCode = !!t.closest(".ck-code");
    if (!onButton && !inCode && !box.closest(".cd-review") && untouched(idsOfKey(box.dataset.block || ""))) return false;
    // the buttons the arrows move between: the answers, then what follows them (Skip is a Tab away)
    // (D112) in that order whatever the page's: what came back after a tap stands above the answers
    const live = [...box.querySelectorAll("button:not([disabled]):not(.ck-skip)")].filter((x) => x.getClientRects().length);
    const list = live.filter((x) => x.closest(".ck-opts")).concat(live.filter((x) => !x.closest(".ck-opts")));
    const at = list.indexOf(t), fwd = k === "ArrowDown" || k === "ArrowRight", back = k === "ArrowUp" || k === "ArrowLeft";
    const to = fwd ? list[at + 1] : back && at > 0 ? list[at - 1] : null;
    if (to && (fwd || back)) {
      to.focus({ preventScroll: true });
      intoView(to);
    } else if (!onButton && !fwd && !back && UI.say) UI.say("Tab goes to the answers. Skip leaves the questions.");
    return true;
  };
  // (Version 12) Back to Mission complete: the final card's block is not asked again (its rows show)
  UI.checkSkip = function (id, b) {
    const sc = D.byId && D.byId[id], beat = beatOf(sc, b);
    if (!idsOf(beat).length) return;
    CK.done[keyOf(sc, b)] = true;
    save();
  };
  // any other way off a replayed step (Back, a deep link) ends the replay
  UI.checkLeave = function () {
    CK.replayFrom = null;
  };
  // for tools/walk.mjs and the audit: the block on show
  // Mission complete's celebration has been seen and the last questions asked for. Kept as a mark of its own: some of
  // those questions were asked elsewhere before, so an answer kept for one says nothing about the celebration
  const ASKED = "final-asked";
  UI.finalSeen = () => !!CK.done[ASKED];
  UI.finalAnswered = () => {
    const last = UI.finalStep();
    const ids = idsOf(beatOf(D.byId[last.id], last.beat));
    return ids.length > 0 && ids.every(id => CK.picks[id] != null);
  };
  UI.finalSeenNow = function () {
    CK.done[ASKED] = true;
    save();
  };
  UI.checkState = function () {
    const card = document.querySelector('#card:not([hidden]) .ck:not(.tr-box):not([data-block^="trace:"])'), sh = document.querySelector("#cksheet:not([hidden]) .ck");
    const box = card || sh;
    if (!box) return null;
    const key = box.dataset.block, ids = idsOfKey(key);
    return { key, where: card ? "card" : "sheet", ids, pos: posOf(key, ids), picks: Object.assign({}, CK.picks), done: !!CK.done[key], replay: !!CK.replayFrom };
  };

  // ---- (D129) Trace the change: rebuild a change's journey, one task a screen ----
  // (D139) Your own ticket's opening task (ticket.0's trace, or traceHard in Hard mode: 05-place.js T1 to T8), and
  // Training's "Any time" line (D130). Three tasks: put the stages in order (an order task: tap a stage to add it to
  // your order; tap a placed one, then another, to swap them; the same one again takes it out; a
  // mouse may drag; the keyboard: Enter picks a placed stage up, the arrows move it, Enter puts it
  // down), tap the one stage that changes the real warehouse (the sort task), then where to look
  // first (pick-one cases, drawn as any question's block under the key "trace:<host>"). "Check my
  // order" marks each place right (green) or to look at again (amber, never red); a clue first, then
  // Show the answer (Hard: the first miss of an order task says only "look again"). Never blocking:
  // Skip at any moment, and nothing counts. The ticket card's own (host "ticket.0") is kept in this
  // browser, "deck.trace", every access in try/catch; Training's is asked again and never kept.
  const TKEY = "deck.trace";
  const TRACE = (() => {
    const hosts = Object.create(null);
    const kept = (host) => host.indexOf("train.") !== 0;
    // the step that holds the exercise: (D139) your own ticket's card, ticket.0 (it was the final card's)
    const home = () => {
      for (const sc of D.order || []) for (const bt of sc.beats || []) if (Array.isArray(bt.trace)) return bt;
      return null;
    };
    const homeKey = () => {
      for (const sc of D.order || []) for (const [b, bt] of (sc.beats || []).entries()) if (Array.isArray(bt.trace)) return sc.id + "." + b;
      return "";
    };
    // the ticket card's tasks, or the extra exercise under the Training list (Deck.trainingTrace)
    const extra = (host) => (D.trainingTrace && host === "train." + D.trainingTrace.id ? D.trainingTrace : null);
    const ids = (host) => {
      const T = extra(host), bt = T ? { trace: T.tasks, traceHard: T.tasksHard } : home();
      if (!bt) return [];
      const list = UI.mode && UI.mode() === "hard" && Array.isArray(bt.traceHard) ? bt.traceHard : bt.trace;
      return list.filter((id) => D.checks.byId(id));
    };
    const tasks = (host) => ids(host).filter((id) => D.checks.byId(id).kind);
    const picks = (host) => ids(host).filter((id) => !D.checks.byId(id).kind);
    // the screens: each task, then the where-to-look cases together
    const screens = (host) => tasks(host).concat(picks(host).length ? ["where"] : []);
    function fresh() {
      // (D130) redo: moved since the last check (its marks stay where nothing moved, and the clue stays)
      return { i: 0, done: "", arr: {}, sort: {}, solved: {}, shown: {}, sel: {}, marks: {}, hints: {}, tries: {}, redo: {} };
    }
    // (D140) what load() read waits here until the step that holds the exercise is known: this file
    // loads before boot builds D.order (90-boot.js), so the host can only be found once it exists. It
    // was looked for at load and found nothing (""), so every reload lost the learner's order work
    let pending = null;
    function state(host) {
      apply();
      if (!hosts[host]) hosts[host] = fresh();
      return hosts[host];
    }
    // only what this file writes is taken back: the screen, done, each task's order or picks (option
    // indexes, each once), solved and shown. A task id the bank no longer has is never read
    function load() {
      try {
        const v = JSON.parse(localStorage.getItem(TKEY) || "null");
        pending = v && typeof v === "object" ? v : null;
      } catch (e) {
        pending = null;
      }
    }
    function apply() {
      if (!pending) return;
      const host = homeKey();
      if (!host) return; // D.order is not built yet: wait
      const v = pending;
      pending = null;
      const st = hosts[host] || (hosts[host] = fresh());
      if (Number.isInteger(v.i) && v.i >= 0 && v.i < 12) st.i = v.i;
      if (v.done === "done" || v.done === "skipped") st.done = v.done;
      const list = (x) => Array.isArray(x) && x.length <= 12 && x.every((n) => Number.isInteger(n) && n >= 0 && n < 12) && new Set(x).size === x.length;
      for (const k of ["arr", "sort"]) if (v[k] && typeof v[k] === "object") for (const [id, a] of Object.entries(v[k])) if (/^[A-Za-z0-9.]{1,12}$/.test(id) && list(a)) st[k][id] = a.slice();
      for (const k of ["solved", "shown"]) if (v[k] && typeof v[k] === "object") for (const [id, d] of Object.entries(v[k])) if (/^[A-Za-z0-9.]{1,12}$/.test(id) && d === true) st[k][id] = true;
    }
    // (D142) Do it again keeps Done until the new try's first move. Opened done (from the ticket card or
    // Practice), the exercise shows afresh, but what it held stays here, in this browser and in Practice's
    // words, until a move is made (any save of its own, or a pick on its last task: commit); closed with no
    // move (Close, Esc, Skip, a tap outside), it is done as it was (settle). One tap to look never loses it
    const again = Object.create(null);
    function hold(host) {
      const key = whereKey(host);
      again[host] = { st: hosts[host], picks: Object.fromEntries(whereIds(host).filter((id) => CK.picks[id] != null).map((id) => [id, CK.picks[id]])), done: !!CK.done[key], pos: CK.pos[key] };
    }
    function commit(host) {
      delete again[host];
    }
    function settle(host) {
      const a = again[host];
      if (!a) return false;
      delete again[host];
      hosts[host] = a.st;
      Object.assign(CK.picks, a.picks);
      if (a.done) CK.done[whereKey(host)] = true;
      if (a.pos != null) CK.pos[whereKey(host)] = a.pos;
      return true;
    }
    function save(host) {
      if (still() || !kept(host)) return;
      commit(host); // (D142) a move: the new try is under way, and what it held is let go
      const st = state(host), known = (o) => Object.fromEntries(Object.entries(o).filter(([id]) => !!D.checks.byId(id)));
      try {
        localStorage.setItem(TKEY, JSON.stringify({ i: st.i, done: st.done, arr: known(st.arr), sort: known(st.sort), solved: known(st.solved), shown: known(st.shown) }));
      } catch (e) {}
    }
    const whereKey = (host) => "trace:" + host;
    const whereIds = (host) => picks(host).map((id) => (kept(host) ? id : "W." + id));
    // where the learner is: the screen kept, never past the last
    const at = (host) => Math.min(state(host).i, Math.max(0, screens(host).length - 1));
    const finished = (host, id) => !!(state(host).solved[id] || state(host).shown[id]);
    const allDone = (host) => tasks(host).every((id) => finished(host, id)) && whereIds(host).every((id) => CK.picks[id] != null);
    const sayIt = (t) => UI.say && UI.say(t);
    // a drag only where there is a mouse: a finger's touch on a draggable tile can start the browser's
    // own drag, and a tap is all a finger needs
    const mouse = () => {
      try {
        return matchMedia("(pointer: fine)").matches;
      } catch (e) {
        return false;
      }
    };
    const name = (c, j) => String(c.options[j]).replace(/`/g, "");

    // ---- drawing ----
    function tileHtml(c, j, attrs, cls, label, num) {
      return (
        '<button type="button" class="tr-tile' + (cls ? " " + cls : "") + '" ' + attrs + (mouse() ? ' draggable="true"' : "") + ' aria-label="' + esc(label) + '">' +
        (num ? '<span class="tr-n" aria-hidden="true">' + num + "</span>" : "") +
        '<span class="tr-t"><span class="ck-o">' + rich(c.options[j]) + '</span><span class="ck-sub">' + rich((c.sub || [])[j] || "") + "</span></span></button>"
      );
    }
    function linksHtml(c) {
      const links = c.replay
        .map((r) => {
          const w = stepWords(r);
          return w ? '<button type="button" class="ck-replay" data-ck="replay" data-step="' + esc(r) + '">↺ ' + esc(w.label) + " · " + esc(w.words) + "</button>" : "";
        })
        .join("");
      return links ? '<p class="ck-links"><span class="ck-again">Look again:</span>' + links + "</p>" : "";
    }
    // (D130) what comes back after a check: the why and Next task (the steps to look again at come
    // after the stages, so the order on show is what is seen); or, after a wrong check, the clue and
    // Show the answer, which stay while the stages are moved again, until the next check
    function feedback(host, c, last) {
      const st = state(host), tries = st.tries[c.id] || 0;
      if (finished(host, c.id))
        return (
          '<div class="ck-fb"><p class="ck-why ' + (st.shown[c.id] ? "fail" : "pass") + '"><b>' + (st.shown[c.id] ? "The answer is on show." : "Right.") + "</b> " + rich(c.why) + "</p>" +
          '<p class="ck-go"><button type="button" class="ck-next" data-tr="next">' + (last ? "Done" : "Next task ›") + "</button></p></div>"
        );
      if (!tries) return "";
      const wrong = c.kind === "sort" && st.marks[c.id]?.find(j => j !== c.answer);
      const what = c.kind === "order" ? "Green places are right. Check the amber ones again." : "Choose one stage.";
      if (hardMode() && !st.hints[c.id])
        return '<div class="ck-fb"><p class="ck-why clue">Not quite.</p><button type="button" class="ck-show" data-tr="hint">Ask for a clue</button></div>';
      return (
        '<div class="ck-fb"><p class="ck-why clue"><b>Not quite. A clue:</b> ' + rich(hintFor(c, wrong)) + " " + what + "</p>" +
        '<p class="ck-go ck-cluego"><button type="button" class="ck-show" data-tr="show">Show the answer</button></p></div>'
      );
    }
    // (D130) why before how: the first screen says what tracing a change is for, before its ask.
    // (D140) and, plainly, that this warm-up shows which answers are right, as your ticket's stages never do
    const valueHtml = (host, k) =>
      k === 0 ? '<p class="tr-value">When something goes wrong, knowing the stages in order tells you where to look first.</p>' + (extra(host) ? "" : '<p class="tr-marks">Unlike your ticket\'s own stages, this warm-up shows which answers are right.</p>') : "";
    // (D140) the head names the task, never "N OF M": it is your own ticket's opening task, where nothing is counted
    // (D168) a task may name itself and what it orders (T11: "A SETTING'S PATH", a place), so a setting's path never
    // reads as the stages task again
    const taskName = (c) => c.head || (c.kind === "order" ? "THE STAGES IN ORDER" : "WHAT CHANGES THE WAREHOUSE");
    const item = (c) => c.item || "stage";
    function headHtml(host, c) {
      return '<p class="ck-head"><span class="ck-count"><i class="ck-kind">TRACE THE CHANGE · </i>' + taskName(c) + '</span><button type="button" class="ck-skip" data-tr="skip">Skip</button></p>';
    }
    function orderHtml(host, c, k, n) {
      const st = state(host), arr = (st.arr[c.id] || []).filter((j) => j < c.options.length), N = c.options.length;
      const pool = (c.show || c.options.map((_, j) => j)).filter((j) => !arr.includes(j));
      const marks = st.marks[c.id], sel = st.sel[c.id], done = finished(host, c.id);
      const slots = arr
        .map((j, s) => {
          // (D130) blue wins: a stage picked up is blue on a marked place too; a place moved since the
          // check has no mark (null), an untouched one keeps its green or amber
          const m = marks && (!hardMode() || st.hints[c.id]) ? marks[s] : null;
          const cls = sel === s ? "sel" : done || m === true ? "ok" : m === false ? "look" : "";
          const label = "Place " + (s + 1) + " of " + N + ": " + name(c, j) + (done ? "" : sel === s ? ". Picked up: the arrow keys move it, Enter puts it down." : ". Press to pick it up and move it.");
          return '<li data-tr-at="' + s + '">' + tileHtml(c, j, 'data-tr="slot" data-k="' + s + '"' + (done ? " disabled" : ""), cls.trim(), label, String(s + 1)) + "</li>";
        })
        .join("");
      const gap = arr.length < N ? '<li class="tr-gap" data-tr-at="' + arr.length + '"><span class="tr-n" aria-hidden="true">' + (arr.length + 1) + "</span><span>" + (arr.length ? "Tap the next " + item(c) + " below" : "Tap the " + item(c) + " that comes first") + "</span></li>" : "";
      const poolHtml = pool.length
        ? '<p class="tr-label" id="tr-left-' + esc(host) + '">' + esc(c.pool || "Stages to place") + '</p><ul class="tr-pool" data-tr-pool="1" aria-labelledby="tr-left-' + esc(host) + '">' +
          pool.map((j) => "<li>" + tileHtml(c, j, 'data-tr="add" data-j="' + j + '"', "", "Not placed yet: " + name(c, j) + ". Press to put it at place " + (arr.length + 1) + ".", "") + "</li>").join("") +
          "</ul>"
        : "";
      const check = !done && !pool.length && (!marks || st.redo[c.id]) ? '<p class="ck-go"><button type="button" class="ck-next" data-tr="check">Check my order</button></p>' : "";
      return (
        headHtml(host, c) +
        valueHtml(host, k) +
        '<p class="ck-lead">' + richQ(c.lead) + "</p>" +
        '<p class="ck-q" tabindex="-1">' + richQ(c.q) + "</p>" +
        (done ? "" : '<p class="tr-how">Tap a ' + item(c) + ' to add it to your order. To swap two, tap one, then the other; tap one twice to take it out.</p>') +
        feedback(host, c, k === n - 1) +
        '<ol class="tr-slots" aria-label="Your order">' + slots + gap + "</ol>" +
        poolHtml + check + (done ? linksHtml(c) : "")
      );
    }
    function sortHtml(host, c, k, n) {
      const st = state(host), on = st.sort[c.id] || [], marks = st.marks[c.id], done = finished(host, c.id);
      const rows = c.options
        .map((_, j) => {
          const picked = on.includes(j);
          // (D130) marks: the stages picked at the last check; one picked since is blue, unmarked
          const m = (!hardMode() || st.hints[c.id]) && picked && Array.isArray(marks) && marks.includes(j);
          const cls = done ? (j === c.answer ? "ok" : "") : m ? (j === c.answer ? "ok" : "look") : picked ? "on" : "";
          return '<li><button type="button" class="tr-tile' + (cls.trim() ? " " + cls.trim() : "") + '" data-tr="toggle" data-j="' + j + '" aria-pressed="' + (done ? j === c.answer : picked) + '"' + (done ? " disabled" : "") + ">" +
            '<span class="tr-n" aria-hidden="true">' + (j + 1) + '</span><span class="tr-t"><span class="ck-o">' + rich(c.options[j]) + '</span><span class="ck-sub">' + rich((c.sub || [])[j] || "") + "</span></span></button></li>";
        })
        .join("");
      const check = !done && on.length && (!marks || st.redo[c.id]) ? '<p class="ck-go"><button type="button" class="ck-next" data-tr="check">Check my picks</button></p>' : "";
      return (
        headHtml(host, c) +
        valueHtml(host, k) +
        '<p class="ck-lead">' + richQ(c.lead) + "</p>" +
        '<p class="ck-q" tabindex="-1">' + richQ(c.q) + "</p>" +
        feedback(host, c, k === n - 1) +
        '<ol class="tr-slots tr-sort" aria-label="The stages, in order">' + rows + "</ol>" + check + (done ? linksHtml(c) : "")
      );
    }
    // the final card's line: the way in, one quiet button (the card keeps its one primary). Never a
    // count: not begun, not finished, skipped, or done (and Do it again)
    const begunAt = (host) => {
      const st = state(host);
      return tasks(host).some((id) => finished(host, id) || (st.arr[id] || []).length || (st.sort[id] || []).length) || whereIds(host).some((id) => CK.picks[id] != null);
    };
    // (D141) Practice's words for it: "none" (not begun, or skipped with nothing done), "part" or "done"
    // (D142) a new try with no move made yet is still done
    const phase = (host) => (again[host] || (state(host).done && allDone(host)) ? "done" : begunAt(host) ? "part" : "none");
    function cardLine(host) {
      const st = state(host);
      const begun = begunAt(host);
      // (D130) "your warehouse's": both routes end at `dev-data-science`, and the first task goes back to
      // the first ticket (after the final check's "your first solo feature", "your change" read as that)
      // (D139) on your own ticket's card: its opening task, before you meet the stages yourself. (D140) Said
      // as a warm-up: it shows which answers are right (its first screen says so), the ticket's stages never do
      // (D142) the words, then the way in on a row of its own, a 44px quiet button (as Keep practising's rows
      // are): a "·" joined them, and on a phone it ended one line with the button alone on the next
      const [words, btn] = phase(host) === "done" ? ["✓ Trace the change · done", "Do it again"] : st.done === "skipped" ? ["Trace the change · skipped", "Take it"] : begun ? ["Trace the change · not finished", "Go on with it"] : ["Before you start, a warm-up: a change's stages, in order.", "Trace the change"];
      return '<p class="ck-doneline has-take tr-line"><span>' + words + '</span><button type="button" data-tr="open">' + btn + "</button></p>";
    }
    // the panel's last view: done, and the way back to the card
    // (D141) its way back says where it goes: Practice, Mission complete or your ticket's card
    const endHtml = () =>
      '<div class="tr-box ck tr-end"><p class="ck-why pass"><b>Done.</b> You put a change\'s stages in order, found the one that changes the real warehouse, and chose where to look first.</p>' +
      '<p class="ck-go"><button type="button" class="ck-next" data-tr="close">' + esc((UI.traceBackSay && UI.traceBackSay()) || "Back to your ticket") + "</button></p></div>";
    // html(host, where): where "card", the final card's line; "gate", the same line over the final
    // check's first question, while the exercise is neither skipped nor done (D130); "panel", the
    // exercise in the Training panel (then its last view); anything else, Training's line: the
    // exercise, or "" once closed
    function html(host, where) {
      const list = screens(host);
      if (!list.length) return "";
      if (where === "card") return cardLine(host);
      const st = state(host);
      if (where === "gate") return st.done ? "" : cardLine(host).replace('class="', 'class="tr-gate ');
      if (st.done) return where === "panel" ? endHtml() : extra(host) ? '<p class="ck-doneline">✓ Done. You put a setting\'s path in order.</p>' : "";
      const k = at(host), scr = list[k];
      if (scr === "where") {
        const ids = whereIds(host), key = whereKey(host);
        if (!ids.length || CK.done[key]) return where === "panel" ? endHtml() : extra(host) ? '<p class="ck-doneline">✓ Done. You put a setting\'s path in order.</p>' : "";
        return '<div class="tr-wrap" data-tr-host="' + esc(host) + '">' + blockHtml(key, ids, false) + "</div>";
      }
      const c = D.checks.byId(scr);
      return '<div class="tr-box ck" data-tr-host="' + esc(host) + '" data-tr-task="' + esc(c.id) + '">' + (c.kind === "order" ? orderHtml(host, c, k, list.length) : sortHtml(host, c, k, list.length)) + "</div>";
    }

    // ---- moves ----
    const boxOf = (host) => [...document.querySelectorAll('[data-tr-host="' + host + '"]')].find((x) => x.getClientRects().length) || null;
    // (D130) stay: a tap on a placed stage never scrolls the panel, so a second tap meets the same stage
    function redrawKeep(host, sel, stay) {
      redraw();
      const box = boxOf(host), el = box && sel ? box.querySelector(sel) : null;
      const go = el || (box && box.querySelector(".tr-pool button, .tr-slots button:not([disabled]), .ck-next, .ck-q"));
      if (go && !still()) go.focus({ preventScroll: true });
      if (go && !stay) intoView(go);
    }
    // (D130) the task passed or shown: the why from its first line, then Next task and the order under it
    function whyInView(host) {
      const box = boxOf(host), fb = box && box.querySelector(".ck-fb");
      if (fb && !still()) intoView(fb, true);
    }
    // (D130) a move after a check: the places that changed lose their marks (an order), or a stage no
    // longer picked loses its own (the sort); the rest keep theirs, and the clue stays, until the next
    // check. `before`: the order as it stood
    function moved(host, c, before) {
      const st = state(host), m = st.marks[c.id];
      if (Array.isArray(m)) {
        st.redo[c.id] = true;
        if (c.kind === "order") st.marks[c.id] = (st.arr[c.id] || []).map((j, s) => (before && before[s] === j && m[s] != null ? m[s] : null));
        else st.marks[c.id] = m.filter((j) => (st.sort[c.id] || []).includes(j));
      }
      save(host);
    }
    // its way in, from the ticket card's line or (D141) from Practice: done, Do it again starts it afresh;
    // skipped or not finished, on from the first task left. `from`: the control that opened it
    function go(host, from) {
      const st = state(host), list = screens(host);
      const open = () => UI.openTrace && UI.openTrace(from && from.closest && from.closest("#card .tr-line") ? null : from);
      // (D142) a new try with no move made yet, opened again: as it is
      if (again[host]) return void open();
      if (st.done && allDone(host)) {
        // (D142) afresh on screen; what it held is kept until the first move (hold, commit, settle)
        hold(host);
        hosts[host] = fresh();
        for (const id of whereIds(host)) delete CK.picks[id];
        if (CK.miss) for (const id of whereIds(host)) delete CK.miss[id];
        delete CK.pos[whereKey(host)];
        delete CK.done[whereKey(host)];
        return void open();
      }
      const first = list.findIndex((id) => (id === "where" ? whereIds(host).some((x) => CK.picks[x] == null) : !finished(host, id)));
      state(host).i = first < 0 ? 0 : first;
      state(host).done = "";
      delete CK.done[whereKey(host)];
      save(host);
      open();
    }
    function act(host, t, e) {
      const st = state(host), list = screens(host), k = at(host), c = D.checks.byId(list[k]);
      const a = t.dataset.tr;
      const panel = !!t.closest(".train-trace");
      // (D142) Skip on a new try with no move made: it is done as it was
      if (a === "skip" && again[host]) {
        settle(host);
        if (panel && UI.closeTraining) UI.closeTraining();
        redraw();
        return;
      }
      if (a === "skip") {
        st.done = "skipped";
        save(host);
        if (panel && UI.closeTraining) UI.closeTraining();
        redraw();
        return;
      }
      if (a === "close") {
        if (UI.closeTraining) UI.closeTraining();
        return;
      }
      if (a === "open") return void go(host, t);
      if (!c) return;
      const before = (st.arr[c.id] || []).slice(), arr = (st.arr[c.id] = before.slice());
      const N = c.options.length;
      if (a === "add") {
        const j = parseInt(t.dataset.j, 10);
        if (!(j >= 0 && j < N) || arr.includes(j)) return;
        arr.push(j);
        st.sel[c.id] = null;
        moved(host, c, before);
        sayIt(name(c, j) + ", place " + arr.length + " of " + N + ".");
        redrawKeep(host, arr.length < N ? ".tr-pool button" : '[data-tr="check"]');
        return;
      }
      if (a === "slot") {
        const s = parseInt(t.dataset.k, 10), sel = st.sel[c.id];
        if (!(s >= 0 && s < arr.length)) return;
        const keys = !e || !e.detail; // a key press: Enter picks up and puts down; a tap twice takes out
        if (sel == null) {
          st.sel[c.id] = s;
          sayIt(keys ? "Picked up " + name(c, arr[s]) + ", place " + (s + 1) + ". The arrow keys move it; Enter puts it down." : "Picked up " + name(c, arr[s]) + ". Tap another stage to swap them, or tap it again to take it out.");
        } else if (sel === s) {
          st.sel[c.id] = null;
          if (keys) sayIt("Put down at place " + (s + 1) + ".");
          else {
            const j = arr.splice(s, 1)[0];
            moved(host, c, before);
            sayIt(name(c, j) + " is back with the stages to place.");
            redrawKeep(host, ".tr-pool button");
            return;
          }
        } else {
          [arr[sel], arr[s]] = [arr[s], arr[sel]];
          st.sel[c.id] = null;
          moved(host, c, before);
          sayIt(name(c, arr[s]) + " is now place " + (s + 1) + ", " + name(c, arr[sel]) + " place " + (sel + 1) + ".");
        }
        save(host);
        redrawKeep(host, '[data-tr="slot"][data-k="' + s + '"]', true);
        return;
      }
      if (a === "toggle") {
        const j = parseInt(t.dataset.j, 10), on = (st.sort[c.id] = (st.sort[c.id] || []).slice());
        if (!(j >= 0 && j < N)) return;
        const w = on.indexOf(j);
        if (w < 0) on.push(j);
        else on.splice(w, 1);
        moved(host, c, before);
        redrawKeep(host, '[data-tr="toggle"][data-j="' + j + '"]');
        // (D130) and the way on in sight: a short phone kept Check my picks under the panel's edge
        const bx = boxOf(host), go = bx && bx.querySelector('[data-tr="check"]');
        if (go) intoView(go);
        return;
      }
      if (a === "hint") {
        st.hints[c.id] = true;
        redrawKeep(host, '[data-tr="show"]');
        whyInView(host);
        return;
      }
      if (a === "check") {
        st.hints[c.id] = false;
        let right;
        if (c.kind === "order") {
          st.marks[c.id] = arr.map((j, s) => j === s);
          right = arr.length === N && st.marks[c.id].every(Boolean);
        } else {
          const on = st.sort[c.id] || [];
          st.marks[c.id] = on.slice();
          right = on.length === 1 && on[0] === c.answer;
        }
        st.redo[c.id] = false;
        if (right) st.solved[c.id] = true;
        else st.tries[c.id] = (st.tries[c.id] || 0) + 1;
        roleAnswered(c); // (D136) a task checked, right or not, is answered
        save(host);
        // (D139) never a count, spoken either: what the colours mean
        sayIt(right ? "Right." : !hardMode() && c.kind === "order" ? "Not quite yet. Green places are right; amber ones need another look." : "Not quite.");
        redrawKeep(host, right ? '[data-tr="next"]' : ".ck-show, .tr-slots button");
        if (right) whyInView(host);
        return;
      }
      if (a === "show") {
        if (c.kind === "order") st.arr[c.id] = c.options.map((_, j) => j);
        else st.sort[c.id] = [c.answer];
        st.shown[c.id] = true;
        st.sel[c.id] = null;
        st.marks[c.id] = null;
        st.redo[c.id] = false;
        roleAnswered(c); // (D136)
        save(host);
        redrawKeep(host, '[data-tr="next"]');
        whyInView(host);
        return;
      }
      if (a === "next") {
        if (k >= list.length - 1) st.done = "done";
        else st.i = k + 1;
        save(host);
        if (st.done) {
          if (panel) return void redrawKeep(host, '[data-tr="close"]');
          redraw();
          focusWayOn(host);
          return;
        }
        redrawKeep(host, ".ck-q");
        const box = boxOf(host);
        if (box) intoView(box, true);
      }
    }
    // the arrows inside an order task: a picked-up stage moves; otherwise the keyboard moves between
    // the exercise's buttons. Delete or Backspace takes a placed stage out. The deck's own keys never
    // see these (it is listened for first)
    function onKey(e) {
      const t = e.target, box = t && t.closest ? t.closest(".tr-box") : null;
      if (!box || still()) return;
      const k = e.key, host = box.dataset.trHost, c = D.checks.byId(box.dataset.trTask);
      if (!c || !/^(Arrow(Up|Down|Left|Right)|Delete|Backspace|Escape)$/.test(k)) return;
      const st = state(host), before = (st.arr[c.id] || []).slice(), arr = (st.arr[c.id] = before.slice());
      const s = t.dataset && t.dataset.tr === "slot" ? parseInt(t.dataset.k, 10) : -1;
      // Esc puts a picked-up stage down; with none picked up it is the panel's (it closes)
      if (k === "Escape" && st.sel[c.id] == null) return;
      e.preventDefault();
      e.stopPropagation();
      if (k === "Escape") {
        st.sel[c.id] = null;
        redrawKeep(host, s >= 0 ? '[data-tr="slot"][data-k="' + s + '"]' : null);
        return;
      }
      if ((k === "Delete" || k === "Backspace") && s >= 0) {
        const j = arr.splice(s, 1)[0];
        st.sel[c.id] = null;
        moved(host, c, before);
        sayIt(name(c, j) + " is back with the stages to place.");
        redrawKeep(host, ".tr-pool button");
        return;
      }
      const fwd = k === "ArrowDown" || k === "ArrowRight";
      if (s >= 0 && st.sel[c.id] === s && (fwd || k === "ArrowUp" || k === "ArrowLeft")) {
        const to = fwd ? s + 1 : s - 1;
        if (to < 0 || to >= arr.length) return;
        [arr[s], arr[to]] = [arr[to], arr[s]];
        st.sel[c.id] = to;
        moved(host, c, before);
        sayIt(name(c, arr[to]) + ", now place " + (to + 1) + " of " + c.options.length + ".");
        redrawKeep(host, '[data-tr="slot"][data-k="' + to + '"]');
        return;
      }
      if (k === "Delete" || k === "Backspace") return;
      const all = [...box.querySelectorAll("button:not([disabled]):not(.ck-skip)")].filter((x) => x.getClientRects().length);
      const i = all.indexOf(t), to = fwd ? all[i + 1] : i > 0 ? all[i - 1] : null;
      if (to) {
        to.focus({ preventScroll: true });
        intoView(to);
      }
    }
    document.addEventListener("keydown", onKey, true);
    // a mouse may drag a stage: onto a placed one (they swap, or a new one goes in there), onto the
    // next empty place (it goes last), or back onto the stages to place (it comes out)
    let drag = null;
    document.addEventListener("dragstart", (e) => {
      const t = e.target.closest && e.target.closest(".tr-box .tr-tile");
      if (!t || t.disabled) return;
      drag = { host: t.closest(".tr-box").dataset.trHost, from: t.dataset.tr, k: parseInt(t.dataset.k, 10), j: parseInt(t.dataset.j, 10) };
      try {
        e.dataTransfer.setData("text/plain", "stage");
        e.dataTransfer.effectAllowed = "move";
      } catch (x) {}
    });
    document.addEventListener("dragover", (e) => {
      if (drag && e.target.closest && e.target.closest(".tr-box .tr-slots, .tr-box .tr-pool")) e.preventDefault();
    });
    document.addEventListener("drop", (e) => {
      if (!drag || !e.target.closest) return;
      const box = e.target.closest(".tr-box");
      const d = drag;
      drag = null;
      if (!box || box.dataset.trHost !== d.host) return;
      e.preventDefault();
      const c = D.checks.byId(box.dataset.trTask), st = state(d.host);
      if (!c || c.kind !== "order") return;
      const before = (st.arr[c.id] || []).slice(), arr = (st.arr[c.id] = before.slice());
      const li = e.target.closest("[data-tr-at]"), to = li ? parseInt(li.dataset.trAt, 10) : -1;
      if (e.target.closest(".tr-pool")) {
        if (d.from === "slot" && d.k >= 0 && d.k < arr.length) arr.splice(d.k, 1);
      } else if (to >= 0) {
        if (d.from === "slot" && d.k >= 0 && d.k < arr.length) {
          if (to < arr.length) [arr[d.k], arr[to]] = [arr[to], arr[d.k]];
          else arr.push(arr.splice(d.k, 1)[0]);
        } else if (d.from === "add" && d.j >= 0 && !arr.includes(d.j)) arr.splice(Math.min(to, arr.length), 0, d.j);
      } else return;
      st.sel[c.id] = null;
      moved(d.host, c, before);
      redraw();
    });
    document.addEventListener("dragend", () => (drag = null));
    document.addEventListener("click", (e) => {
      const t = e.target.closest && e.target.closest("[data-tr]");
      if (!t || !t.closest("#card, #training")) return;
      const wrap = t.closest("[data-tr-host]");
      const host = wrap ? wrap.dataset.trHost : keyOf(D.current(), D.state.beat);
      e.stopPropagation();
      e.preventDefault();
      // (D112) a double tap never takes back what the first tap did. (D130) Except the one the screen
      // asks for: "tap one twice to take it out", the second tap on the stage the first picked up
      const on = "tr:" + host + ":" + at(host) + ":" + (t.dataset.k || t.dataset.j || t.dataset.tr);
      const cur = D.checks.byId(screens(host)[at(host)] || ""), meant = !!cur && t.dataset.tr === "slot" && state(host).sel[cur.id] === parseInt(t.dataset.k, 10);
      if (!meant && UI.tapTwice(e, on)) return;
      UI.tapNote(e, on);
      act(host, t, e);
    });
    return {
      html,
      homeKey,
      // (D141) Practice's row: its state in words, and its way in (the kept exercise, your own ticket's)
      phase: () => (homeKey() && screens().length ? phase(homeKey()) : "none"),
      go: (from) => {
        const host = homeKey();
        if (host && screens(host).length) go(host, from);
        return !!host;
      },
      where: (host) => whereIds(host),
      count: () => screens().length,
      // (D142) Do it again's hold: what a new try with no move yet still keeps (the checks' own save writes
      // it back), its first move (a pick on the last task), and its close with no move
      held() {
        const out = { picks: {}, done: {} };
        for (const h in again) {
          Object.assign(out.picks, again[h].picks);
          if (again[h].done) out.done[whereKey(h)] = true;
        }
        return out;
      },
      commit,
      settle() {
        let any = false;
        for (const h of Object.keys(again)) any = settle(h) || any;
        if (any) redraw();
        return any;
      },
      // the last case's Done, or Skip on a case: the exercise is closed
      end(host) {
        state(host).done = "done";
        if (!allDone(host)) state(host).done = "skipped";
        save(host);
      },
      reset(key) {
        if (kept(key)) return;
        delete hosts[key];
        for (const id of whereIds(key)) {
          delete CK.picks[id];
          if (CK.miss) delete CK.miss[id];
        }
        delete CK.done[whereKey(key)];
        delete CK.pos[whereKey(key)];
      },
      forget() {
        pending = null;
        for (const h of Object.keys(hosts)) delete hosts[h];
        for (const h of Object.keys(again)) delete again[h]; // (D142)
        try {
          localStorage.removeItem(TKEY);
        } catch (e) {}
      },
      load,
      state: (host) => {
        const list = screens(host), st = state(host), k = at(host), id = list[k], c = id && id !== "where" ? D.checks.byId(id) : null;
        return { host, screens: list, at: k, task: id || "", kind: c ? c.kind : id === "where" ? "where" : "", arr: c ? (st.arr[c.id] || []).slice() : [], sort: c ? (st.sort[c.id] || []).slice() : [], sel: c ? st.sel[c.id] : null, marks: c ? st.marks[c.id] : null, solved: c ? finished(host, c.id) : false, done: st.done, tries: c ? st.tries[c.id] || 0 : 0 };
      },
    };
  })();
  UI.traceState = TRACE.state; // for tools/walk.mjs
  UI.traceHost = TRACE.homeKey; // (D139) the step that holds the exercise: your own ticket's card
  UI.traceHtml = TRACE.html; // (30-ui.js: the Training panel's Trace the change)
  UI.tracePhase = TRACE.phase; // (D141) Practice's words: "none", "part", "done"
  UI.traceGo = TRACE.go; // (D141) Practice's way in
  UI.traceSettle = TRACE.settle; // (D142) the panel closed with no move made on a new try: done, as it was
  TRACE.load();

  load();
})();
