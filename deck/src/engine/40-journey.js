// Keep the station story on screen during the full course. The existing
// lesson clock still drives each file, plan, button, answer and cost counter.
// Only the camera and the explanatory layer change when the art is present.
const D=Deck, byId=id=>document.getElementById(id);
const route=[
  [2,"github","GitHub","The files describe what you want.","Add a warehouse entry to the team’s file. Describing what you need in files is called infrastructure as code."],
  [4,"spacelift","Spacelift","Terraform plans the change.","Terraform shows what would change. A teammate checks that plan before anyone applies it."],
  [1,"databricks","Databricks","Your warehouse runs here.","After a teammate confirms the plan, Terraform creates the warehouse in Azure Databricks. Open SQL Warehouses to check it."]
];
// Rows follow the lesson steps, including the title at the start of a chapter.
// A change of panel can change the name without moving the camera.
const station=[0,"Akihabara station"], warehouse=[1,"Azure Databricks"],
  github=[2,"GitHub"], config=[2,"GitHub · __DECK_REPO_CONFIG_TITLE__"],
  runbook=[2,"GitHub · __DECK_REPO_RUNBOOK_TITLE__"], moduleRepo=[2,"GitHub · __DECK_REPO_MODULE_TITLE__"],
  local=[2,"Your computer"], run=[4,"Spacelift"], platform=[5,"Platform"];
