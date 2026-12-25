// A single on-call shift. None of the lesson, Friday or First Train state is a prerequisite.
// The chapters use a different clock and save their own progress.
const D = Deck, key = "deck.night-watch.v1";
const places = ["file","run","live"];
const phases = ["fault","plan","partial","retry","test","drift","sync","short","undo","restore","rename","braked","repair","verify","away"];
// Some paths skip the second restart or the timer revert. Refer to milestones
// by name so inserting an incident does not silently change a saved game.
const reached = (s,phase) => phases.indexOf(s.phase)>=phases.indexOf(phase);
const original = "__DECK_ENV_DEV__-data-science";
const pause = s => s.repeat ? 8 : 7;
const warm = s => s.dial > pause(s);
const inBudget = s => s.dial>=5 && s.dial<=9;
const finalTimer = s => s.synced && warm(s) ? s.dial : 10;
const minutes = n => n === 0 ? "Off" : n + " min";
function initial(repeat=false) {
  return {phase:"fault", at:"run", repeat, dial:0, scanned:false, audit:0, synced:false};
}
function restore(raw) {
  if (!raw || !phases.includes(raw.phase) || !places.includes(raw.at) ||
      !Number.isInteger(raw.dial) || raw.dial<0 || raw.dial>10 ||
      ![0,1,2].includes(raw.audit)) return initial();
  const s = {...initial(raw.repeat===true),phase:raw.phase,at:raw.at,dial:raw.dial,
    scanned:raw.scanned===true,audit:raw.audit,synced:raw.synced===true};
  if ((s.phase!=="fault" && !inBudget(s)) ||
      (reached(s,"retry") && !s.scanned) || (s.scanned && !reached(s,"partial")) ||
      (reached(s,"sync") && s.audit!==2) || (s.audit && !reached(s,"drift")) ||
      (s.synced && !reached(s,warm(s)?"rename":"short")) ||
      (s.phase==="short" && !s.synced)) return initial();
  return s;
}
// File means the draft until review. On an apply error only the timer has landed.
// Discarding a pending run never changes the merged file or the live identity.
function readout(s) {
  const file=reached(s,"restore") ? finalTimer(s) : s.dial;
  let live=10;
  if (reached(s,"partial")) live=s.dial;
  if (reached(s,"drift") && !s.synced) live=0;
  if (reached(s,"rename")) live=finalTimer(s);
  const renamed=reached(s,"rename") && !reached(s,"verify");
  return {file,live,renamed,access:reached(s,"test")};
}
function move(s,op,value) {
  const next=(phase,at="run")=>({...s,phase,at});
  if (s.phase==="away") return op==="replay"?initial(!s.repeat):s;
  if (op==="travel" && places.includes(value)) {
    return {...s,at:value,scanned:s.scanned || (s.phase==="partial" && value==="live")};
  }
  const {at,phase}=s;
  if (op==="dial" && phase==="fault" && at==="file" && Number.isInteger(value) && value>=0 && value<=10)
    return {...s,dial:value};
  if (op==="push" && phase==="fault" && at==="file" && inBudget(s)) return next("plan");
  if (op==="edit" && phase==="plan" && at==="run") return next("fault","file");
  if (op==="review" && phase==="plan" && at==="run") return next("partial");
  if (op==="replan" && phase==="partial" && at==="run" && s.scanned) return next("retry");
  if (op==="send" && phase==="retry" && at==="run") return next("test","live");
  if (op==="report" && phase==="test" && at==="live") return next("drift");
  if (op==="trace" && phase==="drift" && at==="live" && [0,1,2].includes(value)) return {...s,audit:value};
  if (op==="replan" && phase==="drift" && at==="run" && s.audit===2) return next("sync");
  if (op==="send" && phase==="sync" && at==="run") return {...(warm(s)?next("rename"):next("short","live")),synced:true};
  if (op==="discard" && phase==="sync" && at==="run") return next("drift","file");
  if (op==="revert" && at==="file" && (phase==="short" || (phase==="drift" && s.audit===2)))
    return next("undo","file");
  if (op==="merge" && phase==="undo" && at==="file") return next("restore");
  if (op==="send" && phase==="restore" && at==="run") return next("rename");
  if (op==="discard" && phase==="rename" && at==="run") return next("braked");
  if (op==="replan" && phase==="braked" && at==="run") return next("rename");
  if (op==="revert" && phase==="braked" && at==="file") return next("repair","file");
  if (op==="merge" && phase==="repair" && at==="file") return next("verify");
  if (op==="report" && phase==="verify" && at==="live") return next("away","live");
  return s;
}

