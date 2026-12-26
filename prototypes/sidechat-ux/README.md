# 侧聊增强 · 交互原型

先打开 [`design-demos/thumbs.html`](design-demos/thumbs.html)，能看到六个方向的同一张对比板。上面三张各点一下，或直接打开对应的 `dir-*.html`，都可以继续点击操作。

所有界面都是纯静态、单文件 HTML；数据是指定的演示场景，不连接 DSH、不读写真实侧聊，也没有修改插件源码。

## 最新修订：轻量弹窗（按反馈收轻）

> 用户反馈：「感觉有点重了，不像弹窗上做这么大的改动」

因此方向 01 收回成真正的“小弹窗补丁”，不再把加号菜单当面板来做。见 [`design-demos/dir-1-lite.html`](design-demos/dir-1-lite.html)：

![轻量弹窗修订](shots/dir-1-lite.png)

- 只增加三个小东西：加号右上角 7px 状态点、行右侧时间、底栏“已归档 N → 恢复”。
- 去掉了搜索、分组标题、大卡片、双行摘要、额外 CTA、双栏预览。
- 弹窗实际尺寸约 **276×265**；初稿约 360×564，面积约为初稿的三分之一。
- 原来的行内重命名沿用不动；自动标题兜底、快捷键提示、设置开关也都不再塞进弹窗。

可点操作：

- 点加号开合菜单；点带琥珀色点的侧聊（“发布前检查清单”）会打开到右侧栏，同时标签栏多一个标签，加号上的点随待处理列表消失。
- 悬停任意行出现原有的重命名/归档；这里点击归档图标会真正把行移入“已归档”。重命名在修订里只弹出说明，实际行为沿用现有插件。
- 点“已归档 N”在同一张紧凑弹窗内切换；点“恢复”回到已关闭列表；点“← 已关闭侧聊”返回。
- `Esc` 关闭菜单；默认截图为展开态。

归档态：[shots/dir-1-lite-archived.png](shots/dir-1-lite-archived.png)；设计决定与验证记录：[direction-approved.md](direction-approved.md)。

## 第一轮初稿（保留作对照）

| 方向 | 可点击原型 | 核心差异 | 主要取舍 |
| --- | --- | --- | --- |
| 01 · 原生就地（**已被上方轻量修订替代**） | [`design-demos/dir-1.html`](design-demos/dir-1.html) | 继续用当前右侧栏加号，但把搜索、分组、摘要等一并塞进菜单 | 初稿偏重，不再按此实施 |
| 02 · 命令台 | [`design-demos/dir-2.html`](design-demos/dir-2.html) | 左侧栏增加全局入口，⌘⇧J 唤起搜索与双栏预览 | 搜索、键盘和跨来源最快；多了一个需要学习的增强入口 |
| 03 · 侧聊收件箱 | [`design-demos/dir-3.html`](design-demos/dir-3.html) | 新增独立“侧聊”页面，按“需要你处理 / 还在进行 / 可以继续”组织 | 回来集中处理最清楚；新增常驻页面，视觉有意跳出 DSH 原生浅色 |

![六格方向总览](shots/thumbs.png)

## 这一版想讲清的三件事

1. **后台状态要可见**：三个方向都把“1 个侧聊在等你批准”放到主入口上，不让它藏在菜单里。处理状态同时用文字、图标和颜色表达。
2. **归档要能找回**：direction 1 在加号菜单里给出“已归档 → 恢复”；direction 2 在命令台里有“已归档”筛选与“恢复侧聊”；direction 3 的归档折叠区可以展开恢复。
3. **默认标题不是死路**：三个方向都为 `Side conversation (2)` 提供“重新生成标题”，点击后变成基于首条消息的语义标题，并有成功反馈。

方向 1 还演示了“打开侧聊后标签栏出现第二个标签、右侧内容切换到它、加号上的提醒数随关闭态变化”；方向 2 演示了 ↑↓、↵、esc 的键盘路径；方向 3 演示了在侧聊收件箱里直接滑出只读预览抽屉。

## 可以点的地方

### 方向 1 · 原生就地

- 点右上角带琥珀色数字徽标的加号：开合“已关闭侧聊”。默认页面为了对比是展开的。
- 搜索按钮或 `⌘F`：在菜单内实时过滤标题/摘要；点 `×` 或清空搜索。
- 点“发布前检查清单”或“去处理”：菜单收起，右侧栏标签变多并切换内容，加号上的待处理数相应变化。
- 点“Side conversation (2)”行内的“重新生成标题”：短暂等待后标题改成“设置页提醒的触发条件”，出现 toast。
- 悬停在任意行上会出现重命名/归档图标；归档会把条目移入“已归档”。
- 点底栏“已归档 2”：查看已归档列表，点“恢复”回到“可继续”；点“← 已关闭侧聊”返回。
- 关闭加号菜单后，点底部“开始”可进入 Start 占位页。

### 方向 2 · 命令台

