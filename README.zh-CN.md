<h1 align="center">
<picture>
  <source media="(max-width: 540px)" srcset="./.github/media/cover-small.png">
  <img width="100%" src="./.github/media/cover.png" alt="Flexbox Playground · HuberyYang Studio">
</picture>
</h1>

<p align="center">调整 Flexbox 属性，逐步算出每个元素的宽度，再与浏览器实测值对照。</p>

<p align="center"><a href="./README.md">English</a> · <strong>简体中文</strong>　　<strong><a href="https://flex.huberyyang.site/">实验室</a></strong> · <a href="src/core/">推导</a> · <a href="#本地启动">本地启动</a></p>

<p align="center"><a href="https://flex.huberyyang.site/"><img alt="CSS · Flexbox" src="https://img.shields.io/badge/CSS-Flexbox-485366?style=flat"></a> <a href="./package.json"><img alt="Vue · 3" src="https://img.shields.io/badge/Vue-3-485366?style=flat"></a> <a href="./package.json"><img alt="Node · 24+" src="https://img.shields.io/badge/Node-24%2B-485366?style=flat"></a> <a href="./LICENSE"><img alt="License · MIT" src="https://img.shields.io/badge/License-MIT-c89627?style=flat"></a></p>

## 为什么 B 会长到 110px？

进入「边玩边学」第一题。容器宽 324px，三张便签的起点分别是 60、80、100px。扣掉两个 12px 的间隙，还剩 60px 可以分。

```text
324 − (60 + 80 + 100) − 2 × 12 = 60
B = 80 + 60 × 2 / (1 + 2 + 1) = 110px
```

1. 选中 B，向右拖动或按右方向键，把 `flex-grow` 从 1 改为 2。
2. 三张便签按 1∶2∶1 分配剩余空间。B 拿到 30px。此时从左往右读，三个宽度应为 75、110、115px。
3. 松手后回答下方的问题。再试试「收缩」和「起点」，观察空间不够时谁让得多。

## 自由实验

- 在容器上调整方向、换行、对齐和间距。增删元素后，选中一项即可调节 `flex-grow`、`flex-shrink`、`flex-basis` 或 `align-self`。
- 点尺寸读数，展开推导，对照理论值和浏览器实测值。如果允许收缩后仍然溢出，试试最小宽度案例。
- 经典案例覆盖等份增长、按起点加权收缩、`0` 与 `auto`、最小宽度。返回时会恢复进入前的实验。

浏览器按真实 CSS 排版，[推导引擎](src/core/)独立计算理论尺寸。[架构说明](.docs/architecture.md)解释了自动最小尺寸、换行和自动边距怎样影响结果。

## 分享布局

点击「复制 CSS」。浏览器拒绝写入剪贴板时，可以手动复制。操作结束后，复制地址栏链接即可分享自由布局或练习档位。临时案例与答题结果不会写进链接。

迁移旧分享链接时，把 `https://huberyyang-space.github.io/todo-flex/` 换成 `https://flex.huberyyang.site/`，保留问号及其后的全部参数。旧主屏幕快捷方式请从新站重新添加。

## 本地启动

使用 Node.js 24 或更高版本。pnpm 版本见 [package.json](package.json)。开发服务会自动打开浏览器。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

项目使用 Vue 3、Vite、TypeScript、UnoCSS、VueUse 和 GSAP Flip。`pnpm test` 运行 Vitest，`pnpm lint` 检查代码，`pnpm build` 执行类型检查、生产构建和安装资源校验。

---

[**HuberyYang Studio**](https://github.com/HuberyYang-Studio) · [MIT](./LICENSE) · [Hubery Yang](https://github.com/Hub-yang)