let game, state, caller, city, drag, help=0, forecast=false, rewind=false;
function load() {
  try { return restore(JSON.parse(localStorage.getItem(key))); }
  catch { return initial(); }
}
function label() {
  const s=state||load();
  return (s.phase==="away"?"Replay":s.phase==="fault" && !s.repeat && s.at==="run" && !s.dial?"Play":"Resume")+" Night Watch";
}
const find = q=>game.querySelector(q);
const action = (op,text,cls="primary")=>'<button type="button" data-watch="'+op+'" class="'+cls+'">'+text+'</button>';
const result = (name,value)=>'<div class="entry"><span>'+name+'</span><strong>'+value+'</strong></div>';
const line = (name,value)=>'<div class="change"><small>'+name+'</small><strong>'+value+'</strong></div>';
const health = (s)=>["fault","partial","rename"].includes(s.phase)?"danger":["test","verify","away"].includes(s.phase)?"clear":"waiting";
const statuses = {fault:"Failed",plan:"Preview",partial:"Failed",retry:"Waiting",test:"Finished",drift:"Drift",sync:"Waiting",short:"Finished",
  undo:"Review",restore:"Waiting",rename:"Waiting",braked:"Discarded",repair:"Review",verify:"No changes",away:"Clear"};

// One objective, one in-world voice, then help only on request.
function briefing(s) {
  const t=s.dial;
  switch(s.phase) {
    case "fault": return ["01","Hold the last train",
      "The crew can’t run the departure report. Give them access and set the warehouse to stop after <b>5 to 9 minutes</b> without work. Their break lasts <b>"+pause(s)+" minutes</b>.",
      "Planning failed before Terraform could change anything. Auto Stop counts minutes without work. Allow time for the whole break.",
      "Take the cat to File. Set Auto Stop to "+(pause(s)+1)+" minutes to cover the break. Push the fix."];
    case "plan": return ["01","Check the repair",
      "Your file changes only the timer. I already merged the crew’s access request. It hasn’t run yet, so Terraform’s plan shows both changes.",
      "A plan is a preview. Compare the timer with the crew’s "+pause(s)+"-minute break.","Send the two changes to Nao. She reviews the file and confirms the new run after merge."];
    case "partial": return ["01","A broken connection",
      "I merged your file. Spacelift started a fresh run and I confirmed its plan. The apply failed while making changes. Find out what finished.",
      "An apply can fail after some work is done. Compare the log with the live warehouse.",
      "Visit Live to check the timer and access. Then return to Run and make a fresh plan."];
    case "retry": return ["01","Only one gap left",
      "I fixed the permissions that blocked the run. This fresh plan should only give the crew access. Check it before I confirm.",
      "The live timer already matches the file.","Send the access grant to Nao for confirmation."];
    case "test": return ["01","The crew is connected",
      "The run finished. Try the departure report as a crew member. That’s how we’ll know they can use the SQL warehouse.",
      "Look at the warehouse itself.","Go to Live and run the crew’s report."];
    case "drift": return ["02","Who changed the timer?",
      s.audit===2 ? "An operator turned off Auto Stop outside the file. The mismatch is called <b>drift</b>. Idle time can cost money. Restore "+t+" minutes in Run or undo your edit in File to get 10." :
        "The report ran. "+(warm(s)?"The warehouse stayed on through the break.":"The crew had to wait for a restart.")+" Now the timer disagrees with the file. Trace what changed.",
      s.audit===2?"Compare the file’s timer with the "+pause(s)+"-minute break.":"The audit log records who changed a live setting. Look in Live.",
      s.audit===2?(warm(s)?"Go to Run and plan from the file. "+t+" minutes covers the break.":"Rewind your timer change in File. Open a revert request to restore 10 minutes."):"Go to Live. Slide through the audit log to the last event."];
    case "sync": return ["02","The file says "+t+" minutes",
      "This plan would turn Auto Stop back on at "+t+" minutes. The crew takes a "+pause(s)+"-minute break. I’ll confirm if you send it.",
      "Discard only cancels this waiting run. You can still change the file.",
      "Send me the plan to see the effect, or discard it and revert the timer in File."];
    case "short": return ["03","Another cold start",
      "The file and warehouse agree. The warehouse still stopped after "+t+" minutes. The crew waited again. Restore <b>10 minutes</b> for their next break.",
      "The change has finished. There’s no waiting run to discard.","Visit File. Rewind the timer change and open a revert request."];
    case "undo": return ["03","A request to undo",
      "Revert opened a new pull request for review. It proposes putting 10 minutes back in the file. The live warehouse hasn’t changed.",
      "The request still needs review.","Send it to Nao for review and merge. Then inspect the fresh plan."];
    case "restore": return ["03","Review the new plan",
      "I reviewed and merged the file. Spacelift started a new run. Check the live value against the proposed 10 minutes before I confirm.",
      "The new plan should change only the timer.","Send the timer plan to Nao. She confirms it, then Terraform applies it."];
    case "rename": return ["04","A name on the line",
      "The "+finalTimer(s)+"-minute timer covers the break. A teammate changed the file entry’s name. The next run is on hold. Protect the original warehouse.",
      "This file uses the entry name as the warehouse’s identity. Here the rename would delete the original. Look at the minus sign.",
      "Pull the brake in Run to discard this plan. Then undo the name change in File."];
    case "braked": return ["04","The run is stopped",
      "Discard stopped one run. The new name is still in the merged file. Planning again would propose the same deletion.",
      "The file still calls for the replacement.","Rewind the rename in File. Send the resulting pull request for review."];
    case "repair": return ["04","Keep the original",
      "This new request puts the original entry name back. I’ll review it before it merges. We’ll need a fresh plan to check the result.",
      "The live warehouse still has its old name.","Send the name repair for review and merge."];
    case "verify": return ["05","One last dispatch",
      "The original name is back. The fresh plan says nothing needs to change. Run the report on the original warehouse to clear the train.",
      "A clean plan doesn’t prove the crew can run a report.","Move the cat to Live. Run the report and send it to the crew."];
    case "away": return ["05","The line is clear",
      "The crew got the report from the original warehouse. Your "+finalTimer(s)+"-minute timer covers their "+pause(s)+"-minute break.","",""];
  }
}

