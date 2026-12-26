// One request, then an editable excerpt from the course's real example file.
const D=Deck;
const arrow=`<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>`;
function open(panel,edit,route){
  document.body.classList.add("at-desk",edit?"at-file":"at-order");
  const book=document.createElement("section");
  book.className="ledger";
  book.innerHTML=edit ? `
    <div class="brief">
      <div class="folio">GitHub · __DECK_ENV_DEV__ / warehouses.yml</div>
      <h1 tabindex="-1">Add a warehouse</h1>
      <p>YAML is a text format. Spaces show what belongs together. Add <code>data-science</code> at the same level as <code>shared</code>.</p>
      <div class="script"></div>
      <div class="insert"><span aria-hidden="true">7</span><button type="button" class="write">+ Add data-science here</button></div>
      <div class="proof" hidden></div>
    </div>
    <div class="after" role="status"></div>
    <div class="foot"><button type="button" class="example" aria-expanded="false">See an example</button>
      <button class="forward" type="button" hidden>Check the file ${arrow}</button></div>` : `
    <div class="brief">
      <div class="folio">Akihabara station · Team request</div>
      <h1 tabindex="-1">A warehouse for data science</h1>
      <p>The team needs a place to run SQL queries without slowing down other teams.</p>
      <p class="receipt">Start in GitHub. Add <code>data-science</code> to the file that lists the team’s warehouses.</p>
    </div>
    <div class="foot"><button class="forward" type="button">Follow the change ${arrow}</button></div>`;
  panel.append(book);
  if(!D.state.still) book.querySelector("h1").focus({preventScroll:true});
  const first=sel=>book.querySelector(sel);
  first(".forward").onclick=()=>D.nav.next();
  if(!edit) {
    const path=document.createElement("div");
    path.className="trail";
    path.innerHTML=`
      <ol aria-label="Explore the route">${route.map(([,zone,name])=>`<li><button type="button" class="has-x" aria-controls="peek" aria-expanded="false">${name}</button></li>`).join("")}</ol>`;
    panel.append(path);
    path.querySelectorAll("button").forEach((button,i)=>{
      button.onclick=()=>D.ui.peek(route[i][2],route[i][4],{el:button});
    });
    const choices=Array.from(path.querySelectorAll("button"));
    let last=-1;
    return ()=>{
      const index=choices.findIndex(el=>el.classList.contains("sel"));
      if(last!==index) {
        choices.forEach((el,i)=>el.setAttribute("aria-expanded",String(i===index)));
        last=index;
      }
      return index<0 ? 0 : route[index][0];
    };
  }
  const rows=D.screens.editor({tree:false,above:false,foot:null}).lines;
  for(const row of rows){
    if(row.no==null) continue;
    const line=document.createElement("div"),n=document.createElement("span"),code=document.createElement("code");
    n.textContent=row.no;
    n.setAttribute("aria-hidden","true");
    code.textContent=row.t;
    line.append(n,code);
    first(row.no<7?".script":".proof").append(line);
  }
  const status=first(".after"),example=first(".example"),proof=first(".proof"),insert=first(".insert");
  example.onclick=()=>{
    proof.hidden=!proof.hidden;
    example.setAttribute("aria-expanded",String(!proof.hidden));
    example.textContent=proof.hidden?"See an example":"Hide example";
    proof.classList.toggle("preview",!proof.hidden);
    insert.hidden=!proof.hidden;
    status.textContent=proof.hidden?"":"Example only. The file hasn’t changed.";
  };
  first(".write").onclick=()=>D.doit("you");
  let applied=false;
  return ()=>{
    const made=D.didIt();
    if(made&&!applied){
      const focus=book.contains(document.activeElement);
      applied=true;
      proof.classList.remove("preview");
      example.hidden=insert.hidden=true;
      proof.hidden=first(".forward").hidden=false;
      status.innerHTML=`<span>Both names line up. Only the file changed. To limit costs, Auto Stop will shut this warehouse off after 10 minutes without work.</span>`;
      if(made==="you") D.mentor.show(status,"pass");
      if(focus) first(".forward").focus({preventScroll:true});
    }
    return 2;
  };
}
// Group secondary commands without changing their shortcuts or handlers.
function tools(bar){
  const more=document.createElement("button");
  more.id="b-tools";
  more.type="button";
  more.textContent="Tools";
  const tools=document.createElement("div");
  tools.id="station-tools";
  tools.setAttribute("role","group");
  tools.setAttribute("aria-label","Lesson tools");
  more.setAttribute("aria-controls",tools.id);
  more.setAttribute("aria-expanded","false");
  for(const button of bar.querySelectorAll("#b-notes,#b-terms,#b-help")) tools.append(button);
  const demo=document.createElement("button");
  demo.type="button";
  demo.className="demonstrate";
  demo.textContent="Show this step";
  demo.onclick=()=>D.doit("auto");
  tools.prepend(demo);
  bar.append(more,tools);
  const close=()=>more.setAttribute("aria-expanded","false");
  more.onclick=()=>more.setAttribute("aria-expanded",String(more.getAttribute("aria-expanded")!=="true"));
  tools.addEventListener("click",()=>{
    close();
    if(tools.contains(document.activeElement)) more.focus({preventScroll:true});
  });
  document.addEventListener("pointerdown",e=>{if(!bar.contains(e.target)) close();});
  document.addEventListener("focusin",e=>{if(!bar.contains(e.target)) close();});
  bar.addEventListener("keydown",e=>{
    if(e.key==="Escape" && more.getAttribute("aria-expanded")==="true"){
      e.stopPropagation();
      close();
      more.focus();
    }
  });
}
D.desk={open,tools};
