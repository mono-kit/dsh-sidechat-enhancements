# DSH 增强插件

这是一个 pnpm workspace，收纳彼此独立的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 包。仓库根目录是私有的，不是插件。

## 目录

| 目录 | 内容 |
| --- | --- |
| `packages/` | DSH 插件 bundle。每个包有自己的版本、构建、patch 和 Host/Client 入口，可以单独安装、启用、停用和卸载。 |
| `libs/` | 可发布的通用 npm 库，不是 DSH bundle，包名不带 `enhancement`。 |
| `tools/` | 独立的 npm 工具 / CLI，不依赖 DSH 插件包。 |
| `scripts/`、`upstream-ledger/` | 仓库私有的维护脚本，以及共享的台账说明和模板。具体台账条目放在各自拥有实现的包的 `upstream-ledger/` 目录下。 |

## 包

### 管理

- [dsh-enhancements](packages/dsh-enhancements/README.zh.md) — 仓库中 DSH 插件 bundle 的管理面板。打开它在 Plugins 页的详情页，可以查看安装状态，并通过 DSH 自带的 Plugin Manager 安装、启用、停用或卸载每个 bundle。目录按真实的 DSH 插件 bundle 列出，目前是 `@monozx/dsh-sidechat-enhancements`。

### 增强插件

- [dsh-sidechat-enhancements](packages/dsh-sidechat-enhancements/README.zh.md) — 一个 DSH 插件 bundle，内部包含多个功能：侧聊自动标题、官方 Side chat 安装引导和版本状态、更宽的右侧栏标签，以及 Web macOS 快捷键迁移。

侧聊增强 bundle 的 0.3.1 版本线基于 DSH 0.3.0-rc.2，不声明 `engines.dsh` 或 DSH peer dependency 范围。在同一个 Host/Client 入口内，每个功能仍有独立的 Cordis 注入作用域和能力探测：Session 标题结构不匹配只跳过自动标题；slot/remote API 不可用只跳过安装引导；快捷键服务缺失只跳过快捷键迁移。用户看到的始终是一个“侧聊增强”，只需要安装、启用或卸载一次。

不要因为内部功能可以各自失败就预先拆成多个 DSH 包。只有当用户确实需要单独安装或开关某项产品能力时，才把那个功能提升为独立 bundle。

### 库

- [@monozx/dsh-runtime-checks](libs/dsh-runtime-checks/README.md) — 面向 DSH 插件的运行期 API 形状检查、安全执行和缺失方法判断工具。
- [@monozx/dsh-compat](libs/dsh-compat/README.md) — 与 DSH 同形的运行时兼容 wrapper，以及零配置的构建包装辅助函数。统一构建会给每个命名 `apply` 导出套上 Context 包装，功能源码继续使用标准 DSH API，不需要逐插件配置。
- [@monozx/dsh-notices](libs/dsh-notices/README.md) — 与渲染无关的通知中心，管理临时操作反馈和持久、去重的兼容性警告；通知实例、本地化文案和浮层渲染归各插件自己所有。
- [@monozx/dsh-release-check](libs/dsh-release-check/README.md) — 直接读取 npm 元数据与包文件，根据每个发布版本自己的 `support.json` 找出支持当前 DSH 版本的最新插件发布版本；不依赖 DSH 或其 Plugin Manager。

### 工具

- [@monozx/dsh-compat-matrix](tools/dsh-compat-matrix/README.md) — 真实 DSH 兼容性测试运行器与 PR 证据发布器。它读取各包自己的 `support.json`，启动隔离的对应版本 DSH Web 客户端，用本地确定性模型运行 Playwright 场景，并把结果摘要贴到 PR。
- [@monozx/dsh-typegen](tools/dsh-typegen/README.md) — 开发期共享 CLI：读取某个包自己的 `types.config.json` 并生成该包的 `types/`。源码用 TypeScript 写在 `src/`，可执行入口指向单独构建的 `lib/` 产物。共享开发工具的版本放在仓库根 `pnpm-workspace.yaml` 的 `catalog:` 中，每个插件继续维护自己的 `types.config.json` 与提交到仓库的 `types.lock.json`。

## 开发

需要 Node.js 与 pnpm。以下命令在仓库根目录运行：

