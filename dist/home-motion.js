(function () {
  const home = document.querySelector("#home-view");
  const hero = home.querySelector(".home-hero");
  const motion = window.matchMedia("(prefers-reduced-motion: no-preference)");
  let played = false;
  let nextToolEntrance = 0;

  function initPreview(playSound) {
    const demo = home.querySelector("#home-key-demo");
    const options = demo.querySelector(".home-key-options");
    const input = demo.querySelector("#home-demo-input");
    const hint = demo.querySelector("#home-demo-hint");
    const soundButton = demo.querySelector(".home-sound");
    const scenes = {
      finger: { text: "f", hint: "Use your left index finger." },
      arrow: { text: "=>", hint: "The arrow pair used in JavaScript functions." },
      braces: { text: "{}", hint: "Hold Shift with the bracket keys to type braces." }
    };
    let scene = scenes.finger;
    let soundEnabled = false;

    options.addEventListener("click", (event) => {
      const selected = event.target.closest("button");
      if (!selected) return;
      options.querySelector('[aria-pressed="true"]').setAttribute("aria-pressed", "false");
      selected.setAttribute("aria-pressed", "true");
      hero.dataset.scene = selected.dataset.scene;
      delete hero.dataset.trial;
      scene = scenes[selected.dataset.scene];
      input.value = "";
      input.maxLength = scene.text.length;
      input.placeholder = `Type ${scene.text}`;
      hint.textContent = scene.hint;
    });

    input.addEventListener("input", (event) => {
      if (event.isComposing) return;
      const typed = input.value.toLowerCase();
      delete hero.dataset.trial;
      if (!typed) {
        hint.textContent = scene.hint;
      } else if (typed === scene.text) {
        hero.dataset.trial = "match";
        hint.textContent = `Matched ${scene.text}.`;
        if (soundEnabled) playSound(true);
      } else if (scene.text.startsWith(typed)) {
        hint.textContent = `Now type ${scene.text.at(-1)}.`;
        if (soundEnabled) playSound(true);
      } else {
        hero.dataset.trial = "miss";
        hint.textContent = `Try ${scene.text} again.`;
        input.select();
        if (soundEnabled) playSound(false);
      }
    });

    if (window.AudioContext) {
      soundButton.hidden = false;
      soundButton.addEventListener("click", () => {
        soundEnabled = !soundEnabled;
        soundButton.setAttribute("aria-pressed", String(soundEnabled));
        soundButton.querySelector("span").textContent = soundEnabled ? "on" : "off";
        if (soundEnabled) playSound(true);
      });
    }

    input.maxLength = scene.text.length;
    demo.hidden = false;
  }

  function trackCamera() {
    let frame = 0;

    hero.addEventListener("pointermove", (event) => {
      if (!motion.matches || event.pointerType !== "mouse") return;
      const bounds = hero.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - .5;
      const y = (event.clientY - bounds.top) / bounds.height - .5;
      hero.style.setProperty("--camera-x", `${x * -32}px`);
      hero.style.setProperty("--camera-y", `${y * -23}px`);
    });

    hero.addEventListener("pointerleave", () => {
      hero.style.removeProperty("--camera-x");
      hero.style.removeProperty("--camera-y");
    });

    window.addEventListener("scroll", () => {
      if (!motion.matches || home.hidden || frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (home.hidden) return;
        const bounds = hero.getBoundingClientRect();
        if (bounds.bottom < 0) return;
        hero.style.setProperty("--camera-scroll", `${Math.max(0, -bounds.top) * .062}px`);
      });
    }, { passive: true });
  }

  function observeFeatures() {
    if (!("IntersectionObserver" in window)) return;

    const features = home.querySelectorAll(".home-trail-steps > li, .home-feature");
    const observer = new IntersectionObserver((entries) => {
      const visible = new Set(entries.filter((entry) => entry.isIntersecting).map(({ target }) => target));
      const now = performance.now();
      let otherEntrances = 0;
      for (const target of features) {
        if (!visible.has(target)) continue;
        observer.unobserve(target);
        let delay;
        if (target.classList.contains("home-feature")) {
          // Keep the card entrances spaced out even when separate scroll events reveal each row.
          const starts = Math.max(now, nextToolEntrance);
          delay = starts - now;
          nextToolEntrance = starts + 190;
        } else {
          delay = otherEntrances++ * 55;
        }
        target.style.setProperty("--home-reveal-delay", `${delay}ms`);
        target.classList.replace("home-reveal-pending", "home-reveal-entering");
      }
    }, { threshold: 0.15 });

    for (const feature of features) {
      feature.classList.add("home-reveal-pending");
      observer.observe(feature);
    }

    home.addEventListener("focusin", (event) => {
      const feature = event.target.closest(".home-reveal-pending, .home-reveal-entering");
      if (!feature) return;
      if (event.target !== feature && !event.target.matches(":focus-visible")) return;
      observer.unobserve(feature);
      feature.classList.remove("home-reveal-pending", "home-reveal-entering");
    });
  }

  home.addEventListener("animationend", (event) => {
    if (event.animationName === "home-art-swing") home.classList.remove("home-intro");
    if (["home-card-pop", "home-tool-pop"].includes(event.animationName)) {
      event.target.classList.remove("home-reveal-entering");
    }
  });

  window.KeyTrailHomeMotion = {
    initPreview,
    setActive(active) {
      if (!active) {
        home.classList.remove("home-intro");
        hero.style.removeProperty("--camera-scroll");
        nextToolEntrance = 0;
        for (const feature of home.querySelectorAll(".home-reveal-entering")) {
          feature.classList.remove("home-reveal-entering");
        }
        return;
      }
      if (played || !motion.matches) return;
      played = true;
      home.classList.add("home-intro");
      trackCamera();
      observeFeatures();
    }
  };
})();
