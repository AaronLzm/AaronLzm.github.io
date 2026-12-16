// Problem page: step-through visualizer for a recorded Python execution trace.
//
// Trace format (produced by algoviz/tracer.py):
//   step  = {ev, line, ran?, frames:[{id, c, name, line, vars:[[name, Value]], fv?}],
//            heap:[[oid, objectIndex]], msg:[...], why?, wr?, br?, ret?, op?}
//   Value = ["n"] | ["b", bool] | ["i", int] | ["f", num|"inf"|"-inf"|"nan"] | ["s", str]
//         | ["t", [Value]] | ["fn", name] | ["x", repr] | ["r", oid]
//   object = {k:"list"|"deque"|"set", v:[Value], n} | {k:"dict", v:[[Value, Value]], n, cls?}
//          | {k:"obj", cls, f:[[field, Value]]}

import { el, escapeHtml, progress, rich, store } from "./core.js";
import { getPrefs } from "./prefs.js";

const DATA = JSON.parse(document.getElementById("problem-data").textContent);
const HINTS = DATA.hints;
const NUMBER = DATA.number;
const $ = (id) => document.getElementById(id);

const ui = {
  code: $("code"),
  story: $("story"),
  why: $("why"),
  quiz: $("quiz"),
  data: $("data"),
  stack: $("stack"),
  calltreeWrap: $("calltree-wrap"),
  calltree: $("calltree"),
  stepCount: $("step-count"),
  scrubber: $("scrubber"),
  play: $("btn-play"),
  speed: $("speed"),
  quizMode: $("quiz-mode"),
  io: $("io-summary"),
  announcer: $("announcer"),
  codeLines: [...document.querySelectorAll("#code li")],
};

const state = {
  ex: 0,
  step: 0,
  playing: false,
  playTimer: 0,
  pendingQuiz: null,
  score: { right: 0, total: 0 },
};

const caches = DATA.examples.map(() => ({ heaps: new Map(), prevSame: null, opAt: null }));
const current = () => DATA.examples[state.ex];
const topFrame = (step) => step.frames[step.frames.length - 1];

// ---------------------------------------------------------------------------
// Trace access helpers
// ---------------------------------------------------------------------------

function heapAt(k) {
  const cache = caches[state.ex];
  if (k < 0) return new Map();
  if (!cache.heaps.has(k)) {
    const { steps, objects } = current();
    cache.heaps.set(k, new Map(steps[k].heap.map(([oid, index]) => [oid, objects[index]])));
  }
  return cache.heaps.get(k);
}

/** Index of the latest earlier step that ran in the same frame as step k (or -1). */
function prevSameFrame(k) {
  const cache = caches[state.ex];
  if (!cache.prevSame) {
    const seen = new Map();
    cache.prevSame = current().steps.map((step, i) => {
      const id = topFrame(step).id;
      const before = seen.has(id) ? seen.get(id) : -1;
      seen.set(id, i);
      return before;
    });
  }
  return cache.prevSame[k];
}

