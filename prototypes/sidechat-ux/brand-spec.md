# Brand spec — DSH side chat UX prototypes

原型沿用 DeepSeek Harness 的桌面产品语境，不另造品牌，也不绘制或仿造 DSH 鲸鱼 logo。

## 真实设计来源

- `packages/dsh-sidechat-enhancements/docs/screenshots/`：当前增强插件的真实 DSH 深色界面截图。
- `/Users/mono/code/deepseek-harness/packages/client/ui-theme/src/styles/design-platform.css`：DSH light / dark 的主题 token。
- `prototypes/worktree-manager/`：同一仓库内已确认的 DSH 原生浅色界面原型惯例（只借鉴产品语境与 token，不沿用其布局）。
- `refs/raycast-home.png`、`refs/raycast-manual.png`：Raycast 官网与手册，核验键盘优先的搜索入口与命令反馈。
- `refs/things-app.png`、`refs/things-today.png`：Things 官网与 Today 文档，核验“按注意力组织的安静列表”这一参照。

## 共同资产

- 字体：`-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`；等宽/按键提示用 `"SF Mono", "JetBrains Mono", Consolas, monospace`。没有外链字体。
- 图标：16px 网格的细线 SVG，由原型手绘；状态用圆点、图标和文字同时表达，不只依赖颜色。
- 多语言：原型界面用简体中文，按键符号沿用 macOS（⌘、⇧、↵、esc）。
- 界面不是 DSH 的真实实现，因此不承诺像素级一致；结构与 token 保持可信，让讨论聚焦在交互上。

## 三个方向的材质与色彩

### 方向 1 · 原生就地（light DSH）

| 用途 | 值 |
| --- | --- |
| 页面底色 | `#ffffff` |
| 侧栏底色 | `#f9fafb` |
| 主文字 / 次文字 | `#0f1115` / `#5c636c` |
| 细线 / 分割线 | `#eef0f3` / `#e7e9ee` |
| hover / 选中底色 | `#f5f7fa` / `#e9ecf0` |
| 主按钮 | `#0f1115` 底、白字 |
| 焦点 / 进行中 | `#2f5ac8`（DSH DeepSeek 蓝压深一档保证对比度） |
| 提醒 | `#8a540f` 字、`#fdf4e6` 底、`#d89a3d` 点 |
| 成功 | `#1a7f4b` 字、`#eaf7ef` 底 |
| 错误 | `#b42318` |

色彩依据：全部从 DSH light tokens 派生；提醒色来自 DSH amber state，提升到可读文字对比度。

### 方向 2 · 命令台（dark DSH）

| 用途 | 值 |
| --- | --- |
| 页面底色 | `#151517` |
| 抬起面板 | `#232325` / `#2c2c2e` |
| 高亮选中 | `#343438` |
| 主文字 / 次文字 / 弱文字 | `#f9fafb` / `#cfd3d6` / `#97a0a8` |
| 细线 | `rgba(255,255,255,.08)` |
| 主按钮 | `#f9fafb` 底、`#111` 字 |
| 焦点 / 进行中 | `#7aaaff`（DSH dark DeepSeek 蓝） |
| 提醒 | `#f0b45a` 点与字、`rgba(240,180,90,.12)` 底 |

色彩依据：取自 DSH `body[data-ds-dark-theme]` 的别名映射；只用 DSH 蓝和 amber 作有彩色。

### 方向 3 · 侧聊收件箱（晨间纸面）

| 用途 | 值 |
| --- | --- |
| 纸面底色 | `#f6f2ea` |
| 侧栏 | `#f0ebe1` |
| 列表卡片 | `#fffdf8` |
| 墨色主 / 次 / 弱 | `#1e1c18` / `#625c52` / `#8a8377` |
| 发丝线 | `#e4dccd` |
| 重点（苔绿） | `#2f6651`，浅底 `#e3ede7` |
| 提醒（赭石） | `#94550f`，浅底 `#fbefd9` |

色彩依据：纸面与墨色来自“可长时间停留的个人收件箱”，不是 DSH 品牌色；苔绿和赭石只出现在状态与主按钮的小面积上。此方向明确是一种视觉探索，若落地需与 DSH 主题/GitHub 设计语言再对齐。

## 可用性与素材说明

- 正文 ≥ 14px；可点行高 ≥ 44px；弹层/列表的最小点击目标 32px（另加命中区域）。
- 键盘焦点使用 2px 可见轮廓；状态有文字/形状冗余。
- 所有图标和角色画面均由 CSS / 内联 SVG 生成，无外部图片依赖。参考页截图保留在 `refs/`，仅作设计依据，不进入界面。
