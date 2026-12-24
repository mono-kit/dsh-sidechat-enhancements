# 侧聊增强

[English](README.md) · **中文**

**让 DSH 侧聊有名字、有归处，也多一点从容。**

侧聊增强是 DSH 官方实验插件 **Side chat**（`@deepseek-ai/dsh-client-ui-sidechat`）的伴生增强包。Start 页入口、文字选区操作、快捷键、`/side` 命令，以及 fork、右侧栏标签和对话列表，仍由官方插件提供。

- **[首条消息之后，它有了名字](#首条消息之后它有了名字)**：常用的 title provider 终于可以为其命名。
- **[已关闭的侧聊，仍可寻回](#已关闭的侧聊仍可寻回)**：右侧栏的加号菜单会列出这些侧聊，重新打开、重命名与归档均可在原处完成。
- **[官方插件：从安装到配对](#官方插件从安装到配对)**：提供一次提示、一套随状态变化的安装引导与一块版本面板。
- **[细处见功夫](#细处见功夫)**：标签更宽；macOS Web 端的快捷键也不再被 Chrome 截获。

本包是增强层，并非 fork；官方插件仍须在同一个 DSH profile 中安装并启用。

## 安装

将本包安装到 DSH profile。安装已发布的 npm 包：

```sh
dsh plugin --profile web add @monozx/dsh-sidechat-enhancements
```

若本地已有仓库副本，可在仓库根目录执行：

```sh
dsh plugin --profile web add ./packages/sidechat-enhancements
```

若不想先克隆仓库，也可直接从 GitHub 安装；请把 Git spec 指向本包在 monorepo 中的子目录，并锁定一个 commit：

```sh
dsh plugin --profile web add "github:mono-kit/dsh-sidechat-enhancements#<commit>&path:packages/sidechat-enhancements"
```

也可在 Web 界面中打开 **Plugins → Add plugin**，填入包名、本地路径或公开的 Git 地址。`web` 为 Web profile 的名称；若使用其他 profile，请替换为该 profile 的名称。本地路径应指向包的根目录，即 `package.json` 所在目录。仓库已包含构建好的 `lib/` 目录，因此通过 Git 安装无需额外构建。

本包不会一并安装官方 **Side chat** 插件。重新加载后，本包会检查官方插件的状态。若插件缺失、被停用或版本不符，将显示与状态对应的安装引导。也可在 **Plugins** 中直接安装或启用该插件。请确认 **侧聊增强** 与 **Side chat** 均已启用。

## 功能

以下截图均来自全新的 DSH profile，使用英文界面与示例数据。

### 首条消息之后，它有了名字

侧聊创建时只有一个本地化的默认标题，例如 `Side conversation (1)`。该标题的来源为 user，会被固定，常规的 title provider 因此无法为其命名。侧聊收到首条含文字的用户消息后，Host 会等这一轮的 `request/header` 落盘，再请求 `sessionTitle` 刷新一次；这样标题调用使用的是侧聊本轮的模型路由，而不是继承日志里上一条路由。成功后不再处理该会话。若 provider 调用失败，下一条文字用户消息对应的 `request/header` 会再次触发尝试，总共最多 3 次（首次尝试加两次重试）。

由主会话 fork 得到的侧聊会继承其一段 seed 日志。刷新标题时，本包仅读取 `session.inheritedEventCount` 之后的消息，因此标题只依据侧聊自身的首条消息，不会纳入主会话的内容。若使用的是 all-prompts provider，标题成功生成后还会被固定，以免后续消息再次将继承的对话历史纳入标题。只有能确认 `SessionTitleService` 中确实注册了 provider 时才会执行这个过滤后的刷新；若本包依赖的 provider 注册结构已不存在或不可识别，则记录警告并跳过自动命名，绝不退回未过滤的 provider 刷新。若确认当前没有注册 provider，本包不会调用公开的 `sessionTitle.refresh()`：该路径的 fallback 依据整段日志的首条用户消息，对 seeded 侧聊会取自继承的主会话；因此本包保留官方默认标题，并等待之后的文字用户消息与对应 `request/header` 再检查。`dsh-base` 默认附带 first-prompt title provider，无 provider 的 DSH 组合并不常见。

匹配规则会识别官方插件各语言的默认标题及其编号形式，也兼容旧版的 `Side chat` / `Side chat N`。title provider 或 fallback 生成的标题、以及用户手动改成其他文字的标题不受影响；但当前 DSH 的标题快照没有单独的「官方默认」标记，若用户把标题手动改成与官方默认格式完全相同的文字，仍会被当作默认标题。

![DSH 窗口：发出首条消息后，侧聊标签显示 Watering plan](docs/screenshots/sidechat-auto-title.png)

*发出首条消息后，选中的侧聊标签标题为 `Watering plan`。title provider 无法看到上方继承的历史。*

### 已关闭的侧聊，仍可寻回

关闭侧聊标签并不意味着侧聊就此消失。若当前主会话存在已关闭且未归档的侧聊，右侧栏的加号将打开菜单：按最近更新时间排序，一屏显示五行，其余可滚动查看；每行沿用标签上的对话图标与运行、等待状态。点击某一行，即可在当前窗格中重新打开对应侧聊。

悬停或用键盘聚焦一行时，行末会显示重命名与归档按钮。重命名在原位进行，行高与文字起点保持不变：按 Enter 或点击保存图标即可提交，按 Escape 或点击取消图标即可还原；修改后失焦同样会保存。保存失败时，编辑框会重新打开并显示错误，同时恢复旧标题。提交后先显示新标题，待会话摘要刷新后再以实际数据为准，旧标题不会闪回。归档沿用官方归档操作：若侧聊仍在运行，会先确认是否停止；归档后可撤销；归档完成后菜单保持打开，便于继续处理下一条。方向键仅在侧聊行之间移动，Tab 则在行内操作与其他菜单控件之间切换，不会误打开侧聊行。重命名通过与官方重命名对话框相同的 Host `session/rename` Remote 提交。

列表为滚动条预留了固定空间，仅当上方或下方仍有更多行时，边缘才渐隐。菜单宽度为 `236px`，Start 页入口固定在底部；若当前窗格已有 Start 标签，该入口将不再显示。若没有可列出的侧聊，加号仍按原有行为直接打开 Start 页；若此时当前窗格已有 Start 标签，则加号会隐藏。

![DSH 窗口：已关闭侧聊的加号菜单，Compost plan 一行处于悬停状态](docs/screenshots/sidechat-add-tab-menu.png)

*一屏显示五行，其余可滚动查看。悬停某行时，行末会显示重命名与归档。*

![DSH 窗口：Compost plan 处于行内重命名输入状态](docs/screenshots/sidechat-inline-rename.png)

*重命名在原位进行：行高与文字起点保持不变，原行内操作按钮替换为保存与取消。*

### 官方插件：从安装到配对

本包在 **Plugins** 中的页面包含一块 **官方 Side chat 插件** 面板。面板会列出与当前 DSH 配对的版本、最低支持版本、已安装版本与当前状态，并根据状态给出对应操作：安装对应版本、启用、更新或重新激活。另有 **重新检测** 按钮，无论成功或失败均有反馈。该面板通过 `pluginManager.listBundles()` 读取官方包，在 `plugin-manager/changed` 与 `connection/reset` 之后刷新，不进行定时轮询。

状态包括未安装、已安装但未启用、版本不匹配、已启用但尚未激活、运行中、已安装版本低于最低要求，以及 catalog 中的目标版本低于最低要求。需要处理时，每个浏览器会话对每类问题仅在页面顶部提醒一次，文案与操作均与当前状态相符；点击即可打开安装引导。安装引导可随时从 Plugins 面板重新打开；需要处理时，右侧栏 Start 页还会出现 **Side chat 安装引导** 卡片。若无法自动安装，引导会提供 **Plugins** 中官方插件的入口及手动步骤。安装进度与失败信息通过本包的浮层 toast 提示。

![DSH 窗口：顶部一次性提示需要官方 Side chat 插件](docs/screenshots/sidechat-install-prompt.png)

*官方插件未安装时，窗口顶部会出现一次性提醒。*

![DSH 窗口：官方 Side chat 插件安装引导，显示当前状态、DSH 配对版本与安装操作](docs/screenshots/sidechat-install-guide.png)

*从 **Open installation guide** 打开的安装引导，包含当前状态、DSH 配对版本，以及此时应执行的操作。*

### 细处见功夫

两处细微的改动，日常使用中颇为顺手。

#### macOS Web：不被 Chrome 截获的快捷键

Chrome 会先于页面截获官方默认的 `Option+Command+S`，页面无法收到 `keydown`。因此，在 macOS 的 Web 端，本包会在运行时调用 DSH 公开的 `shortcuts.edit` API，将 `sidechat.new` 的快捷键改为 `Command+Shift+;`。DSH Web 不支持单修饰键的 `Command+;`，因此需要加上 Shift。改动写入 DSH 的快捷键偏好后，设置页与 Start 页的 **Side conversation** 卡片均会显示新的按键组合。仅在命令仍使用未修改的默认值且新组合未被占用时，才会执行这项调整；用户自行选择或覆盖过的快捷键不受影响。

#### 加宽标签，让标题更易读

右侧栏标签的最小宽度为 `136px`，除图标和关闭按钮外，可容纳侧聊标题与两位数编号。

## 依赖与兼容性

- 官方 `@deepseek-ai/dsh-client-ui-sidechat` 插件必须在同一 profile 中安装并启用。本包未将其写入 `dsh.client.inject`，而是在运行时识别 `remote.sidechat` 命名空间；官方插件缺失时，本包仍会加载并提供安装引导。
- DSH 在加载本包前，会依据 `package.json` 中的 `engines.dsh` 校验版本兼容性；当前范围为 `^0.3.0-rc.2`。适配新的 DSH 版本时，请同步更新该范围。
- 加号菜单依赖 DSH 的 `sidebar.right.tab.add.actions` 插槽与 dock kit 的 `renderAddTab` 钩子。归档使用 `contextMenus` 服务以及官方 Side chat 提供的上下文菜单项，重命名使用 `remote.session` 命名空间。缺少这些扩展点时，本包其余部分仍会加载，仅无法使用加号菜单。
- 官方 Side chat 包并非本包的 npm 依赖。运行时通过 `pluginManager.listBundles()` 读取：`version` 为已安装版本，`installTarget.version` 为当前 DSH 构建配对的版本。本包要求的最低版本见 [`official-sidechat.version.json`](official-sidechat.version.json)，安装流程与状态面板均会校验。
- [`types.config.json`](types.config.json) 锁定的是生成 `types/` 所用的官方包与版本，仅为构建期的类型来源，不决定 profile 实际加载哪一份官方插件。

## 开发

需要 Node.js 与 pnpm。以下命令在仓库根目录运行，作用于 workspace 中的各个包；只针对本包时可以在前面加上 `pnpm --filter @monozx/dsh-sidechat-enhancements`。首次运行类型生成器时需联网安装官方类型包。
自动标题与 DSH 标题服务的时序、状态机及约束见[自动标题实现说明](docs/auto-title-architecture.md)。

| 命令 | 作用 |
| --- | --- |
| `pnpm install` | 安装依赖。 |
| `pnpm run build` | 生成类型，再构建 `lib/index.js` 与 `lib/client.js`。 |
| `pnpm run typecheck` | 生成类型、写入 CSS shim，再用 tsc 检查 Client、测试与 Host。 |
| `pnpm test` | 运行 vitest 测试。 |
| `pnpm run watch` | 监听改动，仅重建 `lib/client.js`。 |
| `pnpm run gen:types` | 按 `types.config.json` 重新生成 `types/`。 |
| `pnpm run check:types` | 重新生成到临时目录，并与 `types/` 比较。 |
| `pnpm run check:upstream` | 校验[上游缺口台账](../../upstream-ledger/README.md)；目标包版本变化后条目未复核时会失败。 |

`lib/` 随仓库提交，以便直接安装。修改 `src/` 后请运行 `pnpm run build`，再按需刷新 DSH 页面或重启 profile。Host 端只有 `build` 会重新构建，`watch` 仅负责 Client 端。

### 目录

```
src/index.ts              Host 端入口
src/auto-title/           Host 端自动标题：默认标题匹配、provider 探测、边界过滤刷新与重试
src/client/               Client 端：入口与挂载、本地化、快捷键迁移
src/client/sidechat/      已关闭侧聊菜单与标签宽度样式
src/client/popup-menu/    五行弹窗、行内重命名、键盘循环
src/client/install-guide/ 安装提示、引导、Plugins 面板与 toast
tests/                    vitest 用例与浏览器 primitives stub
locale/                   Plugin Manager 元数据，每种语言一份 JSON
lib/                      构建产物，随仓库提交
types/                    生成的声明（gitignore）
scripts/                  类型生成与 CSS Module shim
```

Host 端的配置项为 `@monozx/dsh-sidechat-enhancements`，Client bundle 的入口为 `./client`。`lib/client.js` 使用 DSH 的 closure-factory 格式（`window.__ModuleLoader__.load({ id, factory, meta })`）：`react`、`react-dom` 与 `@deepseek-ai/dsh-client-ui-primitives/client` 由浏览器模块表解析，其余 Client 代码连同 CSS Modules 一并打包。Host 端为普通的 ESM 模块。

Host 端自动标题功能独立封装于 `src/auto-title/`，仅通过 `applySideChatAutoTitle(ctx)` 接入；`src/index.ts` 只声明服务依赖并挂载它。安装引导功能独立封装于 `src/client/install-guide/`，仅通过 `startInstallGuideFeature(ctx, t)` 入口接入；状态分类与界面展示亦位于该目录，因此其他功能无论如何修改，都不会影响其挂载与显示条件。加号弹窗的通用部分同样独立封装：`src/client/popup-menu/` 导出 `PopupMenuList` 以及 `PopupMenuRow`、`PopupMenuAction`、`PopupMenuRename` 类型，负责五行滚动区、边缘渐隐、操作覆盖层、键盘循环与行内编辑；`SideChatAddTabMenu` 仅将侧聊数据与本地化回调映射为这些行。

### 构建与类型生成

- `pnpm run gen:types` 读取 `types.config.json`（包名、版本、声明文件）。它在 `.cache/types-work` 临时工程中通过 npm 安装这些包，将声明闭包复制到 `types/node_modules/`，然后写出 `types/index.d.ts` 入口声明与 `types/versions.json` 解析清单。`types/` 与 `.cache/` 均已列入 `.gitignore`。
- 生成的 `types/` 还用于检查本包使用的每一处官方接口。`tests/stubs/primitives-client.ts` 在 Node 测试中替代浏览器提供的 Primitives 模块。`src/client/locales.ts` 与全部 CSS Modules 都会进入 Client 构建；CSS Modules 插件（`tsdown.css-modules.ts`）生成带哈希的类名，以及 renderer 安装样式表所需的元数据。

### 适配新的 DSH / Side chat 版本

0. 运行 `pnpm run check:upstream`。它会列出 `verified` 与本包 `types.config.json` 当前版本不一致的条目；逐条按 `probe` 复核：缺口仍在就更新 `verified`，官方已有能力但我们决定保留就填写 `officialCoverage`、`keepReason` 和 `recheckWhen`，决定改用官方就删掉实现并把条目标为 `retired`。详见[上游缺口台账](../../upstream-ledger/README.md)。
1. 将 `types.config.json` 中的包版本更新至新的 DSH 发布对应的版本（`@deepseek-ai/dsh-*` 包通常与 DSH 同版本，`@deepseek-ai/cordis` 则按自己的版本线）；同时更新 `package.json` 中对应的 devDependency（例如 `@deepseek-ai/dsh-client-ui-primitives`）。
2. 将 `official-sidechat.version.json` 的 `minimumVersion` 改为本构建支持的最低官方 Side chat 版本。
3. 将 `package.json` 的 `engines.dsh` 改为本 bundle 支持的 DSH 版本范围。
4. 依次运行 `pnpm run gen:types`、`pnpm run typecheck`、`pnpm test`，处理由此产生的类型与测试 mock 问题，最后运行 `pnpm run build`。

DSH 自身的兼容性检查依据 `engines.dsh`，若缺少该项则退回 DSH peer dependency 范围；`official-sidechat.version.json` 则是本包自行设定的最低要求。官方 Side chat 包在运行时检测，不列入 `dsh.client.inject`。

### 多语言

- `locale/<language>.json` 提供 Plugin Manager 显示的标题与描述。本包随附 `en`、`zh`、`ja`、`es`、`fr`、`de`、`ru`、`pt` 八种语言。
- `src/client/locales.ts` 以 `Dictionary` 接口约束全部 Client 文案，并提供八份字典。`dictionaries` 通过 `ctx.locale.register(NS, locale, dictionary)` 注册；每种语言均有完整译文，不使用英文占位。
- 修改文案时，应同步更新 `Dictionary` 接口和每一份字典；新增语言还需补充 `locale/<language>.json` 的 Plugin Manager 元数据，随后运行 `pnpm test` 与 `pnpm run typecheck`。`tests/locales.spec.ts` 会检查各语言的键集合是否一致且非空、是否仅为英文别名，并确认各语言均具备 Plugin Manager 元数据。

### 测试

vitest 测试覆盖 Host 端标题监听、失败重试、provider 结构保护及 fork 边界过滤、Client 端挂载与装配、notice store、语言字典与 Plugin Manager 元数据、加号菜单的 slot 注册、官方插件的单飞安装与版本逻辑、快捷键迁移，以及弹窗菜单的交互。运行 `pnpm test` 即可。`vitest.config.ts` 将浏览器 Primitives 模块指向本地 stub，因此测试可直接在 Node 环境中运行。`.github/workflows/ci.yml` 会在 push 与 pull request 时运行 typecheck、测试和构建，并确认提交的 `lib/` 与源码一致。

## 许可

MIT © mono-kit contributors。详见 [LICENSE](LICENSE)。
