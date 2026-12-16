import { hopeTheme } from "vuepress-theme-hope";

import { enNavbar, zhNavbar } from "./navbar/index.js";
import { enSidebar, zhSidebar } from "./sidebar/index.js";

export default hopeTheme({
  hostname: "https://aaronlzm.github.io",
  
  focus:true,
  fullscreen:true,

  author: {
    name: "Aaron L",
    url: "https://aaronlzm.github.io",
    email:"lzm_aaron@outlook.com"
  },

  logo: "/assets/images/avatar.jpg",

  repo: "AaronLzm/AaronLzm.github.io",

  docsDir: "docs",
  
  blog: {
    timeline:"Revisiting the past - and learning something new.",
    medias: {
      GitHub: "https://github.com/AaronLzm",
      Linkedin: "https://www.linkedin.com/in/zhimou-li",
      Email: "mailto:lzm_aaron@outlook.com",
    },
  },

  locales: {
    "/": {
      // navbar
      navbar: enNavbar,

      // sidebar
      sidebar: enSidebar,

      footer: "<a href='mailto:lzm_aaron@outlook.com'> ✉️ Drop me a mail! </a>",

      displayFooter: true,

      blog: {
        description: "Webdev/Machine Learning",
        intro: "/intro.html",
      },

      metaLocales: {
        editLink: "Edit this page on GitHub",
      },
    },

    /**
     * Chinese locale config
     */
    "/zh/": {
      // navbar
      navbar: zhNavbar,

      // sidebar
      sidebar: zhSidebar,

      footer: "<a href='mailto:lzm_aaron@outlook.com'>✉️ Drop me a mail!</a>",

      displayFooter: true,

      blog: {
        description: "网站开发/机器学习",
        intro: "/zh/intro.html",
      },

      // page meta
      metaLocales: {
        editLink: "在 GitHub 上编辑此页",
      },
    },
  },



  // enable it to preview all changes in time
  // hotReload: true,

  // These features are enabled for demo, only preserve features you need here
  markdown: {
    highlighter:{
      type:"shiki",
      langs: ['ts', 'json', 'vue', 'md', 'bash', 'diff', "python","py"],
    },
    revealjs: true,
    footnote: true,
    hint: true, 
    alert: true,
    align: true,
    attrs: true,
    codeTabs: true,
    component: true,
    demo: true,
    figure: true,
    gfm: true,
    imgLazyload: true,
    imgSize: true,
    include: true,
    mark: true,
    plantuml: true,
    spoiler: true,
    stylize: [
      {
        matcher: "Recommended",
        replacer: ({ tag }) => {
          if (tag === "em")
            return {
              tag: "Badge",
              attrs: { type: "tip" },
              content: "Recommended",
            };
        },
      },
    ],
    sub: true,
    sup: true,
    tabs: true,
    tasklist: true,
    vPre: true,

    //uncomment these if you need TeX support
    math: {
      // install katex before enabling it
      type: "katex",
      // or install mathjax-full before enabling it
      //type: "mathjax",
    },

    // install chart.js before enabling it
    chartjs: true,

    // install echarts before enabling it
    // echarts: true,

    // install flowchart.ts before enabling it
    flowchart: true,

    // install mermaid before enabling it
    mermaid: true,

    // playground: {
    //   presets: ["ts", "vue"],
    // },

    // install @vue/repl before enabling it
    // vuePlayground: true,

    // install sandpack-vue3 before enabling it
    // sandpack: true,

    // install @vuepress/plugin-revealjs and uncomment these if you need slides
    // revealjs: {
    //   plugins: ["highlight", "math", "search", "notes", "zoom"],
    // },
  },

  plugins: {
    blog: {
      excerpt: true,
      excerptLength: 200,
      hotReload: true,
      
    },

    // Install @waline/client before enabling it
    // Note: This is for testing ONLY!
    // You MUST generate and use your own comment service in production.
    // comment: {
    //   provider: "Waline",
    //   serverURL: "https://waline-comment.vuejs.press",
    // },

    git:{},

    sitemap:{
      changefreq: "daily",
    },

    slimsearch:{
      locales: {
            "/": { placeholder: "Search" },
            "/zh/": { placeholder: "搜索" },
          },
          indexContent: true,
          suggestion: true,
          hotKeys: [{ key: "k", ctrl: true }, { key: "/", ctrl: true }],
          filter: (page) =>
            !page.path.includes("/response_md/") &&
            !page.path.startsWith("/posts/books/what-if/"),
        
    },

    comment:{
      provider:"Giscus",
      repo: "AaronLzm/BlogGiscusRepo",
      repoId:"R_kgDOPwyqlw",
      category: "General",
      categoryId:"DIC_kwDOPwyql84Cvf-v",
      darkTheme: "dark_dimmed",
    },

    copyright: {
      global: true,
      disableCopy: false,
      disableSelection: false,
    },

    components: {
      components: ["Badge", 
        "ArtPlayer",
        "BiliBili",
        "CodePen",
        "PDF",
        "Share",
        "SiteInfo",
        "StackBlitz",
        "VPBanner",
        "VPCard",
        "VidStack",],
    },

    icon: {
      prefix: "fa6-solid:",
    },

    // PWA / installable app support
    pwa: {
      favicon: "/favicon.ico",
      themeColor: "#002fa7",
      cacheHTML: false,
      cacheImage: false,
      appendBase: true,
      update: "hint",
      generateSWConfig: {
        // Keep the install download small: no page chunks, fonts or PDFs in precache.
        globIgnores: [
          "**/*.js",
          "**/*.woff",
          "**/*.woff2",
          "**/*.ttf",
          "**/books_pdf/**",
          "**/*.pdf",
          // Self-contained apps under /lab/ ship their own assets; don't precache them for
          // every blog visitor.
          "lab/**",
        ],
        runtimeCaching: [
          {
            urlPattern: ({ request }) => request.destination === "document",
            handler: "NetworkFirst",
            options: {
              cacheName: "pages",
              networkTimeoutSeconds: 3,
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === "script",
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "scripts",
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === "font",
            handler: "CacheFirst",
            options: {
              cacheName: "fonts",
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === "image",
            handler: "StaleWhileRevalidate",
            options: {
              cacheName: "images",
              expiration: { maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 90 },
            },
          },
        ],
      },
      apple: {
        icon: "/assets/icon/apple-icon-152.png",
      },
      manifest: {
        name: "Aaron's Blog",
        short_name: "Aaron",
        description: "Notes on machine learning, causal inference and cloud.",
        lang: "en-US",
        display: "standalone",
        orientation: "any",
        theme_color: "#002fa7",
        background_color: "#002fa7",
        icons: [
          {
            src: "/assets/icon/chrome-mask-512.png",
            sizes: "512x512",
            purpose: "maskable",
            type: "image/png",
          },
          {
            src: "/assets/icon/chrome-mask-192.png",
            sizes: "192x192",
            purpose: "maskable",
            type: "image/png",
          },
          {
            src: "/assets/icon/chrome-512.png",
            sizes: "512x512",
            type: "image/png",
          },
          {
            src: "/assets/icon/chrome-192.png",
            sizes: "192x192",
            type: "image/png",
          },
        ],
        shortcuts: [
          {
            name: "Curriculum Vitae",
            short_name: "CV",
            url: "/intro.html",
            icons: [
              {
                src: "/assets/icon/chrome-192.png",
                sizes: "192x192",
                type: "image/png",
              },
            ],
          },
          {
            name: "Machine Learning",
            short_name: "ML",
            url: "/category/machine-learning/",
            icons: [
              {
                src: "/assets/icon/chrome-192.png",
                sizes: "192x192",
                type: "image/png",
              },
            ],
          },
        ],
      },
    },
  },
});