- 初始就是打开态。输入 `配色`、`默认标题`、`设置页` 等关键词实时过滤；点“全部 / 待处理 / 进行中 / 已归档”筛选。
- 点行选中并更新右侧预览；`↑` `↓` 在可见行之间移动，`↵` 打开当前选中的结果（焦点在搜索框里也可以直接按）；`esc` 关闭。
- 选中 `Side conversation (2)` 后，在预览下方点“重新生成标题”，标题与列表同时更新。
- 切到“已归档”，选中任一条，点“恢复侧聊”：条目进入“可继续”，归档计数减少，出现 toast。
- 关闭后，在左侧栏点“侧聊”或按 `⌘⇧J` 可重新打开。原本打开的右侧栏标签会换成你刚打开的侧聊。

### 方向 3 · 侧聊收件箱

- 在顶部筛选“全部 / 需要你 / 进行中 / 可继续 / 已归档”，或直接在右上角搜索框输入。
- 点“去处理”或任意一行：右侧滑出侧聊预览抽屉；点 ×、遮罩或按 `esc` 关闭。打开“新进展”侧聊后，再关闭时它的蓝/绿点会消失，表示已读。
- 点 `Side conversation (2)` 行内“重新生成标题”会改名并去掉“仍是默认标题”标签。
- 点底部“已归档 3”展开归档列表，点任意“恢复”让条目回到“可以继续”。
- `⌘F` 聚焦搜索；在抽屉打开时按 `⌘F` 会先关闭抽屉并聚焦搜索框。

## 截图

| 初始主屏 | 交互状态 |
| --- | --- |
| **轻量修订** [`shots/dir-1-lite.png`](shots/dir-1-lite.png) | [`shots/dir-1-lite-archived.png`](shots/dir-1-lite-archived.png) |
| [`shots/dir-1.png`](shots/dir-1.png) | [`shots/dir-1-archived.png`](shots/dir-1-archived.png)、[`shots/dir-1-search.png`](shots/dir-1-search.png) |
| [`shots/dir-2.png`](shots/dir-2.png) | [`shots/dir-2-archived.png`](shots/dir-2-archived.png)、[`shots/dir-2-rename.png`](shots/dir-2-rename.png) |
| [`shots/dir-3.png`](shots/dir-3.png) | [`shots/dir-3-reader.png`](shots/dir-3-reader.png) |

对比板：[`shots/thumbs.png`](shots/thumbs.png)

## 核查记录

- 第一轮：Chromium（agent-browser）在 1440×900 视口分别打开三个原型；逐项实际点击并读取 DOM 验证了搜索、重新生成标题、打开侧聊、筛选、归档恢复、键盘选择与抽屉关闭，`agent-browser errors` 没有记录到页面错误。
- 轻量修订：在隔离的 headless Chrome（CDP）中验证了默认 5 行、点加号开合、提醒点随待处理条目的打开/关闭变化、打开侧聊后标签栏增加与右侧内容切换、归档折叠、归档内恢复和 Esc 关闭；运行时无错误。实测弹窗 276×265。
- 在 390×844 的窄视口下检查了 `document.documentElement.scrollWidth`，三个页面均为 390，没有横向溢出；窄屏是降级体验，主要评审场景仍是桌面 1440×900。
- 运行环境没有 Python 版 Playwright/Pillow，所以 `huashu-design/scripts/design_lint.py` 的自动体检与截图校验被跳过；改由实际浏览器截图、人工看图与交互脚本验证完成。
- 初稿阶段没有写 `direction-approved.md`；用户反馈后，已把选定方向与收紧边界写入 [`direction-approved.md`](direction-approved.md)。本轮仍只改原型，不改插件源码。

## 设计依据和事实约束

- 事实、版本与边界：[`product-facts.md`](product-facts.md)
- 视觉 token、真实截图与两种外部参照：[`brand-spec.md`](brand-spec.md)
- 受众、场景、核心信息与统一输出规格：[`spec.md`](spec.md)
- 六个候选的来源逻辑与取舍：[`directions.md`](directions.md)
- 外部参考截图：[`refs/raycast-home.png`](refs/raycast-home.png)、[`refs/raycast-manual.png`](refs/raycast-manual.png)、[`refs/things-app.png`](refs/things-app.png)、[`refs/things-today.png`](refs/things-today.png)

## 生成方式

四个可点击版本（三方向初稿 + 轻量修订）与对比板都由 `design-demos/src/` 生成：

```sh
python3 prototypes/sidechat-ux/design-demos/src/build.py
python3 prototypes/sidechat-ux/design-demos/src/build_thumbs.py
```

`build.py` 把每个版本自己的 CSS、HTML 片段与 JS 内联成单个可独立打开的 HTML；轻量修订复用方向 1 的基础样式，再叠加 `dir-1-lite.css`。`build_thumbs.py` 把三张初稿主屏截图嵌入对比板。

## 当前状态与下一步

用户已经反馈初稿“有点重了，不像弹窗上做这么大的改动”。当前按 [`direction-approved.md`](direction-approved.md) 冻结为方向 01 的轻量修订，`dir-2`、`dir-3` 和初稿 `dir-1` 仅保留作对照，不再继续加码。下一步若继续推进：

1. 在这版轻量修订上确认是否还要继续减（例如先只做加号状态点，不做归档视图）。
2. 再决定是否把它落成插件内的小切片；届时才改真实源码，并另行核对 0.4 兼容性、主题 token 与无障碍细节。
