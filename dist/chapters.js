(() => {
  "use strict";

  const home = document.querySelector("#home-view");
  const header = document.querySelector(".site-header");
  const chapters = [...home.querySelectorAll("[data-home-chapter]")];
  const links = [...home.querySelectorAll("[data-chapter-link]")];
  const stepMotion = window.matchMedia("(prefers-reduced-motion: no-preference) and (pointer: fine)");
  let current;
  let frame = 0;
  let lastWheel = -Infinity;
  let lastDirection = 0;
  let usedGesture = false;
  let transitionUntil = 0;

  function updateChapter() {
    frame = 0;
    if (home.hidden) return;

    const headerHeight = Math.round(header.getBoundingClientRect().height);
    const marker = headerHeight + (window.innerHeight - headerHeight) * .45;
    const active = chapters.find((chapter) => {
      const { top, bottom } = chapter.getBoundingClientRect();
      return top <= marker && bottom > marker;
    });
    if (!active || current === active) return;

    current?.removeAttribute("data-chapter-entrance");
    current = active;
    active.setAttribute("data-entered", "");
    active.setAttribute("data-chapter-entrance", "");
    for (const link of links) {
      if (link.dataset.chapterLink === active.dataset.homeChapter) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    }
  }

  function schedule() {
    if (!home.hidden && !frame) frame = requestAnimationFrame(updateChapter);
  }

  function measureHeader() {
    document.documentElement.style.setProperty("--chapter-header", `${Math.round(header.getBoundingClientRect().height)}px`);
    schedule();
  }

  function stepOnWheel(event) {
    if (!stepMotion.matches || home.hidden || !current || event.defaultPrevented || event.ctrlKey
        || Math.abs(event.deltaX) > Math.abs(event.deltaY) || !event.deltaY
        || event.target.closest?.("input, textarea, select, [contenteditable]") || document.querySelector("dialog[open]")) return;

    const direction = Math.sign(event.deltaY);
    const now = performance.now();
    if (direction !== lastDirection || now - lastWheel > 130) usedGesture = false;
    lastDirection = direction;
    lastWheel = now;
    if (usedGesture || now < transitionUntil) {
      if (event.cancelable) event.preventDefault();
      return;
    }

    // Taller chapters can be scrolled normally until their leading or trailing edge.
    const chromeHeight = header.getBoundingClientRect().height;
    const bounds = current.getBoundingClientRect();
    if (direction > 0 && bounds.bottom > window.innerHeight + 5) return;
    if (direction < 0 && bounds.top < chromeHeight - 5) return;

    const next = chapters[chapters.indexOf(current) + direction];
    if (!next || !event.cancelable) return;
    event.preventDefault();
    usedGesture = true;
    transitionUntil = now + 540;
    window.scrollTo({ top: window.scrollY + next.getBoundingClientRect().top - chromeHeight, behavior: "smooth" });
  }

  home.classList.add("chapter-ready");
  window.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("wheel", stepOnWheel, { passive: false });
  window.addEventListener("resize", measureHeader);
  if ("ResizeObserver" in window) new ResizeObserver(measureHeader).observe(header);
  new MutationObserver(schedule).observe(home, { attributes: true, attributeFilter: ["hidden"] });
  measureHeader();
})();
