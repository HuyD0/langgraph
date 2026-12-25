// 35-feedback.js: thumbs up or down on a question and on a chapter, and what the deck tells Daily Drill's server.
//
// Under an answered question's choices, and at the end of a chapter, one quiet row asks "Is this a good question?" or
// "Was chapter 1 helpful?". A thumbs down opens a few reasons to tap and a place for a note. The coach never reacts to a
// rating, so nobody feels judged for an honest one, and the row never takes the place of the way on.
//
// Only where it can really be saved: the page that Daily Drill's own server sent (./api/health says "deck_feedback"),
// opened by someone that server knows. Anywhere else (claude.ai, the phone bundle, the deck's own container, a file)
// there is no row and nothing is sent.
//
// What is sent, each to POST ./api/deck (DeckBody in drill.server.deck_feedback):
//   opened     once a visit
//   chapter    a chapter finished
//   answered   a question answered or shown: the choices tapped in order, whether the clue or the answer was shown
//   rated      the whole rating, again after each change (the newest counts): the thumb, the reasons, the note.
//              What the person had answered is not repeated: the reports find it by person and question
// Only ids and numbers go, and the note the learner typed: the server puts the words to them from its own copy of the deck.
//
// The browser keeps the ratings, and what is still to send, in "deck.feedback". A row comes back as it was left, and an
// answer that could not go waits for the next chance. Start again clears answers, not these.

