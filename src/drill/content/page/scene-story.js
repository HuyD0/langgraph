// ---------- a story in painted scenes: a lesson's Learn step told in a few short parts (content/model.py beat) ----------
// The stage is one painting in layers; page/scene-story.css moves its camera when a part names another view.
// Under it a calm panel says one short passage, with one button or one question. The picture is decoration
// (aria-hidden, no taps): every fact on a paper tag is also in the passage. Only the panel, the tags and the
// camera change between parts; the stage itself is never redrawn, so the camera can travel.

// Where the learner is in each story: for this visit only, never saved.
// { at: the part, text: reading it as text instead, parts: per part, the wrong picks and whether it is answered }
const STORY = new Map();
const STORY_WHO = { yuki: "Yuki", teacher: "Teacher" };
const STORY_FLAKES = [[8, 5, 0, 1.1], [16, 3, 41, .8], [23, 4, 73, 1.3], [31, 6, 18, .95], [38, 3, 57, 1.2], [46, 4, 88, .85], [53, 5, 33, 1.05],
  [61, 3, 66, 1.35], [69, 6, 9, .9], [76, 4, 49, 1.15], [84, 3, 80, .75], [92, 5, 26, 1]];  // left %, size px, how far fallen %, share of the time
// A press this soon (ms) after new words appear is the second half of a double-click, not an answer to them.
const STORY_SETTLE = 400;
let storyDrawnAt = -Infinity;
const STORY_CORNERS = ["top-left", "top-right", "bottom-left", "bottom-right"];

function storyState(id) {
  if (!STORY.has(id)) STORY.set(id, { at: 0, text: false, parts: [] });
  return STORY.get(id);
}
function storyPart(id) {
  const st = storyState(id);
  return st.parts[st.at] || (st.parts[st.at] = { tried: [], solved: false });
}
const storyShown = id => !!LESSONS[id].story && !storyState(id).text;
// Still on the way: the bottom bar stays quiet until the last part, so the story's own button is the only primary.
const storyRunning = id => storyShown(id) && storyState(id).at < LESSONS[id].story.length - 1;

