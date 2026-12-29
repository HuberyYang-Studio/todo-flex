# 浏览器验证

> 什么时候读：动手做任何浏览器验证之前，或改了下面「没有自动化守卫的判据」里的东西之后。

happy-dom 不排版，凡是取决于真实排版、字体、绘制顺序的判据，单测原理上抓不到。
真踩过的例子：装饰性 border 让诊断全量误报、`overflow: hidden` 让 `min-width: auto` 失效、标签宽度阈值溢出色块、滚动条样式悄悄失效。
**涉及演示区布局的改动，跑完 test / lint / build 之后仍要在浏览器里核对读数与尺寸推导。**

## 纪律

- 后台验证须获授权。先确认页面可见、帧时间前进。实测值核对计算样式与实际文本，视觉和交互核对渲染画面，冻结的后台页不能签收。
- 先跑已知答案。首题宽 324px，扣除 240px 起点和两个 12px 间距后余 60px。实测应为 80、100、120px。B 的 grow 调为 2 后应为 75、110、115px。
- 修复前复现，保留触发动作和失败画面或记录。验证修复时重跑同一用例，再验相邻路径。

## 首选：CDP 驱动的 headless Chrome

用 `--remote-debugging-port` 起 headless Chrome，Node 24 自带的 `WebSocket` 直接连 CDP，不用装 puppeteer。
页面 `visibilityState` 是 `visible`、rAF 真跑，视口可用 `Emulation.setDeviceMetricsOverride` 压到 390px，
`Emulation.setEmulatedMedia` 能切 `prefers-reduced-motion` 与 `prefers-color-scheme`。驱动脚本很短（launch → 找 page target → 连 WebSocket → `send`），每次按需重写。

- 开发态连 `http://127.0.0.1:<端口>/`（`localhost` 可能解析到本机别的项目）。
  起服务用 `BROWSER=none pnpm dev --port <端口> --strictPort`，否则会自动开浏览器
- **批量构造数值夹具**：页面里 `await import('/src/core/urlCodec.ts')`，用 `encode()` 拼出分享链接再导航过去。注意链接解码会把越界值夹回属性表的区间（比如容器宽下限 200）
- **改过的模块要从已加载资源里找 URL 再 `import()`**：Vite 热更新后应用引用的是带 `?t=` 的 URL，裸路径拿到另一份模块实例，单例状态是空的。在 `performance.getEntriesByType('resource')` 里按路径找
- **采 GSAP 动画用 `gsap.ticker.add` 挂采样回调**，不要自己开 rAF（可能排在 gsap 前面，采到中间值）；gsap 实例同样从已加载资源里找 `deps/gsap.js`
- **随机扫描要专门造小数排版**（任意整数宽与 gap、`7%` / `33%` 这类 basis）：整数排版下取整类缺陷几乎看不见
- `Page.addScriptToEvaluateOnNewDocument` 执行时 `document.documentElement` 还是 null；`elementFromPoint` 对视口外的点返回 null；
  判断实际用了哪套字体用 `CSS.getPlatformFontsForNode`；测首帧闪不闪要用生产构建加 `Network.emulateNetworkConditions` 限速
- `vite preview` 的进程名是 `vite.js preview`，按端口停：`kill $(lsof -t -iTCP:<端口> -sTCP:LISTEN)`

