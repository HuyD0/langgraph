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
  return {phase:"fault", at:"run", repeat, won:repeat, accessRisk:repeat, dial:0, reverse:repeat, attached:null, commit:null, scanned:false, audit:0, synced:false};
}
function restore(raw) {
  if (!raw || !phases.includes(raw.phase) || !places.includes(raw.at) ||
      !Number.isInteger(raw.dial) || raw.dial<0 || raw.dial>10 ||
      ![0,1,2].includes(raw.audit)) return initial();
  const s = {...initial(raw.repeat===true),phase:raw.phase,at:raw.at,dial:raw.dial,
    won:raw.won===true || raw.repeat===true,
    accessRisk:raw.accessRisk===true, reverse:raw.reverse===true, attached:["timer","grant"].includes(raw.attached)?raw.attached:null,
    commit:["timer","grant","name"].includes(raw.commit)?raw.commit:null,
    scanned:raw.scanned===true,audit:raw.audit,synced:raw.synced===true};
  // Older saves counted a visit to Live as proof. Reopen that pairing
  // only for an unfinished incident so the log entries are still available.
  if (s.phase==="partial" && s.attached!==failed(s)) s.scanned=false;
  if (s.commit==="name" && (s.phase!=="braked" || s.accessRisk)) s.commit=null;
  if ((s.phase!=="fault" && !inBudget(s)) ||
      (reached(s,"retry") && !s.scanned) || (s.scanned && !reached(s,"partial")) ||
      (reached(s,"sync") && s.audit!==2) || (s.audit && !reached(s,"drift")) ||
      (s.synced && !reached(s,warm(s)?"rename":"short")) ||
      (s.phase==="short" && !s.synced)) return initial();
  return s;
}
// The same failure status can leave two different survivors. The player must
// attach the unsuccessful operation to the live setting that still needs work.
const failed = s => s.reverse ? "timer" : "grant";
const commitNeeded = s => s.phase === "braked" ? (s.accessRisk ? "grant" : "name") : "timer";
// Discarding a pending run never changes the merged file or the live identity.
function readout(s) {
  const file=reached(s,"restore") ? finalTimer(s) : s.dial;
  let live=10;
  if (reached(s,"test") || (reached(s,"partial") && !s.reverse)) live=s.dial;
  if (reached(s,"drift") && !s.synced) live=0;
  if (reached(s,"rename")) live=finalTimer(s);
  const renamed=!s.accessRisk && reached(s,"rename") && !reached(s,"verify");
  return {file,live,renamed,access:reached(s,"test") || (s.reverse && reached(s,"partial"))};
}
function move(s,op,value) {
  const next=(phase,at="run")=>({...s,phase,at,commit:null});
  // Old saves at "rename" always involve a rename. New shifts can also risk access.
  const inspect=()=>next("rename","live");
  if (s.phase==="away") return op==="replay"?{...initial(!s.repeat),won:true}:s;
  if (op==="travel" && places.includes(value)) {
    return {...s,at:value};
  }
  const {at,phase}=s;
  if (op==="dial" && phase==="fault" && at==="file" && Number.isInteger(value) && value>=0 && value<=10)
    return {...s,dial:value};
  if (op==="push" && phase==="fault" && at==="file" && inBudget(s)) return next("plan");
  if (op==="edit" && phase==="plan" && at==="run") return next("fault","file");
  if (op==="review" && phase==="plan" && at==="run") return next("partial");
  if (phase==="partial") {
    if (s.scanned) return op==="replan" && at==="run" ? next("retry") : s;
    if (at==="run" && ["log-grant","log-timer"].includes(op))
      return {...s,attached:op.slice(4),scanned:false};
    if (at==="live" && op==="match-"+failed(s) && s.attached===failed(s))
      return {...s,scanned:true};
  }
  if (op==="send" && phase==="retry" && at==="run") return next("test","live");
  if (op==="report" && phase==="test" && at==="live") return next("drift");
  if (phase==="drift" && at==="live" && op==="contact-"+(s.repeat?"ops":"night")) return {...s,audit:2};
  if (at==="file" && (phase==="braked" || phase==="short" || (phase==="drift" && s.audit===2)) &&
      (["diff-timer","diff-grant"].includes(op) || (op==="diff-name" && phase==="braked" && !s.accessRisk)))
    return {...s,commit:op.slice(5)};
  if (op==="history") return {...s,commit:null};
  if (op==="revert" && s.commit!==commitNeeded(s)) return s;
  if (op==="replan" && phase==="drift" && at==="run" && s.audit===2) return next("sync");
  if (op==="send" && phase==="sync" && at==="run") return {...(warm(s)?inspect():next("short","live")),synced:true};
  if (op==="discard" && phase==="sync" && at==="run") return next("drift","file");
  if (op==="revert" && at==="file" && (phase==="short" || (phase==="drift" && s.audit===2)))
    return next("undo","file");
  if (op==="merge" && phase==="undo" && at==="file") return next("restore");
  if (op==="send" && phase==="restore" && at==="run") return inspect();
  if (op==="discard" && phase==="rename" && at==="run") return next("braked");
  if (op==="replan" && phase==="braked" && at==="run") return next("rename");
  if (op==="revert" && phase==="braked" && at==="file") return next("repair","file");
  if (op==="merge" && phase==="repair" && at==="file") return next("verify");
  if (op==="report" && phase==="verify" && at==="live") return next("away","live");
  return s;
}

