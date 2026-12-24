// A separate simulation. The lesson never consults this save, even on completion.
const D = Deck, key = "deck.first-train.v1";
const stops = ["yard", "preview", "review", "plan", "apply", "engine", "idle", "update", "dawn"];
const target = s => s.long ? 20 : 10;
const safe = s => s.copy && s.timer === target(s);
const initial = (long = false) => ({at:"yard", copy:false, timer:10, long});
function restore(data) {
  if (!data || !stops.includes(data.at) || ![10,20].includes(data.timer)) return initial();
  const s = {at:data.at, copy:data.copy === true, timer:data.timer, long:data.long === true};
  if (s.at === "apply") s.at = "engine";
  return ["yard","preview"].includes(s.at) || safe(s) ? s : initial(s.long);
}
function move(s, action, minute) {
  switch (s.at) {
    case "yard":
      if (action === "switch") return {...s,copy:!s.copy};
      if (action === "timer") return {...s,timer:s.timer === 10 ? 20 : 10};
      if (action === "send") return {...s,at:"preview"};
      break;
    case "preview":
      if (action === "revise") return {...s,at:"yard"};
      if (action === "review" && safe(s)) return {...s,at:"review"};
      break;
    case "review":
      if (action === "merge") return {...s,at:"plan"};
      break;
    case "plan":
      if (action === "signal") return {...s,at:"apply"};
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
function load() {
  try { return restore(JSON.parse(localStorage.getItem(key))); }
  catch { return initial(); }
}
function save() {
  try { localStorage.setItem(key,JSON.stringify(state)); } catch {}
}
function label() {
  const s = state || load();
  return (s.at === "dawn" ? "Replay" : s.at === "yard" && !s.long && !s.copy && s.timer === 10 ? "Play" : "Resume") + " First Train";
}
const find = selector => game.querySelector(selector);
const warehouse = "__DECK_ENV_DEV__-data-science";
const action = (id, name, cls = "") => '<button type="button" class="' + cls + '" data-play="' + id + '">' + name + '</button>';
const main = (id, name) => action(id,name,"go");
const spirit = '<span class="familiar" aria-hidden="true"></span>';
function file(s) {
  return `<div class="draft"><pre>warehouses:
  <span class="${s.copy ? "" : "removed"}">shared: …</span>
  <b>data-science:</b>
    cluster_size: 2X-Small
    auto_stop_mins: <b>${s.timer}</b></pre>${spirit}</div>`;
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
  return `<div class="manifest">
    <div><b>+</b> ${warehouse}</div><div><b>+</b> Access for the team</div>
    ${s.copy ? "" : '<div class="lost">− Delete __DECK_ENV_DEV__-shared and its access</div>'}
    <small>2 to add · 0 to change · ${s.copy ? 0 : 2} to destroy</small>
  </div>`;
}
function scene(s) {
  const wait = target(s);
  switch (s.at) {
    case "yard":
      return [2,"GitHub · __DECK_ENV_DEV__ / warehouses.yml","First Train",
        "Give the data team a SQL warehouse to run the first train report. Keep the existing <code>shared</code> warehouse. Set the new one to stop after <b>" + wait + " minutes</b> without work.",
        '<div class="loadout"><span>Size <b>2X-Small</b></span>' + action("timer","Auto Stop <b>"+s.timer+" min</b> ↻") + '</div>',
        "The cat carries the <code>shared</code> entry. Tap the switch to change its route. Drag the cat to <code>data-science</code> or tap that stop.",
        junction(s)];
    case "preview":
      return [2,"GitHub · Pull request","Preview the change",
        "A pull request asks for a review. Terraform reads the file and plans the changes. Nothing has changed yet.",
        planLines(s) + '<p class="trace">Auto Stop · '+s.timer+' min &nbsp; / &nbsp; Requested · '+wait+' min</p>',
        action("revise","Edit file") + main("review","Ask Nao to review"),
        file(s)];
    case "review":
      return [2,"Nao · Reviewer","Cleared for merge",
        "“I checked both additions. The team gets a warehouse and access to use it. The shared warehouse stays.”",
        "Merge your file into the team’s main copy. Spacelift, the tool that runs Terraform, will start a new run.",
        main("merge","Merge to __DECK_BRANCH__"),'<div class="reviewer"></div>'];
    case "plan":
      return [4,"Spacelift · Tracked run","Waiting for Nao",
        "Merging started a new run. Terraform made a fresh plan. Our team needs a second person to confirm it.",
        planLines(s),
        "Send the cat to Nao. Once she confirms, Terraform can apply the plan and make the changes live.",junction(s)];
    case "apply":
      return [4,"Spacelift · Applying","Nao confirmed",
        "Terraform is creating the warehouse and granting the team access in Databricks.",
        "",action("arrive","Skip journey"),""];
    case "engine":
      return [1,"Databricks · SQL Warehouses","Test the warehouse",
        "The run finished. Check the live settings, then use the team’s access to run the first train report.",
        '<div class="manifest"><strong>'+warehouse+'</strong><div>2X-Small · Auto Stop '+s.timer+' min</div><small>__DECK_ENV_DEV__-shared is still here.</small></div>',
        "Tap the generator to run the report.",
        action("run",spirit+"Run report","rotor")];
    case "idle":
      return [1,"Engine hall · Auto Stop "+s.timer+" min","Report ready",
        "The crew needs an update after <b>15 quiet minutes</b>. The ring shows time until Auto Stop. An idle warehouse can still cost money.",
        D.idle.face(), "",
        '<div class="dispatch"><div class="rail"></div>'+action("deliver", "Platform 3<small>Run update</small>", "station east") +
        action("deliver",spirit,"courier")+'</div>'];
    case "update":
      return [1,"Databricks · Platform 3",s.timer===10?"The engine restarted":"The engine stayed on",
        s.timer===10 ? "Auto Stop cut power after 10 quiet minutes. Your update started the warehouse again. The crew had to wait for it to start." :
        "The 20-minute timer hadn’t run out. Your update ran without a restart, but the warehouse spent all 15 minutes running idle.",
        "The crew got the update. The first train leaves <b>platform 3 at 05:10</b>.",
        main("depart","See the train off"),""];
    case "dawn":
      return [-1,"Akihabara · Mission complete","The first train is away",
        "The crew left on time. You gave the data team its own warehouse without taking <code>shared</code> away.",
        "Terraform keeps a record called <b>state</b>. It links the entry in your file to the warehouse you just tested.",
        main("again","New request") + action("exit","Leave"),""];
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
  const [index,place,title,text,info,controls,objects] = scene(state);
  const changed = room !== index;
  game.dataset.stop=state.at;
  if (changed) {
    stage?.dispose();
    room=index;
    stage = index>=0 && D.world.ok ? D.nightSet.create(index,null) : null;
    if (index !== 1) stage?.arrive();
  }
  game.classList.toggle("plain", !stage && index!==-1);
  find(".playfield").innerHTML=objects;
  const copy=find("article");
  copy.innerHTML='<div class="place">'+place+'</div><h2 id="train-title" tabindex="-1">'+title+'</h2><p>'+text+'</p>'+
    (info ? '<div class="facts">'+info+'</div>' : "")+
    '<p class="notice" role="status"></p><div class="commands">'+controls+'</div>';
  idle=state.at==="idle" ? D.idle.mount(copy,state.timer,true,ready=>{
    for (const b of game.querySelectorAll(".dispatch button")) b.disabled=!ready;
    find(".dispatch").classList.toggle("ready",ready);
    find(".commands").textContent=ready ?
      "Send the cat to platform 3 to run the update." :
      "Drag the clock forward or skip to minute 15.";
  }) : null;
  if (state.at==="apply") travel=0;
  if (find(".courier")) find(".courier").setAttribute("aria-label",state.at==="plan"?"Send to Nao":state.at==="idle"?"Run the update at platform 3":"Open a pull request");
  if (find(".lever")) find(".lever").setAttribute("aria-label","Rail switch: "+(state.copy?"Copy":"Move")+". Tap to change.");
  if (changed) find(".land").animate([{opacity:.42},{opacity:0}],{duration:440});
  if (!focus) game.scrollTop=0;
  (focus && find('[data-play="'+focus+'"]') || find("h2")).focus({preventScroll:true});
}
function warn(text) {
  const note=find(".notice");
  note.textContent=text;
  note.scrollIntoView({block:"nearest"});
}
function act(id, dropped = false) {
  if (id==="exit") return leave();
  if (flight) return;
  if (id==="blocked") {
    if (!dropped) {
      const sprite=find(".courier"), gate=find(".gate");
      const y=gate.offsetTop-sprite.offsetTop+gate.offsetHeight;
      sprite.animate([{translate:"0 0"},{translate:"0 "+y+"px"},{translate:"0 0"}],490);
    }
    find(".commands").setAttribute("role","status");
    find(".commands").textContent="The warehouse doesn’t exist yet. Nao must confirm the plan first.";
    return;
  }
  if (id==="review" && !safe(state)) {
    find(".commands").innerHTML=main("revise","Edit file")+action("fix","Show fix");
    find('[data-play="revise"]').focus({preventScroll:true});
    return warn(!state.copy ?
      "Nao paused the review. Removing an entry tells Terraform to delete that warehouse." :
      "Nao paused the review. Compare the two times above.");
  }
  if (id==="fix") return warn(!state.copy ?
    "Switch from Move to Copy to keep shared and its access." :
    "Set Auto Stop to "+target(state)+" minutes in the file.");
  const after=move(state,id,idle?.minute);
  if (after===state) return;
  const commit=()=>{
    state=after;
    save();
    display(["switch","timer"].includes(id) ? id : null);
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
  caller.focus({preventScroll:true});
}
function open(button) {
  if (!game) mount();
  if (game.open) return;
  caller=button;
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