/** For design problems: which operation is running at step k. */
function opAt(k) {
  const cache = caches[state.ex];
  if (!cache.opAt) {
    let op = -1;
    cache.opAt = current().steps.map((step) => (op = step.op ?? op));
  }
  return cache.opAt[k];
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const fieldCache = new WeakMap();
function fieldsOf(obj) {
  if (!fieldCache.has(obj)) fieldCache.set(obj, new Map(obj.f ?? []));
  return fieldCache.get(obj);
}

// ---------------------------------------------------------------------------
// Formatting values as short text (mirrors tracer.fmt)
// ---------------------------------------------------------------------------

function fmtFloat(x) {
  return Number.isInteger(x) ? x.toFixed(1) : String(Number(x.toFixed(6)));
}

function pyStr(s, limit = 24) {
  const text = s.length > limit ? `${s.slice(0, limit)}…` : s;
  return `'${text.replaceAll("\\", "\\\\").replaceAll("'", "\\'")}'`;
}

function nodeKind(obj) {
  if (!obj || obj.k !== "obj") return null;
  const f = fieldsOf(obj);
  if (f.has("val") && (f.has("left") || f.has("right"))) return "tree";
  if (f.has("val") && f.has("next")) return "list";
  if (f.has("children") && (f.has("is_end") || f.has("isEnd") || f.has("end"))) return "trie";
  return null;
}

function nodeLabel(obj, heap) {
  const f = fieldsOf(obj);
  const val = fmt(f.get("val"), heap, 3);
  return f.has("key") && !same(f.get("key"), f.get("val")) ? `${fmt(f.get("key"), heap, 3)}:${val}` : val;
}

function fmt(v, heap, depth = 0) {
  if (!v) return "?";
  switch (v[0]) {
    case "n":
      return "None";
    case "b":
      return v[1] ? "True" : "False";
    case "i":
    case "x":
    case "fn":
      return String(v[1]);
    case "f":
      return { inf: "∞", "-inf": "-∞", nan: "nan" }[v[1]] ?? fmtFloat(v[1]);
    case "s":
      return pyStr(v[1]);
    case "t": {
      const items = v[1].slice(0, 6).map((x) => fmt(x, heap, depth + 1));
      return `(${items.join(", ")}${v[1].length === 1 ? "," : ""}${v[1].length > 6 ? ", …" : ""})`;
    }
    case "r": {
      const obj = heap.get(v[1]);
      if (!obj) return "…";
      const kind = nodeKind(obj);
      if (kind === "list" || kind === "tree") return `node(${nodeLabel(obj, heap)})`;
      if (kind === "trie") return "trie node";
      if (obj.k === "obj") return obj.cls;
      if (depth >= 2) return { list: "[…]", deque: "deque[…]", set: "{…}", dict: "{…}" }[obj.k];
      if (obj.k === "dict") {
        const items = obj.v.slice(0, 4).map(([a, b]) => `${fmt(a, heap, depth + 1)}: ${fmt(b, heap, depth + 1)}`);
        return `{${items.join(", ")}${obj.n > 4 ? ", …" : ""}}`;
      }
      const items = obj.v.slice(0, 6).map((x) => fmt(x, heap, depth + 1));
      const body = items.join(", ") + (obj.n > 6 ? ", …" : "");
      if (obj.k === "set") return items.length ? `{${body}}` : "set()";
      return obj.k === "deque" ? `deque([${body}])` : `[${body}]`;
    }
    default:
      return "?";
  }
}

function fmtJson(value) {
  return JSON.stringify(value)
    .replaceAll("null", "None")
    .replaceAll("true", "True")
    .replaceAll("false", "False")
    .replaceAll(",", ", ");
}

// ---------------------------------------------------------------------------
// Structure discovery: linked lists, trees and tries reachable from any frame
// ---------------------------------------------------------------------------

/** All heap object ids reachable from the frames, in a stable breadth-first order. */
function discoveryOrder(frames, heap) {
  const order = [];
  const seen = new Set();
  const queue = [];
  const push = (v) => {
    if (!v) return;
    if (v[0] === "r" && !seen.has(v[1]) && heap.has(v[1])) {
      seen.add(v[1]);
      queue.push(v[1]);
    } else if (v[0] === "t") v[1].forEach(push);
  };
  for (const frame of frames) for (const [, v] of frame.vars) push(v);
  while (queue.length) {
    const oid = queue.shift();
    order.push(oid);
    const obj = heap.get(oid);
    if (obj.k === "obj") for (const [, v] of obj.f) push(v);
    else if (obj.k === "dict") for (const [a, b] of obj.v) (push(a), push(b));
    else obj.v.forEach(push);
  }
  return order;
}

/** oid -> [{name, strong}] labels for nodes that variables point at. */
function nodeTags(frames, heap) {
  const tags = new Map();
  const add = (oid, name, strong) => {
    if (!tags.has(oid)) tags.set(oid, []);
    const list = tags.get(oid);
    if (!list.some((t) => t.name === name)) list.push({ name, strong });
  };
  frames.forEach((frame, index) => {
    const strong = index === frames.length - 1;
    for (const [name, v] of frame.vars) {
      if (v[0] !== "r") continue;
      const obj = heap.get(v[1]);
      if (nodeKind(obj)) add(v[1], name, strong);
      else if (obj?.k === "obj" && strong) {
        for (const [field, fv] of obj.f) {
          if (fv[0] === "r" && nodeKind(heap.get(fv[1]))) add(fv[1], `${name}.${field}`, true);
        }
      }
    }
  });
  return tags;
}

function tagText(list, limit = 3) {
  // Only names from the running frame: labels from waiting frames (e.g. `root` in every
  // recursive call) would put the same name on many nodes at once.
  const strong = (list ?? []).filter((t) => t.strong);
  if (!strong.length) return "";
  return strong.slice(0, limit).map((t) => t.name).join(", ") + (strong.length > limit ? " …" : "");
}

function refOf(v) {
  return v && v[0] === "r" ? v[1] : null;
}

function renderLinkedLists(order, heap, prevHeap, tags) {
  const nodes = order.filter((oid) => nodeKind(heap.get(oid)) === "list");
  if (!nodes.length) return null;
  const nodeSet = new Set(nodes);
  const indegree = new Map(nodes.map((oid) => [oid, 0]));
  for (const oid of nodes) {
    const next = refOf(fieldsOf(heap.get(oid)).get("next"));
    if (next !== null && nodeSet.has(next)) indegree.set(next, indegree.get(next) + 1);
  }
  const heads = nodes.filter((oid) => indegree.get(oid) === 0);
  const visited = new Map(); // oid -> [chainIndex, position]
  const chains = [];
  const walk = (head) => {
    const chain = [];
    let oid = head;
    while (oid !== null && nodeSet.has(oid) && !visited.has(oid) && chain.length < 40) {
      visited.set(oid, [chains.length, chain.length]);
      chain.push(oid);
      oid = refOf(fieldsOf(heap.get(oid)).get("next"));
    }
    chains.push({ nodes: chain, tail: oid });
  };
  heads.forEach(walk);
  for (const oid of nodes) if (!visited.has(oid)) walk(oid); // pure cycles

  const wrap = el("div", { class: "structure lists" }, el("h4", { text: "Linked lists" }));
  for (const chain of chains) {
    const row = el("div", { class: "chain", role: "img" });
    const words = [];
    chain.nodes.forEach((oid, index) => {
      const obj = heap.get(oid);
      const f = fieldsOf(obj);
      const prevObj = prevHeap.get(oid);
      const changed = prevObj !== undefined && !same(prevObj, obj);
      const fresh = prevHeap.size > 0 && prevObj === undefined;
      const tag = tagText(tags.get(oid));
      const extra = [];
      if (f.has("random")) {
        const target = refOf(f.get("random"));
        extra.push(el("span", { class: "node-extra", text: `random → ${target === null ? "None" : nodeLabel(heap.get(target), heap)}` }));
      }
      row.append(
        el(
          "div",
          { class: `lnode${changed ? " changed" : ""}${fresh ? " fresh" : ""}${tag ? " tagged" : ""}` },
          el("span", { class: "node-tag", text: tag || " " }),
          el("span", { class: "node-val", text: nodeLabel(obj, heap) }),
          ...extra,
        ),
      );
      words.push(nodeLabel(obj, heap) + (tag ? ` (${tag})` : ""));
      const isLast = index === chain.nodes.length - 1;
      const next = isLast ? chain.tail : chain.nodes[index + 1];
      const nextObj = next !== null ? heap.get(next) : null;
      const doubly = nextObj && refOf(fieldsOf(nextObj).get("prev")) === oid;
      if (!isLast) {
        row.append(el("span", { class: "arrow", "aria-hidden": "true", text: doubly ? "⇄" : "→" }));
        return;
      }
      if (next === null) {
        row.append(el("span", { class: "arrow", "aria-hidden": "true", text: "→" }), el("span", { class: "none", text: "None" }));
        words.push("None");
      } else if (visited.has(next) && visited.get(next)[0] === chains.indexOf(chain)) {
        const position = visited.get(next)[1];
        row.append(el("span", { class: "arrow cycle", text: `↺ back to node(${nodeLabel(nextObj, heap)}) at position ${position}` }));
        words.push(`cycles back to position ${position}`);
      } else {
        row.append(el("span", { class: "arrow join", text: `→ joins node(${nodeLabel(nextObj, heap)})` }));
        words.push(`joins node ${nodeLabel(nextObj, heap)}`);
      }
    });
    row.setAttribute("aria-label", `Linked list: ${words.join(" then ")}`);
    wrap.append(el("div", { class: "chain-scroll" }, row));
  }
  return wrap;
}

// --- tree layouts (SVG) ------------------------------------------------------------------

const SVG_NS = "http://www.w3.org/2000/svg";
function svg(tag, attrs = {}, text) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  if (text !== undefined) node.textContent = text;
  return node;
}

/**
 * Lay out a tree. `childrenOf(id)` returns [{id, label?, side?}] (id may be null for a gap).
 * Binary trees use in-order x positions so a lone right child really sits to the right.
 */
function layoutTree(rootId, childrenOf, binary) {
  const placed = [];
  const seen = new Set();
  let nextX = 0;
  const visit = (id, depth, parent, edgeLabel) => {
    if (seen.has(id) || placed.length >= 90) return null;
    seen.add(id);
    const item = { id, depth, parent, edgeLabel, x: 0 };
    placed.push(item);
    const kids = childrenOf(id);
    if (binary) {
      const [left, right] = kids;
      if (left?.id != null) visit(left.id, depth + 1, item, null);
      item.x = nextX++;
      if (right?.id != null) visit(right.id, depth + 1, item, null);
    } else {
      const xs = [];
      for (const kid of kids) {
        const child = visit(kid.id, depth + 1, item, kid.label);
        if (child) xs.push(child.x);
      }
      item.x = xs.length ? (xs[0] + xs[xs.length - 1]) / 2 : nextX++;
    }
    return item;
  };
  visit(rootId, 0, null, null);
  return placed;
}

