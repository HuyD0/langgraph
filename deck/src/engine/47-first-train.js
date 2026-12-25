// A separate simulation. The lesson never consults this save, even on completion.
const D = Deck, key = "deck.first-train.v1";
const stops = ["yard", "lookup", "preview", "review", "plan", "held", "apply", "engine", "idle", "update", "dawn"];
const target = s => s.long ? 20 : 10;
const keys = ["cluster_size", "auto_stop_mins"];
const valid = s => s.sizeKey === keys[0] && s.timeKey === keys[1];
const safe = s => valid(s) && s.copy && s.timer === target(s);
// One shift includes a teammate's unrelated change between preview and merge.
const replacement = s => !s.long && !s.cleared;
function initial(long = false) {
  return {at:"yard", copy:false, timer:long ? 10 : 20, long, cleared:false, repairing:false,
    sizeKey:long ? "cluster_sizes" : keys[0], timeKey:long ? keys[1] : "auto_stop_min"};
}
function restore(data) {
  if (!data || !stops.includes(data.at) || ![10,20].includes(data.timer)) return initial();
  const s = {...initial(data.long === true),at:data.at, copy:data.copy === true, timer:data.timer,
    sizeKey:[...keys,"cluster_sizes"].includes(data.sizeKey) ? data.sizeKey : keys[0],
    timeKey:[...keys,"auto_stop_min"].includes(data.timeKey) ? data.timeKey : keys[1],
    cleared:data.cleared === true,
    repairing:data.repairing===true && !data.cleared && !data.long &&
      ["yard","lookup","preview","review"].includes(data.at)};
  if (s.at==="lookup") {
    s.field=data.field==="sizeKey"?"sizeKey":"timeKey";
    s.repo=["config","runbook","module"].includes(data.repo)?data.repo:"config";
  }
  if (s.at === "apply") s.at = "engine";
  return ["yard","lookup","preview"].includes(s.at) || safe(s) ? s : initial(s.long);
}
function move(s, action, minute) {
  switch (s.at) {
    case "yard":
      if (action === "switch") return {...s,copy:!s.copy};
      if (action === "timer") return {...s,timer:s.timer === 10 ? 20 : 10};
      if (action === "sizeKey" || action === "timeKey") return {...s,at:"lookup",field:action,repo:"config"};
      if (action === "send" && valid(s)) return {...s,at:"preview"};
      break;
    case "lookup": {
      if (["config","runbook","module"].includes(action)) return {...s,repo:action};
      if (action==="back" || (s.repo==="runbook" && keys.includes(action))) {
        const {field,repo,...draft}=s;
        return {...draft,at:"yard",[field]:action==="back"?s[field]:action};
      }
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
      if (action === "again") return initial(!s.long);
  }
  return s;
}
let game, state, caller, room, stage, idle, flight, drag, travel;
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
const action = (id, name, cls = "") => '<button type="button" class="' + cls + '" data-play="' + id + '">' + name + '</button>';
const main = (id, name) => action(id,name,"go");
const spirit = '<span class="familiar" aria-hidden="true"></span>';
const naoThumb = '<span class="nao-thumb" aria-hidden="true"></span>';
const fileIcon = '<svg class="file-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3h8l5 5v13H6zM14 3v5h5"/></svg>';
function file(s, editable = false) {
  const key = field => editable ? action(field,s[field],"edit-key") : s[field];
  const shared = '<span class="' + (s.copy ? "" : "removed") + '">shared: …</span>';
  const control = editable ? action("switch",s.copy?"Remove entry":"Restore entry","edit-key") :
    '<span class="why"># ' + (s.copy ? "kept" : "removed") + '</span>';
  const timer = editable ? action("timer",s.timer+" ↻","edit-value") : "<b>"+s.timer+"</b>";
  return '<div class="draft"><div class="file-bar"><b>warehouses.yml</b><small>Draft · not live yet</small></div>' +
    '<pre>warehouses:\n  '+shared+' '+control+'\n' +
    '  <b>data-science:</b>\n    '+key("sizeKey")+': 2X-Small\n    '+key("timeKey")+': '+timer+'</pre>' +
    '</div>';
}
function lookup(s) {
  const value = s.field === "sizeKey" ? "2X-Small" : s.timer;
  const tabs = ["config","runbook","module"].map(r=>action(r,r,s.repo===r?"current":"")).join("");
  const source = {
    config:"<b>warehouses.yml</b><p>This is the team’s request. The runbook reads it. Check which spelling the runbook accepts.</p>",
    runbook:'<b>__DECK_FILE_PARSING__ · Keys read from YAML</b>' +
      action(keys[0],'<code>cluster_size</code> · size') + action(keys[1],'<code>auto_stop_mins</code> · minutes'),
    module:"<b>__DECK_FILE_MODULE_WAREHOUSES__</b><p>The module builds warehouses from values passed to it. It doesn’t read your YAML file.</p>",
  };
  return [2,"GitHub · Repositories","Trace a setting",
    "You’re editing "+(s.field==="sizeKey"?"warehouse size":"Auto Stop in minutes")+". Compare the draft with the runbook. Select the name for that setting.",
    '<div class="sources">'+tabs+'</div><div class="reference">'+source[s.repo]+'</div>',
    action("back","Back to draft"),
    '<div class="draft"><div class="file-bar">Editing warehouses.yml</div><pre>'+s[s.field]+': <b>'+value+'</b></pre></div>'];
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
  return "Back to Daily Drill";
}
function introScene() {
  return [2,"Nao · Your teammate","Meet Nao",
    "I’m Nao, your reviewer. The first train needs a report. The data team needs its own SQL warehouse to run it.",
    '<p>A warehouse provides the computing power for a report. Another crew already uses <code>shared</code>. They still need it.</p>' +
    '<p>You’ll edit a file to request a new warehouse. Before we change anything live, we’ll check what the plan says will happen.</p>',
    action("open","Open warehouses.yml","go"),
    '<div class="reviewer"></div>'];
}
function scene(s) {
  const wait = target(s);
  const coach = s.repairing ? "This draft starts from the team’s latest file. Protect both crews. Leave the new warehouse settings alone." :
    s.long ? "Inspect the draft and preview your changes. The runbook lists the setting names." :
    !s.copy ? "The draft crosses out shared. Removing its entry could delete the other crew’s warehouse. Edit that line to keep it." :
    !valid(s) ? "One setting name is wrong. Tap a name to compare it with the runbook, the code that reads this file." :
    s.timer!==wait ? "Auto Stop turns the warehouse off after this many minutes without work. Tap the number to change it." :
    "Preview the draft. The plan will show what it would add or remove.";
  switch (s.at) {
    case "yard":
      return [2,"File · GitHub / __DECK_ENV_DEV__",s.repairing?"Repair the team file":"Prepare the file",
        "Keep <code>shared</code>. Add <code>data-science</code> with Auto Stop after <b>" + wait + " idle minutes</b>.",
        coach,
        main("send","Preview changes") + action("clue","Clue"),
        file(s, true)];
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
        "“I checked both additions. The team gets a warehouse and access to use it. The shared warehouse stays.”",
        s.repairing ? "Merge your repair so the next run reads the corrected file." :
          "Merging saves the file in the team’s main copy. Spacelift will run Terraform again. Another edit could have arrived since our preview.",
        main("merge","Merge to __DECK_BRANCH__"),'<div class="reviewer"></div>'];
    case "held":
      return [2,"Nao · Run discarded","The crew is safe",
        "“I discarded this run. It didn’t change the live warehouse. Another edit removed shared from the team file. A new plan will read that same file.”",
        '<p class="group">GitHub · warehouses.yml</p><div class="manifest"><div>− shared</div><div>+ data-science</div></div>',
        action("replan","Run the same file","neutral") + action("restore","Open the team file","neutral"),
        '<div class="reviewer"></div>'];
    case "plan":
      return [4,"Run · Spacelift",s.cleared?"New plan ready":"Check the fresh plan",
        s.cleared ? "Your repair is merged. Check this run against the request. Keep shared and add data-science with a "+wait+"-minute timer and team access." :
          "Keep shared. Add data-science with a "+wait+"-minute timer and grant team access. Does this plan still match?",
        planLines(s),
        action("signal",spirit+"Ask Nao to confirm","neutral"),'<div class="reviewer"></div>',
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
  game.innerHTML = '<header><span>Chapter 1 · Simulation</span>'+action("exit","Exit mission")+'</header>' +
    '<div class="land"></div><div class="playfield"></div><article></article>';
  document.body.append(game);
  const art = document.getElementById("friday-art").content;
  const cat = art.querySelector("[data-courier]");
  game.style.setProperty("--courier",'url("'+cat.src+'")');
  game.style.setProperty("--portrait",'url("'+art.querySelector("img").src+'")');
  game.style.setProperty("--morning",'url("'+document.querySelector('[data-view="sunrise"]').src+'")');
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
}
function display(focus) {
  const [index,place,title,text,info,controls,objects,prompt=""] = intro ? introScene() : scene(state);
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
  const copy=find("article");
  // The status line holds the prompt, then any clue or handoff message, in the same slot.
  copy.innerHTML='<div class="place">'+place+'</div><h2 id="train-title" tabindex="-1">'+title+'</h2><p>'+text+'</p>'+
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
  // Dispatch can also be completed with a tap or keyboard.
  find(".courier")?.setAttribute("aria-label","Run the update at platform 3");
  if (changed) find(".land").animate([{opacity:.42},{opacity:0}],{duration:440});
  if (!focus) game.scrollTop=0;
  (focus && find('[data-play="'+focus+'"]') || find("h2")).focus({preventScroll:true});
}
function warn(text) {
  const note=find(".notice");
  note.classList.add("warn");
  note.textContent=text;
  note.scrollIntoView({block:"nearest"});
}
// Nao's thumbnail moves once before the review runs, so the handoff is visible. The flight guard blocks double taps.
function handoff(then) {
  const thumb = find(".nao-thumb");
  if (!thumb) return then();
  find(".notice").textContent = "Sending the file to Nao.";
  flight = thumb.animate([{transform:"translateY(0) scale(1)"},{transform:"translateY(-8px) scale(1.18)"},{transform:"translateY(0) scale(1)"}],
    {duration:560,easing:"ease-in-out"});
  flight.onfinish = () => { flight=null; then(); };
}
function act(id, dropped = false, sent = false) {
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
    return warn("Check shared, the timer and the exact key names in the runbook.");
  }
  if (id==="solution") return warn("Restore shared, set "+target(state)+" min and use cluster_size for size and auto_stop_mins for time.");
  if (id==="send" && !valid(state)) {
    const key=state.sizeKey!==keys[0]?state.sizeKey:state.timeKey;
    return warn("File check failed. The code can’t use "+key+" here. Look up its name before previewing.");
  }
  if (id==="shared") return warn("The report ran on shared. That tells us nothing about the team’s access to data-science. Try the new warehouse.");
  if (id==="signal" && replacement(state)) return warn("Nao held the run. It would remove another team’s warehouse. Flag that line.");
  if (id==="flag-warehouse" || id==="flag-grant") return warn(id==="flag-warehouse" ?
    "This adds the warehouse the data team requested." : "Without this grant the team can’t use its new warehouse.");
  if (id==="review" && !sent) return handoff(() => act("review", false, true));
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
    display(["switch","timer","config","runbook","module"].includes(id) ? id : null);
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
    const sprite=find(".commands .familiar");
    flight=sprite.animate([{translate:"0 0"},{translate:"-30px -18px",opacity:0}],{duration:390,easing:"ease-in",fill:"forwards"});
    flight.onfinish=()=>{flight=null;commit();};
  } else commit();
}
function leave() {
  if (flight) { flight.onfinish=null; flight.cancel(); }
  flight=drag=idle=null;
  stage?.dispose();
  stage=room=null;
  game.close();
  document.body.classList.remove("on-train");
  for (const b of document.querySelectorAll('[data-act="first-train"], [data-route="first-train"]')) b.textContent=label();
  if (caller?.isConnected) caller.focus({preventScroll:true});
}
function open(button) {
  if (!game) mount();
  if (game.open) return;
  caller=button;
  // A saved run, or a finished handoff, skips the introduction.
  intro = !introDone && !hasSave();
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
}
D.firstTrain={label,open,frame,get active(){return !!game?.open;}};
