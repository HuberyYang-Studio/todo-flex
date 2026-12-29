# todo-flex

[![在线演示](https://img.shields.io/badge/%F0%9F%9A%80-在线演示-0891b2?style=flat-square)](https://flex.huberyyang.site/)
[![star badge](https://img.shields.io/static/v1?label=%F0%9F%8C%9F&message=If%20Useful&style=flat-square&color=BC4E99)](https://github.com/HuberyYang-Studio/todo-flex)
[![license](https://img.shields.io/github/license/HuberyYang-Studio/todo-flex?style=flat-square)](https://opensource.org/license/MIT)

todo-flex（Flex 演示）是 HuberyYang Studio（HuberyYang 工作室）的开源交互作品。调一调 CSS Flexbox 属性，就能逐步算出每个盒子的尺寸，再和浏览器实际渲染的结果对照。

在线演示：**[flex.huberyyang.site](https://flex.huberyyang.site/)**

## 试一试，怎样让 B 长到 110px？

1. 打开「边玩边学」。容器宽 324px，三张便签从 60、80、100px 起步，两个间隙各占 12px。剩余空间是 `324 − 60 − 80 − 100 − 2 × 12 = 60px`。
2. 向右拖动 B，把 `flex-grow` 从 1 调到 2。也可以选中 B 后按右方向键。三张便签按 1∶2∶1 分这 60px，B 拿到 30px，宽度变为 110px。
3. 松手，试着回答下方的问题。换到「收缩」或「起点」，看看空间不够时谁让得多、从哪里开始分。

## 自己动手算

- **自由实验**　选择元素调 `flex-grow`、`flex-shrink`、`flex-basis` 和 `align-self`。切到容器调整方向、换行、对齐和间距。可以增删元素，点尺寸或拖手柄改变容器大小。
- **看推导**　点尺寸读数，对照浏览器实测和理论值，展开完整推导。试试「为什么有 shrink 还会溢出？」，看看默认最小尺寸如何影响同一行的其他元素。
- **经典案例**　对照等份增长、按起点加权收缩、`0` 与 `auto`、最小宽度四个例子。返回时恢复进入前的实验。
- **带走结果**　点「复制 CSS」。若浏览器拒绝写入剪贴板，可手动复制。操作结束后复制地址栏链接可分享自由布局或练习的当前档位。临时案例与答题结果不写入链接。

原 GitHub Pages 的分享链接可将 `https://huberyyang-space.github.io/todo-flex/` 换成 `https://flex.huberyyang.site/`，保留问号及其后的全部参数。之前添加到主屏幕的用户，请从新站重新添加。

## 技术栈

Vue 3 · Vite · TypeScript · UnoCSS · VueUse · GSAP Flip · Vitest · [@antfu/eslint-config](https://github.com/antfu/eslint-config)

演示区由浏览器按真实 CSS Flexbox 排版。[推导引擎](./src/core/)独立计算理论尺寸，保留与实际排版的差异，再由诊断层解释自动最小尺寸、换行和自动边距的影响。无法确定原因时会明确提示。详见[架构](./.docs/architecture.md)。

## 本地运行

使用 Node.js 24 或更高版本，pnpm 版本见 [package.json](./package.json) 的 `packageManager`。

```sh
pnpm install --frozen-lockfile
pnpm dev
```

开发服务器会自动打开浏览器。也可以直接访问终端显示的本地地址。

`pnpm test` 运行单元测试，`pnpm lint` 检查代码，`pnpm build` 执行类型检查、生产构建和安装资源校验。

## 📜 许可证

MIT License © 2026 [Hubery Yang](https://github.com/Hub-yang)
