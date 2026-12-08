# Aaron's Blog

[![pages-build-deployment](https://github.com/AaronLzm/AaronLzm.github.io/actions/workflows/pages/pages-build-deployment/badge.svg?branch=gh-pages)](https://github.com/AaronLzm/AaronLzm.github.io/actions/workflows/pages/pages-build-deployment)

Personal site of **Zhimou "Aaron" Li** — notes on machine learning, causal inference and cloud engineering.

- Live site: <https://aaronlzm.github.io>
- Built with [VuePress 2](https://v2.vuepress.vuejs.org/) and [vuepress-theme-hope](https://theme-hope.vuejs.press/)

## Development

```bash
npm install
npm run docs:dev     # dev server with hot reload
npm run docs:build   # production build into docs/.vuepress/dist
```

Deployment is handled by GitHub Actions: every push to `main` builds the site and publishes it to the `gh-pages` branch.
