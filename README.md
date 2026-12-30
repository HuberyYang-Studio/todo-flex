<h1 align="center">
<picture>
  <source media="(max-width: 540px)" srcset="./.github/media/cover-small.png">
  <img width="100%" src="./.github/media/cover.png" alt="Flexbox Playground · HuberyYang Studio">
</picture>
</h1>

<p align="center">Change a Flexbox property and compare the calculated width with the browser’s measurement.</p>

<p align="center"><strong>English</strong> · <a href="./README.zh-CN.md">简体中文</a>　　<strong><a href="https://flex.huberyyang.site/">Playground</a></strong> · <a href="src/core/">Math</a> · <a href="#local-setup">Local setup</a></p>

<p align="center"><a href="https://flex.huberyyang.site/"><img alt="CSS · Flexbox" src="https://img.shields.io/badge/CSS-Flexbox-485366?style=flat"></a> <a href="./package.json"><img alt="Vue · 3" src="https://img.shields.io/badge/Vue-3-485366?style=flat"></a> <a href="./package.json"><img alt="Node · 24+" src="https://img.shields.io/badge/Node-24%2B-485366?style=flat"></a> <a href="./LICENSE"><img alt="License · MIT" src="https://img.shields.io/badge/License-MIT-c89627?style=flat"></a></p>

## Why does B grow to 110px?

In the first exercise, the container is 324px wide. The notes start at 60, 80 and 100px. Two 12px gaps leave 60px to distribute.

```text
324 − (60 + 80 + 100) − 2 × 12 = 60
B = 80 + 60 × 2 / (1 + 2 + 1) = 110px
```

1. Select B and drag right, or press the right arrow, to change `flex-grow` from 1 to 2.
2. The notes split the extra space in a 1∶2∶1 ratio. B gets 30px. Read the three final widths from left to right. They should be 75, 110 and 115px.
3. Release the handle and answer the question. Try the shrink and basis exercises next.

## Experiment with the layout

- Change direction, wrapping, alignment or gaps on the container. Add or remove items. Select an item to change `flex-grow`, `flex-shrink`, `flex-basis` or `align-self`.
- Open a size reading to compare the calculation with the browser’s actual width. Try the minimum-width example if an item still overflows with shrinking enabled.
- Compare equal growth, weighted shrinkage, `0` versus `auto` and minimum width. Returning from a case restores your previous experiment.

The browser lays out real CSS. The [calculation engine](src/core/) works independently. The [architecture notes](.docs/architecture.md) cover differences such as automatic minimum sizes, wrapping and auto margins.

## Share a layout

Use Copy CSS or copy the text manually. After editing, share the address bar URL to preserve the free layout or exercise settings. Temporary cases and answers stay out of the link.

For a legacy GitHub Pages link, replace `https://huberyyang-space.github.io/todo-flex/` with `https://flex.huberyyang.site/` and keep the query string intact. Reinstall any old home screen shortcut from the new site.

## Local setup

Use Node.js 24 or later and the pnpm version in [package.json](package.json). The dev server opens a browser window.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The project uses Vue 3, Vite, TypeScript, UnoCSS, VueUse and GSAP Flip. Run `pnpm test` for Vitest, `pnpm lint` for linting and `pnpm build` for type checks, the production build and installation assets.

---

[**HuberyYang Studio**](https://github.com/HuberyYang-Studio) · [MIT](./LICENSE) · [Hubery Yang](https://github.com/Hub-yang)
