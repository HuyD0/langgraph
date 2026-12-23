// An optional tour of the six phases plus the independent platform track. Only
// "View lessons" changes the map. Browsing never changes progress or daily focus.
const TOUR_STOPS = [
  ["Snow tower", 77, 20, "A paper crane circles the tower. Which problem is worth solving with AI?"],
  ["Lantern alley", 63, 69, "A tanuki follows the lights. How can you tell a good result from a lucky one?"],
  ["Shrine gates", 46, 71, "A river spirit guards the gates. Can you follow each step your assistant took?"],
  ["Subway tunnel", 44, 69, "A mask watches the last train. Which tests would reveal a bad answer?"],
  ["Harbor tower", 42, 68, "A fox lights the harbor. How can you release a change safely?"],
  ["Five-story pagoda", 46, 65, "A moon moth settles on the roof. How will you notice when answers get worse?"],
  ["Server gateway", 63, 68, "A hidden station leads to the server room. How does a change in a file reach Databricks?"]
];

function tourStop(index) {
  const key = index === 6 ? "t" : index;
  const ids = key === "t" ? TRACKS[0].lessons : phLessons(PHASES[key]);
  const [landmark, east, south, story] = TOUR_STOPS[index];
  return {key, landmark, east, south, story, city: PLACES[key], done: ids.filter(isDoneL).length,
    total: ids.length, title: key === "t" ? "Platform" : PHASES[key].name};
}

function openCityTour(first) {
  const dialog = $("cityTour");
  if (dialog.open) return;
  const stops = PHASES.length + (TRACKS.length ? 1 : 0);
  dialog.innerHTML = `<div class="tour-top"><h2 id="tour-title">${ic("compass")}Tour Japan</h2>
    <button class="btn quiet tour-close" aria-label="Close tour">${ic("x")}</button></div>
    <div class="tour-stage"></div>
    <nav class="tour-stops" aria-label="Choose a stop">${TOUR_STOPS.slice(0,stops).map((_,i)=>{
      const s=tourStop(i);
      return `<button data-stop="${i}" aria-label="${s.city}, ${esc(s.title)}">${emblem(s.key,"")}<span>${s.city}</span></button>`;
    }).join("")}</nav>
    <div class="tour-body" aria-live="polite"></div>`;
  const find = selector => dialog.querySelector(selector);
  const rotate = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 4v6h6M4 10a8.2 8.2 0 1 1 2.3 8"/></svg>';
  let index = first === "t" ? 6 : Number(first), stopCamera = () => {};
  const show = to => {
    stopCamera();
    index = (to+stops)%stops;
    const s = tourStop(index), platform = s.key === "t";
    dialog.querySelectorAll("[data-stop]").forEach(b=>b.setAttribute("aria-pressed",String(+b.dataset.stop === index)));
    find(".tour-stage").innerHTML = `<div class="panorama tour-scene" data-city="${s.key}">
      <div aria-hidden="true">${cityFire()}</div>
      <canvas role="img" aria-label="3D model of ${s.landmark} in ${s.city}"></canvas>
      <span class="tour-caption">${s.landmark} · Drag to turn</span>
      <div class="tour-spin"><button aria-label="Turn left" data-spin="-1">${rotate}</button><button aria-label="Turn right" data-spin="1">${rotate}</button></div>
    </div>`;
    find(".tour-body").innerHTML = `<div class="tour-detail">
      <div class="tour-text${platform?" platform":""}"><h3>${s.city}</h3><span class="eyebrow">${esc(s.title)}</span></div>
      <p>${platform && deckOn ? "Take a 4-minute first shift in Azure Databricks. Your daily lesson stays saved." : s.story}</p><p class="meta">${s.done} of ${s.total} lessons complete</p></div>
      <div class="tour-map" aria-hidden="true"><i style="--east:${s.east}%;--south:${s.south}%"></i></div>
      <div class="tour-actions">${platform && deckOn ? `<a class="btn tour-ticket" href="${deckLink("deck.html?from=drill&amp;basics=tour")}">${ic("layers")}First shift</a>` : ""}
      <button class="btn primary" data-browse>View lessons</button>
      ${platform ? "" : `<button class="btn quiet tour-next" data-next-stop>${tourStop((index+1)%stops).city} ${ic("arrowr")}</button>`}</div>`;
    stopCamera = tourCamera(find(".tour-scene"),s.key);
  };
  function move(to) {
    show(to);
    find(`[data-stop="${index}"]`).focus({preventScroll:true});
    const rail=find(".tour-stops"), target=find(`[data-stop="${index}"]`);
    if (rail.scrollWidth > rail.clientWidth) rail.scrollLeft = target.offsetLeft - rail.clientWidth/2 + target.offsetWidth/2;
  }
  dialog.onkeydown = e=>{
    e.stopPropagation();
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      e.preventDefault();
      move(index + (e.key === "ArrowRight" ? 1 : -1));
    }
  };
  dialog.onclick = e=>{
    const b=e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("tour-close")) dialog.close();
    if (b.hasAttribute("data-stop")) move(+b.dataset.stop);
    if (b.hasAttribute("data-next-stop")) move(index+1);
    if (b.hasAttribute("data-browse")) {
      dialog.close();
      const platform = index === 6;
      quickMode = false;
      platformView = null;
      mapView = platform ? "platform" : "ai";
      if (!platform) viewPh = index;
      renderHome();
      const current = document.querySelector(platform ? '.map-switch [data-map="platform"]' : '.phasebox [aria-selected=true]');
      current?.focus({preventScroll:true});
      $("lessonMap").scrollIntoView({block:"start"});
    }
  };
  const onDeckReady = () => { if (index === 6) show(index); };
  if (!deckOn) dialog.addEventListener("deckready", onDeckReady);
  dialog.onclose = ()=>{
    dialog.removeEventListener("deckready", onDeckReady);
    stopCamera();
    dialog.replaceChildren();
    dialog.onkeydown = dialog.onclick = dialog.onclose = null;
  };
  dialog.showModal();
  show(index);
}

