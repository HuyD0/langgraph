// The look, as the proof's critics fixed it (Round 8 polish, design/api/polish.md). Page styles
// that every Round 8 step shares, added after src/style.css so they win where they differ:
//   - the headline: 64px on a wide screen, 32px on a phone (three lines at most), tighter leading
//   - the call-out: a narrow wedge (10-kit.js draws its neck), fill at 3%
//   - a row that waits (`wait: true`): its room shows one muted "…", not a hole in the screen
//   - the deck's own words on a screen (`say` rows, the note at a control's right): italic,
//     muted, a thin accent bar at the left, so they never read as the product's output
//   - a phone: one short tag in a screen's title bar ("sample"; the run's kind is left out)
//   - the strip: a part is a short underline, not a collectible dot; on a phone the strip has a
//     row of its own under the top line (32-strip.js), so the step count never goes away
//   - the cost counter's leader has no bead (24-warehouse.js asks for it with leaderDot: false)
//   - a `meta` row (the product's small print), and the day strip's red at 55%: the counter is
//     the only full-strength red at night
// Nothing here runs outside the page.
(function () {
  if (typeof document === "undefined") return;
  const css = `
:root { --t-headline: clamp(32px, 4vw, 64px); }
#headline { line-height: 1.04; }
#headline[data-fit="1"] { font-size: clamp(30px, 3.5vw, 56px); }
#headline[data-fit="2"] { font-size: clamp(28px, 3.1vw, 48px); }
@media (max-width: 760px) {
  #headline, #headline[data-fit="0"] { font-size: 32px; line-height: 1.06; max-width: none; }
  #headline[data-fit="1"] { font-size: 29px; line-height: 1.06; }
  #headline[data-fit="2"] { font-size: 26px; line-height: 1.06; }
  body.has-predict #headline { font-size: 26px; }
}

.pp-call path.fill { fill: rgba(238, 237, 244, 0.03); }

.pp-ln.pp-wait { position: relative; visibility: hidden; }
.pp-ln.pp-wait::after { content: "…"; visibility: visible; position: absolute; left: 12px; top: 0; color: var(--muted); opacity: 0.4; font: inherit; }
.pp-ln.pp-wait + .pp-ln.pp-wait::after { content: none; }
#boards .pp.stage .pp-ln.pp-wait::after, .pp.has-mist .pp-ln.pp-wait::after { left: 32px; }

.pp-say { font-style: italic; color: rgba(167, 162, 181, 0.8); box-shadow: inset 2px 0 0 rgba(91, 140, 255, 0.55); }
.pp-say .pp-tx { padding-left: 8px; }
.pp-say code, .pp-say b { font-style: normal; }
.pp-ctl .sc-note.sc-right { font-style: italic; color: rgba(167, 162, 181, 0.8); }

.tag .tg-p { display: none; }
@media (max-width: 760px) {
  #dock .pp-head .tag.tg-kind { display: none; }
  #dock .pp-head .tag .tg-w { display: none; }
  #dock .pp-head .tag .tg-p { display: inline; }
}

.st-dots { gap: 3px; align-self: center; }
.st-dots i { width: 9px; height: 2px; border: 0; border-radius: 1px; background: #2b2836; }
.st-dots i.on { background: rgba(205, 201, 222, 0.7); border: 0; }
.st-dots i.blue.on { background: var(--accent); }
.strip i.pulse { animation: st-ring 0.9s ease-out 1; }
.st-key .st-dots i { width: 10px; height: 2px; }
@media (max-width: 760px) {
  #platform.held .strip { height: 28px; padding-block: 0; box-sizing: border-box; }
  #platform .st-label { background: none; box-shadow: none; padding: 0; color: var(--muted); font-weight: 500; }
  #platform .st-label b { color: var(--muted); }
}

.pp-ln.pp-ellip { height: 0.8em; line-height: 0.8em; overflow: hidden; }
.pp-meta { font: 400 14px/1.45 var(--body); color: var(--muted); white-space: normal; }
.pp-meta code { color: var(--fg); }
.sc-cells i.on.red { --c: rgba(255, 143, 158, 0.55); }
.pp-day .sc-lbl { white-space: nowrap; }

.l2d-lead.nodot { height: 1px; margin-top: -0.5px; background: rgba(205, 201, 222, 0.38); }
.l2d-lead.nodot::before { display: none; }
`;
  const st = document.createElement("style");
  st.id = "r8-look";
  st.textContent = css;
  // last in the document, after the page's own stylesheet (which stands in the body), so these win
  const put = () => (document.body || document.head).appendChild(st);
  put();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", put);
})();