只要 dump 一次 DOM 的探针页（比如 [basisSyntax.probe.html](../src/core/basisSyntax.probe.html)）用 `--dump-dom`，命令见 [pitfalls.md](./pitfalls.md#新增一类可输入的值之前)。
要点：加 `alarm` 防卡死；生成页面的 heredoc 加引号；断言结果数量对得上；临时 spec 用完挪出 `src/`；比对 `offset*` 留 1.5px 容差。

## 本机的环境坑（每条都踩过）

- **claude-in-chrome 的窗口会掉回 `visibilityState: hidden`**：rAF 停发、动画冻在第一帧、截图是旧帧，已两次把冻结误判成缺陷。先同步读一次 `visibilityState`
- **量静态尺寸等动画落位**。禁用过渡只用于隔离问题，正式验收保留实际动效
- **清 GSAP Flip 的内联样式要逐个属性清，别用 `style.cssText = ''`**：它会抹掉 Vue 的 `:style` 绑定，盒子退回 `flex: 0 1 auto`，量到的是被自己破坏的布局
- **本机有 HTTP 代理**，`curl http://127.0.0.1:<端口>` 会被拦成 502，探活加 `--noproxy '*'`
- **dev server 头一次用后台任务起可能被 SIGTERM 带走（exit 143）**，直接重启一次即可
- **探针里不要写依赖 DOM 更新的 `while` 循环**：Vue 更新是异步的，重查到的还是旧节点，死循环会卡死渲染进程。用固定次数循环加 `await nextTick`，或直接拼分享链接
- **页面里 `await` 长 `setTimeout` 不能跨过 `location.reload()`**，刷新和读数拆成两次调用
- **claude-in-chrome 的 `resize_window` 不可控**（请求 1100 得到 1280），压视口一律用 CDP

## 没有自动化守卫的判据

| 场景 | 验收方法 |
| --- | --- |
| 纸面与导航 | 以同平台、字体、浏览器与 DPR 对照定稿，关键轮廓偏差 ≤2 CSS px。核对桌面、手机、短屏和横屏。320 × 568 下答案可见，弹窗能滚到底且标题可见，导航键盘可达 |
| 边玩边学 | 拖 B 跨档再折返，拖到目标仍不判题。松手、错答、改选、重试和切题均用真实输入。59px 与 60px 分开判定，显示的舍入值不参与判题。取消、丢失捕获、失焦或切题不留下拖动态 |
| 自由实验 | 容器宽 244px 时读数为 55、73.3、91.7px。连续调值、增删与重排中断时核对中间帧，诊断不闪动。正常与减少动态分别验证键盘删除后焦点，达到数量边界后相邻按钮可操作 |
| 推导和案例 | 四个案例分别检查修改、还原和返回，自动最小尺寸归因正确。切换推导对象保留字母按钮焦点，完整推导按新元素展开。拒绝剪贴板权限时可手动复制 |
| 同页导航 | 同标签从 `#lesson=1&step=2` 切到 `#lesson=2&step=60`，B 从 90px 变成 80px。调档后 300ms 内后退，等写回窗口结束核对地址、题目、参数和实测。再前进、刷新、快速切题，确认旧回调没有覆盖目标 |
| 分享 | 用[旧串夹具](../src/composables/useNotebook.spec.ts)验证反向布局、非零 order、8/18 间距与 B 的理论和实测 374.7px。编辑、切换案例、刷新后核对隐藏字段。非法参数有提示，禁用存储仍可操作 |
| 安装与升级 | 隔离同源部署先打开旧版，再切换首页，保留旧指纹资源。普通刷新、旧标签页和冷开分别检查。保留旧主题偏好，检查安装标识、作用域和入口均为根路径。记录浏览器模拟与 iOS、Android 真机的差异 |

## 动效与资源

- 记录操作前、触发、转折、落位及打断的连续画面。检查时间戳，异常时刻缺帧须重采。对照动效时长、执行顺序和实际呈现，不能用终态截图替代。减少动态时不留运行中的动画。
- 生产构建计时与录屏分开。60Hz 桌面和手机分别测拖动、切题、增删和推导。新上下文禁缓存单独测四倍降速冷启动和首拖。注入已知长任务及强制布局校准探针，校准数据不计入成绩。
- 长测每轮结束等待动画稳定并统一回收。读取脱离节点后断开独立调试连接，计时窗口外停记事件。稳定节点和监听器应回到热身基线，堆前后五轮中位数增长超过 5% 或持续增长时检查持有链。