function drawTree(placed, { label, classFor, tagFor, title, compact = false }) {
  // compact (tries): shorter rows, and tags sit to the right of a node so they never
  // collide with the letters drawn on the edges.
  const dx = 46;
  const dy = compact ? 50 : 62;
  const r = compact ? 13 : 17;
  const maxX = Math.max(...placed.map((p) => p.x), 0);
  const maxDepth = Math.max(...placed.map((p) => p.depth), 0);
  const width = (maxX + 1) * dx + 24 + (compact ? 64 : 0);
  const height = (maxDepth + 1) * dy + 28;
  const pos = (p) => [12 + dx / 2 + p.x * dx, 24 + p.depth * dy];
  const root = svg("svg", { viewBox: `0 0 ${width} ${height}`, width, height, role: "img", class: "tree-svg" });
  root.append(svg("title", {}, title));
  for (const p of placed) {
    if (!p.parent) continue;
    const [x1, y1] = pos(p.parent);
    const [x2, y2] = pos(p);
    root.append(svg("line", { x1, y1, x2, y2, class: "edge" }));
    if (p.edgeLabel) {
      root.append(svg("text", { x: (x1 + x2) / 2 - 5, y: (y1 + y2) / 2 + 4, "text-anchor": "end", class: "edge-label" }, p.edgeLabel));
    }
  }
  for (const p of placed) {
    const [x, y] = pos(p);
    const g = svg("g", { class: `tnode ${classFor(p.id)}` });
    g.append(svg("circle", { cx: x, cy: y, r }));
    g.append(svg("text", { x, y: y + 5, "text-anchor": "middle", class: "tval" }, label(p.id)));
    const tag = tagFor(p.id);
    if (tag && compact) g.append(svg("text", { x: x + r + 4, y: y + 4, "text-anchor": "start", class: "ttag" }, tag));
    else if (tag) g.append(svg("text", { x, y: y + r + 14, "text-anchor": "middle", class: "ttag" }, tag));
    root.append(g);
  }
  return root;
}

function renderTrees(order, heap, prevHeap, tags) {
  const treeNodes = order.filter((oid) => nodeKind(heap.get(oid)) === "tree");
  const trieNodes = order.filter((oid) => nodeKind(heap.get(oid)) === "trie");
  if (!treeNodes.length && !trieNodes.length) return null;
  const wrap = el("div", { class: "structure trees" });
  const classFor = (oid) => {
    const prevObj = prevHeap.get(oid);
    const changed = prevObj !== undefined && !same(prevObj, heap.get(oid));
    const tagged = tags.get(oid)?.some((t) => t.strong);
    return `${changed ? "changed" : ""} ${tagged ? "tagged" : ""} ${prevHeap.size && !prevObj ? "fresh" : ""}`;
  };
  const tagFor = (oid) => tagText(tags.get(oid), 2);

  if (treeNodes.length) {
    const children = new Set();
    for (const oid of treeNodes) {
      const f = fieldsOf(heap.get(oid));
      for (const side of ["left", "right"]) {
        const child = refOf(f.get(side));
        if (child !== null) children.add(child);
      }
    }
    const roots = treeNodes.filter((oid) => !children.has(oid));
    wrap.append(el("h4", { text: roots.length > 1 ? `Trees (${roots.length} pieces)` : "Tree" }));
    const row = el("div", { class: "tree-row" });
    for (const rootId of roots.slice(0, 6)) {
      const placed = layoutTree(
        rootId,
        (oid) => {
          const f = fieldsOf(heap.get(oid));
          return ["left", "right"].map((side) => ({ id: refOf(f.get(side)) }));
        },
        true,
      );
      const rootLabel = nodeLabel(heap.get(rootId), heap);
      row.append(
        drawTree(placed, {
          label: (oid) => nodeLabel(heap.get(oid), heap),
          classFor,
          tagFor,
          title: `Binary tree with ${placed.length} node${placed.length === 1 ? "" : "s"}, root ${rootLabel}`,
        }),
      );
    }
    wrap.append(row);
  }

  if (trieNodes.length) {
    const childrenOf = (oid) => {
      const dict = heap.get(refOf(fieldsOf(heap.get(oid)).get("children")));
      return (dict?.v ?? []).map(([k, v]) => ({ id: refOf(v), label: k[0] === "s" ? k[1] : fmt(k, heap) }));
    };
    const pointed = new Set(trieNodes.flatMap((oid) => childrenOf(oid).map((c) => c.id)));
    const roots = trieNodes.filter((oid) => !pointed.has(oid));
    wrap.append(el("h4", { text: "Trie (letters live on the edges, ◉ = a word ends here)" }));
    const row = el("div", { class: "tree-row" });
    for (const rootId of roots.slice(0, 3)) {
      const placed = layoutTree(rootId, childrenOf, false);
      const isEnd = (oid) => {
        const f = fieldsOf(heap.get(oid));
        const flag = f.get("is_end") ?? f.get("isEnd") ?? f.get("end");
        return flag?.[0] === "b" && flag[1];
      };
      row.append(
        drawTree(placed, {
          label: (oid) => (isEnd(oid) ? "◉" : ""),
          classFor: (oid) => `${classFor(oid)} ${isEnd(oid) ? "word-end" : ""}`,
          tagFor,
          title: `Trie with ${placed.length} nodes`,
          compact: true,
        }),
      );
    }
    wrap.append(row);
  }
  return wrap;
}

function renderHeapTree(items, heap, name) {
  if (!items.length) return null;
  const placed = layoutTree(
    0,
    (i) => [2 * i + 1, 2 * i + 2].map((c) => ({ id: c < items.length ? c : null })),
    true,
  );
  return drawTree(placed, {
    label: (i) => fmt(items[i], heap, 2),
    classFor: (i) => (i === 0 ? "heap-top" : ""),
    tagFor: (i) => (i === 0 ? "top" : ""),
    title: `Heap ${name} drawn as a tree; the smallest item is on top`,
  });
}

// ---------------------------------------------------------------------------
// Variables
// ---------------------------------------------------------------------------

function intVars(frame) {
  const map = new Map();
  for (const [name, v] of frame.vars) if (v[0] === "i" && typeof v[1] === "number") map.set(name, v[1]);
  return map;
}

function pointerNamesFor(name) {
  if (HINTS.pointers[name]) return HINTS.pointers[name];
  // Default names (i, j, l, r, …) only count if the code really indexes this list with them,
  // so a count like `k` never shows up as a misleading arrow.
  const used = new Set(HINTS.indexUses[name] ?? []);
  return HINTS.defaultPointers.filter((n) => used.has(n));
}

