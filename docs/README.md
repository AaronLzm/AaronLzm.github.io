---
date: 2025-06-30 23:14:34
home: true
layout: Blog
icon: house
title: Home
heroImage: #https://avatars.githubusercontent.com/u/13514693?s=400&u=c9045dcc8b2f95cdb2be77dbec13b54ce2ec8e43&v=4
heroText: Zhimou “Aaron” Li's blog
tagline: <span id="typed_tag0"></span>
heroFullScreen: true
bgImage: /assets/images/IMG_0976.webp
head:
  - - link
    - rel: preload
      as: image
      href: /assets/images/IMG_0976.webp
      fetchpriority: high
footer: <p><a href="mailto:lzm_aaron@outlook.com">Mind to drop me a mail?</a></p>
# Shown as cards right under the hero. Absolute https:// links do a real page load, which the
# self-contained apps under /lab/ need (a relative link would be routed inside VuePress → 404).
projects:
  - icon: diagram-project
    name: "Lab · LeetCode Hot 100 visualizer"
    desc: "Watch all 100 solutions run line by line: arrays, pointers, trees and the call stack. Built for focus."
    link: https://aaronlzm.github.io/lab/hot100/index.html

  - icon: book-open
    name: "About AlgoFocus"
    desc: "How the visualizer works, and why it is designed for learners with ADHD."
    link: /posts/Algorithms/algofocus-leetcode-hot-100.html
#projects:
#  - icon: folder-open
#    name: project name
#    desc: project detailed description
#    link: https://your.project.link
#
#  - icon: link
#    name: link name
#    desc: link detailed description
#    link: https://link.address
#
#  - icon: book
#    name: book name
#    desc: Detailed description of the book
#    link: https://link.to.your.book
#
#  - icon: newspaper
#    name: article name
#    desc: Detailed description of the article
#    link: https://link.to.your.article
#
#  - icon: user-group
#    name: friend name
#    desc: Detailed description of friend
#    link: https://link.to.your.friend
#
#  - icon: https://theme-hope-assets.vuejs.press/logo.svg
#    name: custom item
#    desc: Detailed description of this custom item
#    link: https://link.to.your.friend
---
<script setup>
// you cannot use custom component in Frontmatter I guess.
import { onMounted } from "vue";
import Typed from "typed.js"

onMounted(() => {
  new Typed('#typed_tag0', {
    strings: ["EX NIHILO NIHIL FIT", "Out of <b>nothing</b>, nothing comes."],
    typeSpeed: 50,
    backSpeed: 25,
    backDelay: 2000,
    loop: true,
    showCursor: true
  });
});
</script>

<typedContent :strings="['Game is never over🎮','we are not checkmated yet.💪',]" />