(() => {
  const D = Deck, UI = (D.ui = D.ui || {});
  const KEY = "deck.feedback", VISIT = "deck.visit";
  const thumb = (turn) =>
    '<svg viewBox="0 0 24 24" aria-hidden="true"><path' + turn + ' d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1zM7 10l4.2-7.4A1.8 1.8 0 0 1 14.6 4l-.9 5H19a2 2 0 0 1 2 2.4l-1.5 7.9A2 2 0 0 1 17.5 21H7"/></svg>';
  const UP = thumb(""), DOWN = thumb(' transform="rotate(180 12 12)"');
  const TICK = '<svg viewBox="0 0 12 12" aria-hidden="true"><path d="M2 6.6l2.7 2.7L10 3.2"/></svg>';
  // the reasons, by the code that is sent (REASONS in drill.server.deck_feedback names the same codes)
  const WHY = {
    question: { unclear_question: "Unclear question", unclear_explanation: "Unclear explanation", disagree: "Disagree with answer", not_taught: "Not taught yet", too_easy: "Too easy", too_hard: "Too hard", broke: "Something broke" },
    chapter: { hard_to_follow: "Hard to follow", fact_wrong: "A fact looks wrong", too_slow: "Too slow", too_fast: "Too fast", no_use: "Can’t see how to use it", broke: "Something broke" },
  };
  const FB = { on: false, managers: false, named: false, who: "", auth: null, visit: "", ids: null, rows: Object.create(null), mem: null, wait: [], seen: "", told: false };
  const still = () => !!(D.state && D.state.still);

  // ---- what the browser keeps ----
  // { last: who was here last, people: { who: record } }, so two people on one browser each keep their own. A record:
  // rows (the ratings the server holds, and a note typed but not sent), miss (wrong picks on a question not finished
  // yet), out (what is still to send), told (chapters already told), theirs (steps somebody else had finished here, until
  // this person finishes them too). Another tab may have written since, so each change starts from what is stored now
  const fresh = () => ({ rows: {}, miss: {}, out: [], told: {}, theirs: [] });
  function stored() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (v && typeof v === "object" && v.people && typeof v.people === "object") return v;
    } catch (e) {}
    return { last: "", people: {} };
  }
  function change(fn) {
    const v = stored(), rec = Object.assign(fresh(), v.people[FB.who] || FB.mem);
    fn(rec);
    FB.mem = v.people[FB.who] = rec;
    v.last = FB.who;
    try {
      localStorage.setItem(KEY, JSON.stringify(v));
    } catch (e) {}
  }
  const doneSteps = () => {
    try {
      return Object.keys(JSON.parse(localStorage.getItem("deck.done") || "{}") || {});
    } catch (e) {
      return [];
    }
  };
  // a question's own code: another one means its words, choices or right answer changed (build.mjs, questionList)
  const codeOf = (k) => (FB.ids && FB.ids.get(k)) || "";
  // True when somebody else was the last one here
  function load() {
    const last = stored().last, other = !!last && last !== FB.who;
    change((rec) => {
      if (other) rec.theirs = doneSteps();
      for (const [k, r] of Object.entries(rec.rows)) {
        // (a question that has changed since is a new question: it is asked about afresh)
        if (!r || (r.code || "") !== codeOf(k)) {
          delete rec.rows[k];
          continue;
        }
        const v = r.v === "up" || r.v === "down" ? r.v : "", known = WHY[kindOf(k)], why = (r.why || []).filter((c) => known[c]);
        const note = String(r.note || ""), draft = typeof r.draft === "string" ? r.draft : null, back = v === "down" && draft !== null;
        FB.rows[k] = { v, why, text: draft === null ? note : draft, say: v ? "saved" : "", held: { v, why, note }, open: back, note: back };
      }
      for (const [k, m] of Object.entries(rec.miss)) if (!m || m.code !== codeOf(k)) delete rec.miss[k];
    });
    return other;
  }
  function keep(k) {
    const s = rowOf(k), h = s.held || { v: "", why: [], note: "" }, draft = differs(s) && (s.note || s.text.trim());
    change((rec) => {
      if (!h.v && !draft) return void delete rec.rows[k];
      rec.rows[k] = Object.assign({ code: codeOf(k), v: h.v, why: h.why, note: h.note }, draft ? { draft: s.text } : {});
    });
  }
  // a step finished in this visit (90-boot.js): it is this person's now, whoever finished it here before
  UI.feedbackLearned = (step) => {
    if (FB.on && FB.mem.theirs.includes(step)) change((rec) => (rec.theirs = rec.theirs.filter((x) => x !== step)));
  };
  // one visit is one tab: a reload carries it on. True when this load began it
  function startVisit(other) {
    try {
      const v = sessionStorage.getItem(VISIT);
      if (!other && v && /^dk-[a-z0-9]+$/.test(v)) return (FB.visit = v), false;
    } catch (e) {}
    FB.visit = "dk-" + Date.now().toString(36) + Array.from(crypto.getRandomValues(new Uint32Array(2)), (n) => n.toString(36)).join("");
    try {
      sessionStorage.setItem(VISIT, FB.visit);
    } catch (e) {}
    return true;
  }

  // ---- sending ----
  // "yes": the server wrote it. "never": it does not know this question, or not in these words (the deck has changed
  // since this page was opened). "other": somebody else is signed in now. "no": anything else, worth another try
  async function post(body) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), 10000);
    try {
      const headers = { "Content-Type": "application/json" };
      if (FB.auth) headers.Authorization = "Bearer " + (await FB.auth.token());
      const r = await fetch("./api/deck", { method: "POST", credentials: "same-origin", keepalive: true, headers, signal: ctl.signal, body: JSON.stringify(body) });
      if (r.status === 422) return "never";
      const j = r.ok ? await r.json() : null;
      return j && j.ok === true ? "yes" : j && j.unknown === true ? "never" : j && j.other === true ? "other" : "no";
    } catch (e) {
      return "no";
    } finally {
      clearTimeout(t);
    }
  }
  // Every body says whose it is (who). The sign-in can change while the deck is open, and the server refuses what is not
  // the signed-in person's own: it waits here, under its own person, until they are back
  const whole = (body) => Object.assign({ who: FB.who, visit: FB.visit, mode: UI.mode && UI.mode() === "hard" ? "hard" : "normal", phone: window.innerWidth <= 760 }, body);
  // Ratings go one after another, so the last change made is the last one saved
  let line = Promise.resolve();
  const send = (body) => (line = line.then(() => post(whole(body))));
  // Answers and chapters wait in the browser until the server has them, in order (the first answer is the one that
  // counts), so a dropped connection or a restart loses none. Sending one twice does no harm: the reports count it once
  let going = false, more = false;
  async function flush() {
    if (going) return void (more = true);
    going = true;
    do {
      more = false;
      while (FB.mem.out.length) {
        const first = FB.mem.out[0];
        const got = await post(Object.assign({ who: FB.who }, first.body));
        if (got === "no" || got === "other") break; // (tried again with the next answer, or the next visit)
        change((rec) => (rec.out = rec.out.filter((x) => x.n !== first.n)));
      }
    } while (more);
    going = false;
  }
  // Only a person's first answer to a question counts, so while one waits a later one adds nothing. That keeps the
  // list no longer than the deck, however long the connection is gone, and nothing is ever dropped to make room
  function queue(body) {
    const same = (x) => x.body.action === body.action && (body.action === "opened" ? x.body.visit === FB.visit : x.body.question === body.question && x.body.code === body.code && x.body.chapter === body.chapter);
    change((rec) => {
      if (!rec.out.some(same)) rec.out.push({ n: Date.now().toString(36) + Math.random().toString(36).slice(2, 8), body: whole(body) });
    });
    flush();
  }
  // the server's health answer (30-ui.js asks once, for its own link): is this a place that saves, for this person?
  UI.feedbackConnect = async function (health) {
    if (FB.on || still() || !health || health.deck_feedback !== true) return;
    try {
      FB.ids = new Map(JSON.parse(document.getElementById("deck-questions").textContent).questions.map((q) => [q.id, q.code]));
      let owner = health.owner;
      if (health.auth) {
        // people sign in with a token: the page's helper gives it (docs/PORTING.md). The deck never starts a sign-in
        const helper = window.drillAuth;
        if (!helper || typeof helper.token !== "function") return;
        if (typeof helper.start === "function") await helper.start(health.auth.settings || {});
        const token = await helper.token();
        if (typeof token !== "string" || !token) return;
        FB.auth = helper;
        const r = await fetch("./api/health", { cache: "no-store", credentials: "same-origin", headers: { Authorization: "Bearer " + token } });
        owner = r.ok ? (await r.json()).owner : null; // (the first answer came without the token: it could not say who this is)
      }
      if (!owner) return; // nobody the server knows: nothing would be saved
      FB.who = String(owner);
    } catch (e) {
      return;
    }
    // who else can read it: managers where their reports are on (team). Otherwise nobody but the learner when the server
    // saves to its own file on this computer and no one signs in, and whoever runs the database everywhere else
    FB.managers = health.team === true;
    FB.named = FB.managers || !(health.store === "sqlite" && health.store_fallback === false && health.app === false);
    FB.on = true;
    if (startVisit(load())) queue({ action: "opened" });
    flush();
    const stop = document.querySelector("#card .cd-place");
    if (stop && !stop.querySelector(".cd-seen")) stop.insertAdjacentHTML("beforeend", UI.feedbackNote());
    UI.feedbackDraw();
    if (!FB.named) release();
  };
  // Answers given before the server said who can see them wait here, in order. Where somebody else can, they go only
  // with the learner's next answer or rating after the page has said so: someone who stops there has sent nothing
  // (no limit on how many wait: a slow first answer from the server must not cost the learner any of theirs)
  function release() {
    if (!FB.on || !FB.wait.length || (FB.named && !FB.told)) return;
    for (const [what, ...rest] of FB.wait.splice(0)) UI[what](...rest);
  }
  const early = (...it) => !!(!FB.on || FB.wait.length) && !!FB.wait.push(it);
  // the mission card's line, after "Your place is saved on this device": answers go further than the device
  UI.feedbackNote = () => (FB.on && FB.named ? '<span class="cd-seen"> ' + (FB.managers ? "Managers can see your answers, with your name." : "Your answers are saved with your name.") + "</span>" : "");

  // a wrong pick that gets a clue or another go (33-check.js, 90-boot.js). It is kept until the question is finished:
  // "See it again" or a reload forgets it on the page, and the first answer would be told wrong
  UI.feedbackMiss = function (id, i, clue) {
    if (still()) return;
    release();
    if (early("feedbackMiss", id, i, clue) || !FB.ids.has(id)) return;
    change((rec) => {
      const m = rec.miss[id] || { picks: [], clue: false };
      rec.miss[id] = { code: codeOf(id), picks: i == null ? m.picks : m.picks.concat([i]).slice(0, 5), clue: m.clue || !!clue };
    });
  };
  // a question finished: { pick: the last choice tapped, or null when only the answer was shown; shown }
  UI.feedbackAnswered = function (id, t) {
    if (still()) return;
    release();
    if (early("feedbackAnswered", id, t) || !FB.ids.has(id)) return;
    let m = null;
    change((rec) => {
      m = rec.miss[id];
      delete rec.miss[id];
    });
    const picks = ((m && m.picks) || []).concat(t.pick == null ? [] : [t.pick]).slice(0, 6);
    queue({ action: "answered", question: id, code: codeOf(id), picks, clue: !!(m && m.clue), shown: !!t.shown });
  };

  // ---- one row ----
  // v the thumb; why the reasons; text the note as typed; held what the server has ({ v, why, note }); open: the reasons
  // show; note: the note's box shows; say: "" (the question), "saved", "failed", "changed", "other"
  const rowOf = (k) => (FB.rows[k] = FB.rows[k] || { v: "", why: [], text: "", held: null, say: "" });
  const noteOf = (s) => (s.held && s.held.note) || "";
  const differs = (s) => s.text.trim() !== noteOf(s);
  const waiting = (s) => !!s.text.trim() && differs(s); // (words not sent yet: the note's box opens with the reasons, so Done never drops them)
  const unsent = (s) => !!(s.open && s.note && s.v === "down" && differs(s));
  const kindOf = (k) => (k.indexOf("chapter:") === 0 ? "chapter" : "question");
  const nameOf = (k) => (kindOf(k) === "chapter" ? "chapter " + (parseInt(k.slice(8), 10) || 0) : "this question");
  const askOf = (k) => (kindOf(k) === "chapter" ? "Was " + nameOf(k) + " helpful?" : "Is this a good question?");
  const wordsOf = (k) => {
    const s = rowOf(k);
    if (s.say === "changed") return "This question has been updated. Reload the page to see it.";
    if (s.say === "other") return "Someone else has signed in. Reload the page to carry on.";
    if (s.say === "failed") return "That didn’t save. Please try again.";
    if (unsent(s)) return "Your note is not sent yet.";
    return !s.v || s.say !== "saved" ? askOf(k) : noteOf(s) && !s.open ? "Thanks. Your note is saved." : "Thanks. That’s saved.";
  };
  function bodyHtml(k) {
    const s = rowOf(k), id = "fb-" + k.replace(/[^A-Za-z0-9]/g, "-");
    if (s.v !== "down") return "";
    if (!s.open) return '<button type="button" class="fb-link" data-fb="open">Change your feedback</button>';
    const chips = Object.entries(WHY[kindOf(k)]).map(([c, w]) => '<button type="button" class="fb-c" data-why="' + c + '" aria-pressed="' + s.why.includes(c) + '">' + TICK + "<span>" + w + "</span></button>").join("");
    return (
      '<div class="fb-more"><p class="fb-q" id="' + id + '-q">What was wrong with ' + nameOf(k) + '? <span>Choose any that fit.</span></p><div class="fb-chips" role="group" aria-labelledby="' + id + '-q">' + chips + "</div>" +
      (s.note ? '<div class="fb-note"><label for="' + id + '-t">What would make it better?</label><textarea id="' + id + '-t" maxlength="500"></textarea></div>' : "") +
      '<div class="fb-foot">' + (s.note ? "<span></span>" : '<button type="button" class="fb-link" data-fb="note">' + (noteOf(s) ? "Change your note" : "Add a note") + "</button>") +
      '<button type="button" class="fb-send" data-fb="done">' + (s.note ? "Send note" : "Done") + "</button></div></div>"
    );
  }
  function drawBody(k, el) {
    const box = el.querySelector(".fb-body");
    box.innerHTML = bodyHtml(k);
    const note = box.querySelector("textarea");
    if (note) note.value = rowOf(k).text;
  }
  function rowEl(k, foot) {
    const el = document.createElement("div"), q = kindOf(k) === "question", s = rowOf(k);
    const t = (v, icon, say) => '<button type="button" class="fb-t" data-fb="' + v + '" aria-pressed="' + (s.v === v) + '" aria-label="' + say + '" title="' + say + '">' + icon + "</button>";
    el.className = "fb" + (foot ? " is-foot" : "");
    el.dataset.k = k;
    el.innerHTML =
      '<div class="fb-row" role="group" aria-label="' + askOf(k) + '"><div class="fb-say"><p class="fb-ask" role="status">' + wordsOf(k) + "</p>" + (FB.named ? '<p class="fb-who">' + (FB.managers ? "Managers see this with your name." : "Saved with your name.") + "</p>" : "") + "</div>" +
      t("up", UP, q ? "Yes, it’s a good question" : "Yes, it helped") + t("down", DOWN, q ? "No, it needs work" : "No, it didn’t help") + '</div><div class="fb-body"></div>';
    drawBody(k, el);
    return el;
  }
  // The row stays in the page and only what changed is written, so a screen reader hears the new words and the
  // keyboard is not lost. `body`: the part under the thumbs is drawn again too
  function update(k, body, focus) {
    for (const el of document.querySelectorAll('.fb[data-k="' + CSS.escape(k) + '"]')) {
      const s = rowOf(k), ask = el.querySelector(".fb-ask"), words = wordsOf(k);
      if (ask.textContent !== words) ask.textContent = words;
      for (const b of el.querySelectorAll(".fb-t")) b.setAttribute("aria-pressed", String(s.v === b.dataset.fb));
      for (const b of el.querySelectorAll(".fb-c")) b.setAttribute("aria-pressed", String(s.why.includes(b.dataset.why)));
      if (body) drawBody(k, el);
      const f = focus && el.querySelector(focus);
      if (f) f.focus({ preventScroll: true });
      if (body) setTimeout(() => settle(el), 60);
    }
  }
  // the row brought whole into view inside whatever scrolls it. Eased here, a frame at a time: the deck sets the same box's place while
  // it settles, which stops a browser's own smooth scroll
  function settle(el) {
    let p = el.parentElement;
    while (p && !(p.scrollHeight > p.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(p).overflowY))) p = p.parentElement;
    if (!p) return;
    const a = el.getBoundingClientRect(), b = p.getBoundingClientRect(), over = Math.min(a.bottom + 44 - b.bottom, a.top - b.top - 12);
    if (over <= 0) return;
    const from = p.scrollTop, t0 = performance.now();
    const step = (t) => {
      const x = Math.min(1, Math.max(0, (t - t0) / 320));
      p.scrollTop = from + over * (1 - (1 - x) ** 3);
      if (x < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // ---- where the rows stand (after each drawing of a question or a card; a row already there is left alone) ----
  UI.feedbackDraw = function () {
    if (!FB.on || still()) return;
    seen();
    draw();
    FB.told = FB.told || [...document.querySelectorAll(".fb-seen, .fb-who, .cd-seen")].some((x) => x.getClientRects().length);
  };
  function draw() {
    for (const ck of document.querySelectorAll(".ck[data-q]")) {
      if (!ck.querySelector(".ck-next") || ck.querySelector(".fb") || !FB.ids.has(ck.dataset.q)) continue;
      const opts = ck.querySelector(".ck-opts");
      (opts.closest(".ck-code") || opts).after(rowEl(ck.dataset.q));
    }
    const sc = D.current && D.order ? D.current() : null, ch = document.getElementById("choice");
    if (sc && ch && !ch.hidden && ch.dataset.kind === "predict") {
      const k = sc.id + "." + D.state.beat, answered = D.state.picks[k] != null;
      if (answered && !ch.querySelector(".fb") && FB.ids.has(k)) {
        const last = [...ch.children].filter((x) => x.matches("ol, .why, .pq-res:not([hidden])")).pop();
        for (const x of ch.querySelectorAll(".fb-seen")) x.remove(); // (the row says it now)
        if (last) last.after(rowEl(k));
        // (30-ui.js, D187) the row makes the step taller: a phone's question gives way for it too, and it comes into view
        if (last && UI.fitQuestion) (UI.fitQuestion(), settle(ch.querySelector(".fb")));
      }
    }
    const card = document.getElementById("card"), beat = sc && sc.beats[D.state.beat], c = beat && beat.card;
    if (!c || !card || card.hidden || card.querySelector(".fb")) return;
    // the chapter that has just ended: at the foot of the next one's card, so its title keeps its moment; the last one
    // under Mission complete's first lines. Only a chapter this learner really went through
    const goals = UI.goalInfo ? UI.goalInfo() : [];
    const n = c.kind === "chapter" && !c.optional ? c.goal - 1 : c.kind === "final" ? goals.length : 0;
    const g = n > 0 && D.goalList ? D.goalList(D.story).goals[n - 1] : null;
    if (!g || !g.reached || !(D.state.learned && D.state.learned[g.reached.scene + "." + g.reached.beat]) || FB.mem.theirs.includes(g.reached.scene + "." + g.reached.beat)) return;
    const k = "chapter:" + n;
    const at = c.kind === "final" ? card.querySelector(".ck-score") : card.querySelector('.cd-scroll[data-moment="2"]') && card.querySelector(".cd-btns");
    if (!at) return;
    at.after(rowEl(k, c.kind === "chapter"));
    if (FB.mem.told[n]) return; // (told once: a card seen again is not a chapter finished again)
    change((rec) => (rec.told[n] = 1));
    queue({ action: "chapter", chapter: n });
  }
  // Who can see the answers is said before the first one goes. The mission card says it; a visit that starts anywhere
  // else (picked up again, or a link to a step) reads it under its first question
  function seen() {
    const line = document.querySelector("#card .cd-seen");
    if (!FB.named || FB.seen === "card" || (!FB.seen && line && line.getClientRects().length)) return void (FB.seen = FB.seen || "card");
    const put = (k, after) => {
      if (!after || !FB.ids.has(k) || (FB.seen && FB.seen !== k) || (after.nextElementSibling && after.nextElementSibling.matches(".fb-seen"))) return;
      FB.seen = k;
      after.insertAdjacentHTML("afterend", '<p class="fb-seen">' + UI.feedbackNote() + "</p>");
    };
    for (const ck of document.querySelectorAll(".ck[data-q]")) {
      const opts = ck.querySelector(".ck-opts");
      if (opts && !ck.querySelector(".ck-next") && ck.getClientRects().length) put(ck.dataset.q, opts.closest(".ck-code") || opts);
    }
    const sc = D.current && D.order ? D.current() : null, ch = document.getElementById("choice");
    if (sc && ch && !ch.hidden && ch.dataset.kind === "predict" && D.state.picks[sc.id + "." + D.state.beat] == null) put(sc.id + "." + D.state.beat, ch.querySelector("ol"));
  }

  // a question or a card drawn (30-ui.js): its row after it
  for (const f of ["show", "showPick", "refreshCard"]) {
    const was = UI[f];
    UI[f] = function () {
      const r = was.apply(this, arguments);
      UI.feedbackDraw();
      return r;
    };
  }

  // ---- taps ----
  const soon = Object.create(null); // the reasons are sent a moment after the last tap, or with Done
  async function rate(k, note) {
    release();
    clearTimeout(soon[k]);
    delete soon[k];
    const s = rowOf(k), down = s.v === "down";
    const now = { v: s.v, why: down ? s.why.slice() : [], note: down ? (note === undefined ? noteOf(s) : note) : "" };
    const body = { action: "rated", value: now.v || "none", reasons: now.why, note: now.note };
    const got = await send(Object.assign(body, kindOf(k) === "question" ? { question: k, code: codeOf(k) } : { chapter: parseInt(k.slice(8), 10) }));
    if (got === "yes") {
      s.held = now;
      keep(k);
      flush(); // (the server is there: whatever still waits can go)
    }
    return { yes: "saved", never: "changed", other: "other" }[got] || "failed";
  }
  async function tapThumb(k, v, btn) {
    const s = rowOf(k);
    s.v = s.v === v ? "" : v;
    s.open = s.v === "down";
    s.note = s.open && waiting(s);
    s.say = "";
    update(k, true);
    if (s.v) {
      btn.classList.remove("pop");
      void btn.offsetWidth;
      btn.classList.add("pop");
    }
    const mine = (s.turn = (s.turn || 0) + 1), say = await rate(k);
    if (s.turn !== mine) return; // (tapped again meanwhile: that tap has the last word)
    if (say !== "saved") {
      s.v = s.held ? s.held.v : ""; // what the server holds is what the row shows
      s.open = false;
    }
    s.say = say === "saved" && !s.v ? "" : say;
    update(k, say !== "saved");
  }
  function tapWhy(k, c) {
    const s = rowOf(k);
    s.why = s.why.includes(c) ? s.why.filter((x) => x !== c) : s.why.concat(c);
    update(k);
    clearTimeout(soon[k]);
    soon[k] = setTimeout(async () => {
      s.say = await rate(k);
      update(k);
    }, 700);
  }
  async function tapDone(k, btn) {
    const s = rowOf(k);
    if (s.busy) return;
    s.busy = true;
    btn.setAttribute("aria-disabled", "true"); // (not disabled: that would drop the keyboard's place in the row)
    const words = s.text.trim(), say = !s.note && !soon[k] && s.say === "saved" ? "saved" : await rate(k, s.note ? words : undefined);
    s.busy = false;
    s.say = say;
    if (say === "saved" && s.text.trim() !== words) {
      btn.removeAttribute("aria-disabled"); // (more was typed while it went: the box stays, with its words not sent yet)
      keep(k);
      return update(k);
    }
    if (say === "saved") {
      s.open = s.note = false;
      s.text = noteOf(s);
      keep(k);
    } else btn.removeAttribute("aria-disabled"); // everything stays as typed, to try again
    update(k, say === "saved", say === "saved" ? '[data-fb="open"]' : "");
  }
  // First, before the deck's own handlers: a tap in the row is never also a tap on the card
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest(".fb button");
    if (!b) return;
    e.stopPropagation();
    e.preventDefault();
    const el = b.closest(".fb"), k = el.dataset.k, s = rowOf(k), act = b.dataset.fb;
    if (b.dataset.why) tapWhy(k, b.dataset.why);
    else if (act === "up" || act === "down") tapThumb(k, act, b);
    else if (act === "done") tapDone(k, b);
    else if (act === "open") {
      s.open = true;
      s.note = waiting(s);
      update(k, true, ".fb-c");
    } else if (act === "note") {
      s.note = true;
      update(k, true, "textarea");
      const body = el.querySelector(".fb-body");
      body.scrollTop = body.scrollHeight;
    }
  }, true);
  document.addEventListener("input", (e) => {
    const el = e.target.closest && e.target.closest(".fb");
    if (!el) return;
    const k = el.dataset.k;
    rowOf(k).text = e.target.value;
    keep(k); // (a note not sent yet is still here after a reload)
    update(k);
  });
  // left with reasons still waiting to go: they go now
  window.addEventListener("pagehide", () => {
    for (const k of Object.keys(soon)) rate(k);
  });
})();
