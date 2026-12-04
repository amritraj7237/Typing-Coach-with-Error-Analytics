(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const accountForm = $("#account-profile");
  const input = $("#ranked-input");
  const startButton = $("#ranked-start");
  const retryButton = $("#ranked-retry");
  const rankLink = $("#ranked-account-link");
  const number = new Intl.NumberFormat(undefined, { maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
  const url = new URL(location.href);
  const loginNotices = {
    setup: "Google sign-in needs to be configured for this server.",
    expired: "That sign-in attempt expired. Try signing in again.",
    cancelled: "Google sign-in was cancelled.",
    failed: "Google could not complete sign-in. Try again.",
  };
  let loginNotice = loginNotices[url.searchParams.get("auth")] || "";
  if (url.searchParams.has("auth")) {
    url.searchParams.delete("auth");
    history.replaceState(history.state, "", url);
  }

  let view = "";
  let account = null;
  let round = null;
  let starting = false;
  let accountRead = 0;
  let boardRead = 0;

  async function api(path, body) {
    const options = { signal: AbortSignal.timeout(12000) };
    if (body !== undefined) {
      options.method = "POST";
      options.headers = { "Content-Type": "application/json" };
      options.body = JSON.stringify(body);
    }
    const prefetched = path === "account" && body === undefined ? window.KeyTrailAccountRequest : null;
    if (prefetched) delete window.KeyTrailAccountRequest;
    const response = await (prefetched || fetch("/api/" + path, options)).catch(() => null);
    if (!response) throw new Error("Could not reach KeyTrail. Try again shortly.");
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const error = new Error(data?.message || "The server is unavailable. Try again shortly.");
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function notice(element, message, error = false) {
    element.textContent = message;
    element.classList.toggle("competition-error", error);
    element.hidden = !message;
  }

  function metric(selector, value, unit) {
    const output = $(selector);
    output.textContent = value;
    if (unit) {
      const label = document.createElement("small");
      label.textContent = unit;
      output.append(label);
    }
  }

  function renderRankAction() {
    const ready = Boolean(account?.user?.handle);
    startButton.hidden = !ready;
    startButton.disabled = starting || round?.phase === "typing" || round?.phase === "saving";
    rankLink.hidden = ready;
    rankLink.textContent = account?.user ? "Choose your handle ↗" : "Sign in to compete ↗";
    metric("#ranked-position", account?.user?.best ? `#${account.user.best.rank}` : "—");
  }

  function renderAccount(data) {
    account = data;
    const user = data.user;
    $("#account-guest").hidden = Boolean(user);
    $("#account-dashboard").hidden = !user;
    $("#account-sign-out").hidden = !user;
    $("#account-sign-in").hidden = !data.googleEnabled;
    $("#account-setup").hidden = data.googleEnabled;
    notice($("#account-status"), loginNotice);
    loginNotice = "";
    renderRankAction();
    window.KeyTrailFeedback.setOwner(Boolean(user?.feedbackOwner));
    if (!user) return;

    $("#account-handle").value = user.handle || "";
    metric("#account-best", user.best ? number.format(user.best.wpm) : "—", user.best ? "WPM" : "");
    metric("#account-rank", user.best ? `#${user.best.rank}` : "—");
    metric("#account-rounds", number.format(user.totalRounds));
    $("#account-recent-empty").hidden = Boolean(user.recent.length);
    $("#account-recent").replaceChildren(...user.recent.map((result) => {
      const item = document.createElement("li");
      const when = document.createElement("time");
      when.dateTime = result.finishedAt;
      when.textContent = date.format(new Date(result.finishedAt));
      const score = document.createElement("strong");
      score.textContent = `${number.format(result.wpm)} WPM`;
      const accuracy = document.createElement("span");
      accuracy.textContent = `${number.format(result.accuracy)}%`;
      item.append(when, accuracy, score);
      return item;
    }));
  }

  async function loadAccount() {
    const request = ++accountRead;
    try {
      const data = await api("account");
      if (request === accountRead) renderAccount(data);
    } catch (error) {
      if (request !== accountRead) return;
      notice($("#account-status"), error.message, true);
      if (view === "leaderboard") notice($("#ranked-action-status"), "Account details could not load. Reopen this page to retry.", true);
    }
  }

  async function loadStandings() {
    const request = ++boardRead;
    const status = $("#standings-status");
    try {
      const standings = await api("leaderboard");
      if (request !== boardRead) return;
      const { entries, total } = standings;
      metric("#ranked-fastest", entries.length ? number.format(entries[0].wpm) : "—", entries.length ? "WPM" : "");
      metric("#ranked-total", number.format(total));
      $("#standings-data").hidden = !entries.length;
      notice(status, entries.length ? "" : "No ranked scores yet. Sign in and complete a test to post the first score.");
      $("#standings-rows").replaceChildren(...entries.map((entry) => {
        const row = document.createElement("tr");
        if (entry.rank <= 3) row.className = "standings-leading";
        for (const value of [`${entry.rank}`.padStart(2, "0"), entry.handle, number.format(entry.wpm), `${number.format(entry.accuracy)}%`]) {
          const cell = row.insertCell();
          cell.textContent = value;
        }
        return row;
      }));
    } catch (error) {
      if (request === boardRead) notice(status, "Standings could not load. Reopen this page to retry.", true);
    }
  }

  accountForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const submit = accountForm.querySelector("button");
    const status = $("#account-profile-status");
    submit.disabled = true;
    notice(status, "Saving your handle…");
    try {
      const data = await api("account/profile", { handle: $("#account-handle").value });
      accountRead++;
      renderAccount(data);
      notice(status, "Handle saved.");
    } catch (error) {
      notice(status, error.message, true);
    } finally {
      submit.disabled = false;
    }
  });

  $("#account-sign-out").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    try {
      await api("auth/logout", {});
      accountRead++;
      renderAccount({ googleEnabled: account?.googleEnabled, user: null });
      notice($("#account-status"), "Signed out.");
    } catch (error) {
      notice($("#account-status"), error.message, true);
    } finally {
      button.disabled = false;
    }
  });

  function showPrompt(text) {
    const prompt = $("#ranked-prompt");
    const fragment = document.createDocumentFragment();
    const letters = [];
    for (const word of text.match(/\S+ ?/g)) {
      const group = document.createElement("span");
      group.className = "ranked-word";
      for (const character of word) {
        const letter = document.createElement("span");
        letter.textContent = character;
        letters.push(letter);
        group.append(letter);
      }
      fragment.append(group);
    }
    prompt.replaceChildren(fragment);
    prompt.scrollTop = 0;
    return letters;
  }

  function mirrorInput() {
    if (round) input.value = round.attempt.typed.join("");
    input.setSelectionRange(input.value.length, input.value.length);
    input.scrollTop = input.scrollHeight;
  }

  function markKey(previous, index) {
    const { letters, attempt } = round;
    for (const position of [previous, index]) {
      const item = letters[position];
      if (!item) continue;
      if (position === index) item.className = "ranked-next";
      else if (position < index) item.className = attempt.prompt[position] === attempt.typed[position] ? "ranked-hit" : "ranked-miss";
      else item.className = "";
    }
    const line = letters[index];
    const prompt = $("#ranked-prompt");
    if (line) {
      const top = line.getBoundingClientRect().top - prompt.getBoundingClientRect().top;
      if (top > prompt.clientHeight - 34 || top < 0) prompt.scrollTop += top - 12;
    }
  }

  function tick() {
    const now = performance.now();
    const remaining = Math.max(0, round.ends - now);
    $("#ranked-time").textContent = Math.ceil(remaining / 1000);
    $("#ranked-speed").textContent = round.attempt.stats(now).wpm;
    if (!remaining) void sendScore();
  }

  async function sendScore() {
    const current = round;
    clearInterval(current.timer);
    current.phase = "saving";
    input.disabled = true;
    retryButton.hidden = true;
    renderRankAction();
    const status = $("#ranked-test-status");
    notice(status, "Saving your score…");
    try {
      const result = await api("ranked/finish", { id: current.id, keys: current.keys });
      current.phase = "done";
      $("#ranked-speed").textContent = number.format(result.wpm);
      notice(status, `${number.format(result.wpm)} WPM at ${number.format(result.accuracy)}% accuracy. Your ranked result was saved.`);
      if (view === "leaderboard") void loadStandings();
      if (view === "leaderboard" || view === "account") void loadAccount();
    } catch (error) {
      current.phase = "done";
      retryButton.hidden = Boolean(error.status && error.status < 500 && error.status !== 409);
      notice(status, error.message, true);
      if (error.status === 401) void loadAccount();
    } finally {
      renderRankAction();
    }
  }

  startButton.addEventListener("click", async () => {
    if (starting || round?.phase === "typing" || round?.phase === "saving") return;
    starting = true;
    renderRankAction();
    const status = $("#ranked-action-status");
    notice(status, "Preparing your prompt…");
    try {
      const issued = await api("ranked/start", {});
      if (view !== "leaderboard") {
        notice(status, "");
        return;
      }
      const attempt = new window.KeyTrailEngine.Attempt(issued.prompt);
      const letters = showPrompt(issued.prompt);
      const now = performance.now();
      attempt.started = now;
      round = { id: issued.id, attempt, letters, keys: "", ends: now + issued.seconds * 1000, phase: "typing" };
      notice(status, "");
      notice($("#ranked-test-status"), "");
      $("#ranked-test").hidden = false;
      retryButton.hidden = true;
      input.disabled = false;
      input.value = "";
      input.focus();
      markKey(0, 0);
      tick();
      round.timer = setInterval(tick, 125);
    } catch (error) {
      notice(status, error.message, true);
      if (error.status === 401) void loadAccount();
    } finally {
      starting = false;
      renderRankAction();
    }
  });

  input.addEventListener("beforeinput", (event) => {
    if (!event.cancelable) return;
    event.preventDefault();
    const now = performance.now();
    if (round?.phase !== "typing" || round.ends <= now || round.keys.length >= 1600) return;
    const { attempt } = round;
    const previous = attempt.typed.length;
    if (event.inputType === "deleteContentBackward" && previous) {
      attempt.backspace(now);
      round.keys += "\b";
    } else if (event.inputType === "insertText" && /^[\x20-\x7e]$/.test(event.data || "") && !attempt.complete) {
      attempt.enter(event.data, now);
      round.keys += event.data;
    } else return;
    mirrorInput();
    markKey(previous, attempt.typed.length);
  });

  input.addEventListener("input", mirrorInput);
  for (const type of ["paste", "drop"]) input.addEventListener(type, (event) => event.preventDefault());
  retryButton.addEventListener("click", sendScore);

  window.KeyTrailCompetition = {
    setView(next) {
      view = next;
      if (next !== "leaderboard" && round?.phase === "typing") {
        clearInterval(round.timer);
        round = null;
        input.disabled = true;
        $("#ranked-test").hidden = true;
        renderRankAction();
      }
      if (next === "account" || next === "leaderboard") void loadAccount();
      if (next === "leaderboard") void loadStandings();
    },
  };
})();
