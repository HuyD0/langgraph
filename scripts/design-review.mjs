// Use the same scenarios as the gallery. Review never updates its reference images.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

export const reference = new Set([
  "project-experiment-desktop-dusk", "project-experiment-desktop-light", "project-experiment-phone-dusk", "project-experiment-phone-light",
  "project-list-desktop-dusk", "project-list-phone-light", "project-goal-phone-dusk",
  "project-train-desktop-light", "project-search-desktop-dusk", "project-code-phone-light", "project-finish-desktop-dusk",
  "quick-desktop-dusk", "quick-desktop-light", "quick-phone-dusk", "quick-phone-light",
  "quick-reply-phone-dusk", "quick-invite-desktop-dusk", "quick-timer-phone-light",
  "quick-code-desktop-light", "quick-code-phone-dusk", "quick-release-desktop-dusk",
  "quick-cutoff-phone-light", "quick-pick-phone-dusk", "resume-phone-dusk", "resume-desktop-light",
  "home-desktop-dusk", "home-desktop-light", "home-phone-dusk", "home-phone-light",
  "home-platform-phone-dusk", "home-platform-desktop-light",
  "phase-room-phone-dusk", "design-phone-light", "build-map-desktop-light",
  "evaluate-desktop-dusk", "ship-desktop-dusk", "monitor-phone-dusk", "platform-desktop-dusk",
  "track-phone-dusk", "track-desktop-light",
  "deck-desktop-dusk", "deck-phone-dusk",
  "chapters-desktop-dusk", "chapters-phone-dusk",
  ...["fault","rename"].flatMap(phase =>
    ["desktop","phone"].map(size => "watch-" + phase + "-" + size + "-dusk")),
  ...["intro","yard","lookup","preview","review","idle","dawn"].flatMap(stop =>
    ["desktop","phone"].map(size => "train-" + stop + "-" + size + "-dusk")),
  ...["brief","predict","verify"].flatMap(step =>
    ["desktop","phone"].map(size => "friday-" + step + "-" + size + "-dusk")),
  ...["open","week","retry","undo","recap"].flatMap(step =>
    ["desktop","phone"].map(size => "chapter-" + step + "-" + size + "-dusk")),
  ...["guide","hall","file","signal","verify","dawn"].flatMap(stop =>
    ["desktop","phone"].map(size => "night-" + stop + "-" + size + "-dusk")),
  "walk-dispatch-desktop-dusk", "walk-dispatch-phone-dusk",
  "walk-dispatch-file-desktop-dusk", "walk-dispatch-file-phone-dusk",
  "walk-dispatch-engine-desktop-dusk", "walk-dispatch-engine-phone-dusk",
  "walk-junction-desktop-dusk", "walk-junction-phone-dusk",
  "walk-ticket-desktop-dusk", "walk-ticket-phone-dusk",
  "walk-sunrise-desktop-dusk", "walk-sunrise-phone-dusk", "final-check-desktop-dusk", "final-check-phone-dusk",
  "review-desktop-dusk", "review-phone-dusk", "review-plan-desktop-dusk", "review-plan-phone-dusk",
  "tour-desktop-dusk", "tour-phone-dusk", "tour-desktop-light", "tour-phone-light",
  "switch-path-phone-light", "lesson-learn-phone-dusk", "lesson-learn-desktop-light",
  "lesson-platform-desktop-dusk", "lesson-platform-phone-light",
  "lesson-check-phone-dusk", "build-code-desktop-dusk", "done-screen-phone-dusk"
]);
const output = fileURLToPath(new URL("../.drill/design-review/", import.meta.url));
const rows = [];
const places = ["Sapporo", "Tokyo", "Nara", "Osaka", "Kobe", "Kyoto"];

