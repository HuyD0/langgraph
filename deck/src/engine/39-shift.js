// A guided first shift. All values are illustrative. The longer chapter tour,
// saved answers and lesson order remain independent of this rehearsal. It is the one opening: it replaced
// the platform basics story and the practice ticket, which taught the same 20-to-10-minute change.
const ui=Deck.ui;
const key="deck.shift.v1", stops=["Akihabara station","Engine hall","GitHub · Dispatch","Signal room","Control room","Morning platform"];
let dialog, stage, view, state, fromChapters, idle;
const FLAGS=["short","proposed","checked","reviewed","merged","live","verified"];
const fresh=()=>({at:0,...Object.fromEntries(FLAGS.map(flag=>[flag,false]))});
function restore() {
  let data;
  try { data=JSON.parse(sessionStorage.getItem(key)); } catch {}
  if(!Number.isInteger(data?.at)||data.at<0||data.at>=stops.length) return fresh();
  return {at:data.at,...Object.fromEntries(FLAGS.map(flag=>[flag,!!data[flag]]))};
}
function remember() {
  if (state.at===5) Deck.chapters?.shiftDone();
  try {
    if(state.at===5) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key,JSON.stringify(state));
  } catch {}
}
function button(act,title,cls="") {
  return `<button type="button" data-shift="${act}" class="${cls}">${title}</button>`;
}
const next=title=>button("next",title,"primary");
const primary=(act,title)=>button(act,title,"primary");
const term=key=>`<code>${key}</code>`;
const shared=term("__DECK_ENV_DEV__-shared"), finance=term("__DECK_ENV_DEV__-finance");
// The way out depends on the launch that opened this shift. Read it at each open and each render, never once at load.
const origin=()=>Deck.entry.from==="drill"?Deck.entry.basics||Deck.entry.ticket:null;
const fromMap=()=>origin()==="map"||origin()==="tour";
// The exit names where it goes: the chapter map, Daily Drill, or back to the card it came from
// At the end the exit names the place it returns to. An ordinary finished shift returns to its briefing.
const exitName=()=>{
  const place=fromChapters?"Back to chapter map":fromMap()?"Back to map":null;
  if(state?.at===5) return place||"Back to briefing";
  return place||"Exit shift";
};
function returnToMap() {
  location.href=(location.protocol==="file:"?"index.html":"./")+(origin()==="tour"?"#tour-platform":"#track-platform");
}
const lines=(title,rows,signal="")=>`<div class="evidence"><b>${title}${signal}</b>${rows.map(row=>`<p>${row}</p>`).join("")}</div>`;
const code=(title,rows)=>`<div class="evidence"><b>${title}</b><pre>${rows.join("\n")}</pre></div>`;
// One plain question. A wrong choice gives its clue first, then the answer can be shown.
// `right` is the action of the right choice, so choosing it is what moves the shift on.
function question(ask,right,options,why) {
  const answer=options.find(option=>!option[1])[0];
  return `<p class="ask"><strong>${ask}</strong></p>
    <div class="choices">${options.map(([label,clue],i)=>button(clue?"miss-"+i:right,label,state.answer&&!clue?"primary":"")).join("")}</div>
    ${state.answer?`<p class="clue">Answer: ${answer}. ${why}</p>`:state.clue!=null?`<p class="clue">${options[state.clue][1]}${button("answer","Show the answer","link")}</p>`:""}`;
}
// A pending decision is neutral, including a new decision after a merge.
function signal() {
  if(state.merged) return "unlit";
  if(state.reviewed) return "green";
  return state.clue!=null ? "red" : "unlit";
}
function content() {
  switch(state.at) {
    case 0:
      return ["Why is it still running?",
        "This is a practice shift. You play the team's platform engineer, who helps teams run their tools reliably. A rail team used SQL, a language for working with data, to ask how many trains ran late. A SQL warehouse, the computing power in Azure Databricks that answers such questions, found the answer 15 minutes ago. It is still on.",
        `<p class="report"><span>Trains today <strong>120</strong></span><span>Late arrivals <strong>8</strong></span></p>
        <p class="order"><b>Team request</b>Stop ${shared} after <strong>10 idle minutes</strong> instead of 20. Keep everything else the same.</p>`,
        next("Take the ticket")];
    case 1:
      return ["Try a shorter timer",
        "Try 15 minutes without work after a report. The warehouse sits idle and can still cost money. Auto Stop turns it off after the time you set.",
        `<div class="intervals" role="group" aria-label="Auto Stop timer">
          ${button("long","20 min")}${button("short","10 min")}</div>` + Deck.idle.face() +
          (state.early&&!state.short?'<p class="clue">Compare the timer you chose with the team’s request on the first stop.</p>':""),
        primary("find","Find the setting")];
    case 2:
      if(!state.proposed) return ["Change the timer",
        "Your team keeps its settings in files on GitHub, so others can review each change. This is called infrastructure as code. This file is for __DECK_ENV_DEV__, where changes are tried first. It uses YAML, which pairs each setting with a value.",
        code("warehouses.yml · __DECK_ENV_DEV__",["warehouses:","  shared:","    cluster_size: 2X-Small","    auto_stop_mins: 20","  finance:","    cluster_size: 2X-Small","    auto_stop_mins: 10"])+
        question("Which edit meets the request?","propose",[["Set cluster_size to Small","Size changes how much work the warehouse can do. Look for time instead."],["Set auto_stop_mins to 10",""],["Set auto_stop_mins to 0","Zero disables the timer. How many minutes should it wait?"]],"Keep the size and change only the idle time."),""];
      if(!state.checked) return ["Read what the check says",
        "You ask the team to review your edit. This is called a pull request. First a small program, the config check, reads the file.",
        code("Config check · Failed",["  shared:","    cluster_size: 2X-Small","    auto_stop_min: 10","✗ no code reads auto_stop_min"])+
        question("What do you fix?","fix",[["The spelling of the key",""],["The number of minutes","10 is what the team asked for. Compare the name before the colon with the one you chose."],["Nothing: run the check again","The same file gives the same message. Which word does it name?"]],"The key is auto_stop_mins, with an s. Fix the name and the check passes."),""];
      return ["Ready for review",
        "The name is fixed and the check passes. The live warehouse still uses 20 minutes, because nobody has applied your edit yet.",
        lines("warehouses.yml · Proposed",[term("auto_stop_mins")+"<span>20 → 10 min</span>",term("cluster_size")+"<span>2X-Small</span>"]),
        next("Read the plan")];
    case 3: {
      const safe=state.reviewed, lamp=state.signal;
      const plan=lines(state.merged?"Spacelift run · Unconfirmed":safe?"New plan":"Terraform plan",
        ["<span>~ "+shared+"</span><span>20 → 10 min</span>","<span>"+(safe?finance:"− "+finance)+"</span>"+`<span class="${lamp==="red"?"danger":""}">${safe?"Keep":"− Delete"}</span>`],
        lamp==="unlit"?"":` <span class="signal ${safe?"clear":"warn"}">${safe?"0 deletions":"1 deletion"}</span>`);
      if(state.live) return ["Waiting for a teammate",
        "No. The plan proposes 10 minutes. The warehouse still uses 20 until the change is applied.",plan,primary("apply","Ask a teammate to confirm")];
      if(state.merged) return ["Waiting for a teammate",
        "Your merge started a run: Spacelift starts Terraform again, step by step. Its plan is the same, and it waits for a teammate.",
        plan+question("Has the live timer changed yet?","notyet",[["Yes","Look at the run's status. Did a teammate confirm the change?"],["No",""]],"The plan proposes 10 minutes. The warehouse still uses 20 until the change is applied."),""];
      if(safe) return ["Deletion removed",
        "Your copy of the file had lost its finance warehouse, by mistake, while you fixed the key. Terraform deletes a warehouse that is no longer in the file. You put it back, and a teammate reviewed the new plan.",
        lines("Warehouses in your copy of the file",["First plan<span>shared</span>","Now<span>shared, finance</span>"])+plan+
        "<p class=\"after\">Next, add your change to the team's own copy of the file. This is called a merge.</p>",primary("merge","Merge the change")];
      const hint=state.answer?"Pause for review. The extra deletion would remove the finance warehouse.":state.clue!=null?"The ticket asks for one timer change. What else would this plan do?":"";
      return ["Does the plan match?",
        "Terraform is the tool that changes Databricks to match your team's files. Your team runs it on a website called Spacelift. First it shows what it would change: this preview is the plan. A tilde (~) marks an update. A minus sign (−) marks a removal.",
        `<p class="request"><strong>Request</strong> Set ${shared} to 10 min. Keep everything else.</p>`+plan+
          (hint?'<p class="clue">'+hint+(state.answer?"":button("answer","Show the answer","link"))+"</p>":""),
        button("run","Run as shown")+button("pause","Pause for review")];
    }
    case 4:
      if(state.verified) return ["Timer confirmed",
        "You open the team's workspace, its shared area in Databricks. The timer matches the request, and the finance warehouse is still there. A finished run alone could not tell you that.",
        lines("SQL warehouses",[shared+"<span>Auto Stop · 10 min</span>",finance+"<span>Present</span>"]),
        next("Finish the shift")];
      return ["Check the result",
        "Your teammate confirmed. Terraform applied the change, which means it updated the warehouse. The run says Finished.",
        lines("Spacelift run · Finished",["1 changed, 0 destroyed"])+
        question("Where can you check that the timer is now 10 minutes?","verify",[["The merged file in GitHub","The file shows what you requested. Where can you see the current value?"],["The warehouse in Databricks",""],["The Finished status in Spacelift","Finished tells you the run ended. Which screen shows the actual timer?"]],"The warehouse's own page shows the timer it uses now."),""];
    case 5:
      return ["Shift complete",
        "You caught a deletion nobody asked for, and you checked the new timer yourself.",
        `<p class="order"><b>Next time</b>Propose the edit in GitHub. Read the whole plan. Once a teammate has reviewed it, merge. A teammate confirms the run. Check the result in Databricks.</p>
        <details><summary>See an example pull request note</summary><p>Shorten the idle time on ${shared} from 20 to 10 minutes. The corrected plan updates one warehouse and removes none. After the run, check Auto Stop in Databricks.</p></details>
        <p class="fresh">That was practice, on a practice copy. In chapter 1 you join the team and take your first real ticket. Its file is a fresh one that holds only ${term("shared")}.</p>`,
        primary("training",fromChapters && Deck.current().id!=="mission"?"Back to your place":ui.resumeAt>1?"Resume guided progress":"Go on to chapter 1")+
          button("again","Practise again","link")];
  }
}
function render(changed,action) {
  state.signal=state.at===3 ? signal() : "unlit";
  const [title,explain,info,actions]=content();
  dialog.dataset.stop=String(state.at);
  const route=dialog.querySelector(".route");
  route.innerHTML=stops.map((stop,i)=>`<i class="${i===state.at?"here":i<state.at?"past":""}"></i>`).join("")+
    `<span>${state.at+1} / ${stops.length}</span>`;
  const copy=dialog.querySelector("article");
  copy.innerHTML=`<div class="location">${stops[state.at]} · Simulation</div>
    <h2 tabindex="-1" id="nightHeading">${title}</h2><p>${explain}</p>${info}
    <div class="actions">${actions}</div>`;
  idle=state.at===1?Deck.idle.mount(copy,state.short?10:20,false):null;
  for(const btn of copy.querySelectorAll(".intervals button")) btn.setAttribute("aria-pressed",String((btn.dataset.shift==="short")===!!state.short));
  dialog.querySelector("[data-shift=back]").hidden=state.at===0;
  // The exit names its destination for this launch, so the label is set on every render
  const exit=dialog.querySelector("header [data-shift=exit]");
  exit.textContent=exitName();
  dialog.dataset.signal=state.signal;
  dialog.dataset.part=[state.proposed,state.checked,state.reviewed,state.merged,state.live,state.verified].filter(Boolean).length;
  if(changed) {
    stage?.dispose();
    stage=Deck.world.ok?Deck.nightSet.create(state.at,view):null;
    if(action && action!=="back") stage?.arrive();
    view.hidden=!stage;
    dialog.classList.toggle("text-only",!stage);
    copy.animate([{opacity:0.1,transform:"translateY(9px)"},{opacity:1,transform:"none"}],{duration:310});
  }
  const clue=action==="run"||action==="answer"||/^miss-/.test(action||"")||(action==="find"&&state.early);
  if(clue) Deck.mentor.show(copy.querySelector(".clue"),"clue");
  if(["propose","fix","pause","notyet","verify"].includes(action)) Deck.mentor.show(copy.querySelector("h2 + p"),"pass");
  copy.scrollTop=0;
  const toggle=action==="long"||action==="short";
  const focus=toggle?copy.querySelector('[data-shift="'+action+'"]'):copy.querySelector("h2");
  focus.focus({preventScroll:true});
  if(clue) copy.querySelector(".clue").scrollIntoView({block:"nearest"});
  remember();
}
function leave() {
  dialog.close();
  document.body.classList.remove("in-shift");
  if(ui.cardKind?.()==="mission") ui.refreshCard(Deck.current(),Deck.state.beat); // "Resume your first shift"
  stage?.dispose();
  stage=null;
  idle=null;
}
function act(action) {
  if(!action) return;
  const before=state.at;
  if(/^miss-\d$/.test(action)) {
    state.clue=Number(action.slice(5));
    state.answer=false;
    return render(false,action);
  }
  // a clue belongs to the question it answers: any other move clears it
  if(action!=="answer"&&action!=="run") { state.clue=null;state.answer=false; }
  if(action!=="find") state.early=false;
  switch(action){
    case "exit":
      if(fromChapters) { leave(); return Deck.chapters?.open(); }
      if(fromMap()) { remember();return returnToMap(); }
      return leave();
    // a replay starts the rehearsal again; the chapter's own progress is not touched
    case "again": state=fresh(); break;
    // Find the setting is always there. Too early gives a clue, never the answer.
    case "find":
      if(!state.short){ state.early=true; return render(false,action); }
      state.early=false; ++state.at; break;
    case "training":
      leave();
      if(fromChapters && Deck.current().id!=="mission") return;
      return ui.resumeAt>1?Deck.nav.resume():Deck.nav.next();
    case "back":
      state.at=Math.max(0,before-1);
      if(state.at<=3) state.reviewed=state.merged=state.live=false;
      if(state.at<=2) state.proposed=state.checked=false;
      state.verified=false;
      break;
    case "next": ++state.at;break;
    case "short": case "long": state.short=action==="short";break;
    case "propose": state.proposed=true;break;
    case "fix": state.checked=true;break;
    case "run": state.clue=0;state.answer=false;break;
    case "answer": state.answer=true;break;
    case "pause": state.reviewed=true;break;
    case "merge": state.merged=true;break;
    case "notyet": state.live=true;break;
    case "apply": state.at=4;break;
    case "verify": state.verified=true;break;
    default: return;
  }
  render(before!==state.at,action);
}
function init() {
  dialog=document.createElement("dialog");
  dialog.id="night";
  dialog.setAttribute("aria-labelledby","nightHeading");
  dialog.innerHTML=`<header>${button("back","Back","link")}<div class="route"></div>
    ${button("exit",exitName(),"link")}</header>
    <div class="view" aria-hidden="true"></div>
    <article aria-live="polite"></article>`;
  document.body.append(dialog);
  view=dialog.querySelector(".view");
  for(const type of ["keydown","pointerdown","pointerup","touchstart","touchend"]) dialog.addEventListener(type,e=>e.stopPropagation());
  dialog.addEventListener("cancel",e=>{e.preventDefault();leave();});
  dialog.addEventListener("click",e=>act(e.target.closest("[data-shift]")?.dataset.shift));
  // Only the ticket offers a shortcut. Never let a tap on art confirm a change.
  let press;
  view.addEventListener("pointerdown",e=>{
    press=[e.clientX,e.clientY];
    view.setPointerCapture(e.pointerId);
  });
  view.addEventListener("pointerup",e=>{
    if(!press || Math.hypot(e.clientX-press[0],e.clientY-press[1])>9) return;
    const r=view.getBoundingClientRect(), side=Math.max(r.width,r.height);
    const x=(e.clientX-r.x-r.width/2)/side, y=(e.clientY-r.y-r.height/2)/side;
    if(state.at===0 && Math.abs(x+.13)<.102 && Math.abs(y)<.115) act("next");
    else if((state.at===0||state.at===5) && Math.abs(x-(state.at===0 ? .14 : .03))<.21 && y<.18) stage?.greet();
  });
  view.addEventListener("pointermove",e=>{
    const r=view.getBoundingClientRect();
    stage?.point(2*(e.clientX-r.x)/r.width-1,1-2*(e.clientY-r.y)/r.height);
  });
  for(const type of ["pointerleave","pointerup","pointercancel"]) view.addEventListener(type,()=>stage?.point(0,0));
}
Deck.shift={
  get active(){return !!dialog?.open;},
  // a shift left part way: the mission card offers to go on with it
  begun(){const at=restore().at;return at>0&&at<stops.length-1;},
  open(viaChapters=false){
    // The standalone source export without the Daily Drill art keeps its chapter route.
    if(!document.getElementById("shiftRooms")) return ui.resumeAt>1?Deck.nav.resume():Deck.nav.next();
    fromChapters=viaChapters;
    if(!dialog) init();
    if(dialog.open) return;
    document.getElementById("cabLoop")?.pause();
    state=restore();
    document.body.classList.add("in-shift");
    dialog.showModal();
    render(true);
  },
  frame(dt){
    Deck.mentor.frame(dt);
    idle?.frame(dt);
    stage?.frame(dt,idle?{short:idle.off,rest:true,remaining:idle.remaining}:state);
  }
};
