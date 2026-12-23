// A guided first shift. All values are illustrative. The longer chapter tour,
// saved answers and lesson order remain independent of this rehearsal.
const ui=Deck.ui;
const key="deck.shift.v1", stops=["Akihabara station","Engine hall","GitHub · Dispatch","Signal room","Control room","Morning platform"];
let dialog, stage, view, state;
function restore() {
  let data;
  try { data=JSON.parse(sessionStorage.getItem(key)); } catch {}
  if(!Number.isInteger(data?.at)||data.at<0||data.at>=stops.length) return {at:0,short:false,proposed:false,reviewed:false,merged:false,verified:false};
  return {at:data.at,short:!!data.short,proposed:!!data.proposed,reviewed:!!data.reviewed,merged:!!data.merged,verified:!!data.verified};
}
function remember() {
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
function content() {
  switch(state.at) {
    case 0:
      return ["Why is it still running?",
        "A SQL warehouse answers questions about data in Azure Databricks. It stays on for 20 minutes after the last report, even when it has no work.",
        `<p class="order"><b>Team request</b>Stop ${shared} after <strong>10 idle minutes</strong> instead of 20. Keep everything else the same.</p>`,
        next("Take the ticket")];
    case 1:
      return ["Try a shorter timer",
        "Auto Stop turns off an idle warehouse. Compare the two timers 15 minutes after the last report.",
        `<div class="intervals" role="group" aria-label="Auto Stop timer">
          ${button("long","20 min")}${button("short","10 min")}</div>
          <p class="reading" role="status">${state.short?"<strong>Stopped 5 minutes ago</strong>You saved 5 idle minutes so far. The next report may wait for a restart.":"<strong>Still running</strong>There are 5 minutes left on the timer. Choose 10 min to see what changes."}</p>`,
        state.short?next("Find the setting"):""];
    case 2:
      return [state.proposed?"Ready for review":"Change the timer",
        state.proposed?"A pull request asks the team to review your edit in GitHub. The live warehouse still uses 20 minutes.":
          "Managing computers with settings files is called infrastructure as code. In GitHub, edit only the idle timer for "+shared+".",
        `<div class="evidence"><b>warehouses.yml · ${state.proposed?"Proposed":"Current"}</b>
          <p><span>${term("auto_stop_mins")}<small>Idle minutes before shutoff</small></span><span>${state.proposed?"20 → 10 min":"20 min"}</span></p><p>${term("cluster_size")}<span>2X-Small</span></p></div>`,
        state.proposed?next("Read the plan"):primary("propose","Propose 10 minutes")];
    case 3: {
      const safe=state.reviewed;
      const hint=state.answer?"Pause for review. The extra deletion would remove the finance warehouse.":state.clue?"The ticket asks for one timer change. What else would this plan do?":"";
      return [state.merged?"Waiting for a teammate":safe?"Deletion removed":"Does the plan match?",
        state.merged?"Your merge started a new run. Its plan is the same, and nothing changes until a teammate confirms it.":
        safe?"The finance entry had been dropped from the file by mistake. It is back, so the new plan changes only the timer.":
          "Spacelift runs Terraform to preview the change. This preview is the plan.",
        `${safe?"":'<p class="request"><strong>Request</strong> Set '+shared+' to 10 min. Keep everything else.</p>'}
          <div class="evidence"><b>${state.merged?"Spacelift run · Unconfirmed":safe?"New plan":"Terraform plan"} <span class="signal ${safe?"clear":"warn"}">${safe?"0 deletions":"1 deletion"}</span></b>
          <p>${shared}<span>20 → 10 min</span></p><p class="${safe?"":"danger"}">${finance}<span>${safe?"Keep":"− Delete"}</span></p></div>
          ${hint?'<p class="clue">'+hint+(state.answer?"":button("answer","Show the answer","link"))+"</p>":""}`,
        state.merged?primary("apply","Ask a teammate to confirm"):safe?primary("merge","Merge the change"):button("run","Run as shown")+button("pause","Pause for review")];
    }
    case 4:
      return [state.verified?"Timer confirmed":"Check the result",
        state.verified?"In Azure Databricks, the timer matches the request and the finance warehouse is still there.":
          "Your teammate confirmed, and the run finished. Open Azure Databricks to check whether the warehouse now stops after 10 idle minutes.",
        state.verified?`<div class="evidence"><b>SQL warehouses</b><p>${shared}<span>Auto Stop · 10 min</span></p><p>${finance}<span>Present</span></p></div>`:
          '<div class="evidence"><b>Spacelift run · Finished</b><p>1 changed, 0 destroyed</p></div>',
        state.verified?next("Finish the shift"):primary("verify","Open SQL warehouses")];
    case 5:
      return ["Shift complete",
        "You caught an extra deletion and verified the new timer. The warehouse will stop after 10 idle minutes instead of 20.",
        '<p class="order"><b>Next time</b>Propose the edit in GitHub. Read the whole plan. Merge, and a teammate confirms the run. Check the result in Databricks.</p>',
        primary("training",ui.resumeAt>1?"Resume full training":"Start full training")+button("exit","Done","link")];
  }
}
function render(changed,action) {
  const [title,explain,info,actions]=content();
  dialog.dataset.stop=String(state.at);
  const route=dialog.querySelector(".route");
  route.innerHTML=stops.map((stop,i)=>`<i class="${i===state.at?"here":i<state.at?"past":""}"></i>`).join("")+
    `<span>${state.at+1} / ${stops.length}</span>`;
  const copy=dialog.querySelector("article");
  copy.innerHTML=`<div class="location">${stops[state.at]} · Simulation</div>
    <h2 tabindex="-1" id="nightHeading">${title}</h2><p>${explain}</p>${info}
    <div class="actions">${actions}</div>`;
  for(const btn of copy.querySelectorAll(".intervals button")) btn.setAttribute("aria-pressed",String((btn.dataset.shift==="short")===!!state.short));
  dialog.querySelector("[data-shift=back]").hidden=state.at===0;
  dialog.querySelector("header [data-shift=exit]").hidden=state.at===5;
  if(changed) {
    stage?.dispose();
    stage=Deck.world.ok?Deck.nightSet.create(state.at,view):null;
    if(action && action!=="back") stage?.arrive();
    view.hidden=!stage;
    dialog.classList.toggle("text-only",!stage);
    copy.animate([{opacity:0.1,transform:"translateY(9px)"},{opacity:1,transform:"none"}],{duration:310});
  }
  if(action==="run"||action==="answer") Deck.mentor.show(copy.querySelector(".clue"),"clue");
  if(action==="pause"||action==="verify") Deck.mentor.show(copy.querySelector("h2 + p"),"pass");
  copy.scrollTop=0;
  const toggle=action==="long"||action==="short";
  const focus=toggle?copy.querySelector('[data-shift="'+action+'"]'):copy.querySelector("h2");
  focus.focus({preventScroll:true});
  if(action==="run"||action==="answer") copy.querySelector(".clue").scrollIntoView({block:"nearest"});
  remember();
}
function leave() {
  dialog.close();
  document.body.classList.remove("in-shift");
  stage?.dispose();
  stage=null;
}
function act(action) {
  const before=state.at;
  switch(action){
    case "exit": return leave();
    case "training": leave();return ui.resumeAt>1?Deck.nav.resume():Deck.nav.next();
    case "back":
      state.at=Math.max(0,before-1);
      state.clue=state.answer=false;
      if(state.at<=3) state.reviewed=state.merged=false;
      if(state.at<=2) state.proposed=false;
      state.verified=false;
      break;
    case "next": ++state.at;break;
    case "short": case "long": state.short=action==="short";break;
    case "propose": state.proposed=true;break;
    case "run": state.clue=true;break;
    case "answer": state.answer=true;break;
    case "pause": state.reviewed=true;state.clue=state.answer=false;break;
    case "merge": state.merged=true;break;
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
    ${button("exit","Exit shift","link")}</header>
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
  open(){
    // The standalone source export without the Daily Drill art keeps its chapter route.
    if(!document.getElementById("shiftRooms")) return ui.resumeAt>1?Deck.nav.resume():Deck.nav.next();
    if(!dialog) init();
    if(dialog.open) return;
    state=restore();
    document.body.classList.add("in-shift");
    dialog.showModal();
    render(true);
  },
  frame(dt){Deck.mentor.frame(dt);stage?.frame(dt,state);}
};
