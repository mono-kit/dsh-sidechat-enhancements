# @monozx/dsh-compat

A transparent, DSH-shaped runtime compatibility wrapper and a zero-config build
helper. It is a plain npm library: no DSH bundle manifest, no row and no plugin
lifecycle of its own.

## Runtime

Feature code keeps using the standard DSH API:

```ts
const ctx = wrapDshContext(rawCtx)
await ctx.sessionTitle.refresh(session)
ctx.slots.register(...)
```

`wrapDshContext(ctx)` validates the adapted services before a
`ctx.inject(deps, callback)` callback runs and skips only that feature when a
required method/structure is unavailable. It never compares DSH version
numbers; it checks the live runtime shape. Known surfaces currently include
`sessionTitle`, `slots`, `locale`, `shortcuts`, `sidebarRightTabs`, the
`remote` event bus and the `remote:pluginManager` namespace. An associated
Remote service is accepted with its DSH 0.3.x dot spelling
(`remote.session`, `remote.pluginManager`, `remote.sidechat`) and its DSH
0.4.0 colon spelling (`remote:session`, `remote:pluginManager`, `remote:sidechat`).
The official Side chat namespace check requires `archiveUnused` and `fork` to be
present as functions; a missing namespace or malformed namespace is filtered to
`undefined` by the wrapper.

The package also carries the runtime capability helpers consolidated from the
former `@monozx/dsh-runtime-checks`: `evaluateCapabilities`, `methodsCheck`,
`formatCapabilityFailures`, guarded calls and related shapes. Feature capability
contracts and `collectCompatIssues` / `formatCompatIssues` live here too, so a
plugin can declare, probe and project degraded features without another shared
package.

## Build helper

The unified plugin build uses `wrappedEntry()` from
`@monozx/dsh-compat/build` to generate a build-only entry that wraps the
plugin's named `apply` export. Plugin source and tests remain standard DSH code;
no per-plugin compatibility configuration is needed and `inject`, `Config` and
other named exports are preserved.

```ts
entry: [wrappedEntry('src/index.ts', { target: 'host', root: import.meta.dirname })]
```

## Unified feature registration

The plugin composition layer declares each independently degradable feature once
with `defineCompat` and hands the same object to `runCompat`. Business modules
stay standard DSH functions and never see a status type or wrapper call:

```ts
export const compat = defineCompat<Context>({
  features: {
    'auto-title': {
      policy: 'optional',
      requires: ['sessionTitle'],
      mount: applySideChatAutoTitle,
      fallback: showManualTitleHint, // optional
      onWarning: ({ reason }) => notices.show(reason),
      onDisabled: ({ reason }) => notices.show(reason),
    },
  },
  onBlocked(event) { /* only when a core feature is unavailable */ },
})
```

`runCompat(ctx, compat)` mounts every feature in its own Cordis child Fiber,
keeps that Fiber for cleanup, preflights the live DSH contract for `requires`,
and invokes `fallback` or the feature hooks when the contract is unavailable.
A `core` feature that cannot be satisfied blocks the whole plugin: no business
feature is mounted. Calling the returned disposer (or disposing the feature's
Fiber) removes that feature's slots, listeners and timers without any
feature-specific cleanup code.

### Feature capability shapes

`requires` stays the Cordis injection list: its entries must be service names.
When a feature needs only part of a service, or can work without one method,
declare that contract separately in `capabilities`:

```ts
{
  policy: 'optional',
  requires: ['sidebarRight', 'uiSession', 'uiSession:sessionStatus'],
  capabilities: {
    required: {
      'sidebarRight.openTabs': ['getSnapshot', 'subscribe'],
      'sidebarRight.mounted': ['getSnapshot', 'subscribe'],
      'uiSession.sessionStatus': ['getSnapshot', 'subscribe'],
    },
    optional: {
      'uiSession.sessionStatus': ['mark'],
    },
  },
  mount: installSidechatActivity,
}
```

- Keys are dot paths from the Context to an object, and values are the methods
  the feature calls on that object. They are not injected as services.
- A path may begin with a Cordis associated-service key, such as
  `uiSession.sessionStatus`. Resolution tries the longest service-key prefix
  first (so DSH 0.3's dotted key and DSH 0.4's normalized colon key both
  resolve), then descends the remaining properties without relying on `in` or
  reading a virtual child property from an un-injected parent context.
- `required` must exist with every listed method as a function, otherwise the
  feature is disabled/fallback as usual. A failure reason names the exact path.
- `optional` allows the path or method to be absent. If it is present but not a
  function (or its parent is a primitive), the feature is disabled rather than
  allowed to fail later when it calls that value. The feature still owns its
  fallback behavior when the optional member is absent.
- Whole-service checks remain in compat for contracts shared by features.
  Feature-specific methods belong here so adding a capability does not require
  widening a global surface check. `sidebarRight`'s base check therefore covers
  only its shared `openTabs` observable; `openResourceIn`/`openTabIn` are
  declared by the closed-history feature itself.
- `DshCompatManifestFeature` accepts the same `capabilities` literal;
  `scripts/generate-compat.mjs` copies it into the generated runtime wiring.

Only declared requirements are managed. APIs and services not declared in a
feature's `requires` (or not covered by a known check) pass through with the
original DSH behavior; compatibility remains the feature's own responsibility
until it is declared here. Each feature entry point carries a
`@compat-feature <id>` JSDoc marker; package tests assert that marked ids and
`compat.features` keys match, so an entry point cannot be added without a
registration decision.

The compat object, not the business module, is the only place to declare
policy, fallback and user-facing reactions. `wrapDshContext` remains the
transparent same-shape Context layer used under that gate; it never translates
one API shape into another.

## Status store

`createCompatStatusStore()` returns a render-free observable store for the
per-feature states. Pass it to the gate with
`runCompat(ctx, compat, { status })`: every feature starts `pending`, becomes
`active` after a successful mount, and records `disabled` or `fallback` with the
gate's reason when its contract fails. The store also lists required services
that are currently missing. It listens to Cordis' `internal/service` event when
available so a pending entry updates as services register, without changing the
feature's `ctx.inject` waiting behavior.

The store contains ids, phases, required/missing service names and technical
reasons only. It does not import React, touch the DOM or own localized copy; a
plugin passes one instance into the gate and renders its own toast or panel.
The implementation is instance-based: separate plugin bundles bundle separate
instances rather than sharing one global singleton.

## Single manifest and generated runtime wiring

A plugin can keep one `src/compat.manifest.ts` file using `defineDshCompatManifest`:

```ts
export default defineDshCompatManifest({
  host: { features: { 'auto-title': { policy: 'optional', requires: ['sessionTitle'] } } },
  client: { features: { 'shortcut': { policy: 'optional', requires: ['shortcuts'] } } },
})
```

`mount` is not written there. The plugin's build repository generator reads the
manifest, finds the exported function marked `@compat-feature <id>` and emits
separate Host/Client compat modules that import only that runtime's feature
modules. The manifest itself is never imported by either runtime bundle.
