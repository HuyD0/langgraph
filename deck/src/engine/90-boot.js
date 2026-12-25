// Boot: works out the order of scenes and stations, builds the floor, and runs
// the small state machine (which scene, which step, how far into the step).

const D = Deck, U = D.util, W = D.world, UI = D.ui, kit = D.kit;
const S = (D.state = { idx: 0, beat: 0, p: 1, t: 0, ft: 0, delay: 0, dur: 1.6, dug: false, reduced: false, still: false, picks: Object.create(null) });
// Version 7 (design/ROUND8-V7-PLAN.md 2.4): the viewer's own moves and answers, for this visit.
//   done      "<scene>.<step>" -> "you" (the viewer tapped the control) | "auto" (Next, a swipe or
//             "Play it for me": the step played it by itself)
//   revealed  "<scene>.<step>" -> true: a question answered by Next (its answer shown, not picked)
//   seen      "<scene>.<step>" -> true: a step this visit has been on (the rings: a goal reached
//             in this visit is solid, one only passed over by a deep link is an outline)
//   tips      what the one-time hints have shown ({ coach: true })
//   doitMode  a still picture's move: "auto" (the default: the step's end), "you", or "wait" (the held frame)
//   idleT     seconds since the viewer last touched anything; heldFor: seconds held at a move with no
//             input; nudge 0..1: the drawn pointer's one idle tap (10-kit.js reads it)
// (D80) learned  "<scene>.<step>" -> true: a step the viewer has finished (played to its end, its
//             move made, its question answered), in any visit. Kept in "deck.done" beside the moves
//             (a learned step with no move is kept as "seen"); the districts light up from it
//   kept      what "deck.done" held when the deck opened (a move's "you" / "auto" stays as it was)
Object.assign(S, { learned: Object.create(null), kept: Object.create(null), litVer: 0 });
Object.assign(S, { done: Object.create(null), doneT: Object.create(null), revealed: Object.create(null), seen: Object.create(null), tips: Object.create(null), doitMode: "auto", idleT: 0, heldFor: 0, nudge: 0, nudged: Object.create(null) });

D.current = () => D.order[S.idx];

// ---- the viewer's state, kept in this browser (every access in try/catch: the deck works without it) ----
const STORE = { at: "deck.at", picks: "deck.picks", done: "deck.done", tips: "deck.tips" };
const TIP_KEYS = ["coach", "tour"];
function load(name) {
  try {
    const v = localStorage.getItem(STORE[name]);
    return v == null ? null : name === "at" ? v : JSON.parse(v);
  } catch (e) {
    return null;
  }
}
function save(name) {
  if (S.still) return;
  try {
    const v = name === "at" ? S.atKey : JSON.stringify(name === "picks" ? picksOut() : name === "done" ? doneOut() : S.tips);
    if (v != null) localStorage.setItem(STORE[name], v);
  } catch (e) {}
}
// (D141) deck.picks: this visit's answers and, while this visit has not brought back the kept ones (Pick up
// does), every kept answer it has not touched. A look-up from the return card (Look it up, a link, Practice's
// ticket) wrote its first answer over all the answers kept from before. S.touched: the steps whose answer
// this visit set or took back (Do it again's stop too), whose kept answers are this visit's to say
function picksOut() {
  const out = { picks: Object.assign({}, S.picks), revealed: Object.assign({}, S.revealed) };
  // (D142) your own ticket opened again done, no move made yet: its decision stays kept
  if (S.again) for (const part of ["picks", "revealed"]) for (const k in S.again.snap[part]) if (out[part][k] == null) out[part][k] = S.again.snap[part][k];
  if (S.keptBack) return out;
  const T = S.touched || (S.touched = Object.create(null));
  for (const k in S.picks) T[k] = true;
  const P = load("picks");
  for (const part of ["picks", "revealed"]) {
    const o = P && P[part] && typeof P[part] === "object" ? P[part] : {};
    for (const k in o) if (!T[k] && out[part][k] == null) out[part][k] = o[k];
  }
  return out;
}
// deck.done: the moves made, and (D80) every learned step ("seen" when it had no move)
function doneOut() {
  const o = {};
  for (const k in S.learned) o[k] = S.kept[k] === "you" || S.kept[k] === "auto" ? S.kept[k] : "seen";
  // (D142) your own ticket opened again done, no move made yet: its moves stay kept
  if (S.again) {
    const a = S.again.snap;
    for (const k in a.kept) if (a.kept[k] === "you" || a.kept[k] === "auto") o[k] = a.kept[k];
    Object.assign(o, a.done);
  }
  return Object.assign(o, S.done);
}
// Start over, Start again: the place, the answers and the moves are forgotten; (D80) the districts
// already lit stay lit (what was learned stays learned), so deck.done keeps the learned steps only
function forget() {
  D.chapters?.reset();
  for (const k of Object.keys(STORE)) {
    if (k === "tips") continue;
    try {
      localStorage.removeItem(STORE[k]);
    } catch (e) {}
  }
  S.kept = Object.create(null);
  // (D141) and this visit's own (Start from the beginning on a return card that had brought them back)
  S.done = Object.create(null);
  S.picks = Object.create(null);
  S.revealed = Object.create(null);
  S.keptBack = true; // (nothing is kept now)
  S.again = null; // (D142) nor a ticket's record held for a new try
  if (Object.keys(S.learned).length) save("done");
}
// (D141) one stop's kept moves and answers, brought into this visit as Pick up brings the deck's, without
// moving: Practice opens your own ticket part done, its stages done before as they were. What this visit
// already has wins
function restoreStop(id) {
  if (S.keptBack || S.still) return;
  const mine = (k) => k.split(".")[0] === id, T = S.touched || {};
  const P = load("picks"), pk = P && P.picks && typeof P.picks === "object" ? P.picks : {}, rv = P && P.revealed && typeof P.revealed === "object" ? P.revealed : {};
  for (const k in pk)
    if (mine(k) && !T[k] && S.picks[k] == null && Number.isInteger(pk[k])) {
      S.picks[k] = pk[k];
      if (rv[k] === true) S.revealed[k] = true;
    }
  for (const k in S.kept) if (mine(k) && (S.kept[k] === "you" || S.kept[k] === "auto") && S.done[k] == null) S.done[k] = S.kept[k];
}
// (D109) Step names kept by the deck as it was before. A step is named by its place in its stop
// ("path.5"): deck.at holds one, and deck.done, deck.picks and the checks' finished blocks are kept
// under them. A step added inside a stop moves the steps after it up by one (Deck.stepMoves,
// 05-place.js), so a name kept before would point one step too early. When the deck opens, every
// kept name is brought forward, once: "deck.steps" holds the number of the last change this store
// has had. So a saved place resumes on the same step as before, the steps learned stay learned, and
// a step that is new is simply not learned yet. A store that cannot be read is left as it is.
const STEPS_AT = "deck.steps";
function bringForward() {
  const latest = D.stepMovesLatest ? D.stepMovesLatest() : 0;
  if (!latest) return;
  try {
    const had = Math.max(0, parseInt(localStorage.getItem(STEPS_AT), 10) || 0);
    if (had >= latest) return;
    const now = (k) => D.stepKeyNow(k, had);
    // every name is worked out before any is written: one step's new name is another's old one
    const rekey = (o) => {
      const out = {};
      for (const k of Object.keys(o)) out[now(k)] = o[k];
      return out;
    };
    const json = (name) => {
      try {
        const v = JSON.parse(localStorage.getItem(STORE[name]) || "null");
        return v && typeof v === "object" && !Array.isArray(v) ? v : null;
      } catch (e) {
        return null;
      }
    };
    const at = localStorage.getItem(STORE.at), done = json("done"), picks = json("picks");
    if (at && now(at) !== at) localStorage.setItem(STORE.at, now(at));
    if (done) localStorage.setItem(STORE.done, JSON.stringify(rekey(done)));
    if (picks) {
      for (const part of ["picks", "revealed"]) if (picks[part] && typeof picks[part] === "object") picks[part] = rekey(picks[part]);
      localStorage.setItem(STORE.picks, JSON.stringify(picks));
    }
    // (6) the course's new order: chapter 1's questions moved from job.0's card to trouble.0's, and job.14's to job.12.
    // A place kept inside what is now the next level goes to chapter 2, unless Mission complete was already reached
    const MOVED = { "job.0": "trouble.0", "job.14": "job.12" };
    if (UI.checksRekey) UI.checksRekey((k) => (had < 6 && MOVED[now(k)]) || now(k));
    if (had < 6 && at) {
      UI.placeMoved = true;
      if (/^(job\.\d+|merge\.[0-2])$/.test(now(at)) && !(done && done["end.0"])) localStorage.setItem(STORE.at, "trouble.0");
    }
    localStorage.setItem(STEPS_AT, String(latest));
  } catch (e) {}
}
D.store = { load, save, forget, bringForward };
// can this browser keep the viewer's place? (a private window or blocked storage: no)
D.store.works = (() => {
  let ok = null;
  return () => {
    if (ok !== null) return ok;
    try {
      localStorage.setItem("deck.probe", "1");
      localStorage.removeItem("deck.probe");
      ok = true;
    } catch (e) {
      ok = false;
    }
    return ok;
  };
})();

