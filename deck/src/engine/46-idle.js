// A replay of the same quiet interval, measured from the end of the report.
// No charge estimate and no real clock. This model treats shutdown as instantaneous.
const end = 15;
function sample(timer, elapsed) {
  const minute = Math.max(0, Math.min(end, Math.floor(elapsed)));
  const off = minute >= timer;
  const idle = Math.min(minute, timer);
  const left = Math.abs(timer - minute);
  const unit = left === 1 ? " minute" : " minutes";
  return {
    minute, off, idle,
    title: off ? left ? "Stopped " + left + unit + " ago" : "Stopped at 10 minutes" : "Still running",
    detail: off
      ? "The report is safe. The next one may wait for a restart."
      : left + unit + " until Auto Stop if no new work arrives."
  };
}
function face() {
  return '<div class="idle-clock" aria-live="off">' +
    '<div class="idle-dial"><span></span><b></b></div>' +
    '<input type="range" min="0" max="15" step="1" value="15" aria-label="Minutes since the report finished">' +
    '<button type="button" class="idle-play"></button></div><p class="reading" role="status" aria-atomic="true"></p>';
}
function mount(root, timer, autoplay, onChange) {
  const clock = root.querySelector(".idle-clock"), slider = clock.querySelector("input");
  const play = clock.querySelector("button"), result = root.querySelector(".reading");
  let elapsed = autoplay ? 0 : end, moving = autoplay, current;
  function paint() {
    const now = sample(timer, elapsed);
    if (current?.minute === now.minute && current.playing === moving) return;
    const announce = !moving || !current || current.off !== now.off;
    current = {...now, playing: moving};
    if (announce) onChange?.(now.minute === end);
    slider.value = String(now.minute);
    slider.setAttribute("aria-valuetext", now.minute + " minutes after the report, " + (now.off ? "stopped" : "running"));
    clock.style.setProperty("--idle", now.idle / end * 100 + "%");
    clock.querySelector("span").textContent = now.minute ? now.minute + " min later" : "Report finished";
    clock.querySelector("b").textContent = now.idle + " min idle";
    play.textContent = moving || now.minute < end ? "Skip to 15" : "Replay";
    if (announce) {
      const title = document.createElement("strong");
      title.textContent = moving ? now.off ? "Stopped" : "Running" : now.title;
      const message = moving && !now.off ? "No new work has arrived. The warehouse is waiting." :
        now.off && now.minute === end ? "The report is safe. The next one may wait for a restart." : now.detail;
      result.replaceChildren(title, " " + message);
    }
  }
  slider.addEventListener("input", () => { moving = false; elapsed = +slider.value; paint(); });
  play.addEventListener("click", () => {
    moving = !moving && elapsed === end;
    elapsed = moving ? 0 : end;
    paint();
  });
  paint();
  return {
    get off() { return current.off; },
    get minute() { return current.minute; },
    get remaining() { return Math.max(0, 1 - elapsed / timer); },
    frame(dt) {
      if (!moving || document.hidden) return;
      elapsed = Math.min(end, elapsed + Math.min(.05, dt) * 3);
      if (elapsed === end) moving = false;
      paint();
    }
  };
}
Deck.idle = {face, mount, sample};
