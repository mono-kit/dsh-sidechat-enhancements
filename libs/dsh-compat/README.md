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
`remote` event bus and the `remote:pluginManager` namespace.

## Build helper

The unified plugin build uses `wrappedEntry()` from
`@monozx/dsh-compat/build` to generate a build-only entry that wraps the
plugin's named `apply` export. Plugin source and tests remain standard DSH code;
no per-plugin compatibility configuration is needed and `inject`, `Config` and
other named exports are preserved.

```ts
entry: [wrappedEntry('src/index.ts', { target: 'host', root: import.meta.dirname })]
```