let game, state, caller, city, help=0;
function load() {
  try { return restore(JSON.parse(localStorage.getItem(key))); }
  catch { return initial(); }
}
function label() {
  const s=state||load();
  return (s.phase==="away"?"Replay":s.phase==="fault" && !s.won && s.at==="run" && !s.dial?"Play":"Resume")+" Night Watch";
}
const find = q=>game.querySelector(q);
const action = (op,text,cls="primary")=>'<button type="button" data-watch="'+op+'" class="'+cls+'">'+text+'</button>';
const result = (name,value)=>'<div class="entry"><span>'+name+'</span><strong>'+value+'</strong></div>';
const line = (name,value)=>'<div class="change"><small>'+name+'</small><strong>'+value+'</strong></div>';
const renamedTo = original+"-team";
const courier = '<span class="spirit" aria-hidden="true"></span>';
const choice = (op,text) => action(op,text,"ghost");
const visit = (s,place,text) => s.repeat ? "" : action(place,text);

// One objective, one in-world voice, then help only on request.
function briefing(s) {
  const t=s.dial;
  switch(s.phase) {
    case "fault": return ["01","Hold the last train",
      s.at==="run" ? "The crew needs a report before the last train leaves. Our plan failed, so the warehouse hasn’t changed. What went wrong?" :
      s.at==="live" ? "This is the warehouse the crew uses now. The failed plan left its timer alone." :
      "Auto Stop shuts down an idle warehouse. The crew wants <b>5 to 9 minutes</b>, long enough to stay on through a <b>"+pause(s)+"-minute break</b>.",
      "It stops at the chosen minute. Leave enough time for the crew to return.",
      "In File, set Auto Stop to "+(pause(s)+1)+" minutes. Push the fix."];
    case "plan": return ["01","Check the repair",
      "This plan is a preview. You changed the timer. I also requested access for the crew. Will it stay on through their "+pause(s)+"-minute break?",
      "The crew needs access and a timer longer than the break.","Send it for review with access and a timer of "+(pause(s)+1)+" minutes."];
    case "partial": return ["01","Only part of the repair worked",
      s.scanned ? "I fixed the permission that blocked Terraform. Let’s make sure the next plan covers only the missing work." :
      s.at==="live" && s.attached ? "Live shows what actually changed. Tap the setting that failed to send both records to me." :
      s.attached ? "You marked "+(s.attached==="timer"?"Auto Stop":"crew access")+". Check that operation against the warehouse in Live." :
      "I confirmed the run. It failed while applying changes. Some work already finished. Tap the failed operation in Run.",
      "An apply makes changes. A failure can leave earlier changes in place.",
      "Select "+(s.reverse?"Auto Stop":"Crew access")+" in Run and tap that same row in Live. Return to Run to plan again."];
    case "retry": return ["01","A second run",
      "Check this against what survived. I’ll confirm the fresh plan if it repairs only what’s missing.",
      "An earlier change is already live. Its line should say Keep.",
      "Send the plan. It "+(s.reverse?"sets the timer and keeps access.":"adds access and keeps the timer.")];
    case "test": return ["01","Test the connection",
      "The run finished. Try the departure report as a crew member. That’s how we’ll know they can use the SQL warehouse.",
      "Look at the warehouse itself.","Go to Live and run the crew’s report."];
    case "drift": return ["02","An engine left running",
      s.audit===2 ? "The operator says the test is over. They changed the live timer outside the file. That mismatch is called drift. Cover the crew’s "+pause(s)+"-minute break." :
      (warm(s)?"The report ran on time.":"The crew waited for a restart.")+" The file and warehouse disagree. Who turned off Auto Stop for <b>data-science</b>?",
      s.audit===2?"Reapplying the file restores its timer. Would it cover the break?":"Match the warehouse and the setting in the Live audit log. Shared is a different warehouse.",
      s.audit===2?(warm(s)?"Go to Run and plan from the file.":"Open the timer change in File and revert it to 10 minutes."):"Open Live and contact "+(s.repeat?"Ops":"Night crew")+"."];
    case "sync": return ["02","The file says "+t+" minutes",
      "This plan would turn Auto Stop back on at "+t+" minutes. The crew takes a "+pause(s)+"-minute break. I’ll confirm if you send it.",
      "Discard only cancels this waiting run. You can still change the file.",
      "Send me the plan to see the effect, or discard it and revert the timer in File."];
    case "short": return ["02","Another cold start",
      "The file and warehouse agree. It stopped "+(t===pause(s)?"just as the crew returned.":"before the crew came back.")+" They had to wait again. Restore <b>10 minutes</b> for their next break.",
      "The change has finished. There’s no waiting run to discard.","Visit File. Open the timer change and request a revert."];
    case "undo": return ["02","A request to undo",
      "Revert opened a new pull request for review. The crew agreed to 10 minutes for this shift. The request restores that value in the file. The live warehouse hasn’t changed.",
      "The request still needs review.","Send it to Nao for review and merge. Then inspect the fresh plan."];
    case "restore": return ["02","Review the new plan",
      "I reviewed and merged the file. Spacelift started a new run. Check the live value against the proposed 10 minutes before I confirm.",
      "The new plan should change only the timer.","Send the timer plan to Nao. She confirms it, then Terraform applies it."];
    case "rename": {
      const story=s.at==="live" ? "Live shows the warehouse the crew needs for its report. Check the team’s edit before I confirm the run." :
        s.at==="file" ? "Here, Terraform uses the entry name to identify a warehouse. We changed it without telling Terraform it’s the same one." :
        "Run shows what would happen if I confirmed this plan. Would the crew keep its original warehouse?";
      return ["03",s.at==="live"?"One last change":s.at==="file"?"What changed?":"Check the plan",
        s.accessRisk ? "The last train needs a report from the original warehouse. Can the crew still run it if I confirm this change?" : story,
        "Compare the warehouse name and crew access in Live with the actions in Run.",
        "Discard the run. In File, revert the "+(s.accessRisk?"removal of crew access.":"change to the entry name.")];
    }
    case "braked": return ["03",s.at==="file"?(s.commit?"Preview the revert":"Repair the file"):"Run discarded",
      s.at==="file" ? (s.commit ? "A revert is a new edit that undoes an earlier one. Check what it would restore before asking for review." :
      "The next run reads the same file. Open the edit that put the crew’s report at risk.") :
      "That stopped one run. The crew is safe for now, but the saved file still asks for "+(s.accessRisk?"access to be removed.":"the new name."),
      "Keep the crew’s timer and protect its report.",
      "Open the "+(s.accessRisk?"access change":"rename")+" in File. Request a revert and send it for review."];
    case "repair": return ["03","Keep the original",
      "Your request restores "+(s.accessRisk?"crew access":"the original name")+" in the file. I’ll review it before merging. Live hasn’t changed.",
      "Only the request is open.","Send the request for review in File."];
    case "verify": return ["04","One last dispatch",
      "I merged your fix. Check the fresh plan. Can the crew run its report on the original warehouse?",
      "A clean plan doesn’t prove that the crew can use it.","Open Live and run the report as the crew."];
    case "away": return ["04","The line is clear",
      "The crew got the report from the original warehouse. Your "+finalTimer(s)+"-minute timer covers their "+pause(s)+"-minute break.","",""];
  }
}