// Run in the local preview. Check what a learner can see, including button sizes, before
// comparing pixels. The drawings, sparks and clock-dependent week dots can move a little.
async function inspect(name, cities, before, after) {
  const errors = [];
  const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
  const visible = selector => rect(selector)?.height > 0;
  const wide = innerWidth >= 1000;
  if (document.querySelector("#home")?.innerText.includes("3D tour")) errors.push("Redundant tour button");
  // Inspect the live actor after capture. Light and camera movement alone
  // cannot pass this check. The timer, buttons and step must survive a tap.
  const checkGuide = (actor, tap) => {
    const head = actor?.skeleton?.getBoneByName("Head");
    const wrist = actor?.skeleton?.getBoneByName("Wrist");
    const skin = actor?.geometry.attributes.skinWeight;
    if (!actor?.isSkinnedMesh || !head || !wrist || !skin) {
      errors.push("Guide is missing joints");
      return;
    }
    for (let i = 0; i < skin.count; ++i) {
      const sum = skin.getX(i) + skin.getY(i) + skin.getZ(i) + skin.getW(i);
      if (!(Math.abs(sum - 1) < 1e-5)) { errors.push("Invalid guide weights"); break; }
    }
    const {time, lid} = actor.material.uniforms;
    // Choose a point in the idle cycle with the eye open.
    time.value = 3;
    actor.poseGuide(3);
    const beforeHead = head.quaternion.clone(), beforeHand = wrist.quaternion.clone();
    if (lid.value !== 0) errors.push("Guide never opens eye");
    tap();
    actor.poseGuide(3.23);
    if (lid.value < .9 || beforeHead.angleTo(head.quaternion) < .01 ||
        beforeHand.angleTo(wrist.quaternion) < .002) errors.push("No gesture on tap");
  };
  // The review field covers the page and scrolls by itself, so the page's own width says nothing about it.
  const review = document.querySelector("#focus:not([hidden])");
  if (review && review.scrollWidth > review.clientWidth) errors.push("Review overflow");
  if (name.startsWith("tour-")) {
    const tour = document.querySelector("#cityTour[open]");
    if (!tour || !visible(".tour-scene canvas") || !visible(".tour-map") ||
        tour.scrollWidth > tour.clientWidth || tour.scrollHeight > tour.clientHeight + 1 ||
        tour.querySelectorAll("[data-stop]").length !== 7 ||
        tour.querySelectorAll("[aria-pressed=true]").length !== 1) errors.push("City tour");
    const gateway = visible(".tour-text.platform");
    if (visible('.tour-ticket[href*="basics=tour"]') !== gateway || !visible("[data-browse]")) errors.push("Tour destinations");
    for (const b of document.querySelectorAll("#cityTour button,#cityTour a")) {
      const r = b.getBoundingClientRect();
      if (Math.min(r.width, r.height)<44) errors.push("Small tour control");
    }
  } else if (visible("#project")) {
    const area = document.querySelector("#project");
    if (area.scrollWidth > area.clientWidth) errors.push("Project overflow");
    if ([...area.querySelectorAll(".primary")].filter(b => b.offsetHeight).length > 1) errors.push("Extra primary action");
    for (const control of area.querySelectorAll("button,summary")) {
      const box = control.getBoundingClientRect();
      if (box.height && Math.min(box.width,box.height) < 44) errors.push("Small project control " + control.innerText);
    }
  } else if (visible("#quickPractice")) {
    const area = document.querySelector("#jobPicker[open]") || document.querySelector("#quickPractice");
    if (area.scrollWidth > area.clientWidth) errors.push("Practice overflow");
    if (visible("#jobPanel") === visible("#quickActivity")) errors.push("Show one activity");
    for (const control of area.querySelectorAll("button,summary,a")) {
      const box = control.getBoundingClientRect();
      if (box.height && Math.min(box.width,box.height) < 44) errors.push("Small control " + control.innerText);
    }
    if (visible("#jobPanel") && !visible(".job-link")) errors.push("Missing full lesson");
    if (/^quick-(phone|desktop)-/.test(name)) {
      document.querySelector(".quick-art")?.click();
      if (!visible("#cityTour[open] canvas")) errors.push("Missing tour from practice");
      document.querySelector('#cityTour [data-stop="6"]')?.click();
      document.querySelector("#cityTour [data-browse]")?.click();
      if (!visible("#track-platform .stage-row")) errors.push("Cannot reach Platform from the tour");
    }
  } else if (visible(".resume-only")) {
    const browse = ".resume-nav [data-browse-lessons]";
    if (visible("#lessonMap") || !visible(browse) || !visible(".hello .primary") || visible(".wl-mapnote"))
      errors.push("Resume should lead with one lesson");
    document.querySelector(browse)?.click();
    if (!visible("#lessonMap") || !visible(".map-head")) errors.push("Cannot browse after resuming");
  } else if (visible("#home")) {
    const daily = rect(".daily"), atlas = rect(".atlas");
    // Desktop: the welcome on top, the lesson map under it. Phone: today's action or the map, never both.
    if (wide ? atlas.top < rect(".wl-cities").bottom : !!atlas.height === !!daily.height) errors.push("Home layout");
    if (daily.height) {
      const primary = [...document.querySelectorAll("#home .btn.primary")].filter(b => b.offsetHeight), go = primary[0]?.getBoundingClientRect();
      if (primary.length !== 1 || !primary[0].closest(".wl-say")) errors.push("One primary button, in the welcome");
      else if (go.bottom > innerHeight || go.height < 44) errors.push("The primary button needs scrolling, or is too small");
      if (!["wl-hero::before", "wl-cut", "wl-blink", "wl-card-pic.quick", "wl-card-pic.job", "wl-card-pic.projects"].every(sel => {
        const [cls, pseudo] = sel.split("::"), el = document.querySelector("." + cls);
        return el && getComputedStyle(el, pseudo ? "::" + pseudo : null).backgroundImage.includes("webp");
      })) errors.push("Welcome pictures");
      if (document.querySelectorAll("#home .wl-card").length !== 3 || document.querySelectorAll("#home .wl-stop").length !== 6) errors.push("Welcome cards or cities");
    }
    if (visible("#mapJump") === wide) errors.push("Map shortcut");
    if (visible("#deckNav") !== wide || visible(".deckstart") !== (!wide && !!daily.height)) errors.push("Deck access");
    if (name.startsWith("home-")) {
      const platform = name.startsWith("home-platform-");
      const start = document.querySelector("#home .wl-go");
      const role = platform ? "AI/ML platform engineer" : "AI engineer";
      if (!visible("#home [data-change-path]") || !start?.hasAttribute("data-assignment") ||
          !document.querySelector(".wl-say").textContent.includes(role) ||
          start?.dataset.open !== (platform ? "field_status" : "use_case_score") ||
          start.textContent.trim() !== "Start your first assignment") errors.push("First assignment must match the selected role");
      if (!platform && (!visible("#home [data-first-path]") || visible(".stk.next"))) errors.push("First visit");
      const guide = document.querySelector("#home .wl-guide");
      if (!guide || guide.open || guide.querySelectorAll(".wl-card").length !== 3) errors.push("Practice should wait until the guide opens");
      if (guide) {
        const summary = guide.querySelector("summary");
        summary.click();
        const browse = guide.querySelector("[data-browse-lessons]"), shift = guide.querySelector('a[href*="deck.html"]');
        for (const control of [summary, browse, shift, ...guide.querySelectorAll(".wl-card")]) {
          if (!control || control.getBoundingClientRect().height < 44) errors.push("Missing or small Home guide control");
        }
        if (!visible("#home .wl-card") || guide.scrollWidth > guide.clientWidth) errors.push("Practice cards are hidden or overflow");
        summary.click();
        if (guide.open) errors.push("Cannot collapse Home guide");
      }
    }
    if (name.startsWith("switch-path-")) {
      const choices = [...document.querySelectorAll(".fcard .arrival")];
      if (choices.length !== 3 || choices.some(el => !getComputedStyle(el).backgroundImage.includes("webp")) ||
          new Set(choices.map(el => getComputedStyle(el).backgroundPosition)).size !== 3) errors.push("Path artwork");
    }
    if (name.startsWith("switch-path-")) {
      const picker = document.querySelector("#pathPicker");
      if (!picker.open || picker.scrollWidth > picker.clientWidth ||
          picker.querySelector('[aria-current=true]')?.dataset.focusPick !== "both" ||
          !picker.contains(document.activeElement)) errors.push("Path dialog");
    }
    const index = document.querySelector(".phasebox")?.dataset.showing ?? "t";
    const city = index === "t" ? "Akihabara" : cities[index];
    if (atlas.height && index === "t" && (!visible('.map-ticket[href*="basics=map"]') || rect(".map-ticket").height < 44))
      errors.push("Missing first shift link");
    if (atlas.height && (!document.querySelector(".titlecard .eyebrow")?.textContent.includes(city) ||
        !visible(`.emblem[data-place="${index}"]`) || !visible(`[data-city="${index}"] .scenery`))) errors.push("City or emblem");
    if (wide && index !== "t" && [...document.querySelectorAll(".city-label")].map(e => e.innerText).join() !== cities.join()) errors.push("Route");
    if ([...document.querySelectorAll("button.stk .sh")].some(s => getComputedStyle(s).strokeDasharray !== "none" || getComputedStyle(s.closest("button")).opacity !== "1")) errors.push("Available lessons look unavailable");
    for (const b of document.querySelectorAll(".map-switch button,.rail button,button.stk,.fcard,.wl-change,.wl-card,.wl-stop,.pick-head button,.drawing,#mapJump,.tour-open,.outline button,.map-stories a")) {
      const r = b.getBoundingClientRect();
      if (r.height && Math.min(r.width, r.height) < 44) errors.push("Small target: " + (b.getAttribute("aria-label") || b.textContent));
    }
    if (!wide && name.startsWith("home-")) {
      const jump = document.querySelector("#mapJump");
      jump.click();
      if (!visible(".atlas") || visible(".daily") || jump.textContent.trim() !== "Home") errors.push("Open map");
      jump.click();
      if (visible(".atlas") || !visible(".daily") || jump.textContent.trim() !== "Map") errors.push("Return home");
    }
    if (name.startsWith("track-") || name.startsWith("phase-room-")) {
      const canvas = document.querySelector(".tour-open canvas");
      if (!canvas?.width || !canvas.getContext("2d").getImageData(0,0,canvas.width,canvas.height).data.some(n => n))
        errors.push("Missing inline landmark");
      if (rect(".hzwrap").right > atlas.right + 1) errors.push("City wider than its map");
    }
    if (name.startsWith("track-")) {
      if (!wide && rect(".stage-row:last-child").bottom > innerHeight) errors.push("Stage list exceeds phone");
      const topics = () => [...document.querySelectorAll("#track-platform [data-scene]")].map(b => b.dataset.scene);
      const choose = key => document.querySelector(`#track-platform [data-outline="${key}"]`)?.click();
      if (topics().length || document.querySelectorAll(".stage-row").length !== 4 ||
          !visible(".stage-next") || !visible('.map-stories a[href="deck.html?from=drill"]')) errors.push("Platform overview");
      const grouped = [];
      for (let i = 0; i < 4; i++) {
        choose(i);
        grouped.push(...topics());
        if (i === 3 && !visible(".gwtext a")) errors.push("Lost gateway blueprint");
        choose("back");
      }
      choose("all");
      if (topics().length !== 12 || topics().join() !== grouped.join() || visible(".outline .stickers"))
        errors.push("Topic order or extra rows");
      document.querySelector('[data-scene="tterraform"]')?.click();
      if (!visible('.outline button[aria-label^="Lesson P3.1,"]') ||
          document.activeElement?.dataset.scene !== "tterraform") errors.push("Cannot open a topic");
    }
  }
  if (name.startsWith("lesson-learn-") || name.startsWith("lesson-platform-")) {
    const platform = name.startsWith("lesson-platform-");
    const heading = document.querySelector("#lessonHead");
    if (!visible("#lessonHead .arrival") || !getComputedStyle(heading.querySelector(".arrival")).backgroundImage.includes("webp") ||
        !heading.innerText.toLowerCase().includes(platform ? "akihabara" : "sapporo") ||
        rect("#lessonTitle").right > rect("#lessonHead").right ||
        rect("#paneText :is(.intro, .story-stage)").top > innerHeight * .5) errors.push("Lesson header or first paragraph");
    if (visible(".deckpoint") !== (platform && !wide) || rect(".deckpoint")?.height > 0 && rect(".deckpoint").height < 44)
      errors.push("Platform introduction");
  }
  if (name.startsWith("chapters-")) {
    const panel = rect("#chapters .route-panel"), work = rect("#chapters .route-work");
    const selected = document.querySelector('#chapters [data-stop="undo.2"]');
    if (!panel || !work || (wide ? panel.right > work.left : panel.bottom > work.top) ||
        selected?.getAttribute("aria-pressed") !== "true" || rect("#chapters .route-go")?.bottom > innerHeight)
      errors.push("Chapter route, current task or action");
    document.querySelector('#chapters [data-route="diagram"]')?.click();
    if (!visible("#mapbig .mb-map") || Deck.chapters.isOpen()) errors.push("Cannot open the platform diagram");
    Deck.map.closeBig();
  }
  if (name.startsWith("watch-")) {
    const game = document.querySelector("#night-watch[open]");
    const lesson = () => ["deck.at","deck.route.v1","deck.first-train.v1"].map(k => localStorage.getItem(k)).join("|");
    const prior = lesson();
    if (!game || game.scrollWidth > innerWidth || game.scrollHeight > innerHeight + 1 ||
        getComputedStyle(document.querySelector("#hud")).opacity !== "0") errors.push("Night Watch layout");
    for (const b of game.querySelectorAll("input,button")) {
      const r = b.getBoundingClientRect();
      if (r.height && (Math.min(r.width,r.height)<44 || r.x<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight))
        errors.push("Night Watch target " + b.innerText);
    }
    const act = op => game.querySelector('[data-watch="' + op + '"]').click();
    if (game.dataset.scene === "fault") {
      game.querySelector('[data-where="file"]').click();
      act("push");
      if (game.dataset.scene !== "fault" || !game.querySelector(".notice").textContent)
        errors.push("Missing timer feedback");
      act("set-8");
      act("push");
      if (game.dataset.scene !== "plan" || !game.innerText.includes("10 → 8 min"))
        errors.push("Draft timer did not reach the plan");
    } else {
      act("discard");
      act("replan");
      if (game.dataset.scene !== "rename") errors.push("Discard changed the merged file");
    }
    act("exit");
    localStorage.removeItem("deck.night-watch.v1");
    if (lesson() !== prior || !Deck.chapters.isOpen() || document.activeElement?.dataset.route !== "night-watch")
      errors.push("Night Watch changed the lesson or lost focus");
  }
  if (name.startsWith("train-")) {
    const game = document.querySelector("#first-train[open]");
    const lesson = () => [localStorage.getItem("deck.at"), localStorage.getItem("deck.route.v1")].join("|");
    const prior = lesson();
    if (getComputedStyle(document.querySelector("#hud")).opacity !== "0")
      errors.push("Lesson controls visible during First Train");
    if (!game) throw Error("Missing First Train dialog");
    if (game.scrollWidth > innerWidth || game.scrollHeight > innerHeight + 1)
      errors.push("First Train overflow");
    for (const b of game.querySelectorAll("input,button")) {
      const r = b.getBoundingClientRect();
      if (r.height && (Math.min(r.width,r.height)<44 || r.x<0 || r.right>innerWidth || r.top<0 || r.bottom>innerHeight))
        errors.push("First Train target " + b.innerText);
    }
    const act = key => {
      const control = game.querySelector('[data-play="' + key + '"]');
      if (!control) throw Error("Missing First Train action " + key + " on " + game.dataset.stop);
      control.click();
    };
    const draft = () => game.querySelector(".draft");
    const voice = () => game.querySelector('[data-play="voice"]');
    if (!!voice() !== ["intro","review","held"].includes(game.dataset.stop))
      errors.push("Offer Nao’s voice only when she has a line");
    if (game.dataset.stop === "intro") {
      if (!game.querySelector(".reviewer") || !/Nao/.test(game.innerText) || !/shared/.test(game.innerText))
        errors.push("First Train needs to introduce the reviewer and the warehouse to keep");
      act("open");
      if (game.dataset.stop !== "yard" || !draft()?.innerText.includes("warehouses.yml"))
        errors.push("Nao did not open the named file");
      act("exit");
      const resume = document.querySelector('#chapters [data-route="first-train"]');
      if (!resume?.innerText.includes("Resume")) errors.push("Opened file has no resume ticket");
      resume?.click();
      if (game.dataset.stop !== "yard") errors.push("Resume repeated the introduction");
    } else if (game.dataset.stop === "lookup") {
      const saved = () => JSON.parse(localStorage.getItem("deck.first-train.v1"));
      const selected = () => draft()?.querySelector(".editing")?.dataset.line;
      if (selected() !== "sizeKey" || game.querySelector('.pick[aria-pressed="true"]'))
        errors.push("The active line must be clear without suggesting an answer");
      act("auto_stop_mins");
      if (game.querySelector('[data-play="apply"]') || !game.querySelector('[data-play="answer"]'))
        errors.push("Offer a clue and a way to see the fix for a wrong name");
      act("cluster_size");
      const apply = game.querySelector('[data-play="apply"]');
      if (game.dataset.stop !== "lookup" || saved()?.sizeKey !== "auto_stop_mins" ||
          !apply || apply.disabled || !apply.innerText.includes("Apply change") ||
          apply.getBoundingClientRect().bottom > innerHeight || apply.getBoundingClientRect().height < 44)
        errors.push("Selecting a setting must leave the draft unchanged until Apply change");
      act("back");
      if (game.dataset.stop !== "yard" || saved()?.sizeKey !== "auto_stop_mins")
        errors.push("Back did not cancel the proposed name");
      act("timeKey"); act("auto_stop_mins");
      if (!game.querySelector('.commands [data-play="sizeKey"]') || game.querySelector('[data-play="apply"]'))
        errors.push("The correct timer should offer a route to the size line");
      act("back"); act("send");
      const fix = game.querySelector('.commands [data-play="sizeKey"]');
      if (draft()?.querySelector(".problem")?.dataset.line !== "sizeKey" ||
          !game.querySelector(".notice").innerText.includes("2X-Small"))
        errors.push("The file check should point to the size line even when both names match");
      if (fix) fix.click();
      else {
        errors.push("Missing shortcut to repair the size line");
        act("sizeKey");
      }
      act("cluster_size"); act("apply");
      const result = saved();
      if (game.dataset.stop !== "yard" || result.sizeKey !== "cluster_size" ||
          result.timeKey !== "auto_stop_mins" || result.timer !== 10 || !result.copy)
        errors.push("The size edit must change only the name next to 2X-Small");
      act("send");
      if (game.dataset.stop !== "preview") errors.push("Corrected draft cannot reach preview");
    } else if (game.dataset.stop === "preview") {
      const fileText = () => {
        const copy = draft().cloneNode(true);
        copy.querySelectorAll(".gloss").forEach(el => el.remove());
        return copy.textContent.replace(" ↻","").replace("Restore entry","# removed").replace(/\s+/g,"");
      };
      const beforeEdit = fileText();
      const edit = game.querySelector('[data-play="revise"]'), send = game.querySelector('[data-play="review"]');
      if (!edit?.innerText.includes("warehouses.yml") || !send?.innerText.includes("Nao") ||
          !send.querySelector(".nao-thumb") || edit.classList.contains("go") || send.classList.contains("go"))
        errors.push("Missing or leading review choices");
      act("review");
      const clue = game.querySelector(".notice").textContent;
      if (!clue.includes("Nao") || clue.includes("Restore") || !game.querySelector('[data-play="fix"]')) {
        errors.push("Review must offer a clue before the fix");
      } else {
        act("fix");
        if (!game.querySelector(".notice").textContent.includes("Restore")) errors.push("Missing requested fix");
      }
      act("revise");
      if (game.dataset.stop !== "yard" || fileText() !== beforeEdit)
        errors.push("Editing lost the proposed file");
    } else if (game.dataset.stop === "review") {
      if (!game.querySelector(".reviewer") || !game.innerText.includes("Cleared for merge"))
        errors.push("Missing review of the repaired file");
      const lines = JSON.parse(document.querySelector("#first-train-voices").textContent);
      for (const [stop, line] of Object.entries(lines)) {
        const sound = new Audio();
        sound.preload = "metadata";
        const loaded = await new Promise(resolve => {
          const timeout = setTimeout(() => resolve(false), 4000);
          sound.onloadedmetadata = sound.onerror = e => {
            clearTimeout(timeout);
            resolve(e.type === "loadedmetadata");
          };
          sound.src = line.src;
        });
        if (!loaded || !(line.mouth.at(-1)[1] <= sound.duration))
          errors.push("Check the recording and expression times on " + stop);
      }
      act("merge");
      if (game.dataset.stop !== "plan" || game.querySelector(".reviewer") || voice() ||
          !game.querySelector('[data-play="signal"]'))
        errors.push("After approval the fresh plan should have the stage to itself");
      if (!wide && (game.querySelector(".playfield").clientHeight < 220 ||
          game.querySelector("article").getBoundingClientRect().top < innerHeight * .32))
        errors.push("Keep the plan below the bright cab on phones");
    } else if (game.dataset.stop === "dawn") {
      const sky = game.querySelector("canvas.sun");
      if (!sky?.clientWidth || !game.innerText.includes("The first train is away")) {
        errors.push("Missing animated sunrise after dispatch");
      } else {
        const train = game.querySelector(".morning canvas");
        const pixels = canvas => canvas.getContext("2d").getImageData(0, 0, canvas.width, canvas.height).data;
        const before = pixels(sky);
        const cars = train?.clientWidth && pixels(train);
        for (let i = 0; i < 12; ++i) Deck.firstTrain.frame(.05);
        if (!pixels(sky).some((v, i) => v !== before[i])) errors.push("Sunrise is still");
        // A moving sky can mask a frozen train. Check the carriages separately.
        if (!cars) errors.push("Missing train at sunrise");
        else {
          const after = pixels(train);
          let changed = 0;
          for (let i = 0; i < cars.length; i += 4) {
            if (Math.abs(after[i + 1] - cars[i + 1]) > 16 && after[i + 3] > 128) ++changed;
          }
          if (changed < 300) errors.push("The train did not leave the bridge");
        }
      }
      act("again");
      if (game.dataset.stop !== "yard" || !draft()) errors.push("Replay did not open the next draft");
    } else if (game.dataset.stop === "yard") {
      if (!draft()?.querySelector(".removed") || !draft()?.innerText.includes("warehouses.yml"))
        errors.push("Missing original file change");
      act("switch");
      if (!draft()?.querySelector('[data-play="switch"]')?.textContent.includes("Remove entry") ||
          draft()?.querySelector(".removed") || !draft()?.innerText.includes("shared"))
        errors.push("Restoring shared did not preserve the original");
      act("timeKey"); act("auto_stop_mins"); act("apply"); act("timer");
      if (!draft()?.textContent.includes("auto_stop_mins: 10")) errors.push("Timer did not update the file");
    } else {
      const dial = game.querySelector("input");
      for (const minute of [15,9,10,15]) {
        dial.value = minute;
        dial.dispatchEvent(new Event("input"));
        if (game.querySelector(".courier").disabled !== (minute < 15) ||
            game.querySelector(".reading strong").textContent.startsWith("Stopped") !== (minute >= 10))
          errors.push("Dispatch or Auto Stop out of sync at minute " + minute);
      }
    }
    act("exit");
    localStorage.removeItem("deck.first-train.v1");
    if (lesson() !== prior || !Deck.chapters.isOpen() || document.activeElement?.dataset.route !== "first-train")
      errors.push("First Train changed the lesson or lost focus");
  }
  if (name.startsWith("friday-")) {
    const dialog = document.querySelector("#friday-shift[open]");
    if (!dialog || dialog.scrollWidth > dialog.clientWidth || rect("#friday .desk")?.bottom > innerHeight)
      errors.push("Friday desk outside the viewport");
    for (const b of dialog.querySelectorAll("button,input")) {
      const r = b.getBoundingClientRect();
      if (r.height && (r.height < 44 || r.width < 44 || r.left < 0 || r.right > innerWidth))
        errors.push("Friday control size: " + b.innerText);
    }
    const act = key => dialog.querySelector('[data-action="' + key + '"]').click();
    if (name.startsWith("friday-verify-")) {
      if (dialog.querySelector('[data-action="report"]')) errors.push("Can report an unresolved timer");
      act("send"); act("live"); act("send-live"); act("radio");
      act("break"); act("skip"); act("report");
      if (!visible('#friday [data-action="again"]')) errors.push("Missing Friday debrief");
    }
    act("map");
    if (dialog.open || !Deck.chapters.isOpen() || Deck.current().id !== "undo" ||
        document.activeElement?.dataset.route !== "friday") errors.push("Friday moved the chapter or lost map focus");
  }
  if (name.startsWith("walk-ticket-")) {
    const title = rect("#card .cd-title");
    if (!document.body.matches(".station-title[data-card=ticket]") || !Deck.world.ok ||
        !document.getElementById("shiftGuide").naturalWidth || !visible("#card [data-tr=open]") ||
        !visible("#controls") || Deck.test.state().errors.length || !title || (!wide && title.top < 210)) errors.push("Ticket or platform missing");
  } else if (/^(deck|walk|review|final-check)-/.test(name)) {
    const uniforms = window.Deck?.world?.sky?.material.uniforms;
    const expected = name.startsWith("deck-") ? "signal" : name.startsWith("review-") ? "junction" : name.startsWith("final-check-") ? "sunrise" : name.split("-")[1];
    const view = uniforms?.uViewB?.value?.image;
    if (!view?.naturalWidth || view.dataset.view !== expected || uniforms.uBlend.value !== 1 ||
        !view.dataset.stations.split(" ").includes(Deck.current().station) || Deck.test.state().errors.length)
      errors.push("Missing 3D view " + expected);
    const back = rect("#returnCourse");
    if (!back || back.height < 44 || (!name.startsWith("deck-") && !visible("#controls"))) errors.push("Missing tour controls");
  }
  if (name.startsWith("walk-dispatch-")) {
    if (!visible("#journey") || getComputedStyle(document.querySelector("#labels")).visibility !== "hidden")
      errors.push("Old diagram still visible");
    if (name.includes("-file-")) {
      const write = document.querySelector(".ledger .write"), preview = document.querySelector(".ledger .example");
      if (!write || !preview || visible("#b-next") || visible(".ledger .forward") || visible("#boards .pp, #dock .pp"))
        errors.push("File must have one action");
      if (rect(".ledger .write")?.height < 44 || rect(".ledger .example")?.height < 44) errors.push("Small file control");
      preview?.click();
      const lines = Array.from(document.querySelectorAll(".ledger .proof code"), item => item.textContent);
      if (!visible(".proof") || !lines[0]?.startsWith("  data-science:") || !lines[1]?.startsWith("    cluster_size:") ||
          !lines[2]?.startsWith("    auto_stop_mins:") || Deck.didIt() !== null || visible(".ledger .forward"))
        errors.push("Example changes progress or loses YAML indentation");
      preview?.click();
      if (!visible(".ledger .write") || visible(".proof")) errors.push("Example won't close");
    }
    if (name.includes("-engine-") && !visible("#journey .warehouse-state")) errors.push("Missing warehouse state");
  }
  if (name.startsWith("walk-sunrise-")) {
    const card = document.querySelector("#card"), primary = [...card.querySelectorAll(".cd-btns .primary")];
    const r = primary[0]?.getBoundingClientRect();
    if (card.querySelector(".cd-title")?.textContent !== "Mission complete." || card.querySelectorAll(".cd-goals.done .cd-tick").length !== 2 ||
        card.querySelector(".cd-review") || primary.length !== 1 || r.height < 44 || r.bottom > innerHeight || r.right > innerWidth)
      errors.push("The celebration comes first, by itself");
    if (primary[0]?.textContent.trim() !== "Answer the last 3 questions")
      errors.push("The celebration gives the wrong review length");
  }
  if (name.startsWith("final-check-")) {
    const card = document.querySelector("#card");
    const options = [...card.querySelectorAll(".cd-review .ck-opts button")];
    if (!card.querySelector(".ck-count")?.textContent.endsWith("1 OF 3"))
      errors.push("The first question disagrees with the celebration");
    if (card.ariaLabel !== "Final review" || options.length !== 3 ||
        card.querySelector(".cd-title, .cd-save, .cd-btns") || visible("#controls #b-next"))
      errors.push("Final review shares the screen with the summary");
    if (options.some(b => b.getBoundingClientRect().height < 44)) errors.push("Small final choice");
  }
  if (name.startsWith("review-")) {
    const card = document.querySelector("#card");
    const answers = [...card.querySelectorAll(".cd-review .ck-opts button")];
    const plan = name.startsWith("review-plan-");
    if (!visible("#returnCourse span") || !visible("#b-prev") || !visible("#b-terms"))
      errors.push("Missing review navigation");
    if (plan && (card.querySelectorAll(".ck-ctx .ck-l").length !== 3 ||
        [...card.querySelectorAll(".cd-review,.ck-code,.ck-spot,button code")].some(el => el.scrollWidth > el.clientWidth)))
      errors.push("Plan line hidden or clipped");
    if (card.getAttribute("aria-label") !== "Chapter 1 review" || answers.length !== 3 ||
        visible("#card .cd-title") || visible("#card .cd-done")) errors.push("Overlapping assignments");
    for (const b of [...answers, card.querySelector(".ck-skip")]) {
      const r = b.getBoundingClientRect();
      if (r.height < 44 || r.bottom > innerHeight || r.right > innerWidth) errors.push("Review target");
    }
    if (!wide && answers[1].getBoundingClientRect().top < answers[0].getBoundingClientRect().bottom)
      errors.push("Phone answers need their own rows");
  }
  if (name.startsWith("deck-")) {
    if (getComputedStyle(document.querySelector("#labels")).visibility !== "hidden")
      errors.push("Diagram labels cover the opening artwork");
    const start = rect("#card .cd-btns .primary");
    if (!visible("#returnCourse") || !start || start.bottom > innerHeight || start.height < 44) errors.push("Deck navigation");
    for (const part of ["Layered hair", "Signal console", "Monitor housing"]) {
      const mesh = Deck.world.scene.getObjectByName(part);
      if (!mesh?.isMesh || mesh.geometry.attributes.position.count < 100) errors.push("Missing 3D model " + part);
    }
    const scene = Deck.world.scene.getObjectByName("First dispatch");
    if (!scene?.visible || scene.geometry.attributes.position.count !== 129**2 ||
        !scene.material.uniforms.ink.value.image.naturalWidth) errors.push("Missing dispatch portrait");
    checkGuide(scene, () => {
      const f = scene.material.uniforms.frame.value;
      const x = innerWidth * (1 + f.z + .12*f.x) / 2, y = innerHeight * (1 - f.w - .2*f.y) / 2;
      document.elementFromPoint(x, y).dispatchEvent(new MouseEvent("click", {bubbles:true, clientX:x, clientY:y}));
      if (Deck.shift.active) errors.push("Portrait tap opened the shift");
    });
    const sheet = rect("#card .cd-in");
    if (!wide && (!visible("#missionToggle") || rect("#missionToggle").height < 44 ||
        visible(".cd-goals") || !sheet || sheet.top < innerHeight * 0.38 || sheet.bottom > innerHeight + 1)) errors.push("Phone mission covers the model");
    if (wide && !visible(".cd-goals")) errors.push("Desktop mission goals");
  }
  if (name.startsWith("build-code") && !(rect(".workbench")?.left >= rect(".briefing")?.right)) errors.push("Split editor");
  const pixels = async source => {
    const img = new Image();
    img.src = "data:image/webp;base64," + source;
    await img.decode();
    const canvas = document.createElement("canvas");
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, innerWidth, innerHeight);
    return ctx.getImageData(0, 0, innerWidth, innerHeight).data;
  };
  const a = await pixels(before), b = await pixels(after);
  let changed = 0;
  for (let i = 0; i < a.length; i += 4) {
    if (Math.max(Math.abs(a[i]-b[i]), Math.abs(a[i+1]-b[i+1]), Math.abs(a[i+2]-b[i+2])) > 48) changed++;
  }
  // Use the disposable page after the screenshot. Exercise every public title without
  // marking any lessons as visited or running exercises.
  if (name.startsWith("lesson-learn-")) {
    const title = document.querySelector("#lessonTitle");
    const places = new Set();
    for (const id of ALL_LESSONS) {
      lessonBar(id);
      title.textContent = LESSONS[id].title;
      const art = document.querySelector("#lessonHead .arrival");
      const city = document.querySelector("#lessonCity").textContent.split(" · ")[0];
      places.add(getComputedStyle(art).backgroundPosition);
      if (![...cities, "Akihabara"].includes(city) || title.scrollWidth > title.clientWidth + 1 ||
          title.getBoundingClientRect().bottom > rect("#lessonHead").bottom ||
          rect("#stepper").top < rect("#lessonHead").bottom ||
          document.documentElement.scrollWidth > innerWidth) {
        errors.push("Lesson title or place: " + id);
        break;
      }
    }
    if (places.size !== 7) errors.push("Missing city illustration");
    lessonBar(cur.id);
    title.textContent = LESSONS[cur.id].title;
  }
  if (name.startsWith("night-")) {
    const dialog = document.querySelector("#night[open]");
    if (!dialog || !Deck.shift.active || !Deck.world.ok || Deck.test.state().errors.length ||
        !visible("#night .view") || !document.getElementById("shiftGuide").naturalWidth ||
        !document.getElementById("shiftRooms").naturalWidth) errors.push("Missing station art");
    if (/^night-(guide|dawn)-/.test(name)) {
      const view = dialog.querySelector(".view"), stop = dialog.dataset.stop;
      // The shift owns a temporary scene. Observe one render, then restore
      // the renderer before exercising the actual pointer handlers.
      const renderer = Deck.world.renderer, render = renderer.render;
      let actor;
      try {
        renderer.render = scene => { actor = scene.getObjectByName("Station relief"); };
        Deck.shift.frame(0);
      } finally { renderer.render = render; }
      checkGuide(actor, () => {
        const r = view.getBoundingClientRect();
        const point = {clientX: r.x + .6*r.width, clientY: r.y + .34*r.height};
        // Synthetic events have no active pointer to capture.
        view.setPointerCapture = () => {};
        try {
          for (const type of ["pointerdown","pointerup"]) view.dispatchEvent(new PointerEvent(type,point));
        } finally { delete view.setPointerCapture; }
        if (dialog.dataset.stop !== stop || !Deck.shift.active) errors.push("Portrait tap changed the lesson");
      });
    }
    const copy = dialog.querySelector("article");
    if (copy.scrollWidth > copy.clientWidth || copy.scrollHeight > copy.clientHeight + 1 ||
        dialog.scrollWidth > innerWidth || dialog.scrollHeight > innerHeight + 1) errors.push("Shift overflow");
    for (const control of dialog.querySelectorAll("button")) {
      const r = control.getBoundingClientRect();
      if (r.height && (Math.min(r.width,r.height) < 44 || r.x < 0 || r.right > innerWidth ||
          r.bottom > innerHeight || r.top < 0)) errors.push("Shift control " + control.innerText);
    }
    const pick = action => dialog.querySelector('[data-shift="' + action + '"]').click();
    const has = words => { if (!dialog.textContent.includes(words)) errors.push("Missing " + words); };
    if (name.startsWith("night-hall-")) {
      has("Still running");
      for (const choice of ["short","long"]) {
        pick(choice);
        if (!visible('#night [data-shift="find"]')) errors.push("The timer hid the next action");
      }
      has("Still running");
      pick("find");
      if (dialog.dataset.stop !== "1" || !dialog.querySelector(".clue")) errors.push("Missing timer clue");
      pick("short"); has("Stopped 5 minutes ago");
      pick("find");
      if (dialog.dataset.stop !== "2") errors.push("The timer did not lead to the file");
    }
    if (name.startsWith("night-file-")) {
      has("auto_stop_mins"); pick("propose"); has("no code reads auto_stop_min");
      if (dialog.textContent.includes("without its last s")) errors.push("The introduction explains the mistake before the choice");
      pick("fix"); has("20 → 10"); has("still uses 20");
    }
    if (name.startsWith("night-signal-")) {
      const lamp = expected => {
        if (dialog.dataset.signal !== expected) errors.push("Expected " + expected + " lamp");
      };
      lamp("unlit");
      if (dialog.querySelector(".warn,.danger,.signal") || dialog.textContent.includes("1 deletion"))
        errors.push("The plan gives away the decision");
      has("− Delete"); pick("run"); lamp("red"); has("1 deletion"); has("What else");
      if (!visible("#night .clue canvas.reaction.clue")) errors.push("Missing guide clue");
      pick("answer"); has("Pause for review.");
      pick("pause"); lamp("green"); has("0 deletions"); has("Keep");
      if (!visible("#night canvas.reaction.pass")) errors.push("Missing guide nod");
      pick("exit");
      document.querySelector('#card [data-act="start"]').click();
      has("Deletion removed"); lamp("green"); pick("merge"); lamp("unlit"); has("Unconfirmed");
      if (dialog.querySelector(".signal")) errors.push("A waiting run still shows a result");
      pick("notyet"); lamp("unlit"); pick("apply"); has("Check the result"); pick("back"); lamp("unlit");
      pick("pause"); pick("merge"); pick("notyet"); pick("apply"); pick("verify"); has("Timer confirmed");
      pick("next"); has("Shift complete");
    }
    if (name.startsWith("night-dawn-")) {
      pick("again"); pick("next"); pick("exit");
      const resume = document.querySelector('#card [data-act="start"]');
      if (!resume?.textContent.includes("Resume")) errors.push("Missing practice resume");
      resume?.click();
      if (!Deck.shift.active || dialog.dataset.stop !== "1") errors.push("Replay lost its place");
    }
    pick("exit");
    if (Deck.shift.active || document.body.classList.contains("in-shift")) errors.push("Could not leave shift");
    sessionStorage.removeItem("deck.shift.v1");
  }
  if (name.startsWith("deck-")) {
    const entry = document.querySelector('#card [data-act="chapters"]');
    if (!entry || entry.getBoundingClientRect().height < 44) errors.push("Chapter map shortcut");
    entry?.click();
    const planner = document.querySelector("#chapters[open]");
    if (!planner || !Deck.state.paused || planner.scrollWidth > planner.clientWidth)
      errors.push("Chapter map failed to pause the deck or fit the screen");
    for (const game of ["first-train", "night-watch"]) {
      const ticket = planner?.querySelector('[data-route="' + game + '"]');
      if (!ticket || ticket.getBoundingClientRect().height < 44) errors.push("Missing mission on the map: " + game);
    }
    planner?.querySelector('[data-part="path"]')?.click();
    planner?.querySelector('[data-stop="path.15"]')?.click();
    if (!planner?.querySelector('[data-stop="path.15"][aria-pressed=true]') ||
        !planner.querySelector('[data-stop="path.4"][aria-pressed=false]')) errors.push("Chapter stopping points");
    planner?.querySelector('[data-route="close"]')?.click();
    if (Deck.chapters.isOpen() || Deck.current().id !== "mission") errors.push("Cannot dismiss the chapter map");
    const hit = document.querySelector(".dispatch-hit");
    const r = hit?.getBoundingClientRect();
    if (!r || document.elementFromPoint(r.x + r.width/2, r.y + r.height/2) !== hit ||
        visible("#controls")) errors.push("Mission interaction");
    hit?.click();
    const shift = document.querySelector("#night[open]");
    if (!shift || !shift.innerText.includes("Take the ticket")) errors.push("Ticket shortcut");
    shift?.querySelector('[data-shift="exit"]').click();
  }
  if (/^walk-dispatch-(desktop|phone)-/.test(name)) {
    const stations = [...document.querySelectorAll("#journey li button")];
    if (!visible(".ledger .forward") || visible("#b-next") || !visible("#b-tools") ||
        visible("#b-help") || !visible("#map")) errors.push("Request navigation");
    document.querySelector("#b-tools")?.click();
    if (!visible("#b-help") || !visible("#b-terms")) errors.push("Inaccessible tools");
    document.querySelector("#b-tools")?.click();
    if (stations.map(b => b.innerText.replace("⊕","").trim()).join("/") !== "GitHub/Spacelift/Databricks")
      errors.push("Missing illustrated route on step 3");
    for (const button of stations) {
      const r = button.getBoundingClientRect();
      const target = document.elementFromPoint(r.x + r.width/2, r.y + r.height/2);
      if (!button.contains(target) || r.height < 44) errors.push("Cannot tap " + button.innerText);
      button.click();
      if (!visible("#peek") || Deck.test.state().beat !== 1) errors.push("Location help changed step");
      button.click();
    }
    // On a phone the label used to wrap under the arrow while the pull request played.
    let nextWidth;
    for (const progress of [0.5, 1]) {
      await Deck.test.still("path", 9, progress, 2.4);
      const button = rect("#b-next"), label = rect("#b-next .nx-say"), arrow = rect("#b-next svg");
      if (!button || button.height < 44 || !label || !arrow || label.right > arrow.left ||
          [".nx-say", "svg"].some(part => {
            const child = document.querySelector("#b-next " + part);
            const box = child.getBoundingClientRect();
            return !box.width || getComputedStyle(child).visibility !== "visible" ||
              box.left < button.left || box.right > button.right ||
              box.top < button.top || box.bottom > button.bottom ||
              Math.abs(box.y + box.height / 2 - button.y - button.height / 2) > 1;
          }) || (nextWidth && button.width !== nextWidth)) errors.push("Next label or arrow at " + progress);
      nextWidth = button?.width;
    }
    // Follow the real lesson clock from a proposed value to the live warehouse.
    for (const [scene, beat, p, expected] of [
      ["path",14,.22,"Confirmed|Applying|Start"], ["path",14,1,"Confirmed|Applied|Running"],
      ["failed",1,.5,"Checking|10 min"], ["failed",1,1,"5 min|10 min"],
      ["undo",2,.3,"5 → 10 min|Waiting|5 min"], ["undo",2,.58,"5 → 10 min|Applying|Updating"],
      ["undo",2,.8,"5 → 10 min|Finished|10 min"]
    ]) {
      await Deck.test.still(scene,beat,p,2.4);
      const values = [...document.querySelectorAll("#journey .run-evidence b")].map(e => e.textContent);
      if (values.join("|") !== expected) errors.push("Run status " + scene + "." + beat + " at " + p);
      if (scene === "failed" && p === 1) {
        if (visible("#guard") || visible("#ladder") || !visible("#caption")) errors.push("Crowded retry step");
        document.querySelector("#note .n-one .n-more")?.click();
        if (!visible("#guard") || !visible("#ladder")) errors.push("Missing recovery details");
        document.querySelector("#note .n-all .n-more")?.click();
      }
    }
    // Check every actual lesson behind the chapter cards, including the optional section.
    for (const scene of Deck.order) {
      for (const [index, beat] of scene.beats.entries()) {
        if (beat.card || scene.id === "mission") continue;
        const state = await Deck.test.still(scene.id,index,1,2.4,{doit:"wait"});
        const mid = document.querySelector("#mid");
        if (scene.id === "job" && index === 10) {
          const fallback = () => document.querySelector(".default-example b")?.textContent;
          if (fallback() !== "?" || visible("#b-next")) errors.push("Unanswered default");
          await Deck.test.still("job",10,1,2.4,{pick:beat.predict.answer});
          if (fallback() !== "1" || !visible("#choice .why.pass") || !visible("#choice .reaction.pass"))
            errors.push("Missing source value or feedback");
          const why = rect("#choice .why"), options = rect("#choice ol");
          if (why && options && why.bottom > options.top && options.bottom > why.top)
            errors.push("Feedback covers an answer");
        }
        if (state.errors.length || !document.querySelector(".station-lesson #journey") ||
            getComputedStyle(document.querySelector("#labels")).visibility !== "hidden" ||
            mid.scrollWidth > mid.clientWidth + 1 || document.documentElement.scrollWidth > innerWidth ||
            Deck.world.renderer.getContext().getError()) errors.push("Training view " + scene.id + "." + index);
      }
    }
  }
  const percent = 100 * changed / (a.length / 4);
  if (percent > 2) errors.push("Review visual change");
  return { percent: percent.toFixed(2), errors };
}

