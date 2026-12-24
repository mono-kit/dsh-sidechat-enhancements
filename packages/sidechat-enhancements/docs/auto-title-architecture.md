# 侧聊自动标题：实现说明

本文说明 `src/auto-title/` 与 DSH 的 `SessionTitleService` 之间的关系。对应 DSH
`0.4.0-alpha.1`、官方 Side chat `0.4.0-alpha.1`。

## 先说结论

官方链路本来会在合适的时候调用 title provider，但侧聊有两点把它挡在门外：

1. fork 出来的侧聊会让 `session.header.isSeeded === true`，first-prompt provider 不会排期；
2. 官方在 fork 时写入的默认标题（如 `Side conversation (1)`）来源是 `user`，而 `user`
   标题表示「用户已手动固定」，`SessionTitleService` 遇到它就不再自动命名。

本包要做的只是：等用户真的在侧聊里发了文字，借用现有的 title provider 重新命名一次。
难点在于**现有公开 API 不接受「只看哪几条消息」**，也不接受 route 参数；所以需要在
provider 调用前临时过滤继承消息，并把刷新推迟到本轮的 `request/header` 已经落盘以后。

## 一次完整的刷新

```mermaid
sequenceDiagram
    autonumber
    participant Log as 侧聊 Session 日志
    participant Plugin as 本包 Host
    participant STS as SessionTitleService
    participant Wrap as 被包的 provider.generate
    participant Provider as 真正的 title provider

    Note over Log: fork 创建时写入 seed：主会话事件 [0..boundary-1]<br/>inheritedEventCount = boundary
    Note over Log: fork 同时 rename 初始标题 "Side conversation (1)" (source.user)
    Note over STS: onUserMessage 看到 source.user 标题 → 直接返回，不排期

    Log->>Plugin: session/event: user/message（自己的首条文字）
    Plugin->>Plugin: 标题仍是官方默认？→ armed = true
    Log->>Plugin: session/event: request/header（本轮 route 已写入）
    Plugin->>STS: sessionTitle.refresh(session)
    STS->>STS: titleInput 取 throughSeq = 最后一条人类消息的 seq
    STS->>STS: collectSessionTitleMessages()：整段日志里所有人类文字
    STS->>Wrap: provider.generate({session, messages, route, currentTitle})
    Note over Wrap: boundaries.get(session) = boundary<br/>只留下 seq >= boundary 的消息
    Wrap->>Provider: generate({...request, messages: 侧聊自己的消息})
    Provider->>Wrap: {title, messageSeqs}
    Wrap->>STS: 原样返回
    STS->>Log: 校验 messageSeqs → append session/title (source.provider)
    STS->>Plugin: Promise 返回最新 snapshot
    alt automatic === 'all-prompts'
        Plugin->>Log: rename(result.title) → source.user，固定，避免后续消息重命名
    end
```

### 为什么要等 `request/header`

`SessionTitleService.refresh()` 的 route 不是参数，而是读取
`session.requestHeader()?.config`。fork 的 seed 里带着主会话的 `request/header`，所以
在 `user/message` 事件里立刻调用 `refresh()`，拿到的会是主会话上一条路由。等侧聊这一轮
自己的 `request/header` 出现后再刷新，route 才属于这次请求。没有 header 时 provider 可能
直接报错（`no logged request route is available`），白白消耗一次重试。

### 为什么是「包一层 generate」

`SessionTitleService.refresh(session)` 内部会自行构造 `messages`，再交给
`registration.provider.generate(request)`。公开签名里没有「从第 N 条开始」或「跳过继承
前缀」的参数；服务只允许注册一个 provider，也不能再注册一个「带过滤的 provider」而
不影响其他会话。于是本包在运行时把当前 provider 的 `generate` 换成一层包装：

- 用 `WeakMap<Session, boundary>` 只为正在刷新的那一个侧聊设置边界；
- 包装只对设置了边界的 session 改写 `request.messages`，其他 session 原样通过；
- 边界在 `refresh()` 的 `finally` 中删除，provider 在 dispose 时恢复原方法。

`messages` 之外的 `session`、`route`、`currentTitle`、`signal` 都原样传递。

## 状态机

```mermaid
stateDiagram-v2
    [*] --> armed: 自己的文字消息<br/>且 title 是官方默认 (source.user)
    armed --> armed: request/header 但无 provider
    armed --> idle: request/header 时 title 已非默认
    armed --> done: provider 注册结构不可识别<br/>（warn 一次）
    armed --> refreshing: request/header 且 provider 存在
    refreshing --> done: 成功且已经不是默认标题
    refreshing --> waiting: 失败 / 返回仍是默认标题
    waiting --> armed: 下一条文字消息<br/>（attempts < 3）
    done --> [*]
```

一条 Session 的尝试次数记在 `WeakMap<Session, TitleAttemptState>` 里；`attempts` 最多 3。
状态只跟对象（Session）走，不写日志、不持久化。

## 官方服务里最关键的三段

| 位置 | 事实 | 对本包的影响 |
| --- | --- | --- |
| `SessionTitleService.onUserMessage` | `get(session)?.source.kind === 'user'` 时直接返回 | 官方默认标题会被当作「用户固定」 |
| `SessionTitleService.refresh` | 无 provider 时走 `titleInput.first` 的 fallback | `titleInput.first` 折叠整段日志，包含继承的主会话消息；所以本包在没有 provider 时不调公开 refresh，保留默认标题 |
| `SessionTitleService.runProvider` | 把 `collectSessionTitleMessages()` 的全部消息交给 provider | 不包一层的话，标题会参考主会话内容 |

## 为什么没有 provider 时不走 fallback

官方 `refresh()` 在没有 provider 时会用 `titleInputOf(session).first` 生成截断标题。
`titleInput` 的 `init` 是 `() => EMPTY_TITLE_INPUT`，并未按 `inheritedEventCount`
跳过继承前缀，投影对 seed 里的每个事件都会执行 `apply`。对 fork 的侧聊来说，
`first` 往往是主会话的第一条用户消息，而不是侧聊自己的输入。

`dsh-base` 默认组合了 `@deepseek-ai/dsh-session-title-first-prompt-llm`，所以正常 profile
都会有 provider；没有 provider 是服务允许、但少见的状态（profile 移除了 provider 行、
provider 加载失败、或热重载的短暂窗口）。此时本包不调用公开 `sessionTitle.refresh()`，
而是保留官方默认标题，等后续的文字消息与 `request/header` 再试。

## 现状的代价与上游可补的 API

代价：

- 要读取 `SessionTitleService.registration` 这个私有字段，并改写 provider 对象；
  DSH 内部结构一变就只能在查到结构异常时 warn 并跳过。
- 重试只在「下一条文字用户消息」时发生；用户不继续发消息，默认标题就一直在。
- 默认标题靠本地化字符串正则识别；用户手动改成同样的字面量会被当作默认。
- 等待 `request/header` 意味着那一步没有 header（例如请求在发出前就失败）时不会刷新。

如果 DSH 愿意提供下面任意一种公开能力，这层包装就可以删掉：

1. `sessionTitle.refresh(session, { fromSeq, route })`，或让服务自己按
   `inheritedEventCount` 排除继承前缀；
2. 标题快照增加「默认标题」来源（`source.kind === 'default'`），官方 Side chat 用它写入
   初始标题，自动命名就不会被当成用户固定；
3. 暴露公开的 provider 查询/包装能力，避免读 `registration`。

这三项也是上游修复后应该检查并删除本包对应代码的切入点。
