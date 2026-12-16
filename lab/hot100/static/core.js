// Shared helpers: safe storage, text formatting and progress tracking.

const PREFIX = "algofocus:";

export const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(PREFIX + key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(PREFIX + key, JSON.stringify(value));
    } catch {
      /* storage blocked: the site still works, it just won't remember */
    }
  },
};

export function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

/** Escape, then render `backticks` as <code>. */
export function rich(text) {
  return escapeHtml(text).replace(/`([^`]+)`/g, "<code>$1</code>");
}

export function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "html") node.innerHTML = value;
    else if (key === "text") node.textContent = value;
    else if (key.startsWith("data-") || key.startsWith("aria-") || key === "role" || key === "title")
      node.setAttribute(key, value === true ? "" : value);
    else node[key] = value;
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const progress = {
  done() {
    return new Set(store.get("done", []));
  },
  isDone(number) {
    return this.done().has(number);
  },
  setDone(number, value) {
    const done = this.done();
    if (value) done.add(number);
    else done.delete(number);
    store.set("done", [...done].sort((a, b) => a - b));
  },
  visit(number) {
    store.set("last", number);
  },
  last() {
    return store.get("last", null);
  },
};

export function prefersReducedMotion() {
  return matchMedia("(prefers-reduced-motion: reduce)").matches;
}