// What the panel says now: the part's own passage, or the teacher's reply to what was pressed.
// { says: [[who, text, and who that is the first time]], mood: the teacher's portrait }
// The first assignment's first right decision (use_case_score) gets one warm line before the lesson's own reply: praise for the goal, not a claimed result.
const STORY_FIRST_WIN = "Good call. You set a clear goal. ";
function storySays(b, part, first) {
  const right = b.choices && b.choices.find(c => c.right);
  if (part.solved) return { says: [["teacher", (first ? STORY_FIRST_WIN : "") + (right ? right.reply : b.reply)]], mood: "right" };
  if (part.tried.length) return { says: [["teacher", b.choices[part.tried[part.tried.length - 1]].reply]], mood: "clue" };
  return { says: b.says, mood: "" };
}
function storyPanel(id) {
  const story = LESSONS[id].story, st = storyState(id), b = story[st.at], part = storyPart(id),
    first = id === "use_case_score" && b === story.find(x => x.choices && x.choices.some(c => c.right)), { says, mood } = storySays(b, part, first);
  const said = says.map(([who, text, role]) => `<div class="story-line ${who === "yuki" ? "yuki" : "teacher"}">
      <span class="${who === "yuki" ? "story-face" : "portrait " + mood}" aria-hidden="true"></span>
      <div><b class="story-who">${esc(STORY_WHO[who])}</b>${role ? ` <span class="story-role">${esc(role)}</span>` : ""}${withTrust(id, text, h => `<p>${h}</p>`)}</div></div>`).join("");
  // the picture is hidden from a screen reader, so what the map's corners mean is also here, before anyone is asked about them
  const corners = b.glass && says === b.says ? `<p class="sr">The map has four corners. ${b.glass.corners.map(([name, line]) => `${esc(name)}: ${esc(line)}.`).join(" ")}</p>` : "";
  const asks = b.choices && !part.solved ? `<div class="opts" role="group" aria-label="Your answer">${b.choices.map((c, k) => {
    const off = part.tried.includes(k);
    return `<button class="opt${off ? " wrong" : ""}" data-story-pick="${k}"${off ? " disabled" : ""}>${off ? ic("x") : ""}<span>${esc(c.text)}</span></button>`;
  }).join("")}</div>` : "";
  const label = part.solved ? "Continue" : b.button;
  return `<section class="card story-panel" aria-label="The story">
    <div class="story-say">${said}${corners}</div>
    ${asks}${label ? `<button class="btn primary story-go" data-story="go">${esc(label)}</button>` : ""}
    <div class="story-row">${st.at ? `<button class="btn quiet" data-story="prev">Previous part</button>` : ""}<span class="story-at">Part ${st.at + 1} of ${story.length}</span><button class="btn quiet" data-story="text">Read this as text</button></div>
  </section>`;
}
// The three gates, in the parts that go through them: which are passed, and which is asked about now.
function storyGates(id) {
  const story = LESSONS[id].story, st = storyState(id);
  if (!story[st.at].gate) return "";
  return story.map((b, i) => [b, i]).filter(([b]) => b.gate).map(([b, i], n) => {
    const passed = i < st.at || (i === st.at && storyPart(id).solved);
    return `<span class="${passed ? "on" : i === st.at ? "now" : ""}">${ic(passed ? "check" : "gate")}${passed ? esc(b.gate) : "Gate " + (n + 1)}</span>`;
  }).join("");
}
const storyTag = t => `<span class="story-tag ${esc(t.look)}${t.fresh ? " fresh" : ""}" data-spot="${esc(t.spot)}">${t.above ? `<small>${esc(t.above)}</small>` : ""}<b>${esc(t.text)}</b>${t.below ? `<small>${esc(t.below)}</small>` : ""}${t.look === "good" ? ic("check") : ""}</span>`;
// A message with two sides, which turns over once above the pile.
const storySheet = s => `<div class="story-sheet story-once"><div>${[s.front, s.back].map(([above, text]) => `<span><small>${esc(above)}</small><b>${esc(text)}</b></span>`).join("")}</div></div>`;
// turn: also what shows while the map turns: a pane of glass, and a marker for the idea in each top corner. An idea that
// was on the map already fades with the words around it; a fresh one stays away until they come back.
function storyGlass(g, tags, turn) {
  return `<span class="story-up">${esc(g.up)}${ic("arrowr")}</span><span class="story-across">${esc(g.across)}${ic("arrowr")}</span>`
    + `<div class="story-corners">${g.corners.map(([name, line], i) => {
      const here = tags.filter(t => t.spot === STORY_CORNERS[i]);
      return `<div class="${here.length ? "has" : ""}"><b>${esc(name)}</b><small>${esc(line)}</small>${here.map(storyTag).join("")}</div>`;
    }).join("")}${turn ? `<i class="story-pane story-once"></i><i class="story-dot story-once"></i><i class="story-dot story-once"></i>` : ""}</div>`;
}
// The painting. Each layer is the whole frame, stacked in one place; --k is how much closer to you it is.
const STORY_LAYER = (name, k) => `<div class="story-layer story-${name}" style="--k:${k}"><i></i></div>`;
function storyStage() {
  return `<div class="story-stage" aria-hidden="true">
    <div class="story-world story-office">${STORY_LAYER("base", 1)}
      <div class="story-layer story-snow" style="--k:1"><span>${STORY_FLAKES.map(([x, s, y, k]) => `<i style="--x:${x}%;--s:${s}px;--y:${y};--d:${k}"></i>`).join("")}</span></div>
      ${STORY_LAYER("yuki", 1.03)}${STORY_LAYER("front", 1.09)}${STORY_LAYER("lamp", 1.09)}</div>
    <div class="story-world story-suitcases">${STORY_LAYER("base", 1)}${STORY_LAYER("right", 1.05)}${STORY_LAYER("left", 1.05)}<div class="story-layer story-ring" style="--k:1.05"><i></i></div></div>
    <div class="story-tags"></div><div class="story-glass"></div><div class="story-gates"></div></div>`;
}
// Point the stage at the part the learner is on: the scene, the camera, the tags, the glass map and the gates.
// fresh: the learner has just answered this part, so its map or its message may turn, once. Every other drawing shows
// only the finished picture. The words, the focus and the buttons never wait for it.
function storyAim(box, id, fresh) {
  const story = LESSONS[id].story, st = storyState(id), b = story[st.at], part = storyPart(id), stage = box.querySelector(".story-stage");
  const tags = part.solved && b.after ? b.after : b.tags, last = part.tried[part.tried.length - 1];
  storyStill(stage);
  const turn = fresh && b.turn, sheet = fresh && b.sheet;
  stage.dataset.scene = b.scene; stage.dataset.camera = b.camera;
  stage.classList.toggle("caught", !part.solved && last !== undefined && !!b.choices[last].caught);
  stage.classList.toggle("glassy", !!b.glass);
  // the suitcases' pictures are asked for one part before they are shown, and not at all before that
  if (story.slice(0, st.at + 2).some(x => x.scene === "suitcases")) stage.classList.add("cases-soon");
  // the tags and the map are drawn again only when they change, so a wrong answer does not make them land twice
  const drawn = b.glass ? storyGlass(b.glass, turn ? tags.map(t => ({ ...t, fresh: !b.tags.some(o => o.text === t.text) })) : tags, turn) : (sheet ? storySheet(sheet) : "") + tags.map(storyTag).join("");
  const here = stage.querySelector(b.glass ? ".story-glass" : ".story-tags");
  if (here.dataset.drawn !== st.at + ":" + part.solved) { here.innerHTML = drawn; here.dataset.drawn = st.at + ":" + part.solved; }
  if (b.glass) { stage.querySelector(".story-tags").replaceChildren(); delete stage.querySelector(".story-tags").dataset.drawn; }
  stage.querySelector(".story-gates").innerHTML = storyGates(id);
  if (!turn && !sheet) return;
  stage.classList.toggle("story-turn", !!turn);
  // finished, or stopped halfway by another screen: either way the flat picture is what stays
  const moves = stage.getAnimations({ subtree: true }).filter(a => /^story-(land|turn|over)$/.test(a.animationName)), made = [...stage.querySelectorAll(".story-once")];
  Promise.allSettled(moves.map(a => a.finished)).then(() => { if (made[0] && made[0].isConnected) storyStill(stage); });
}
// Take away what was there only for a turn.
function storyStill(stage) {
  stage.classList.remove("story-turn");
  stage.querySelectorAll(".story-once").forEach(el => el.remove());
}
// Home asks for the first scene's pictures of the lesson it offers once it is drawn itself, so the flight in
// (page/street.js) clears onto a finished painting on a slow connection too. The single-file page has them already.
const STORY_WARM = 1500;  // ms after Home is drawn
let storyWarmed = null;   // the pictures asked for: held here so that the browser keeps them
function storyWarm(id) {
  if (storyWarmed || !id || !LESSONS[id].story) return;
  const probe = document.createElement("div");
  probe.hidden = true; probe.innerHTML = storyStage() + `<i class="story-face"></i>`;  // hidden, it only tells where the pictures are
  document.body.append(probe);
  storyWarmed = [...probe.querySelectorAll(".story-office i, .story-face")].map(i => getComputedStyle(i).backgroundImage.match(/^url\("(https?:[^"]+)"\)$/))
    .filter(Boolean).map(([, url]) => { const picture = new Image(); picture.fetchPriority = "low"; picture.src = url; return picture; });
  probe.remove();
}
function storyLearnPane(L) {
  closeTrust(); closeCb();
  storyDrawnAt = performance.now();  // a double-click on the button that opened the lesson does not press this one's
  const id = cur.id, [cap, code] = L.example;
  const box = document.createElement("div");
  box.innerHTML = `<div class="story" style="--since:${-Math.round(performance.now())}ms">${storyStage()}${storyPanel(id)}</div>`;
  storyAim(box, id);
  // the example is where the ideas of the last parts come from, so it waits for the end of the story
  return `${box.innerHTML}
    <figure class="ex" id="storyExample"${storyRunning(id) ? " hidden" : ""}><figcaption>${esc(cap)}</figcaption><pre class="code">${esc(code)}</pre></figure>
    ${L.walk ? walkHtml(L.walk) : ""}
    ${L.stack ? `<section class="stack"><h3>In your stack</h3><span class="meta">${esc(L.stack[0])}</span><pre class="code">${esc(L.stack[1])}</pre></section>` : ""}
    ${againHtml(id)}
    ${checkedNote(L)}
    ${askPanel()}`;
}
const storyBackHtml = L => L.story ? `<button class="btn story-back" data-story="story">${ic("arrowl")}Back to the story</button>` : "";

// How far to scroll after an answer. The next button (or the choices) must clear the bottom bar, and then as much of the
// painting as still fits comes into view, because it is about to show something. Words too tall for the screen start at their top.
const STORY_GAP = 14;  // px of air under the top bar and above the bottom one
function storyShift({ stage, panel, end, above, below }) {
  return Math.max(Math.min(end - below, panel - above), Math.min(0, stage - above));
}
function storySee(box) {
  const rect = el => el.getBoundingClientRect(), next = box.querySelector(".story-go, .opts");
  const top = storyShift({ stage: rect(box.querySelector(".story-stage")).top, panel: rect(box.querySelector(".story-panel")).top, end: rect(next).bottom,
    above: rect(document.querySelector(".top")).bottom + STORY_GAP, below: rect($("foot")).top - STORY_GAP });
  if (top) scrollBy({ top, behavior: motionOn() ? "smooth" : "auto" });
}

// After a press: new words in the panel, the picture follows, and the keyboard and a screen reader land on the
// new passage (keepFocus), which reads it once. moved: another part, so the picture comes to the top of the screen.
// fresh: what was pressed has just answered this part.
function storyDraw(id, moved, fresh) {
  const box = $("paneText").querySelector(".story"); if (!box) return;
  closeTrust(); closeCb();
  box.querySelector(".story-panel").outerHTML = storyPanel(id);
  storyAim(box, id, fresh && motionOn());
  $("storyExample").hidden = storyRunning(id);
  renderFoot();
  const said = box.querySelector(".story-say");
  if (moved) box.scrollIntoView({ block: "start", behavior: motionOn() ? "smooth" : "auto" });
  else storySee(box);
  keepFocus(said);
  fxMove(said, [{ opacity: 0, transform: "translateY(8px)" }, { opacity: 1, transform: "none" }], "--dur-slide");
  storyDrawnAt = performance.now();
}
function storyAct(act) {
  const id = cur.id, story = LESSONS[id].story, st = storyState(id), b = story[st.at], part = storyPart(id);
  if (act === "text" || act === "story") {
    st.text = act === "text"; setStep(0);
    keepFocus($("paneText").querySelector(st.text ? ".intro" : ".story-say"));
    return;
  }
  // Back goes one passage at a time. A button part's opening teaches something its reply does not say again (what a
  // gate is, what value and doable mean), so it opens again. A question stays answered.
  if (act === "prev" && b.button && part.solved) part.solved = false;
  else if (act === "prev" && st.at > 0) {
    st.at--;
    if (story[st.at].button) storyPart(id).solved = false;
  }
  else if (act === "go" && b.button && b.reply && !part.solved) { part.solved = true; storyDraw(id, false, true); return; }
  else if (act === "go" && (part.solved || b.button) && st.at < story.length - 1) st.at++;
  else return;
  storyDraw(id, true);
}
// A swipe that starts on the story. To the right goes back a part. To the left would open Check and skip the parts still
// to come, so it does nothing until the last one. True: the story took it, and the page leaves the step alone.
function storySwipe(dx) {
  if (dx < 0) return storyRunning(cur.id);
  storyAct("prev");
  return true;
}
function storyPick(k) {
  const id = cur.id, b = LESSONS[id].story[storyState(id).at], part = storyPart(id), pick = b.choices && b.choices[k];
  if (!pick || part.solved || part.tried.includes(k)) return;
  markMapIntro();  // a real answer: the map is introduced on the next Home (welcomeMapNote)
  if (pick.right) part.solved = true; else part.tried.push(k);
  storyDraw(id, false, part.solved);
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-story],[data-story-pick]");
  if (!b || !cur || cur.kind !== "lesson" || cur.step !== 0 || !LESSONS[cur.id].story) return;
  // Only what moves the story on is held back, so the second half of a double-click can't skip words nobody has read.
  if ((b.dataset.story === "go" || b.dataset.storyPick) && e.timeStamp - storyDrawnAt < STORY_SETTLE) return;
  if (b.dataset.story) storyAct(b.dataset.story); else storyPick(Number(b.dataset.storyPick));
});
// Nor does that second half select a word where the button was, which would open the Save bar over the story.
document.addEventListener("mousedown", e => {
  if (e.detail > 1 && e.target.closest(".story") && (e.target.closest("button") || e.timeStamp - storyDrawnAt < STORY_SETTLE)) e.preventDefault();
});