// ---- (D80) the districts light up as the viewer learns ----
// Each story step (not Go deeper's) belongs to the district of its zone (Azure's steps to Databricks,
// which stands on it); a step with no zone to none. D.lit(zone) is how much of that district's
// steps are learned, 0..1. A still picture (the audit, the shots) has no visit: every story step
// before the one shown counts as learned, so a picture shows the city as far as the story has come.
const DISTRICT_OF = { github: "github", spacelift: "spacelift", azure: "databricks", databricks: "databricks" };
let litSteps = null, litCache = { key: "", m: null };
function districtSteps() {
  if (litSteps) return litSteps;
  litSteps = [];
  let n = 0;
  for (const sc of D.story) {
    if (sc.optional) continue;
    for (let b = 0; b < sc.beats.length; b++) {
      const z = D.zoneFor ? D.zoneFor(sc, b) : null;
      litSteps.push({ key: sc.id + "." + b, d: z ? DISTRICT_OF[z] || null : null, n: n++ });
    }
  }
  return litSteps;
}
// where the shown step stands among the story's steps (Go deeper: after all of them)
function storyPos() {
  const sc = D.current();
  if (!sc) return 0;
  if (sc.optional) return Infinity;
  const story = sc.act === "detail" ? D.byId[D.stations[sc.station].story] : sc, b = sc.act === "detail" ? story.beats.length - 1 : S.beat;
  const it = districtSteps().find((x) => x.key === story.id + "." + b);
  return it ? it.n : 0;
}
D.lit = function (zone) {
  const d = DISTRICT_OF[zone];
  if (!d) return 1;
  const key = S.still ? "s" + S.idx + "." + S.beat : "v" + S.litVer;
  if (litCache.key !== key) {
    const at = S.still ? storyPos() : 0, all = {}, got = {};
    for (const x of districtSteps()) {
      if (!x.d) continue;
      all[x.d] = (all[x.d] || 0) + 1;
      if (S.still ? x.n < at : S.learned[x.key]) got[x.d] = (got[x.d] || 0) + 1;
    }
    const m = {};
    for (const k in all) m[k] = (got[k] || 0) / all[k];
    litCache = { key, m };
  }
  return litCache.m[d] == null ? 1 : litCache.m[d];
};
// the step on screen is learned once it has played to its end with nothing left waiting
function learnNow() {
  if (S.still || S.paused || S.p < 1 || S.delay > 0) return;
  const sc = D.current();
  if (!sc || sc.act === "detail" || D.waiting()) return;
  if (UI.feedbackLearned) UI.feedbackLearned(keyNow()); // (35-feedback.js)
  D.chapters?.learned(keyNow());
  if (S.learned[keyNow()]) return;
  S.learned[keyNow()] = true;
  S.litVer++;
  save("done");
  if (UI.districtsLit) UI.districtsLit();
}

// the current step's beat, and its key "<scene>.<step>"
const beatNow = () => {
  const sc = D.current();
  return sc && sc.act !== "detail" ? sc.beats[S.beat] || null : null;
};
const keyNow = () => D.current().id + "." + S.beat;
const doitAt = (b) => (b && b.doit && typeof b.doit.at === "number" ? U.clamp(b.doit.at, 0, 1) : 0.4);
// didIt(): the current step's move: "you", "auto", or null while it waits for the viewer. A step
// with no move is "auto". A still picture answers from ?doit= (default "auto": the step's end).
D.didIt = function () {
  const b = beatNow();
  if (!b || !b.doit) return "auto";
  const k = keyNow();
  if (S.done[k]) return S.done[k];
  if (S.still) return S.doitMode === "wait" || S.doitMode === "found" || S.doitMode === "asked" ? null : S.doitMode === "you" ? "you" : "auto";
  return null;
};
// (D139) the moves and the answer of any step, for a step that lists them (your own ticket's last
// step, ticket.8): didAt(key) "you" | "auto" | null; pickAt(key) { pick, revealed }. A still picture
// answers as if every move was the viewer's and every answer picked
D.didAt = function (key) {
  if (S.still) return "you";
  return S.done[key] === "you" || S.done[key] === "auto" ? S.done[key] : null;
};
D.pickAt = function (key) {
  const sc = D.byId[String(key).split(".")[0]], b = sc && sc.beats[parseInt(String(key).split(".")[1], 10) || 0];
  if (S.still) return { pick: b && b.predict ? b.predict.answer : null, revealed: false };
  return { pick: S.picks[key] == null ? null : S.picks[key], revealed: !!S.revealed[key] };
};
// (D140) how many of a stop's moves and decisions were the viewer's own: { mine, total }. A move is
// theirs when they made it (not Next); a decision when they picked it (not shown by Next). Your own
// ticket's last step says "You did a whole ticket." only when most were theirs, and "You saw" otherwise
D.practiceMine = function (id) {
  const sc = D.byId[id];
  let mine = 0, total = 0;
  if (!sc) return { mine, total };
  sc.beats.forEach((b, i) => {
    const key = id + "." + i;
    if (b.doit) {
      total++;
      if (D.didAt(key) === "you") mine++;
    } else if (b.predict) {
      total++;
      const p = D.pickAt(key);
      if (p.pick != null && !p.revealed) mine++;
    }
  });
  return { mine, total };
};
// (D139) a stop's moves and decision forgotten, every one waiting again (Do it again); (D141) its steps are
// this visit's to say (S.touched), so the rest of the deck's kept answers are written back whole
function clearStop(id) {
  const sc = D.byId[id];
  if (!sc) return false;
  const T = S.touched || (S.touched = Object.create(null));
  sc.beats.forEach((_, b) => {
    const k = id + "." + b;
    T[k] = true;
    for (const m of [S.done, S.doneT, S.picks, S.revealed, S.kept, S.clued || {}, S.told || {}, S.pickT || {}]) delete m[k];
  });
  if (UI.practiceForget) UI.practiceForget(id);
  save("done");
  save("picks");
  return true;
}
// (D141) your own ticket, as Practice says it: { phase: "none" | "part" | "done", at: the first stage whose
// move or decision is not made yet }. What this browser keeps counts with this visit's (a return before
// Pick up has its moves in deck.done and its answers in deck.picks). Never a count shown
const practiceStop = () => (D.story || []).find((s) => s.practice) || null;
// (D142) Do it again from Practice keeps Done until the new try's first move or decision. S.again: { id,
// snap, touched } while your own ticket shows afresh with none made yet. What it held stays in this browser
// (doneOut and picksOut write it back) and in Practice's words ("Done: do it again", or D143's "Seen: try
// it yourself"); the first move or decision lets it go (letGo); leaving the ticket, or arriving back at your
// place, with none made brings it back (bringBack). So one tap to look, then Back to your place, loses nothing
S.again = null;
const AGAIN_MAPS = ["done", "doneT", "picks", "revealed", "kept", "clued", "told", "pickT"];
function holdStop(id) {
  const sc = D.byId[id];
  if (!sc) return;
  const snap = {}, touched = {}, T = S.touched || {};
  for (const m of AGAIN_MAPS) {
    snap[m] = {};
    const src = S[m] || {};
    sc.beats.forEach((_, b) => {
      const k = id + "." + b;
      if (src[k] != null) snap[m][k] = src[k];
    });
  }
  sc.beats.forEach((_, b) => {
    if (T[id + "." + b]) touched[id + "." + b] = true;
  });
  S.again = { id, snap, touched };
}
function letGo(key) {
  if (!S.again || String(key || "").split(".")[0] !== S.again.id) return;
  S.again = null;
  // (the old record leaves this browser whole, its moves and its decision, whichever the first move writes)
  save("done");
  save("picks");
}
function bringBack() {
  const a = S.again;
  if (!a) return false;
  S.again = null;
  for (const m of AGAIN_MAPS) Object.assign(S[m] || (S[m] = Object.create(null)), a.snap[m]);
  const T = S.touched || (S.touched = Object.create(null)), sc = D.byId[a.id];
  if (sc)
    sc.beats.forEach((_, b) => {
      const k = a.id + "." + b;
      if (a.touched[k]) T[k] = true;
      else delete T[k];
    });
  return true;
}
// (D143) And `seen`: done, but most of its moves made by Next and its decision shown by Next, the test of
// its last step's headline, "You saw a whole ticket." (30-ui.js, Deck.practiceMine). Practice then says
// "Seen: try it yourself", never "Done": Next counts as made (the ticket is over), not as the learner's own
D.practiceTicket = function () {
  const sc = practiceStop();
  if (!sc) return { phase: "none", at: "" };
  const MOVE = ["you", "auto"];
  if (S.again && S.again.id === sc.id) {
    // (D142) no move made yet: done, as the record it holds says, seen or the learner's own
    const a = S.again.snap;
    let all = 0, own = 0;
    sc.beats.forEach((b, i) => {
      const k = sc.id + "." + i;
      if (!b.doit && !b.predict) return;
      all++;
      const mine = b.doit ? (MOVE.includes(a.done[k]) ? a.done[k] : a.kept[k]) === "you" : a.picks[k] != null && !a.revealed[k];
      if (mine) own++;
    });
    return { phase: "done", at: sc.id + ".0", seen: own * 2 < all };
  }
  const P = S.keptBack || S.still ? null : load("picks"), T = S.touched || {};
  const kept = P && P.picks && typeof P.picks === "object" ? P.picks : {}, keptRv = P && P.revealed && typeof P.revealed === "object" ? P.revealed : {};
  let total = 0, made = 0, mine = 0, first = "";
  sc.beats.forEach((b, i) => {
    if (!b.doit && !b.predict) return;
    const k = sc.id + "." + i;
    total++;
    let did, own;
    if (b.doit) {
      const how = MOVE.includes(S.done[k]) ? S.done[k] : MOVE.includes(S.kept[k]) ? S.kept[k] : "";
      did = !!how;
      own = how === "you";
    } else {
      const here = S.picks[k] != null, back = !here && kept[k] != null && !T[k];
      did = here || back;
      own = here ? !S.revealed[k] : back && keptRv[k] !== true;
    }
    if (own) mine++;
    if (did) made++;
    else if (!first) first = k;
  });
  const phase = !made ? "none" : made < total ? "part" : "done";
  return { phase, at: first || sc.id + ".0", seen: phase === "done" && mine * 2 < total };
};
// (D141) Practice opens your own ticket as a look-up (your place is kept): part done, at its first stage
// not done, the stages done before as they were; done, afresh from its card (as Do it again). `outside`:
// opened by a link from outside the deck
D.practiceTicketGo = function (outside) {
  const sc = practiceStop();
  if (!sc || !D.lookup) return false;
  // (D142) a new try with no move made yet, opened again: from its card, as it is
  if (S.again && S.again.id === sc.id) return D.lookup.go(sc.id, 0, !!outside);
  restoreStop(sc.id);
  const t = D.practiceTicket();
  // (D142) done: afresh on screen, what it held kept until the first move or decision
  if (t.phase === "done") {
    holdStop(sc.id);
    clearStop(sc.id);
  }
  const [id, b] = (t.phase === "part" ? t.at : sc.id + ".0").split(".");
  return D.lookup.go(id, parseInt(b, 10) || 0, !!outside);
};
// where the current step holds (its doit.at), or null when it does not hold now
function holdAt() {
  const b = beatNow();
  if (!b || !b.doit || D.didIt() !== null) return null;
  return doitAt(b);
}
D.holdAt = holdAt;
// is the step at its hold now (the pointer resting beside the control, the step paused)?
D.holding = () => {
  const h = holdAt();
  return h != null && S.p >= h - 1e-6 && S.delay <= 0;
};
// doit(how): the viewer's move is made: "you" (a tap on the control or the chip, Enter on it) or
// "auto" (Next, Space, a swipe, "Play it for me"). The step plays on from the hold; a tap before
// the hold jumps to it. Returns false when there is nothing to release.
D.doit = function (how) {
  const b = beatNow();
  if (!b || !b.doit) return false;
  const k = keyNow();
  if (S.done[k] || S.still) return false;
  // a step with two things to settle (beat.find, 43-find.js): the line first, then the decision
  if (b.find && D.find) {
    how = D.find.step(how);
    if (!how) return true;
  }
  letGo(k); // (D142) the new try's first move
  S.done[k] = how === "you" ? "you" : "auto";
  S.doneT[k] = S.t;
  const at = doitAt(b);
  if (S.p < at) S.p = at;
  S.delay = 0;
  S.heldFor = 0;
  S.nudge = 0;
  if (S.reduced) S.p = 1;
  save("done");
  if (UI.doitDone) UI.doitDone(D.current(), S.beat, S.done[k]);
  return true;
};
// reveal(): Next on a question nobody answered shows the answer (never "Not quite"), and the
// after-answer picture plays as after a pick. A second Next goes on.
D.reveal = function () {
  const sc = D.current(), b = beatNow();
  if (!b || !b.predict) return false;
  const k = keyNow();
  if (S.picks[k] != null) return false;
  letGo(k); // (D142)
  S.picks[k] = b.predict.answer;
  if (UI.feedbackAnswered && !Array.isArray(b.predict.whatIf)) UI.feedbackAnswered(k, { pick: null, shown: true });
  S.revealed[k] = true;
  (S.pickT || (S.pickT = Object.create(null)))[k] = S.t;
  save("picks");
  UI.showPick(sc, S.beat, b.predict.answer, { revealed: true });
  return true;
};
// a move or a question on the current step that Next settles first (Next then stays on the step)
D.waiting = function () {
  const b = beatNow();
  if (!b) return "";
  if (b.doit && D.didIt() === null) return "doit";
  if (b.predict && S.picks[keyNow()] == null) return "predict";
  return "";
};
// the viewer touched something: the idle clocks start again
D.poke = function () {
  S.idleT = 0;
  S.heldFor = 0;
  S.nudge = 0;
  if (UI.poked) UI.poked();
};