function dial(s) {
  return '<div class="dial"><button data-watch="minus" aria-label="One minute less">−</button>'+
    '<output>'+s.dial+' min</output><button data-watch="plus" aria-label="One minute more">+</button></div>'+
    '<input type="range" data-knob="dial" min="0" max="10" value="'+s.dial+'" aria-label="Auto Stop minutes in the file">';
}
function history(s) {
  const name=s.phase==="braked";
  const old=name?"data-science":"10 min";
  const now=name?"data-science-team":s.dial+" min";
  return ["GitHub · Merged change",line(rewind?"Before this change":"Current file",rewind?old:now),
    action("rewind",rewind?"Show current":"↶ Rewind","ghost")+(rewind?action("revert","Open revert request"):"")];
}
function fileStation(s,m) {
  if(s.phase==="fault") return ["warehouses.yml · Draft",'<code>auto_stop_mins · Auto Stop</code>'+dial(s),action("push","Push fix")];
  if(s.phase==="plan") return ["GitHub · Pull request",line("Draft · Auto Stop",minutes(m.file)),action("run","Inspect plan")];
  if(s.phase==="braked" || s.phase==="short" || (s.phase==="drift" && s.audit===2)) return history(s);
  if(s.phase==="repair" || s.phase==="undo") return ["GitHub · Pull request",line("Proposed file",s.phase==="repair"?"data-science":"Auto Stop · 10 min"),action("merge","Request review and merge")];
  return ["warehouses.yml · __DECK_BRANCH__",line("Entry",m.renamed?"data-science-team":"data-science")+result("auto_stop_mins",m.file),
    s.phase==="rename"?"A run is waiting in Spacelift.":"These are the settings in the file."];
}
function runStation(s,m) {
  const t=s.dial, send=action("send","Send to Nao to confirm");
  switch(s.phase) {
    case "fault": return ["Spacelift · Run log",result("Plan failed","Timer was 0")+result("File rule","1–120 min")+result("Apply","Never started"),"Drag the cat or tap to act."];
    case "plan": return ["Terraform · Preview",result("Auto Stop","10 → "+t+" min")+result("Crew access","Add"),action("edit","Edit","ghost")+action("review","Deliver for review")];
    case "partial": return ["Run log · Apply failed",result("Timer set","✓ "+t+" min")+result("Grant access","✕ Denied"),s.scanned?action("replan","Make a fresh plan"):"Check what reached Live."];
    case "retry": return ["Terraform · Fresh plan",result("Auto Stop",t+" min · kept")+result("Crew access","Add"),send];
    case "test": return ["Apply finished",line("Crew access","Granted"),"Test it on the live warehouse."];
    case "drift": return ["Drift detected",result("File",t+" min")+result("Live","Off"),s.audit===2?action("replan","Plan from file"):"Find the change in Live’s audit log."];
    case "sync": return ["Terraform · Waiting",line("Auto Stop","Off → "+t+" min"),action("discard","Discard","ghost")+action("send","Send to Nao")];
    case "short": return ["Apply finished",line("Live matches file",t+" min"),"The change already ran. Revert it in File."];
    case "undo": case "repair": return ["GitHub · Review pending",line("Proposed change",s.phase==="undo"?"10 min":"data-science"),"The request is open in File."];
    case "restore": return ["Terraform · Waiting",result("Auto Stop",minutes(m.live)+" → 10 min")+result("Crew access","Keep"),send];
    case "rename": return ["Unconfirmed · "+(forecast?"Preview only":"Rename"),
      '<div class="risk">'+(forecast?"Crew loses its connection":"− Delete "+original)+'</div><div>'+(forecast?"A new warehouse replaces it.":"+ Create "+original+"-team")+'</div>',
      action("project",forecast?"Plan":"See impact","ghost")+action("discard","Brake · Discard run","brake")];
    case "braked": return ["Run discarded",line("Warehouse","Kept"),action("replan","Plan again","ghost")];
    case "verify": return ["Fresh plan",line("Terraform","No changes"),"Check the crew’s access in Live."];
  }
}
function auditEvent(s) {
  return ["Report ran · Timer "+s.dial+" min",warm(s)?"Minute "+pause(s)+" · Still on":"Minute "+s.dial+" · Stopped",
    "Operator turned Auto Stop off in the Databricks settings."][s.audit];
}
function liveStation(s,m) {
  if(s.phase==="drift") {
    const event=auditEvent(s);
    return ["Databricks · Audit log",'<div class="event">'+event+'</div><input data-knob="trace" type="range" aria-label="Audit log event" min="0" max="2" value="'+s.audit+'">',
      action("trace",s.audit===2?"Replay events":"Next event","ghost")];
  }
  if(s.phase==="short") return ["Crew report · Break",result("Idle time",pause(s)+" min")+result("Restart wait","Yes"),"Change the timer in File."];
  const test=s.phase==="test" || s.phase==="verify";
  return ["Databricks · SQL warehouse",'<code>'+original+'</code>'+result("Auto Stop",minutes(m.live))+result("Crew access",m.access?"Granted":"Missing"),
    test?action("report",s.phase==="test"?"Run crew report":"Run report and dispatch"):s.phase==="partial"?"Timer verified. Replan in Run.":"Live settings in this simulation."];
}