function pointerRow(length, names, ints, prevInts) {
  const slots = Array.from({ length: length + 1 }, () => []);
  for (const name of names) {
    if (!ints.has(name)) continue;
    const at = ints.get(name);
    if (at < 0 || at > length) continue;
    slots[at].push({ name, moved: prevInts !== null && prevInts.get(name) !== at });
  }
  if (!slots.some((s) => s.length)) return null;
  return el(
    "div",
    { class: "ptr-row", "aria-hidden": "true" },
    slots.map((list) =>
      el(
        "span",
        { class: "ptr-slot" },
        list.map((p) => el("span", { class: `ptr${p.moved ? " changed" : ""}`, text: `▲ ${p.name}` })),
      ),
    ),
  );
}

function cells(items, { heap, prevItems, labelFor, startIndex = 0, kind = "list" }) {
  return items.map((item, index) => {
    const text = labelFor ? labelFor(item, index) : fmt(item, heap, 1);
    const changed = prevItems !== null && (index >= prevItems.length || !same(prevItems[index], item));
    return el(
      "span",
      { class: `cell${changed ? " changed" : ""}${kind === "str" ? " char" : ""}` },
      el("span", { class: "cell-val", text }),
      el("span", { class: "cell-idx", text: String(index + startIndex) }),
    );
  });
}

function isGrid(obj, heap, name) {
  if (obj.k !== "list" || !obj.v.length) return false;
  const rows = obj.v.map((v) => (v[0] === "r" ? heap.get(v[1]) : null));
  const flat = rows.every((row) => row && row.k === "list" && row.v.every((x) => x[0] !== "r"));
  if (!flat) return false;
  if (HINTS.grids.includes(name)) return true;
  return rows.length <= 14 && rows.every((row) => row.v.length <= 18) && rows.length > 1;
}

function renderGrid(name, obj, ctx) {
  const { heap, prevHeap, ints } = ctx;
  const highlights = [];
  const rowsBy = new Set(HINTS.indexUses[name] ?? []);
  const colsBy = new Set(HINTS.indexUses[`${name}[]`] ?? []);
  for (const [a, b] of HINTS.gridPointers) {
    const used = (rowsBy.has(a) && colsBy.has(b)) || HINTS.grids.includes(name);
    if (used && ints.has(a) && ints.has(b)) highlights.push([ints.get(a), ints.get(b), `${a},${b}`]);
  }
  const table = el("table", { class: "grid" });
  table.append(el("caption", { class: "visually-hidden", text: `${name}: ${obj.n} rows` }));
  const cols = Math.max(...obj.v.map((v) => heap.get(v[1]).v.length));
  table.append(
    el("thead", {}, el("tr", {}, el("th", { text: "" }), Array.from({ length: cols }, (_, c) => el("th", { scope: "col", text: String(c) })))),
  );
  const body = el("tbody");
  obj.v.forEach((rowRef, r) => {
    const row = heap.get(rowRef[1]);
    const prevRow = prevHeap.get(rowRef[1]);
    const tr = el("tr", {}, el("th", { scope: "row", text: String(r) }));
    row.v.forEach((value, c) => {
      const changed = prevRow !== undefined && !same(prevRow.v[c], value);
      const marks = highlights.filter(([hr, hc]) => hr === r && hc === c).map((h) => h[2]);
      const text = value[0] === "s" ? value[1] : fmt(value, heap, 2);
      tr.append(
        el(
          "td",
          { class: `${changed ? "changed" : ""}${marks.length ? " here" : ""}`, title: marks.length ? `(${marks.join(") (")})` : undefined },
          text,
          marks.length ? el("span", { class: "here-label", text: marks.join(" ") }) : null,
        ),
      );
    });
    body.append(tr);
  });
  table.append(body);
  return el("div", { class: "grid-scroll" }, table);
}

function renderDict(obj, ctx) {
  const { heap, prevHeap, oid } = ctx;
  const prev = prevHeap.get(oid);
  const prevMap = new Map((prev?.v ?? []).map(([k, v]) => [JSON.stringify(k), v]));
  if (!obj.v.length) return el("span", { class: "empty", text: obj.cls === "defaultdict" ? "empty defaultdict" : "{} empty" });
  const table = el("table", { class: "dict" });
  table.append(el("thead", {}, el("tr", {}, el("th", { scope: "col", text: "key" }), el("th", { scope: "col", text: "value" }))));
  const body = el("tbody");
  for (const [k, v] of obj.v) {
    const key = JSON.stringify(k);
    const changed = prev !== undefined && (!prevMap.has(key) || !same(prevMap.get(key), v));
    body.append(el("tr", { class: changed ? "changed" : "" }, el("td", { text: fmt(k, heap, 1) }), el("td", { text: fmt(v, heap, 1) })));
  }
  table.append(body);
  const more = obj.n > obj.v.length ? el("p", { class: "muted small", text: `…${obj.n - obj.v.length} more` }) : null;
  return el("div", {}, table, more);
}

