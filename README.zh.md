# DSH 增强插件

这是一个 pnpm workspace，收纳多个独立的 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
插件 bundle。`packages/` 下的每个目录都是独立的 npm 包，拥有自己的版本、构建配置、
DSH bundle patch 以及 Host/Client 入口。DSH 的 Plugins 页面可以直接看到并管理每个
插件；仓库根目录是私有的 workspace，不是插件。

## 插件

- [sidechat-enhancements](packages/sidechat-enhancements/README.zh.md) — 侧聊自动标题、
  已关闭侧聊的加号菜单、官方 Side chat 安装引导，以及 macOS Web 快捷键迁移。

## 开发

需要 Node.js 与 pnpm。以下命令在仓库根目录运行：

| 命令 | 作用 |
| --- | --- |
| `pnpm install` | 安装 workspace 依赖。 |
| `pnpm run typecheck` | 对所有包进行类型检查。 |
| `pnpm test` | 运行所有包的测试。 |
| `pnpm run build` | 构建所有包。 |
| `pnpm run check:upstream` | 校验[上游缺口台账](upstream-ledger/README.md)。 |
| `pnpm upstream:status` | 显示 ledger 的复核版本、包版本 pin 以及 npm 上 `@deepseek-ai/dsh` 的 dist-tags。 |
| `pnpm upstream:diff --from <ref> --to <ref> --dsh-repo <path>` | 比较两个 DSH Git ref，列出改动的 target 包和需要复核的 ledger 条目。 |

需要只操作某个包时，用 pnpm 的 filter，例如：

```sh
pnpm --filter @monozx/dsh-sidechat-enhancements run build
```

安装某个插件就是安装它自己的包，例如：

```sh
dsh plugin --profile web add ./packages/sidechat-enhancements
```

## 上游缺口台账

[upstream-ledger](upstream-ledger/README.md) 记录因为官方当前缺少某个能力而存在的
workaround 与 feature gap。条目按插件包的目录名分组，版本检查读取每个包自己的
`types.config.json`。

## 许可

MIT © mono-kit contributors。详见 [LICENSE](LICENSE)。
