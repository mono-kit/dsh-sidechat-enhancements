# 上游缺口台账

这个目录存放共享的模板和说明。具体台账条目放在**需要它的 workspace 子包内部**，记录该包中每一处「因为官方目前还缺某个能力而存在的代码」，以及将来怎样判断它是否还需要保留。它回答的是「为什么还要维护这段代码」，不是变更日志。

本仓库不改官方包文件，也没有 fork 官方代码；大部分功能挂在公开扩展点上。台账里既记 `workaround`（绕开或依赖官方未公开的实现），也记 `feature-gap`（官方没有的体验）。判断标准是：**如果官方以后补上了，这段代码是否就可以删掉。**

## 目录

台账数据跟随拥有实现的子包，任何 `packages/`、`libs/`、`tools/` 下的包都可以有自己的台账：

```text
upstream-ledger/
  README.md                         # 共享说明
  _template.yaml                    # 共享模板
packages/dsh-sidechat-enhancements/
  upstream-ledger/
    sidechat-auto-title.yaml
    ...
libs/<package>/upstream-ledger/     # 需要时
tools/<package>/upstream-ledger/    # 需要时
```

- `<package>/upstream-ledger/*.yaml`：一条记录一个文件，文件名就是 `id`，直接放在该目录内。
- `_template.yaml`：新增时复制的模板，不参与检查。
- 本文件：字段说明与操作流程。
- 条目属于包含其 `code` 的那个包。记录只依赖该包自己的版本 pin，不要求其他包也使用同一个上游版本。
- 子包被整体迁出或单独发布时，台账跟着子包走；根目录只保留共享的说明、模板和工具。

检查命令是 `pnpm run check:upstream`，会扫描所有 workspace 包。CI 会运行它。

## 一条记录

| 字段 | 说明 |
| --- | --- |
| `schema` | 记录格式版本，当前为 `1` |
| `id` | 稳定标识，必须与文件名一致；全仓库唯一 |
| `title` | 一句话名称 |
| `kind` | `workaround` 或 `feature-gap` |
| `status` | `active`（实现还在）或 `retired`（实现已删除） |
| `targets` | 需要关注的官方包，版本从拥有该台账的包的版本 pin 读取 |
| `verified` | 上次复核时，每个 target 的版本 |
| `gap` | 一个字符串或字符串列表：官方当前缺什么、为什么需要这段代码 |
| `evidence` | 支撑 gap 的官方行为、符号或源码位置，必须写明版本 |
| `code` | 对应源码路径，**相对于拥有该台账的包目录**；文件或目录 |
| `tests` | 验证该缺口能力的**专用测试**路径（文件或目录），相对于拥有者包且必须位于 `tests/` 下。`active` 时必填，路径必须存在并包含 `*.spec.ts(x)` / `*.test.ts(x)`；退役时随实现删除并改为 `tests: []` |
| `assumptions` | 依赖的私有结构、CSS 选择器或默认行为；可省略 |
| `watch` | 可选：复核范围规则列表，减少无关版本更新带来的噪音 |
| `probe` | `{ mode: automatic \| manual, detail: string }`，说明如何验证 |
| `officialCoverage` | 最近一次复核的事实：`missing`、`partial`、`equivalent` |
| `decision` | 复核后的决定：`keep` 或 `retire` |
| `keepReason` | `officialCoverage` 不是 `missing` 且 `decision: keep` 时必填 |
| `recheckWhen` | 同上，下次在什么条件下重新评估 |
| `retireWhen` | 一个字符串列表：什么条件成立时，这段实现可以删除 |
| `retiredIn` | `status: retired` 时填写，记录退役版本 |

### 版本 pin 来源

每个包的 pin 从它自己的文件读取，优先级如下：

1. `types.config.json`：DSH 插件包生成 `types/` 的 pin，`packages[].package` → `packages[].version`；
2. `upstream-pins.json`（可选）：没有生成类型的库或工具包的显式 pin，一个扁平的 JSON 对象，键是上游包名，值是精确版本，例如 `{ "@deepseek-ai/dsh-plugin-manager": "0.4.0-alpha.1" }`。同一 target 同时出现在两个文件时，以这个显式文件为准。

`gap` 可以写多条：同一个增强的多个前提条件放在同一个列表里即可。只有能独立被官方修复、并独立删掉一部分代码的缺口，才拆成不同的记录。

`verified` 不是首次发现问题的版本，而是「最后一次认真复核时，目标包是哪个版本」。

