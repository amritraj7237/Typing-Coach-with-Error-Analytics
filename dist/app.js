(() => {
  "use strict";

  const engine = window.KeyTrailEngine;
  const code = window.KeyTrailCode;
  const $ = (selector, root = document) => root.querySelector(selector);
  const storageKey = "keytrail.studio.v1";
  const defaults = { theme: "studio", goal: 5, keyboard: true, sound: false, stats: true, size: "normal", strict: false, paceCaret: false };
  const options = { seconds: 30, words: 25, quote: "medium", punctuation: false, numbers: false };
  const codeSelection = { language: "python", lesson: "functions" };
  const labels = { timed: "Timed", words: "Words", quotes: "Quotes", code: "Code", custom: "Custom", zen: "Zen", drill: "Drill", baseline: "Baseline", retest: "Immediate retest", check: "Next-day check" };
  const modeIcons = { timed: "clock", words: "text", quotes: "quote", code: "code", custom: "edit", zen: "feather" };
  const publicModes = Object.keys(modeIcons);
  const routes = ["home", "practice", "code", "lab", "progress", "leaderboard", "account", "why", "results"];
  const whyPath = "/why-keytrail";
  const typingRoutes = ["practice", "code"];
  const sessions = {};
  const keyRows = ["1234567890", "qwertyuiop", "asdfghjkl", "zxcvbnm"];
  const codeKeyRows = ["\u00601234567890-=", "qwertyuiop[]\\", "asdfghjkl;'", "zxcvbnm,./"];
  const shiftSymbols = "~!@#$%^&*()_+{}|:\"<>?";
  const plainSymbols = "\u00601234567890-=[]\\;',./";
  const fingerGroups = [
    ["left", "pinky", ["`", "1", "q", "a", "z", "Tab", "ShiftLeft"]],
    ["left", "ring", ["2", "w", "s", "x"]],
    ["left", "middle", ["3", "e", "d", "c"]],
    ["left", "index", ["4", "5", "r", "t", "f", "g", "v", "b"]],
    ["right", "index", ["6", "7", "y", "u", "h", "j", "n", "m"]],
    ["right", "middle", ["8", "i", "k", ","]],
    ["right", "ring", ["9", "o", "l", "."]],
    ["right", "pinky", ["0", "-", "=", "p", "[", "]", "\\", ";", "'", "/", "Enter", "Backspace", "ShiftRight"]],
  ];
  const keyFingers = new Map(fingerGroups.flatMap(([hand, finger, keys]) =>
    keys.map((key) => [key, { hand, finger }])));
  const codeInputHint = "Tab adds four spaces. Shift+Tab moves focus out of the typing field.";
  const symbols = {
    keyboard: '<rect x="2.5" y="5" width="19" height="14" rx="2"/><path d="M6 9h.01M10 9h.01M14 9h.01M18 9h.01M6 12h.01M10 12h.01M14 12h.01M18 12h.01M8 15.5h8"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".9"/>',
    chart: '<path d="M3.5 3.5v17h17M7 15l4-4 3 2 5-6"/>',
    trophy: '<path d="M8 3.5h8v6a4 4 0 1 1-8 0v-6ZM8 6H4v2a3 3 0 0 0 4 3m8-5h4v2a3 3 0 0 1-4 3m-4 3v6m-4 0h8"/>',
    account: '<circle cx="12" cy="8" r="3.3"/><path d="M5 20v-1.5a5.5 5.5 0 0 1 5.5-5.5h3a5.5 5.5 0 0 1 5.5 5.5V20"/>',
    command: '<path d="M9 7V5.5A2.5 2.5 0 1 0 6.5 8H18a2.5 2.5 0 1 0-2.5-2.5v13A2.5 2.5 0 1 0 18 16H6.5A2.5 2.5 0 1 0 9 18.5V7Z"/>',
    settings: '<path d="m9 3-.7 2.35-2 .98L4 5.7 2 9l1.67 1.72v2.56L2 15l2 3.3 2.3-.63 2 .98L9 21h4l.7-2.35 2-.98 2.3.63 2-3.3-1.66-1.72v-2.56L20 9l-2-3.3-2.3.63-2-.98L13 3H9Z" transform="translate(1)"/><circle cx="12" cy="12" r="3"/>',
    focus: '<path d="M8 4H4v4m12-4h4v4m0 8v4h-4m-8 0H4v-4"/><circle cx="12" cy="12" r="2.2"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 1.5"/>',
    restart: '<path d="M4 11a8 8 0 1 1 1.4 5M4 5v6h6"/>',
    shuffle: '<path d="M3 6h3c4 0 6 12 10 12h4m-3-3 3 3-3 3M3 18h3c1.3 0 2.3-1.2 3.3-3m3.7-6c1-1.8 2-3 3-3h4m-3-3 3 3-3 3"/>',
    goal: '<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3Zm6 12v5m-2.5-2.5h5m-15-3v4m-2-2h4"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3m-4 4v2"/>',
    text: '<path d="M4.5 7h15m-15 5h12m-12 5h15"/>',
    quote: '<path d="M10 8H5v5h5V8a5 5 0 0 0-5 5m14-5h-5v5h5V8a5 5 0 0 0-5 5m-4 0c0 2-2 4-4 4m13-4c0 2-2 4-4 4"/>',
    code: '<path d="m8 7-5 5 5 5m8-10 5 5-5 5m-3-12-2 14"/>',
    compare: '<path d="M4 5h16v14H4zM12 5v14M7 9h2m-2 4h2m6-4h2m-2 4h2"/>',
    message: '<path d="M5 5h14a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H9l-5 3v-3H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Zm2 5h10m-10 3h6"/>',
    edit: '<path d="m15 5 4 4M4 20l4-.7L20 7.4 16.6 4 4.7 16 4 20Zm7 0h9"/>',
    feather: '<path d="M20 4c-7-1-13 2-14 9v5h5c7-1 10-7 9-14ZM4 20 15 9"/>',
  };

  const fields = {
    capture: $("#capture"),
    passage: $("#passage"),
    window: $("#prompt-window"),
    hint: $("#type-hint"),
    status: $("#typing-status"),
    timer: $("#timer"),
    wpm: $("#live-wpm"),
    accuracy: $("#live-accuracy"),
    fill: $("#run-fill"),
  };

  let persistent = true;
  let data = load();
  let session;
  let view;
  let currentResult;
  let focus = false;
  let charNodes = [];
  let lastMark;
  let paceMark;
  let hotKey = "";
  let keyFlash;
  let replayTimer;
  let progressFilter = "timed";
  let progressMetric = "wpm";
  let projectsOpen = false;
  let audio;

  function load() {
    const empty = { settings: { ...defaults }, history: [], daily: {}, follow: null, codeFollow: null, codeChecks: [], packProgress: {} };
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved && Array.isArray(saved.history)) {
        return { ...empty, ...saved, settings: { ...defaults, ...saved.settings } };
      }
    } catch {
      persistent = false;
    }
    return empty;
  }

  function save() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(data));
      persistent = true;
    } catch {
      persistent = false;
    }
    $("#storage-note").hidden = persistent;
  }

  function icon(name) {
    return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">${symbols[name] || ""}</svg>`;
  }

  function escape(text) {
    return String(text).replace(/[&<>"']/g, (value) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[value]);
  }

  function makeButton(label, action, style = "", extra = "") {
    return `<button type="button" class="button ${style}" data-action="${action}" ${extra}>${label}</button>`;
  }

  function timeLabel(seconds) {
    return engine.formatTime(Math.max(0, Math.floor(seconds)));
  }

  function setView(next, navigate = true) {
    if (next === "results" && !currentResult) next = "practice";
    if (typingRoutes.includes(next)) {
      const incoming = sessions[next];
      if (!incoming || incoming.finished) {
        if (next === "code") startCode({ navigate });
        else start("timed", undefined, { fresh: true, navigate });
        return;
      }
      const workspace = $("#typing-workspace");
      const destination = $("#" + next + "-workspace");
      if (workspace.parentElement !== destination) destination.append(workspace);
      activateSession(incoming);
    }
    const whyPage = next === "why" && location.protocol !== "file:";
    const address = whyPage ? whyPath : `${location.pathname === whyPath ? "/" : ""}#${next}`;
    if (navigate && new URL(address, location.href).href !== location.href) history.pushState(null, "", address);
    const changedView = view !== next;
    clearTimeout(replayTimer);
    view = next;
    document.title = next === "why" ? "Why KeyTrail — Typing Practice That Targets Your Mistakes" : "KeyTrail — Typing Studio";
    for (const route of routes) $("#" + route + "-view").hidden = route !== next;
    for (const link of document.querySelectorAll("[data-nav]")) {
      const activeNav = next === "results" ? currentResult.mode === "code" ? "code" : "practice" : next;
      if (link.dataset.nav === activeNav) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    }
    document.body.classList.toggle("focus-mode", focus && typingRoutes.includes(next));
    if (next === "practice") renderSidebar();
    if (next === "code") renderCodeControls();
    if (next === "results") renderResults();
    if (next === "lab") renderLab();
    if (next === "progress") renderProgress();
    renderGuide();
    if (typingRoutes.includes(next)) markPassage();
    if (navigate) window.scrollTo(0, 0);
    window.KeyTrailHomeMotion.setActive(next === "home");
    window.KeyTrailFeedback.setView(next);
    window.KeyTrailCompetition.setView(next);
    if (navigate && changedView) window.KeyTrailTrackMotion.reveal(next);
  }

  function readRoute() {
    const hash = location.hash.slice(1);
    if (hash === "main") return;
    const whyPage = location.pathname === whyPath || $("#why-view").contains(document.getElementById(hash));
    const next = routes.includes(hash) ? hash : whyPage ? "why" : "home";
    if (next !== view) setView(next, false);
  }

  function focusTyping() {
    if (!typingRoutes.includes(view)) setView(session.mode === "code" ? "code" : "practice");
    fields.capture.focus({ preventScroll: true });
  }

  function applySettings() {
    document.documentElement.dataset.theme = data.settings.theme;
    document.body.classList.toggle("large-text", data.settings.size === "large");
    $("#keyboard-panel").hidden = !data.settings.keyboard;
    $("#keyboard-toggle").textContent = data.settings.keyboard ? "Hide keyboard" : "Show keyboard";
    $("#keyboard-toggle").setAttribute("aria-expanded", String(data.settings.keyboard));
    $(".rates").hidden = !data.settings.stats;
    for (const field of document.querySelectorAll("[data-setting]")) {
      if (field.type === "checkbox") field.checked = data.settings[field.dataset.setting];
      else field.value = data.settings[field.dataset.setting];
    }
  }

  function start(mode, text, { fresh = false, focusInput = false, target = "", flow = "", navigate = true, exercise = null } = {}) {
    const previous = session?.mode === mode ? session.text : "";
    const passage = text ?? engine.buildPrompt(mode, options, fresh, fresh ? previous : "");
    const next = mode === "code" ? "code" : "practice";
    sessions[next] = {
      mode, text: passage, target, flow, exercise,
      limit: mode === "timed" ? options.seconds : 0,
      label: mode === "timed" ? options.seconds + " s" : mode === "words" ? options.words + " words"
        : exercise?.language ? code.languages[exercise.language].name : exercise ? "Custom code" : target.toUpperCase(),
      drift: false,
      finished: false,
      run: new engine.Attempt(passage, { strict: exercise?.strict ?? (data.settings.strict && mode !== "zen" && !flow), zen: mode === "zen" }),
    };
    setView(next, navigate);
    markPassage();
    if (focusInput) focusTyping();
  }

  function startCode({ navigate = true, focusInput = false, fresh = false } = {}) {
    const { language, lesson } = codeSelection;
    const previous = fresh ? sessions.code?.exercise?.title : "";
    const { text, ...exercise } = code.exercise(language, lesson, previous);
    start("code", text, { exercise, navigate, focusInput });
  }

  function activateSession(incoming) {
    if (session === incoming) return;
    const now = performance.now();
    if (session && !session.finished && session.run.started !== null) session.pausedAt = now;
    session = incoming;
    if (session.pausedAt !== undefined) {
      const paused = now - session.pausedAt;
      session.run.started += paused;
      session.run.lastInput += paused;
      delete session.pausedAt;
    }
    fields.capture.value = "";
    fields.capture.disabled = false;
    fields.window.scrollTop = 0;
    fields.status.textContent = "";
    fields.hint.innerHTML = session.mode === "zen"
      ? icon("feather") + " Type freely, then finish when you’re ready."
      : session.mode === "code"
        ? icon("keyboard") + " " + codeInputHint
        : icon("keyboard") + " Click the passage or start typing.";
    renderControls();
    makePassage();
    $("#keyboard").innerHTML = keyboardMarkup(undefined, session.mode === "code");
    const hardStop = session.limit && session.run.started !== null ? session.run.started + session.limit * 1000 : Infinity;
    if (now < hardStop) renderLive(now);
    paintKeys();
  }

  function renderCodeControls() {
    const { language, lesson, privateText, packId } = session.exercise;
    const spec = code.languages[language || codeSelection.language];
    $("#code-language").value = codeSelection.language;
    $("#code-lessons").innerHTML = Object.entries(code.lessons).map(([key, label]) =>
      `<button class="text-button" type="button" data-action="code-lesson" data-value="${key}" aria-pressed="${!privateText && !packId && key === lesson}">${label}</button>`).join("") +
      `<button class="text-button" type="button" data-action="show-packs" aria-expanded="${projectsOpen}" aria-controls="project-packs">Project packs</button>`;
    $("#code-symbol-hint").textContent = spec.hint;
    $("#code-symbols").innerHTML = spec.focus.map((token) =>
      `<button class="symbol-key" type="button" data-action="code-symbol" data-value="${escape(token)}" aria-label="Drill ${escape(token)}">${escape(token)}</button>`).join("");
    const banner = $("#code-check-banner");
    const follow = data.codeFollow;
    const currentStage = follow && session.exercise.checkId === follow.id && !session.finished;
    banner.innerHTML = currentStage || follow?.phase === "complete" ? "" : codeCheckMarkup(follow);
    banner.hidden = !banner.innerHTML;
    renderProjectPacks();
    updatePaceControls();
  }

  function renderProjectPacks() {
    const panel = $("#project-packs");
    panel.hidden = !projectsOpen;
    if (!projectsOpen) return;
    panel.innerHTML = Object.entries(code.packs).map(([id, pack]) => {
      const complete = data.packProgress[id] || [];
      const next = pack.lessons.findIndex((_, index) => !complete.includes(index));
      const rows = pack.lessons.map(([title], index) => `<li>
        ${makeButton(escape(title), "pack-lesson", "secondary", `data-pack="${id}" data-index="${index}"`)}
        <span class="small muted">${complete.includes(index) ? "Complete" : index === next ? "Up next" : ""}</span></li>`).join("");
      return `<section class="pack-card"><h3>${pack.title}</h3>
        <p class="small muted">${code.languages[pack.language].name} · ${pack.version} · ${complete.length}/${pack.lessons.length} complete</p>
        <p class="small muted">${pack.description}</p>
        <ul>${rows}</ul><p class="small"><a href="${pack.source}">Source</a> · <a href="${pack.notice}">${pack.license} notice</a></p></section>`;
    }).join("");
  }

  function startPackLesson(id, index) {
    const pack = code.packs[id];
    if (!pack?.lessons[index]) return;
    const [name, text] = pack.lessons[index];
    projectsOpen = false;
    codeSelection.language = pack.language;
    start("code", text, { focusInput: true, exercise: {
      language: pack.language, packId: id, packIndex: index, kind: "pack", title: pack.title + " · " + name,
    } });
  }

  function codeComparisonKey() {
    const { exercise, run } = session;
    if (!exercise || exercise.privateText || exercise.checkId) return null;
    const key = ["code", exercise.language, exercise.title, run.strict];
    if (exercise.revision) key.push(exercise.revision);
    return JSON.stringify(key);
  }

  function updatePaceControls() {
    const key = codeComparisonKey();
    session.paceReference = key ? data.history.find((row) => row.comparisonKey === key && row.elapsed >= 1000) : null;
    const button = $("#pace-caret-toggle");
    button.disabled = !session.paceReference;
    button.setAttribute("aria-pressed", String(Boolean(session.paceReference && data.settings.paceCaret)));
    $("#pace-caret-note").textContent = session.paceReference
      ? `Previous matching attempt · ${(session.paceReference.elapsed / 1000).toFixed(1)} s`
      : key ? "Finish this exercise to unlock a personal pace reference."
        : "Available on repeatable built-in exercises.";
    paintPace(performance.now());
  }

  function paintPace(now) {
    let nextMark;
    if (session.mode === "code" && session.paceReference && data.settings.paceCaret) {
      const run = session.run;
      const elapsed = run.started === null ? 0 : now - run.started;
      const position = Math.floor(run.prompt.length * elapsed / session.paceReference.elapsed);
      nextMark = charNodes[position];
    }
    if (paceMark === nextMark) return;
    paceMark?.classList.remove("pace-current");
    nextMark?.classList.add("pace-current");
    paceMark = nextMark;
  }

  function renderControls() {
    const guided = Boolean(session.flow);
    const coding = session.mode === "code";
    $("#typing-workspace").classList.toggle("coding-workspace", coding);
    $("#practice-title").textContent = coding ? session.exercise.title : guided ? labels[session.flow] + " · " + session.target.toUpperCase() : session.mode === "drill" ? "Focused drill" : "Practice session";
    $("#modes").hidden = coding;
    $("#practice-options").hidden = coding;
    $("#modes").innerHTML = publicModes.map((key) => `<button class="text-button" type="button" data-action="mode" data-value="${key}" aria-pressed="${key === session.mode}" ${guided ? "disabled" : ""}>${icon(modeIcons[key])}${labels[key]}</button>`).join("");
    const groups = {
      timed: { setting: "seconds", items: [15, 30, 60, 120] },
      words: { setting: "words", items: [10, 25, 50, 100] },
      quotes: { setting: "quote", items: ["short", "medium", "long"] },
    };
    const group = groups[session.mode];
    const presets = $("#presets");
    presets.innerHTML = group
      ? group.items.map((item) => `<button class="text-button preset-button" type="button" data-action="preset" data-setting-key="${group.setting}" data-value="${item}" aria-pressed="${options[group.setting] === item}">${item}${session.mode === "timed" ? "s" : ""}</button>`).join("")
      : `<span class="muted small">${guided ? "Guided letter practice" : session.mode === "drill" ? "Targeted words" : session.mode === "zen" ? "Untimed free typing" : "Your own text"}</span>`;
    const modifiers = $("#modifiers");
    modifiers.hidden = !["timed", "words"].includes(session.mode);
    for (const key of ["punctuation", "numbers"]) $("[data-action='" + key + "']").setAttribute("aria-pressed", String(options[key]));
    $("[data-action='next-text']").hidden = guided || ["zen", "drill"].includes(session.mode);
    $("#new-text-label").textContent = !coding ? "New text" : session.exercise.packId ? "Project lessons" : session.exercise.privateText ? "Use another snippet"
      : session.exercise.lesson === "functions" || session.exercise.title.startsWith("Drill ") ? "New exercise" : "Repeat exercise";
    $("#keyboard-title-label").textContent = coding ? "US QWERTY keyboard guide" : "Keyboard guide";
    $("#leave-guided").hidden = !guided;
    $("#finish-zen").hidden = session.mode !== "zen";
    $("#finish-zen").disabled = !session.run.typed.length;
  }

  function makePassage() {
    const prompt = session.run.prompt;
    fields.passage.replaceChildren();
    fields.passage.classList.toggle("code", session.mode === "code" || session.mode === "zen");
    $("#accessible-prompt").textContent = session.mode === "zen" ? "Free practice. Type any text." : session.text;
    charNodes = [];
    lastMark = undefined;
    const fragment = document.createDocumentFragment();
    if (session.mode === "code" && prompt.length) {
      const lines = session.text.normalize("NFC").split("\n");
      for (const [index, line] of lines.entries()) {
        const row = document.createElement("div");
        row.className = "code-line";
        row.dataset.line = String(index + 1);
        const content = document.createElement("span");
        const styles = code.tokens(line).flatMap(({ text, style }) => Array(text.length).fill(style));
        let column = 0;
        for (const letter of engine.graphemes(line)) {
          addCharacter(content, letter, styles[column]);
          column += letter.length;
        }
        if (index < lines.length - 1) addCharacter(content, "\n", "newline");
        row.append(content);
        fragment.append(row);
      }
      fields.passage.append(fragment);
      session.run.typed.forEach((_, index) => paintCharacter(index));
      markPassage();
      return;
    }
    let word = null;
    let wordSize = 0;
    for (const letter of prompt) {
      if (/^\s$/u.test(letter)) {
        word = null;
        addCharacter(fragment, letter);
      } else {
        if (!word) {
          word = document.createElement("span");
          word.className = "word";
          fragment.append(word);
          wordSize = 0;
        }
        wordSize++;
        if (wordSize > 14) word.classList.add("long");
        addCharacter(word, letter);
      }
    }
    if (!prompt.length) {
      const caret = document.createElement("span");
      caret.className = "char current";
      fragment.append(caret);
    }
    fields.passage.append(fragment);
    session.run.typed.forEach((_, index) => paintCharacter(index));
    markPassage();
  }

  function displayCharacter(character) {
    return character === "\n" && session.mode === "code" ? "↵" : character;
  }

  function addCharacter(parent, letter, style) {
    const char = document.createElement("span");
    char.className = "char";
    if (style) char.classList.add("tok-" + style);
    char.textContent = displayCharacter(letter);
    charNodes.push(char);
    parent.append(char);
  }

  function paintCharacter(index) {
    const node = charNodes[index];
    if (!node) return;
    const expected = session.run.prompt[index];
    const typed = session.run.typed[index];
    const correct = typed === expected;
    node.classList.toggle("correct", typed !== undefined && correct);
    node.classList.toggle("incorrect", typed !== undefined && !correct);
    node.textContent = typed === undefined || correct
      ? displayCharacter(expected)
      : typed === " " || typed === "\n" ? "·" : typed;
  }

  function markPassage(indexChanged) {
    const run = session.run;
    if (run.zen) {
      const caret = document.createElement("span");
      caret.className = "char current";
      fields.passage.replaceChildren(run.typed.join(""), caret);
      fields.window.scrollTop = fields.window.scrollHeight;
      return;
    }
    if (lastMark) lastMark.classList.remove("current", "strict-error");
    if (indexChanged !== undefined) paintCharacter(indexChanged);
    lastMark = charNodes[run.typed.length];
    if (lastMark) {
      lastMark.classList.add("current");
      if (session.drift) lastMark.classList.add("strict-error");
      const line = Number.parseFloat(getComputedStyle(fields.window).lineHeight);
      const top = lastMark.offsetTop;
      if (top < fields.window.scrollTop || top > fields.window.scrollTop + line * 1.6) {
        fields.window.scrollTop = Math.max(0, top - line * .22);
      }
    }
  }

  function renderLive(now) {
    const { run, limit } = session;
    const hardStop = limit && run.started !== null ? run.started + limit * 1000 : Infinity;
    if (now >= hardStop) {
      finish(hardStop);
      return;
    }
    const stats = run.stats(now);
    fields.timer.textContent = timeLabel(limit ? Math.ceil(limit - stats.elapsed / 1000) : stats.elapsed / 1000);
    fields.wpm.textContent = stats.elapsed >= 1000 && !run.zen ? stats.wpm : "—";
    fields.accuracy.textContent = stats.accuracy === null || run.zen ? "—" : stats.accuracy + "%";
    const fraction = limit ? stats.elapsed / (limit * 1000) : run.typed.length / Math.max(1, run.prompt.length);
    fields.fill.style.width = (run.zen ? 0 : Math.min(100, fraction * 100)) + "%";
    paintPace(now);
  }

  function input(text, physicalKey) {
    if (session.finished) return;
    const { run, limit } = session;
    const unstarted = run.started === null;
    const now = performance.now();
    if (limit && run.started !== null && now - run.started >= limit * 1000) {
      finish(run.started + limit * 1000);
      return;
    }
    for (const character of engine.graphemes(text.replace(/\r\n?/g, "\n"))) {
      if (/^[\u0000-\u0009\u000b-\u001f\u007f]$/u.test(character)) continue;
      if (character === "\n" && session.mode !== "code" && session.mode !== "zen") continue;
      const index = run.typed.length;
      const correct = run.enter(character, now);
      session.drift = !correct && run.strict;
      markPassage(index);
      playSound(correct);
      touchKey(physicalKey || character, correct);
      if (!correct) fields.status.textContent = "Typo at character " + (index + 1) + ". Expected " + readable(run.prompt[index]) + ".";
      if (run.complete) {
        finish(now);
        return;
      }
    }
    fields.hint.textContent = run.zen ? "Free typing · Your text is discarded when you finish."
      : session.mode === "code" ? codeInputHint : "Backspace to correct.";
    $("#finish-zen").disabled = !run.typed.length;
    renderLive(now);
    if (unstarted && run.started !== null) renderGuide();
  }

  function removeLast() {
    if (session.finished) return;
    const index = session.run.typed.length - 1;
    session.run.backspace(performance.now());
    session.drift = false;
    markPassage(index);
    touchKey("Backspace", true);
    $("#finish-zen").disabled = !session.run.typed.length;
  }

  function playSound(correct, enabled = data.settings.sound) {
    if (!enabled || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") void audio.resume().catch(() => {});
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      oscillator.frequency.value = correct ? 230 : 110;
      volume.gain.setValueAtTime(.045, audio.currentTime);
      volume.gain.exponentialRampToValueAtTime(.001, audio.currentTime + .055);
      oscillator.connect(volume).connect(audio.destination);
      oscillator.start();
      oscillator.stop(audio.currentTime + .06);
    } catch {
      // Typing remains available when the device does not expose audio.
    }
  }

  function finish(now) {
    if (session.finished || !session.run.entries) return;
    session.finished = true;
    const at = Date.now();
    const coding = session.mode === "code";
    const privateText = ["custom", "zen"].includes(session.mode) || Boolean(session.exercise?.privateText);
    const temporaryPairs = coding && privateText ? session.run.codePairs() : null;
    const metrics = session.run.report(now, privateText, coding);
    const comparisonKey = coding && !privateText
      ? codeComparisonKey()
      : ["timed", "words"].includes(session.mode)
      ? JSON.stringify([session.mode, session.label, options.punctuation, options.numbers, session.run.strict])
      : null;
    const result = {
      ...metrics,
      id: String(at) + "-" + Math.random().toString(36).slice(2, 8),
      at, mode: session.flow || session.mode, label: session.label, target: session.target, guided: Boolean(session.flow),
      comparisonKey, privateText,
    };
    if (coding && !privateText) {
      result.codeLanguage = session.exercise.language;
      result.exerciseTitle = session.exercise.title;
      result.codePracticeKind = session.exercise.kind || session.exercise.lesson;
      if (session.exercise.packId) {
        const { packId, packIndex } = session.exercise;
        result.codePack = { id: packId, index: packIndex };
        const completed = data.packProgress[packId] ??= [];
        if (!completed.includes(packIndex)) completed.push(packIndex);
      }
      if (session.exercise.checkId) {
        result.codeCheckId = session.exercise.checkId;
        advanceCodeCheck(result, session.exercise);
      }
    }
    session.resultId = result.id;
    if (session.mode === "zen") Object.assign(result, { wpm: null, raw: null, accuracy: null });
    const day = engine.dayKey(at);
    data.daily[day] = (data.daily[day] || 0) + result.activeMs;
    for (const key of Object.keys(data.daily)) {
      if (key < engine.dayOffset(day, -366)) delete data.daily[key];
    }
    data.history = [result, ...data.history].slice(0, 160);
    if (session.flow) updateFollow(result, session.flow);
    if (privateText) {
      session.text = "";
      session.run = new engine.Attempt("", { zen: session.mode === "zen" });
      if (session.mode === "custom") $("#custom-text").value = "";
      if (coding) $("#custom-code-text").value = "";
      fields.capture.value = "";
      makePassage();
    }
    save();
    fields.capture.disabled = true;
    if (typingRoutes.includes(view)) {
      currentResult = temporaryPairs
        ? { ...result, codePairs: temporaryPairs, codeLanguage: codeSelection.language }
        : result;
      setView("results");
      $("#results-title").focus();
    } else if (view === "progress") {
      renderProgress();
      renderGuide();
    }
    else if (view === "lab") renderLab();
  }

  function readable(character) {
    if (character === " ") return "space";
    if (character === "\n") return "Enter";
    return character || "—";
  }

  function keyboardMarkup(tallies, coding = false) {
    const caps = (coding ? codeKeyRows : keyRows).map((row, index) => {
      const keys = [...row].map((key) => [key, key.toUpperCase()]);
      if (index === 0) keys.push(["Backspace", "⌫"]);
      if (index === 1 && coding) keys.unshift(["Tab", "Tab"]);
      if (index === 2) keys.push(["Enter", "Enter"]);
      if (index === 3) {
        keys.unshift(["ShiftLeft", "Shift"]);
        keys.push(["ShiftRight", "Shift"]);
      }
      return keys;
    });
    caps.push([[" ", "Space"]]);
    return caps.map((row) => `<div class="keyboard-row">${row.map(([key, label]) => {
      const score = tallies?.[key];
      const heat = score?.misses ? 28 + Math.round(72 * score.misses / score.seen) : 0;
      const finger = fingerLabel(key);
      const tip = score ? `${label}: ${score.misses} of ${score.seen} missed` : finger ? `${label} · ${finger}` : label;
      return `<span class="key ${key.length > 1 ? "special" : ""} ${key === " " ? "space" : ""} ${heat ? "heat" : ""}" ${heat ? `style="--heat:${heat}%"` : ""} title="${escape(tip)}" data-key="${escape(key)}">${escape(label)}</span>`;
    }).join("")}</div>`).join("");
  }

  function fingerLabel(key) {
    if (key === " ") return "Either thumb";
    const assignment = keyFingers.get(key);
    if (!assignment) return "";
    const { hand, finger } = assignment;
    return hand[0].toUpperCase() + hand.slice(1) + " " + finger + " finger";
  }

  function hasTabIndent(run) {
    const cursor = run.typed.length;
    if (run.prompt.slice(cursor, cursor + 4).join("") !== "    ") return false;
    for (let index = cursor - 1; index >= 0 && run.prompt[index] !== "\n"; index--) {
      if (run.prompt[index] !== " ") return false;
    }
    return true;
  }

  function paintKeys(correct = true) {
    const expected = session.run.prompt[session.run.typed.length];
    const tab = session.mode === "code" && hasTabIndent(session.run);
    const keyName = tab ? "Tab" : baseKey(expected);
    const finger = keyFingers.get(keyName);
    const shifted = Boolean(expected && (shiftSymbols.includes(expected) || /^[A-Z]$/.test(expected)));
    const shiftSide = shifted && finger ? (finger.hand === "left" ? "right" : "left") : "";
    const shiftKey = shiftSide === "right" ? "ShiftRight" : shiftSide === "left" ? "ShiftLeft" : "";
    const keyLabel = expected && /^[a-z]$/.test(expected) ? expected.toUpperCase() : expected;
    $("#next-key-preview").textContent = tab ? "Tab" : expected === " " ? "Space" : expected === "\n" ? "Enter" : keyLabel || "—";
    $("#next-finger").textContent = fingerLabel(keyName) || (expected ? "Use your layout to enter this character" : "No next key");
    $("#next-key-modifier").textContent = shiftSide ? `Hold ${shiftSide} Shift with your ${shiftSide} pinky.`
      : tab ? "Inserts four spaces." : "";
    for (const cap of $("#keyboard").querySelectorAll("[data-key]")) {
      const key = cap.dataset.key;
      cap.classList.toggle("expected", key === keyName || key === shiftKey);
      cap.classList.toggle("hit", key === hotKey && correct);
      cap.classList.toggle("missed", key === hotKey && !correct);
    }
  }

  function baseKey(character) {
    if (!character) return "";
    if (character === "\n") return "Enter";
    const shifted = shiftSymbols.indexOf(character);
    return shifted >= 0 ? plainSymbols[shifted] : character.length === 1 ? character.toLowerCase() : character;
  }

  function touchKey(character, correct) {
    hotKey = baseKey(character);
    paintKeys(correct);
    clearTimeout(keyFlash);
    keyFlash = setTimeout(() => {
      hotKey = "";
      paintKeys();
    }, 150);
  }

  function dailyStatus() {
    const today = engine.dayKey();
    const goal = data.settings.goal * 60000;
    const duration = data.daily[today] || 0;
    let streak = 0;
    let cursor = duration >= goal ? today : engine.dayOffset(today, -1);
    while ((data.daily[cursor] || 0) >= goal) {
      streak++;
      cursor = engine.dayOffset(cursor, -1);
    }
    return { today, goal, duration, streak };
  }

  function dailyMarkup() {
    const { today, goal, duration, streak } = dailyStatus();
    const days = Array.from({ length: 7 }, (_, index) => {
      const date = engine.dayOffset(today, index - 6);
      const value = data.daily[date] || 0;
      const name = new Date(date + "T12:00:00Z").toLocaleDateString("en", { weekday: "short", timeZone: "UTC" });
      return `<div class="day ${date === today ? "today" : ""} ${value >= goal ? "complete" : value ? "active" : ""}" title="${name}, ${timeLabel(value / 1000)} active" aria-label="${name}, ${timeLabel(value / 1000)} active"><span aria-hidden="true">${name.slice(0, 2)}</span><span class="day-mark" aria-hidden="true"></span></div>`;
    }).join("");
    return `<div class="goal-counter"><strong>${timeLabel(duration / 1000)}</strong><span>of ${data.settings.goal} min</span></div>
      <progress max="${goal}" value="${duration}" aria-label="Today’s active typing goal"></progress>
      <div class="week" aria-label="Last seven days">${days}</div>
      <p class="streak">${duration >= goal ? "Goal complete · " : ""}${streak} day${streak === 1 ? "" : "s"} in a row</p>`;
  }

  function renderGuide() {
    const slot = ["practice", "code", "results", "progress"].includes(view) ? $("#" + view + "-guide") : null;
    if (!slot) {
      window.KeyTrailGuide.render(null);
      return;
    }
    const { goal, duration, streak } = dailyStatus();
    const language = view === "code" ? session.exercise.language : view === "results" ? currentResult.codeLanguage : "";
    const records = language ? data.history.filter((result) => result.codeLanguage === language) : data.history;
    const latest = records.find(({ wpm, accuracy }) => Number.isFinite(wpm) && Number.isFinite(accuracy));
    const previous = latest?.comparisonKey
      ? records.find(({ id, comparisonKey }) => id !== latest.id && comparisonKey === latest.comparisonKey)
      : undefined;
    const seconds = Math.ceil(Math.max(0, goal - duration) / 1000);
    const minutes = Math.floor(seconds / 60);
    const rest = seconds % 60;
    const remaining = minutes ? minutes + " min" + (rest ? " " + rest + " sec" : "") : rest + " sec";
    window.KeyTrailGuide.render(slot, {
      view,
      streak,
      total: records.length,
      language: language ? code.languages[language]?.name : "",
      latest,
      comparable: previous,
      remaining,
      reached: duration >= goal,
      inSession: typingRoutes.includes(view) && !session.finished && session.run.started !== null,
      ready: !language && view !== "code" && data.follow && followReady(data.follow) && !(view === "practice" && session.flow === "check")
        ? data.follow.letter.toUpperCase()
        : "",
    });
  }

  function renderSidebar() {
    $("#goal-content").innerHTML = dailyMarkup();
    const top = engine.ranked(engine.combine(data.history, "letters")).slice(0, 3);
    const card = $("#insights");
    if (!top.length) {
      card.innerHTML = '<p class="small muted">Finish a session to see which letters deserve another look.</p><div class="empty-keys" aria-hidden="true"><span>—</span><span>—</span><span>—</span></div>';
    } else {
      card.innerHTML = '<p class="small muted">Your most-missed letters across saved sessions.</p><div class="empty-keys">' +
        top.map(([key, count]) => `<span class="letter" title="${count.misses} of ${count.seen} first tries missed">${key.toUpperCase()}</span>`).join("") + "</div>";
    }
    const banner = $("#check-banner");
    banner.innerHTML = session.flow && !session.finished ? "" : followMarkup(false);
    banner.hidden = !banner.innerHTML;
  }

  function followReady(follow) {
    return follow.phase === "waiting" && engine.dayKey(Date.now(), follow.zone) > follow.day;
  }

  function followMarkup(showComplete) {
    const follow = data.follow;
    if (!follow) return "";
    const letter = follow.letter.toUpperCase();
    if (follow.phase === "complete") {
      if (!showComplete) return "";
      const days = engine.daysBetween(follow.day, follow.checkedDay);
      const rows = [
        ["Baseline", follow.scores.baseline],
        ["Immediate retest", follow.scores.retest],
        [days === 1 ? "Next-day check" : days + " days later", follow.scores.check],
      ].map(([label, score]) => `<tr><td>${label}</td><td>${score.misses} / ${score.seen}</td><td>${score.wpm}</td></tr>`).join("");
      return `<section class="card view-card"><h2>${letter} across three passages</h2>
        <div class="table-wrap"><table><thead><tr><th scope="col">Stage</th><th scope="col">First-try misses</th><th scope="col">WPM</th></tr></thead><tbody>${rows}</tbody></table></div>
        <p class="small muted">Each passage has 10 opportunities for ${letter}. Compare the miss counts alongside typing speed.</p></section>`;
    }
    const ready = followReady(follow);
    const messages = {
      baseline: ["Establish your " + letter + " baseline", "Type a short assessment with 10 opportunities for " + letter + ".", "Start baseline"],
      drill: ["Practice " + letter, "Work through words that contain your target letter.", "Start letter drill"],
      retest: ["Retest " + letter, "Try your target letter in a fresh passage.", "Start immediate retest"],
    };
    if (follow.phase === "waiting") {
      messages.waiting = ready
        ? ["Check your " + letter + " progress", "Your fresh follow-up passage is ready.", "Start follow-up"]
        : ["Your " + letter + " follow-up is scheduled", "Return on " + engine.dayOffset(follow.day, 1) + " in " + follow.zone + " for a fresh passage.", ""];
    }
    const [title, description, cta] = messages[follow.phase];
    return `<section class="card check-callout"><div><h2>${title}</h2><p class="small muted">${description}</p></div>${cta ? makeButton(cta, "follow-resume", "primary") : ""}</section>`;
  }

  function startFollow(letter) {
    if (data.follow && data.follow.phase !== "complete") return;
    const passages = engine.assessmentSet(letter);
    if (!passages || !/^[a-z]$/.test(letter)) return;
    data.follow = {
      letter, passages, phase: "baseline", scores: {},
      zone: Intl.DateTimeFormat().resolvedOptions().timeZone, day: "",
    };
    save();
    resumeFollow();
  }

  function resumeFollow() {
    const follow = data.follow;
    if (!follow || follow.phase === "complete") return;
    if (view === "practice" && !session.finished && session.flow && session.target === follow.letter && session.run.entries) {
      focusTyping();
      return;
    }
    const phase = followReady(follow) ? "check" : follow.phase;
    const index = { baseline: 0, retest: 1, check: 2 }[phase];
    if (phase === "waiting") return;
    const text = phase === "drill" ? engine.drillFor(follow.letter) : follow.passages[index];
    start("drill", text, { target: follow.letter, flow: phase, focusInput: true });
  }

  function updateFollow(result, phase) {
    const follow = data.follow;
    if (!follow || follow.letter !== result.target) return;
    if (phase !== "drill") {
      const tally = result.letters[follow.letter];
      follow.scores[phase] = { seen: tally.seen, misses: tally.misses, wpm: result.wpm };
    }
    if (phase === "retest") follow.day = engine.dayKey(result.at, follow.zone);
    if (phase === "check") follow.checkedDay = engine.dayKey(result.at, follow.zone);
    follow.phase = { baseline: "drill", drill: "retest", retest: "waiting", check: "complete" }[phase];
  }

  function startCodeCheck(language, pair) {
    if (data.codeFollow && data.codeFollow.phase !== "complete") return;
    const assessment = code.pairAssessments(language, pair);
    if (!assessment) return;
    data.codeFollow = {
      id: Date.now() + "-" + Math.random().toString(36).slice(2, 8),
      language, pair, assessment, strict: data.settings.strict,
      phase: "baseline", scores: {}, zone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
    save();
    resumeCodeCheck();
  }

  function resumeCodeCheck() {
    const follow = data.codeFollow;
    if (!follow || follow.phase === "complete") return;
    const phase = followReady(follow) ? "check" : follow.phase;
    if (phase === "waiting") return;
    projectsOpen = false;
    const active = sessions.code;
    if (active && !active.finished && active.exercise.checkId === follow.id && active.exercise.phase === phase) {
      setView("code");
      focusTyping();
      return;
    }
    const titles = { baseline: "Pair baseline", drill: "Focused pair drill", retest: "Immediate pair retest", check: "Next-day pair check" };
    const promptIndex = { baseline: 0, retest: 1, check: 2 };
    const text = phase === "drill" ? code.target(follow.language, follow.pair).text : follow.assessment.prompts[promptIndex[phase]];
    codeSelection.language = follow.language;
    start("code", text, { focusInput: true, exercise: {
      language: follow.language, lesson: "symbols", kind: "check",
      title: titles[phase] + " · " + follow.pair, checkId: follow.id, phase, strict: follow.strict,
    } });
  }

  function advanceCodeCheck(result, exercise) {
    const follow = data.codeFollow;
    if (!follow || follow.id !== exercise.checkId) return;
    const { phase } = exercise;
    if (phase !== (followReady(follow) ? "check" : follow.phase)) return;
    if (phase !== "drill") {
      const tally = result.codePairs[follow.pair];
      if (tally?.seen !== follow.assessment.count) return;
      follow.scores[phase] = { ...tally, wpm: result.wpm };
    }
    if (phase === "retest") follow.day = engine.dayKey(result.at, follow.zone);
    if (phase === "check") follow.checkedDay = engine.dayKey(result.at, follow.zone);
    follow.phase = { baseline: "drill", drill: "retest", retest: "waiting", check: "complete" }[phase];
    if (follow.phase === "complete") {
      const { assessment, ...completed } = follow;
      data.codeChecks = [{ ...completed, assessment: { count: assessment.count, kind: assessment.kind } }, ...data.codeChecks].slice(0, 30);
    }
  }

  function codeCheckMarkup(follow) {
    if (!follow) return "";
    const pair = escape(follow.pair);
    const language = code.languages[follow.language].name;
    if (follow.phase === "complete") {
      const days = engine.daysBetween(follow.day, follow.checkedDay);
      const rows = [
        ["Baseline", follow.scores.baseline],
        ["Immediate retest", follow.scores.retest],
        [days === 1 ? "Next day" : days + " days later", follow.scores.check],
      ].map(([stage, score]) => `<tr><td>${stage}</td><td>${score.misses} of ${score.seen}</td><td>${score.wpm}</td></tr>`).join("");
      return `<section class="card view-card"><h2>Next-day code comparison for <code>${pair}</code></h2>
        <p class="small muted">${language} · ${follow.assessment.count} opportunities per assessment</p>
        <div class="table-wrap"><table><thead><tr><th scope="col">Stage</th><th scope="col">First-try misses</th><th scope="col">WPM</th></tr></thead><tbody>${rows}</tbody></table></div></section>`;
    }
    const ready = followReady(follow);
    const controls = {
      baseline: ["Set a pair baseline", "Start pair baseline"],
      drill: ["Practise your target pair", "Start pair drill"],
      retest: ["Measure your immediate progress", "Start pair retest"],
      waiting: ready ? ["Your next-day code check is ready", "Start next-day code check"] : ["Next-day code check scheduled", ""],
    };
    const [heading, action] = controls[follow.phase];
    const description = follow.phase === "waiting" && !ready
      ? "Opens on " + engine.dayOffset(follow.day, 1) + " in " + follow.zone + "."
      : follow.phase === "drill" ? "Work through a focused repetition before the immediate assessment."
        : "Type a fresh " + follow.assessment.kind.replace(/s$/, "") + " with " + follow.assessment.count + " target opportunities.";
    const score = follow.scores.retest || follow.scores.baseline;
    const recap = score ? `<p class="small muted">${follow.scores.retest ? "Immediate retest" : "Baseline"} · ${score.misses} of ${score.seen} first tries missed.</p>` : "";
    return `<section class="card check-callout"><div><h2>${heading}</h2><p class="small muted">${language} · <code>${pair}</code> · ${description}</p>${recap}</div>
      ${action ? makeButton(action, "code-check-resume", "primary") : ""}</section>`;
  }

  function viewHead(id, section, title, description) {
    return `<header class="studio-masthead"><div class="studio-masthead-inner"><div>
      <p class="eyebrow"><span class="hero-rule"></span> ${section}</p>
      <h1 id="${id}" tabindex="-1">${title}</h1><p class="studio-intro">${description}</p>
    </div></div></header>`;
  }

  function metricsMarkup(entries) {
    return '<div class="metric-grid">' + entries.map(([value, label]) =>
      `<div class="card metric"><strong>${value}</strong><small>${label}</small></div>`).join("") + "</div>";
  }

  function errorRows(entries, actions = false) {
    if (!entries.length) return '<p class="small muted">There are no first-try misses to show here yet.</p>';
    return '<ul class="error-list">' + entries.map(([key, count]) => `<li><span class="letter">${escape(key.toUpperCase())}</span><span>${count.misses} of ${count.seen} first tries missed</span>${actions ? makeButton("Practice", "letter-drill", "secondary", `data-value="${escape(key)}" aria-label="Practice ${escape(key.toUpperCase())}"`) : ""}</li>`).join("") + "</ul>";
  }

  function wordReview(words, type, heading) {
    if (!words.length) return "";
    return `<div class="result-detail"><h3>${heading}</h3><div class="word-chips">${words.map((word) => `<span>${escape(word)}</span>`).join("")}</div>${makeButton("Practice " + type + " words", "word-drill", "secondary", `data-value="${type}"`)}</div>`;
  }

  function mistakeReview(records) {
    if (!records.length) return "";
    return `<details class="result-detail"><summary>Mistake timeline</summary>
      ${makeButton("Replay mistakes", "replay", "secondary")} <span id="replay-output" class="small muted" role="status"></span>
      <ol>${records.map((record) => `<li>${mistakeText(record)}</li>`).join("")}</ol></details>`;
  }

  function mistakeText(record) {
    return `${(record.at / 1000).toFixed(1)}s · Expected ${escape(readable(record.expected))}, entered ${escape(readable(record.actual))}.`;
  }

  function codeTargetAttributes(language, pair) {
    return `data-language="${escape(language)}" data-value="${escape(pair)}"`;
  }

  function pairReview(result) {
    const language = result.codeLanguage;
    if (!result.codePairs || !language || !code.languages[language]) return "";
    const current = engine.ranked(result.codePairs);
    const history = result.privateText ? [] : data.history.filter((record) =>
      record.id !== result.id && record.codeLanguage === language && !["drill", "check"].includes(record.codePracticeKind));
    const recurring = engine.ranked(engine.combine(history, "codePairs")).find(([, count]) => count.seen >= 3);
    const suggested = current[0] || recurring;
    if (!suggested) {
      const observed = Object.keys(result.codePairs).length > 0;
      return `<section class="card view-card"><h2>Symbol pairs</h2><p class="small muted">${observed ? "You got every symbol pair on the first try." : "This exercise had no adjacent symbols to score."}</p></section>`;
    }
    const [pair, count] = suggested;
    const label = escape(pair);
    const attrs = codeTargetAttributes(language, pair);
    const where = current.length ? "in this exercise" : "across previous " + code.languages[language].name + " exercises";
    const heading = current.length ? "Most-missed symbol pair" : "Recurring symbol pair";
    const rows = current.slice(1, 5).map(([other, tally]) => `<li><span class="letter">${escape(other)}</span>
      <span>${tally.misses} of ${tally.seen} first tries missed</span>
      ${makeButton("Practice", "code-symbol", "secondary", codeTargetAttributes(language, other) + ` aria-label="Practice pair ${escape(other)}"`)}</li>`).join("");
    return `<section class="card view-card pair-review"><div class="pair-heading"><div><h2>${heading}</h2>
      <p><code class="letter">${label}</code> <span class="small muted">${count.misses} of ${count.seen} first tries missed ${where}.</span></p></div>
      <div class="pair-actions">${makeButton("Practice " + label, "code-symbol", "primary", attrs)}
      ${!result.privateText && (!data.codeFollow || data.codeFollow.phase === "complete") ? makeButton("Set up next-day check", "code-check-start", "secondary", attrs) : ""}</div></div>
      ${rows ? `<ul class="error-list">${rows}</ul>` : ""}</section>`;
  }

  function recoveryReview(result) {
    if (!result.recovery) return "";
    const { wrongEntries, backspaces, correctErased, byKey } = result.recovery;
    const total = wrongEntries + backspaces + correctErased;
    const quantity = (value, unit) => value + " " + unit + (value === 1 ? "" : "s");
    const rows = Object.entries(byKey)
      .map(([key, tally]) => [key, tally.entries + tally.backspaces + tally.correctErased])
      .sort((a, b) => b[1] - a[1])
      .slice(0, 4)
      .map(([key, cost]) => `<li><span class="letter">${escape(readable(key))}</span><span>${cost} extra keystroke${cost === 1 ? "" : "s"}</span></li>`).join("");
    return `<section class="card view-card"><h2>Typo recovery cost</h2><p><strong>${total}</strong> extra keystroke${total === 1 ? "" : "s"}.</p>
      <p class="small muted">${wrongEntries} wrong ${wrongEntries === 1 ? "entry" : "entries"} · ${quantity(backspaces, "recovery backspace")} · ${quantity(correctErased, "correct character")} typed and erased.</p>
      ${rows ? `<details class="result-detail"><summary>Cost by expected key</summary><ul class="error-list">${rows}</ul></details>` : ""}</section>`;
  }

  function projectResult(result) {
    if (!result.codePack) return "";
    const { id } = result.codePack;
    const pack = code.packs[id];
    if (!pack) return "";
    const complete = data.packProgress[id] || [];
    const next = pack.lessons.findIndex((_, index) => !complete.includes(index));
    return `<section class="card check-callout"><div><h2>${pack.title} lesson progress</h2><p class="small muted">${complete.length} of ${pack.lessons.length} lessons complete.</p></div>
      ${next < 0 ? makeButton("Review project lessons", "show-packs", "secondary")
        : makeButton("Next project lesson", "pack-lesson", "primary", `data-pack="${id}" data-index="${next}"`)}</section>`;
  }

  function codeReview(result) {
    if (!result.codeKeys) return '<section class="card view-card"><h2>Syntax key review</h2><p class="small muted">Finish a new code exercise to see symbol and indentation results.</p></section>';
    const keys = Object.values(result.codeKeys);
    const opportunities = keys.reduce((sum, count) => sum + count.seen, 0);
    const misses = keys.reduce((sum, count) => sum + count.misses, 0);
    const rows = engine.ranked(result.codeKeys).map(([key, count]) => {
      const label = escape(key);
      const action = result.codeLanguage && /^[\p{P}\p{S}]$/u.test(key)
        ? makeButton("Drill", "code-symbol", "secondary", `data-language="${result.codeLanguage}" data-value="${label}" aria-label="Drill ${label}"`) : "";
      return `<li><span class="letter">${label}</span><span>${count.misses} of ${count.seen} first tries missed</span>${action}</li>`;
    }).join("");
    return `<section class="card view-card"><h2>Syntax key review</h2>
      <p class="small muted">${opportunities ? `${opportunities - misses} of ${opportunities} symbol, indentation, and Enter positions on the first try.` : "This exercise had no scored syntax positions."}</p>
      ${rows ? `<ul class="error-list">${rows}</ul>` : ""}
      ${mistakeReview(result.mistakes)}</section>`;
  }

  function renderResults() {
    const result = currentResult;
    const coding = result.mode === "code";
    const errors = engine.ranked(result.letters);
    const isPrivate = result.privateText || ["custom", "zen"].includes(result.mode);
    const recommended = errors.find(([letter, count]) => count.seen >= 8 && count.misses >= 2 && engine.assessmentSet(letter));
    const flowResult = result.guided && data.follow?.letter === result.target;
    const showFollow = !coding && (flowResult || (data.follow && data.follow.phase !== "complete"));
    const codeFollow = coding && result.codeCheckId
      ? (data.codeFollow?.id === result.codeCheckId ? data.codeFollow : data.codeChecks.find((check) => check.id === result.codeCheckId))
      : coding && data.codeFollow?.phase !== "complete" ? data.codeFollow : null;
    const date = new Date(result.at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" });
    const recommendation = recommended && !coding && !showFollow && !isPrivate
      ? `<section class="card check-callout"><div><h2>Work on ${recommended[0].toUpperCase()}</h2><p class="small muted">You missed ${recommended[1].misses} of ${recommended[1].seen} first tries. Measure that letter before, after, and the next day.</p></div>${makeButton("Start guided practice", "follow-start", "primary", `data-value="${recommended[0]}"`)}</section>`
      : "";
    const explanation = isPrivate
      ? "Only summary scores for this session are kept."
      : "Backspace fixes the displayed passage. First-try errors stay in this report.";
    const review = isPrivate ? "" : `<div class="view-grid">
      <section class="card view-card"><h2>First-try errors</h2>${errorRows(errors.slice(0, 8), true)}
        <p class="small muted" style="margin-top:10px">${explanation}</p>${mistakeReview(result.mistakes)}</section>
      <section class="card view-card"><h2>Word practice</h2>
        ${result.missed.length || result.slow.length ? "" : '<p class="small muted">Type several complete words to unlock word review.</p>'}
        ${wordReview(result.missed, "missed", "Missed words")}${wordReview(result.slow, "slow", "Slow words")}</section></div>`;
    $("#results-view").innerHTML =
      viewHead("results-title", coding ? "CODE RESULTS" : "SESSION RESULTS", "Your <em>results.</em>", `${labels[result.mode]}${result.label ? " · " + escape(result.label) : ""}${result.exerciseTitle ? " · " + escape(result.exerciseTitle) : ""} · ${date}`) +
      '<div class="guided-view"><div class="guided-content">' +
      metricsMarkup([[result.wpm ?? "—", result.raw === null ? "WPM" : "WPM · " + result.raw + " raw"], [result.accuracy === null ? "—" : result.accuracy + "%", "Accuracy"], [result.longest ?? "—", "Longest clean stretch"], [timeLabel(result.elapsed / 1000), "Elapsed"]]) +
      (codeFollow ? codeCheckMarkup(codeFollow) : "") +
      (coding && !result.codeCheckId ? pairReview(result) : "") +
      projectResult(result) +
      `<div class="view-actions">${coding ? makeButton("Another code exercise", "new-code", "secondary") : makeButton("New practice", "new-practice", "primary")}${session.resultId === result.id && session.text && !session.flow ? makeButton(coding ? "Repeat exercise" : "Repeat text", "restart", "secondary") : ""}<a class="button secondary" href="#progress">View progress</a></div>` +
      (showFollow ? followMarkup(result.mode === "check") : recommendation) +
      (isPrivate ? `<section class="card view-card"><p class="small muted">${explanation}</p></section>` : coding ? codeReview(result) : review) +
      recoveryReview(result) +
      '</div><div id="results-guide"></div></div>';
  }

  function renderLab() {
    const letters = engine.combine(data.history, "letters");
    const pairs = engine.ranked(engine.combine(data.history, "pairs"));
    const errors = engine.ranked(letters);
    const ready = errors.find(([letter, count]) => count.seen >= 8 && count.misses >= 2 && engine.assessmentSet(letter));
    const flow = followMarkup(true);
    const suggestion = !data.follow || data.follow.phase === "complete"
      ? ready
        ? `<section class="card check-callout"><div><h2>Guided practice for ${ready[0].toUpperCase()}</h2><p class="small muted">Compare the same letter across three fresh passages.</p></div>${makeButton("Start guided practice", "follow-start", "primary", `data-value="${ready[0]}"`)}</section>`
        : '<section class="card view-card"><h2>Guided practice</h2><p class="small muted">A suggestion appears after you try a supported letter at least eight times and miss it twice.</p></section>'
      : "";
    $("#lab-view").innerHTML = viewHead("lab-title", "ERROR LAB", "Find your <em>weak keys.</em>", "Review first-try errors from saved sessions and practice the letters you miss most.") +
      `<div class="view-grid"><section class="card view-card">
        <h2>Keyboard heatmap</h2><div class="keyboard heatmap" aria-hidden="true">${keyboardMarkup(letters)}</div>
        <p class="small muted heat-legend">More color means a higher share of misses. Counts appear in the list.</p></section>
        <section class="card view-card"><h2>Most-missed letters</h2>${errorRows(errors, true)}</section></div>
      <div class="view-grid"><section class="card view-card"><h2>Letter pairs</h2><p class="small muted">Misses on the second letter of each pair.</p>${errorRows(pairs.slice(0, 6), true)}</section>
      <section class="card view-card"><h2>Choose a target</h2><label for="letter-select" class="small muted">Letter to practice</label>
        <select id="letter-select">${[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter) => `<option value="${letter.toLowerCase()}">${letter}</option>`).join("")}</select>
        ${makeButton("Start drill", "chosen-drill", "primary")}</section></div>` + flow + suggestion;
  }

  function progressPlot(records, metric) {
    if (!records.length) return '<p class="small muted">Finish a scored session in this mode to see your trend.</p>';
    const values = records.slice(0, 18).reverse().map((row) => row[metric]);
    const low = Math.min(...values);
    const high = Math.max(...values);
    const steps = values.map((score, index) => [
      values.length === 1 ? 300 : 24 + index * 552 / (values.length - 1),
      high === low ? 75 : 126 - (score - low) * 100 / (high - low),
    ]);
    const units = metric === "wpm" ? " WPM" : "%";
    return `<svg class="plot" viewBox="0 0 600 150" preserveAspectRatio="none" role="img" aria-label="${values.length} recent scores, ${low}${units} to ${high}${units}">
      ${[25, 75, 125].map((y) => `<path class="axis" d="M10 ${y}H590"/>`).join("")}
      <polyline fill="none" stroke="currentColor" stroke-width="2" points="${steps.map((point) => point.join(",")).join(" ")}"/>
      ${steps.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="currentColor"/>`).join("")}</svg>
      <p class="small muted">Range ${low}${units}–${high}${units} across ${values.length} recent session${values.length === 1 ? "" : "s"}.</p>`;
  }

  function renderProgress() {
    const records = data.history.filter((row) => progressFilter === "all" || row.mode === progressFilter);
    const scores = records.filter((row) => row[progressMetric] !== null);
    const best = Math.max(0, ...records.map((row) => row.wpm || 0));
    const accuracies = records.filter((row) => row.accuracy !== null);
    const accuracy = accuracies.length ? Math.round(accuracies.reduce((sum, row) => sum + row.accuracy, 0) / accuracies.length * 10) / 10 + "%" : "—";
    const active = records.reduce((sum, row) => sum + row.activeMs, 0);
    const filter = `<label>Mode <select id="history-mode"><option value="all">All sessions</option>${Object.entries(labels).map(([mode, label]) => `<option value="${mode}" ${mode === progressFilter ? "selected" : ""}>${label}</option>`).join("")}</select></label>`;
    const rows = records.map((row) => `<tr role="row"><td role="cell">${new Date(row.at).toLocaleDateString("en", { month: "short", day: "numeric", year: "numeric" })}</td><td role="cell">${labels[row.mode]}${row.label ? " · " + escape(row.label) : ""}${row.exerciseTitle ? " · " + escape(row.exerciseTitle) : ""}</td>
      <td role="cell"><span class="history-stat-label" aria-hidden="true">WPM</span>${row.wpm ?? "—"}</td>
      <td role="cell"><span class="history-stat-label" aria-hidden="true">Accuracy</span>${row.accuracy === null ? "—" : row.accuracy + "%"}</td>
      <td role="cell"><span class="history-stat-label" aria-hidden="true">Elapsed</span>${timeLabel(row.elapsed / 1000)}</td>
      <td role="cell">${makeButton("Review", "review", "secondary", `data-value="${escape(row.id)}"`)}</td></tr>`).join("");
    $("#progress-view").innerHTML =
      viewHead("progress-title", "PROGRESS", "See your practice <em>add up.</em>", "Track speed, accuracy, and time spent typing on this device.") +
      '<div class="guided-view"><div class="guided-content">' +
      metricsMarkup([[String(records.length), "Sessions"], [best || "—", "Best WPM"], [accuracy, "Average accuracy"], [timeLabel(active / 1000), "Active time"]]) +
      `<div class="view-grid"><section class="card view-card">
      <div class="history-tools"><h2>Session trend</h2>
        <label>Metric <select id="history-metric"><option value="wpm">Speed</option><option value="accuracy" ${progressMetric === "accuracy" ? "selected" : ""}>Accuracy</option></select></label></div>
        ${progressPlot(scores, progressMetric)}</section><section class="card view-card"><h2>Daily goal</h2>${dailyMarkup()}</section></div>
      <section class="card view-card"><div class="history-tools"><h2 id="history-title">Session history</h2>${filter}</div>
        ${records.length ? `<table class="history-table" role="table" aria-labelledby="history-title">
          <thead role="rowgroup"><tr role="row">${["Date", "Session", "WPM", "Accuracy", "Elapsed", "Results"].map((label) => `<th scope="col" role="columnheader">${label}</th>`).join("")}</tr></thead>
          <tbody role="rowgroup">${rows}</tbody></table>`
        : '<p class="small muted">Your completed sessions will appear here.</p><a class="button secondary" href="#practice" style="margin-top:12px">Start practice</a>'}</section>` +
      followMarkup(true) + codeCheckMarkup(data.codeFollow) + '</div><div id="progress-guide"></div></div>';
  }

  function restart() {
    if (session.finished && !session.text && session.mode === "custom") {
      $("#custom-dialog").showModal();
      return;
    }
    if (session.finished && session.exercise?.privateText) {
      $("#custom-code-dialog").showModal();
      return;
    }
    start(session.mode, session.text, { focusInput: true, target: session.target, flow: session.flow, exercise: session.exercise });
  }

  function newText() {
    if (session.flow || ["zen", "drill"].includes(session.mode)) return;
    if (session.mode === "code") {
      if (session.exercise.packId) {
        projectsOpen = true;
        renderCodeControls();
        $("#project-packs button").focus();
      } else if (session.exercise.privateText) $("#custom-code-dialog").showModal();
      else startCode({ fresh: true, focusInput: true });
    } else if (session.mode === "custom") $("#custom-dialog").showModal();
    else start(session.mode, undefined, { focusInput: true, fresh: true });
  }

  function toggleFocus() {
    if (!typingRoutes.includes(view)) setView(session.mode === "code" ? "code" : "practice");
    focus = !focus;
    document.body.classList.toggle("focus-mode", focus);
    const toggle = $("#focus-toggle");
    toggle.setAttribute("aria-pressed", String(focus));
    toggle.lastElementChild.textContent = focus ? "Exit focus" : "Focus mode";
  }

  function wordDrill(kind) {
    const words = currentResult[kind];
    if (!words?.length) return;
    const text = Array.from({ length: Math.max(words.length, 14) }, (_, index) => words[index % words.length]).join(" ");
    start("drill", text, { focusInput: true });
  }

  function letterDrill(value) {
    if (!/^[a-z]{1,2}$/.test(value)) return;
    start("drill", engine.drillFor(value), { focusInput: true, target: value });
  }

  function replay(button) {
    const output = $("#replay-output");
    const mistakes = currentResult.mistakes;
    if (button.getAttribute("aria-pressed") === "true") {
      clearTimeout(replayTimer);
      button.setAttribute("aria-pressed", "false");
      button.textContent = "Replay mistakes";
      return;
    }
    button.setAttribute("aria-pressed", "true");
    button.textContent = "Stop replay";
    let index = 0;
    function step() {
      const item = mistakes[index++];
      output.innerHTML = mistakeText(item);
      const next = mistakes[index];
      if (next) replayTimer = setTimeout(step, Math.min(1400, Math.max(400, next.at - item.at)));
      else {
        button.setAttribute("aria-pressed", "false");
        button.textContent = "Replay mistakes";
      }
    }
    step();
  }

  const actions = {
    mode: (button) => {
      const mode = button.dataset.value;
      if (mode === "custom") $("#custom-dialog").showModal();
      else if (mode === "code") {
        setView("code");
        $("#code-title").focus();
      }
      else if (mode !== session.mode || session.finished) start(mode, undefined, { focusInput: true });
      else focusTyping();
    },
    preset: (button) => {
      const { settingKey, value } = button.dataset;
      const setting = typeof options[settingKey] === "number" ? Number(value) : value;
      if (options[settingKey] === setting) return;
      options[settingKey] = setting;
      start(session.mode, undefined, { focusInput: true });
    },
    punctuation: () => {
      options.punctuation = !options.punctuation;
      start(session.mode, undefined, { focusInput: true });
    },
    numbers: () => {
      options.numbers = !options.numbers;
      start(session.mode, undefined, { focusInput: true });
    },
    restart,
    "next-text": newText,
    focus: toggleFocus,
    keyboard: () => {
      data.settings.keyboard = !data.settings.keyboard;
      save();
      applySettings();
    },
    settings: () => $("#settings-dialog").showModal(),
    commands: () => $("#commands-dialog").showModal(),
    "close-dialog": (button) => button.closest("dialog").close(),
    "command-type": (button) => { button.closest("dialog").close(); focusTyping(); },
    "command-restart": (button) => { button.closest("dialog").close(); restart(); },
    "command-new": (button) => { button.closest("dialog").close(); newText(); },
    "command-focus": (button) => { button.closest("dialog").close(); toggleFocus(); },
    "new-practice": () => start("timed", undefined, { fresh: true, focusInput: true }),
    "new-code": () => {
      if (currentResult?.codeLanguage) codeSelection.language = currentResult.codeLanguage;
      startCode({ fresh: true, focusInput: true });
    },
    "custom-code": () => $("#custom-code-dialog").showModal(),
    "code-lesson": (button) => {
      codeSelection.lesson = button.dataset.value;
      startCode({ focusInput: true });
    },
    "code-symbol": (button) => {
      const language = button.dataset.language || codeSelection.language;
      const drill = code.target(language, button.dataset.value);
      if (!drill) return;
      const { text, ...exercise } = drill;
      exercise.kind = "drill";
      projectsOpen = false;
      codeSelection.language = language;
      start("code", text, { exercise, focusInput: true });
    },
    "code-check-start": (button) => startCodeCheck(button.dataset.language, button.dataset.value),
    "code-check-resume": resumeCodeCheck,
    "show-packs": () => {
      projectsOpen = view !== "code" || !projectsOpen;
      if (view !== "code") setView("code");
      else renderCodeControls();
      const target = projectsOpen ? $("#project-packs button") : $('[data-action="show-packs"]');
      target?.focus();
    },
    "pack-lesson": (button) => startPackLesson(button.dataset.pack, Number(button.dataset.index)),
    "pace-caret": () => {
      data.settings.paceCaret = !data.settings.paceCaret;
      save();
      updatePaceControls();
    },
    "finish-zen": () => {
      if (session.mode === "zen" && session.run.typed.length) finish(performance.now());
    },
    "follow-start": (button) => startFollow(button.dataset.value),
    "follow-resume": resumeFollow,
    "letter-drill": (button) => letterDrill(button.dataset.value),
    "chosen-drill": () => letterDrill($("#letter-select").value),
    "word-drill": (button) => wordDrill(button.dataset.value),
    replay,
    review: (button) => {
      currentResult = data.history.find(({ id }) => id === button.dataset.value);
      if (currentResult) {
        setView("results");
        $("#results-title").focus();
      }
    },
  };

  document.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-nav]");
    if (nav && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
      event.preventDefault();
      if (nav.hasAttribute("data-open-packs")) projectsOpen = true;
      setView(nav.dataset.nav);
      if (nav.hasAttribute("data-focus-typing")) {
        focusTyping();
        return;
      }
      const title = $("#" + nav.dataset.nav + "-title");
      if (title?.hasAttribute("tabindex")) title.focus({ preventScroll: true });
      return;
    }
    const button = event.target.closest("button[data-action]");
    if (button && !button.disabled) actions[button.dataset.action]?.(button);
  });

  document.addEventListener("change", ({ target }) => {
    const name = target.dataset.setting;
    if (name) {
      data.settings[name] = target.type === "checkbox" ? target.checked : name === "goal" ? Number(target.value) : target.value;
      if (name === "strict" && !session.flow && !session.exercise?.checkId && session.mode !== "zen" && !session.run.entries) session.run.strict = target.checked;
      save();
      applySettings();
      if (view === "practice") renderSidebar();
      if (view === "code") renderCodeControls();
      if (view === "progress") renderProgress();
      renderGuide();
    } else if (target.id === "code-language") {
      codeSelection.language = target.value;
      startCode();
    } else if (target.id === "history-mode" || target.id === "history-metric") {
      if (target.id === "history-mode") progressFilter = target.value;
      else progressMetric = target.value;
      renderProgress();
      renderGuide();
      $("#" + target.id).focus();
    }
  });

  $("#custom-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const editor = $("#custom-text");
    const customText = editor.value.trim().replace(/\s+/gu, " ");
    if (!customText) {
      editor.setCustomValidity("Enter at least one non-space character.");
      editor.reportValidity();
      return;
    }
    $("#custom-dialog").close();
    start("custom", customText, { focusInput: true });
  });
  $("#custom-text").addEventListener("input", ({ target }) => target.setCustomValidity(""));

  $("#custom-code-form").addEventListener("submit", (event) => {
    event.preventDefault();
    const editor = $("#custom-code-text");
    const text = code.readCustom(editor.value);
    if (!text) {
      editor.setCustomValidity("Enter at least one non-space character.");
      editor.reportValidity();
      return;
    }
    if (/[\u0000-\u0008\u000b-\u000c\u000e-\u001f\u007f]/u.test(text)) {
      editor.setCustomValidity("Remove non-printing control characters from the snippet.");
      editor.reportValidity();
      return;
    }
    if (text.length > 4000) {
      editor.setCustomValidity("Use a shorter snippet after expanding tabs.");
      editor.reportValidity();
      return;
    }
    $("#custom-code-dialog").close();
    start("code", text, { focusInput: true, exercise: { title: "Custom code", privateText: true } });
  });
  $("#custom-code-text").addEventListener("input", ({ target }) => target.setCustomValidity(""));

  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k" && !$("dialog[open]")) {
      event.preventDefault();
      $("#commands-dialog").showModal();
      return;
    }
    if ($("dialog[open]") || event.isComposing) return;
    if (!typingRoutes.includes(view)) return;
    if (event.key === "Escape") {
      event.preventDefault();
      restart();
    } else if (event.altKey && event.key.toLowerCase() === "n") {
      event.preventDefault();
      newText();
    } else if (event.altKey && event.key.toLowerCase() === "f") {
      event.preventDefault();
      toggleFocus();
    } else if (
      !event.ctrlKey && !event.altKey && !event.metaKey &&
      !event.target.closest("input, textarea, button, select, a, summary, [contenteditable]") && !session.finished
    ) {
      if (event.key === "Enter") {
        event.preventDefault();
        focusTyping();
      } else if (engine.graphemes(event.key).length === 1) {
        event.preventDefault();
        focusTyping();
        input(event.key);
      }
    }
  });

  let composing = false;
  fields.capture.addEventListener("compositionstart", () => { composing = true; });
  fields.capture.addEventListener("compositionend", (event) => {
    composing = false;
    fields.capture.value = "";
    if (event.data) input(event.data);
  });
  fields.capture.addEventListener("beforeinput", (event) => {
    if (composing || event.isComposing) return;
    if (!event.cancelable) return;
    const type = event.inputType;
    event.preventDefault();
    if (type === "insertText" && event.data) input(event.data);
    if (type === "insertLineBreak" || type === "insertParagraph") input("\n");
    if (type === "deleteContentBackward") removeLast();
  });
  fields.capture.addEventListener("input", (event) => {
    if (composing || event.isComposing) return;
    const text = fields.capture.value;
    fields.capture.value = "";
    if (event.inputType === "insertText" && text) input(text);
    if (event.inputType === "deleteContentBackward") removeLast();
  });
  fields.capture.addEventListener("keydown", (event) => {
    if (composing || event.isComposing) return;
    if (event.key === "Tab" && session.mode === "code" && !event.shiftKey && !event.ctrlKey && !event.altKey && !event.metaKey) {
      event.preventDefault();
      input("    ", "Tab");
    } else if (event.key === "Backspace") {
      event.preventDefault();
      removeLast();
    }
  });
  for (const operation of ["paste", "drop", "cut"]) fields.capture.addEventListener(operation, (event) => event.preventDefault());

  for (const node of document.querySelectorAll("[data-icon]")) node.innerHTML = icon(node.dataset.icon);
  for (const [key, profile] of Object.entries(code.languages)) $("#code-language").add(new Option(profile.name, key));
  $("#storage-note").hidden = persistent;
  applySettings();
  window.KeyTrailHomeMotion.initPreview((correct) => playSound(correct, true));
  start("timed", undefined, { navigate: false });
  readRoute();
  new ResizeObserver(([entry]) => {
    if (entry.contentRect.width && typingRoutes.includes(view)) markPassage();
  }).observe(fields.window);
  window.addEventListener("popstate", readRoute);
  window.addEventListener("hashchange", readRoute);
  let today = engine.dayKey();
  setInterval(() => {
    if (!session.finished && session.run.started !== null) renderLive(performance.now());
  }, 150);
  setInterval(() => {
    const date = engine.dayKey();
    if (date !== today) {
      today = date;
      if (view === "practice") renderSidebar();
      if (view === "code") renderCodeControls();
      if (view === "lab") renderLab();
      if (view === "progress") renderProgress();
      renderGuide();
    }
  }, 10000);
})();