| 命令 | 作用 |
| --- | --- |
| `pnpm install` | 安装 workspace 依赖。 |
| `pnpm run typecheck` | 对所有包进行类型检查。 |
| `pnpm test` | 先校验每个包都有测试脚本和 `tests/` 用例，再运行所有包的测试。 |
| `pnpm test:affected` | 只运行受改动影响的包及其传递依赖包的测试（`--base <ref>` 比较分支，`--list` 只预览）。 |
| `pnpm run test:matrix` | 单元测试真实 DSH 兼容矩阵的版本解析、报告生成和 PR 证据发布辅助逻辑。 |
| `pnpm run test:dsh-compat` | 用真实 DSH Web 客户端运行各包自己的兼容性场景（默认 PR profile；详见[兼容性测试](docs/compatibility-testing.md)）。 |
| `pnpm run build` | 先构建类型生成器，再构建所有包。 |
| `pnpm run check:types` | 按各包提交的 `types.lock.json` 使用 `npm ci` 安装、重新生成类型，并校验与 `types.config.json` 一致。 |
| `pnpm run check:upstream` | 校验[上游缺口台账](upstream-ledger/README.md)。 |
| `pnpm run test:ledger` | 用临时夹具校验 ledger 门禁本身：体验承诺、保留理由与退役证据规则。 |
| `pnpm run test:release` | 测试发布规划、版本推导与 changelog 辅助逻辑。 |
| `pnpm run check:api` | 用 TypeScript AST 扫描插件源码，报告还没有 compat checker 的 DSH API 名称。 |
| `pnpm run gen:compat` | 根据每个包唯一的 `src/compat.manifest.ts` manifest 和 `@compat-feature` 标记，生成 Host/Client 的 compat 接线文件。 |
| `pnpm run check:compat` | 检查生成的 compat 文件是否缺失或过期。 |
| `pnpm upstream:status` | 显示 ledger 的复核版本、包版本 pin 以及 npm 上 `@deepseek-ai/dsh` 的 dist-tags。 |
| `pnpm run release:tag:sidechat` | 发布后按 `support.json` 基线为侧聊增强添加 `dsh-<major>.<minor>` npm dist-tag（支持 `--dry-run` 与 `--line`）。 |
| `pnpm release <package> <patch\|minor\|major\|x.y.z>` | 升级一个可发布 workspace 包、生成其 changelog、跑发布检查和构建、提交、打 `<package>@<version>` tag 并推送（`--dry-run` 只预览不改文件）。 |
| `pnpm run release:publish <package>@<version>` | 发布该 tag 对应且尚未上 npm 的包版本，运行它的 tag-release 钩子，校验 registry dist-tag，并做干净安装校验。 |
| `pnpm upstream:diff --from <ref> --to <ref> --dsh-repo <path>` | 比较两个 DSH Git ref，列出改动的 target 包和需要复核的 ledger 条目。 |

只操作一个包时用 pnpm 的 filter：

```sh
pnpm --filter @monozx/dsh-sidechat-enhancements run build
```

测试按产品边界归属：每个 workspace 子包维护自己的能力测试套件，根仓库的
`pnpm test` 负责统一调度。分层、受影响包规则、公用包覆盖以及上游台账退役流程见
[docs/testing.md](docs/testing.md)。

安装侧聊增强插件：

```sh
dsh plugin --profile web add ./packages/dsh-sidechat-enhancements
```

也可以先安装管理插件 dsh-enhancements，再从它在 Plugins 页的详情页安装其他插件。管理插件不包含也不依赖任何增强插件，所以安装或卸载管理插件不会影响增强插件的生命周期。

## 上游缺口台账

[upstream-ledger](upstream-ledger/README.md) 存放共享说明和模板。任何 workspace 子包都可以在代码旁边维护自己的台账条目：`<package>/upstream-ledger/*.yaml`，其中 `code` 路径相对于该包根目录。检查脚本会扫描所有包内台账，并用该包自己的 pin 校验 `verified`：DSH 插件包读取 `types.config.json`；没有生成类型的包可以使用可选的 `upstream-pins.json`。

## 许可

MIT © mono-kit contributors。详见 [LICENSE](LICENSE)。