// Exercise the live deck after capturing the gallery. A still alone cannot verify keyboard
// navigation, the first clue or what happens when a learner comes back to a skipped check.
export async function checkChapterReview() {
  const card = document.querySelector("#card");
  const find = selector => card.querySelector(selector);
  const expect = (ok, reason) => { if (!ok) throw Error(reason); };
  const review = () => expect(card.ariaLabel === "Chapter 1 review" && find(".cd-review") &&
    !find(".cd-title, .cd-youll, .cd-done"), "Review mixes the two requests");
  const intro = () => expect(card.ariaLabel === "Chapter 2" && find(".cd-youll") &&
    !find(".cd-review") && card.querySelectorAll(".chapter-stops.week li").length === 5 &&
    find(".cd-scroll").scrollWidth <= find(".cd-scroll").clientWidth, "Missing or clipped on-call schedule");
  const take = () => find('[data-ck="take"]').click();
  review();
  find('[data-ck="skip"]').click();
  intro();
  take();
  review();
  Deck.nav.next();
  intro();
  take();
  review();
  const question = find(".ck-q");
  question.focus();
  question.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
  expect(document.activeElement.closest(".ck-opts"), "Arrow missed the first answer");
  const ids = Deck.ui.checkState().ids;
  const step = Deck.current().beats[0];
  const expected = ids[0] === step.checkHard[0] ? step.checkHard : step.check;
  expect(ids.length === expected.length && expected.every(id => ids.includes(id)), "Missing review questions");
  const pick = index => find('[data-ck="pick"][data-i="' + index + '"]').click();
  for (const id of ids) {
    review();
    const item = Deck.checks.byId(id);
    if (id === ids[0]) {
      pick((item.answer + 1) % item.options.length);
      if (Deck.ui.mode() === "hard") {
        expect(find('[data-ck="hint"]') && !find('[data-ck="show"]') && !find(".ck-next"), "Hard gave help before it was requested");
        find('[data-ck="hint"]').click();
      }
      expect(find(".ck-fb .reaction.clue") && !find(".ck-next"), "Expected a clue before the answer");
    }
    pick(item.answer);
    expect(find(".right") && find(".ck-next"), "Missing feedback after " + id);
    await Promise.resolve(); // allow the course shell to group replay links
    if (find(".ck-links")) {
      const toggle = find(".ck-expand");
      expect(toggle && find(".ck-links").hidden, "Replay links obscure the answer");
      toggle.click();
      expect(!find(".ck-links").hidden && toggle.ariaExpanded === "true", "Replay links did not open");
      toggle.click();
      expect(find(".ck-links").hidden, "Replay links did not close");
    }
    find(".ck-next").click();
  }
  intro();
  expect(find(".cd-btns .primary") === document.activeElement, "Lost focus after the review");
  expect(!find('[data-ck="take"]'), "Review forgot an answer");
  find(".cd-btns .primary").click();
  const state = Deck.test.state();
  expect(state.id === "failed" && state.beat === 0 && !state.errors.length, "Chapter 2 did not start");

  // A wide screen puts the previous example in a separate panel. It lists the answer.
  await Deck.test.still("deep", 5, 1, 2.4, { pick: null });
  Deck.test.live();
  const example = document.querySelector(innerWidth >= 1000 ? "#boards" : "#mid");
  const visible = () => getComputedStyle(example).visibility === "visible";
  expect(visible(), "Missing example before the question");
  Deck.nav.next();
  const sheet = document.querySelector("#cksheet:not([hidden]) .ck[data-q]");
  expect(sheet && !visible(), "The previous example answers the question");
  sheet.querySelector(".ck-skip").click();
  expect(visible(), "The example did not return after Skip");
}

