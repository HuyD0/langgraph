// 60-deeper.js: Go deeper, under the hood (ROUND8-OVERVIEW 8, deep.0 to deep.7; Version 12,
// ROUND8.md D51 point 3). Optional, after Mission complete: reached by the final card's Go deeper ›
// (its Next) or a link (#deep). No goal ring, no clock, no cost counter, no creature, no move, no
// "Think first", no ⊕; the story's checks never lean on it. Its own count in the top line ("3 of 8").
// (V9, ROUND8.md D57: deep.7, reading a run, is its last step and holds its check)
// Words: ROUND8-OVERVIEW.md section 8, exactly. Pictures: design/ROUND8-VISUAL.md section 3 (Go
// deeper) and section 4 (P13 to P16). Facts: content/FACTS-SURFACES.md section 16 only; every host
// and id a placeholder (<workspace-url>, 0000000000000002); the sign-in a dim "signed in", never a
// header or a token.
(() => {
  const U = Deck.util, PL = Deck.place;
  const camAt = PL.camAt, PHS = PL.phonePoseAt;
  const CAM = (look, d, el, az, phone, fog) => ({ pos: camAt(look, d, el, az), look, fov: 34, fog: fog || [34, 136], phone });
  const MADE = { exist: 1, record: 1, state: "running" };
  const CAMS = {
    // deep.0: the service pile's plug close, the arch behind it; a phone: the plug above the card
    plugClose: CAM([-2.4, 0.9, 1.1], 5.6, 12, -22, PHS([-2.6, 0.8, 1.2], 10, 18, -40, -200)),
    // deep.1 to deep.4: the plug at the lower left, the arch in the middle, dev-data-science at the right,
    // all under the docked screen, the arch's face a little to you; a phone: the same line, further
    apiGate: CAM([-0.75, 0.5, 0.6], 11, 16, -24, PHS([-1.3, 0.6, 0.85], 17, 20, -36, -10)),
    // deep.3: the same, nearer the pile (the two chips that meet there)
    // (Version 12 review: a phone keeps the service pile whole, where the "0" meets the file's "10")
    apiGateRead: CAM([-1.0, 0.5, 0.7], 10.5, 16, -24, PHS([-2.2, 0.6, 1.1], 13, 24, -30, 20)),
    // deep.4: the same, nearer the warehouse (its two new slots)
    apiGateEdit: CAM([-0.45, 0.55, 0.5], 10.5, 17, -24, PHS([-0.6, 0.6, 0.45], 14.5, 21, -36, -10)),
    // deep.5: the plug and the road to the arch, from a little above
    // (Version 12 review: a phone looks at the middle of the stones, the plug above them)
    lacks: CAM([-2.1, 0.0, 1.8], 9, 32, -22, PHS([-1.75, 0.3, 1.95], 11, 46, 30, -20)),
    // deep.6: both small things by dev-data-science, the pile and the small record card beside it; a
    // phone looks along the line from the pile's side (its screen is a strip here: the check's
    // sheet rises in the hold, under the two small things)
    // (Version 12 review: a phone looks at the two small things side by side, each under its label)
    twoWays: CAM([0.4, 0.3, 1.6], 13, 30, -16, PHS([2.85, 0.4, 1.0], 10.5, 28, 22, -20)),
    // (V9, ROUND8.md D57) deep.7: the service pile close, your Spacelift desk in front (the place's
    // tested "stack" pose and its phone pose)
    readRun: PL.cams.stack,
  };

  // the screens: the deck's own drawings of a request and its answer, the one or two fields that
  // matter banded; each row a string or { t, dim, hot, typed, gloss, wide, phone }
  const row = (t, o) => Object.assign({ t }, o || {});
  // (a screen's own rows are its code: drawn as they are, so the backticks are taken out; a gloss is
  // the deck's words, where `code` is marked)
  const bare = (rows) => rows.map((r) => Object.assign({}, r, { t: String(r.t).replace(/`/g, "") }));
  const screen = (title, tag, wide, phone, titlePhone) => ({ kind: "card", zone: null, title, titlePhone, tag, clock: "", lines: bare(wide), phone: bare(phone), strip: [] });
  const CREATE = "`POST https://<workspace-url>/api/2.0/sql/warehouses`";
  const READ = "`GET https://<workspace-url>/api/2.0/sql/warehouses/0000000000000002`";
  const EDIT = "`POST https://<workspace-url>/api/2.0/sql/warehouses/0000000000000002/edit`";
  // the captured plan lines (never retyped): the drift Tuesday's click made, chapter 2's change
  const planLine = (key, n) => {
    const l = Deck.lines ? Deck.lines(key, [[n, n]]) : null;
    return l && l[0] ? String(l[0].t).trim().replace(/\s{2,}/g, " ") : "";
  };
  let SCR = null;

  Deck.place.stop({
    id: "deep",
    station: "deep",
    stationName: "Go deeper",
    title: "Go deeper",
    zone: "databricks",
    optional: true,
    cams: CAMS,
    beats: [
      {
        words: "Go deeper: the API, and how to read a run.",
        mood: "hood",
        cam: "plugClose",
        zone: "spacelift",
        dur: 6,
        card: {
          kind: "chapter",
          optional: true,
          header: "GO DEEPER · OPTIONAL",
          title: "Go deeper: the API, and reading a run",
          youll: "The requests the provider sends to Databricks for your warehouse, what to do when it has no resource you need, and how to read a run's status.",
        },
      },
      {
        words: "The provider calls Databricks' API.",
        objective: "Watch: how the provider talks to Databricks",
        map: ["go plug", "go analytics", "go none"], // the minimap (34-map.js, D54)
        // (D154) sentences with their verbs: it read "One API call each to create, ..." and "REST is its
        // style, one address per kind of thing"
        // (D155) as far as it is true: a create sends its POST, then reads the warehouse until it is `RUNNING`
        // (deep.2), so "takes one API call" and "sends one web request" said more than happens
        caption: "Each create, read, edit or delete starts with one API request.",
        note: "Each time Terraform makes, reads, edits or deletes a warehouse, the provider sends web requests. They go to Databricks' API, the web addresses a program calls; its style is REST, with one address for each kind of thing.",
        mood: "hood",
        cam: "apiGate",
        zone: false,
        path3: [2, 3], // (review) a plan in Spacelift reading Databricks
        dur: 11,
        // (D175) its word "API" is job.3's now, where the provider is met (a word is taught once, where it is first
        // needed); this step's note still says what Databricks' API is, and that its style is REST
      },
      {
        words: "The provider creates the warehouse with one POST request.",
        objective: "Watch: the request that made the warehouse",
        map: ["go plug", "go analytics", "go none"], // the minimap (34-map.js, D54)
        caption: "The entry's `cluster_size` keeps its name all the way to the request.",
        // (D154) what the request creates, said: it read "this POST, the request that creates: the entry's
        // values in JSON" ("then" gave way, so the note keeps to 40 words)
        note: "Chapter 1's apply sent this POST, which creates a warehouse from the entry's values in JSON, a plain text format. Databricks answered with the warehouse's id, which Terraform records in state. The provider reads the warehouse until it is `RUNNING`.",
        mood: "hood",
        cam: "apiGate",
        zone: false,
        path3: [2, 3], // (review) a plan in Spacelift reading Databricks
        dur: 11,
      },
      {
        words: "A plan reads each warehouse first, so it can find drift.",
        objective: "Watch: how a plan reads each warehouse",
        map: ["plan analytics~drift:analytics"], // the minimap (34-map.js, D54)
        caption: "`GET` only reads; then the plan shows `~ auto_stop_mins = 0 -> 10`.",
        note: "Before planning, the provider reads each warehouse through the API. After Tuesday's change in the UI, Databricks answered `\"auto_stop_mins\": 0`; the file said 10. So the plan noted a change made outside Terraform and planned `0 -> 10`.",
        mood: "hood",
        cam: "apiGateRead",
        zone: false,
        path3: [2, 3], // (review) a plan in Spacelift reading Databricks
        dur: 10,
      },
      {
        words: "The apply's edit request carries every setting.",
        objective: "Watch: the edit request for more clusters",
        caption: "Chapter 2's `~ max_num_clusters = 1 -> 3` went as one edit request.",
        note: "For the entry's `max_clusters: 3`, the apply sent one edit request with every value your code sets, not only the new `max_num_clusters` 3. Databricks answered with an empty `{}`. An edit changes the same warehouse in place.",
        mood: "hood",
        cam: "apiGateEdit",
        zone: false,
        path3: [2, 3], // (review) a plan in Spacelift reading Databricks
        dur: 10,
      },
      {
        words: "When the provider lacks a resource, try these in order.",
        objective: "Watch: what to try when a resource is missing",
        caption: "Look inside the Databricks provider before using other tools.",
        note: "First, search a newer provider version's changelog for the setting. Then look for another resource that covers it, or a data source if you only read it. If none fits, ask in a feature request on the provider's project.",
        mood: "hood",
        cam: "lacks",
        zone: false,
        path3: [2, 3], // (review) a plan in Spacelift reading Databricks
        dur: 11,
        term: {
          word: "data source",
          means: "a read-only block in Terraform code: it reads something that exists and never changes it",
        },
      },
      {
        words: "A plan cannot see a value set outside a resource.",
        objective: "Watch: the values a plan cannot see",
        map: ["fog script", "plan yard"], // the minimap (34-map.js, D54)
        // (D154) as far as it is true: "only resources are in state" was not (state also keeps what data
        // sources read, and outputs); what a plan cannot see is a change no state entry tracks
        caption: "A plan checks what is in state, and a script's change is not in state.",
        // (D146) and how one made by clicking comes into state, which Go deeper's H11 asks
        // (D147) on the step's own thread, what is not in state: the script's change, then the warehouse made
        // by clicking, which stays outside it until an `import` block adds it (a sentence of its own, it read
        // as a second idea that answered another question)
        note: "A generic REST provider makes a resource, in state, so each plan reads it. A script's change is not in state, so no plan sees it. A warehouse made by clicking isn't in state until an `import` block adds it.",
        mood: "hood",
        cam: "twoWays",
        zone: false,
        path3: [2, 3], // (review) a plan in Spacelift reading Databricks
        dur: 12,
        term: [{
          word: "generic REST provider",
          means: "a community-made plugin that calls any API address you give it; you write each call and its JSON",
        }, {
          // (D146) H11's answer said it only in its why
          word: "import block",
          means: "a few lines of Terraform that add something that already exists, like a warehouse made by clicking, to state, so plans see it from then on",
        }],
      },
      {
        // (V9, ROUND8.md D57, brief C.10) reading a run: the three states a newcomer meets, and the
        // policies (no ⊕ on an optional stop: the build refuses one, so the policies are the screen's
        // last row)
        words: "A run's status says what it is waiting for.",
        objective: "Read what a run is waiting for",
        caption: "Queued, Unconfirmed, Failed: what each means, and what to do.",
        note: "A run is Queued behind another run, on its stack or the foundation stack, often left Unconfirmed. Unconfirmed waits for a teammate's Confirm. Failed: its log names the step, and the error or the policy that stopped it.",
        mood: "spacelift",
        cam: "readRun",
        zone: "spacelift",
        dur: 12,
        check: ["C3.2", "F6", "D1", "D2", "D3", "D4", "D5"], // (D125) C3.2 and F6 from chapter 3's sheet (it keeps six)
        checkHard: ["H19", "H15", "H11", "H36"], // (D125) from chapter 3's Hard sheet. (D162) H20 retired; H36 in H34's place
        // (D171) the sheet's line over its first question, as every other sheet has: its questions look back on Go
        // deeper, the week on call (D1's Tuesday) and your own ticket (H19), which the step's headline does not say
        ticket: "questions on Go deeper, your week on call and your ticket.",
        recap: "The provider turns each resource into API calls. A plan reads every resource first, so it finds drift. A run's status says what it waits for.",
      },
    ],
    update(s, o) {
      SCR = Deck.screens;
      const p = s.p, b = s.beat, phone = o.isPhone(), P = o.deepPts;
      const up = (pt, dy) => [pt[0], pt[1] + (dy == null ? 0.32 : dy), pt[2]];
      const back = P.out.slice().reverse();
      // the world as Mission complete left it: both warehouses running, tagged, on record
      o.units.analytics.set(MADE);
      o.units.shared.set({ state: "running" });
      o.tags(1, 0, false);
      o.focus({ spacelift: 1, databricks: 1, azure: 0.45, github: 0.2 });
      o.change.record({ shared: 1, analytics: 1 });

      if (b === 0) {
        // a closer look at the plug: what does it send? Its far side glows, then the arch draws
        // itself at the yard's crossing, from one foot to the other
        o.subject(["stack.service", "plug"], 0.25);
        o.plug(1, U.seq(p, 0.15, 0.5));
        o.arch(1, U.seq(p, 0.5, 0.85), 0);
        o.label("plug", p > 0.12 ? "the provider · what does it send?" : 0);
        return;
      }
      if (b === 7) {
        // (V9, D57) the service stack and its runs: each state lights its row in turn; the stack
        // brightens with each, the policies' row last
        o.focus({ spacelift: 1, databricks: 0.4, azure: 0.3, github: 0.3 });
        o.subject(["stack.service"], 0.2);
        const n = p < 0.1 ? 0 : p < 0.34 ? 1 : p < 0.58 ? 2 : p < 0.8 ? 3 : 4;
        o.stack("service", 0.4 + 0.6 * Math.sin(Math.PI * U.seq(p, 0.1, 0.8)));
        o.label("service", 1);
        o.screen.show(SCR.card({ title: "reading a run", tag: "an illustration", n, hot: n >= 1 && n <= 3 ? n - 1 : undefined,
          rows: [
            { name: "Queued", t: "it waits for a run on this stack, or on the foundation stack", wide: ["find it, and have it confirmed or discarded"], id: "run-q" },
            { name: "Unconfirmed", t: "waits for a teammate's Confirm; none applies on its own", wide: ["that is how __DECK_ENV_DEV__'s stacks are set"], id: "run-u" },
            { name: "Failed", t: "its log names the step, and the error or the policy", wide: ["a failed run holds nothing: fix it, then start a new run"], id: "run-f" },
            { name: "policies", t: "rules every run must pass, written in Rego code", wide: ["your team helps write the Databricks stacks' policies"], id: "run-p" },
          ] })).from(null);
        return;
      }
      // (dev-shared, not in the subject, dims hard: the calls go to dev-data-science)
      o.subject(["stack.service", "plug", "unit.analytics"], 0.12);
      o.plug(1, 0.6);
      o.arch(1, 1, b === 1 ? 1 : 0.4);
      // (a phone: the headline and the screen's title name the API; the label would crowd the chips)
      o.label("arch", b <= 4 && !phone ? 1 : 0);

      if (b === 1) {
        // every dot you have watched was a call through one door: four of them, each wearing its
        // method chip, each lighting its row as it passes the arch
        const T = [0.12, 0.3, 0.48, 0.66, 0.84];
        const seg = (i) => U.seq(p, T[i], T[i + 1]);
        const lit = [0, 1, 2, 3].filter((i) => seg(i) >= (i === 3 ? 0.9 : 0.45)).length;
        const CALLS = [
          { words: "POST", kind: "write", way: P.out },
          { words: "GET", kind: "read", way: P.out, back: true },
          { words: "POST …/edit", kind: "write", way: P.out },
          { words: "DELETE", kind: "write", way: P.gate, color: "muted" },
        ];
        CALLS.forEach((c, i) => {
          const k = seg(i);
          // at rest: the chips in a column beside the arch, in the order they went
          const rest = [P.arch[0] + 0.55, P.arch[1] + 1.25 - 0.36 * i, P.arch[2] + 1.25];
          if (k <= 0) return;
          // (a phone: a chip goes once it has passed; the screen lists all four)
          if (k >= 1) return void (phone ? 0 : o.method(i, c.words, rest, 1));
          if (c.back) {
            const k1 = U.seq(k, 0, 0.5), k2 = U.seq(k, 0.5, 1);
            const at = k2 > 0 ? o.along(back, k2) : o.along(c.way, k1);
            o.call(k2 > 0 ? back : c.way, k2 > 0 ? k2 : k1, c.kind, c.color);
            o.method(i, c.words, up(at), 1);
          } else {
            // the delete stops at the arch and fades: no warehouse is deleted here
            const a = c.color === "muted" ? 1 - U.seq(k, 0.85, 1) : 1;
            o.call(c.way, Math.min(k, 0.98), c.kind, c.color);
            o.method(i, c.words, up(o.along(c.way, k)), a);
          }
        });
        o.label("plug", p < 0.84 ? "the provider" : 0);
        o.units.analytics.name(false);
        const R4 = [
          row("create · `POST …/sql/warehouses`", { wide: "create · `POST /api/2.0/sql/warehouses`" }),
          row("read · `GET …/sql/warehouses/{id}`", { wide: "read · `GET /api/2.0/sql/warehouses/{id}`" }),
          row("edit · `POST …/{id}/edit`", { wide: "edit · `POST /api/2.0/sql/warehouses/{id}/edit`", gloss: "Databricks' edit call is a POST request" }),
          row("delete · `DELETE …/sql/warehouses/{id}`", { wide: "delete · `DELETE /api/2.0/sql/warehouses/{id}`" }),
        ];
        const now = lit < 4 ? lit : -1;
        const lines = (wide) =>
          R4.map((r, i) => ({ t: wide ? r.wide : r.t, dim: i >= lit, hot: i === now - 1 && lit < 4 ? "plain" : undefined, gloss: wide ? r.gloss : undefined, id: "call-" + i }));
        o.screen.show(screen("a warehouse, through the API", "an illustration",
          lines(true).concat([{ t: "the Terraform Registry's `databricks_sql_endpoint` page links to it: API Documentation, at the top", dim: true, id: "api-doc" }]),
          lines(false))).from(null);
        return;
      }

      if (b === 2) {
        // a request goes out, the warehouse is made, and its id comes back to be written down
        const go = U.seq(p, 0.12, 0.45), make = U.seq(p, 0.45, 0.62), rep = U.seq(p, 0.62, 0.78), rd = U.seq(p, 0.78, 0.96);
        if (go > 0 && go < 1) {
          const at = o.along(P.out, go);
          o.call(P.out, go, "write");
          o.entry(up(at, 0.22), { bars: 3, blueBar: -1, label: "request", s: phone ? 0.62 : 0.5 });
          o.method(0, "POST", up(at, 0.78), 1);
        }
        // chapter 1's dashed outline turns solid from the bottom up (path.7, short)
        const m = o.seq.create.at(make);
        const unit = Object.assign({}, m.unit, { record: 0, query: 0 });
        if (!(unit.exist > 0)) unit.plan = 1;
        if (rd >= 1) Object.assign(unit, { state: "running" });
        else if (make >= 1) Object.assign(unit, { state: "starting" });
        o.units.analytics.set(unit).name(make > 0.3 ? (rd >= 1 ? "dev-data-science · Running" : "dev-data-science") : false);
        o.change.record({ shared: 1, analytics: rep >= 1 ? 1 : 0 });
        // the reply chip "id" rides back through the arch to the pile, where Terraform records it
        if (rep > 0 && rep < 1) o.say(0, "reply: its id", up(o.along(back, rep), 0.3), 1);
        if (rep >= 1) o.say(0, "reply: its id · recorded", up(P.plug, 0.75), 1);
        // two reads go out and back until it is Running
        if (rd > 0 && rd < 1) {
          const r1 = U.seq(rd, 0, 0.5), r2 = U.seq(rd, 0.5, 1);
          const kk = r2 > 0 ? r2 : r1;
          o.call(P.out, U.seq(kk, 0, 0.5), "read");
          o.call(back, U.seq(kk, 0.5, 1), "read");
        }
        o.label("plug", rep > 0 ? 0 : "the provider");
        const replyOn = rep >= 1;
        const body = (wide) => [
          { t: wide ? CREATE : "`POST …/api/2.0/sql/warehouses`", gloss: wide ? "signed in as the stacks' own account" : undefined, id: "req" },
          { t: '`"name": "dev-data-science",`', id: "f-name" },
          { t: '`"cluster_size": "2X-Small",`', gloss: "your `cluster_size`", hot: go > 0 && !replyOn ? "plain" : undefined, id: "f-size" },
          { t: '`"auto_stop_mins": 10,`', gloss: "your `auto_stop_mins`", id: "f-stop" },
        ].concat(wide
          ? [{ t: '"min_num_clusters": 1, "max_num_clusters": 1,', dim: true }, { t: '"enable_serverless_compute": true, "warehouse_type": "PRO",', dim: true }, { t: '"tags": { "custom_tags": [ { "key": "env", "value": "__DECK_ENV_DEV__" } ] }', dim: true }]
          : [{ t: "`…`", dim: true }])
          .concat([{ t: 'reply · `{ "id": "0000000000000002" }`', hot: replyOn ? "plain" : undefined, wait: !replyOn, id: "reply" }])
          .concat(wide ? [{ t: "then: read until `RUNNING`; if that fails, delete it again", dim: true, wait: rd <= 0 }] : []);
        o.screen.show(screen("create · Databricks REST API", "sample request", body(true), body(false))).from(null);
        return;
      }

      if (b === 3) {
        // the plan asks the warehouse, then compares: the answer differs from the file. A white
        // dot goes out, comes back amber carrying "0", and comes to rest beside the entry tile's
        // "10" (what the file says) with an amber dash between them. A read changes nothing: only
        // the dot moves
        const go = U.seq(p, 0.12, 0.32), come = U.seq(p, 0.32, 0.5), meet = U.seq(p, 0.5, 0.72);
        const SE = o.spot("service.entry");
        const tileTop = [SE[0], SE[1] + (phone ? 0.5 : 0.42), SE[2]];
        const zeroAt = [SE[0] + (phone ? 1.25 : 1.05), SE[1] + 0.55, SE[2] - 0.15];
        o.entry("service.entry", { s: phone ? 1.05 : 0.9, label: p > 0.08 ? "file: `10`" : 0 });
        if (go > 0 && go < 1) {
          o.call(P.out, go, "read");
          o.method(0, "GET", up(o.along(P.out, go), 0.3), 1);
        }
        if (come > 0 && come < 1) {
          o.call(back, come, "read", "warn");
          o.say(0, "`0`", up(o.along(back, come), 0.3), 1, "warn");
        }
        // at the pile, the answer meets what the file says, side by side, an amber dash between
        if (come >= 1) {
          const k = U.inOut(U.seq(meet, 0, 0.6));
          const from = up(P.plug, 0.3);
          o.say(0, meet > 0.6 ? "`0` · from Databricks" : "`0`", [U.lerp(from[0], zeroAt[0], k), U.lerp(from[1], zeroAt[1], k), U.lerp(from[2], zeroAt[2], k)], 1, "warn");
          if (meet > 0.6) o.change.link([[tileTop[0] + 0.3, tileTop[1] - 0.15, tileTop[2]], [zeroAt[0] - 0.2, zeroAt[1] - 0.3, zeroAt[2]]], U.seq(meet, 0.6, 1), { color: "hint", dash: true, thickness: phone ? 0.06 : 0.035, alpha: 1 });
        }
        if (meet > 0.6) o.change.thread("analytics", 1, U.seq(meet, 0.6, 1));
        o.units.analytics.name(false);
        o.label("plug", go <= 0 ? "the provider" : 0);
        const ans = come >= 1;
        // (a real refresh heads the plan with Terraform's note; the captures, from tests, have none)
        const noted = (wide) => ({ t: wide ? "Note: Objects have changed outside of Terraform" : "Objects have changed outside of Terraform", dim: true, wait: meet < 0.6, id: "plan-note" });
        const body = (wide) => [
          { t: wide ? READ : "`GET …/sql/warehouses/0000000000000002`", gloss: wide ? "signed in as the stacks' own account" : undefined, id: "req" },
        ].concat(wide ? [{ t: '`"name": "dev-data-science",`', dim: true, id: "f-name" }] : [])
          .concat([
            { t: '`"auto_stop_mins": 0,`', hot: ans ? "amber" : undefined, gloss: "the file says 10", id: "f-stop" },
            { t: '`"state": "RUNNING",`', dim: true, id: "f-state" },
          ])
          .concat(wide ? [{ t: "`…`", dim: true }] : [])
          .concat([
            noted(wide),
            { t: planLine("plan-hand-change-analytics", 10), lang: "plan", wait: meet < 0.6, hot: meet >= 0.9 ? "plain" : undefined, id: "plan-line" },
          ])
          .concat(wide ? [{ t: "if the warehouse is gone, the read drops it from state and the plan proposes it again", dim: true }] : []);
        o.screen.show(screen("read · Databricks REST API", "sample reply", body(true), body(false))).from(null);
        return;
      }

      if (b === 4) {
        // one full form goes out with one line changed, and the same warehouse makes room
        const go = U.seq(p, 0.12, 0.5), fx = U.seq(p, 0.5, 0.7), rep = U.seq(p, 0.66, 0.85);
        if (go > 0 && go < 1) {
          const at = o.along(P.out, go);
          o.call(P.out, go, "write");
          // (a phone: the form card alone, larger; its chip says what it is)
          o.entry(up(at, 0.22), { bars: 4, blueBar: 2, label: phone ? 0 : "edit · all your settings", s: phone ? 0.85 : 0.5 });
          o.method(0, "POST …/edit", up(at, 0.78), 1);
        }
        // changed in place: its edges flash amber; no dashed twin, the spare bay stays dark
        o.units.analytics.set({ differs: Math.sin(Math.PI * fx) });
        o.slots(U.seq(p, 0.62, 0.72));
        if (rep > 0 && rep < 1) o.say(0, "`{}`", up(o.along(back, rep), 0.3), 1);
        if (rep >= 1) o.say(0, "`{}`", up(P.plug, 0.6), 1);
        o.units.analytics.name(p > 0.62 ? "same warehouse · up to 3" : false);
        o.label("plug", go <= 0 ? "the provider" : 0);
        const sent = go > 0, done = rep >= 1;
        const body = (wide) => [
          { t: wide ? EDIT : "`POST …/0000000000000002/edit`", gloss: wide ? "signed in as the stacks' own account" : undefined, id: "req" },
          { t: '`"name": "dev-data-science",`', dim: true, id: "f-name" },
          { t: '`"cluster_size": "2X-Small",`', dim: true, id: "f-size" },
          { t: '`"max_num_clusters": 3,`', typed: true, hot: sent ? "plain" : undefined, gloss: "the change", id: "f-max" },
          { t: '`"auto_stop_mins": 10,`', dim: true, id: "f-stop" },
          { t: "`…`", dim: true },
        ].concat(wide ? [{ t: '"min_num_clusters": 1, "warehouse_type": "PRO", "tags": …', dim: true }] : [])
          .concat([{ t: "reply · `{}`", gloss: "done: no new warehouse", wait: !done, id: "reply" }])
          .concat(wide ? [{ t: planLine("plan-max-clusters-3", 11), lang: "plan", dim: true, id: "plan-line" }] : []);
        o.screen.show(screen("edit · Databricks REST API", "sample request", body(true), body(false))).from(null);
        return;
      }

      if (b === 5) {
        // nothing to plug into, then an ordered way forward, mostly on the main road: a dashed
        // blue thread from the code card reaches for the plug, finds no resource, sags and fades;
        // then the stones light in turn
        o.subject(["stack.service", "plug"], 0.25);
        o.arch(0.5, 1, 0);
        o.codeCard("service.code", { sockets: { size: 1, auto_stop_mins: 1, max_clusters: 1 } });
        const reach = U.seq(p, 0.12, 0.3), sag = U.seq(p, 0.3, 0.42);
        const cardPt = [-3.2, 1.05, 1.0];
        if (reach > 0 && sag < 1) {
          const end = [U.lerp(cardPt[0], P.plug[0] + 0.25, U.out(reach) * 0.85), U.lerp(cardPt[1], P.plug[1] + 0.1, U.out(reach) * 0.85) - 0.35 * U.inOut(sag), U.lerp(cardPt[2], P.plug[2], U.out(reach) * 0.85)];
          o.change.link([cardPt, end], 1, { color: "accent", dash: true, thickness: phone ? 0.06 : 0.035, alpha: 0.95 * (1 - U.seq(sag, 0.6, 1)) });
        }
        o.label("plug", reach > 0 && sag < 1 ? "no resource yet" : 0);
        const lit = 4 * U.seq(p, 0.42, 0.85);
        o.stones(lit, U.seq(p, 0.38, 0.46));
        o.say(0, "in this order", up(P.stones[1], 0.5), p > 0.46 ? 1 : 0);
        o.units.analytics.name(false);
        const n = Math.floor(lit + 1e-6);
        const ROWS = [
          ["1 · a newer provider version", "search its changelog"],
          ["2 · another resource that covers it", "", "e.g. `databricks_sql_global_config`"],
          ["3 · only need to read it?", "a data source"],
          ["4 · ask", "a feature request on the provider's project"],
          ["5 · a generic REST provider", "shown on the next step"],
          ["6 · a script or a command, outside Terraform", "shown on the next step"],
        ];
        // a phone: six short rows, none wrapped (two dim)
        const PHONE = ["1 · a newer provider version", "2 · another resource for it", "3 · only reading it? a data source", "4 · ask: a feature request", "5 · a generic REST provider", "6 · a script, outside Terraform"];
        const lines = (wide) => ROWS.map((r, i) => ({ t: wide ? r[0] : PHONE[i], gloss: wide ? r[2] || r[1] || undefined : undefined, dim: i >= 4 || i >= n, hot: i < 4 && i === n - 1 ? "plain" : undefined, id: "try-" + i }));
        o.screen.show(screen("with no resource, try these in order", "an illustration", lines(true), lines(false), "with no resource, try in order")).from(null);
        return;
      }

      // b === 6: the thing tied to the record is read by each plan; the thing made outside is
      // never looked at
      o.subject(["stack.service", "plug", "unit.analytics"], 0.25);
      o.arch(0.5, 1, 0);
      o.plug(1, 0);
      const mk = U.seq(p, 0.12, 0.3), tie = U.seq(p, 0.28, 0.42), sc = U.seq(p, 0.14, 0.36), click = U.seq(p, 0.45, 0.58), rd = U.seq(p, 0.6, 0.85);
      const viaPlug2 = [P.plug2, [P.plug2[0] + 1.0, 0.6, P.plug2[2] - 0.2], P.arch, [P.left[0] - 1.2, 0.8, P.left[2] - 0.1], P.left];
      if (mk > 0 && mk < 1) o.call(viaPlug2, mk, "write");
      // the script's grey line, from your desk round the pile, never through it
      const around = [P.desk, [-6.2, 0.05, 4.9], [-3.4, 0.05, 4.2], [-0.4, 0.05, 3.4], [P.right[0] - 0.2, 0.5, P.right[2] + 0.8], P.right];
      if (sc > 0) o.change.link(around, U.inOut(sc), { color: "muted", thickness: phone ? 0.06 : 0.03, alpha: 0.9 * (1 - U.seq(p, 0.9, 1) * 0) });
      if (sc > 0 && sc < 1) o.call(around, sc, "write", "muted");
      // the UI's click on each (both change), then the plan's read: to the left one only, back amber
      const flash = Math.sin(Math.PI * click);
      if (rd > 0 && rd < 1) {
        const there = [P.plug, [P.plug[0] + 1.2, 0.62, P.plug[2] - 0.45], P.arch, [P.left[0] - 1.2, 0.8, P.left[2] - 0.1], P.left];
        o.call(there, U.seq(rd, 0, 0.5), "read");
        o.call(there.slice().reverse(), U.seq(rd, 0.5, 1), "read", "warn");
      }
      o.madeBy({ left: U.seq(mk, 0.85, 1), right: U.seq(sc, 0.9, 1), plug2: U.seq(p, 0.06, 0.14), tied: tie, row: U.seq(tie, 0.8, 1), rec: U.seq(p, 0.1, 0.2), ring: Math.max(0.6 * flash, U.seq(rd, 0.85, 1)) });
      // each label over its own thing (a phone: the things are larger, the labels above them)
      o.say(0, "made by a resource", up(P.left, phone ? 0.55 : 0.25), mk >= 1 ? 1 : 0);
      o.say(1, "made by a script", up(P.right, phone ? 0.55 : 0.25), sc >= 1 ? 1 : 0);
      o.say(2, "state", P.recordTop, p > 0.2 ? 1 : 0);
      o.units.analytics.name(false);
      o.desks("spacelift").dev.pose("typing", 1).you(0).show(phone ? 0 : 1);
      const R3 = [
        { t: "generic REST provider", gloss: "a plugin that calls any API address you give it; community-made", id: "w-rest" },
        { t: "✓ a resource: in state, each plan reads it", id: "w-rest-yes" },
        { t: "a script or a command", gloss: "", id: "w-script" },
        { t: "✗ not in state: no plan reads it, and removing the script does not undo it", id: "w-script-no" },
        { t: "a provisioner (`local-exec`) runs a command from Terraform: also a script", dim: true, id: "w-prov" },
      ];
      const wideRows = R3.map((r) => Object.assign({}, r));
      wideRows[0].gloss += " · you write the addresses and the JSON yourself";
      wideRows[2].gloss = "`databricks api post …`";
      // a phone: three short rows, none wrapped, read the whole step: the screen never folds (nothing
      // on the page moves while it is read), and the check's sheet rises below the two small things
      const phoneRows = [
        { t: "✓ generic REST provider: read by plans", id: "w-rest-yes" },
        { t: "a plugin that calls any API; you write each call", dim: true, id: "w-rest" },
        { t: "✗ a script: not in state, no plan reads it", id: "w-script-no" },
      ];
      o.screen.show(screen("two ways to handle a missing resource", "an illustration", wideRows, phoneRows, "two ways to handle it")).from(null);
    },
  });
})();
