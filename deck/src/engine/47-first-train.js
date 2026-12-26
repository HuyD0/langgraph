// A separate simulation. The lesson never consults this save, even on completion.
const D = Deck, key = "deck.first-train.v1";
const stops = ["yard", "lookup", "preview", "review", "plan", "held", "apply", "engine", "idle", "update", "dawn"];
const target = s => s.long ? 20 : 10;
const keys = ["cluster_size", "auto_stop_mins"];
const valid = s => s.sizeKey === keys[0] && s.timeKey === keys[1];
const safe = s => valid(s) && s.copy && s.timer === target(s);
// One shift includes a teammate's unrelated change between preview and merge.
const replacement = s => !s.long && !s.cleared;
// The name each setting must use. Size is cluster_size; the timer is auto_stop_mins.
const expected = field => field === "sizeKey" ? keys[0] : keys[1];
// Leave the runbook without touching the draft: the lookup fields go, nothing else changes.
const settle = s => { const {field, repo, pick, ...draft} = s; return {...draft, at:"yard"}; };
function initial(long = false) {
  return {at:"yard", copy:false, timer:long ? 10 : 20, long, won:long, cleared:false, repairing:false,
    sizeKey:long ? "cluster_sizes" : keys[0], timeKey:long ? keys[1] : "auto_stop_min"};
}
function restore(data) {
  if (!data || !stops.includes(data.at) || ![10,20].includes(data.timer)) return initial();
  const s = {...initial(data.long === true),at:data.at, copy:data.copy === true, timer:data.timer,
    sizeKey:[...keys,"cluster_sizes"].includes(data.sizeKey) ? data.sizeKey : keys[0],
    timeKey:[...keys,"auto_stop_min"].includes(data.timeKey) ? data.timeKey : keys[1],
    // A previous win survives the next assignment. "cleared" only refers to the replacement plan.
    won:data.won === true || data.long === true, cleared:data.cleared === true,
    repairing:data.repairing===true && !data.cleared && !data.long &&
      ["yard","lookup","preview","review"].includes(data.at)};
  if (s.at==="lookup") {
    s.field=data.field==="sizeKey"?"sizeKey":"timeKey";
    s.repo=["config","runbook","module"].includes(data.repo)?data.repo:"config";
    // The learner's pending choice. Older saves have none, so it starts empty.
    // A pick is only kept on the runbook tab, the only place it can be applied from.
    s.pick=s.repo==="runbook"&&keys.includes(data.pick)?data.pick:null;
  }
  if (s.at === "apply") s.at = "engine";
  return ["yard","lookup","preview"].includes(s.at) || safe(s) ? s : initial(s.long);
}
function move(s, action, minute) {
  switch (s.at) {
    case "yard":
      if (action === "switch") return {...s,copy:!s.copy};
      if (action === "timer") return {...s,timer:s.timer === 10 ? 20 : 10};
      if (action === "sizeKey" || action === "timeKey") return {...s,at:"lookup",field:action,repo:"runbook",pick:null};
      if (action === "send" && valid(s)) return {...s,at:"preview"};
      break;
    case "lookup": {
      // Leaving the runbook drops the pending pick, so nothing can be applied from another tab.
      if (["config","runbook","module"].includes(action)) return action === s.repo ? s : {...s,repo:action,pick:null};
      // Switching to the other line keeps the draft. A runbook tap only chooses; it never writes.
      if (action === "sizeKey" || action === "timeKey") return {...s,field:action,repo:"runbook",pick:null};
      if (s.repo === "runbook" && keys.includes(action)) return {...s,pick:action};
      // Apply writes only this line, and only when the choice is the name it needs.
      if (action === "apply" && s.repo === "runbook" && s.pick === expected(s.field) && s[s.field] !== s.pick) return {...settle(s),[s.field]:s.pick};
      if (action === "back") return settle(s);
      break;
    }
    case "preview":
      if (action === "revise") return {...s,at:"yard"};
      if (action === "review" && safe(s)) return {...s,at:"review"};
      break;
    case "review":
      if (action === "merge") return {...s,at:"plan",cleared:s.cleared || s.repairing,repairing:false};
      break;
    case "held":
      if (action === "replan") return {...s,at:"plan"};
      // Discard protected Live. The player still has to repair and review the merged file.
      if (action === "restore") return {...s,at:"yard",copy:false,repairing:true};
      break;
    case "plan":
      if (action === "flag-delete" && replacement(s)) return {...s,at:"held"};
      if (action === "signal" && !replacement(s)) return {...s,at:"apply"};
      break;
    case "apply":
      if (action === "arrive") return {...s,at:"engine"};
      break;
    case "engine":
      if (action === "run") return {...s,at:"idle"};
      break;
    case "idle":
      if (action === "deliver" && minute === 15) return {...s,at:"update"};
      break;
    case "update":
      if (action === "depart") return {...s,at:"dawn"};
      break;
    case "dawn":
      if (action === "again") return {...initial(!s.long),won:true};
  }
  return s;
}
let game, state, caller, room, stage, idle, flight, drag, travel;
// Nao's optional voice. The clips come from the page's voice script. Play Nao turns her voice on; Stop Nao turns it off,
// and leaving the mission turns it off too. Nao has no portrait or voice on the plan screens.
let voices = null, voiceOn = false, audio = null, cur = null, curClip = null, lastStop = null, smileNow = 1, face = null, voiceBtn = null;
// seq numbers each line, so a late event or refused play from an old line never acts on the current one.
// heard is the stop whose line has just finished, which makes the header say Replay.
let seq = 0, heard = null;
// The sunrise light (46a-first-train-art.js).
let sun = null;
// A one-time message for the draft, shown after a confirmed runbook change.
let flash = "";
// The handoff from Nao shows once: on the first launch, before any save exists.
let intro = false, introDone = false;
function load() {
  try { return restore(JSON.parse(localStorage.getItem(key))); }
  catch { return initial(); }
}
function save() {
  try { localStorage.setItem(key,JSON.stringify(state)); } catch {}
}
// A missing value (null, or undefined from a storage stub) both mean no save yet.
function hasSave() {
  try { return localStorage.getItem(key) != null; } catch { return false; }
}
// Play is only for a learner who has not begun. After the handoff or any save, it is Resume.
function label() {
  const s = state || load();
  if (s.at === "dawn") return "Replay First Train";
  return (introDone || hasSave() ? "Resume" : "Play") + " First Train";
}
const find = selector => game.querySelector(selector);
const warehouse = "__DECK_ENV_DEV__-data-science";
const action = (id, name, cls = "", aria = "") => '<button type="button" class="' + cls + '" data-play="' + id + '"' + (aria ? ' aria-label="' + aria + '"' : "") + '>' + name + '</button>';
const main = (id, name) => action(id,name,"go");
const spirit = '<span class="familiar" aria-hidden="true"></span>';
const naoThumb = '<span class="nao-thumb" aria-hidden="true"></span>';
const fileIcon = '<svg class="file-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l5 5v13H6zM14 3v5h5"/></svg>';
// view.hl marks the line being edited (its partner gets a lighter mark). view.preview shows a picked name that is not applied yet.
function file(s, editable = false, view = {}) {
  const hl = view.hl || "", preview = view.preview || "";
  const mark = field => !hl ? "" : field === hl ? " editing" : " related";
  const name = field => field === hl && preview ? '<span class="preview">' + preview + '</span>' : s[field];
  const shared = '<span class="' + (s.copy ? "" : "removed") + '">shared: …</span>';
  const control = editable ? action("switch",s.copy?"Remove entry":"Restore entry","edit-key") :
    '<span class="why"># ' + (s.copy ? "kept" : "removed") + '</span>';
  const sizeName = editable ? action("sizeKey", s.sizeKey, "edit-key", "Name for warehouse size, now " + s.sizeKey + ". Tap to check it in the runbook.") : name("sizeKey");
  const timeName = editable ? action("timeKey", s.timeKey, "edit-key", "Name for idle minutes, now " + s.timeKey + ". Tap to check it in the runbook.") : name("timeKey");
  const timer = editable ? action("timer",s.timer+" ↻","edit-value", "Idle minutes, now " + s.timer + ". Tap to switch between 10 and 20.") : "<b>"+s.timer+"</b>";
  // Each line is a block with no newline between, so the highlight covers the whole row.
  return '<div class="draft"><div class="file-bar"><b>warehouses.yml</b><small>Draft · not live yet</small></div>' +
    '<pre><span class="yline">warehouses:</span>' +
    '<span class="yline">  '+shared+' '+control+'</span>' +
    '<span class="yline">  <b>data-science:</b></span>' +
    '<span class="yline row-size'+mark("sizeKey")+'" data-line="sizeKey">    '+sizeName+': 2X-Small <span class="gloss"># warehouse size</span></span>' +
    '<span class="yline row-time'+mark("timeKey")+'" data-line="timeKey">    '+timeName+': '+timer+' <span class="gloss"># idle minutes</span></span>' +
    '</pre></div>';
}
// The teaching clue for a wrong pick. It says what the line sets, never the name itself.
function clueFor(field) {
  return field === "sizeKey" ?
    "That name sets something else. Find the runbook name that sets warehouse size." :
    "That name sets something else. Find the runbook name that sets idle minutes.";
}
function lookup(s) {
  const f = s.field, pick = s.pick, size = f === "sizeKey", want = expected(f);
  const other = size ? "timeKey" : "sizeKey";
  const title = size ? "Edit warehouse size" : "Edit the idle timer";
  const text = size ?
    "2X-Small is the warehouse size. Choose the name that goes with that value." :
    "Auto Stop shuts the warehouse down after " + s.timer + " idle minutes. Choose the name for that setting.";
  // Both runbook rows are neutral and tappable. Only the learner's choice is marked as chosen.
  const pickRow = k => {
    const chosen = pick === k;
    const meaning = k === keys[0] ? "Sets the warehouse size." : "Sets the idle time in minutes.";
    return '<button type="button" class="pick' + (chosen ? " chosen" : "") + '" data-play="' + k + '" aria-pressed="' + chosen +
      '" aria-label="Choose ' + k + '. ' + meaning + '"><code>' + k + '</code><small>' + meaning + '</small></button>';
  };
  const tabs = ["config","runbook","module"].map(r=>action(r,r,s.repo===r?"current":"")).join("");
  const source = {
    config:"<b>warehouses.yml</b><p>This is the team’s request. The runbook reads it. Check which spelling the runbook accepts.</p>",
    runbook:'<b>__DECK_FILE_PARSING__ · Keys read from YAML</b><p>The runbook lists the names this file accepts.</p>' +
      pickRow(keys[0]) + pickRow(keys[1]),
    module:"<b>__DECK_FILE_MODULE_WAREHOUSES__</b><p>The module builds warehouses from values passed to it. It doesn’t read your YAML file.</p>",
  };
  const info = '<div class="sources">'+tabs+'</div><div class="reference">'+source[s.repo]+'</div>';
  const otherLabel = other === "sizeKey" ? "Edit size setting" : "Edit timer setting";
  const word = size ? "size" : "timer", otherWord = size ? "timer" : "size";
  const otherOk = s[other] === expected(other);
  // Only a real, applicable change offers Apply. The prompt is empty until a choice is made.
  let prompt = "", controls = action("back","Back to draft");
  if (s.repo !== "runbook") {
    // Off the runbook there is no pick and no Apply: point back to where the choice is made.
    prompt = "Open the runbook to choose a name.";
  } else if (pick === want && s[f] === want) {
    // The line is already right: say so, and point at the other line or the draft.
    prompt = "The " + word + " name is already right." + (otherOk ? "" : " Check the " + otherWord + " line.");
    controls = otherOk ? action("back","Back to draft","go") : action(other, otherLabel, "go") + action("back","Back to draft");
  } else if (pick === want) {
    prompt = "Check the highlighted line. Apply change saves it to your draft.";
    controls = action("apply","Apply change","go next") + action("back","Back to draft");
  } else if (pick) {
    // A wrong pick gets the clue and the fix only: Apply would just repeat the clue.
    prompt = '<span class="clue">' + clueFor(f) + '</span>';
    controls = action("answer","Show fix","neutral") + action("back","Back to draft");
  }
  return [2,"GitHub · Repositories",title,text,info,controls,
    file(s,false,{hl:f,preview:pick||""}), prompt];
}
function planLines(s) {
  if (s.at==="plan") {
    const flag = (op,label) => action("flag-"+op,label,"diff");
    return '<div class="manifest">'+flag("warehouse","+ "+warehouse+" · "+s.timer+" min")+
      flag("grant","+ Grant data team access")+
      (replacement(s)?flag("delete","− Delete __DECK_ENV_DEV__-shared"):"")+"</div>";
  }
  return '<p class="group">Plan · 2 to add, 0 to change, '+(s.copy ? 0 : 2)+' to destroy</p>' +
    '<div class="manifest"><div>+ '+warehouse+' · '+s.timer+' min</div><div>+ Access for the team</div>'+
    (s.copy ? "" : '<div class="lost">− Delete __DECK_ENV_DEV__-shared and its access</div>')+'</div>';
}
function request(s) {
  return '<p class="group">Request</p><p class="request">Keep <code>shared</code>. Add <code>data-science</code> with Auto Stop after <b>' + target(s) + ' minutes</b>.</p>';
}
// Where the exit goes depends on the launcher: the chapter map, a chapter card, or Daily Drill.
function returnName() {
  if (caller?.closest?.("#chapters")) return "Back to chapter map";
  if (caller?.closest?.("#card.k-chapter")) return "Back to your chapter";
  if (caller?.closest?.("#card.k-mission")) return "Back to the platform";
  return "Back to Daily Drill";
}
function introScene() {
  return [2,"Nao · Your reviewer","Set up a new warehouse",
    "Hey, I’m Nao. The data team’s got a report to run before the first train leaves. They’ll need their own SQL warehouse for that. Can you set one up? I’ll check your work.",
    '<p>A warehouse provides the computing power for reports. The other crew still needs <code>shared</code>. Keep it in the file.</p>',
    action("open","Open warehouses.yml","go"),
    '<div class="reviewer"></div>'];
}
function scene(s) {
  const wait = target(s);
  const coach = s.repairing ? "This draft starts from the team’s latest file. Protect both crews. Leave the new warehouse settings alone." :
    s.long ? "Inspect the draft and preview your changes. The runbook lists the setting names." :
    !valid(s) ? "A setting name is wrong. Tap a name to check it in the runbook." :
    !s.copy ? "The draft crosses out shared. Removing its entry could delete the other crew’s warehouse. Edit that line to keep it." :
    s.timer!==wait ? "Auto Stop turns the warehouse off after this many minutes without work. Tap the number to change it." :
    "Preview the draft. The plan will show what it would add or remove.";
  switch (s.at) {
    case "yard":
      return [2,"File · GitHub / __DECK_ENV_DEV__",s.repairing?"Repair the team file":"Prepare the file",
        "Keep <code>shared</code>. Add <code>data-science</code> with Auto Stop after <b>" + wait + " idle minutes</b>.",
        coach,
        main("send","Preview changes") + action("clue","Clue"),
        file(s, true), flash];
    case "lookup": return lookup(s);
    case "preview":
      return [2,"GitHub · Pull request","Preview the change",
        s.repairing ? "This preview compares your repair with Live. The shared warehouse still exists. We only need the new warehouse and its access." :
          "A pull request asks for review. In this plan, + adds something and − removes it. Nothing has changed yet.",
        request(s) + planLines(s),
        action("revise", fileIcon + "<span>Edit warehouses.yml</span>", "neutral") +
          action("review", naoThumb + "<span>Send to Nao for review</span>", "neutral"),
        file(s),
        "Is this change ready for review?"];
    case "review":
      return [2,"Nao · Reviewer","Cleared for merge",
        "Yeah, looks good to me. They’ll get their own warehouse and permission to use it. And the shared one stays put. Nice work.",
        s.repairing ? "Merge your repair so the next run reads the corrected file." :
          "Merging saves the file in the team’s main copy. Spacelift will run Terraform again. Another edit could have arrived since our preview.",
        main("merge","Merge to __DECK_BRANCH__"),'<div class="reviewer"></div>'];
    case "held":
      return [2,"Nao · Run discarded","The crew is safe",
        "Oh, good catch. I stopped the run before anything changed. Someone took shared out of the file, though. If we run it again, we’ll have the same problem.",
        '<p class="group">GitHub · warehouses.yml</p><div class="manifest"><div>− shared</div><div>+ data-science</div></div>',
        action("replan","Run the same file","neutral") + action("restore","Open the team file","neutral"),
        '<div class="reviewer"></div>'];
    case "plan":
      return [4,"Run · Spacelift",s.cleared?"New plan ready":"Check the fresh plan",
        s.cleared ? "Your repair is merged. Check this run against the request. Keep shared and add data-science with a "+wait+"-minute timer and team access." :
          "Keep shared. Add data-science with a "+wait+"-minute timer and grant team access. Does this plan still match?",
        planLines(s),
        action("signal",spirit+"Ask Nao to confirm","neutral"),"",
        "Tap any unexpected line to flag it. Send the plan only when it matches."];
    case "apply":
      return [4,"Spacelift · Applying","Nao confirmed",
        "Terraform is creating the warehouse and granting the team access in Databricks.",
        "",action("arrive","Skip journey"),""];
    case "engine":
      return [1,"Live · Azure Databricks","Test the warehouse",
        "The run finished. The data team needs proof it can use its own warehouse. Where will you run the first train report?",
        '<div class="manifest"><strong>'+warehouse+'</strong><div>2X-Small · Auto Stop '+s.timer+' min</div><small>__DECK_ENV_DEV__-shared is still here.</small></div>',
        action("shared","Run on shared","neutral") + action("run","Run on data-science","neutral"),""];
    case "idle":
      return [1,"Engine hall · Auto Stop "+s.timer+" min","Report ready",
        "The crew needs an update after <b>15 quiet minutes</b>. The ring shows time until Auto Stop. An idle warehouse can still cost money.",
        D.idle.face(), "",
        '<div class="dispatch"><div class="rail"></div>'+action("deliver", "Platform 3<small>Run update</small>", "station east") +
        action("deliver",spirit,"courier")+'</div>'];
    case "update":
      return [1,"Databricks · Platform 3",s.timer===10?"The engine restarted":"The engine stayed on",
        s.timer===10 ? "Auto Stop cut power after 10 quiet minutes. Your update started the warehouse again. That saved 5 idle minutes. The crew expected a restart." :
        "The 20-minute timer hadn’t run out. Your update ran without a restart, but the warehouse spent all 15 minutes running idle.",
        "The crew got the update. The first train leaves <b>platform 3 at 05:10</b>.",
        main("depart","See the train off"),""];
    case "dawn":
      return [-1,"Akihabara · Mission complete","The first train is away",
        "The crew left on time. You gave the data team its own warehouse without taking <code>shared</code> away.",
        '<p class="done">Simulation complete. Your chapter score is not changed.</p>' +
          '<p>Terraform keeps a record called <b>state</b>. It links the entry in your file to the warehouse you just tested.</p>',
        main("exit", returnName()) + action("again","Replay the request",""),""];
  }
}
function mount() {
  game = document.createElement("dialog");
  game.id = "first-train";
  game.setAttribute("aria-labelledby","train-title");
  voices = readVoices();
  game.innerHTML = '<header><span>Chapter 1<span class="sep"> · </span><span class="sim">Simulation</span></span><div class="head-actions">'+action("exit","Exit mission")+'</div></header>' +
    '<div class="morning" aria-hidden="true"></div><canvas class="sun" aria-hidden="true"></canvas><div class="veil" aria-hidden="true"></div>' +
    '<div class="land"></div><div class="playfield"></div><article></article>';
  // Play Nao is built once and kept out of the page. It joins the header only on a stop that has a clip (syncVoice).
  if (voices) {
    voiceBtn = document.createElement("button");
    voiceBtn.type = "button";
    voiceBtn.className = "voice";
    voiceBtn.dataset.play = "voice";
    voiceBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6"/></svg><span>Play Nao</span>';
  }
  document.body.append(game);
  const art = document.getElementById("friday-art").content;
  const cat = art.querySelector("[data-courier]");
  game.style.setProperty("--courier",'url("'+cat.src+'")');
  game.style.setProperty("--portrait",'url("'+art.querySelector("img").src+'")');
  const morningImg = document.querySelector('[data-view="sunrise"]');
  if (morningImg) game.style.setProperty("--morning",'url("'+morningImg.src+'")');
  // Without the canvas (or the painting) the light is simply not drawn; the painting and words still show.
  sun = Deck.firstTrainArt?.sunrise(game.querySelector(".morning"), game.querySelector("canvas.sun"), morningImg) ?? null;
  game.classList.toggle("no-art", !sun);
  game.addEventListener("cancel", e=>{ e.preventDefault(); leave(); });
  game.addEventListener("click", e=>{
    const b = e.target.closest("[data-play]");
    if (b && !drag) act(b.dataset.play);
  });
  for (const type of ["keydown","touchstart","touchend","pointerdown","pointerup"]) {
    game.addEventListener(type,e=>e.stopPropagation());
  }
  game.addEventListener("pointerdown", e=>{
    const sprite = e.target.closest(".courier:enabled");
    if (!sprite || !e.isPrimary || e.button !== 0 || flight) return;
    drag = {sprite, id:e.pointerId, x:e.clientX, y:e.clientY};
    sprite.setPointerCapture(e.pointerId);
  });
  game.addEventListener("pointermove", e=>{
    if (!drag || e.pointerId !== drag.id) return;
    const dx=e.clientX-drag.x, dy=e.clientY-drag.y;
    if (!drag.moved && Math.hypot(dx,dy)<7) return;
    drag.moved=true;
    drag.sprite.style.translate = dx+"px "+dy+"px";
    const drop=dropSite(e);
    for (const b of game.querySelectorAll("button.station:enabled")) b.classList.toggle("over",drop===b);
  });
  function dropSite(e) {
    return [...game.querySelectorAll("button.station:enabled")].find(b=>{
      const r=b.getBoundingClientRect();
      return e.clientX>=r.left-12 && e.clientX<=r.right+12 && e.clientY>=r.top-14 && e.clientY<=r.bottom+14;
    });
  }
  function release(e) {
    if (!drag || drag.id!==e.pointerId) return;
    const {sprite,moved}=drag;
    drag=null;
    sprite.style.translate="";
    for (const b of game.querySelectorAll("button.station:enabled")) b.classList.remove("over");
    if (!moved || e.type!=="pointerup") return;
    // The synthetic click from pointer capture must not also dispatch the courier.
    const suppress=e=>e.stopPropagation();
    sprite.addEventListener("click",suppress,{once:true});
    setTimeout(()=>sprite.removeEventListener("click",suppress),0);
    const drop=dropSite(e);
    if (drop) act(drop.dataset.play, true);
  }
  for(const type of ["pointerup","pointercancel","lostpointercapture"]) game.addEventListener(type,release);
  // Nao's line stops when the tab is hidden or the page is left.
  document.addEventListener("visibilitychange", () => { if (document.hidden) silence(); });
  window.addEventListener("pagehide", silence);
}
function display(focus) {
  const [index,place,title,text,info,controls,objects,prompt=""] = intro ? introScene() : scene(state);
  // The flash is read by the yard once, then cleared so it does not come back on the next screen.
  flash = "";
  const changed = room !== index;
  game.dataset.stop = intro ? "intro" : state.at;
  if (changed) {
    stage?.dispose();
    room=index;
    stage = index>=0 && D.world.ok ? D.nightSet.create(index,null) : null;
    if (index !== 1) stage?.arrive();
  }
  game.classList.toggle("plain", !stage && index!==-1);
  find(".playfield").innerHTML=objects;
  face = find(".reviewer") || null;
  if (face) game.setAttribute("aria-describedby","train-speech");
  else game.removeAttribute("aria-describedby");
  smileNow = 1;
  const copy=find("article");
  // The status line holds the prompt, then any clue or handoff message, in the same slot.
  // Only Nao’s recorded words belong in the dialogue. The task and the file stay outside it.
  const heading='<h2 id="train-title" tabindex="-1">'+title+'</h2>';
  const dialogue='<div class="crew-line"><div class="speaker"><strong>Nao</strong><span>Reviewer</span></div>'+
    '<p id="train-speech">'+text+'</p></div>';
  copy.innerHTML=(face ? dialogue+heading : '<div class="place">'+place+'</div>'+heading+'<p>'+text+'</p>')+
    (info ? '<div class="facts">'+info+'</div>' : "")+
    '<p class="notice" role="status">'+prompt+'</p><div class="commands">'+controls+'</div>';
  idle=state.at==="idle" ? D.idle.mount(copy,state.timer,true,ready=>{
    for (const b of game.querySelectorAll(".dispatch button")) b.disabled=!ready;
    find(".dispatch").classList.toggle("ready",ready);
    find(".commands").textContent=ready ?
      "Send the cat to platform 3 to run the update." :
      "The crew returns at minute 15.";
  }) : null;
  if (state.at==="apply") travel=0;
  sun?.show(game.dataset.stop === "dawn");
  syncVoice(game.dataset.stop);
  // Dispatch can also be completed with a tap or keyboard.
  find(".courier")?.setAttribute("aria-label","Run the update at platform 3");
  if (changed) find(".land").animate([{opacity:.42},{opacity:0}],{duration:440});
  if (!focus) game.scrollTop=0;
  (focus && find('[data-play="'+focus+'"]') || find("h2")).focus({preventScroll:true});
}
// Marks only the line whose name is wrong, and focuses the one new action so the keyboard is not lost.
function failCheck() {
  const wrong = ["sizeKey","timeKey"].filter(f => state[f] !== expected(f));
  const row = wrong[0], size = row === "sizeKey";
  const name = state[row], other = size ? state.timeKey : state.sizeKey;
  const beside = size ? "2X-Small" : state.timer + " minutes";
  for (const f of wrong) find('[data-line="'+f+'"]')?.classList.add("problem");
  find(".commands").innerHTML = action(row, size ? "Edit size setting" : "Edit timer setting", "go") + action("clue","Clue");
  find('.commands [data-play="'+row+'"]').focus({preventScroll:true});
  warn(name === other ? "Both lines use " + name + ". Check the name beside " + beside + "." :
    "Check the setting name beside " + beside + ". The runbook uses a different name.");
  find(".commands").scrollIntoView({block:"nearest"});
}
function nameFixes(s) {
  const parts = [];
  if (s.sizeKey !== keys[0]) parts.push("warehouse size takes " + keys[0]);
  if (s.timeKey !== keys[1]) parts.push("idle minutes take " + keys[1]);
  return parts.join(" and ") + ".";
}
function warn(text) {
  const note=find(".notice");
  note.classList.add("warn");
  note.textContent=text;
  note.scrollIntoView({block:"nearest"});
}
// Nao's voice. One audio element is reused. It plays only after a tap on Play Nao, and her mouth follows its own clock:
// open inside the page's intervals, closed everywhere else. A silent, stopped or failed voice never fakes a mouth.
function readVoices() {
  try {
    const v = JSON.parse(document.getElementById("first-train-voices")?.textContent || "null");
    return v && typeof v === "object" ? v : null;
  } catch { return null; }
}
function clip(k) {
  const c = voices?.[k];
  if (!c || typeof c.src !== "string" || !c.src) return null;
  const mouth = Array.isArray(c.mouth) ? c.mouth.filter(p => Array.isArray(p) && p.length === 2 && Number.isFinite(p[0]) && Number.isFinite(p[1]) && p[1] > p[0]) : [];
  return {src: c.src, mouth};
}
const speaking = () => !!audio && !!cur && !audio.paused && !audio.ended;
const curStop = () => intro ? "intro" : state.at;
// 1 is the closed-mouth smile (the painted right half of the sheet); 0 shows the open mouth (the left half).
function mouth(open) {
  const v = open ? 0 : 1;
  if (v === smileNow) return;
  smileNow = v;
  face?.style.setProperty("--smile", String(v));
}
// The header button says what a tap will do. The label is one of three fixed names, so the button never changes size.
function voiceName() {
  return speaking() ? "Stop Nao" : heard ? "Replay Nao" : "Play Nao";
}
function refresh() {
  if (!voiceBtn) return;
  const name = voiceName();
  voiceBtn.setAttribute("aria-label", name);
  voiceBtn.querySelector("span").textContent = name;
  voiceBtn.classList.toggle("speaking", speaking());
}
// Stops her line and settles her into the closed smile. Used on every action (the learner has moved on), on hide and on exit.
// It also retires the current line's number, so anything late from that line is ignored.
function silence() {
  seq++;
  if (audio) {
    audio.onended = audio.onerror = null;
    audio.pause();
  }
  cur = curClip = null;
  mouth(false);
  refresh();
}
function fail() {
  voiceOn = false;
  silence();
}
function speak(k) {
  const c = clip(k);
  if (!c) return silence();
  audio ??= new Audio();
  const my = ++seq;
  cur = k;
  curClip = c;
  heard = null;
  // She is speaking now, so the settle animation from a silent entry ends here.
  face?.classList.remove("settle");
  audio.onended = () => {
    if (my !== seq) return;
    cur = curClip = null;
    heard = k;
    mouth(false);
    refresh();
  };
  audio.onerror = () => { if (my === seq) fail(); };
  audio.src = c.src;
  mouth(false);
  // Playing is never awaited: the controls work while her line loads. A refused play turns the voice off quietly.
  // An aborted play (the line was replaced or stopped) is ignored.
  audio.play()?.catch(e => { if (my === seq && e?.name !== "AbortError") fail(); });
  refresh();
}
// Once a frame, and only while the clip really runs: her mouth follows the clip's own clock.
function voiceTick() {
  if (!cur || !curClip) return;
  if (audio.paused || audio.ended || audio.readyState < 2) return mouth(false);
  const now = audio.currentTime;
  mouth(curClip.mouth.some(([a, b]) => now >= a && now < b));
}
// The header control. While she speaks, Stop Nao mutes her: later lines stay silent until Play or Replay is tapped again.
// Otherwise Play or Replay turns the voice on and plays her line from the start.
function voiceTap() {
  const k = curStop();
  if (!clip(k)) return;
  if (speaking()) {
    voiceOn = false;
    return silence();
  }
  voiceOn = true;
  speak(k);
}
// The control is in the header only on a stop that has a clip. Elsewhere it is taken out of the page, not hidden.
function showVoice(on) {
  if (!voiceBtn) return;
  if (on && !voiceBtn.isConnected) find(".speaker")?.append(voiceBtn);
  if (!on) voiceBtn.remove();
  game.classList.toggle("has-voice", on);
}
// Each stop: a new stop starts her line when the voice is on. A stop without one (or with the voice off) gets her
// closed smile, which settles in quietly. Nao has no voice on the plan screens.
function syncVoice(k) {
  const has = k !== "plan" && !!clip(k);
  showVoice(has);
  if (k === lastStop) return refresh();
  lastStop = k;
  heard = null;
  silence();
  if (voiceOn && has) speak(k);
  else face?.classList.add("settle");
  refresh();
}
function act(id, dropped = false) {
  if (id === "voice") return voiceTap();
  // Any action is the learner moving on: Nao's line stops and she settles into the closed smile.
  silence();
  if (id==="exit") {
    // Only the chapter map that was open under the game is shown again. It is never opened unless it was closed.
    const map = caller?.closest?.("#chapters");
    leave();
    if (map && D.chapters?.enabled() && D.chapters.isOpen && !D.chapters.isOpen()) D.chapters.open();
    return;
  }
  if (flight) return;
  if (id==="open") {
    introDone=true;
    intro=false;
    save();
    return display();
  }
  if (id==="clue") {
    find('[data-play="clue"]').dataset.play="solution";
    find('[data-play="solution"]').textContent="Show fix";
    return warn(valid(state) ? "Check shared, the timer and the exact key names in the runbook." :
      "Compare each name in the file with the runbook. Each name says what its line sets.");
  }
  if (id==="solution") return warn(valid(state) ?
    "Restore shared, set "+target(state)+" min and use cluster_size for size and auto_stop_mins for time." :
    "Fix the names: "+nameFixes(state));
  if (id==="answer") return warn("For this line, choose "+expected(state.field)+" in the runbook. Then apply it.");
  if (id==="send" && !valid(state)) return failCheck();
  if (id==="apply" && state.at==="lookup") {
    const f=state.field;
    if (state.repo!=="runbook" || !state.pick) return warn("Tap a name in the runbook first.");
    if (state.pick!==expected(f)) return warn(clueFor(f));
    if (state[f]===state.pick) return warn("That name is already in the draft.");
    flash = "Saved "+state.pick+" in the draft.";
  }
  if (id==="shared") return warn("The report ran on shared. That tells us nothing about the team’s access to data-science. Try the new warehouse.");
  if (id==="signal" && replacement(state)) return warn("Nao held the run. It would remove another team’s warehouse. Flag that line.");
  if (id==="flag-warehouse" || id==="flag-grant") return warn(id==="flag-warehouse" ?
    "This adds the warehouse the data team requested." : "Without this grant the team can’t use its new warehouse.");
  if (id==="review" && !safe(state)) {
    find(".commands").innerHTML=action("revise", fileIcon + "<span>Edit warehouses.yml</span>", "go")+action("fix","Show fix");
    find('[data-play="revise"]').focus({preventScroll:true});
    // The first clue points at the request; the fix waits for Show fix
    return warn(!state.copy ?
      "Nao paused the review. What did the team ask you to keep?" :
      "Nao paused the review. Compare the timer in the file with the request.");
  }
  if (id==="fix") return warn(!state.copy ?
    "Restore the shared entry in the file to keep that warehouse and its access." :
    "Set Auto Stop to "+target(state)+" minutes in the file.");
  const after=move(state,id,idle?.minute);
  if (after===state) return;
  const commit=()=>{
    state=after;
    save();
    display(["switch","timer","config","runbook","module",...keys].includes(id) ? id : null);
  };
  if (id==="deliver") {
    const sprite=find(".courier"), station=find(".station");
    const x=station.offsetLeft-sprite.offsetLeft;
    const clock=find(".idle-clock");
    for (const b of clock.querySelectorAll("input,button")) b.disabled=true;
    flight=sprite.animate([{translate:(dropped?x:0)+"px 0"},{translate:x+"px -8px",opacity:0}],
      {duration:dropped?230:610,easing:"ease-in",fill:"forwards"});
    flight.onfinish=()=>{flight=null;commit();};
  } else if (id==="signal") {
    // A short light crosses the stage as the run is confirmed. It only decorates the entry: the next screen does not wait for it.
    find(".land").animate([{opacity:0,translate:"-12% 0"},{opacity:.3,translate:"0 0",offset:.45},{opacity:0,translate:"0 0"}],{duration:620,easing:"ease-in-out"});
    commit();
  } else commit();
}
function leave() {
  if (flight) { flight.onfinish=null; flight.cancel(); }
  flight=drag=idle=null;
  voiceOn=false;
  silence();
  sun?.show(false);
  stage?.dispose();
  stage=room=null;
  game.close();
  document.body.classList.remove("on-train");
  D.chapters?.refresh("first-train");
  if (caller?.isConnected) caller.focus({preventScroll:true});
}
function open(button) {
  if (!game) mount();
  if (game.open) return;
  caller=button;
  // A saved run, or a finished handoff, skips the introduction.
  intro = !introDone && !hasSave();
  // A fresh visit starts its stop's line again, when the voice is on.
  lastStop = null;
  state ??= load();
  if (state.at==="dawn") {
    state=move(state,"again");
    save();
  }
  if (state.at==="apply") state=move(state,"arrive");
  document.getElementById("cabLoop")?.pause();
  document.body.classList.add("on-train");
  game.showModal();
  display();
}
function frame(dt) {
  if (document.hidden) return;
  idle?.frame(dt);
  if (state.at==="apply" && (travel+=dt)>=3.8) act("arrive");
  stage?.frame(dt, {proposed:state.at==="review", short:!!idle?.off, rest:!!idle, remaining:idle?.remaining,
    runState:state.at==="apply"?"Applying":undefined, mission:true}, find(".land").getBoundingClientRect());
  voiceTick();
  sun?.frame(dt);
}
D.firstTrain={label,open,frame,
  get cleared(){const s=state||load(); return s.at==="dawn" || s.won;},
  get active(){return !!game?.open;}};