// The map uses the same model as the full tour. Its own drag area leaves
// the painted strip free for swiping phases and vertical scrolling.
let stopMapTour = () => {};
function startMapTour() {
  const button = document.querySelector("#lessonMap .tour-open");
  if (!button) return;
  const key = button.dataset.tour;
  stopMapTour = tourCamera(button, key === "t" ? key : Number(key), true);
}

function tourCamera(scene, city, inline = false) {
  const canvas=scene.querySelector("canvas");
  const css=getComputedStyle(scene), color=k=>css.getPropertyValue("--"+k).trim();
  const palette = {rim:color("sky-rim")};
  for (const key of "ink shadow stone slate roof steel gold lamp lacquer scarlet flare water teal violet".split(" "))
    palette[key] = color("tour-"+key);
  const model = landmarkMesh(city, palette);
  let yaw=.27, target=.27, pitch=.22, aim=.22, drag=null, frame, last=0, turned=false;
  const start=performance.now();
  const resize=new ResizeObserver(()=>{
    const scale=Math.min(devicePixelRatio,2);
    canvas.width=Math.round(canvas.clientWidth*scale);
    canvas.height=Math.round(canvas.clientHeight*scale);
  });
  resize.observe(canvas);
  scene.querySelectorAll("[data-spin]").forEach(btn=>btn.onclick=()=>{target+=Number(btn.dataset.spin)*Math.PI/4;});
  canvas.onpointerdown = e=>{
    if (!e.isPrimary || e.button !== 0) return;
    turned=false;
    canvas.setPointerCapture(e.pointerId);
    drag={x:e.clientX,y:e.clientY,angle:target};
  };
  canvas.onpointermove = e=>{
    if (!drag || !e.isPrimary) return;
    if (Math.abs(e.clientX-drag.x) > 6 || Math.abs(e.clientY-drag.y) > 6) turned=true;
    target=drag.angle + (e.clientX-drag.x)*6/canvas.clientWidth;
    aim=Math.min(.62, Math.max(.06,.22+(e.clientY-drag.y)/canvas.clientHeight));
  };
  canvas.onlostpointercapture = ()=>{drag=null;};
  if (inline) canvas.onclick = e=>{ if (turned) e.stopPropagation(); };
  function draw(t) {
    frame=requestAnimationFrame(draw);
    if (t-last < (inline && !drag ? 64 : 32) || !canvas.width || !canvas.height ||
        (inline && $("cityTour").open)) return;
    last=t;
    const sec=(t-start)/1000, ease=1-Math.pow(1-Math.min(1,sec/.9),3);
    yaw+=(target-yaw)*.2; pitch+=(aim-pitch)*.22;
    const angle=yaw+(drag?0:Math.sin(sec*.68)*.105) - .5*(1-ease);
    scene.style.setProperty("--pan-x",Math.sin(angle).toFixed(3));
    scene.style.setProperty("--pan-y",String(pitch-.22));
    tourDraw(canvas,model,angle,pitch,.68+.32*ease,inline);
  }
  const visibility = new IntersectionObserver(([entry])=>{
    cancelAnimationFrame(frame);
    if (entry.isIntersecting) frame=requestAnimationFrame(draw);
  });
  visibility.observe(canvas);
  return ()=>{cancelAnimationFrame(frame); resize.disconnect(); visibility.disconnect();};
}

$("home").addEventListener("click", e=>{
  const trigger = e.target.closest("[data-tour]");
  if (trigger) openCityTour(trigger.dataset.tour);
});
