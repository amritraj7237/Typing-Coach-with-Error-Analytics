(() => {
  "use strict";

  const example = document.querySelector("#why-example");
  const toggle = document.querySelector("#why-preview-toggle");
  const sample = document.querySelector("#why-sample-code").textContent;
  const heading = document.querySelector("#why-sample-heading");
  const count = document.querySelector("#why-sample-count");
  const detail = document.querySelector("#why-sample-detail");
  const correctedTypo = detail.cloneNode(true);

  function renderSample(clean) {
    const attempt = new window.KeyTrailEngine.Attempt(sample);
    const missAt = sample.indexOf("=>") + 1;
    let now = 0;
    attempt.prompt.forEach((character, index) => {
      if (!clean && index === missAt) {
        attempt.enter("<", now += 80);
        attempt.backspace(now += 80);
      }
      attempt.enter(character, now += 80);
    });
    const { misses, seen } = attempt.codePairs()["=>"];
    example.dataset.sample = clean ? "clean" : "miss";
    toggle.setAttribute("aria-pressed", String(clean));
    heading.textContent = clean ? "Clean first tries" : "Most-missed symbol pair";
    count.textContent = `${misses} of ${seen} first tries missed`;
    if (clean) detail.textContent = "All three arrow pairs matched on the first try.";
    else detail.replaceChildren(...correctedTypo.cloneNode(true).childNodes);
  }

  renderSample(false);
  toggle.hidden = false;
  toggle.addEventListener("click", () => renderSample(toggle.getAttribute("aria-pressed") !== "true"));
})();