export async function compare(send, gallery, name, data) {
  mkdirSync(output, { recursive: true });
  const before = readFileSync(join(gallery, name + ".webp"));
  const args = JSON.stringify([name, places, before.toString("base64"), data]);
  const r = await send("Runtime.evaluate", { expression: `(${inspect})(...${args})`, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(name + ": " + r.exceptionDetails.exception?.description);
  const { percent, errors } = r.result.value;
  for (const [side, bytes] of [["reference", before], ["candidate", Buffer.from(data, "base64")]]) {
    writeFileSync(join(output, name + "-" + side + ".webp"), bytes);
  }
  const summary = [name, percent + "% changed", ...errors].join(" · ");
  console.log(summary);
  if (errors.length) process.exitCode = 1;
  rows.push(`<section><h2>${summary.replaceAll("&", "&amp;").replaceAll("<", "&lt;")}</h2>
    <img alt="Reference" src="${name}-reference.webp"> <img alt="Candidate" src="${name}-candidate.webp"></section>`);
}

export function report() {
  if (rows.length !== reference.size) throw new Error("A reference screen is missing");
  writeFileSync(join(output, "index.html"), `<!doctype html><meta charset="UTF-8"><title>Daily Drill design review</title>
    <style>body{font:16px system-ui;margin:2rem}section{margin:3rem auto}img{width:49%;max-height:90vh;object-fit:contain}</style>
    <h1>Daily Drill design review</h1><p>Reference on the left, current build on the right.</p>${rows.join("")}`);
  console.log("Review the pairs in .drill/design-review/index.html");
}
