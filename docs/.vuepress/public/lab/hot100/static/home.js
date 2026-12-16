// Home page: progress, "continue" button and filters.

import { progress } from "./core.js";

const { order, pages } = JSON.parse(document.getElementById("order").textContent);
const rows = [...document.querySelectorAll(".problem-row")];
const search = document.getElementById("search");
const hideDone = document.getElementById("hide-done");
const difficultyBoxes = [...document.querySelectorAll('input[name="difficulty"]')];
const status = document.getElementById("filter-status");

function paintProgress() {
  const done = progress.done();
  for (const row of rows) row.classList.toggle("is-done", done.has(Number(row.dataset.number)));
  for (const topic of document.querySelectorAll(".topic")) {
    const total = topic.querySelectorAll(".problem-row").length;
    const finished = topic.querySelectorAll(".problem-row.is-done").length;
    const label = topic.querySelector(".topic-progress");
    label.textContent = `${finished} / ${total}`;
    topic.classList.toggle("topic-complete", finished === total);
  }
  const count = order.filter((n) => done.has(n)).length;
  document.getElementById("overall-progress").value = count;
  document.getElementById("overall-text").textContent = `${count} of ${order.length} understood`;

  // Continue from the last visited problem if it isn't finished, else the next unfinished one.
  const last = progress.last();
  const start = last === null ? 0 : Math.max(0, order.indexOf(last));
  const next =
    (last !== null && !done.has(last) ? last : null) ??
    order.slice(start).find((n) => !done.has(n)) ??
    order.find((n) => !done.has(n));
  const button = document.getElementById("next-problem");
  if (next === undefined) {
    button.textContent = "🎉 All done! Review a random one";
    button.href = `problems/${pages[order[Math.floor(Math.random() * order.length)]]}`;
  } else {
    button.href = `problems/${pages[next]}`;
    const title = rows.find((r) => Number(r.dataset.number) === next)?.querySelector(".title")?.textContent;
    button.textContent = last === null ? `▶ Start with #${next} ${title}` : `▶ Continue: #${next} ${title}`;
  }
}

function applyFilters() {
  const query = search.value.trim().toLowerCase();
  const allowed = new Set(difficultyBoxes.filter((b) => b.checked).map((b) => b.value));
  let shown = 0;
  for (const row of rows) {
    const text = row.textContent.toLowerCase();
    const visible =
      (!query || text.includes(query)) &&
      allowed.has(row.dataset.difficulty) &&
      !(hideDone.checked && row.classList.contains("is-done"));
    row.hidden = !visible;
    shown += visible;
  }
  for (const topic of document.querySelectorAll(".topic")) {
    topic.hidden = !topic.querySelector(".problem-row:not([hidden])");
  }
  const filtering = query || allowed.size < 3 || hideDone.checked;
  status.textContent = filtering ? `${shown} problem${shown === 1 ? "" : "s"} shown` : "";
}

search.addEventListener("input", applyFilters);
hideDone.addEventListener("change", applyFilters);
for (const box of difficultyBoxes) box.addEventListener("change", applyFilters);
window.addEventListener("storage", () => {
  paintProgress();
  applyFilters();
});
// Returning via the back button restores the page from bfcache: refresh progress.
window.addEventListener("pageshow", () => {
  paintProgress();
  applyFilters();
});
paintProgress();
applyFilters();
