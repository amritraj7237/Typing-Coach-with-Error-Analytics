(() => {
  "use strict";

  const dialog = document.querySelector("#feedback-dialog");
  const form = document.querySelector("#feedback-form");
  const success = document.querySelector("#feedback-success");
  const status = document.querySelector("#feedback-status");
  const submit = form.querySelector('button[type="submit"]');
  let pendingEntry;

  function submissionId() {
    if (crypto.randomUUID) return crypto.randomUUID();
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64;
    bytes[8] = (bytes[8] & 63) | 128;
    const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, "0")).join("");
    return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
  }

  function showStatus(message, error = false) {
    status.textContent = message;
    status.classList.toggle("feedback-error", error);
    status.hidden = !message;
  }

  document.addEventListener("click", (event) => {
    if (!event.target.closest("[data-feedback-open]")) return;
    if (!success.hidden) {
      form.hidden = false;
      success.hidden = true;
    }
    dialog.showModal();
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    const fields = new FormData(form);
    const values = {
      rating: Number(fields.get("rating")),
      topic: fields.get("topic"),
      comparison: fields.get("comparison").trim(),
      message: fields.get("message").trim(),
      publishConsent: fields.has("publishConsent"),
    };
    if (values.message.length < 3) {
      showStatus("Enter at least three characters of feedback.", true);
      form.elements.message.focus();
      return;
    }
    if (location.protocol === "file:") {
      showStatus("Open KeyTrail through its server to send feedback.", true);
      return;
    }
    const content = JSON.stringify(values);
    if (pendingEntry?.content !== content) pendingEntry = { id: submissionId(), content };
    submit.disabled = true;
    showStatus("Sending feedback…");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: pendingEntry.id, ...values }),
        signal: AbortSignal.timeout(12000),
      });
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/json")) {
        const error = await response.json().catch(() => null);
        showStatus(error?.message || "Feedback is unavailable right now. Your draft is still here.", true);
        return;
      }
      pendingEntry = undefined;
      showStatus("");
      form.reset();
      form.hidden = true;
      success.hidden = false;
      if (dialog.open) success.querySelector("button").focus();
    } catch {
      showStatus("Couldn’t reach KeyTrail. Your draft is still here. Try again when you’re connected.", true);
    } finally {
      submit.disabled = false;
    }
  });
})();