function dial(s) {
  const options=[5,6,7,8,9].map(n=>'<button type="button" data-watch="set-'+n+'" aria-pressed="'+(n===s.dial)+'">'+n+'</button>');
  return result("Auto Stop",s.dial+" min")+'<div class="dial" role="group" aria-label="Idle minutes">'+options.join("")+'</div>';
}
const row=(op,name,value)=>action(op,result(name,value),"record");
function history(s) {
  const final=s.phase==="braked", restored=final && !warm(s);
  const changes={
    name:["Entry name",original,renamedTo],
    timer:["Auto Stop",minutes(restored?s.dial:10),minutes(restored?10:s.dial)],
    grant:final && s.accessRisk ? ["Crew access","Granted","Removed"] : ["Crew access","Missing","Granted"]
  };
  if (!s.commit) {
    const entries = final && !s.accessRisk ? ["name","grant","timer"] : ["grant","timer"];
    if (s.repeat) entries.reverse();
    return ["GitHub · Recent edits",entries.map(k=>row("diff-"+k,changes[k][0],changes[k][2])).join(""),""];
  }
  const [field,old,current]=changes[s.commit];
  return ["Revert · "+field,result("Saved",current)+result("Proposed",old),
    choice("history","Back")+choice("revert","Request revert")];
}
function fileStation(s,m) {
  if(s.phase==="fault") return ["warehouses.yml · Draft",dial(s),action("push","Push fix")];
  if(s.phase==="rename") return ["GitHub · Saved edit",s.accessRisk ? result("Crew access","Granted → Removed")+result("Warehouse",original) :
    result("Before",original)+result("After",renamedTo),visit(s,"run","View the plan in Run")];
  if(s.phase==="plan") return ["GitHub · Pull request",line("Draft · Auto Stop",minutes(m.file)),action("run","Inspect plan")];
  if(s.phase==="braked" || s.phase==="short" || (s.phase==="drift" && s.audit===2)) return history(s);
  if(s.phase==="repair" || s.phase==="undo") return ["GitHub · Pull request",line("Proposed file",s.phase==="repair"?(s.accessRisk?"Restore access":original):"Auto Stop · 10 min"),action("merge",courier+"Send fix to Nao")];
  return ["warehouses.yml · __DECK_BRANCH__",line("Entry",m.renamed?"data-science-team":"data-science")+result("auto_stop_mins",m.file),
    "These are the settings in the file."];
}
function runStation(s,m) {
  const t=s.dial, send=action("send",courier+"Ask Nao to confirm");
  switch(s.phase) {
    case "fault": return ["Spacelift · Run log",result("Plan failed","Timer was 0")+result("File rule","1–120 min")+result("Apply","Never started"),visit(s,"file","Open File to fix the timer")];
    case "plan": return ["Terraform · Preview",result("Auto Stop","10 → "+t+" min")+result("Crew access","Add"),action("edit","Edit","ghost")+choice("review",courier+"Send for review")];
    case "partial": {
      if (s.scanned) return ["Spacelift · Last run failed",result("Still to do",s.reverse?"Set Auto Stop":"Grant crew access"),action("replan","Make a fresh plan")];
      const timer=row("log-timer","Auto Stop",s.reverse?"Denied":t+" min set");
      const grant=row("log-grant","Crew access",s.reverse?"Granted":"Denied");
      return ["Spacelift · Apply failed",timer+grant,s.attached?visit(s,"live","Check the reading in Live"):""];
    }
    case "retry": return ["Terraform · Fresh plan",result("Auto Stop",s.reverse?"10 → "+t+" min":"Keep "+t+" min")+result("Crew access",s.reverse?"Keep":"Add"),send];
    case "test": return ["Apply finished",line("Crew access","Granted"),visit(s,"live","Test in Live")];
    case "drift": return ["Drift detected",result("File",t+" min")+result("Live","Off"),s.audit===2?action("replan","Plan from file"):"Find the change in Live’s audit log."];
    case "sync": return ["Terraform · Waiting",line("Auto Stop","Off → "+t+" min"),choice("discard","Discard run")+choice("send",courier+"Ask Nao to confirm")];
    case "short": return ["Apply finished",line("Live matches file",t+" min"),"The change already ran. Revert it in File."];
    case "undo": case "repair": return ["GitHub · Review pending",line("Proposed change",s.phase==="undo"?"10 min":"data-science"),"The request is open in File."];
    case "restore": return ["Terraform · Waiting",result("Auto Stop",minutes(m.live)+" → 10 min")+result("Crew access","Keep"),send];
    case "rename": return ["Spacelift · Waiting for confirmation",
      s.accessRisk ? result("Warehouse",original)+result("Remove","Crew access") :
        result("Delete",original)+result("Create",renamedTo),
      choice("discard","Discard run")+choice("confirm",courier+"Ask Nao to confirm")];
    case "braked": return ["Spacelift · Nothing applied",result("File",s.accessRisk?"Access removed":renamedTo)+result("Live",s.accessRisk?"Access granted":original),
      choice("file","Inspect file history")+choice("replan","Plan again")];
    case "verify": return ["Fresh plan",result("Terraform","No changes")+result("Warehouse",original),visit(s,"live","Verify in Live")];
  }
}
function liveStation(s,m) {
  if(s.phase==="rename" || s.phase==="verify" || s.phase==="braked")
    return ["Azure Databricks · SQL warehouse",result("Warehouse",original)+result("Crew access","Granted"),
      s.phase==="verify" ? action("report","Run report as crew") : visit(s,"file",s.phase==="braked"?"Inspect file history":"Open File to see the edit")];
  if(s.phase==="partial" && s.scanned) return ["Databricks · "+original,
    result("Auto Stop",minutes(m.live))+result("Crew access",m.access?"Granted":"Missing"),visit(s,"run","Check repairs in Run")];
  if(s.phase==="partial") return ["Databricks · "+original,
    row("match-timer","Auto Stop",minutes(m.live))+row("match-grant","Crew access",m.access?"Granted":"Missing"),
    s.attached ? "Run · "+(s.attached==="timer"?"Auto Stop":"Crew access")+" · "+(s.attached===failed(s)?"Denied":"Succeeded") : visit(s,"run","Open the failed run")];
  if(s.phase==="drift") {
    const changed=s.repeat?"Ops":"Night crew";
    const event=(who,id)=>row(who==="Ops"?"contact-ops":"contact-night",who,id+" · Off");
    return ["Databricks · Auto Stop audit",event("Night crew",changed==="Night crew"?"data-science":"shared")+
      event("Ops",changed==="Ops"?"data-science":"shared"),s.audit===2?visit(s,warm(s)?"run":"file",warm(s)?"Compare settings in Run":"Inspect the saved timer"):"Tap an operator to call."];
  }
  if(s.phase==="short") return ["Crew report · Break",result("Idle time",pause(s)+" min")+result("Restart wait","Yes"),visit(s,"file","Inspect file history")];
  const test=s.phase==="test";
  return ["Databricks · SQL warehouse",'<code>'+original+'</code>'+result("Auto Stop",minutes(m.live))+result("Crew access",m.access?"Granted":"Missing"),
    test?action("report","Run crew report"):"Live settings in this simulation."];
}

