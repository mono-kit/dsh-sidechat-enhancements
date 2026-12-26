# Product facts

事实核对时间：2026-12-26。原型只使用这些事实和明确标注的示意数据。

## 当前增强插件

- 工作区 `packages/dsh-sidechat-enhancements/package.json` 的版本是 `0.3.2`。
- 当前已实现：首条文字消息后自动刷新侧聊标题；官方 Side chat 安装引导与版本面板；右侧栏加号的已关闭侧聊菜单（重开、行内重命名、归档）；标签最小宽度；macOS Web 快捷键迁移。
- 自动标题最多尝试 3 次，只在之后收到文字用户消息时重试；没有 provider 或尝试耗尽后保留官方默认标题，不向用户显示失败原因。见 `src/auto-title/index.ts`。
- 已关闭侧聊菜单只列出来源会话下“未打开且未归档”的侧聊，按更新时间倒序；行内只有标题和状态图标，没有时间、摘要、搜索或已归档入口。见 `src/client/sidechat/add-tab-menu.tsx`。
- 菜单可视区约 5 行，弹出层宽 236px。行内重命名/归档按钮只在 hover 或键盘焦点时可见。见 `src/client/popup-menu/popup-menu-list.module.css` 和 `src/client/sidechat/add-tab-menu.module.css`。
- 快捷键迁移成功后没有界面提示；增强没有按功能拆分的设置或开关。
- `support.json` 的 DSH 基线是 `0.3.0-rc.2`，支持范围 `^0.3.0-rc.2`。

## 本机安装的 DSH 与官方 Side chat

- CLI `dsh --version` 输出 `0.3.0-rc.3`。
- web profile 安装的官方 Side chat 包是 `0.4.0-alpha.1`。
- 官方 0.4.0-alpha.1 在最后一个可见标签关闭时，只对分叉后没有任何使用事件的侧聊静默自动归档；用过的侧聊关闭后仍保持未归档，可被增强菜单找回。见已安装包的 `src/archive.ts`、`src/client/control.ts`。
- 官方 0.4.0-alpha.1 支持从侧聊的 assistant 回复“引用到主对话”、选中文字后用引用开启侧聊、重命名、归档确认以及归档提示中的撤销；官方仍不展示“完成后未读”，因为侧栏阅读不被当作已读确认（见其 `src/client/section.tsx` 注释）。
- 官方默认标题仍是 `source.kind === 'user'` 的固定标题，会阻断常规自动标题；公开 refresh 仍不接受消息子集和本轮 route（以工作区台账所记录的 0.3.0-rc.2 行为为准，0.4 代码仍可见相同设计）。

## 对原型的数据约束

- 环境里没有正在运行、可被 deskt​​op 工具截图的 DSH 页面；设计依据来自源码、已安装包、仓库自带真实截图与官方参考页。
- 所有侧聊标题、消息、时间、来源会话、归档状态都是**示意数据**，不代表用户真实会话。
- 原型不调用模型、不连接 DSH、不写插件配置；全部交互只发生在本地静态页面。
