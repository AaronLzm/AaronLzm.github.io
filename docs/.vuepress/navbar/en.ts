import { navbar } from "vuepress-theme-hope";

export const enNavbar = navbar([
  "/",
  {
    text: "Posts",
    icon: "pen-to-square",
    prefix: "/posts/",
    children: [
      {
        text: "Machine Learning",
        icon: "brain",
        children: [
          { text: "Computer Vision", icon: "eye", link: "/posts/Machine_learning/CV/" },
          { text: "Bayesian", icon: "chart-line", link: "/posts/Machine_learning/Bayesian/" },
          { text: "Diffusion Models", icon: "image", link: "/posts/Machine_learning/diffusers/" },
          { text: "Transformers & Tricks", icon: "wand-magic-sparkles", link: "/posts/Machine_learning/trick_layers/" },
        ],
      },
      {
        text: "Causal Inference",
        icon: "diagram-project",
        prefix: "Causal inference/",
        children: [
          { text: "What-if? reading notes", icon: "book-open", link: "What-if book reading notes/" },
        ],
      },
      {
        text: "Books",
        icon: "book",
        children: [
          { text: "What If? (PDF chapters)", icon: "file-pdf", link: "/posts/books/what-if/" },
        ],
      },
      { text: "Inspirational", icon: "lightbulb", link: "/category/inspirational/" },
    ],
  },
  {
    text: "Lab",
    icon: "flask",
    children: [
      { text: "LeetCode Hot 100 visualizer", icon: "diagram-project", link: "https://aaronlzm.github.io/lab/hot100/index.html" },
      { text: "About AlgoFocus", icon: "book-open", link: "/posts/Algorithms/algofocus-leetcode-hot-100.html" },
    ],
  },
  { text: "Timeline", icon: "timeline", link: "/timeline/" },
  { text: "About", icon: "circle-info", link: "/intro.html" },
]);
