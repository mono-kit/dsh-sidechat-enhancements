# 侧聊增强

[English](README.md) · **中文**

**让 DSH 侧聊有名字，也让安装和日常使用更省心。**

侧聊增强是 DSH 官方实验插件 **Side chat**（`@deepseek-ai/dsh-client-ui-sidechat`）的伴生增强包。Start 页入口、文字选区操作、快捷键、`/side` 命令，以及 fork、右侧栏标签和对话列表，仍由官方插件提供。

- **[首条消息之后，它有了名字](#首条消息之后它有了名字)**：常用的 title provider 终于可以为其命名。
- **[官方插件：安装与版本要求](#官方插件安装与版本要求)**：提供一次提示、一套随状态变化的安装引导与一块版本面板。
- **[加号里的已关闭侧聊菜单](#加号里的已关闭侧聊菜单)**：右侧栏加号就地列出已关闭且未归档的侧聊，支持重新打开、行内重命名与归档。
- **[会话状态：运行、未读与待交互](#会话状态运行未读与待交互)**：侧聊的运行、未读回复和等待处理状态会汇总到主会话行、侧聊标签和右侧栏加号。
- **[细处见功夫](#细处见功夫)**：标签更宽；macOS Web 端的快捷键也不再被 Chrome 截获。

本包是增强层，并非 fork；官方插件仍须在同一个 DSH profile 中安装并启用。

本 bundle 的 0.3.1 版本线基于 DSH 0.3.0-rc.2，不声明 `engines.dsh` 或 DSH peer dependency 范围。启动时，Host 和 Client 入口分别探测各个内部功能所需的 API。自动标题、官方 Side chat 安装引导、已关闭侧聊加号菜单、会话状态指示和 Web macOS 快捷键迁移各自在独立的 Cordis 注入作用域中运行；某个服务、方法或私有结构不可用时，只跳过该功能本身。右侧栏标签的 DOM 锚点不存在时，宽度样式表自然失效，不影响其他功能。

## 安装

将本包安装到 DSH profile。安装已发布的 npm 包：

```sh
dsh plugin --profile web add @monozx/dsh-sidechat-enhancements
```

若本地已有仓库副本，可在仓库根目录执行：

```sh
dsh plugin --profile web add ./packages/dsh-sidechat-enhancements
```

若不想先克隆仓库，也可直接从 GitHub 安装；请把 Git spec 指向本包在 monorepo 中的子目录，并锁定一个 commit：

```sh
dsh plugin --profile web add "github:mono-kit/dsh-enhancements#<commit>&path:packages/dsh-sidechat-enhancements"
```

也可在 Web 界面中打开 **Plugins → Add plugin**，填入包名、本地路径或公开的 Git 地址。`web` 为 Web profile 的名称；若使用其他 profile，请替换为该 profile 的名称。本地路径应指向包的根目录，即 `package.json` 所在目录。仓库已包含构建好的 `lib/` 目录，因此通过 Git 安装无需额外构建。

本包不会一并安装官方 **Side chat** 插件。重新加载后，本包会检查官方插件的状态。若插件缺失、被停用或低于最低要求，将显示与状态对应的安装引导。也可在 **Plugins** 中直接安装或启用该插件。请确认 **侧聊增强** 与 **Side chat** 均已启用。

## 功能

以下截图均来自全新的 DSH profile，使用英文界面与示例数据。

0.3.0-rc.2 的官方 Side chat 会在来源会话的 Session panel 中列出未归档的已用侧聊。本包保留了更快捷的就地入口：点击右侧栏加号，在锚定弹层中打开这些已关闭且未归档的侧聊，无需离开当前右侧栏上下文即可重新打开、行内重命名与归档。

### 首条消息之后，它有了名字

侧聊创建时只有一个本地化的默认标题，例如 `Side conversation (1)`。该标题的来源为 user，会被固定，常规的 title provider 因此无法为其命名。侧聊收到首条含文字的用户消息后，Host 会等这一轮的 `request/header` 落盘，再请求 `sessionTitle` 刷新一次；这样标题调用使用的是侧聊本轮的模型路由，而不是继承日志里上一条路由。成功后不再处理该会话。若 provider 调用失败，下一条文字用户消息对应的 `request/header` 会再次触发尝试，总共最多 3 次（首次尝试加两次重试）。

由主会话 fork 得到的侧聊会继承其一段 seed 日志。刷新标题时，本包仅读取 `session.inheritedEventCount` 之后的消息，因此标题只依据侧聊自身的首条消息，不会纳入主会话的内容。若使用的是 all-prompts provider，标题成功生成后还会被固定，以免后续消息再次将继承的对话历史纳入标题。只有能确认 `SessionTitleService` 中确实注册了 provider 时才会执行这个过滤后的刷新；若本包依赖的 provider 注册结构已不存在或不可识别，则记录警告并跳过自动命名，绝不退回未过滤的 provider 刷新。若确认当前没有注册 provider，本包不会调用公开的 `sessionTitle.refresh()`：该路径的 fallback 依据整段日志的首条用户消息，对 seeded 侧聊会取自继承的主会话；因此本包保留官方默认标题，并等待之后的文字用户消息与对应 `request/header` 再检查。`dsh-base` 默认附带 first-prompt title provider，无 provider 的 DSH 组合并不常见。

匹配规则会识别官方插件各语言的默认标题及其编号形式，也兼容旧版的 `Side chat` / `Side chat N`。title provider 或 fallback 生成的标题、以及用户手动改成其他文字的标题不受影响；但当前 DSH 的标题快照没有单独的「官方默认」标记，若用户把标题手动改成与官方默认格式完全相同的文字，仍会被当作默认标题。

![DSH 窗口：发出首条消息后，侧聊标签显示 Watering plan](docs/screenshots/sidechat-auto-title.png)

*发出首条消息后，选中的侧聊标签标题为 `Watering plan`。title provider 无法看到上方继承的历史。*

### 官方插件：安装与版本要求

本包在 **Plugins** 中的页面包含一块 **官方 Side chat 插件** 面板。面板会列出 Catalog 目标版本、最低支持版本、已安装版本与当前状态，并根据状态给出对应操作：安装目标版本、启用、将低于最低要求的版本更新，或重新激活。另有 **重新检测** 按钮，无论成功或失败均有反馈。该面板通过 `pluginManager.listBundles()` 读取官方包，在 `plugin-manager/changed` 与 `connection/reset` 之后刷新，不进行定时轮询。

同一页面还包含本包的 **DSH 兼容性与更新** 区块，显示当前 DSH 版本、声明支持范围与验证基线、启动兼容性结果及不可用功能，并检测 `support.json` 声明支持当前 DSH 的最新 npm 发布。**检测兼容版本** 与通知使用同一套发布检测逻辑；找到匹配版本后会提供行内更新操作，并通过 Plugin Manager 展示进度、需要重启和失败反馈。

状态包括未安装、已安装版本低于最低要求、已安装但未启用、已启用但尚未激活、运行中，以及 Catalog 目标版本低于最低要求。已安装版本只要达到最低要求就受支持，即使与 Catalog 目标版本不同；比目标更新的已安装版本绝不会被降级。需要处理时，每个浏览器会话对每类问题仅在页面顶部提醒一次，文案与操作均与当前状态相符；点击即可打开安装引导。安装引导可随时从 Plugins 面板重新打开；需要处理时，右侧栏 Start 页还会出现 **Side chat 安装引导** 卡片。若无法自动安装，引导会提供 **Plugins** 中官方插件的入口及手动步骤。安装进度与失败信息通过本包的统一通知浮层提示。

![DSH 窗口：顶部一次性提示需要官方 Side chat 插件](docs/screenshots/sidechat-install-prompt.png)

*官方插件未安装时，窗口顶部会出现一次性提醒。*

![DSH 窗口：官方 Side chat 插件安装引导，显示当前状态与安装操作](docs/screenshots/sidechat-install-guide.png)

*从 **Open installation guide** 打开的安装引导，包含当前状态以及此时应执行的操作。*

### 会话状态：运行、未读与待交互

状态读取官方 Session 状态服务（DSH 0.3 为 `uiSession.sessionStatus`，0.4 为 `uiSession:sessionStatus`）；活动功能会等待任一服务名出现，并且只启动一个共享作用域。本包不维护另一份未读数据库：

- **左侧会话栏**：每行只画一个 leading 状态点，汇总该会话自身与未归档侧聊的活动。加载中优先级最高，会替代未读点；其次未读失败为红点、未读回复为绿点。同一行不会同时出现加载指示和未读点。待交互（无论来自会话自身还是侧聊）在左侧不再显示黄点，而是在标题右侧立即显示一个紧凑的 Codex 风格提示（`等待审批`、`计划待审` 或 `等待回答`）。正在等待用户处理的会话本身不贡献加载点，即使 DSH 0.3 仍将它的 `running` 标记保持为 true。当官方行已经画了自己的主状态点且与汇总状态不同，本包在 leading 状态位就地替换它，不再另加 trailing 点。已归档的侧聊不计入。
- **侧聊标签**：本包在 `sidebar.right.pane.tab.title` keyed slot 中以更低优先级同时覆盖包名 key（`@deepseek-ai/dsh-client-ui-sidechat`，0.3.0-rc.3 及更新版本使用）与旧的 `sidechat` key，保留官方的警告和进行中图标，并补上未读成功回复的绿色圆点与未读失败的红色圆点。
- **右侧栏加号**：每个来源会话的加号根据“已关闭且未归档”的侧聊聚合状态显示右上角小点：等待处理为黄色、运行中为旋转圈、未读成为绿色、未读失败为红色。状态同时写入 `data-sidechat-activity` 和按钮的 `aria-description`。加号没有公开徽标插槽，因此这一处只覆盖 rc.2 的 `[data-dockkit-add-tab]` 控件。
- **何时算已读**：只有当侧聊标签属于当前主会话、在可见的右侧栏窗格中处于选中状态、页面可见且窗口有焦点时，才调用 rc.2 的 `uiSession.sessionStatus.mark(sessionId, false)` 确认已读；确认失败会在标签仍可见时按退避重试。被用户正看着的标签不会闪出绿点；离开后才完成但未查看的回复保持官方 `completionUnread`，所以标签、会话栏汇总和加号使用同一份 Host 确认的阅读状态。
- **遗留提醒基线**：官方 DSH 从不因阅读右侧栏侧聊标签而确认侧聊完成。因此本包启动时会把已经存在的侧聊 `completionUnread` 记录视为此前已看过的遗留提醒并隐藏，直到该记录被清除或该侧聊开始新一轮。基线会等待阅读基线与会话列表都就绪，并同时根据 `origin: 'side'` 元数据与 closed-history projection 识别侧聊，避免异步加载的 projection 让旧提醒重新出现。基线之后观察到的完成，以及新一轮之后的完成，仍正常提示。这样之前已关闭、已看过的侧聊不会突然冒绿点。

右侧栏的侧聊标签与加号仍保留黄色待交互标记；左侧会话栏改为上述标题旁的提示，不再使用黄点。

### 细处见功夫

两处细微的改动，日常使用中颇为顺手。

#### macOS Web：不被 Chrome 截获的快捷键

Chrome 会先于页面截获官方默认的 `Option+Command+S`，页面无法收到 `keydown`。因此，在 macOS 的 Web 端，本包会在运行时调用 DSH 公开的 `shortcuts.edit` API，将 `sidechat.new` 的快捷键改为 `Command+Shift+;`。DSH Web 不支持单修饰键的 `Command+;`，因此需要加上 Shift。改动写入 DSH 的快捷键偏好后，设置页与 Start 页的 **Side conversation** 卡片均会显示新的按键组合。仅在命令仍使用未修改的默认值且新组合未被占用时，才会执行这项调整；用户自行选择或覆盖过的快捷键不受影响。

#### 加宽标签，让标题更易读

右侧栏标签的最小宽度为 `136px`，除图标和关闭按钮外，可容纳侧聊标题与两位数编号。

### 加号里的已关闭侧聊菜单

DSH 0.3.0-rc.2 没有公开的 `sidebar.right.tab.add.actions` 插槽或 `renderAddTab` 钩子，右侧栏加号直接打开 Start 页。本增强保留了加号快捷切换：当前来源会话存在已关闭且未归档的侧聊时，点击加号会就地弹出这些侧聊的菜单，而不是打开 Start 页。点击行会在当前会话重新打开该侧聊；行操作可以行内重命名，或通过官方 Side chat 动作归档。已经打开的、已归档的或不存在的侧聊会被忽略，列表按最近更新时间排序，并使用与侧聊行一致的警告/进行中/空闲状态图标。菜单底部固定保留本地化的 **开始**（Start）操作，点击会在捕获到的窗格中打开官方 Start 引导页；如果该窗格已经打开 Start，则菜单不再重复显示这个底部操作，但只要还有已关闭侧聊可列，加号入口本身仍然保持可见。当窗格已经打开 Start 且只剩一个已关闭侧聊时，直接左键点击加号会立即重新打开该侧聊，不再弹出只有一行的菜单；Shift+左键或右键仍会打开管理菜单，用于重命名和归档。

没有已关闭侧聊时不会消费这次点击，官方 Start 页仍会正常打开。菜单通过 `shell.overlay` 渲染，使用公开的 `sessions`、`workspaces`、`sidebarRight` 与 `remote.session` 服务形状，不依赖加号插槽。

## 依赖与兼容性

- 官方 `@deepseek-ai/dsh-client-ui-sidechat` 插件必须在同一 profile 中安装并启用。本包未将其写入 `dsh.client.inject`，而是在运行时识别 `remote.sidechat` 命名空间；官方插件缺失时，本包仍会加载并提供安装引导。
- 本 bundle 不声明 `engines.dsh`，也不声明 DSH peer dependency 范围。Host 和 Client 入口把每个内部功能放在各自的注入作用域中，启动时探测该功能的 API 表面。
- 某个功能因缺少服务而等待、接口形状不受支持或正在使用 fallback 时，本 bundle 会在启动稳定后显示一条可关闭的提示。状态记录来自共享的 `@monozx/dsh-compat` 状态 store；安装反馈、compat 与 DSH 版本检查这些提示统一由 `@monozx/dsh-notices` 的 NoticeCenter 管理，并渲染在同一个浮层栈中；文案由本包自己维护。
- 本包还会从 Client modules manifest 读取当前 DSH 发布版本；若 Host 没有提供版本标识则不显示版本提示。当前版本超出 [`support.json`](support.json) 中 `dsh.supportedRange` 时，启动稳定后会显示一条可关闭的版本提示。这只是建议性提示，不阻止功能挂载，compat 探测也不会比较 DSH 版本号。
  提示通过独立的 `@monozx/dsh-release` 检测可用版本，不依赖 DSH 的 Plugin Manager。该库读取 npm packument 以及每个候选版本自己的 `support.json`，返回最新的、未废弃且 `dsh.supportedRange` 接受当前 DSH 版本的 bundle；只要范围匹配，预发布版本也会参与选择。DSH 的 Plugin Manager 只用于确认当前安装是否可通过 registry 更新，并在可以更新时执行选中的版本；安装进度、需要重启及失败重试都复用同一条提示。由于 DSH 的 HMR 会先卸载旧 bundle 再加载新版本，点击更新前会在 `sessionStorage` 写入一条带短 TTL 的一次性回执，并以 `globalThis` 作为内存兜底；新版本启动后消费回执并显示更新成功，若旧版本被回滚则显示失败，并由版本警告重新提供重试操作。npm `dist-tags` 仍是发布元数据，但不再决定兼容性。`file:`、`link:` 本地安装和 Git 安装不能通过这条路径自动更新，仍只显示没有安装操作的警告。
  点击**关闭**会把这次确认写入当前浏览器的 `localStorage`，键为 `sidechat-enhancements:dsh-warning-dismissal`，记录被警告的 DSH 版本与本包版本。两者都匹配时，刷新页面后警告保持隐藏；任一版本变化，或在页面内执行 enable、disable、卸载、更新导致 Client bundle 被销毁时，提示会重新出现。即使警告已关闭，启动时仍会在后台检查是否有兼容当前 DSH 的新版本；一旦找到，该次刷新会重新显示带更新操作的警告。当前插件已经支持所运行的 DSH（例如已更新到兼容版本）时，不再发起更新检测。该状态按浏览器 origin 隔离，其他浏览器或 DSH host 不共享。
- 0.3.0-rc.2 的官方 Side chat 在来源会话的 Session panel 中以 **Side conversations** 活动区列出未归档的已用侧聊。本包仍保留自己的右侧栏加号菜单作为就地体验增强；它不依赖加号插槽，而是通过浮层菜单接到加号控件。详见[上游缺口台账](upstream-ledger/sidechat-closed-history-menu.yaml)。
- 官方 Side chat 包并非本包的 npm 依赖。运行时通过 `pluginManager.listBundles()` 读取：`version` 为已安装版本，`installTarget.version` 是仅在需要安装或更新时使用的 Catalog 目标版本。本包要求的最低版本见 [`support.json`](support.json) 中 `requiredPlugins["@deepseek-ai/dsh-client-ui-sidechat"].minimumVersion`，安装流程与状态面板将它作为下限校验，而不是要求精确匹配。
- [`types.config.json`](types.config.json) 锁定的是生成本包 `types/` 所用的官方包与版本。每个插件包各自拥有一份配置，以便未来不同插件跟进不同的 DSH 版本线；共享的生成器位于 [`tools/dsh-typegen`](../../tools/dsh-typegen/README.md)。它仅为构建期的类型来源，不决定 profile 实际加载哪一份官方插件。

## 开发

需要 Node.js 与 pnpm。以下命令在仓库根目录运行，作用于 workspace 中的各个包；只针对本包时可以在前面加上 `pnpm --filter @monozx/dsh-sidechat-enhancements`。首次运行类型生成器时会按 `types.lock.json` 联网安装固定的官方类型依赖图。
自动标题与 DSH 标题服务的时序、状态机及约束见[自动标题实现说明](docs/auto-title-architecture.md)。

| 命令 | 作用 |
| --- | --- |
| `pnpm install` | 安装依赖。 |
| `pnpm run build` | 生成类型，再构建 `lib/index.js` 与 `lib/client.js`。 |
| `pnpm run typecheck` | 生成类型、写入 CSS shim，再用 tsc 检查 Client、测试与 Host。 |
| `pnpm test` | 运行本包的完整能力测试套件（vitest，不允许空套件通过）。 |
| `pnpm run watch` | 监听改动，仅重建 `lib/client.js`。 |
| `pnpm run gen:types` | 按 `types.config.json` 并使用提交的 `types.lock.json` 通过 `npm ci` 重新生成 `types/`。 |
| `pnpm run gen:types:lock` | 从 registry 重新解析上游版本，更新 `types.lock.json`，再重新生成 `types/`。 |
| `pnpm run check:types` | 在临时目录按 lockfile 安装并重新生成类型，再与 `types/` 比较。 |
| `pnpm run check:upstream` | 校验[上游缺口台账](../../upstream-ledger/README.md)；目标包版本变化后条目未复核时会失败。 |

`lib/` 随仓库提交，以便直接安装。修改 `src/` 后请运行 `pnpm run build`，再按需刷新 DSH 页面或重启 profile。Host 端只有 `build` 会重新构建，`watch` 仅负责 Client 端。

### 手动测试 DSH 版本提示的关闭状态

`pnpm run watch` 构建的 Client 带有仅开发环境可用的控制台入口 `globalThis.__dshSidechatDev`。一次性开发构建可运行 `DSH_SIDECHAT_DEV=1 pnpm --filter @monozx/dsh-sidechat-enhancements run build`；不设置该变量的 `pnpm run build` 是生产构建，不会暴露这个入口。

```js
__dshSidechatDev.getWarningDismissal() // 当前记录（含两个版本）
__dshSidechatDev.clearWarningDismissal() // 清空记录，然后刷新页面
location.reload()
```

不使用调试入口时，也可以在浏览器的存储面板中删除 `sidechat-enhancements:dsh-warning-dismissal` 这个 key 并刷新。手动验证时，先关闭警告并刷新一次，确认提示不再出现；再把记录里的 `dshVersion`（或 `pluginVersion`）改成另一个值后刷新，确认提示重新出现。在 Plugins 中停用再启用本 bundle，也应当通过卸载清理使记录失效并重新提示。

### 发布本包

发布使用 monorepo 根目录的统一命令；changelog、tag 和 Trusted Publisher 的细节见[工作区发布指南](../../docs/releasing.md)。在干净且与 `origin/main` 同步的 `main` 上运行：

```sh
pnpm release dsh-sidechat-enhancements patch   # 或 minor / major / 精确 x.y.z；加 --dry-run 只预览
```

命令会更新 `package.json` 和 `CHANGELOG.md`，跑发布检查和构建，提交本包改动，创建带注释的包级 tag `dsh-sidechat-enhancements@<version>`，并把 `main` 和 tag 原子推送。第一次使用新格式时只会把旧的 `v0.3.x` 侧聊 tag 当作迁移基线；之后所有新发布都使用包级 tag 格式。

推送的 tag 会触发 [`.github/workflows/release.yml`](../../.github/workflows/release.yml)：发布该包版本，设置 DSH 版本线 dist-tag，做干净 registry 安装校验，并用生成的 changelog 段落创建或更新 GitHub Release。

### 目录

```
src/index.ts              Host 端入口
src/auto-title/           Host 端自动标题：默认标题匹配、provider 探测、边界过滤刷新与重试
src/client/               Client 端：入口、本地化、快捷键迁移
src/client/sidechat/      已关闭侧聊加号菜单、弹层适配与标签宽度样式
src/client/popup-menu/    行内可编辑的通用弹出菜单行列表
src/client/install-guide/ 安装引导、Plugins 面板与引导入口卡片
src/client/notices/       sidechat 通知中心绑定，以及共享策略/UI 的适配层
tests/                    vitest 用例与浏览器 primitives stub
locale/                   Plugin Manager 元数据、UI 文案与通知，每种语言一份 JSON
lib/                      构建产物，随仓库提交
types/                    生成的声明（gitignore）
scripts/                  CSS Module shim
../../libs/dsh-notices/     共享通知管理器、警告/更新策略与 UI 组件
../../libs/dsh-release/     共享 DSH/npm 发布检测、自更新与更新回执
../../libs/dsh-compat/      共享运行时兼容检查与 wrapper 生成构建辅助
../../tools/dsh-typegen/    共享 TypeScript 类型生成器（构建产物在 lib/）
```

Host 端的配置项为 `@monozx/dsh-sidechat-enhancements`，Client bundle 的入口为 `./client`。`lib/client.js` 使用 DSH 的 closure-factory 格式（`window.__ModuleLoader__.load({ id, factory, meta })`）：`react`、`react-dom` 与 `@deepseek-ai/dsh-client-ui-primitives/client` 由浏览器模块表解析，其余 Client 代码连同 CSS Modules 一并打包。Host 端为普通的 ESM 模块。

Host 端自动标题功能独立封装于 `src/auto-title/`；`src/index.ts` 在独立的 `ctx.inject(['sessionTitle'], ...)` 作用域里探测服务形状，再通过 `applySideChatAutoTitle(ctx)` 挂载它。安装引导和快捷键迁移在 Client 入口中也各有自己的注入作用域；安装引导封装于 `src/client/install-guide/`，仅通过 `startInstallGuideFeature(ctx, t)` 入口接入。

### 构建与类型生成

- `pnpm run gen:types` 调用共享工具 [`@monozx/dsh-typegen`](../../tools/dsh-typegen/README.md) 的 `dsh-typegen --package .`。该工具在 `src/` 中用 TypeScript 开发，`bin` 运行构建后的 `lib/` 产物。它读取本包自己的 `types.config.json` 与提交的 `types.lock.json`，在 `.cache/types-work` 临时工程中通过 `npm ci` 安装锁定的完整依赖图，将声明闭包复制到 `types/node_modules/`，然后写出 `types/index.d.ts` 入口声明与 `types/versions.json` 解析清单。`types/` 与 `.cache/` 均已列入 `.gitignore`；其他包可以保留自己的配置、版本 pin 和 lockfile。lockfile 缺失或与配置不一致时，普通生成会失败，不会静默解析新的传递依赖。只有在有意修改 `types.config.json` 后才运行 `pnpm run gen:types:lock`，并把更新后的 `types.lock.json` 与 pin 改动一起审查、提交。
- 生成的 `types/` 还用于检查本包使用的每一处官方接口。`tests/stubs/primitives-client.ts` 在 Node 测试中替代浏览器提供的 Primitives 模块。`src/client/locales.ts` 与全部 CSS Modules 都会进入 Client 构建；CSS Modules 插件（`tsdown.css-modules.ts`）生成带哈希的类名，以及 renderer 安装样式表所需的元数据。

### 适配新的 DSH / Side chat 版本

0. 运行 `pnpm run check:upstream`。它会列出 `verified` 与本包 `types.config.json` 当前版本不一致的条目；逐条按 `probe` 复核：缺口仍在就更新 `verified`；官方已有能力但没有达到 `ux.retireBar` 就保留，并填写 `officialCoverage`、`ux.officialShortfall`、`keepReason` 和 `recheckWhen`，不能因为功能等价就退役；只有在按 `ux.retireBar` 实测确认官方体验同等或更好，才删掉实现与 `tests` 中列出的专用测试、把 `tests` 改为 `[]`，并填写 `retiredIn` 与 `retirement`（`upstream-experience-parity` 必须附 `parityEvidence`）。详见[上游缺口台账](../../upstream-ledger/README.md)与[测试策略](../../docs/testing.md)。
1. 更新 [`support.json`](support.json) 中的 `dsh.baseline` 与 `dsh.supportedRange` 至新的 DSH 版本线，并将 `types.config.json` 中的包版本更新至同一发布（`@deepseek-ai/dsh-*` 包通常与 DSH 同版本，`@deepseek-ai/cordis` 则按自己的版本线）；同时更新 `package.json` 中对应的 devDependency（例如 `@deepseek-ai/dsh-client-ui-primitives`）。
2. 将 [`support.json`](support.json) 中 `requiredPlugins["@deepseek-ai/dsh-client-ui-sidechat"].minimumVersion` 改为本构建支持的最低官方 Side chat 版本。
3. 修改 pin 后运行 `pnpm run gen:types:lock`，使配套的上游依赖图与 `types.lock.json` 一起刷新；再运行 `pnpm run typecheck`、`pnpm test`，处理由此产生的类型与测试 mock 问题，最后运行 `pnpm run build`。
4. 发布后，在仓库根目录运行 `pnpm run release:tag:sidechat`。脚本会读取包版本与 `support.json` 中的 `dsh.baseline`，再为该 DSH 版本线运行 `npm dist-tag add @monozx/dsh-sidechat-enhancements@<version> dsh-<major>.<minor>`。使用 `-- --dry-run` 只打印 npm 命令，不修改 registry。如果同一发布版本之后在 `dsh.supportedRange` 接受的另一条 DSH 主/次版本线上验证通过，可用 `pnpm run release:tag:sidechat -- --line <major.minor>` 补上那条线；`--line` 可以重复传入以标记多条版本线。在包目录内运行 `pnpm run release:tag` 会执行同一个脚本。DSH 版本不受支持时的警告直接检查每个版本的 `support.json`，不再依据这些 tag 选择兼容版本；这些 tag 仍作为发布元数据保留，供需要选择 DSH 版本线的工具和消费者使用。

0.3.1 版本线不要添加 `engines.dsh` 或 DSH peer dependency 范围：兼容性由各功能的运行时探测决定。[`support.json`](support.json) 保存本包的运行时策略：`requiredPlugins["@deepseek-ai/dsh-client-ui-sidechat"].minimumVersion` 是对官方 Side chat 包的最低要求（官方包在运行时检测，不列入 `dsh.client.inject`）；`dsh.baseline` 记录本构建验证时的 DSH 版本，`dsh.supportedRange` 同时控制建议性的版本提示以及适合添加发布 tag 的 DSH 版本线。

### 多语言

- `locale/<language>.json` 是每种语言全部文案的唯一存放位置：`meta.title` 与 `meta.description` 提供 Plugin Manager 元数据，`messages` 保存主要 Client UI 文案，`notices` 保存 bundle 通知与自更新反馈。本包随附 `en`、`zh`、`ja`、`es`、`fr`、`de`、`ru`、`pt` 八种语言。
- `src/client/locales.ts` 只保留 `Dictionary` 接口，并把导入的语言 JSON 映射为 `dictionaries` 与 `noticeDictionaries` 导出，不再包含翻译文本。`dictionaries` 通过 `ctx.locale.register(NS, locale, dictionary)` 注册 `messages`；每种语言均有完整译文，不使用英文占位。
- 修改文案时编辑各语言的 JSON；新增语言时添加一份包含 `meta`、`messages`、`notices` 的 `locale/<language>.json`，随后运行 `pnpm test` 与 `pnpm run typecheck`。`tests/locales.spec.ts` 会检查各语言的键集合是否一致且非空、是否仅为英文别名，并确认语言 JSON 同时提供 Plugin Manager 元数据与两份 Client 字典。

### 测试

vitest 测试覆盖 Host 端标题监听、失败重试、provider 结构保护及 fork 边界过滤、Client 端装配、NoticeCenter 与通知来源、语言字典与 Plugin Manager 元数据、官方插件的单飞安装/版本/更新逻辑（含更新失败步骤）、已关闭侧聊加号触发/浮层/重命名/归档、快捷键迁移以及标签宽度覆盖。每个 active 上游台账条目都在 `tests` 中列出自己的专用测试。运行 `pnpm test` 即可。`vitest.config.ts` 将浏览器 Primitives 模块指向本地 stub，因此测试可直接在 Node 环境中运行。`.github/workflows/ci.yml` 会在 push 与 pull request 时运行 typecheck、测试和构建，并确认提交的 `lib/` 与源码一致。

## 许可

MIT © mono-kit contributors。详见 [LICENSE](LICENSE)。
