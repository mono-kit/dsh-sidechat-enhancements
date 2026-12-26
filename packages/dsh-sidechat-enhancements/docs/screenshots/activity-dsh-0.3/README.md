# DSH 0.3 活动指示器实机验证

验证对象：DSH `0.3.0-rc.3`（独立临时 `DSH_HOME` 与独立端口），官方 Side chat `0.3.0-rc.3`，本地 sidechat 开发包 `0.3.2`。验证使用真实的 DSH 0.3 Web 运行时与官方 Side chat 插件；模型侧接的是本地确定性 OpenAI-compatible mock，用来稳定触发等待回答、慢速运行和后台完成，不依赖真实模型或线上凭据。

## 录屏

[`dsh-0.3-activity.gif`](dsh-0.3-activity.gif)（960×600，12 fps，约 26.6 秒，由 1440×900 / 15 fps 录屏转换并带光标）。

流程：

1. 在主会话里用 `/side` 创建侧聊，发送会让模型调用 `ask_user_question` 的提示。
2. 左侧行不出现黄点，只在标题右侧出现 `Waiting for answer` 胶囊。
3. 再创建一个侧聊并启动约 9 秒的慢任务，切到等待回答的标签。左侧行显示加载 spinner，同时保留提示胶囊；此时没有绿点。
4. 慢任务在不活跃的侧聊标签里完成。左侧行变为绿色未读点；右侧对应侧聊标签也显示绿色未读点。
5. 刷新页面。此前遗留的侧聊未读不再重新冒绿点；等待回答的提示仍然保留。

## 截图

- [`dsh-0.3-activity-pending.png`](dsh-0.3-activity-pending.png)：只有待回答时，左侧行无前导点，仅标题旁提示。
- [`dsh-0.3-activity-loading.png`](dsh-0.3-activity-loading.png)：慢任务运行中，左侧 spinner + 提示；右侧对应标签显示进行中。
- [`dsh-0.3-activity-unread.png`](dsh-0.3-activity-unread.png)：任务在后台完成后，左侧绿点 + 提示；右侧标签也显示绿点。
- [`dsh-0.3-activity-after-reload.png`](dsh-0.3-activity-after-reload.png)：刷新后旧未读绿点被基线抑制，等待回答提示保留。
- [`dsh-0.3-activity-sidebar-states.png`](dsh-0.3-activity-sidebar-states.png)：左侧会话行的 2× 放大对比图，自上而下依次为“待回答（仅提示）”“运行中（spinner + 提示）”“未读完成（绿点 + 提示）”“刷新后（仅提示）”。

## 在 0.3 上发现并修正的兼容差异

- DSH 0.3 的 Session status 服务名是 `uiSession.sessionStatus`，0.4 是 `uiSession:sessionStatus`。活动功能现在同时注入两种名字，并只启动一个共享作用域。
- DSH 0.3 官方 Side chat 标签标题插槽的 key 是包名 `@deepseek-ai/dsh-client-ui-sidechat`；旧基线使用 `sidechat`。插件现在同时以更低优先级覆盖两个 key，右侧标签的未读提示在 0.3 上也生效。
- DSH 0.3 在等待用户回答时仍可能保持 `running: true`。待交互会话本身不再贡献加载点；只有其他真正运行中的会话才会显示 spinner。
- 旧未读基线现在等待会话列表 `phase === 'ready'`，并同时使用 `SessionSummary.origin === 'side'` 识别侧聊，不再依赖异步补齐的 closed-history projection。这样刷新时不会漏掉旧侧聊未读而重新显示绿点。