const DEFAULT_CAM = { pos: [0, 4.4, 15.5], look: [0, 1.7, 0], fov: 34 };

// Chapters. The deck is ONE overview (design/ROUND8.md D16): its scenes name no `chapter` and all
// get the same one, so the stops are numbered 01, 02, ... straight through, and there need be no
// detail scenes at all. A deck that still names more than one chapter (the Round 7 scenes) works
// as before: stops are numbered inside their chapter. The one chapter's key is the last entry of
// Deck.CHAPTERS (30-ui.js: "deep", for the old scenes' sake); nothing here depends on its name.
function prepare() {
  const keys = (D.CHAPTERS || []).map((c) => c.key);
  const ONE = keys.length ? keys[keys.length - 1] : "deep";
  const story = D.scenes.filter((s) => s.act !== "detail");
  const detail = D.scenes.filter((s) => s.act === "detail");
  D.stations = Object.create(null);
  D.stationList = [];
  D.places = [];
  const placeOf = Object.create(null);
  const numIn = Object.create(null);
  for (const sc of story) {
    sc.chapter = sc.chapter || ONE;
    if (!sc.station) sc.station = sc.id;
    if (D.stations[sc.station]) continue;
    const st = { key: sc.station, index: D.stationList.length, story: sc.id, details: [], world: !!sc.world, name: sc.stationName || sc.title, num: "", x: 0, numbered: false, chapter: sc.chapter };
    if (!st.world) {
      // several stops can share one place on the floor (place: "lot"): same spot, a new chapter
      const pk = sc.place || sc.station;
      if (!placeOf[pk]) {
        placeOf[pk] = { key: pk, slot: D.places.length, x: D.places.length * D.SPACING, name: sc.placeName || st.name, stations: [] };
        D.places.push(placeOf[pk]);
      }
      st.place = pk;
      st.x = placeOf[pk].x;
      placeOf[pk].stations.push(st);
      if (sc.rail !== false) {
        numIn[sc.chapter] = (numIn[sc.chapter] || 0) + 1;
        st.numbered = true;
        st.num = String(numIn[sc.chapter]).padStart(2, "0");
      }
    }
    D.stations[sc.station] = st;
    D.stationList.push(st);
  }
  const x0 = D.places.length ? D.places[0].x : 0, x1 = D.places.length ? D.places[D.places.length - 1].x : 0;
  D.worldInfo = { x0, x1, cx: (x0 + x1) / 2, length: x1 - x0, spacing: D.SPACING, count: D.places.length, stations: D.stations, places: D.places };
  for (const st of D.stationList) if (st.world) st.x = 0;

  const ok = [];
  for (const sc of detail) {
    const st = D.stations[sc.station];
    sc.chapter = keys.includes("deep") || !st ? "deep" : st.chapter; // (the page lists detail scenes by themselves)
    if (!st) {
      D.fail("scene " + sc.id, new Error('detail scene names station "' + sc.station + '" but no story scene has it'));
      continue;
    }
    st.details.push(sc.id);
    ok.push(sc);
  }
  ok.sort((a, b) => D.stations[a.station].index - D.stations[b.station].index);
  D.story = story;
  D.order = story.concat(ok);
}

function buildWorld() {
  if (!W.ok) return;
  // the floor prints a stop's number and name where it meets the guide line. A deck whose stops all
  // stand on ONE place (the overview: every stop is on the platform) has nothing to tell apart
  // there: no name is printed (the page's own top line and rail name the stop)
  const onePlace = D.places.length === 1 && D.places[0].stations.length > 1;
  W.buildFloor(
    D.places.map((p) => {
      const nums = p.stations.filter((s) => s.numbered).map((s) => s.num);
      return { key: p.key, x: p.x, name: nums.length && !onePlace ? p.name : "", num: onePlace ? "" : nums.length > 1 ? nums[0] + "-" + nums[nums.length - 1] : nums[0] || "", tick: !onePlace };
    })
  );
  const padded = Object.create(null);
  for (const sc of D.story) {
    const st = D.stations[sc.station];
    const group = new THREE.Group();
    group.position.set(st.world ? 0 : st.x, 0, 0);
    W.root.add(group);
    sc._group = group;
    // a plain plate under the place, once, by the place's FIRST stop: pad: false there means the
    // place has no plate at all (a later stop of the same place does not get one either)
    if (!st.world && st.story === sc.id && !padded[st.place]) {
      padded[st.place] = true;
      if (sc.pad !== false) group.add(kit.pad(typeof sc.pad === "object" ? sc.pad : {}));
    }
    try {
      if (sc.objs) sc._objs = (D.byId[sc.objs] && D.byId[sc.objs]._objs) || {};
      else sc._objs = (sc.build && sc.build({ THREE, kit, group, D, U, T: D.tokens, station: st, world: D.worldInfo })) || {};
    } catch (e) {
      sc._broken = true;
      D.fail("build " + sc.id, e);
    }
  }
}

function camsOf(sc) {
  if (!sc._cams) {
    let c = sc.cams;
    if (typeof c === "function") c = c(D.worldInfo);
    sc._cams = c || {};
  }
  return sc._cams;
}

// Details: the camera stays above the floor and shows the stop's OWN picture (its story
// camera's subject, as the story leaves it), small and dimmed, in the empty area beside the
// panels. UI.emptyBox() measures that area. Round 7: the engine measures what is really drawn
// at the stop (its visible parts) and puts the camera on the story camera's side of it, at the
// distance where the whole subject lands inside that area: never cut by a panel, never a strip
// of floor or lettering. With no room beside the panels (two panels, or a phone) there is no
// backdrop: the veil is nearly black.
//   a detail scene may set backdrop: "<cam name of its story scene>" to pick another side,
//   or cam: { pos, look, fov } for a pose of its own (used as it is, in the stop's space).
S.detailShift = [0, 0];
function detailPose(sc) {
  const st = D.stations[sc.station];
  const ox = st.world ? 0 : st.x;
  const veil = document.getElementById("veil");
  if (sc.cam) {
    S.detailShift = [0, 0];
    setVeil(veil, null);
    return placed(sc.cam, ox);
  }
  const story = D.byId[st.story];
  const cams = camsOf(story);
  let base;
  if (sc.backdrop && cams[sc.backdrop]) base = placed(cams[sc.backdrop], ox);
  else base = poseFor(story, story.beats.length - 1);
  const w = window.innerWidth, h = window.innerHeight;
  const box = UI.emptyBox ? UI.emptyBox() : null;
  setVeil(veil, box);
  if (box) {
    S.detailShift = [(box.x + box.w / 2) / w - 0.5, (box.y + box.h / 2) / h - 0.5];
    const fit = st.world ? null : fitSubject(st, base, box, w, h);
    if (fit) return fit;
    // nothing to measure: pull the story shot back until its subject roughly fits the box
    const k = U.clamp(Math.max(w / box.w, h / box.h) * 0.72, 1.6, 4.5);
    return pulledBack(base, k);
  }
  // no room beside the panels: the picture stays behind the (nearly black) veil
  S.detailShift = [0, -0.02];
  return pulledBack(base, 1.7);
}

function pulledBack(base, k) {
  const fog = base.fog || [30, 120];
  const P = (i) => base.look[i] + (base.pos[i] - base.look[i]) * k;
  return { pos: [P(0), P(1), P(2)], look: base.look.slice(), fov: base.fov || 34, fog: [fog[0] * k, fog[1] * k], exact: base.exact };
}

// the veil: nearly black everywhere, a softer window where the backdrop sits (none without room)
function setVeil(veil, box) {
  if (!veil) return;
  veil.classList.toggle("framed", !!box);
  if (!box) return;
  veil.style.setProperty("--vx", Math.round(box.x + box.w / 2) + "px");
  veil.style.setProperty("--vy", Math.round(box.y + box.h / 2) + "px");
  veil.style.setProperty("--vw", Math.round(box.w * 0.62) + "px");
  veil.style.setProperty("--vh", Math.round(box.h * 0.62) + "px");
}

