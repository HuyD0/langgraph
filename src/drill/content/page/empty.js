// ---------- empty screens: one card for every "nothing here" ----------
// A centred glass card with the paper crane, one heading, one muted line and one button (styles in
// page/empty.css). It returns nodes and every word goes in as text, so nothing the learner typed or
// saved can be read as markup. `go` names what the button does: emptyGo() below runs it.
function emptyState({ title, line, label, go }) {
  const make = (tag, cls, text) => { const n = document.createElement(tag); n.className = cls; if (text != null) n.textContent = text; return n; };
  const card = make("section", "emptycard");
  const art = make("span", "empty-art"); art.setAttribute("aria-hidden", "true");  // decoration: a screen reader skips it
  const btn = make("button", "btn primary empty-go", label); btn.type = "button"; btn.dataset.emptyGo = go;
  card.append(art, make("h3", "empty-h", title), make("p", "empty-line", line), btn);
  return card;
}
// Where each empty screen's button goes. Search empties its box, which brings back the phases and the
// lessons to pick up; the Study list closes and opens today's lesson (Home when every lesson is done).
function emptyGo(go) {
  if (go === "clear") { $("searchIn").value = ""; wordOpen = null; renderSearch(); $("searchIn").focus(); return; }
  if (go === "today") { const id = todayLesson(); closePocket(); if (id) openLesson(id); else goHome(); }
}
