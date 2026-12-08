import { defineClientConfig } from "vuepress/client";
import typedContent from "./components/typedContent.vue";

export default defineClientConfig({
  enhance: ({ app }) => {
    app.component("typedContent", typedContent);
  },
});