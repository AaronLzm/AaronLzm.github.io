// Comfort settings: colour scheme override, reading aids, focus-timer length.
// The inline <head> script applies stored values before first paint (no flash).

import { store } from "./core.js";

// Namespaced: the site may be hosted on a shared origin (e.g. a personal github.io blog).
const SCHEME_KEY = "algofocus:color-scheme";
const meta = document.querySelector('meta[name="color-scheme"]');
const dialog = document.getElementById("settings");
const opener = document.getElementById("open-settings");
const form = dialog?.querySelector("form");

function readScheme() {
  try {
    return localStorage.getItem(SCHEME_KEY) ?? "light dark";
  } catch {
    return "light dark";
  }
}

function applyScheme(value) {
  meta.content = value;
  try {
    if (value === "light dark") localStorage.removeItem(SCHEME_KEY);
    else localStorage.setItem(SCHEME_KEY, value);
  } catch {
    /* applied for this page even if it can't be saved */
  }
}

export function getPrefs() {
  return store.get("prefs", {});
}

function setPref(name, value) {
  const prefs = getPrefs();
  if (value === null) delete prefs[name];
  else prefs[name] = value;
  store.set("prefs", prefs);
  if (name === "timer") return;
  if (value === null) delete document.documentElement.dataset[name];
  else document.documentElement.dataset[name] = value;
}

function syncForm() {
  if (!form) return;
  const scheme = readScheme();
  for (const radio of form.elements.namedItem("scheme")) radio.checked = radio.value === scheme;
  const prefs = getPrefs();
  for (const name of ["bigtext", "spacing", "calm"]) form.elements.namedItem(name).checked = prefs[name] === "1";
  form.elements.namedItem("timer").value = prefs.timer ?? "15";
}

if (dialog && opener && form) {
  opener.addEventListener("click", () => {
    syncForm();
    dialog.showModal();
  });
  // Light dismiss: clicking the backdrop closes the dialog.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) dialog.close();
  });
  form.addEventListener("change", (event) => {
    const input = event.target;
    if (input.name === "scheme") applyScheme(input.value);
    else if (input.name === "timer") setPref("timer", String(Math.min(50, Math.max(5, Number(input.value) || 15))));
    else setPref(input.name, input.checked ? "1" : null);
  });
}

// Keep the scheme in sync if it is changed in another tab.
window.addEventListener("storage", (event) => {
  if (event.key === SCHEME_KEY) meta.content = event.newValue ?? "light dark";
});