// The upper path follows the timer. The lower one breaks at the point where
// access failed. Looking ahead at a replacement never changes Live.
function rails(s,m) {
  const timer=m.file===m.live ? "M6 19H294" : "M6 19H99Q120 19 135 33T175 47H294";
  const access=s.phase==="partial" || s.phase==="retry" ? "M6 34H127 M173 34H294" : "M6 34H294";
  const risk=m.renamed && forecast;
  return '<path class="timer" d="'+timer+'"/><path class="access" d="'+(risk?"M6 34H190 M242 34H294":access)+'"/>'+
    '<path class="spark" d="'+(risk?"M6 34H190":timer)+'"/>'+
    (risk?'<path class="break" d="M209 26l14 16m0-16l-14 16"/>':"");
}
function board(s) {
  const m=readout(s);
  const [tag,display,command]=({file:fileStation,run:runStation,live:liveStation})[s.at](s,m);
  const values=[m.renamed?"New name":m.file+" min",statuses[s.phase],minutes(m.live)];
  const labels=[s.phase==="fault" || s.phase==="plan"?"File · draft":"File","Run","Live"];
  return '<div class="circuit" data-health="'+health(s)+'" data-at="'+s.at+'">'+
    '<svg viewBox="0 0 300 70" preserveAspectRatio="none" aria-hidden="true">'+rails(s,m)+'</svg>'+
    '<span class="spirit" aria-hidden="true"></span>'+
    places.map((p,i)=>'<button type="button" class="port" data-where="'+p+'" aria-pressed="'+(s.at===p)+'">'+
      '<span>'+labels[i]+'</span><b>'+values[i]+'</b></button>').join("")+'</div>'+
    '<div class="instrument" aria-live="polite"><div class="legend">'+tag+'</div><div class="readings">'+display+'</div>'+
    '<div class="commands">'+command+'</div></div>';
}