function renderValue(name, v, ctx, depth = 0) {
  const { heap, prevHeap } = ctx;
  if (v[0] === "s" && v[1].length >= 2 && v[1].length <= 40 && pointerNamesFor(name).length) {
    // Strings are drawn as cells (with arrows) only when some variable indexes them.
    const ptrs = pointerRow(v[1].length, pointerNamesFor(name), ctx.ints, ctx.prevInts);
    {
      const prevChars = ctx.prevValue && ctx.prevValue[0] === "s" ? [...ctx.prevValue[1]].map((c) => ["s", c]) : null;
      const chars = [...v[1]].map((c) => ["s", c]);
      return el("div", { class: "array" }, el("div", { class: "cells" }, cells(chars, { heap, prevItems: prevChars, labelFor: (c) => c[1], kind: "str" })), ptrs);
    }
  }
  if (v[0] !== "r") return el("span", { class: `scalar t-${v[0]}`, text: fmt(v, heap) });
  const oid = v[1];
  const obj = heap.get(oid);
  if (!obj) return el("span", { class: "muted", text: "(too much data to show)" });
  const prev = prevHeap.get(oid);
  const kind = nodeKind(obj);
  if (kind) {
    return el("span", { class: "node-ref", text: `→ ${fmt(v, heap)}`, title: "drawn in the structures above" });
  }
  if (obj.k === "list" || obj.k === "deque") {
    if (!obj.v.length) return el("span", { class: "empty", text: obj.k === "deque" ? "deque([]) empty" : "[] empty" });
    if (depth === 0 && isGrid(obj, heap, name)) return renderGrid(name, obj, ctx);
    const isHeap = HINTS.heaps.includes(name);
    const parts = [
      el("div", { class: "cells" }, cells(obj.v, { heap, prevItems: prev?.v ?? (ctx.isNew ? null : []) })),
    ];
    const ptrs = pointerRow(obj.v.length, pointerNamesFor(name), ctx.ints, ctx.prevInts);
    if (ptrs) parts.push(ptrs);
    if (obj.k === "deque") parts.unshift(el("div", { class: "ends", "aria-hidden": "true" }, el("span", { text: "front ⟵" }), el("span", { text: "⟶ back" })));
    if (obj.n > obj.v.length) parts.push(el("p", { class: "muted small", text: `…${obj.n - obj.v.length} more items` }));
    if (isHeap) {
      const tree = renderHeapTree(obj.v, heap, name);
      if (tree) parts.push(el("div", { class: "heap-tree" }, el("span", { class: "muted small", text: "as a heap tree (smallest on top):" }), tree));
    }
    return el("div", { class: `array${isHeap ? " is-heap" : ""}` }, parts);
  }
  if (obj.k === "set") {
    if (!obj.v.length) return el("span", { class: "empty", text: "set() empty" });
    const before = new Set((prev?.v ?? []).map((x) => JSON.stringify(x)));
    return el(
      "div",
      { class: "set" },
      obj.v.map((x) => el("span", { class: `chip${prev && !before.has(JSON.stringify(x)) ? " changed" : ""}`, text: fmt(x, heap, 1) })),
    );
  }
  if (obj.k === "dict") return renderDict(obj, { ...ctx, oid });
  // a plain object (e.g. `self` of LRUCache / MinStack): show its fields
  if (depth >= 1) return el("span", { class: "scalar", text: obj.cls });
  const box = el("div", { class: "objbox" }, el("div", { class: "objbox-title", text: obj.cls }));
  const prevFields = prev ? fieldsOf(prev) : null;
  for (const [field, fv] of obj.f) {
    const changed = prevFields !== null && !same(prevFields.get(field), fv);
    const subCtx = { ...ctx, prevValue: prevFields?.get(field) ?? null, isNew: prevFields === null };
    box.append(
      el(
        "div",
        { class: `var${changed ? " changed-row" : ""}` },
        el("span", { class: "var-name", text: `.${field}` }),
        el("div", { class: "var-val" }, renderValue(HINTS.heaps.includes(field) ? field : field, fv, subCtx, depth + 1)),
      ),
    );
  }
  return box;
}

function renderVariables(frame, k, heap, prevHeap) {
  const prevIndex = prevSameFrame(k);
  const prevFrame = prevIndex >= 0 ? topFrame(current().steps[prevIndex]) : null;
  const prevVars = prevFrame ? new Map(prevFrame.vars) : null;
  const ints = intVars(frame);
  const prevInts = prevFrame ? intVars(prevFrame) : null;
  const borrowed = new Set(frame.fv ?? []);
  const seenRefs = new Map();
  const list = el("div", { class: "vars" });
  const hidden = new Set(HINTS.hidden);
  const visible = frame.vars.filter(([name, v]) => !hidden.has(name) && v[0] !== "fn");
  if (!visible.length) {
    list.append(el("p", { class: "muted", text: "No variables yet." }));
    return list;
  }
  for (const [name, v] of visible) {
    const before = prevVars?.get(name);
    const isNew = prevVars !== null && before === undefined;
    const rebound = before !== undefined && !same(before, v);
    let content;
    if (v[0] === "r" && seenRefs.has(v[1]) && !nodeKind(heap.get(v[1]))) {
      content = el("span", { class: "alias", html: `same object as <code>${escapeHtml(seenRefs.get(v[1]))}</code>` });
    } else {
      if (v[0] === "r") seenRefs.set(v[1], name);
      content = renderValue(name, v, { heap, prevHeap, ints, prevInts, prevValue: before ?? null, isNew });
    }
    list.append(
      el(
        "div",
        { class: `var${isNew ? " is-new" : ""}${rebound ? " changed-row" : ""}` },
        el(
          "span",
          { class: "var-name" },
          name,
          isNew ? el("span", { class: "badge", text: "new" }) : null,
          borrowed.has(name) ? el("span", { class: "badge muted", title: "belongs to the outer function", text: "outer" }) : null,
        ),
        el("div", { class: "var-val" }, content),
      ),
    );
  }
  return list;
}

function renderOps(k) {
  const { input, expected } = current();
  const active = opAt(k);
  const list = el("ol", { class: "ops" });
  input.ops.forEach((op, i) => {
    const args = input.args[i].map((a) => fmtJson(a)).join(", ");
    const result = i < active ? ` → ${fmtJson(expected[i])}` : "";
    list.append(el("li", { class: i === active ? "op-active" : i < active ? "op-done" : "", text: `${op}(${args})${result}` }));
  });
  return el("div", { class: "structure" }, el("h4", { text: "Operations" }), list);
}

function renderData(k) {
  const step = current().steps[k];
  const heap = heapAt(k);
  const prevHeap = heapAt(k - 1);
  const frame = topFrame(step);
  const order = discoveryOrder(step.frames, heap);
  const tags = nodeTags(step.frames, heap);
  const parts = [];
  if (DATA.design) parts.push(renderOps(k));
  const trees = renderTrees(order, heap, prevHeap, tags);
  if (trees) parts.push(trees);
  const lists = renderLinkedLists(order, heap, prevHeap, tags);
  if (lists) parts.push(lists);
  parts.push(
    el("h4", { class: "vars-title" }, "Variables in ", el("code", { text: frame.name })),
    renderVariables(frame, k, heap, prevHeap),
  );
  if (step.ev === "return" && step.ret) {
    parts.push(el("div", { class: "return-box" }, el("strong", { text: "↩ returning: " }), renderValue("return", step.ret, { heap, prevHeap: new Map(), ints: new Map(), prevInts: null, prevValue: null, isNew: true })));
  }
  ui.data.replaceChildren(...parts);
}

// ---------------------------------------------------------------------------
// Code, story, stack, call tree
// ---------------------------------------------------------------------------

function scrollWithin(container, child) {
  if (!child) return;
  const top = child.offsetTop - container.offsetTop;
  const bottom = top + child.offsetHeight;
  if (top < container.scrollTop + 24) container.scrollTop = Math.max(0, top - 48);
  else if (bottom > container.scrollTop + container.clientHeight - 24) container.scrollTop = bottom - container.clientHeight + 48;
}

function renderCode(step) {
  const waiting = new Set(step.frames.slice(0, -1).map((f) => f.line));
  for (const li of ui.codeLines) {
    const line = Number(li.dataset.line);
    li.classList.toggle("is-next", line === step.line && step.ev !== "return");
    li.classList.toggle("is-return", line === step.line && step.ev === "return");
    li.classList.toggle("is-ran", line === step.ran && line !== step.line);
    li.classList.toggle("is-waiting", waiting.has(line) && line !== step.line);
    li.removeAttribute("aria-current");
  }
  const target = ui.codeLines[step.line - 1];
  target?.setAttribute("aria-current", "step");
  scrollWithin(ui.code, target);
}

