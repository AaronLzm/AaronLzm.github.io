import { navbar } from "vuepress-theme-hope";

export const zhNavbar = navbar([
  "/zh/",
  {
    text: "博文",
    icon: "pen-to-square",
    prefix: "/zh/posts/",
    children: [
      { text: "随想", icon: "lightbulb", link: "Inspirational/things.md" },
      "notice.md",
    ],
  },
  {
    text: "实验室",
    icon: "flask",
    children: [
      { text: "LeetCode Hot 100 可视化", icon: "diagram-project", link: "https://aaronlzm.github.io/lab/hot100/index.html" },
    ],
  },
  { text: "时间轴", icon: "timeline", link: "/zh/timeline/" },
  { text: "关于", icon: "circle-info", link: "/zh/intro.html" },
]);