// The stop's visible parts as they stand now (the story at its last step), in world space.
// The floor plate (kit.pad), glow sprites, faded-out parts and anything marked
// userData.noFrame are left out.
function subjectBounds(st) {
  const out = new THREE.Box3(), tmp = new THREE.Box3();
  let n = 0;
  const walk = (o) => {
    if (!o.visible || o.userData.noFrame || o.userData.pad) return;
    const g = o.geometry;
    if (g && !o.isSprite && (o.isMesh || o.isLine || o.isPoints)) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const seen = mats.some((m) => m && m.visible !== false && !(m.transparent && m.opacity < 0.05));
      if (seen) {
        if (!g.boundingBox) g.computeBoundingBox();
        if (g.boundingBox && isFinite(g.boundingBox.min.x)) {
          tmp.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
          out.union(tmp);
          n++;
        }
      }
    }
    for (const c of o.children) walk(c);
  };
  for (const sc of D.story) {
    const s2 = D.stations[sc.station];
    if (!sc._group || s2.world || s2.place !== st.place || !sc._group.visible) continue;
    sc._group.updateMatrixWorld(true);
    walk(sc._group);
  }
  if (!n) return null;
  // keep to the stop's own ground (a stray far part must not shrink the picture)
  out.min.x = Math.max(out.min.x, st.x - 14);
  out.max.x = Math.min(out.max.x, st.x + 14);
  out.min.z = Math.max(out.min.z, -10);
  out.max.z = Math.min(out.max.z, 10);
  out.min.y = Math.max(out.min.y, 0);
  out.max.y = Math.min(out.max.y, 14);
  return out.isEmpty() ? null : out;
}

// The camera on the story camera's side of the subject, at the distance where every corner of
// the subject's box lands inside the empty area on screen (86% of it).
const FIT = {};
function fitSubject(st, base, box, w, h) {
  if (!W.ok) return null;
  updateScenes(0); // the stop as the story leaves it, before measuring
  const b = subjectBounds(st);
  if (!b) return null;
  const c = b.getCenter(new THREE.Vector3());
  const dir = new THREE.Vector3(base.pos[0] - base.look[0], base.pos[1] - base.look[1], base.pos[2] - base.look[2]);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0.3, 1);
  dir.normalize();
  if (dir.y < 0.2) {
    // at least a little from above: never flat along the floor
    dir.y = 0.2;
    dir.normalize();
  }
  const fov = base.fov || 34;
  const cam = FIT.cam || (FIT.cam = new THREE.PerspectiveCamera(fov, w / h, 0.1, 4000));
  cam.fov = fov;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  const ax = (box.w / w) * 0.86, ay = (box.h / h) * 0.86; // half the box, in screen units (-1..1)
  const corners = [];
  for (let i = 0; i < 8; i++) corners.push(new THREE.Vector3(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z));
  const v = new THREE.Vector3();
  const r = b.getSize(v).length() / 2;
  let d = r * 3 + 4;
  for (let it = 0; it < 6; it++) {
    cam.position.copy(c).addScaledVector(dir, d);
    cam.lookAt(c);
    cam.updateMatrixWorld(true);
    let ex = 0, ey = 0;
    for (const p of corners) {
      v.copy(p).project(cam);
      ex = Math.max(ex, Math.abs(v.x));
      ey = Math.max(ey, Math.abs(v.y));
    }
    const k = Math.max(ex / ax, ey / ay);
    if (Math.abs(k - 1) < 0.015) break;
    d = Math.max(r + 1, d * k);
  }
  d = U.clamp(d, 6, 600);
  const pos = c.clone().addScaledVector(dir, d);
  return { pos: [pos.x, pos.y, pos.z], look: [c.x, c.y, c.z], fov, fog: [d + r * 1.2, d + r * 4 + 90] };
}

// The cams entry a step uses: its own `cam`, else the nearest earlier step's, else cams.main.
function camOf(sc, b) {
  const cams = camsOf(sc);
  let name;
  for (let i = b; i >= 0; i--)
    if (sc.beats[i] && sc.beats[i].cam) {
      name = sc.beats[i].cam;
      break;
    }
  return { name: (name && cams[name] && name) || (cams.main ? "main" : ""), cam: (name && cams[name]) || cams.main || DEFAULT_CAM };
}
// A cams entry as the pose for this screen (its `phone` pose on a narrow one: Deck.world.pose),
// moved to the stop's place on the floor.
function placed(cam, ox) {
  const p = W.pose(cam);
  return { pos: [p.pos[0] + ox, p.pos[1], p.pos[2]], look: [p.look[0] + ox, p.look[1], p.look[2]], fov: p.fov, fog: p.fog, exact: p.exact };
}
function poseFor(sc, b) {
  if (sc.act === "detail") return detailPose(sc);
  return placed(camOf(sc, b).cam, sc.world ? 0 : D.stations[sc.station].x);
}

// A step whose camera moves inside it (ROUND8-OVERVIEW create.1: "one camera move from the
// dial's rim to the pair of bays ... the camera travels with it"): the beat names the cams entry
// it starts at (camFrom) and the part of the step the move takes (camMove: [a, b] of p, eased).
// It flies to the start, holds, moves to its own cam over [a, b], and holds there. A still picture
// at p is drawn where the move is at p; reduced motion cuts to the end (p is 1 at once).
function moveOf(sc, b) {
  const beat = sc.beats && sc.beats[b];
  // (draft D) a cutscene's camera keys: [[p, "cam", ease], ...] (34-cine.js)
  if (beat && beat.cine && Array.isArray(beat.cine.keys) && beat.cine.keys.length && sc.act !== "detail") {
    const cams = camsOf(sc), ox = sc.world ? 0 : D.stations[sc.station].x;
    const keys = beat.cine.keys.filter((k) => cams[k[1]]).map((k) => ({ p: k[0], pose: placed(cams[k[1]], ox), ease: k[2] || "glide" }));
    if (keys.length) return { keys, from: keys[0].pose, to: keys[keys.length - 1].pose };
  }
  if (!beat || !beat.camFrom || sc.act === "detail") return null;
  const c = camsOf(sc)[beat.camFrom];
  if (!c) return null;
  const span = Array.isArray(beat.camMove) ? beat.camMove : [0, 0.4];
  return { from: placed(c, sc.world ? 0 : D.stations[sc.station].x), to: poseFor(sc, b), a: span[0], b: span[1] };
}
function lerpPose(A, B, k) {
  const L = (x, y) => x + (y - x) * k;
  const fa = A.fog || [30, 120], fb = B.fog || [30, 120];
  return { pos: A.pos.map((v, i) => L(v, B.pos[i])), look: A.look.map((v, i) => L(v, B.look[i])), fov: L(A.fov || 34, B.fov || 34), fog: [L(fa[0], fb[0]), L(fa[1], fb[1])], exact: k < 0.5 ? A.exact : B.exact };
}
function holdMove() {
  const mv = S.move;
  if (!mv || S.looking || (W.flying && W.flying())) return;
  if (mv.keys) return void W.hold(D.cine.poseAt(mv.keys, S.p, lerpPose));
  W.hold(lerpPose(mv.from, mv.to, U.inOut(U.seq(S.p, mv.a, mv.b))));
}

function applyShift(sc, instant) {
  // the picture is pushed right only where the words sit top left: never in the page's phone layout
  const wide = (W.aspect || 1.7) > 1.25 && !W.narrow;
  let x = 0, y = 0;
  if (sc.act === "detail") {
    x = S.detailShift[0];
    y = S.detailShift[1];
  } else {
    if (sc.shift) {
      x = wide ? sc.shift[0] : 0;
      y = sc.shift[1];
    } else if (sc.world) {
      y = wide ? 0.05 : 0.08;
    } else {
      x = wide ? 0.12 : 0;
      y = wide ? 0.03 : 0.02;
    }
  }
  W.setShift(x, y, instant);
}