function lineText(line) {
  const src = ui.codeLines[line - 1]?.querySelector(".src");
  if (!src) return "";
  // drop the trailing comment: it is already shown as the 💡 explanation
  const copy = src.cloneNode(true);
  for (const comment of copy.querySelectorAll(".c")) comment.remove();
  return copy.textContent.trim();
}

function storyItems(step) {
  const items = [];
  for (const msg of step.msg) {
    if (msg.startsWith("Changed: ")) {
      const parts = msg.slice("Changed: ".length).split("; ");
      // Two changes at a glance; the rest are one click away (keeps each step light to read).
      const shown = parts.slice(0, 2).map((p) => el("li", { html: rich(p) }));
      const extra = parts.slice(2);
      const more = extra.length
        ? el(
            "details",
            { class: "more-changes" },
            el("summary", { text: `show ${extra.length} more change${extra.length > 1 ? "s" : ""}` }),
            el("ul", {}, extra.map((p) => el("li", { html: rich(p) }))),
          )
        : null;
      items.push(el("li", { class: "msg-changes" }, el("span", { class: "msg-kicker", text: "Changed" }), el("ul", {}, shown), more));
    } else {
      const cls = msg.startsWith("✅") ? "msg-done" : msg.startsWith("⚠") ? "msg-error" : msg.startsWith("📦") ? "msg-op" : "";
      items.push(el("li", { class: cls, html: rich(msg) }));
    }
  }
  return items;
}

function renderStory(step, k) {
  const badge = { call: "📞 Function call", return: "↩ Return", exception: "⚠ Error", line: "▶ Step" }[step.ev];
  const heading = el("li", { class: "story-head" }, el("span", { class: `ev ev-${step.ev}`, text: badge }));
  if (step.ran && step.ev !== "call") heading.append(el("span", { class: "muted", text: ` line ${step.ran} just ran` }));
  const items = storyItems(step);
  if (!items.length) items.push(el("li", { class: "muted", text: k === 0 ? "Press Next ▶ to begin." : "Nothing visible changed. That's normal for lines that only set up the next step." }));
  ui.story.replaceChildren(heading, ...items);

  const next = step.ev === "return" ? null : lineText(step.line);
  if (step.why || next) {
    ui.why.hidden = false;
    ui.why.classList.toggle("is-repeat", Boolean(step.wr));
    ui.why.replaceChildren(
      ...[
        el("p", { class: "why-next" }, el("span", { class: "why-label", text: `Up next · line ${step.line}` }), el("code", { text: next ?? "" })),
        step.why ? el("p", { class: "why-text", html: `<span aria-hidden="true">💡</span> ${rich(step.why)}` }) : null,
      ].filter(Boolean),
    );
    if (!next) ui.why.hidden = !step.why;
  } else ui.why.hidden = true;
}

function renderStack(step, heap) {
  const frames = [...step.frames].reverse();
  ui.stack.replaceChildren(
    ...frames.map((frame, index) => {
      const isTop = index === 0;
      const params = frame.vars
        .filter(([n, v]) => v[0] !== "fn" && !(frame.fv ?? []).includes(n))
        .slice(0, 4)
        .map(([n, v]) => `${n}=${fmt(v, heap, 1)}`)
        .join(", ");
      return el(
        "li",
        { class: isTop ? "frame frame-top" : "frame" },
        el("div", { class: "frame-name" }, el("code", { text: frame.name }), el("span", { class: "muted small", text: isTop ? ` running · line ${frame.line}` : ` waiting at line ${frame.line}` })),
        params ? el("div", { class: "frame-vars small", text: params }) : null,
      );
    }),
  );
}

function renderCallTree(step, k) {
  const { calls } = current();
  const hasNesting = calls.some((c) => c.p !== null);
  if (!hasNesting) {
    ui.calltreeWrap.hidden = true;
    return;
  }
  ui.calltreeWrap.hidden = false;
  const active = new Set(step.frames.map((f) => f.c));
  const topCall = topFrame(step).c;
  const visible = calls.filter((c) => c.s <= k);
  const children = new Map();
  for (const c of visible) {
    if (!children.has(c.p)) children.set(c.p, []);
    children.get(c.p).push(c);
  }
  let currentNode = null;
  const build = (parent) => {
    const kids = children.get(parent);
    if (!kids) return null;
    return el(
      "ul",
      {},
      kids.map((c) => {
        const done = c.e !== null && c.e < k;
        const cls = c.id === topCall ? "call-current" : active.has(c.id) ? "call-active" : done ? "call-done" : "";
        const label = el("button", {
          type: "button",
          class: `call ${cls}`,
          "data-step": String(c.s),
          title: "Jump to the start of this call",
          text: `${c.name}(${c.args})${done ? ` → ${c.ret}` : ""}`,
        });
        if (c.id === topCall) currentNode = label;
        return el("li", {}, label, build(c.id));
      }),
    );
  };
  ui.calltree.replaceChildren(build(null) ?? "");
  if (ui.calltreeWrap.open) scrollWithin(ui.calltree, currentNode);
}

function renderIO() {
  const ex = current();
  const rows = [];
  if (DATA.design) {
    rows.push(el("div", {}, el("dt", { text: "Calls" }), el("dd", { text: `${ex.input.ops.length} operations (listed in the Data panel)` })));
  } else {
    for (const [key, value] of Object.entries(ex.input)) rows.push(el("div", {}, el("dt", { text: key }), el("dd", {}, el("code", { text: fmtJson(value) }))));
  }
  rows.push(el("div", {}, el("dt", { text: "Expected" }), el("dd", {}, el("code", { text: fmtJson(ex.expected) }))));
  rows.push(
    el("div", { class: ex.passed ? "pass" : "fail" }, el("dt", { text: "This code gives" }), el("dd", {}, el("code", { text: fmtJson(ex.answer) }), ex.passed ? " ✓ correct" : " ✗")),
  );
  const notes = [];
  if (ex.truncated) notes.push(el("p", { class: "notice", text: "This example is long, so only the first steps are shown." }));
  ui.io.replaceChildren(el("dl", { class: "io" }, rows), ...notes);
}

// ---------------------------------------------------------------------------
// Predict mode
// ---------------------------------------------------------------------------

const QUESTIONS = {
  if: ["Will this `if` condition be True?", "True", "False"],
  elif: ["Will this `elif` condition be True?", "True", "False"],
  while: ["Will the `while` loop run its body (again)?", "Yes, run it", "No, stop"],
  for: ["Does the `for` loop have another item?", "Yes, next item", "No, it's done"],
};

