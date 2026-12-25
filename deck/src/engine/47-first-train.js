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
  return {at:"yard", copy:false, timer:long ? 10 : 20, long, cleared:false,
    sizeKey:long ? "cluster_sizes" : keys[0], timeKey:long ? keys[1] : "auto_stop_min"};
}
function restore(data) {
  if (!data || !stops.includes(data.at) || ![10,20].includes(data.timer)) return initial();
  const s = {...initial(data.long === true),at:data.at, copy:data.copy === true, timer:data.timer,
    sizeKey:[...keys,"cluster_sizes"].includes(data.sizeKey) ? data.sizeKey : keys[0],
    timeKey:[...keys,"auto_stop_min"].includes(data.timeKey) ? data.timeKey : keys[1],
    cleared:data.cleared === true};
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
      if (action === "merge") return {...s,at:"plan"};
      break;
    case "held":
      if (action === "replan") return {...s,at:"plan"};
      if (action === "restore") return {...s,at:"plan",cleared:true};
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
  const timer = editable ? action("timer",s.timer+" ↻","edit-value") : "<b>"+s.timer+"</b>";
  return '<div class="draft"><div class="file-bar"><b>warehouses.yml</b><small>Draft · not live yet</small></div>' +
    '<pre>warehouses:\n  <span class="' + (s.copy ? "" : "removed") + '">shared: …</span> <span class="why"># ' + (s.copy ? "kept" : "removed") + '</span>\n' +
    '  <b>data-science:</b>\n    '+key("sizeKey")+': 2X-Small\n    '+key("timeKey")+': '+timer+'</pre>' +
    (editable ? "" : spirit) + '</div>';
}
function lookup(s) {
  const value = s.field === "sizeKey" ? "2X-Small" : s.timer;
  const tabs = ["config","runbook","module"].map(r=>action(r,r,s.repo===r?"current":"")).join("");
  const source = {
    config:"<b>warehouses.yml</b><p>This file lists what each team wants. It can contain a typo. Look for the code that reads the file.</p>",
    runbook:'<b>__DECK_FILE_PARSING__ · Keys read from YAML</b>' +
      action(keys[0],'<code>cluster_size</code> · size') + action(keys[1],'<code>auto_stop_mins</code> · minutes'),
    module:"<b>__DECK_FILE_MODULE_WAREHOUSES__</b><p>The module builds warehouses from values passed to it. It doesn’t read your YAML file.</p>",
  };
  return [2,"GitHub · Repositories","Trace a setting",
    "Find the key the code reads for this value. Tap it to copy the exact spelling into your draft.",
    '<div class="sources">'+tabs+'</div><div class="reference">'+source[s.repo]+'</div>',
    action("back","Back to draft"),
    '<div class="draft"><div class="file-bar">Editing warehouses.yml</div><pre>'+s[s.field]+': <b>'+value+'</b></pre>'+spirit+'</div>'];
}
const track = (d, lit) => `<g class="${lit ? "lit" : ""}"><path d="${d}" class="bed"/><path d="${d}" class="ties"/><path d="${d}" class="rims"/><path d="${d}" class="wire"/></g>`;
function junction(s) {
  const plan = s.at === "plan";
  const destination = plan ? "signal" : "send";
  const active = plan || s.copy;
  // Curve from the spirit to the switch, then fan out to the two sidings.
  return `<div class="yard">
    <svg class="lines" aria-hidden="true" viewBox="0 0 360 256" preserveAspectRatio="none">
      ${track("M180 222V134",true)}
      ${track("M180 134C180 91 76 106 76 56",active)}
      ${track("M180 134C180 91 284 106 284 56",!plan)}
    </svg>
    ${plan ? action("signal","Nao","station west") :
      '<span class="station west '+ (s.copy ? "" : "vacant") +'">shared<small>'+(s.copy?"Keep in file":"Remove from file")+'</small></span>'}
    ${plan ? action("blocked","Warehouse","station east vacant") :
      action("send","data-science<small>New entry</small>","station east")}
    ${plan ? '<span class="gate">Unconfirmed</span>' :
      action("switch",`<svg viewBox="0 0 40 36" aria-hidden="true"><path d="M20 34V22Q20 15 33 6M24 6H34V16${s.copy?"M20 24Q20 16 7 6M16 6H6V16":""}"/></svg><span>${s.copy?"Copy":"Move"}</span>`,"lever")}
    ${action(destination,spirit, "courier")}
  </div>`;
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
    "I’m Nao. We’re on the same shift. You’ll prepare the change, and I’ll review it.",
    '<p>The data team needs a SQL warehouse for the first train report. It provides the computing power to answer questions about data.</p>' +
    '<p>One setting name, or key, is misspelled in <code>warehouses.yml</code>. The runbook is the code that reads those keys.</p>' +
    '<p>The cat is our courier. It carries your draft to the next stop.</p>',
    action("open","Open warehouses.yml","go"),
    '<div class="reviewer"></div>'];
}
function scene(s) {
  const wait = target(s);
  switch (s.at) {
    case "yard":
      return [2,"GitHub · __DECK_REPO_CONFIG_TITLE__ / __DECK_ENV_DEV__","Prepare the file",
        "Keep <code>shared</code>. Add <code>data-science</code> with Auto Stop after <b>" + wait + " idle minutes</b>.",
        "Use the rail switch to keep or remove the original. Tap a key to look it up, or the number to edit it.",
        main("send","Preview changes") + action("clue","Clue"),
        junction(s) + file(s, true)];
    case "lookup": return lookup(s);
    case "preview":
      return [2,"GitHub · Pull request","Preview the change",
        "A pull request asks for a review. This Terraform plan shows what would change. Nothing is live yet.",
        request(s) + planLines(s),
        action("revise", fileIcon + "<span>Edit warehouses.yml</span>", "neutral") +
          action("review", naoThumb + "<span>Send to Nao for review</span>", "neutral"),
        file(s),
        "Is this change ready for review?"];
    case "review":
      return [2,"Nao · Reviewer","Cleared for merge",
        "“I checked both additions. The team gets a warehouse and access to use it. The shared warehouse stays.”",
        "Merge your file into the team’s main copy. Spacelift, the tool that runs Terraform, will start a new run.",
        main("merge","Merge to __DECK_BRANCH__"),'<div class="reviewer"></div>'];
    case "held":
      return [2,"Nao · Run discarded","The crew is safe",
        "“I stopped this run. Another edit removed shared from the main file. The live warehouse is still there.”",
        '<p class="group">GitHub · warehouses.yml</p><div class="manifest"><div>− shared</div><div>+ data-science</div></div>',
        action("replan","Run the same file","neutral") + action("restore","Ask for shared back in the file","neutral"),
        '<div class="reviewer"></div>'];
    case "plan":
      return [4,"Spacelift · Tracked run",s.cleared?"New plan ready":"Check the fresh plan",
        s.cleared ? "The team merged the repair. This new run keeps shared. Check the additions before Nao confirms." :
          "Keep shared. Add data-science and its access. Check for changes that landed since review.",
        planLines(s),
        "Tap a line to flag it. If the plan fits, send the cat to Nao for confirmation.",junction(s)];
    case "apply":
      return [4,"Spacelift · Applying","Nao confirmed",
        "Terraform is creating the warehouse and granting the team access in Databricks.",
        "",action("arrive","Skip journey"),""];
    case "engine":
      return [1,"Databricks · SQL Warehouses","Test the warehouse",
        "The run finished. Check the live settings, then use the team’s access to run the first train report.",
        '<div class="manifest"><strong>'+warehouse+'</strong><div>2X-Small · Auto Stop '+s.timer+' min</div><small>__DECK_ENV_DEV__-shared is still here.</small></div>',
        action("shared","Run on shared","neutral"),
        action("run",spirit+"Run on<br>data-science","rotor")];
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
  // The cat in the yard is the same action as Preview changes, so it carries the same name.
  if (find(".courier")) find(".courier").setAttribute("aria-label",
    state.at==="yard"?"Preview changes":state.at==="plan"?"Send to Nao":state.at==="idle"?"Run the update at platform 3":"Send the copy to data-science");
  if (find(".lever")) find(".lever").setAttribute("aria-label","Rail switch: "+(state.copy?"Copy":"Move")+". Tap to change.");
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
  if (id==="solution") return warn("Use Copy, set "+target(state)+" min and use cluster_size for size and auto_stop_mins for time.");
  if (id==="send" && !valid(state)) {
    const key=state.sizeKey!==keys[0]?state.sizeKey:state.timeKey;
    return warn("File check failed. The code can’t use "+key+" here. Look up its name before previewing.");
  }
  if (id==="shared") return warn("The shared warehouse can still run reports. That won’t test the new warehouse or the team’s access.");
  if (id==="signal" && replacement(state)) return warn("Nao held the run. It would remove another team’s warehouse. Flag that line.");
  if (id==="flag-warehouse" || id==="flag-grant") return warn(id==="flag-warehouse" ?
    "This adds the warehouse the data team requested." : "Without this grant the team can’t use its new warehouse.");
  if (id==="blocked") {
    if (!dropped) {
      const sprite=find(".courier"), gate=find(".gate");
      const y=gate.offsetTop-sprite.offsetTop+gate.offsetHeight;
      sprite.animate([{translate:"0 0"},{translate:"0 "+y+"px"},{translate:"0 0"}],490);
    }
    return warn("The warehouse doesn’t exist yet. Nao must confirm the plan first.");
  }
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
    "Switch from Move to Copy to keep shared and its access." :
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
  } else if (!dropped && (id==="send" || id==="signal")) {
    const sprite=find(".courier"), dest=find(".station."+(id==="send"?"east":"west"));
    const x=dest.offsetLeft-sprite.offsetLeft, y=dest.offsetTop-sprite.offsetTop;
    flight=sprite.animate([{translate:"0 0"},{translate:"0 "+y*.51+"px", offset:.42},
      {translate:x+"px "+y+"px"}], {duration:580,easing:"ease-in-out",fill:"forwards"});
    flight.onfinish=()=>{flight=null; commit();};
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