### `watch`（可选）

不写 `watch` 时，target 包内任何文件变化都会把该条目标为需要复核。写了 `watch` 后，只有命中规则的变更才算复核范围。每条规则的结构：

```yaml
watch:
  - target: "@deepseek-ai/dsh-session-title"  # 必须是条目的 targets 之一
    paths:
      - "src/index.ts"                        # 相对 target 包根目录的文件或目录前缀
      - "src/types.ts"
    symbols:
      - "inheritedEventCount"                 # 匹配 diff 新增/删除行中的普通字符串
```

`paths` 和 `symbols` 至少提供一个，任意一个命中就算命中。未被 watch 命中的 target 变更会在 `upstream:diff` 的 “outside their watch scope” 中列出，但不要求复核。

## 新增一条记录

1. 先确认官方当前 pinned 版本里确实没有等价能力；能用公开扩展点解决就不算 workaround。
2. 复制 `_template.yaml` 为拥有该实现的包的 `upstream-ledger/<id>.yaml`，例如 `packages/dsh-sidechat-enhancements/upstream-ledger/<id>.yaml`，填写 `targets`、`verified`、`gap`、`evidence`、`code`、`probe`、`retireWhen`。`code` 相对该包根目录。
3. 在实现文件里加一条 `@upstream-gap <id>` 注释。检查脚本会验证台账和源码能互相找到。
4. 为这项能力补专用测试（正常路径、兼容降级、生命周期清理都应归在对应能力的测试文件中），把路径写进 `tests`。共享工具测试可以保留在公共测试文件里，但 `tests` 只列出退役该能力时应一起删除的专用测试。
5. 初始写 `status: active`、`officialCoverage: missing`、`decision: keep`。
6. 运行 `pnpm run check:upstream`，再运行 typecheck、测试和 build。

`probe.mode` 的取值：

- `automatic`：可以自动判断，或代码在官方能力出现后会自己 no-op；
- `manual`：需要按 `detail` 里的步骤人工观察。

自动探测的条目也要记录，只是复核更省事；它不会自动删除代码。

## 官方更新时

先运行 `pnpm upstream:status`：它汇总所有包的 active 条目，显示 npm 上 `@deepseek-ai/dsh` 的 dist-tags、当前 `verified` 与各自包的 pin 的差异，以及可用的下一步命令。然后：

1. 更新拥有该条目的包的版本 pin（`types.config.json`，或该包显式使用的 `upstream-pins.json`）里被监控包的版本；
2. 在 DSH 源码 checkout 中比较两个**真实 Git ref**（例如 `dsh-v0.3.0-rc.2`）：

   ```sh
   git -C ../deepseek-harness fetch --tags origin
   pnpm upstream:diff --from dsh-v0.3.0-rc.2 --to dsh-v0.3.0-rc.4 --dsh-repo ../deepseek-harness
   ```

   脚本会按 active 条目的 `targets` 找到 DSH 源码目录，列出发生改动的文件以及受影响的 ledger 条目；`--json` 的结果里每个条目也带有它所属的 `package` 目录。有条目写了 `watch` 时，只按 `paths` / `symbols` 命中的变更判断是否 review。它不会修改台账，也不会替你做 `keep` / `retire` 的决定。
3. 运行 `pnpm run check:upstream`。`verified` 与当前 pin 不一致的条目会失败并列出；
4. 按 `probe` 逐条复核，更新 `verified`：
   - 官方仍然缺少能力：保持 `decision: keep`，只更新 `verified`；
   - 官方有了部分或完整能力，但决定继续保留：填写 `officialCoverage`、`keepReason`、`recheckWhen`，保持 `decision: keep`；
   - 决定改用官方：删除实现和 `tests` 列出的专用测试，在同一个改动里把 `status` 设为 `retired`、`tests: []`、填写 `retiredIn`，并把 `decision` 设为 `retire`；记录本身保留。`check:upstream` 会拒绝仍保留 `code` 标记的 active 条目、缺少或找不到测试的 active 条目，以及没有清空 `tests` 的 retired 条目。
5. 再运行 `pnpm run check:upstream`、`pnpm run typecheck`、`pnpm test` 和 `pnpm run build`。

普通版本升级只需要更新 `verified`，不要求重新做一次 `keep` / `retire` 的决定。`officialCoverage` 变为 `partial` 或 `equivalent`，或 `recheckWhen` 的条件发生时，才需要重新决定。