function askQuiz(step) {
  const [question, yes, no] = QUESTIONS[step.br.kind];
  state.pendingQuiz = step;
  stopPlaying();
  ui.quiz.hidden = false;
  const buttons = el(
    "div",
    { class: "quiz-buttons" },
    el("button", { type: "button", class: "button", "data-answer": "yes", text: yes }),
    el("button", { type: "button", class: "button", "data-answer": "no", text: no }),
  );
  ui.quiz.replaceChildren(
    el("p", { class: "quiz-q", html: `🤔 ${rich(question)}` }),
    el("p", { class: "quiz-line" }, el("code", { text: lineText(step.line) })),
    buttons,
    el("button", { type: "button", class: "linklike", "data-answer": "skip", text: "skip this question" }),
  );
  buttons.querySelector("button").focus();
}

ui.quiz.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-answer]");
  if (!button || !state.pendingQuiz) return;
  const step = state.pendingQuiz;
  const answer = button.dataset.answer;
  state.pendingQuiz = null;
  if (answer === "skip") {
    ui.quiz.hidden = true;
    go(state.step + 1, { fromQuiz: true });
    return;
  }
  const right = (answer === "yes") === step.br.taken;
  state.score.total += 1;
  state.score.right += right ? 1 : 0;
  const truth = step.br.kind === "if" || step.br.kind === "elif" ? (step.br.taken ? "True" : "False") : step.br.taken ? "yes" : "no";
  ui.quiz.replaceChildren(
    el("p", { class: right ? "quiz-right" : "quiz-wrong", text: right ? `✓ Nice! It's ${truth}.` : `Not quite — it's ${truth}. Look at the variables and see why.` }),
    el("p", { class: "muted small", text: `Predictions: ${state.score.right} / ${state.score.total} right` }),
    el("button", { type: "button", class: "button primary", id: "quiz-continue", text: "Continue ▶" }),
  );
  $("quiz-continue").focus();
  $("quiz-continue").addEventListener("click", () => {
    ui.quiz.hidden = true;
    go(state.step + 1, { fromQuiz: true });
    $("btn-next").focus();
  });
});

// ---------------------------------------------------------------------------
// Step over / step out (uses the call tree's start/end step indexes)
// ---------------------------------------------------------------------------

/**
 * If the next step starts a call, the step just after that call returns; otherwise null.
 * Not offered when the call *is* (nearly) the whole rest of the run, e.g. `backtrack(0)` at the
 * top: skipping it would jump past the entire algorithm.
 */
function stepOverTarget(k) {
  const { steps, calls } = current();
  const next = steps[k + 1];
  if (!next || next.ev !== "call") return null;
  const call = calls[topFrame(next).c];
  if (!call || call.e === null || call.e === undefined) return null;
  const remaining = steps.length - 1 - k;
  if (call.e - call.s > remaining * 0.8) return null;
  return Math.min(steps.length - 1, call.e + 1);
}

/** The step where the currently running function returns (null at the outermost two levels). */
function stepOutTarget(k) {
  const { steps, calls } = current();
  const step = steps[k];
  if (step.frames.length < 3) return null; // finishing the first helper call = finishing everything
  const call = calls[topFrame(step).c];
  if (!call || call.e === null || call.e === undefined) return null;
  return Math.min(steps.length - 1, call.e + 1);
}

function updateCallJumps(k) {
  const hasCalls = current().calls.some((c) => c.p !== null);
  $("call-jumps").hidden = !hasCalls;
  if (!hasCalls) return;
  $("btn-over").disabled = stepOverTarget(k) === null;
  $("btn-out").disabled = stepOutTarget(k) === null;
}

// ---------------------------------------------------------------------------
// Navigation and playback
// ---------------------------------------------------------------------------

function render() {
  const ex = current();
  const k = state.step;
  const step = ex.steps[k];
  renderCode(step);
  renderStory(step, k);
  renderData(k);
  renderStack(step, heapAt(k));
  renderCallTree(step, k);
  updateCallJumps(k);
  ui.stepCount.textContent = `Step ${k + 1} / ${ex.steps.length}`;
  ui.scrubber.max = String(ex.steps.length - 1);
  ui.scrubber.value = String(k);
  ui.scrubber.setAttribute("aria-valuetext", `Step ${k + 1} of ${ex.steps.length}`);
  $("btn-prev").disabled = k === 0;
  $("btn-first").disabled = k === 0;
  $("btn-next").disabled = k === ex.steps.length - 1;
  $("btn-last").disabled = k === ex.steps.length - 1;
  if (k === ex.steps.length - 1) onReachedEnd();
  history.replaceState(null, "", `#e${state.ex + 1}-s${k + 1}`);
}

function announce() {
  const step = current().steps[state.step];
  const first = step.msg.find((m) => !m.startsWith("Changed")) ?? step.msg[0] ?? "";
  ui.announcer.textContent = `Step ${state.step + 1}. ${first.replaceAll("`", "")}`;
}

function go(k, { fromQuiz = false, quiet = false } = {}) {
  const ex = current();
  const target = Math.max(0, Math.min(ex.steps.length - 1, k));
  // In predict mode, moving forward past a branch test asks first.
  if (!fromQuiz && ui.quizMode.checked && target === state.step + 1 && ex.steps[state.step].br && !state.pendingQuiz) {
    askQuiz(ex.steps[state.step]);
    return;
  }
  if (state.pendingQuiz && !fromQuiz) {
    state.pendingQuiz = null;
    ui.quiz.hidden = true;
  }
  state.step = target;
  render();
  if (!quiet && !state.playing) announce();
}

const SPEEDS = [
  [2400, "very slow"],
  [1500, "slow"],
  [900, "medium"],
  [500, "fast"],
  [220, "very fast"],
];

function speed() {
  return SPEEDS[Number(ui.speed.value) - 1];
}

function tick() {
  if (!state.playing) return;
  if (state.step >= current().steps.length - 1) {
    stopPlaying();
    return;
  }
  go(state.step + 1, { quiet: true });
  if (state.pendingQuiz) return;
  state.playTimer = setTimeout(tick, speed()[0]);
}

function startPlaying() {
  if (state.step >= current().steps.length - 1) go(0);
  state.playing = true;
  ui.play.textContent = "⏸ Pause";
  ui.play.setAttribute("aria-pressed", "true");
  state.playTimer = setTimeout(tick, Math.min(600, speed()[0]));
}

function stopPlaying() {
  state.playing = false;
  clearTimeout(state.playTimer);
  ui.play.textContent = "▶ Play";
  ui.play.setAttribute("aria-pressed", "false");
}

function togglePlay() {
  if (state.playing) stopPlaying();
  else startPlaying();
}

function selectExample(index) {
  stopPlaying();
  state.ex = index;
  state.step = 0;
  state.pendingQuiz = null;
  ui.quiz.hidden = true;
  for (const tab of document.querySelectorAll(".example-tab")) tab.setAttribute("aria-pressed", String(Number(tab.dataset.index) === index));
  renderIO();
  render();
}

