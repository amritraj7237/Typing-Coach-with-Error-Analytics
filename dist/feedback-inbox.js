(() => {
  "use strict";

  const $ = (selector) => document.querySelector(selector);
  const inbox = $("#feedback-inbox");
  const filters = $("#feedback-inbox-filters");
  const list = $("#feedback-inbox-list");
  const selectAll = $("#feedback-inbox-all");
  const exportLink = $("#feedback-inbox-export");
  const previous = $("#feedback-inbox-prev");
  const next = $("#feedback-inbox-next");
  const status = $("#feedback-inbox-status");
  const review = $("[data-moderate-feedback=review]");
  const publish = $("[data-moderate-feedback=publish]");
  const unpublish = $("[data-moderate-feedback=unpublish]");
  const remove = $("[data-moderate-feedback=delete]");
  const restore = $("[data-moderate-feedback=restore]");
  const folderButtons = inbox.querySelectorAll("[data-feedback-folder]");
  const statusFilter = $("#feedback-inbox-status-filter");
  const why = $("#why-feedback");
  const publicList = $("#why-feedback-list");
  const publicMore = $("#why-feedback-more");
  const publicStatus = $("#why-feedback-status");
  const topics = {
    worked: "What worked well", different: "What felt different",
    improve: "What to improve", other: "Something else",
  };
  const actions = {
    review: "marked reviewed", publish: "published on Why KeyTrail", unpublish: "unpublished",
    delete: "moved to Trash", restore: "restored to the inbox",
  };
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });
  let view, owner = false, loading = false, saving = false;
  let folder = "inbox", page = 1, entries = [], inboxVersion = 0;
  let publicPage = 1, publicVersion = 0;

  async function request(path, body) {
    const response = await fetch(path, body ? {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    } : { cache: "no-store" });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.message || "Feedback is temporarily unavailable.");
      error.status = response.status;
      throw error;
    }
    return data;
  }

  function node(tag, text, className) {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function selectedEntries() {
    const ids = new Set(Array.from(list.querySelectorAll("input:checked"), (input) => input.value));
    return entries.filter((entry) => ids.has(entry.id));
  }

  function updateControls() {
    const selected = selectedEntries();
    const idle = owner && !loading && !saving;
    const trash = folder === "trash";
    folderButtons.forEach((button) => {
      button.setAttribute("aria-pressed", String(button.dataset.feedbackFolder === folder));
      button.disabled = saving;
    });
    review.hidden = publish.hidden = unpublish.hidden = remove.hidden = exportLink.hidden = statusFilter.hidden = trash;
    restore.hidden = !trash;
    selectAll.checked = entries.length > 0 && selected.length === entries.length;
    selectAll.indeterminate = selected.length > 0 && !selectAll.checked;
    selectAll.disabled = !idle || !entries.length;
    review.disabled = !idle || trash || !selected.some((entry) => !entry.reviewed_at);
    publish.disabled = !idle || trash || !selected.some((entry) => !entry.published_at) || selected.some((entry) => !entry.publish_consent);
    unpublish.disabled = !idle || trash || !selected.some((entry) => entry.published_at);
    remove.disabled = !idle || trash || !selected.length;
    restore.disabled = !idle || !trash || !selected.length;
    previous.disabled = next.disabled = !idle;
    filters.querySelectorAll("select").forEach((field) => { field.disabled = saving; });
    list.querySelectorAll("input").forEach((input) => { input.disabled = !idle; });
  }

  function entryCard(entry, index) {
    const item = document.createElement("li");
    const label = node("label", "", "feedback-check");
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.value = entry.id;
    const title = `${topics[entry.topic]} · ${entry.rating} / 5`;
    checkbox.setAttribute("aria-label", `Select response ${(page - 1) * 50 + index + 1}, ${title}`);
    label.append(checkbox, node("strong", title));
    let state = entry.published_at ? "Published" : entry.reviewed_at ? "Reviewed" : "Needs review";
    if (entry.deleted_at) state = `Moved to Trash ${date.format(new Date(entry.deleted_at))}`;
    const consent = entry.publish_consent ? "Permission to publish" : "Private feedback";
    item.append(label, node("p", `${date.format(new Date(entry.created_at))} · ${state} · ${consent}`, "competition-meta"));
    if (entry.comparison) item.append(node("p", `Compared with ${entry.comparison}`));
    item.append(node("p", entry.message, "feedback-inbox-message"));
    return item;
  }

  async function loadInbox(pageNumber, notice = "") {
    const version = ++inboxVersion;
    const query = new URLSearchParams();
    filters.querySelectorAll("select").forEach(({ name, value }) => {
      if (value && (folder === "inbox" || name !== "status")) query.set(name, value);
    });
    if (folder === "trash") query.set("folder", folder);
    exportLink.href = `/api/feedback/inbox.csv?${query}`;
    query.set("page", pageNumber);
    loading = true;
    status.classList.remove("competition-error");
    status.textContent = "Loading feedback…";
    updateControls();
    try {
      const data = await request(`/api/feedback/inbox?${query}`);
      if (version !== inboxVersion) return;
      page = pageNumber;
      entries = data.entries;
      list.replaceChildren(...entries.map(entryCard));
      previous.hidden = page === 1;
      next.hidden = !data.more;
      const count = `${entries.length} ${entries.length === 1 ? "response" : "responses"}`;
      status.textContent = notice || (entries.length ? `Page ${page} · ${count}` : "No feedback matches these filters.");
    } catch (error) {
      if (version !== inboxVersion) return;
      if (error.status === 401 || error.status === 403) {
        setOwner(false);
        return;
      }
      entries = [];
      list.replaceChildren();
      status.classList.add("competition-error");
      status.textContent = error.message;
    } finally {
      if (version === inboxVersion) {
        loading = false;
        updateControls();
      }
    }
  }

  function setOwner(value) {
    const permitted = value && view === "account";
    if (permitted === owner) return;
    owner = permitted;
    inbox.hidden = !owner;
    if (owner) {
      void loadInbox(1);
      return;
    }
    ++inboxVersion;
    folder = "inbox";
    entries = [];
    loading = saving = false;
    status.textContent = "";
    list.replaceChildren();
    updateControls();
  }

  async function moderate(action) {
    const version = inboxVersion;
    const ids = selectedEntries().map((entry) => entry.id);
    saving = true;
    updateControls();
    try {
      const data = await request("/api/feedback/inbox/moderate", { action, ids });
      if (version !== inboxVersion) return;
      saving = false;
      await loadInbox(page, `${data.updated} ${data.updated === 1 ? "response" : "responses"} ${actions[action]}.`);
    } catch (error) {
      if (version !== inboxVersion) return;
      if (error.status === 401 || error.status === 403) {
        setOwner(false);
        return;
      }
      status.classList.add("competition-error");
      status.textContent = error.message;
    } finally {
      if (version === inboxVersion) {
        saving = false;
        updateControls();
      }
    }
  }

  async function loadPublic() {
    const version = ++publicVersion;
    publicMore.disabled = true;
    publicStatus.textContent = "";
    try {
      const data = await request(`/api/feedback/published?page=${publicPage}`);
      if (version !== publicVersion) return;
      for (const entry of data.entries) {
        const card = document.createElement("li");
        card.append(node("span", `${entry.rating} / 5 rating`, "why-feedback-rating"), node("blockquote", entry.message));
        publicList.append(card);
      }
      why.hidden = !publicList.childElementCount;
      publicMore.hidden = !data.more;
      publicPage++;
    } catch {
      if (version === publicVersion) publicStatus.textContent = "Feedback could not load. Try again in a moment.";
    } finally {
      if (version === publicVersion) publicMore.disabled = false;
    }
  }

  selectAll.addEventListener("change", () => {
    list.querySelectorAll("input").forEach((input) => { input.checked = selectAll.checked; });
    updateControls();
  });
  list.addEventListener("change", updateControls);
  filters.addEventListener("submit", (event) => event.preventDefault());
  filters.addEventListener("change", () => void loadInbox(1));
  previous.addEventListener("click", () => void loadInbox(page - 1));
  next.addEventListener("click", () => void loadInbox(page + 1));
  [review, publish, unpublish, remove, restore].forEach((button) => {
    button.addEventListener("click", () => void moderate(button.dataset.moderateFeedback));
  });
  folderButtons.forEach((button) => {
    button.addEventListener("click", () => {
      if (folder === button.dataset.feedbackFolder) return;
      folder = button.dataset.feedbackFolder;
      entries = [];
      list.replaceChildren();
      previous.hidden = next.hidden = true;
      void loadInbox(1);
    });
  });
  publicMore.addEventListener("click", () => void loadPublic());

  window.KeyTrailFeedback = {
    setOwner,
    setView(nextView) {
      if (nextView === view) return;
      view = nextView;
      if (view !== "account") setOwner(false);
      ++publicVersion;
      if (view === "why") {
        publicPage = 1;
        why.hidden = true;
        publicList.replaceChildren();
        void loadPublic();
      }
    },
  };
})();
