---
date: 2026-12-16 22:00:00
title: "AlgoFocus: the LeetCode Hot 100, one calm step at a time"
category: Algorithms
tag:
  - LeetCode
  - Visualization
  - Python
star: true
description: An interactive, step-by-step visualizer for all 100 LeetCode Top 100 Liked problems, designed for learners with ADHD.
---

<strong><a href="/lab/hot100/index.html" target="_self">▶ Open AlgoFocus</a></strong>: an interactive visualizer for every problem in LeetCode's *Top 100 Liked* list.

<!-- more -->

Every solution really runs. When the site is built, a Python tracer (`sys.settrace`) records each
step: every variable, every list, dict, heap, linked list and tree, and the call stack. The page
then replays it one line at a time:

- the line **about to run** is highlighted, and the line that just ran is marked;
- a plain-English **"What just happened"** (`total: 0 → 3`, *"the `while` condition is False → the loop ends"*);
- a **💡 Why** for the step, taken from the comments in the solution;
- live drawings of arrays with index arrows, 2-D grids, heaps (as a list and a tree), linked
  lists (cycles included), binary trees, tries and a clickable recursion tree.

## Built for focus

It is designed for learners with ADHD, which mostly means *removing* things:

| Need | What it does |
|---|---|
| Too many choices | One **Continue where I left off** button and a numbered roadmap of topics |
| Short working memory | Each problem is five short cards: goal → key idea → plan (≤ 5 steps) → watch it run → wrap-up |
| Staying engaged | **🤔 Predict mode**: guess every `if` and loop before it happens |
| Recursion overload | **Skip this call** / **Finish this call** buttons |
| Clutter | **🎯 Focus mode** (press `F`) hides everything but code and data |
| Time blindness | An optional focus timer that suggests a break |

Progress and settings (dark mode, bigger text, extra spacing, calmer colours) stay in your browser.
Everything works with the keyboard: `→` next, `←` back, `Space` play.

## Under the hood

Python 3.12, standard library only. The 100 solutions are checked against their expected answers
on every build, and the trickiest ones are also cross-checked against brute force on random inputs.
The site is plain HTML with one small JavaScript module. There is no framework and no tracking.

<strong><a href="/lab/hot100/problems/0001-two-sum.html" target="_self">▶ Start with #1 Two Sum</a></strong> · <strong><a href="/lab/hot100/guide.html" target="_self">How to use it</a></strong>