function board(s) {
  const m=readout(s);
  const [tag,display,command]=({file:fileStation,run:runStation,live:liveStation})[s.at](s,m);
  const status={fault:"Failed",plan:"Preview",partial:"Failed",retry:"Proposed",test:"Finished",drift:"Drift",sync:"Proposed",
    short:"Finished",undo:"Review",restore:"Proposed",rename:"Proposed",braked:"Discarded",repair:"Review",verify:"New plan"};
  const values=[["fault","plan"].includes(s.phase)?"Draft":"Team copy",status[s.phase],"In use"];
  return '<div class="circuit" role="group" aria-label="Inspect a record">'+
    places.map((p,i)=>'<button type="button" class="port" data-where="'+p+'" aria-pressed="'+(s.at===p)+'">'+
      '<span>'+["File","Run","Live"][i]+'</span><b>'+values[i]+'</b></button>').join("")+'</div>'+
    '<div class="instrument" aria-live="polite"><div class="legend">'+tag+'</div><div class="readings">'+display+'</div>'+
    '<div class="commands">'+command+'</div></div>';
}

function render(focus) {
  const s=state, end=s.phase==="away";
  const [number,title,story]=briefing(s);
  game.dataset.scene=s.phase;
  const radio=find(".radio");
  radio.innerHTML='<h2 tabindex="-1" id="watch-title">'+title+'</h2>'+
    '<div class="crew-line"><div class="operator"><span class="portrait" aria-hidden="true"></span>'+
    '<div><small>Akihabara · '+(end?"Handoff":number+" / 04")+'</small><strong>Nao · Shift lead</strong></div>'+
    (end?"":action("help","Clue","ghost"))+'</div>'+
    '<p>'+story+'</p></div>'+
    (end?'<p class="outcome">'+(warm(s)?"Your first timer kept the warehouse running. No one had to wait.":s.synced?"Two restarts before the repair. Matching the file still left the crew waiting.":"One restart. You changed the file in time to avoid a second wait.")+'</p>'+
      // The way out is the primary: back to the chapter map. Replay is the secondary, named as a replay
      '<div class="commands">'+action("exit",!D.chapters?.enabled()?"Leave":fromMap()?"Back to chapter map":caller?.closest?.("#card.k-mission")?"Back to the platform":"Back to your chapter","primary")+action("replay","Replay the shift","ghost")+'</div>':'');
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
  if (op==="confirm" && state.phase==="rename")
    return notice(state.accessRisk?"I held the run. The crew would lose access.":"I held the run. Creating a new warehouse won’t protect the original one from deletion.");
  if (op==="revert" && state.commit!==commitNeeded(state))
    return notice(state.commit==="grant"?"That would remove crew access. I held the request.":"That changes the timer and leaves the risky edit in place.");
  if (op.startsWith("contact-") && op!=="contact-"+(state.repeat?"ops":"night"))
    return notice("“I changed shared. Which warehouse does the crew use?”");
  if (op.startsWith("match-")) {
    if (!state.attached) return notice("Nao needs the failed operation from the run log with this reading.");
    if (state.attached!==op.slice(6)) return notice("These records describe different settings. The repair is on hold.");
    if (state.attached!==failed(state)) return notice("That change already worked. Repeating it won’t repair the failed operation.");
  }
  if (places.includes(op)) {v=op;op="travel";}
  if (op==="push" && !inBudget(state)) {
    return notice(state.dial===0?"Planning failed again. This file needs at least 1 minute. Live is unchanged.":
      "This file passes the rule. I’ve held it for review. The crew asked for 5 to 9 minutes. Live is unchanged.");
  }
  if (op.startsWith("set-")) {v=Number(op.slice(4));op="dial";}
  const next=move(state,op,v);
  if (next===state) return;
  const before=state;
  store(next);
  help=0;
  render(op==="travel"?'[data-where="'+next.at+'"]':op==="dial"?'[data-watch="set-'+v+'"]':null);
  if (op==="replan" && before.phase==="braked")
    notice((before.accessRisk?"The access removal":"The deletion")+" is back. This run read the same saved file.");
  if (next.phase!==before.phase) find(".radio").animate([{opacity:.45,translate:"0 7px"},{opacity:1,translate:"0 0"}],300);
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
  for(const type of ["keydown","pointerdown","pointerup","touchstart","touchend"]) game.addEventListener(type,e=>e.stopPropagation());
}
function open(button) {
  if (!game) mount();
  if (game.open) return;
  caller=button;
  state??=load();
  if (state.phase==="away") store(move(state,"replay"));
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
  help=0;
  D.chapters?.refresh("night-watch");
  // Focus returns to the control that opened the game. If it was re-rendered meanwhile, use the live one.
  const back=caller?.isConnected?caller:document.querySelector('[data-act="night-watch"],[data-route="night-watch"]');
  back?.focus({preventScroll:true});
}
D.nightWatch={open,label,
  get cleared(){const s=state||load(); return s.phase==="away" || s.won;},
  get active(){return !!game?.open;}};
