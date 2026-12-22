// Normalized view of the map. On touch screens the page scroll is the camera.
// On desktop the pointer takes over while it's in the picture.
function cityOffset(rect, height, point) {
  const clamp = n => Math.max(-1, Math.min(1, n));
  const x = point ? clamp(2 * (point.x - rect.left) / rect.width - 1) : 0;
  const y = point ? clamp(2 * (point.y - rect.top) / rect.height - 1)
    : clamp(1 - (2 * rect.top + rect.height) / height);
  return [x, y];
}

let cityFrame = 0, cityPointer = null;
function frameCity() {
  if (cityFrame || $("home").hidden) return;
  cityFrame = requestAnimationFrame(() => {
    cityFrame = 0;
    if ($("home").hidden || !$("lessonMap") || $("lessonMap").hidden) return;
    const map = $("lessonMap"), jump = $("mapJump");
    if (jump.offsetWidth) {
      const browsing = map.getBoundingClientRect().top < innerHeight * .36;
      if (jump.classList.contains("at-map") !== browsing) {
        jump.classList.toggle("at-map", browsing);
        jump.setAttribute("aria-label", browsing ? "Back to Home" : "Browse lesson map");
        jump.querySelector("span").textContent = browsing ? "Home" : "Map";
      }
    }
    const view = map.querySelector(".hzwrap .panorama:not([data-city=dawn])");
    if (!view) return;
    const rect = view.getBoundingClientRect();
    if (!rect.width || !rect.height || rect.bottom < 0 || rect.top > innerHeight) return;
    const [x, y] = cityOffset(rect, innerHeight, cityPointer?.view === view ? cityPointer : null);
    view.style.setProperty("--pan-x", x.toFixed(3));
    view.style.setProperty("--pan-y", y.toFixed(3));
  });
}
$("home").addEventListener("pointermove", e => {
  if (e.pointerType === "touch") return;
  const view = e.target.closest(".hzwrap")?.querySelector(".panorama");
  if (!view && !cityPointer) return;
  cityPointer = view ? { view, x: e.clientX, y: e.clientY } : null;
  frameCity();
}, { passive: true });
function resetCityView() {
  cityPointer = null;
  frameCity();
}
$("home").addEventListener("pointerleave", resetCityView);
window.addEventListener("scroll", resetCityView, { passive: true });
window.addEventListener("resize", resetCityView);

function resetMapJump() {
  const jump = $("mapJump");
  jump.classList.remove("at-map");
  jump.querySelector("span").textContent = "Map";
  jump.setAttribute("aria-label", "Browse lesson map");
}
$("mapJump").onclick = () => {
  if ($("quickPractice") || $("lessonMap").hidden) goHome(trackOf[todayLesson()] ? "platform" : "ai");
  const home = $("mapJump").classList.contains("at-map");
  if (home) window.scrollTo({ top: 0, behavior: "smooth" });
  else $("lessonMap").scrollIntoView({ behavior: "smooth", block: "start" });
  const target = home ? "#home .next button, #home .deckstart" : "#lessonMap .map-switch [aria-pressed=true], #lessonMap [aria-selected=true]";
  document.querySelector(target)?.focus({ preventScroll: true });
};

// Swipe only the painted strip, never its film or drawing controls. Keep native vertical
// scrolling and edge gestures, and route the result through the existing accessible tabs.
function swipedPhase(index, count, dx, dy) {
  if (Math.abs(dx) < 45 || Math.abs(dx) < Math.abs(dy) * 1.6) return index;
  return Math.max(0, Math.min(count - 1, index - Math.sign(dx)));
}
let cityTouch = null;
$("home").addEventListener("touchstart", e => {
  cityTouch = null;
  if (e.touches.length !== 1 || !e.target.closest(".phasebox .panorama")) return;
  const { clientX: x, clientY: y } = e.touches[0];
  if (x > 24 && x < innerWidth - 24) cityTouch = { x, y };
}, { passive: true });
$("home").addEventListener("touchcancel", () => { cityTouch = null; });
$("home").addEventListener("touchend", e => {
  if (!cityTouch) return;
  const start = cityTouch, end = e.changedTouches[0];
  cityTouch = null;
  const box = e.target.closest(".phasebox");
  if (!box) return;
  const from = Number(box.dataset.showing);
  const to = swipedPhase(from, PHASES.length, end.clientX - start.x, end.clientY - start.y);
  if (to !== from) box.querySelector(`[data-phase="${to}"]`).click();
}, { passive: true });
