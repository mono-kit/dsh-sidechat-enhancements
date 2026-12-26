# @monozx/dsh-notices

Notice infrastructure for DSH plugins. The root entry stays render-free and
provides one notice center per plugin, a multi-source manager for stable
ordering across instances, per-plugin warning-dismissal storage, and the generic
release/compatibility update-notice policy (including dismissal-aware
background checks and update progress/failure feedback). The optional `./ui`
entry provides the generic React notice host and compatibility/update panel and
injects its styles once when loaded.

## Usage

```ts
import { createNoticeCenter } from '@monozx/dsh-notices'

const notices = createNoticeCenter()

// Transient operation feedback; expires after 4200 ms (or 9000 ms with action).
const toastId = notices.notify({ message: 'Installed', tone: 'success' })

// A durable state warning, updated in place by stable id.
notices.upsert({
  id: 'compat:summary',
  message: 'Some enhancements are unavailable.',
  tone: 'warning',
  priority: 50,
})

// The condition is resolved or the user closes the warning.
notices.remove('compat:summary')
notices.dismiss('compat:summary')
```

`getSnapshot()` returns an immutable list sorted by priority (highest first)
and insertion order. `subscribe()` is compatible with React's
`useSyncExternalStore`.

Sticky notices are dismissible by default and remember their dismissal by id:
an `upsert` with the same id does not resurface them. `remove(id)` forgets both
the notice and the dismissal so a later occurrence can show again. Toasts use
action-aware default lifetimes (`DEFAULT_TOAST_TTL_MS`,
`ACTION_TOAST_TTL_MS`) and can override them with `ttlMs`.

The center contains no UI or product copy. A plugin owns one instance, passes
already-localized strings, and registers its own overlay host that renders
`getSnapshot()`. Bundling the library into separate plugin artifacts creates
separate instances, not a global singleton across plugins.

## Multi-source manager

```ts
import { createNoticeCenter, createNoticeManager } from '@monozx/dsh-notices'

const manager = createNoticeManager()
const dispose = manager.register({ id: 'my-plugin', center: createNoticeCenter(), priority: 10 })
```

`getSnapshot()` flattens all registered centers ordered by notice priority,
source priority, registration order and each center's own order. The manager is
deliberately an instance: one Shell/page host can own it, register sources and
dispose it with the shell. It does not hide a module singleton across bundles.

## Release warning/update policy

`startPluginUpdateNotices(options)` binds a center to one plugin bundle's
`packageName`, `installedVersion`, `support` range/baseline, compat status store,
dismissal store and update-receipt store. It owns:

- merged version/compat warning details and the plugin-name badge copy;
- persisted Dismiss semantics while still checking for a compatible update in
  the background, re-showing only when one exists;
- self-update progress, restart-required, rollback/failure and retry feedback;
- per-plugin storage keys so multiple plugins do not collide.

The caller supplies localized copy for the standard notice keys and its own
plugin metadata. `createUpdateReceiptStore` and the release helpers live in
`@monozx/dsh-release`; warning-id/dismissal helpers and the policy live here.

## UI entry

```tsx
import { NoticeHost, CompatibilityUpdatePanel } from '@monozx/dsh-notices/ui'
```

`NoticeHost` renders one notice center and accepts `pluginOf`, `onPluginClick`
and `onDismiss` hooks for a plugin-name badge and navigation. The compatibility
panel accepts plugin identity, support policy, compat status store and update
receipt store, and uses the shared release library for detection/install. React
and `@deepseek-ai/dsh-client-ui-primitives/client` stay external peer-like
imports so each DSH bundle keeps its own React/platform versions; styles are
injected from the built UI entry, without requiring a consumer CSS build step.
