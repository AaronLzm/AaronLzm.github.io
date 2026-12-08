import { sidebar } from "vuepress-theme-hope";

export const enSidebar = sidebar({
  "/": [
    "",
    {
      text: "All articles",
      icon: "book",
      prefix: "posts/",
      children: "structure",
    },
    "intro",
  ],
});
