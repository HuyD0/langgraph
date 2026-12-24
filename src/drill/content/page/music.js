// ---------- music ----------
// Two short clips cut from "Velvet Horizon", a track made for Daily Drill with Google's Gemini (an AI): "calm",
// four bars that loop while Home's scene is on screen, and "done", the drop when a lesson is finished for the
// first time. Lessons themselves stay quiet. Music is off until the learner turns it on, with the button on the
// scene or in Settings, and the choice is kept on this device. Nothing is loaded or decoded before that.
// MUSIC_FILES, in a script of its own above, holds each clip as a data URL; drill-server sends an address instead.
const MUSIC_KEY = "drill-music", MUSIC_LEVEL = .36, MUSIC_FADE = .25;
const MUSIC_LOOP = [.25, .25 + 7.6954];  // seconds: four bars, with spare sound cut on both sides of the join
const MUSIC = { able: typeof AudioContext === "function", on: store.get(MUSIC_KEY) === "on", touched: false, ctx: null, clips: {}, now: null, finished: false, due: 0 };

// What should be heard now: "calm", "done" or nothing. s: { on, hidden, finished, view, scene }
function musicWants(s) {
  if (!s.on || s.hidden) return "";
  if (s.view === "done") return s.finished ? "done" : "";
  return s.view === "home" && s.scene ? "calm" : "";
}
function musicState() {
  const view = !$("done").hidden ? "done" : !$("home").hidden ? "home" : "";
  return { on: MUSIC.on, hidden: document.hidden, finished: MUSIC.finished, view, scene: !!$("home").querySelector(".wl-hero") };
}
function musicClip(name) {  // decoded once; a clip that failed to load is asked for again next time
  return MUSIC.clips[name] = MUSIC.clips[name] || (async () => {
    const file = MUSIC_FILES[name];
    let bytes;
    if (file.startsWith("data:")) bytes = Uint8Array.from(atob(file.split(",")[1]), c => c.charCodeAt(0)).buffer;
    else {
      const res = await fetch(file);
      if (!res.ok) throw new Error("music " + res.status);
      bytes = await res.arrayBuffer();
    }
    return MUSIC.ctx.decodeAudioData(bytes);
  })().catch(e => { delete MUSIC.clips[name]; throw e; });
}
function musicStop() {
  const was = MUSIC.now;
  MUSIC.now = null;
  if (!was || !was.source) return;
  const t = MUSIC.ctx.currentTime, level = was.gain.gain;
  // The fade-in may still be running, and would carry on over the fade-out: drop it, and start down from where it got to
  level.cancelScheduledValues(t);
  level.setValueAtTime(MUSIC_LEVEL * Math.min(1, Math.max(0, (t - was.at) / was.rise)), t);
  level.setTargetAtTime(0, t, MUSIC_FADE / 3);
  if (was.name === "done") MUSIC.finished = false;  // one finish, one drop: coming back to the screen does not play it again
  was.source.stop(t + MUSIC_FADE * 2);
}
async function musicPlay(name) {
  musicStop();
  const now = MUSIC.now = { name, source: null, gain: null };
  try {
    const buffer = await musicClip(name);
    if (MUSIC.now !== now) return;  // the screen changed, or music was turned off, while the clip was loading
    const ctx = MUSIC.ctx, t = ctx.currentTime, source = ctx.createBufferSource(), gain = ctx.createGain(), loop = name === "calm", rise = loop ? MUSIC_FADE * 4 : .02;
    source.buffer = buffer;
    if (loop) [source.loop, source.loopStart, source.loopEnd] = [true, ...MUSIC_LOOP];
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(MUSIC_LEVEL, t + rise);
    source.connect(gain).connect(ctx.destination);
    source.onended = () => { gain.disconnect(); if (MUSIC.now === now) { MUSIC.now = null; MUSIC.finished = false; } };
    source.start(t, loop ? MUSIC_LOOP[0] : 0);
    Object.assign(now, { source, gain, at: t, rise });
  } catch {
    if (MUSIC.now !== now) return;
    MUSIC.now = null;
    musicSet(false, false);  // the button must never say On while nothing can play
    toast("The music could not load. Tap Music to try again.");
  }
}
// Called after anything that may change what should be heard. A browser lets a page make sound only after a
// tap or a key, so music that was left on starts with the first one.
function musicSync() {
  clearTimeout(MUSIC.due);
  MUSIC.due = setTimeout(() => {
    if (!MUSIC.able) return;
    const want = MUSIC.touched ? musicWants(musicState()) : "";
    if (want) musicUnlock();
    if (want === (MUSIC.now ? MUSIC.now.name : "")) return;
    if (want) musicPlay(want); else musicStop();
  }, 0);
}
function musicMark(button) {
  button.setAttribute("aria-pressed", String(MUSIC.on));
  button.title = MUSIC.on ? "Turn the music off" : "Turn the music on";
  button.replaceChildren(uiIcon(MUSIC.on ? "sound" : "soundoff"), uiNode("span", "", "Music"));
}
// A phone opens the sound only inside the tap itself, never in a timer after it (musicSync): so the tap that turns
// the music on calls this, and so does the first tap of a visit when it was left on.
function musicUnlock() {
  if (!MUSIC.able || !MUSIC.on) return;
  MUSIC.ctx = MUSIC.ctx || new AudioContext();
  if (MUSIC.ctx.state !== "running") MUSIC.ctx.resume().catch(() => {});
}
function musicSet(on, keep = true) {
  MUSIC.on = on;
  if (keep) musicUnlock();  // keep: the learner has just tapped the button or the switch
  if (keep) store.set(MUSIC_KEY, on ? "on" : "off");
  document.querySelectorAll(".wl-music").forEach(musicMark);
  document.querySelectorAll("[data-music-pick]").forEach(b => b.setAttribute("aria-pressed", String((b.dataset.musicPick === "on") === on)));
  musicSync();
}
function musicButton() {  // on Home's scene, drawn with it (renderHome)
  const button = uiNode("button", "wl-music");
  button.type = "button";
  button.hidden = !MUSIC.able;
  button.onclick = () => musicSet(!MUSIC.on);
  musicMark(button);
  return button;
}
function musicFinished(fresh) { MUSIC.finished = !!fresh; musicSync(); }  // the done screen has just opened
for (const kind of ["click", "keydown"]) document.addEventListener(kind, () => {
  MUSIC.touched = true;
  musicUnlock();
  musicSync();
}, { capture: true, passive: true });
document.addEventListener("visibilitychange", () => {
  if (MUSIC.ctx && document.hidden) MUSIC.ctx.suspend().catch(() => {});  // at once: a hidden tab's timers run late
  musicSync();
});
$("musicSetting").hidden = !MUSIC.able;
document.querySelectorAll("[data-music-pick]").forEach(b => { b.onclick = () => musicSet(b.dataset.musicPick === "on"); });
musicSet(MUSIC.on, false);