// ---- (D133) links to one exact place ----
// "#<stop>.<step>" opens that step ("#path.3"); "#<stop>" its first step, as before; "#codex/<word>"
// opens the codex at that word or page ("#codex/look-it-up"). A step's number is the one it had when
// the link was written: links began at Deck.linksFrom (the step moves' number then, 05-place.js), and a
// link the deck writes after a later move carries its number ("#path.4@4"), so Deck.stepMoves brings an
// old link to the step it meant, as it brings a saved place forward.
//   D.links.parse(hash)   -> { id, beat } (a step of the deck as it is now) | { codex: "<slug>" } | null
//   D.links.href(id, b)   -> the link the address bar shows for that step
//   D.links.slug(word)    -> a codex word as a link writes it: "Where is the problem?" -> "where-is-the-problem"
const LINK_STEP = /^([a-z][a-z0-9-]*)(?:\.(\d+))?(?:@(\d+))?$/;
const linksFrom = () => (Number.isInteger(D.linksFrom) && D.linksFrom >= 0 ? D.linksFrom : D.stepMovesLatest ? D.stepMovesLatest() : 0);
D.links = {
  slug: (w) => String(w == null ? "" : w).toLowerCase().replace(/[`'’]/g, "").replace(/[^a-z0-9_]+/g, "-").replace(/^-+|-+$/g, ""),
  parse(hash) {
    let h = String(hash || "").replace(/^#/, "");
    try {
      h = decodeURIComponent(h);
    } catch (e) {}
    if (!h) return null;
    // (D141) "#practice" opens Practice; "#practice/<item>" one of its items (Deck.practice's ids). An item
    // the deck does not have opens Practice. "#codex/training", Training's old home, opens its steps
    const pr = /^practice(?:\/(.*))?$/.exec(h);
    if (pr) return { practice: D.links.slug(pr[1] || "") };
    const c = /^codex\/(.+)$/.exec(h);
    if (c && D.links.slug(c[1]) === "training") return { practice: "your-first-option" };
    if (c) return D.links.slug(c[1]) ? { codex: D.links.slug(c[1]) } : null;
    const m = LINK_STEP.exec(h);
    if (!m || !D.byId[m[1]]) return null;
    let id = m[1], beat = m[2] == null ? 0 : parseInt(m[2], 10);
    if (m[2] != null && D.stepKeyNow) {
      const [nid, nb] = D.stepKeyNow(id + "." + beat, m[3] == null ? linksFrom() : parseInt(m[3], 10)).split(".");
      if (D.byId[nid]) (id = nid), (beat = parseInt(nb, 10) || 0);
    }
    // a step the stop does not have opens the stop's first step
    if (!(beat >= 0 && beat < D.byId[id].beats.length)) beat = 0;
    return { id, beat };
  },
  href(id, beat) {
    const latest = D.stepMovesLatest ? D.stepMovesLatest() : 0;
    return "#" + id + "." + (beat || 0) + (latest > linksFrom() ? "@" + latest : "");
  },
};

// ---- (D133) a look-up: a visit opened by a link, or a step opened from the codex's Look it up page ----
// It never writes the saved place (deck.at): a learner who opens a link, in a fresh browser or in one
// that keeps their place, finds the place as it was. "Back to your place" (30-ui.js) goes there and the
// look-up ends; so does arriving there any other way, Pick up and Start on the mission card (which a
// look-up that reaches it offers, as a return does), and Start again. While it lasts the address bar
// still shows the step on screen, so it can be copied as a link. (D134) A look-up that keeps no place (a
// fresh browser's, or one whose place is the mission card) ends the first time the learner reads on by
// Next, Right or a swipe (D.nav.next): there is nothing to protect, and the deck says it saves the place
//   S.lookup  null | { at: "<the saved place>" ("" when there is none), all: true when opened by a
//             link from outside (the codex then shows every page and word lit, until the look-up ends) }
S.lookup = null;
// (D134) the place a look-up keeps: a story step past the mission card, as "Pick up" offers (offerResume);
// "" when there is nothing to keep
function keepAt(at) {
  const [id, b] = String(at || "").split(".");
  const i = indexOfId(id);
  if (i < 0 || D.order[i].act === "detail") return "";
  const beat = U.clamp(parseInt(b, 10) || 0, 0, D.order[i].beats.length - 1);
  return UI.stepNumber && UI.stepNumber(D.order[i], beat) > 1 ? id + "." + beat : "";
}
D.lookup = {
  on: () => S.lookup,
  // (D142) the place a look-up keeps, or would keep if one began now ("" when there is none): what Review a
  // chapter's line may promise "Back to your place" for
  place: () => (S.lookup ? S.lookup.at : keepAt((UI.resumeAt && S.resumeKey) || S.atKey)),
  // a step opened as a look-up; `outside`: by a link (the address bar), not from inside the deck
  go(id, beat, outside) {
    const i = indexOfId(id);
    if (i < 0) return false;
    if (!S.lookup) S.lookup = { at: keepAt((UI.resumeAt && S.resumeKey) || S.atKey), all: !!outside };
    else if (outside) S.lookup.all = true;
    S.dug = false;
    goto(i, U.clamp(beat || 0, 0, D.order[i].beats.length - 1));
    return true;
  },
  // back to the saved place; the look-up ends
  back() {
    const at = S.lookup ? S.lookup.at : "";
    S.lookup = null;
    const [id, b] = String(at || "").split(".");
    const i = indexOfId(id);
    if (i < 0) return false;
    S.dug = false;
    goto(i, U.clamp(parseInt(b, 10) || 0, 0, D.order[i].beats.length - 1));
    return true;
  },
  end() {
    S.lookup = null;
  },
};
// the mission card's offer, "Pick up at step N" with "Last time: ...", for the step `at` names: on a
// return, and on a look-up that reaches the mission card. Nothing to offer for step 1 or a page behind a stop
function offerResume(at) {
  const [id, b] = String(at || "").split(".");
  const i = indexOfId(id);
  if (i < 0 || D.order[i].act === "detail") return false;
  const n = UI.stepNumber ? UI.stepNumber(D.order[i], parseInt(b, 10) || 0) : 0;
  if (n <= 1) return false;
  UI.resumeAt = n;
  // (D179) and its name as the top line counts it, "step 4 of chapter 2" (UI.stepLabel)
  UI.resumeLabel = UI.stepLabel ? UI.stepLabel(D.order[i], U.clamp(parseInt(b, 10) || 0, 0, D.order[i].beats.length - 1)) : "";
  // (Version 12) left inside Go deeper: "Pick up in Go deeper"
  UI.resumeIn = D.order[i].optional ? (D.order[i].level === "next" ? "the next level" : D.order[i].stationName || D.order[i].title) : "";
  S.resumeKey = at; // (deck.at is not written while the card offers it: D133)
  // (D80) "Last time: <that step's headline>." on the mission card, before anything else
  const lb = D.order[i].beats[U.clamp(parseInt(b, 10) || 0, 0, D.order[i].beats.length - 1)] || {};
  const said = String(lb.words || (lb.card && lb.card.title) || D.order[i].title || "").replace(/\*\*/g, "").trim();
  UI.lastTime = said ? (/[.?!]$/.test(said) ? said : said + ".") : "";
  return true;
}

let lastHash = "";
function setHash(h) {
  if (S.still) return;
  if (location.hash === h) return;
  lastHash = h;
  try {
    history.replaceState(null, "", h);
  } catch (e) {
    try {
      location.hash = h;
    } catch (e2) {}
  }
}

function goto(idx, beat, o) {
  o = o || {};
  // (D87) a new step ends a look round a district (the camera goes to the step's own pose below)
  if (S.looking) {
    S.looking = null;
    if (UI.lookChanged) UI.lookChanged();
  }
  idx = U.clamp(idx, 0, D.order.length - 1);
  const sc = D.order[idx];
  beat = U.clamp(beat, 0, Math.max(0, sc.beats.length - 1));
  const prev = D.order[S.idx];
  const sceneChanged = idx !== S.idx;
  if (sceneChanged && prev) S.fromPlace = D.stations[prev.station].place;
  S.idx = idx;
  S.beat = beat;
  // (D142) your own ticket opened again done, no move made: leaving it, or arriving back at your place,
  // brings its record back as it was
  if (S.again && (sc.id !== S.again.id || (S.lookup && sc.act !== "detail" && S.lookup.at === sc.id + "." + beat))) bringBack();
  // (D133) a look-up that comes to its saved place has ended (the learner is back); one that comes to the
  // mission card is offered its saved place there, as a return is (before the card is drawn)
  if (S.lookup && sc.act !== "detail" && S.lookup.at === sc.id + "." + beat) S.lookup = null;
  if (S.lookup && S.lookup.at && idx === 0 && beat === 0 && !UI.resumeAt && !S.still) offerResume(S.lookup.at);
  const instant = !!o.instant || S.still || S.reduced;
  // the words and panels first: the detail camera measures the room the panels leave
  UI.show(sc, beat, { instant, sceneChanged });
  S.move = moveOf(sc, beat);
  const pose = S.move ? S.move.from : poseFor(sc, beat);
  if (instant) {
    W.jump(pose);
    S.p = o.p == null ? 1 : o.p;
    S.delay = 0;
    holdMove();
  } else {
    const dist = W.distanceTo(pose);
    const stationChanged = sceneChanged && prev && prev.station !== sc.station;
    const dur = sceneChanged ? U.clamp(1.3 + dist * 0.028, 1.5, 3.6) : U.clamp(0.9 + dist * 0.06, 0.9, 2.2);
    W.flyTo(pose, dur, stationChanged ? Math.min(7, dist * 0.09) : 0);
    S.p = o.back ? 1 : 0;
    S.delay = o.back ? 0 : sceneChanged ? dur * 0.6 : dist > 2 ? dur * 0.35 : 0;
    // (43-find.js) a step already settled opens at its end, with Next there: nobody waits through it twice
    if (sc.beats[beat] && sc.beats[beat].find && D.didIt() !== null) (S.p = 1), (S.delay = 0);
  }
  S.dur = (sc.beats[beat] && sc.beats[beat].dur) || 1.8;
  const h = holdAt();
  if (h != null && S.p > h) S.p = h;
  S.heldFor = 0;
  S.nudge = 0;
  // the offer to continue is for the arrival only: once the viewer moves on it is gone
  if (UI.resumeAt && !(idx === 0 && beat === 0)) UI.resumeAt = 0;
  if (sc.act !== "detail") {
    S.seen[sc.id + "." + beat] = true;
    S.atKey = sc.id + "." + beat;
    // (D133) the saved place is written by moving through the deck only: never by a look-up, nor while
    // the mission card offers "Pick up" (a learner who opened the deck and left from that card lost
    // their place: the card's own step was saved over it)
    if (!S.lookup && !(UI.resumeAt && idx === 0 && beat === 0)) save("at");
  }
  applyShift(sc, instant);
  // (D133) the address names the exact step, so it can be copied as a link
  setHash(D.links.href(sc.id, beat));
  if (UI.lookbackShow) UI.lookbackShow();
}

const indexOfId = (id) => D.order.indexOf(D.byId[id]);

// A prediction step: the learner picks an answer; the page shows whether it was right.
D.pick = function (i) {
  const sc = D.current(), b = sc.beats[S.beat];
  if (!b || !b.predict) return;
  const key = sc.id + "." + S.beat;
  if (S.picks[key] != null) return;
  // (D139) your own ticket's decision: a wrong choice shows what would have happened, in plain words,
  // with "Go back" (30-ui.js UI.showWhatIf); nothing is kept, marked or counted
  if (Array.isArray(b.predict.whatIf) && i !== b.predict.answer && b.predict.whatIf[i] && !S.still) return void (UI.showWhatIf && UI.showWhatIf(sc, S.beat, i));
  // (D93) a clue first: the first wrong pick shows the step's clue, not the answer (this visit only)
  S.clued = S.clued || Object.create(null);
  if (b.predict.clue && i !== b.predict.answer && S.clued[key] == null && !S.still) {
    letGo(key); // (D142)
    S.clued[key] = i;
    if (UI.feedbackMiss && !Array.isArray(b.predict.whatIf)) UI.feedbackMiss(key, i, UI.mode() !== "hard"); // (35-feedback.js)
    return void UI.showClue(sc, S.beat, i);
  }
  letGo(key); // (D142) the new try's decision
  S.picks[key] = i;
  // (35-feedback.js) "Show the answer" keeps the first miss as the pick: told already, so it is not told again
  if (UI.feedbackAnswered && !Array.isArray(b.predict.whatIf)) {
    const told = !!(S.told && S.told[key]);
    UI.feedbackAnswered(key, { pick: told ? null : i, shown: told });
  }
  delete S.revealed[key];
  save("picks");
  // when it was picked (the deck's clock): what a step shows after the answer may take a moment
  // to play (end.2: the run applies). A still picture with ?pick=N has no time: it is long done
  (S.pickT || (S.pickT = Object.create(null)))[key] = S.t;
  UI.showPick(sc, S.beat, i);
};

// (D82) "See it again", after a wrong pick on an encounter (a mistake's question, chapter 3): the pick
// is forgotten (no count of tries is kept), and the step plays again from its start with its choices
// open, as the first time. A move already made stays made, as with R
// (D93) "Show the answer" after a clue: the first wrong pick is kept, and the answer explained
D.showAnswer = function () {
  const sc = D.current(), b = sc.beats[S.beat], key = sc.id + "." + S.beat;
  if (!b || !b.predict || S.picks[key] != null || !S.clued || S.clued[key] == null) return;
  // (D111) asked for, not missed again: the why stands under "The answer" (this visit only)
  (S.told || (S.told = Object.create(null)))[key] = true;
  D.pick(S.clued[key]); // (clued already: the pick is kept)
};

D.retry = function () {
  const sc = D.current(), b = sc.beats[S.beat];
  if (!b || !b.predict || !b.encounter) return false;
  const key = sc.id + "." + S.beat;
  const fromClue = S.picks[key] == null && S.clued && S.clued[key] != null;
  if (!fromClue && (S.picks[key] == null || S.revealed[key] || S.picks[key] === b.predict.answer)) return false;
  if (S.clued) delete S.clued[key];
  if (S.told) delete S.told[key];
  delete S.picks[key];
  delete S.revealed[key];
  if (S.pickT) delete S.pickT[key];
  save("picks");
  if (UI.unpeek) UI.unpeek();
  goto(S.idx, S.beat, { replay: true });
  const first = document.querySelector('#choice button[data-pick="0"]');
  if (first) first.focus({ preventScroll: true });
  return true;
};

// (D87) Look around this district (light): from a story step whose zone is a district, the camera
// frames that whole district (its own wide pose, Deck.platformLayout.CAMS[zone]) with the district's
// call-out cards (05-place.js reads Deck.state.looking); the step waits where it is. Back to the step
// flies back to exactly the step's pose at its progress, and the step goes on. No free camera.
//   D.look.zoneOf(sc, b)   the district a step can be looked round from, or null (not a card, a
//                          question, a move, a page behind a stop)
//   D.look.open(zone)      D.look.close()      D.look.on(): the district looked round now, or null
const LOOK_ZONES = ["github", "spacelift", "azure", "databricks"];
D.look = {
  zoneOf(sc, b) {
    if (!sc || sc.act === "detail") return null;
    const beat = sc.beats && sc.beats[b];
    if (!beat || beat.card || beat.predict || beat.doit) return null;
    const z = D.zoneFor ? D.zoneFor(sc, b) : null;
    const cams = D.platformLayout && D.platformLayout.CAMS;
    return z && LOOK_ZONES.indexOf(z) >= 0 && cams && cams[z] && D.stations[sc.station] ? z : null;
  },
  on: () => S.looking || null,
  open(zone) {
    const sc = D.current();
    if (!zone || zone !== D.look.zoneOf(sc, S.beat) || S.looking === zone) return;
    if (UI.unpeek) UI.unpeek();
    S.looking = zone;
    // (D88) a district's look pose of its own if the place gives one (D.place.lookCams), else its wide pose
    const lc = D.place && D.place.lookCams && D.place.lookCams[zone];
    const pose = placed(lc || D.platformLayout.CAMS[zone], sc.world ? 0 : D.stations[sc.station].x);
    if (S.still || S.reduced) W.hold(pose);
    else W.flyTo(pose, U.clamp(0.9 + W.distanceTo(pose) * 0.05, 1, 2));
    if (UI.lookChanged) UI.lookChanged();
  },
  close() {
    if (!S.looking) return;
    S.looking = null;
    const sc = D.current(), mv = S.move;
    // the step's own pose at its progress: where its camera move (or cutscene) stands now
    const pose = mv ? (mv.keys ? D.cine.poseAt(mv.keys, S.p, lerpPose) : lerpPose(mv.from, mv.to, U.inOut(U.seq(S.p, mv.a, mv.b)))) : poseFor(sc, S.beat);
    if (S.still || S.reduced) W.hold(pose);
    else W.flyTo(pose, U.clamp(0.9 + W.distanceTo(pose) * 0.05, 1, 2));
    if (UI.lookChanged) UI.lookChanged();
  },
};

D.nav = {
  next() {
    const sc = D.current();
    if (UI.unpeek) UI.unpeek();
    if (UI.finalStart && UI.finalStart()) return;
    // (Version 8, D47) on a replayed step, back to the check; on the final card, past its checks
    if (UI.checkNext && UI.checkNext()) return;
    // a move waiting at its hold plays by itself; a question nobody answered shows its answer.
    // Next never moves on past either in one press, and never blocks (one more Next goes on)
    const pend = D.waiting();
    if (pend === "doit") return void D.doit("auto");
    if (pend === "predict") return void D.reveal();
    // (D134) reading on ends a look-up that keeps no place (a fresh browser's), and one on the mission
    // card while it offers no "Pick up", as Start does: the place is saved from the next step on
    if (S.lookup && (!S.lookup.at || (S.idx === 0 && S.beat === 0 && !UI.resumeAt))) S.lookup = null;
    const progress = sc.act !== "detail" && D.chapters?.advance();
    if (S.beat < sc.beats.length - 1) {
      goto(S.idx, S.beat + 1);
      return D.chapters?.arrived(progress);
    }
    if (sc.act === "detail" && S.dug) {
      // we came down from the story: finish this stop's details, then carry on with the story
      const st = D.stations[sc.station];
      const pos = st.details.indexOf(sc.id);
      if (pos < st.details.length - 1) return goto(indexOfId(st.details[pos + 1]), 0);
      S.dug = false;
      const si = D.story.indexOf(D.byId[st.story]);
      if (si < D.story.length - 1) return goto(si + 1, 0);
      return;
    }
    // an optional run's last step leads back to Mission complete, never on into the next optional stop
    if (UI.endIsOptional && UI.atEnd() && UI.endIsOptional()) return void UI.backToFinal();
    if (S.idx < D.order.length - 1) {
      goto(S.idx + 1, 0);
      D.chapters?.arrived(progress);
    }
  },
  prev() {
    if (UI.unpeek) UI.unpeek();
    if (UI.checkLeave) UI.checkLeave();
    if (S.beat > 0) return goto(S.idx, S.beat - 1, { back: true });
    const sc = D.current();
    // (Version 12) Back on an optional stop's first step (Go deeper's card): Mission complete, its
    // rows shown, its checks not asked again
    if (sc.optional && UI.runOf(sc)[0] === sc && UI.backToFinal && UI.finalStep && UI.finalStep()) return void UI.backToFinal();
    if (sc.act === "detail" && S.dug) {
      const st = D.stations[sc.station];
      const pos = st.details.indexOf(sc.id);
      if (pos > 0) {
        const p = D.byId[st.details[pos - 1]];
        return goto(indexOfId(p.id), p.beats.length - 1, { back: true });
      }
      S.dug = false;
      const story = D.byId[st.story];
      return goto(indexOfId(story.id), story.beats.length - 1, { back: true });
    }
    if (S.idx > 0) goto(S.idx - 1, D.order[S.idx - 1].beats.length - 1, { back: true });
  },
  dig() {
    const sc = D.current();
    if (sc.act === "detail") return;
    const st = D.stations[sc.station];
    if (!st.details.length) return UI.toast("This stop has no details. Keep going with the right arrow.");
    S.dug = true;
    goto(indexOfId(st.details[0]), 0);
  },
  up() {
    const sc = D.current();
    if (sc.act !== "detail") return;
    const story = D.byId[D.stations[sc.station].story];
    S.dug = false;
    goto(indexOfId(story.id), story.beats.length - 1, { back: true });
  },
  goto(id, beat) {
    const i = indexOfId(id);
    if (i < 0) return;
    S.dug = false;
    goto(i, beat || 0);
  },
  first() {
    S.dug = false;
    goto(0, 0);
  },
  // Start again (the final card, the last step's control): a fresh visit, every move waiting again
  restart() {
    S.again = null; // (D142)
    if (UI.checksForget) UI.checksForget();
    if (UI.practiceForget) UI.practiceForget(); // (D139)
    S.done = Object.create(null);
    S.picks = Object.create(null);
    S.revealed = Object.create(null);
    // (D111) a fresh start gives a clue first again (a question clued before gave its answer at once)
    S.clued = Object.create(null);
    S.told = Object.create(null);
    forget();
    S.lookup = null; // (D133) a fresh visit: its place is saved again
    S.dug = false;
    goto(0, 0);
  },
  // (D139) "Do it again" (your own ticket's last step): the same ticket from its card, every move and
  // the decision waiting again. Only that stop's steps are cleared; the rest of the deck is as it was
  again(id) {
    if (!clearStop(id)) return;
    S.dug = false;
    goto(indexOfId(id), 0);
  },
  // R: play the current step again from its start (a move already made stays made)
  replay() {
    if (UI.unpeek) UI.unpeek();
    const b = beatNow();
    if (b && b.find && D.find && !S.still) D.find.again(); // (43-find.js) its two moves are the step: they are made again
    goto(S.idx, S.beat, { replay: true });
  },
  // "Pick up at step N" (the mission card): this browser's last visit, its moves and answers
  resume() {
    bringBack(); // (D142) a new try with no move made: as it was, before the kept answers come back
    const at = S.resumeKey || load("at"), picks = load("picks"), done = load("done");
    UI.resumeAt = 0;
    S.resumeKey = "";
    S.lookup = null; // (D133) a look-up that picked up its place is over
    if (picks && picks.picks) Object.assign(S.picks, picks.picks);
    if (picks && picks.revealed) Object.assign(S.revealed, picks.revealed);
    S.keptBack = true; // (D141)
    // (D80) only the moves come back as moves; a learned step's "seen" lights its district only
    if (done && typeof done === "object")
      for (const k in done) {
        if (done[k] === "you" || done[k] === "auto") S.done[k] = done[k];
        if (typeof done[k] === "string") S.learned[k] = true;
      }
    S.litVer++;
    const [id, b] = String(at || "").split(".");
    const i = indexOfId(id);
    if (i < 0) return goto(S.idx, S.beat);
    S.dug = false;
    goto(i, U.clamp(parseInt(b, 10) || 0, 0, D.order[i].beats.length - 1));
  },
  last() {
    S.dug = false;
    goto(D.order.length - 1, 0);
  },
};

// What a scene's update() receives. at(i) is the progress of step i:
// 0 before it starts, 0..1 while it plays, 1 once it is done.
// of("other-scene-id") gives the same object for another story scene, so stops
// that share one place can draw one picture from all of their steps.
const NO_STATE = { beat: -1, p: 0, t: 0, dt: 0, active: false, reduced: false, at: () => 0 };
function makeState() {
  const s = { beat: -1, p: 0, t: 0, dt: 0, active: false, reduced: false };
  s.at = (i) => (s.beat > i ? 1 : s.beat === i ? s.p : 0);
  s.of = (id) => (D.byId[id] && D.byId[id]._s) || NO_STATE;
  return s;
}

function updateScenes(dt) {
  if (!W.ok) return;
  const cur = D.current();
  const curStory = cur.act === "detail" ? D.byId[D.stations[cur.station].story] : cur;
  const ci = D.story.indexOf(curStory);
  // first work out where every stop is in its own steps, then draw: so a stop can read another's state
  for (let i = 0; i < D.story.length; i++) {
    const sc = D.story[i];
    const s = sc._s || (sc._s = makeState());
    const n = sc.beats.length;
    if (sc === curStory) {
      s.active = cur === sc;
      s.beat = cur === sc ? S.beat : n - 1;
      // (draft D) a freeze-frame holds the scene's progress (34-cine.js)
      const cb = cur === sc && sc.beats[S.beat] ? sc.beats[S.beat].cine : null;
      s.p = cur === sc ? (cb ? D.cine.sceneP(cb, S.p) : S.p) : 1;
    } else {
      s.active = false;
      s.beat = i < ci ? n - 1 : -1;
      s.p = i < ci ? 1 : 0;
    }
    s.t = S.ft;
    s.dt = dt;
    s.reduced = S.reduced || S.still;
    s.low = cur.act === "detail";
  }
  // Only the place you are at is drawn; while the camera travels, the place you left stays too.
  // Without this, props of the neighbouring places show at the edges of close shots.
  // the floor's guide line, stop names and chevrons: not behind the detail panels
  if (W.marks) W.marks.visible = cur.act !== "detail";
  const here = D.stations[curStory.station], flying = W.flying && W.flying();
  const wide = cur === curStory && cur.beats[S.beat] && cur.beats[S.beat].wide; // a step that looks along the line
  for (const sc of D.story) {
    const st = D.stations[sc.station];
    if (sc._group) sc._group.visible = wide || here.world || st.world || st.place === here.place || (flying && st.place === S.fromPlace);
  }
  for (const sc of D.story) {
    if (!sc.update || sc._broken) continue;
    try {
      sc.update(sc._s, sc._objs);
    } catch (e) {
      sc._broken = true;
      D.fail("update " + sc.id, e);
    }
  }
}

function step(dt) {
  if ((S.paused || S.looking) && !S.still) {} // the bigger map is open, or (D87) the viewer looks round a district: the step waits (34-map.js, D54)
  else if (S.delay > 0) S.delay -= dt;
  // (a still picture holds its p: mid-step pictures of a cutscene drifted on by the time they were taken)
  else if (S.p < 1 && !S.still) S.p = Math.min(1, S.p + dt / S.dur);
  // a move holds the step where the pointer rests beside its control, until the viewer acts
  const h = holdAt();
  if (h != null && S.p > h) S.p = h;
  if (!S.still) {
    S.idleT += dt;
    if (h != null && S.p >= h - 1e-6 && S.delay <= 0) S.heldFor += dt;
    else S.heldFor = 0;
    // after 6 s held with no input the drawn pointer taps the air beside the control, once
    const k = h != null ? keyNow() : "";
    const n = S.heldFor - 6;
    S.nudge = h != null && !S.nudged[k] && n > 0 && n < 0.7 && !S.reduced ? Math.sin((n / 0.7) * Math.PI) : 0;
    if (h != null && n >= 0.7) S.nudged[k] = true;
  }
  holdMove();
  learnNow();
  // (draft D) the world's clock stops while a freeze-frame holds
  const cb = beatNow() ? beatNow().cine : null;
  if (S.still) S.ft = S.t;
  else if (!(cb && D.cine.frozen(cb, S.p))) S.ft = (S.ft || 0) + dt;
  // (a freeze-frame holds every counter on its exact figure: a digit caught mid-roll reads as no number)
  D.cine.held = !S.still && !S.reduced && !!(cb && D.cine.frozen(cb, S.p));
  updateScenes(dt);
  W.tick(dt, S.t, S.still);
  D.cine.apply(D.cine.amounts(cb, S.p), S.reduced, !!cb);
  // the page's own pieces that follow the step (a move's control, the ⊕ names, Next breathing)
  // say what they want before the labels and panels are laid out, and are drawn after
  if (UI.beforeLayout) UI.beforeLayout();
  // screen-space labels (kit.label2d) follow the camera; none in the detail scenes
  // (they are laid out here too: clear of each other and of the page's words; see kit.label2d)
  if (W.ok) kit._placeLabels(W.camera, W.scene, D.current().act === "detail", { still: S.still, moving: (W.flying && W.flying()) || S.p < 1 || S.delay > 0, dt, reduced: S.reduced });
  if (UI.frame) UI.frame(dt);
}

let last = 0;
function frame(now) {
  const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016);
  last = now;
  if (D.nightWatch.active || D.friday.active) {
    requestAnimationFrame(frame);
    return;
  }
  if (D.firstTrain.active || D.shift.active) {
    (D.firstTrain.active ? D.firstTrain : D.shift).frame(dt);
    requestAnimationFrame(frame);
    return;
  }
  if (!S.still) S.t += dt;
  step(dt);
  requestAnimationFrame(frame);
}

function loadFonts() {
  if (!document.fonts || !document.fonts.load) return Promise.resolve();
  const want = [
    '800 40px "Kaisei Tokumin"', '700 40px "Kaisei Tokumin"', '800 40px "Bricolage Grotesque"', '400 40px "Yuji Boku"',
    '400 20px "IBM Plex Sans"', '500 20px "IBM Plex Sans"', '600 20px "IBM Plex Sans"',
    '400 20px "JetBrains Mono"', '500 20px "JetBrains Mono"', '600 20px "JetBrains Mono"', '700 20px "JetBrains Mono"',
  ];
  const all = Promise.all(want.map((f) => document.fonts.load(f).catch(() => null)));
  return Promise.race([all, new Promise((r) => setTimeout(r, 4000))]);
}

async function boot() {
  window.addEventListener("error", (e) => D.fail("page", e.error || e.message));
  window.addEventListener("unhandledrejection", (e) => D.fail("page", e.reason));
  S.reduced = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  D.sources = window.__DECK_SOURCES || {};
  prepare();
  if (!D.order.length) {
    D.fail("deck", new Error("no scenes"));
    return;
  }
  // (D109) before anything reads the store: names kept before a step moved are brought forward
  bringForward();
  await loadFonts();
  if (!W.init(document.getElementById("stage"))) UI.noWebGL();
  buildWorld();
  UI.init();

  const q = new URLSearchParams(location.search);
  let idx = 0, beat = 0, p = 1;
  const still = q.get("still");
  let asked = false; // the address names a place of its own: a step after the first, a word or Practice
  if (still) {
    S.still = true;
    // a number that isn't one (NaN) falls back to the default, never reaches a key or the clock
    const num = (v, def) => (Number.isFinite(v) ? v : def);
    S.t = num(parseFloat(q.get("t")), 2.4);
    const parts = still.split(".");
    // the scene is looked up first; the keys below are the known scene's own id, never the text of ?still=
    const found = indexOfId(parts[0]);
    if (found < 0) D.fail("still", new Error("unknown scene in ?still="));
    idx = Math.max(0, found);
    const sid = D.order[idx].id;
    beat = Math.max(0, num(parseInt(parts[1], 10), 0));
    p = num(parseFloat(q.get("p")), 1);
    const pick = parseInt(q.get("pick"), 10);
    if (Number.isInteger(pick)) S.picks[sid + "." + beat] = pick;
    if (Number.isInteger(pick) && q.get("revealed") === "1") S.revealed[sid + "." + beat] = true;
    S.doitMode = ["wait", "found", "asked", "you", "auto"].includes(q.get("doit")) ? q.get("doit") : "auto";
    UI.setNotes(q.get("notes") !== "0");
    if (q.get("ui") === "0") document.body.classList.add("bare");
    document.body.classList.add("still");
  } else {
    // (D133) a link: "#<stop>.<step>" or "#codex/<word>" (D.links). The saved place, as this browser
    // keeps it, is read first: a link to the very step it names is the deck's own address coming back
    // (a reload), so the visit goes on as any other; any other link is a look-up, which keeps that place
    // ((D134) the mission card is no place to keep: a look-up from it is a fresh browser's)
    const saved = keepAt(load("at"));
    const link = D.links.parse(location.hash);
    const word = link && link.codex && UI.codexPlace ? UI.codexPlace(link.codex) : null;
    asked = !!link && (link.practice != null || !!link.codex || !(indexOfId(link.id) === 0 && link.beat === 0));
    if (link && link.practice != null) {
      // (D141) Practice (or one of its items) over the mission card, as a return opens: the saved place is
      // offered there ("Pick up") and never written; every item is open for this visit
      if (saved) offerResume(saved);
      S.openPractice = { item: link.practice };
    } else if (word) {
      // the codex at that word or page, over the step that teaches it
      idx = indexOfId(word.id);
      beat = word.beat;
      S.lookup = { at: saved, all: true };
      S.openWord = word.word;
    } else if (link && !link.codex && !(indexOfId(link.id) === 0 && link.beat === 0)) {
      idx = indexOfId(link.id);
      beat = link.beat;
      if (link.id + "." + link.beat !== saved) S.lookup = { at: saved, all: true };
    } else if (saved) {
      // (and a link to the first step, the mission card, is the deck's start: no look-up)
      // a returning viewer: the mission card offers "Pick up at step N" (this browser only)
      offerResume(saved);
    }
  }
  // (D80) the steps learned in earlier visits light their districts from the start (not a still picture)
  if (!still) {
    const dn = load("done");
    if (dn && typeof dn === "object" && !Array.isArray(dn))
      for (const k in dn)
        if (typeof dn[k] === "string") {
          S.kept[k] = dn[k];
          S.learned[k] = true;
        }
    S.litVer++;
  }
  // only the tips the deck knows are taken from this browser's store (the one-time coach mark)
  const tips = load("tips");
  if (tips && typeof tips === "object") for (const k of TIP_KEYS) if (tips[k] === true) S.tips[k] = true;
  // (D90) a first visit (taken here, before the first step: deck.done fills and UI.resumeAt clears as soon as the deck moves)
  {
    const dn0 = still ? null : load("done");
    const kept = dn0 && typeof dn0 === "object" && Object.keys(dn0).length > 0;
    if (UI.tour) UI.tour.fresh = !still && UI.tour.auto() && !S.tips.tour && !kept && !UI.resumeAt && !(location.hash.length > 1 && !(D.entry.hash && /^#drill(-|$)/.test(location.hash)));
  }
  goto(idx, beat, { instant: true, p });
  step(0);
  if (still && q.get("peek") && UI.peekKey) UI.peekKey(q.get("peek"));
  UI.ready();
  // (D133) "#codex/<word>": the codex opens at that word or page
  if (S.openWord && UI.openTermAt) UI.openTermAt(S.openWord);
  S.openWord = "";
  // (D141) "#practice", "#practice/<item>"
  if (S.openPractice && UI.practiceLink) UI.practiceLink(S.openPractice.item);
  S.openPractice = null;
  // Daily Drill's first-shift links open it, but never over a place the address names: D.entry can be
  // remembered from earlier in this tab, and a reload carries the step the learner had reached
  if (!still && !asked && D.entry.from === "drill") {
    if (["map", "tour"].includes(D.entry.basics || D.entry.ticket)) D.shift.open();
  }
  requestAnimationFrame(frame);

  let wasNarrow = W.narrow;
  window.addEventListener("resize", () => {
    W.resize();
    const sc = D.current();
    // the room beside the panels changed, or the window crossed the phone width: the other pose
    if (sc.act === "detail" || W.narrow !== wasNarrow) {
      S.move = moveOf(sc, S.beat);
      W.jump(S.move ? S.move.from : poseFor(sc, S.beat));
      holdMove();
    }
    wasNarrow = W.narrow;
    applyShift(sc, true);
  });
  // (D133) a link followed in a deck already open (the address bar changed, or a link to this page):
  // a look-up, as on opening; "#codex/<word>" opens the codex there
  window.addEventListener("hashchange", () => {
    if (location.hash === lastHash || S.still) return;
    const link = D.links.parse(location.hash);
    if (!link) return;
    // (D141) Practice, or one of its items, over the step on screen: nothing moves
    if (link.practice != null) {
      if (UI.practiceLink) UI.practiceLink(link.practice);
      return;
    }
    if (link.codex) {
      const word = UI.codexPlace ? UI.codexPlace(link.codex) : null;
      if (!word) return;
      if (!S.lookup) S.lookup = { at: keepAt((UI.resumeAt && S.resumeKey) || S.atKey), all: true };
      else S.lookup.all = true;
      if (UI.openTermAt) UI.openTermAt(word.word);
      return;
    }
    if (D.current().id + "." + S.beat !== link.id + "." + link.beat) D.lookup.go(link.id, link.beat, true);
  });
}

// Hooks for the tools in tools/ (still pictures and the walk-through test).
D.test = {
  // (D90) the tour: open stop n on this step, frozen (0 closes it); its state now
  tour(n) {
    if (!UI.tour) return null;
    if (!n) return UI.tour.close(false), UI.tour.state();
    if (UI.tour.open()) UI.tour.close(false);
    UI.tour.start({ at: n, replay: true });
    return UI.tour.state();
  },
  // Freeze the deck on one step and draw it. Resolves once it is on screen.
  //   opts  { doit: "auto" (default) | "you" | "wait" (the held frame), pick: N (that answer
  //         picked), revealed: true (answered by Next), peek: "<key>" (that ⊕ open),
  //         pickFor: N (seconds since the pick: what plays after the answer, part way) }
  async still(id, beat, p, t, opts) {
    if (Array.isArray(D.pending) && D.pending.length) await Promise.all(D.pending);
    const i = indexOfId(id);
    if (i < 0) throw new Error("unknown scene " + id);
    opts = opts || {};
    S.still = true;
    document.body.classList.add("still");
    S.t = t == null ? 2.4 : t;
    S.dug = false;
    S.doitMode = ["wait", "found", "asked", "you", "auto"].includes(opts.doit) ? opts.doit : "auto";
    // (deck 7 round 3) pickFor: N draws a question step N seconds after its pick (o.answeredFor()), so a
    // still picture can catch what plays after the answer; left out, it is long done
    S.pickFor = opts.pickFor == null ? null : +opts.pickFor;
    const key = id + "." + (beat || 0);
    if (opts.pick != null) {
      S.picks[key] = opts.pick;
      if (opts.revealed) S.revealed[key] = true;
      else delete S.revealed[key];
    } else if (opts.pick === null) {
      delete S.picks[key];
      delete S.revealed[key];
    }
    if (UI.unpeek) UI.unpeek();
    goto(i, beat || 0, { instant: true, p: p == null ? 1 : p });
    step(0);
    if (opts.peek && UI.peekKey) {
      UI.peekKey(opts.peek);
      step(0);
    }
    return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(D.test.state()))));
  },
  // a fresh visit: no move made, no question answered, no hint shown, nothing kept in this browser
  reset() {
    if (UI.checksForget) UI.checksForget();
    if (UI.trainingForget) UI.trainingForget();
    if (UI.practiceHomeForget) UI.practiceHomeForget(); // (D141) nothing of Practice opened or seen
    if (UI.practiceForget) UI.practiceForget(); // (D139) no clue asked for any more
    S.done = Object.create(null);
    S.picks = Object.create(null);
    S.revealed = Object.create(null);
    // (D111) a fresh start gives a clue first again (a question clued before gave its answer at once)
    S.clued = Object.create(null);
    S.told = Object.create(null);
    S.tips = Object.create(null);
    S.nudged = Object.create(null);
    S.learned = Object.create(null);
    S.kept = Object.create(null);
    S.again = null; // (D142)
    S.litVer++;
    UI.resumeAt = 0;
    S.resumeKey = "";
    S.lookup = null;
    forget();
    try {
      localStorage.removeItem(STORE.tips);
    } catch (e) {}
    if (UI.unpeek) UI.unpeek();
    return D.test.state();
  },
  // pretend the viewer has been idle this long (seconds): the idle nudge at a hold, the word "Next"
  idle(sec) {
    S.idleT = sec;
    if (D.holding()) S.heldFor = sec;
    return { idleT: S.idleT, heldFor: S.heldFor };
  },
  // the page's interactive pieces as they stand now (30-ui.js UI.auditUI): the move's control and
  // chip, the card, the rings, the ⊕ names, the peek, the coach mark, Next
  ui() {
    return UI.auditUI ? UI.auditUI() : null;
  },
  // the 3D picture drawn now, as a small grid of brightness (cols x rows, 0..255), and the words of
  // the page labels on show: two pictures can be compared without a picture file (tools/audit.mjs:
  // a question's picture before the pick must differ from the one after it)
  pixels(cols, rows) {
    cols = cols || 64;
    rows = rows || 36;
    if (!W.ok || !W.renderer) return null;
    step(0);
    const gl = W.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const buf = new Uint8Array(w * h * 4);
    gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, buf);
    const grid = new Array(cols * rows).fill(0), n = new Array(cols * rows).fill(0);
    for (let y = 0; y < h; y += 2)
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4, c = Math.min(cols - 1, Math.floor((x / w) * cols)), r = Math.min(rows - 1, Math.floor(((h - 1 - y) / h) * rows));
        grid[r * cols + c] += 0.3 * buf[i] + 0.59 * buf[i + 1] + 0.11 * buf[i + 2];
        n[r * cols + c]++;
      }
    const labels = kit._labelRects ? kit._labelRects().filter((L) => L.alpha > 0.05).map((L) => L.text.replace(/\s+/g, " ").trim()).sort() : [];
    return { cols, rows, grid: grid.map((v, i) => Math.round(v / Math.max(1, n[i]))), labels };
  },
  live() {
    S.still = false;
    document.body.classList.remove("still");
  },
  // Everything that is written on the screen now, with its box in px, for tools/audit.mjs:
  //   ui      the page's own words (UI.rects): headline, caption, choices, narration, controls, top bar, panels
  //   labels  page labels (kit.label2d, pins and legends), each with its pin point and what it is attached to
  //   texts   3D lettering (kit.text): box, how tall its letters are on screen (px), the card it is on,
  //           occ = how much of it is behind something solid
  //   dropped labels the layout left out for lack of room
  // Run it after Deck.test.still(...).
  rects() {
    const sc = D.current(), detail = sc.act === "detail";
    const texts = W.ok && !detail ? kit._lettering(W.camera, W.scene, { occlusion: true }) : [];
    const round = (o) => {
      for (const k of ["l", "t", "r", "b", "ax", "ay", "px"]) if (typeof o[k] === "number") o[k] = Math.round(o[k] * 10) / 10;
      return o;
    };
    return {
      id: sc.id, beat: S.beat, act: sc.act, vw: window.innerWidth, vh: window.innerHeight,
      ui: UI.rects().map((u) => {
        u.lines = u.lines.map(round);
        return round(u);
      }),
      labels: detail ? [] : kit._labelRects().map(round),
      dropped: detail ? [] : kit._labelRects.dropped(),
      texts: texts.map((t) => {
        const o = Object.assign({}, t);
        delete o.obj;
        if (o.cardBox) o.cardBox = round(o.cardBox);
        return round(o);
      }),
      layout: kit._layoutOn !== false,
    };
  },
  // Every story step's camera, for tools/walk.mjs: the cams entry it uses, as the wide pose and
  // as the phone pose (Deck.world.pose), in the stop's own space. x is the stop's place on the
  // floor (add it to pos and look for world units). phone is null when the entry has none.
  cams() {
    const out = [];
    for (const sc of D.story) {
      const ox = sc.world ? 0 : D.stations[sc.station].x;
      for (let b = 0; b < sc.beats.length; b++) {
        const c = camOf(sc, b);
        const flat = (p) => ({ pos: Array.from(p.pos || []), look: Array.from(p.look || []), fov: p.fov, fog: p.fog ? Array.from(p.fog) : null, exact: p.exact });
        let wide = null, phone = null, error = "";
        try {
          wide = flat(W.pose(c.cam, false));
          if (c.cam.phone) {
            phone = flat(W.pose(c.cam, true));
            phone.k = Array.isArray(c.cam.phone) ? c.cam.phone[0] : c.cam.phone.k == null ? null : c.cam.phone.k;
          }
        } catch (e) {
          error = String((e && e.message) || e);
        }
        out.push({ id: sc.id, beat: b, cam: c.name, x: ox, wide, phone, error });
      }
    }
    return out;
  },
  // The camera now (Deck.world.view): where the pose in use puts it, and whether it is widened.
  view() {
    return W.view ? W.view() : null;
  },
  state() {
    const sc = D.current();
    return { id: sc.id, act: sc.act, station: sc.station, beat: S.beat, beats: sc.beats.length, p: S.p, dug: S.dug, hash: location.hash, errors: D.errors.slice(), webgl: W.ok, did: D.didIt(), holding: D.holding(), hold: holdAt(), waiting: D.waiting(), picked: S.picks[sc.id + "." + S.beat], revealed: !!S.revealed[sc.id + "." + S.beat], still: S.still, lookup: S.lookup ? Object.assign({}, S.lookup) : null };
  },
};

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
