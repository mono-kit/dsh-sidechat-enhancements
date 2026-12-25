# @monozx/dsh-notices

A render-free notice center for DSH plugin UIs: transient toasts, sticky
compatibility warnings, priority ordering, deduplication, timers and dismissal
state live in one small observable store. It imports no React, DOM, locale or
DSH runtime modules.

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