function render(focus) {
  const s=state, end=s.phase==="away";
  const [number,title,story]=briefing(s);
  game.dataset.scene=s.phase;
  const radio=find(".radio");
  radio.innerHTML='<div class="operator"><span class="portrait" aria-hidden="true"></span>'+
    '<div><small>Akihabara · '+(end?"Handoff":number+" / 05")+'</small><strong>Nao · Shift lead</strong></div>'+
    (end?"":action("help","Clue","ghost"))+'</div>'+
    '<h2 tabindex="-1" id="watch-title">'+title+'</h2><p>'+story+'</p>'+
    (end?'<p class="outcome">'+(warm(s)?"Your first timer kept the warehouse running. No one had to wait.":s.synced?"Two restarts before the repair. Matching the file still left the crew waiting.":"One restart. You changed the file in time to avoid a second wait.")+'</p>'+
      // The way out is the primary: back to the chapter map. Replay is the secondary, named as a replay
      '<div class="commands">'+action("exit",!D.chapters?.enabled()?"Leave":fromMap()?"Back to chapter map":"Back to your chapter","primary")+action("replay","Replay the shift","ghost")+'</div>':'');
  const panel=find(".board");
  panel.hidden=end;
  panel.innerHTML=end?"":board(s);
  find(".notice").textContent="";
  game.scrollTop=0;
  const el=focus && find(focus);
  (el || find("h2")).focus({preventScroll:true});
}
function notice(text) {
  find(".notice").textContent=text;
  find(".notice").scrollIntoView({block:"nearest"});
}
function store(s) {
  state=s;
  try { localStorage.setItem(key,JSON.stringify(s)); } catch {}
}
// Opened from the chapter map (its ticket) or from a chapter card. The way out returns to that launcher.
const fromMap=()=>!!caller?.closest?.("#chapters");
function act(op,v) {
  if (op==="exit") {
    // Scores are not changed. The map stays open under the game, so closing shows it again; reopen it only if it closed.
    const map=fromMap();
    close();
    if (map && D.chapters?.enabled() && !D.chapters.isOpen()) D.chapters.open();
    return;
  }
  if (op==="help") {
    const info=briefing(state);
    help=(help+1)%3;
    find('[data-watch="help"]').textContent=["Clue","Show move","Hide"][help];
    return notice(help?info[help+2]:"");
  }
  if (op==="rewind" || op==="project") {
    if (op==="rewind") rewind=!rewind;
    else forecast=!forecast;
    help=0;
    return render('[data-watch="'+op+'"]');
  }
  if (op==="run") {op="travel";v="run";}
  if (op==="push" && !inBudget(state)) {
    return notice(state.dial===0?"Planning failed again. This file needs at least 1 minute. Live is unchanged.":
      "This file passes the rule. I’ve held it for review. The crew asked for 5 to 9 minutes. Live is unchanged.");
  }
  if (op==="trace" && v===undefined) v=(state.audit+1)%3;
  if (op==="minus" || op==="plus") {
    v=Math.max(0,Math.min(10,state.dial+(op==="plus"?1:-1)));
    op="dial";
  }
  const next=move(state,op,v);
  if (next===state) return;
  const before=state;
  store(next);
  if (op==="dial" || op==="trace") {
    // Preserve the native slider and its pointer capture throughout a drag.
    find(".notice").textContent="";
    help=0;
    find('[data-watch="help"]').textContent="Clue";
    find("input").value=v;
    if(op==="dial") {
      find("output").textContent=v+" min";
      find('[data-where="file"] b').textContent=v+" min";
      find(".circuit svg").innerHTML=rails(next,readout(next));
    } else {
      find(".event").textContent=auditEvent(next);
      find('[data-watch="trace"]').textContent=v===2?"Replay events":"Next event";
      if ((before.audit===2)!==(next.audit===2)) find(".radio p").innerHTML=briefing(next)[2];
    }
    return;
  }
  rewind=forecast=false;
  help=0;
  const travel=op==="travel";
  const start=find(".spirit")?.getBoundingClientRect();
  render(travel?'[data-where="'+next.at+'"]':null);
  const cat=find(".spirit");
  if (cat && start && before.at!==next.at && !drag) {
    const dx=start.left-cat.getBoundingClientRect().left;
    cat.animate([{translate:dx+"px 0"},{translate:dx*.5+"px -16px"},{translate:"0 0"}],{duration:380,easing:"ease-in-out"});
  }
  if (!travel && next.phase!==before.phase) find(".radio").animate([{opacity:.45,translate:"0 7px"},{opacity:1,translate:"0 0"}],300);
}
function bindCourier() {
  const panel=find(".board");
  panel.addEventListener("pointerdown",e=>{
    const cat=e.target.closest(".spirit");
    if(!cat || !e.isPrimary || e.button!==0) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,cat};
    panel.setPointerCapture(e.pointerId);
  });
  panel.addEventListener("pointermove",e=>{
    if(!drag || e.pointerId!==drag.id) return;
    drag.cat.style.translate=(e.clientX-drag.x)+"px "+(e.clientY-drag.y)+"px";
    const over=drop(e);
    for(const b of panel.querySelectorAll("button")) b.classList.toggle("over",over===b);
  });
  function drop(e) {
    return [...panel.querySelectorAll(".port,.commands button")].find(b=>{
      const r=b.getBoundingClientRect();
      const extra=b.dataset.where?82:6;
      return e.clientY>=r.top-extra && e.clientY<=r.bottom+6 && e.clientX>=r.left-3 && e.clientX<=r.right+3;
    });
  }
  function release(e) {
    if(!drag || e.pointerId!==drag.id) return;
    drag.cat.style.translate="";
    const b=e.type==="pointerup" && drop(e);
    for(const port of panel.querySelectorAll(".over")) port.classList.remove("over");
    if(b?.dataset.where) act("travel",b.dataset.where);
    else if (b) act(b.dataset.watch);
    drag=null;
  }
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) panel.addEventListener(type,release);
}
function mount() {
  game=document.createElement("dialog");
  game.id="night-watch";
  game.setAttribute("aria-labelledby","watch-title");
  game.innerHTML='<canvas class="city" aria-hidden="true"></canvas><header><span>Night Watch <small>Simulation</small></span>'+
    action("exit","Exit shift","ghost")+'</header><section><article class="radio"></article><p role="status" class="notice"></p></section>'+
    '<div class="board"></div>';
  document.body.append(game);
  const art=document.getElementById("friday-art").content;
  const pics=art.querySelectorAll("img");
  for (const [id,img] of [["actor",pics[0]],["city",pics[2]],["courier",art.querySelector("[data-courier]")],["panel",art.querySelector("[data-board]")]])
    game.style.setProperty("--"+id,'url("'+img.src+'")');
  city=D.viaduct(find("canvas"),{ready:()=>state.phase==="away"});
  game.addEventListener("cancel",e=>{e.preventDefault();close();});
  game.addEventListener("click",e=>{
    const b=e.target.closest("button");
    if(b?.dataset.where) act("travel",b.dataset.where);
    else if(b?.dataset.watch) act(b.dataset.watch);
  });
  game.addEventListener("input",e=>{
    if(e.target.dataset.knob) act(e.target.dataset.knob,+e.target.value);
  });
  for(const type of ["keydown","pointerdown","pointerup","touchstart","touchend"]) game.addEventListener(type,e=>e.stopPropagation());
  bindCourier();
}
function open(button) {
  if (!game) mount();
  if (game.open) return;
  caller=button;
  state??=load();
  if (state.phase==="away") store(initial(!state.repeat));
  document.getElementById("cabLoop")?.pause();
  document.body.classList.add("on-watch");
  game.showModal();
  render();
  city.sync();
}
function close() {
  game.close();
  city.sync();
  document.body.classList.remove("on-watch");
  drag=null;
  help=0;
  rewind=forecast=false;
  const launchers=[...document.querySelectorAll('[data-act="night-watch"],[data-route="night-watch"]')];
  for(const b of launchers) b.textContent=label();
  // Focus returns to the control that opened the game. If it was re-rendered meanwhile, use the live one.
  const back=caller?.isConnected?caller:launchers[0];
  back?.focus({preventScroll:true});
}
D.nightWatch={open,label,get active(){return !!game?.open;}};
