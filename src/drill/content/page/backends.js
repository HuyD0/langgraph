// ---------- backends: claude.ai's capabilities, or the local server (uv run drill-server) ----------
// Both return the same four things: `s` (ask the tutor model), `db` (documents), `user` (an id) and
// `board` (the leaderboard's rows), so the rest of the page never knows where it is running.
// Both also say `shared`: can anyone but the learner read what is saved here? The note under
// "your own use case" promises "nobody else" only on a plain `false` (privateLine in page.html).
// The server says `signIn` too: do people sign in before they reach it? Only then does it keep each
// person's progress apart, so only then does the note say the app doesn't show it to other learners.
// What to show when the tutor couldn't answer: the server's own words when it sent some (a limit
// reached, the app asleep, the day's allowance used), else `fallback`. On claude.ai an error's
// `text` is the partial answer, not a message, so only the server's is shown.
function tutorSays(e, fallback) {
  if (e && e.server && e.text) return e.text;
  return e && e.code === "rate_limited" ? "Too many requests right now. Wait a minute, then try again." : fallback;
}
// Is a file published beside the page? (claude.ai: the platform deck, deck.html.) One small request:
// HEAD asks for the file's headers only. A host that refuses HEAD is asked with GET instead, and that
// request is stopped as soon as the headers arrive, so the file itself is never downloaded. No extra
// headers are sent, so the browser never has to ask the host's permission first. Any failure, a slow
// host (8 seconds) or a browser without fetch means "not there". Never throws, never rejects.
async function fileBeside(name) {
  let ctl = null, timer = 0;
  try {
    if (typeof fetch !== "function") return false;
    ctl = typeof AbortController === "function" ? new AbortController() : null;
    const signal = ctl ? ctl.signal : undefined;
    timer = setTimeout(() => { if (ctl) ctl.abort(); }, 8000);
    let res = null;
    try { res = await fetch(name, { method: "HEAD", signal }); } catch {}
    if (res && res.ok) return true;
    if (res && (res.status === 404 || res.status === 410)) return false;
    if (!ctl || signal.aborted) return false;  // without a way to stop it, a GET would download the whole file
    res = await fetch(name, { signal });
    return !!res.ok;
  } catch { return false; }
  finally { clearTimeout(timer); try { if (ctl) ctl.abort(); } catch {} }
}
async function claudeBackend() {
  // Each one on its own: if one fails (not granted, or a hiccup), the others still work, so a
  // tutor problem can't also switch off saving, and the other way round.
  const got = await Promise.allSettled(["sample", "db", "user"].map(name => Promise.resolve().then(() => claude.use(name))));
  const [s, db, user] = got.map(r => r.status === "fulfilled" ? r.value : null);
  // The leaderboard: one row per person at board/<id>, everyone reads, each writes only their own
  // (the artifact's db rules). Rows hold no names: the names are looked up as the board is shown.
  const board = db && user ? {
    list: async () => {
      const me = await user.id(), snap = await db.collection("board").get();
      const rows = snap.docs.map(d => ({ id: d.id, row: d.data() }));
      let names = {};
      try { names = await user.profiles(rows.map(r => r.id)); } catch {}
      return { me, rows: rows.map(r => ({ ...r, name: (names[r.id] || {}).name || "" })) };
    },
    save: async row => db.doc("board/" + await user.id()).set(row),
    leave: async () => db.doc("board/" + await user.id()).delete(),
  } : null;
  return { s, db, user, board, shared: false };  // each person's progress is under data/users/<them>, which nobody else can read
}
// One MLflow session per visit, so every request from this visit groups together; an Ask thread
// or a study item sends its own session instead.
const VISIT = "visit-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
// Can anyone but the learner read what this server saves? No, only when /api/health says all four:
// it saves to its own file (not a shared database, and not a file waiting to be sent up to one),
// nobody signs in, and managers' reports are off. Anything else, or an answer with one of them
// missing, counts as shared: the people who run a shared database can read it.
const sharedServer = health => !(health.store === "sqlite" && health.store_fallback === false && health.app === false && health.team === false);
// Was the page opened at this computer's own address? Only then is the reader at the computer the
// server runs on. At any other address (the computer's name on the Wi-Fi, a tunnel) the reader may be
// on another device, and with no sign-in every device that opens the page reads the same progress. So
// localBackend() counts the server as shared there, and the note never says "nobody else".
const ownAddress = host => host === "localhost" || host === "127.0.0.1" || host === "[::1]";
// Every request to the server goes through apiFetch, and every path is relative ("api/health", with no
// slash in front), so the page works wherever it is served: at / or under a prefix such as /drill/.
// With no sign-in helper, which is the usual case, it is a plain fetch. A server whose people sign in
// with a token says so in api/health ("auth"), and the copy of the page it serves carries a helper at
// globalThis.drillAuth: { start(settings), token(), signIn() }. Then each request waits for the
// helper's token and sends it as "Authorization: Bearer ..."; on a 401 the helper signs in again,
// once, and the request is sent once more. The token is only ever put in that header: never in an
// address, in storage or in the console. The page never learns which identity provider is behind it.
// Because it carries the token, apiFetch only takes a path under api/ beside the page (API_PATH): never
// a whole address, a path from the top of the site, or one that climbs out of api/ with "..".
// A sign-in that did not help is not started again straight away (SIGN_IN_REST). A helper may sign in
// by sending the browser to the identity provider and back, which loads the page again: if the server
// still refuses the token, signing in on every load would go round for ever. So the time a sign-in was
// last started is kept, in memory and in this tab (a number, nothing else), until a sign-in has worked.
let auth = null;       // the sign-in helper, once api/health has asked for a token and the page carries one
let signingIn = null;  // one sign-in at a time, shared by every request that was refused meanwhile
let signInAt = 0;      // when the last sign-in was started, or 0 once a sign-in has worked since
let authUser = null;   // the id api/health gave the person this page started as: their progress is on screen
let sameCheck = null;  // one check of who signed in, shared like the sign-in itself
const API_PATH = /^api\/[^\\?#]*$/, SIGN_IN_REST = 15000, SIGN_IN_KEY = "drill-signin";
const lastSignIn = () => { try { return Math.max(signInAt, Number(sessionStorage.getItem(SIGN_IN_KEY)) || 0); } catch { return signInAt; } };
const noteSignIn = at => { signInAt = at; try { if (at) sessionStorage.setItem(SIGN_IN_KEY, String(at)); else sessionStorage.removeItem(SIGN_IN_KEY); } catch {} };
const authToken = async () => { try { const t = await auth.token(); return typeof t === "string" && t ? t : null; } catch { return null; } };
// Answers true once a sign-in has run (the one already under way, or a new one), false when none was started.
const signInOnce = () => {
  if (signingIn) return signingIn;
  const since = Date.now() - lastSignIn();
  if (since >= 0 && since < SIGN_IN_REST) return Promise.resolve(false);
  noteSignIn(Date.now());
  return signingIn = Promise.resolve().then(() => auth.signIn()).catch(() => {}).then(() => true).finally(() => { signingIn = null; });
};
// After a sign-in part-way through a visit, ask the server who is signed in now, before anything is sent
// again. The page holds the progress and the document names of the person it started as, so if a
// different person has signed in (a shared computer, a token that ran out), sending the waiting request
// with their token would write the first person's work into the second person's rows. Then the page
// stays signed out until it is reloaded, and the refusal goes back to the caller. An answer that
// cannot be read, or that names nobody, also sends nothing again.
const samePerson = async () => {
  try {
    const token = await authToken();
    const res = await fetch("api/health", { cache: "no-store", headers: token ? { Authorization: "Bearer " + token } : {} });
    const health = res.ok ? await res.json() : null;
    if (!health || !health.ok || health.owner == null) return false;
    if (health.user === authUser) return true;
    auth = null;  // someone else: no more tokens from this page
    return false;
  } catch { return false; }
};
const signInAsSame = () => sameCheck || (sameCheck = signInOnce().then(ran => ran ? samePerson() : false).finally(() => { sameCheck = null; }));
async function apiFetch(path, init) {
  if (typeof path !== "string" || !API_PATH.test(path) || path.split("/").includes(".."))
    throw new TypeError("apiFetch takes a path under api/, beside the page");
  if (!auth) return fetch(path, init);
  const send = async () => {
    const token = await authToken();
    return fetch(path, token ? { ...init, headers: { ...((init && init.headers) || {}), Authorization: "Bearer " + token } } : init);
  };
  const res = await send();
  if (res.status !== 401) return res;
  if (!await signInAsSame()) return res;  // no sign-in, one that did not help, or another person: the caller says "not signed in"
  if (!auth) return res;
  const again = await send();  // once more and no further: a second 401 goes back to the caller too
  if (again.status !== 401 && signInAt) noteSignIn(0);
  return again;
}
async function localBackend() {
  if (!/^https?:$/.test(location.protocol)) return null;
  const readHealth = async () => { const r = await apiFetch("api/health", { cache: "no-store" }); return r.ok ? r.json() : null; };
  let health;
  try {
    health = await readHealth();
    const helper = globalThis.drillAuth;
    if (health && health.ok && health.auth) {
      if (helper && typeof helper.token === "function" && typeof helper.signIn === "function") {
        // The first answer came with no token, so it names nobody. Start the helper, then ask again as
        // the person: progress is saved under the id that second answer gives.
        if (typeof helper.start === "function") await helper.start(health.auth.settings || {});
        auth = helper;
        health = await readHealth();
        if (health && health.ok && health.owner == null && await signInOnce()) health = await readHealth();
        if (health && health.ok && health.owner != null && lastSignIn()) noteSignIn(0);
        // Still nobody: this page stays signed out until it is reloaded. It saves progress under the id
        // this answer gave, so a sign-in later on would save a person's work under the wrong name.
        if (health && health.ok && health.owner == null) auth = null;
        else if (health && health.ok) authUser = health.user;
      } else console.warn("This server asks for a sign-in token, but this page carries no sign-in helper.");
    }
  } catch { return null; }
  if (!health || !health.ok) return null;
  // A stopped app (after its idle stop) or the proxy in front of it answers with a web page, not
  // JSON: say so, instead of blaming the hint or the save.
  const ASLEEP = "The app has gone to sleep. Reload in a minute, or ask whoever runs it to start it.";
  const jsonOf = async res => { try { return await res.json(); } catch { throw Object.assign(new Error("asleep"), { code: "asleep", text: ASLEEP, server: true }); } };
  const fail = async (res) => {
    const body = await jsonOf(res);
    const d = (body && body.detail) || body || {};
    throw Object.assign(new Error(d.text || res.statusText), { code: d.code || (res.status === 429 ? "rate_limited" : "error"), text: d.text, server: true });
  };
  // A request that goes quiet for 2 minutes, or runs past 4, is given up on, so a dropped
  // connection or a stopped app can't leave the tutor's buttons stuck until a reload.
  // (The server tries two models for up to 45 s each before the first word.)
  const QUIET_MS = 120000, MAX_MS = 240000;
  async function ask(body, onText) {
    body = { ...body, trace: { session: VISIT, ...(body.trace || {}) } };
    const ctl = new AbortController();
    let quiet = setTimeout(() => ctl.abort(), QUIET_MS);
    const whole = setTimeout(() => ctl.abort(), MAX_MS);
    const awake = () => { clearTimeout(quiet); quiet = setTimeout(() => ctl.abort(), QUIET_MS); };
    try {
      const res = await apiFetch("api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal: ctl.signal });
      if (!res.ok) await fail(res);
      if (body.json) return (await jsonOf(res)).value;
      const reader = res.body.getReader(), dec = new TextDecoder();
      let text = "";
      for (;;) {
        const { value, done } = await reader.read(); if (done) break;
        awake();
        text += dec.decode(value, { stream: true });
        if (onText) onText({ text, delta: text });
      }
      return { text, truncated: false };
    } catch (e) {
      if (ctl.signal.aborted) throw Object.assign(new Error("timeout"), { code: "timeout", text: "The tutor took too long to answer. Try again in a moment." });
      throw e;
    } finally { clearTimeout(quiet); clearTimeout(whole); }
  }
  const s = !health.ai ? null : Object.assign(
    (prompt, opts = {}) => ask({ prompt, tier: opts.modelTier || "default", trace: opts.trace }, opts.onText),
    { json: (prompt, opts = {}) => ask({ prompt, tier: opts.modelTier || "default", json: true, trace: opts.trace }), local: true });
  // Feedback on one answer (attached in MLflow to the trace the page tagged with `request`), and a
  // prepared answer the page showed: both work with no model running.
  const post = (path, body) => apiFetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, trace: body.trace ? { session: VISIT, ...body.trace } : undefined }) });
  const call = async (method, path, body) => {
    const res = await apiFetch("api/docs/" + path, { method, headers: { "Content-Type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    if (!res.ok) await fail(res);
    return jsonOf(res);
  };
  const doc = path => ({
    get: async () => { const r = await call("GET", path); return { exists: r.exists, data: () => r.data }; },
    set: d => call("PUT", path, d), update: p => call("PATCH", path, p), delete: () => call("DELETE", path),
  });
  const db = {
    doc,
    collection: name => ({
      doc: id => doc(name + "/" + id),
      orderBy: (field, dir) => ({
        onSnapshot: (cb, onErr) => {
          const load = async () => {
            try {
              const r = await (await apiFetch("api/collections/" + name, { cache: "no-store" })).json();
              const docs = r.docs.slice().sort((a, b) => ((a.data[field] || 0) - (b.data[field] || 0)) * (dir === "desc" ? -1 : 1));
              cb({ docs: docs.map(d => ({ id: d.id, data: () => d.data })) });
            } catch (e) { if (onErr) onErr(e); }
          };
          load();
          // Another device may have added to the list meanwhile: refresh when you come back to the tab.
          document.addEventListener("visibilitychange", () => { if (!document.hidden) load(); });
          return () => {};
        },
      }),
    }),
  };
  const board = {  // drill-server keeps everyone's rows in its board table (see /api/board)
    list: async () => { const res = await apiFetch("api/board", { cache: "no-store" }); if (!res.ok) await fail(res); return jsonOf(res); },
    save: async row => { const res = await apiFetch("api/board", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(row) }); if (!res.ok) await fail(res); },
    leave: async () => { const res = await apiFetch("api/board", { method: "DELETE" }); if (!res.ok) await fail(res); },
  };
  return { s, db, user: { id: async () => health.user }, board, local: true, team: !!health.team, app: !!health.app, deck: !!health.deck, decks: Array.isArray(health.decks) ? health.decks : [], shared: sharedServer(health) || !ownAddress(location.hostname), signIn: health.app === true,
    guest: health.guest || null,  // an honoured guest's own greeting, sent to that person only (page/guest.js checks it again)
    feedback: body => post("api/feedback", body), served: body => post("api/served", body) };  // team: at work, a manager sees progress
}