const creationStage=p=>p<.16 ? 0 : p<=.42 ? 1 : 2;
const places={
  path:[github,station,run,config,config,github,runbook,local,moduleRepo,config,config,run,run,run,
    [1,"Azure Databricks",({p})=>creationStage(p)===2?"running":"rest"],[2,"Terraform’s record"]],
  trouble:[[3,"Signal room","unlit"]],
  failed:[[3,"Signal room","red"],config],
  manual:[warehouse,[3,"Spacelift",({find})=>find==="done"?"green":"unlit"]],
  undo:[[1,"Azure Databricks","rest"],config,[4,({p})=>p>.72?"Azure Databricks":"Spacelift"]],
  rename:[station,[3,"Signal room",({moved})=>moved?"unlit":"red"],config,platform],
  ticket:[station,config,local,config,run,run,run,warehouse,platform],
  end:[platform],
  job:[warehouse,config,github,[4,"Terraform Registry"],[1,"Terraform Registry","rest"],
    moduleRepo,local,moduleRepo,runbook,[2,"Module registry"],[0,"GitHub · __DECK_REPO_RUNBOOK_TITLE__"],run,run,config,warehouse],
  merge:[[0,"GitHub · __DECK_REPO_RUNBOOK_TITLE__"],run,[3,"Signal room","unlit"]],
  deep:[run,run,warehouse,run,warehouse,[2,"Terraform provider"],[2,"Terraform provider"],run]
};
function setting(id,at,state) {
  const [room,name,light]=places[id]?.[at]||run;
  return {room,name:typeof name==="function"?name(state):name,light:typeof light==="function"?light(state):light};
}
const hints={
  "path.11":["Admin stack","admin"],
  "rename.1":["Safe renames","tag"]
};
let key="",panel,shot,place,cost,desk,example;
// Keep the proposed setting and the actual timer side by side.
// Follow the scene's rows and run state. Do not advance on a separate timer.
const creation=[
  {caption:"Waiting for a teammate to confirm", values:["Waiting","Apply","Start"], active:0},
  {caption:"Terraform is creating the warehouse", values:["Confirmed","Applying","Start"], active:1},
  {caption:"2X-Small · stops after 10 idle minutes", values:["Confirmed","Applied","Running"], active:2}
];
// Before the push both the invalid entry and its correction have no new plan.
const retry=[
  {values:["—","10 min"], active:1},
  {values:["Checking","10 min"], active:0},
  {values:["5 min","10 min"], active:0}
];
const restore={
  Unconfirmed:{values:["5 → 10 min","Waiting","5 min"], active:1},
  Applying:{values:["5 → 10 min","Applying","Updating"], active:1},
  Finished:{values:["5 → 10 min","Finished","10 min"], active:2}
};
function evidence(id, beat, p, objects) {
  if(id==="path" && beat===14) return creation[creationStage(p)];
  if(id==="failed" && beat===1) return retry[Math.max(0,objects.retryRows-1)];
  if(id==="undo" && beat===2) return restore[objects.restoreState];
}
function evidencePanel(labels) {
  const line=document.createElement("div");
  line.className="run-evidence";
  line.setAttribute("role","group");
  line.setAttribute("aria-label",labels ? "Auto Stop" : "Warehouse creation");
  const cells=labels ? labels.map(label=>'<small>'+label+'</small>') : creation[0].values.map(()=>'<i aria-hidden="true"></i>');
  line.innerHTML=cells.map(cell=>'<div>'+cell+'<b></b></div>').join("");
  return line;
}
function updateEvidence(line, stage) {
  if(!stage || line.stage===stage) return;
  line.stage=stage;
  const {caption,values,active}=stage;
  const status=panel.querySelector(".warehouse-state > span");
  if(status && status.textContent!==caption) status.textContent=caption;
  for(const [i,value] of values.entries()) {
    const cell=line.children[i], field=cell.lastElementChild;
    const phase=i===active ? "now" : i<active ? "past" : "";
    if(field.textContent===value && cell.className===phase) continue;
    if(field.textContent && field.textContent!==value && !D.state.still && !D.state.paused)
      field.animate([{opacity:.45,transform:"translateY(5px)"},{opacity:1,transform:"none"}],260);
    field.textContent=value;
    cell.className=phase;
  }
}
function defaultExample() {
  // Read the actual assignment, leaving only its fallback blank until the
  // learner has answered. Break after the opening parenthesis on phones.
  const file=D.screens.editor({source:"service-config",range:[35,35],tree:false,foot:null,above:false});
  const line=file.lines.find(row=>row.no===35)?.t.trim();
  const parts=line?.match(/^(.*?=\s*try\()([^,]+,\s*)(\d+)(\).*)$/);
  if(!parts) return null;
  const block=document.createElement("div");
  block.className="default-example";
  block.dataset.fallback=parts[3];
  block.innerHTML='<p>If the file leaves out the limit, Terraform uses the default.</p><code></code><code><span></span><b></b><span></span></code>';
  const [title,args]=block.querySelectorAll("code");
  title.textContent=parts[1].replace(/ +/g," ");
  args.firstChild.textContent=parts[2];
  args.lastChild.textContent=parts[4];
  byId("choice").before(block);
  return block;
}
function change(set){
  if(set===place) return;
  shot?.dispose();
  shot=D.nightSet.create(set,null);
  if(place!=null) shot.arrive();
  place=set;
}
function reset(keepScene=false) {
  if(!keepScene){ shot?.dispose(); shot=place=null; }
  example?.remove();
  example=desk=null;
  byId("objective")?.querySelector(".place-name")?.remove();
  byId("b-tools")?.setAttribute("aria-expanded","false");
  panel?.remove();
  panel=cost=null;
  document.body.classList.remove("station-lesson","station-route","station-facts","at-desk","at-order","at-file","choosing");
  key="";
}
function mount(id,beat,at,look,isRoute,settingNow) {
  const body=document.body;
  byId("mid").scrollTop=0;
  body.classList.add("station-lesson");
  // The heading names the task, and the small line names the place.
  const objective=byId("objective");
  const room=settingNow.room;
  if(!look && !objective.hidden){
    const name=document.createElement("span");
    name.className="place-name";
    name.textContent=settingNow.name;
    objective.append(name);
  }
  panel=document.createElement("div");
  panel.id="journey";
  byId("mid").append(panel);
  if(!look && (isRoute || (id==="path" && at===4))){
    desk=D.desk.open(panel,at===4,route);
    return;
  }
  if(look) {
    body.classList.add("station-route");
    const item=route.find(([,zone])=>look===zone)||route[0];
    change(item[0]);
    panel.innerHTML='<div class="stop-detail"><h2>'+item[2]+'</h2><p>'+item[3]+' '+item[4]+'</p></div>';
    return;
  }
  change(room);
  if(id==="job" && at===10) example=defaultExample();
  if(id==="job"&&at===1) {
    body.classList.add("station-facts");
    panel.innerHTML=`<div class="compare-keys">
      <div><b>In the team file</b><b>Read by the code</b></div>
      <div><code>cluster_size</code><span>Yes</span></div>
      <div><code>auto_stop_mins</code><span>Yes</span></div>
      <div><code>max_clusters</code><span>Missing</span></div>
    </div>`;
  }
  if(id==="path"&&at===14) {
    body.classList.add("station-facts");
    panel.innerHTML=`<div class="warehouse-state"><b>__DECK_ENV_DEV__-data-science</b><span></span></div>`;
    panel.firstChild.append(evidencePanel());
  }
  if((id==="failed" && at===1) || (id==="undo" && at===2)) {
    panel.className="recovery";
    if(id==="failed") panel.classList.add("retry");
    panel.append(evidencePanel(id==="failed" ? ["New plan","Live timer"] : ["Plan","Run","Live timer"]));
  }
  if(id==="rename" && at===3) {
    const receipt=document.createElement("p");
    receipt.className="week-result";
    receipt.setAttribute("role","status");
    panel.append(receipt);
  }
  if((id==="path"&&at===14)||id==="manual") {
    cost=document.createElement("span");
    cost.className="station-cost";
    panel.append(cost);
  }
  // The two other explanations are already on the clickable product rows.
  const hint=hints[id+"."+at];
  if(hint) {
    const [name,k]=hint, button=document.createElement("button");
    button.className="station-term has-x";
    button.type="button";
    button.textContent="⊕  "+name;
    button.onclick=()=>D.ui.peek(name,beat.explore[k],{el:button});
    panel.append(button);
  }
}
function frame(dt) {
  const sc=D.current(),at=D.state.beat,beat=sc?.beats[at],look=D.look.on();
  if(!beat||beat.card||sc.id==="mission"||!byId("shiftRooms")||!byId("shiftGuide")){
    if(key) reset();
    return false;
  }
  const here=setting(sc.id,at,{p:D.state.p,moved:D.didIt()!==null,find:beat.find&&D.find.phase()});
  const next=sc.id+"."+at+"."+(look||"");
  const isRoute=sc.id==="path"&&at===1;
  if(next!==key) {
    reset(true);
    key=next;
    mount(sc.id,beat,at,look,isRoute,here);
    D.ui.placeQuestion?.(); // (30-ui.js, D187) the step's phone layout is whole now: a question drawn before it takes its places and its room
  }
  const body=document.body;
  const label=byId("objective").querySelector(".place-name");
  if(label && label.textContent!==here.name) label.textContent=here.name;
  const find=beat.find && D.find.frame(beat);
  body.classList.toggle("choosing",!!D.waiting() || !!(find && find!=="done"));
  if(desk) change(desk());
  if(example) {
    const blank=example.querySelector("b");
    const text=D.state.picks["job.10"]==null ? "?" : example.dataset.fallback;
    if(blank.textContent!==text) blank.textContent=text;
  }
  const w=innerWidth,h=innerHeight,phone=w<=760;
  if(desk || look) {
    const editing=desk && at===4;
    const span=phone ? Math.max(w,h*.68) : Math.max(w*.77,h);
    const x=phone?w*.50:w*.694;
    const preview=look||body.classList.contains("peeking");
    const y=phone ? (preview?.339:editing?.208:.312)*h : h*.48;
    shot.frame(dt,{proposed:editing && !!D.didIt(),focus:editing?1:0},
      {x:x-span/2,y:y-span/2,width:span,height:span});
    return true;
  }
  // Leave the bottom of the phone for the evidence and one action.
  const centre=phone?h*.205:h*(body.classList.contains("has-stage") ? .635 : .49);
  const side=phone?Math.max(w*1.05,h*.58):Math.max(.75*w,h);
  const x=phone?w*.5:w*.703;
  // The lower lamp is the one that will light. On a phone it stands in the clear space over the heading,
  // on a wide screen under the plan.
  const lamp=find && D.find.lamp(dt,side,phone);
  const arrived=here.light==="running";
  const line=panel.querySelector(".run-evidence");
  if(line) updateEvidence(line,evidence(sc.id,at,D.state.p,sc._objs));
  const receipt=panel.querySelector(".week-result");
  if(receipt) {
    const {count,total}=D.chapters.progress(2);
    const finished=count===total;
    const title=finished ? "Chapter 2 complete" : "Chapter 2 · "+count+" of "+total+" steps complete";
    if(receipt.textContent!==title) {
      receipt.classList.toggle("earned",finished);
      receipt.textContent=title;
    }
  }
  if(cost) {
    const meter=byId("labels").querySelector(".ucost");
    const value=meter?.querySelector(".uc-n")?.textContent;
    const line=value&&meter.style.display!=="none" ? value+" "+meter.querySelector(".uc-s").textContent : "";
    if(cost.textContent!==line) cost.textContent=line;
    cost.hidden=sc.id==="path"&&!arrived;
  }
  shot.frame(dt,{
    runState:sc.id==="undo" && at===2 ? sc._objs?.restoreState : sc._objs?.runState,
    signal:here.light,
    short:here.light==="rest",
    rest:here.light==="rest",
    proposed:sc.id==="path"&&at===4&&D.state.p>.8
  },{x:x-side/2,y:(lamp==null||!find?centre:lamp)-side/2,width:side,height:side});
  return true;
}
D.journey={frame,setting};
