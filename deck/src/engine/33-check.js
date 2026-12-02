// 33-check.js: "Check yourself" and the final check (ROUND8.md D47; ROUND8-INTERACTION 5.5).
//
// A step carries its checks by id (Deck.checks, 05-model.js): check: ["C1.1", "C1.2"]. They are
// drawn as one block, one question at a time:
//   - on a chapter card (job.0, trouble.0): inside the card's sheet, under the Done row;
//   - on a story step (job.10): its own bottom sheet, once the step's picture has played (S.p 1);
//   - on the final card (end.0): chapter 3's questions, then the final check's, in place of the
//     goals' rows, which come once the block is done or skipped, with the score under them.
// Never blocking: Skip, Next, Go on or a swipe at any moment goes on, and what was not answered
// stays blank (never marked wrong). After a pick: the right option green, a wrong pick red, the
// why, and one replay link per step that taught it ("↺ step 6 · Your entry meets the code.").
// A replay link goes to that step and plays it; "↩ Back to the check" (and Next) come back.
// Private: the picks live only in this browser, localStorage "deck.check", every access in
// try/catch; nothing is sent anywhere. Start from the beginning and Start again clear them.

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
  const tint = (t) =>
    esc(t)
      .replace(/^(\s*)(-\/\+|[+~-])(?= )/, (m, s, k) => s + '<b class="pm ' + ({ "+": "add", "~": "chg" }[k] || "del") + '">' + k + "</b>")
      .replace(/ -&gt; /g, ' <b class="pm chg">-&gt;</b> ');
  // (D105) a stack of options, one a row, when one holds a long name that must not break (a path)
  const stacked = (c) => c.options.some((t) => /[/`]/.test(t) || t.split(" ").some((w) => w.length > 15));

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
      localStorage.setItem(KEY, JSON.stringify({ picks: keep(CK.picks), done: keep(CK.done) }));
    } catch (e) {}
  }
  UI.checksForget = function () {
    for (const k of Object.keys(CK.picks)) delete CK.picks[k];
    for (const k of Object.keys(CK.done)) delete CK.done[k];
    for (const k of Object.keys(CK.pos)) delete CK.pos[k];
    CK.replayFrom = null;
    CK.offered = null; // (D104) a fresh visit: a card's untouched check is offered again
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
  // the question: from the steps before the saved place, the latest chapter's; one answered wrong
  // first, else one never answered, else the latest one. Worked out once a visit
  function warmUp() {
    if (CK.warm !== undefined) return CK.warm;
    const key = D.state && D.state.resumeKey, n = UI.resumeAt || 0;
    if (!key || n <= 1 || !D.order || !D.checks) return null;
    CK.warm = null;
    const [rid, rb] = String(key).split(".");
    const ri = D.order.findIndex((s) => s.id === rid);
    const pool = [];
    for (let i = 0; i <= ri; i++)
      D.order[i].beats.forEach((bt, b) => {
        if (i === ri && b > (parseInt(rb, 10) || 0)) return;
        if (Array.isArray(bt.check)) for (const id of bt.check) if (D.checks.byId(id) && !D.checks.byId(id).final) pool.push(id);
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

  // the block's html: one question, its options; after a pick, the why, the replay links, Next question
  function blockHtml(key, ids, final) {
    const i = posOf(key, ids), id = ids[i], c = D.checks.byId(id);
    const inFinal = c.final; // (D71: one count for the card, so the final and chapter lists are no longer counted apart)
    // (D71) one count for the whole card (the final card holds chapter 3's questions, then the final
    // check's: two counts, "1 of 3" then "1 of 5", read as a wrong number); the question's kind beside it
    // (a phone drops the words before the count, so the count, the kind and Skip share one row)
    const head = c.again ? (key.indexOf("train.") === 0 ? "TEST YOURSELF" : "WARM-UP · FROM LAST TIME") : '<i class="ck-kind">' + (inFinal ? "FINAL CHECK · " : "CHECK YOURSELF · ") + "</i>" + (i + 1) + " OF " + ids.length;
    // (D94) the chapter's ticket, once, over its first question
    const ks = key.split("."), bt = D.byId && D.byId[ks[0]] ? D.byId[ks[0]].beats[parseInt(ks[1], 10) || 0] : null;
    const ticket = bt && bt.ticket && i === 0 && !c.again ? '<p class="ck-ticket"><b>Ticket</b> ' + rich(bt.ticket) + "</p>" : "";
    const cat = c.cat ? '<span class="ck-cat">' + esc(c.cat) + "</span>" : "";
    const pick = CK.picks[id];
    const picked = pick != null;
    // (D93) a clue first, then the answer: after a first wrong pick (kept this visit only), that choice
    // is struck, the clue shows, and the others stay open; "Show the answer" keeps the first pick
    // (D98) Hard mode holds the clue back once: the first miss says only "look again"
    const miss = !picked && CK.miss && CK.miss[id] ? CK.miss[id] : [];
    const clued = miss.length ? miss[0] : null;
    const opts = c.options
      .map((t, j) => {
        const cls = picked ? (j === c.answer ? "right" : j === pick ? "wrong" : "") : miss.includes(j) ? "wrong" : "";
        const off = picked || miss.includes(j);
        // (D98) a spot question's options are lines of a plan, a log or a file: code, one a row
        // (D105) never wrapped: each keeps its indentation, its marks tinted
        return '<li><button type="button" data-ck="pick" data-i="' + j + '"' + (cls ? ' class="' + cls + '"' : "") + (off ? " disabled" : "") + ">" + (c.spot ? "<code>" + tint(t) + "</code>" : rich(t)) + "</button></li>";
      })
      .join("");
    const termBtn = c.term && UI.openTermAt ? '<button type="button" class="ck-term" data-ck="term" data-term="' + esc(c.term) + '">In the codex: ' + rich(c.term) + "</button>" : "";
    let after = "";
    if (clued != null && c.hard && miss.length === 1)
      after = '<p class="ck-why clue"><b>Not quite. Look again.</b> Read every line once more.</p>';
    else if (clued != null)
      after =
        '<p class="ck-why clue"><b>Not quite. A clue:</b> ' + rich(c.clue) + "</p>" +
        '<p class="ck-go ck-cluego">' + termBtn + '<button type="button" class="ck-show" data-ck="show">Show the answer</button></p>';
    if (picked) {
      const links = c.replay
        .map((r) => {
          const w = stepWords(r);
          return w ? '<button type="button" class="ck-replay" data-ck="replay" data-step="' + esc(r) + '">↺ ' + esc(w.label) + " · " + esc(w.words) + "</button>" : "";
        })
        .join("");
      const last = i === ids.length - 1;
      after =
        '<p class="ck-why ' + (pick === c.answer ? "pass" : "fail") + '"><b>' + (pick === c.answer ? "Right." : "The answer: " + rich(c.options[c.answer]) + ".") + "</b> " + rich(c.why) + "</p>" +
        // (D77) Next comes straight after the why, before the replay links: under them it fell below
        // the card's fold on a phone and had to be scrolled to
        '<p class="ck-go"><button type="button" class="ck-next" data-ck="next">' + (last ? "Done" : "Next question ›") + "</button></p>" +
        (links || termBtn ? '<p class="ck-links"><span class="ck-again">Look again:</span>' + links + termBtn + "</p>" : "");
    }
    return (
      '<div class="ck" data-block="' + esc(key) + '"' + (final ? ' data-final="1"' : "") + ">" +
      '<p class="ck-head"><span class="ck-count">' + head + "</span>" + cat + '<button type="button" class="ck-skip" data-ck="skip">Skip</button></p>' +
      ticket +
      (c.lead ? '<p class="ck-lead">' + richQ(c.lead) + "</p>" : "") +
      '<p class="ck-q" tabindex="-1">' + richQ(c.q) + "</p>" +
      (c.src && (c.spot || c.ctx) ? '<p class="ck-src">' + esc(c.src) + "</p>" : "") +
      // (D103) lines to read before answering (not to tap)
      // (D105) code is never wrapped: one block that scrolls sideways (.ck-code), its lines as printed,
      // a fade at the edge where more lies; the swipes and the arrow keys leave it alone (30-ui.js)
      (c.ctx ? '<div class="ck-code" role="region" tabindex="0" aria-label="' + esc(c.src || "Output") + '"><pre class="ck-ctx">' + c.ctx.map(tint).join("\n") + "</pre></div>" : "") +
      (c.spot ? '<div class="ck-code"><ol class="ck-opts ck-spot">' + opts + "</ol></div>" : '<ol class="ck-opts' + (stacked(c) ? " ck-stack" : "") + '">' + opts + "</ol>") +
      after +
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

  // the final card's score, under the goals' rows
  function scoreHtml(ids) {
    const fin = ids.filter((x) => D.checks.byId(x) && D.checks.byId(x).final);
    if (!fin.length) return "";
    const answered = fin.filter((x) => CK.picks[x] != null);
    const right = answered.filter((x) => CK.picks[x] === D.checks.byId(x).answer);
    const words = ["", "one", "two", "three", "four", "five"];
    if (!answered.length) return '<p class="ck-score">Final check: skipped · <button type="button" data-ck="take">Take it</button></p>';
    if (answered.length < fin.length)
      return '<p class="ck-score">Final check: ' + answered.length + " of " + fin.length + ' answered · <button type="button" data-ck="take">Take it</button></p>';
    if (right.length === fin.length) return '<p class="ck-score"><b>Final check: ' + right.length + " of " + fin.length + ".</b> All " + (words[fin.length] || fin.length) + " right.</p>";
    const misses = fin.filter((x) => CK.picks[x] !== D.checks.byId(x).answer);
    const rows = misses
      .map((x) => {
        const c = D.checks.byId(x), w = stepWords(c.replay[c.replay.length - 1]);
        return w ? '<li><span>' + rich(c.q) + '</span> <button type="button" class="ck-replay" data-ck="replay" data-step="' + esc(c.replay[c.replay.length - 1]) + '">↺ ' + esc(w.label) + " · " + esc(w.words) + "</button></li>" : "";
      })
      .join("");
    return '<div class="ck-score"><p><b>Final check: ' + right.length + " of " + fin.length + '.</b> Steps to look at again:</p><ol class="ck-miss">' + rows + "</ol></div>";
  }

  // ---- the card's part (30-ui.js cardHtml asks): the block, or for the final card the rows' gate ----
  // checkFor(card, sc, b) -> { html, gate }: gate true on the final card while its block waits
  // (D94) a block outside a card (Training's Test yourself): its html, or "" once done
  UI.checkBlock = function (key) {
    const ids = idsOfKey(key);
    return ids.length && !finished(key) ? blockHtml(key, ids, false) : "";
  };
  UI.checkReset = function (key) {
    for (const id of idsOfKey(key)) delete CK.picks[id];
    if (CK.miss) for (const id of idsOfKey(key)) delete CK.miss[id];
    delete CK.done[key];
    delete CK.pos[key];
  };
  UI.checkForCard = function (c, sc, b) {
    const beat = beatOf(sc, b), ids = idsOf(beat);
    if (!ids.length) return { html: "", gate: false, score: "" };
    const key = keyOf(sc, b);
    applyStill(key, ids);
    const fin = finished(key);
    if (c.kind === "final") return { html: fin ? "" : blockHtml(key, ids, true), gate: !fin, score: fin ? scoreHtml(ids) : "" };
    if (c.kind === "mission") return { html: fin ? "" : blockHtml(key, ids, false), gate: false, score: "" };
    if (fin) {
      const n = ids.filter((x) => CK.picks[x] != null).length;
      return { html: '<p class="ck-doneline">' + (n ? "✓ Check yourself · " + n + " of " + ids.length + " answered" : "Check yourself · skipped") + "</p>", gate: false, score: "" };
    }
    return { html: blockHtml(key, ids, false), gate: false, score: "" };
  };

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

  // ---- the story step's sheet (job.10) ----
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

  UI.checkFrame = function () {
    UI.codeEdges(false);
    const sc = D.current && D.order ? D.current() : null;
    if (!sc) return;
    const S = D.state, b = S.beat, beat = beatOf(sc, b);
    const ids = sc.act !== "detail" && beat && !beat.card ? idsOf(beat) : [];
    const el = sheet();
    const key = sc.id ? keyOf(sc, b) : "";
    if (still() && ids.length) applyStill(key, ids);
    const recap = !!(beat && beat.recap) && ids.length > 0 && finished(key);
    const want = ids.length && (!finished(key) || recap) && (S.p >= 1 || (still() && stillMode())) && !CK.replayFrom;
    if (!want) {
      if (!el.hidden) {
        el.hidden = true;
        el._key = "";
        document.body.classList.remove("has-cksheet");
      }
    } else {
      const k2 = key + ":" + JSON.stringify(CK.picks) + ":" + (CK.pos[key] == null ? "" : CK.pos[key]) + (recap ? ":recap" : "");
      if (el._key !== k2) {
        el._key = k2;
        el.innerHTML = '<div class="ck-in">' + (recap ? recapHtml(key, ids, beat) : blockHtml(key, ids, false)) + "</div>";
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
      // two would meet (job.10, deep.7: it covered the narration's first line)
      let lift = "";
      const note = document.getElementById("note");
      if (window.innerWidth > 760 && note && !note.hidden && !document.body.classList.contains("no-notes")) {
        const nr = note.getBoundingClientRect(), sr = el.getBoundingClientRect();
        if (nr.height > 1 && (note.innerText || "").trim() && nr.right > sr.left && nr.left < sr.right) lift = Math.max(88, Math.round(window.innerHeight - nr.top + 12)) + "px";
      }
      if (el.style.bottom !== lift) el.style.bottom = lift;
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
    const box = t.closest(".ck, .ck-recap");
    return box ? box.dataset.block : "";
  }
  function idsOfKey(key) {
    // (D94) Training's Test yourself: "train.<row id>"
    if (key.indexOf("train.") === 0) {
      const r = (D.training || []).find((x) => "train." + x.id === key);
      return r && r.test && D.checks.byId("W." + r.test) ? ["W." + r.test] : [];
    }
    const [sid, bs] = key.split(".");
    const sc = D.byId && D.byId[sid];
    return sc ? idsOf(beatOf(sc, parseInt(bs, 10) || 0)) : [];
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
    if (act === "pick") {
      const i = posOf(key, ids), id = ids[i], c = D.checks.byId(id), j = parseInt(t.dataset.i, 10) || 0;
      CK.miss = CK.miss || {};
      // (D93) a first wrong pick on a question with a clue: the clue, not the answer (this visit only);
      // (D98) a Hard question takes two misses before the clue's last chance
      const ms = CK.miss[id] || [], room = c && c.hard ? 2 : 1;
      if (CK.picks[id] == null && c && c.clue && j !== c.answer && ms.length < room && !ms.includes(j) && !still()) {
        CK.miss[id] = ms.concat([j]);
        CK.pos[key] = i;
        redraw();
        const f = document.querySelector('.ck[data-block="' + key + '"] .ck-opts button:not([disabled])');
        if (f) f.focus({ preventScroll: true });
        return;
      }
      if (CK.picks[id] == null) CK.picks[id] = j;
      CK.pos[key] = i;
      save();
      redraw();
      const f = document.querySelector('.ck[data-block="' + key + '"] .ck-next');
      if (f && !still()) f.focus({ preventScroll: true });
      return;
    }
    if (act === "show") {
      const i = posOf(key, ids), id = ids[i];
      if (CK.picks[id] == null && CK.miss && CK.miss[id] && CK.miss[id].length) CK.picks[id] = CK.miss[id][0];
      CK.pos[key] = i;
      save();
      redraw();
      const f = document.querySelector('.ck[data-block="' + key + '"] .ck-next');
      if (f && !still()) f.focus({ preventScroll: true });
      return;
    }
    if (act === "term") {
      if (UI.openTermAt) UI.openTermAt(t.dataset.term || "");
      return;
    }
    if (act === "next") {
      const i = posOf(key, ids);
      if (i >= ids.length - 1) CK.done[key] = true;
      else CK.pos[key] = i + 1;
      save();
      redraw();
      return;
    }
    if (act === "skip") {
      CK.done[key] = true;
      save();
      redraw();
      return;
    }
    if (act === "take") {
      delete CK.done[key];
      const j = ids.findIndex((x) => CK.picks[x] == null);
      CK.pos[key] = j < 0 ? 0 : j;
      save();
      redraw();
      return;
    }
    if (act === "back") return void (UI.backToFinal && UI.backToFinal());
    if (act === "again") return void (UI.askRestart ? UI.askRestart(t) : D.nav.restart()); // (D104) asks a second time
    if (act === "replay") {
      const [sid, bs] = String(t.dataset.step).split(".");
      if (!D.byId[sid]) return;
      CK.replayFrom = { id: D.current().id, beat: D.state.beat };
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
    return true;
  };
  // Next (90-boot.js asks first): on a replayed step, back to the check; on the final card while
  // its block waits, straight to the rows (what was not answered stays blank)
  UI.checkNext = function () {
    const sc = D.current(), b = D.state.beat;
    if (CK.replayFrom && !(CK.replayFrom.id === sc.id && CK.replayFrom.beat === b)) return UI.checkReturn();
    if (UI.checkPending()) {
      CK.done[keyOf(sc, b)] = true;
      save();
      redraw();
      return true;
    }
    return false;
  };
  // the final card's block still waits (Next goes past it, not to Start again); (Version 12) so does
  // a story step's with a recap (Go deeper's last): Next goes past it to the recap row
  UI.checkPending = function () {
    const sc = D.current(), b = D.state.beat, beat = beatOf(sc, b);
    if (!(beat && idsOf(beat).length && !finished(keyOf(sc, b)))) return false;
    return !!((beat.card && beat.card.kind === "final") || (!beat.card && beat.recap));
  };
  // (D104) a chapter card whose check nobody has touched (no pick, no miss, not skipped): the first
  // Space, Enter or Right brings its first question into view and gives it the keyboard, once a
  // visit; the next press goes on. The question itself takes the keyboard, not an option, so one
  // more Space never picks an answer by accident. True when it took the key press
  UI.checkOffer = function () {
    const sc = D.current(), b = D.state.beat, beat = beatOf(sc, b);
    if (still() || !beat || !beat.card || beat.card.kind !== "chapter") return false;
    const ids = idsOf(beat), key = keyOf(sc, b);
    CK.offered = CK.offered || Object.create(null);
    if (!ids.length || finished(key) || CK.offered[key]) return false;
    if (ids.some((id) => CK.picks[id] != null || (CK.miss && CK.miss[id] && CK.miss[id].length))) return false;
    const box = document.querySelector('#card:not([hidden]) .ck[data-block="' + key + '"]'), qn = box && box.querySelector(".ck-q");
    if (!qn) return false;
    CK.offered[key] = true;
    const pane = box.closest(".cd-scroll");
    if (pane) {
      const pr = pane.getBoundingClientRect(), br = box.getBoundingClientRect();
      if (br.top < pr.top || br.bottom > pr.bottom) pane.scrollTop += br.top - pr.top - 8;
    }
    qn.focus({ preventScroll: true });
    if (UI.say) UI.say("Check yourself: " + ids.length + (ids.length === 1 ? " question" : " questions") + " on this card. Press again to go on without answering.");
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
  UI.checkState = function () {
    const card = document.querySelector("#card:not([hidden]) .ck"), sh = document.querySelector("#cksheet:not([hidden]) .ck");
    const box = card || sh;
    if (!box) return null;
    const key = box.dataset.block, ids = idsOfKey(key);
    return { key, where: card ? "card" : "sheet", ids, pos: posOf(key, ids), picks: Object.assign({}, CK.picks), done: !!CK.done[key], replay: !!CK.replayFrom };
  };

  load();
})();
