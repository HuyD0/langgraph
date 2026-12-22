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
let auth = null;       // the sign-in helper, once api/health has asked for a token and the page carries one
let signingIn = null;  // one sign-in at a time, shared by every request that was refused meanwhile
const authToken = async () => { try { const t = await auth.token(); return typeof t === "string" && t ? t : null; } catch { return null; } };
const signInOnce = () => signingIn || (signingIn = Promise.resolve().then(() => auth.signIn()).catch(() => {}).finally(() => { signingIn = null; }));
async function apiFetch(path, init) {
  if (!auth) return fetch(path, init);
  const send = async () => {
    const token = await authToken();
    return fetch(path, token ? { ...init, headers: { ...((init && init.headers) || {}), Authorization: "Bearer " + token } } : init);
  };
  const res = await send();
  if (res.status !== 401) return res;
  await signInOnce();
  return send();  // once more and no further: a second 401 goes back to the caller, which says "not signed in"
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
        if (health && health.ok && health.owner == null) { await signInOnce(); health = await readHealth(); }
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
    feedback: body => post("api/feedback", body), served: body => post("api/served", body) };  // team: at work, a manager sees progress
}