let celebrated = false;
function onReachedEnd() {
  if (celebrated || progress.isDone(NUMBER)) return;
  celebrated = true;
  const status = $("done-status");
  status.textContent = "🎉 You watched the whole run! If it makes sense, mark it as understood.";
  $("mark-done").classList.add("nudge");
}

// ---------------------------------------------------------------------------
// Page furniture: plan checklist, done button, focus mode, focus timer
// ---------------------------------------------------------------------------

function setupPlan() {
  const key = `plan:${NUMBER}`;
  const saved = store.get(key, []);
  const boxes = [...document.querySelectorAll(".plan-check")];
  boxes.forEach((box, i) => {
    box.checked = Boolean(saved[i]);
    box.addEventListener("change", () => store.set(key, boxes.map((b) => b.checked)));
  });
}

function setupDone() {
  const button = $("mark-done");
  const status = $("done-status");
  const paint = () => {
    const done = progress.isDone(NUMBER);
    button.setAttribute("aria-pressed", String(done));
    button.textContent = done ? "✓ Understood (click to undo)" : "✓ I understand this one";
  };
  button.addEventListener("click", () => {
    const done = !progress.isDone(NUMBER);
    progress.setDone(NUMBER, done);
    button.classList.remove("nudge");
    status.textContent = done ? "Saved. Great work — take a breath before the next one." : "Unmarked.";
    paint();
  });
  paint();
}

function setupFocusMode() {
  const button = $("focus-toggle");
  const apply = (on) => {
    document.documentElement.toggleAttribute("data-focus-mode", on);
    button.setAttribute("aria-pressed", String(on));
    button.textContent = on ? "🎯 Exit focus mode" : "🎯 Focus mode";
  };
  button.addEventListener("click", () => apply(button.getAttribute("aria-pressed") !== "true"));
  return () => button.click();
}

function setupTimer() {
  const button = $("timer-toggle");
  const display = $("timer-display");
  let end = 0;
  let interval = 0;
  const dialog = el(
    "dialog",
    { class: "break-dialog", "aria-labelledby": "break-title" },
    el("h2", { id: "break-title", text: "☕ Time for a short break" }),
    el("p", { text: "You focused for a whole block. Stand up, stretch, drink some water. Your place is saved." }),
    el(
      "form",
      { method: "dialog", class: "break-actions" },
      el("button", { value: "again", class: "button primary", text: "Start another block" }),
      el("button", { value: "close", class: "button", text: "Close" }),
    ),
  );
  document.body.append(dialog);
  const stop = () => {
    clearInterval(interval);
    display.hidden = true;
    button.textContent = "⏱ Start focus timer";
  };
  const update = () => {
    const left = Math.max(0, Math.round((end - Date.now()) / 1000));
    display.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")} left`;
    if (left === 0) {
      stop();
      stopPlaying();
      dialog.showModal();
    }
  };
  const start = () => {
    const minutes = Number(getPrefs().timer ?? 15);
    end = Date.now() + minutes * 60_000;
    display.hidden = false;
    button.textContent = "⏹ Stop timer";
    update();
    interval = setInterval(update, 1000);
  };
  button.addEventListener("click", () => (display.hidden ? start() : stop()));
  dialog.addEventListener("close", () => {
    if (dialog.returnValue === "again") start();
  });
}

function setupKeys(toggleFocus) {
  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (document.querySelector("dialog[open]")) return;
    const target = event.target;
    if (target.closest("input, textarea, select, [contenteditable]") && target.type !== "checkbox") return;
    const onButton = target.closest("button, a, summary");
    if (event.shiftKey && (event.key === "ArrowRight" || event.key === "ArrowUp")) {
      event.preventDefault();
      $(event.key === "ArrowRight" ? "btn-over" : "btn-out").click();
      return;
    }
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        stopPlaying();
        go(state.step + 1);
        break;
      case "ArrowLeft":
        event.preventDefault();
        stopPlaying();
        go(state.step - 1);
        break;
      case " ":
        if (onButton) return;
        event.preventDefault();
        togglePlay();
        break;
      case "Home":
        event.preventDefault();
        stopPlaying();
        go(0);
        break;
      case "End":
        event.preventDefault();
        stopPlaying();
        go(current().steps.length - 1);
        break;
      case "f":
      case "F":
        toggleFocus();
        break;
      default:
    }
  });
}

function init() {
  progress.visit(NUMBER);
  $("btn-next").addEventListener("click", () => {
    stopPlaying();
    go(state.step + 1);
  });
  $("btn-prev").addEventListener("click", () => {
    stopPlaying();
    go(state.step - 1);
  });
  $("btn-first").addEventListener("click", () => {
    stopPlaying();
    go(0);
  });
  $("btn-last").addEventListener("click", () => {
    stopPlaying();
    go(current().steps.length - 1);
  });
  ui.play.addEventListener("click", togglePlay);
  ui.scrubber.addEventListener("input", () => {
    stopPlaying();
    go(Number(ui.scrubber.value), { fromQuiz: true, quiet: true });
  });
  const syncSpeed = () => {
    ui.speed.setAttribute("aria-valuetext", speed()[1]);
    store.set("speed", ui.speed.value);
  };
  ui.speed.value = store.get("speed", "2");
  ui.speed.addEventListener("input", syncSpeed);
  syncSpeed();
  ui.quizMode.checked = store.get("quiz", false);
  ui.quizMode.addEventListener("change", () => {
    store.set("quiz", ui.quizMode.checked);
    state.score = { right: 0, total: 0 };
  });
  ui.calltreeWrap.addEventListener("toggle", () => renderCallTree(current().steps[state.step], state.step));
  ui.calltree.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-step]");
    if (!button) return;
    stopPlaying();
    go(Number(button.dataset.step), { fromQuiz: true });
  });
  $("btn-over").addEventListener("click", () => {
    const target = stepOverTarget(state.step);
    stopPlaying();
    if (target !== null) go(target, { fromQuiz: true });
  });
  $("btn-out").addEventListener("click", () => {
    const target = stepOutTarget(state.step);
    stopPlaying();
    if (target !== null) go(target, { fromQuiz: true });
  });
  for (const tab of document.querySelectorAll(".example-tab")) {
    tab.addEventListener("click", () => selectExample(Number(tab.dataset.index)));
  }
  setupPlan();
  setupDone();
  const toggleFocus = setupFocusMode();
  setupTimer();
  setupKeys(toggleFocus);

  const match = /^#e(\d+)-s(\d+)$/.exec(location.hash);
  const exIndex = match ? Math.min(DATA.examples.length - 1, Math.max(0, Number(match[1]) - 1)) : 0;
  selectExample(exIndex);
  if (match) go(Number(match[2]) - 1, { fromQuiz: true, quiet: true });
}

init();
