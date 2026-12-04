(() => {
  "use strict";

  const card = document.querySelector("#guide-template").content.firstElementChild.cloneNode(true);
  const text = card.querySelector(".guide-update");
  const metrics = card.querySelector(".guide-metrics");
  const action = card.querySelector(".guide-link");
  const count = card.querySelector(".guide-count");

  function sentence(details) {
    const { ready, inSession, latest, comparable, remaining, reached } = details;
    if (ready) {
      return ["ready", "Your follow-up is ready.", `See how ${ready} feels on a fresh passage today.`];
    }
    if (inSession) {
      return ["typing", "Keep a steady pace.", "Finish this session and I’ll update your progress."];
    }
    if (!details.total) {
      const first = details.language ? "Finish a " + details.language + " exercise to see your pace and accuracy here." : "Finish your first session to see your pace and accuracy here.";
      return ["welcome", "Let’s set a baseline.", first];
    }
    if (reached) {
      return ["goal", "Daily goal complete.", "You reached your active typing goal today. Your results are ready to review."];
    }
    if (latest && comparable) {
      const change = latest.wpm - comparable.wpm;
      const difference = change === 0 ? "Your pace matched" : change > 0 ? `You gained ${change} WPM over` : `You typed ${-change} WPM slower than`;
      return ["progress", "Here’s what changed.", `${difference} your previous comparable test. ${remaining} left to reach today’s goal.`];
    }
    return ["progress", "Session saved.", `${remaining} left to reach today’s active typing goal.`];
  }

  function render(slot, details) {
    if (!slot) {
      card.remove();
      return;
    }
    if (card.parentElement !== slot) slot.append(card);
    const [state, heading, description] = sentence(details);
    card.dataset.state = state;
    const title = document.createElement("strong");
    title.textContent = heading;
    const paragraph = document.createElement("p");
    paragraph.textContent = description;
    if (text.textContent !== heading + description) text.replaceChildren(title, paragraph);

    const values = [
      ["Last WPM", details.latest?.wpm ?? "—"],
      ["Last accuracy", details.latest ? `${details.latest.accuracy}%` : "—"],
      ["Goal streak", `${details.streak}d`],
    ];
    const rows = values.map(([label, value]) => {
      const group = document.createElement("div");
      const term = document.createElement("dt");
      const definition = document.createElement("dd");
      term.textContent = label;
      definition.textContent = value;
      group.append(term, definition);
      return group;
    });
    metrics.replaceChildren(...rows);
    count.textContent = `${details.total} saved ${details.language ? details.language + " " : ""}session${details.total === 1 ? "" : "s"}`;
    if (details.ready) {
      action.innerHTML = '<button type="button" class="text-button" data-action="follow-resume">Open next-day check</button>';
    } else if (details.view === "progress") {
      action.innerHTML = '<a href="#practice" class="text-button">Back to practice</a>';
    } else {
      action.innerHTML = '<a href="#progress" class="text-button">View progress</a>';
    }
  }

  window.KeyTrailGuide = { render };
})();
