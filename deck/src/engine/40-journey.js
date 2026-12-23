// Keep the station story on screen during the full course. The existing
// lesson clock still drives each file, plan, button, answer and cost counter.
// Only the camera and the explanatory layer change when the art is present.
const D=Deck, byId=id=>document.getElementById(id);
const route=[
  [2,"github","GitHub","The files describe what you want.","Add a warehouse entry to the team’s file. Describing what you need in files is called infrastructure as code."],
  [4,"spacelift","Spacelift","Terraform plans the change.","Terraform shows what would change. A teammate checks that plan before anyone applies it."],
  [1,"databricks","Databricks","Your warehouse runs here.","After a teammate confirms the plan, Terraform creates the warehouse in Azure Databricks. Open SQL Warehouses to check it."]
];
// Pick the setting that matches the action, including steps that cross districts.
const sets={
  path:[2,0,4,2,2,2,2,2,2,2,2,4,4,4,1,2],
  job:[1,2,2,4,1,2,2,2,2,2,0,4,4,2,1],
  ticket:[0,2,2,2,4,4,4,1,5],
  merge:[0,4,3],failed:[3,2],manual:[1,3],undo:[1,2,4],rename:[0,3,2,5],deep:[4,4,1,4,1,2,2,4]
};
const hints={
  "path.11":["Admin stack","admin"],
  "rename.1":["Safe renames","tag"]
};
let key="",panel,shot,place,cost,desk,example;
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
function mount(id,beat,at,look,isRoute) {
  const body=document.body;
  byId("mid").scrollTop=0;
  body.classList.add("station-lesson");
  // The heading names the task, and the small line names the place.
  const objective=byId("objective");
  const room=sets[id]?.[at]??4;
  if(!look && !objective.hidden){
    const name=document.createElement("span");
    name.className="place-name";
    name.textContent=["Akihabara station","Azure Databricks","GitHub","Signal room","Spacelift","Platform"][room];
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
  const next=sc.id+"."+at+"."+(look||"");
  const isRoute=sc.id==="path"&&at===1;
  if(next!==key) {
    reset(true);
    key=next;
    mount(sc.id,beat,at,look,isRoute);
  }
  const body=document.body;
  body.classList.toggle("choosing",!!D.waiting());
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
  const arrived=D.state.p>.42;
  const state=panel.querySelector(".warehouse-state span");
  if(state) {
    const text=arrived?"Running · 2X-Small · 10 min Auto Stop":"Waiting for a teammate to confirm";
    if(state.textContent!==text) state.textContent=text;
  }
  if(cost) {
    const meter=byId("labels").querySelector(".ucost");
    const value=meter?.querySelector(".uc-n")?.textContent;
    const line=value&&meter.style.display!=="none" ? value+" "+meter.querySelector(".uc-s").textContent : "";
    if(cost.textContent!==line) cost.textContent=line;
    cost.hidden=sc.id==="path"&&!arrived;
  }
  shot.frame(dt,{
    short:sc.id==="path"&&at===14&&!arrived,
    proposed:sc.id==="path"&&at===4&&D.state.p>.8,
    reviewed:sc.id==="rename"&&at===1&&D.didIt()!==null,
    verified:sc.id==="job"&&at===14&&D.state.p>.75
  },{x:x-side/2,y:centre-side/2,width:side,height:side});
  return true;
}
D.journey={frame};
