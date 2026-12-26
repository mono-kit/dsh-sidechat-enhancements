# Architecture: product bundles outside, feature probes inside

## Boundary

DSH-facing units are **product plugin bundles**, not internal features.

- One DSH row, one Host entry and one Client entry serve every feature of
  “Side chat enhancements”.
- Features inside that bundle probe and degrade independently.
- A feature becomes its own bundle only when users need to install, enable or
  remove that product capability independently.
- The generic library holds only domain-independent mechanics. A product-specific
  flow is not generalized until a second real consumer exists.

## Packages

```
packages/dsh-sidechat-enhancements   one DSH plugin bundle: side-chat features
packages/dsh-enhancements            optional management UI for real bundles
libs/dsh-compat                      DSH-shaped context wrapper, API/capability checks + build helper
libs/dsh-release                     DSH/npm version lookup, self-update and update receipts
libs/dsh-notices                     notice instances/order center, update-warning policy + generic UI
tools/*                              standalone CLI/tool packages
```

- `packages/` are the only published DSH bundles. `libs/` and `tools/` declare no
  `dsh.bundle`, `dsh.client` or `engines.dsh`.
- Enhancement bundles do not depend on the manager or on one another.
- The manager lists real DSH plugin bundles in a static catalog (currently just
  `@monozx/dsh-sidechat-enhancements`) and calls DSH's Plugin Manager Remote for
  every state change. It keeps no second copy of enablement state.
- Enhancement feature modules stay inside their bundle: `src/auto-title`,
  `src/client/install-guide`, `src/client/sidechat-shortcut-setting.ts` and
  `src/client/sidechat/tabs.module.css` are implementation details, not packages.

## Runtime compatibility

Every DSH bundle here omits `engines.dsh` and `@deepseek-ai/dsh*` peer dependency
ranges. The side-chat bundle's 0.3.1 line is built against the DSH 0.3.0-rc.2 API
shapes. Compatibility is decided per feature at startup, never by comparing release
numbers.

The side-chat bundle also publishes an npm dist-tag `dsh-<major>.<minor>` for each
DSH release line it supports. Its unsupported-DSH warning detects available releases
through `@monozx/dsh-release`: it reads the npm package metadata and each
candidate's own `support.json`, then returns the newest release whose
`dsh.supportedRange` accepts the running DSH version. Dist-tags are release metadata,
not the compatibility decision, and DSH's `engines.dsh` field is neither required
nor consulted. DSH's Plugin Manager is used only to confirm that the installation
is registry-updatable and to perform the chosen update; local `file:`/`link:` and
Git installs keep the warning without an install action.

The merged bundle's root Host and Client `apply` functions require no optional
service themselves. Each feature is mounted in its own `ctx.inject([...], ...)`
scope:

- **Automatic titles (Host)** inject `sessionTitle`, verify its methods and the
  provider-registration shape, then mount. A changed structure logs a skip and
  registers no listener; another feature is not affected.
- **Official Side chat installer (Client)** injects `remote`, `slots`, `locale`
  and `sidebarRightTabs`, verifies the methods it uses, then registers its panel,
  toast and guide. If the whole service group is missing, that feature stays
  dormant; if a present API is wrong, its probe logs the skip.
- **Shortcut migration (Client)** injects only `shortcuts` and verifies
  `edit`/`describeBinding`. It runs even when the installation guide is skipped.
- **Right-sidebar tab styling** is a static CSS module. When the DOM anchors are
  absent its selectors are inert; it has no runtime service contract.

`@monozx/dsh-compat` supplies `evaluateCapabilities`, `methodsCheck`,
`formatCapabilityFailures`, `guardSync`/`guardAsync` and the feature capability
checks alongside the Context wrapper and status store. It imports no DSH runtime
modules so it can be bundled into Host and Client artifacts. `@monozx/dsh-notices`
owns notice centers/managers, dismissal-aware release-warning policy and reusable
React overlay/update-panel components; `@monozx/dsh-release` owns DSH/npm release
versions, self-update orchestration and HMR receipts. It knows nothing about Side chat, Session titles,
plugin names or versions. Product flows such as the official Side chat installer remain private
to their plugin bundle. Only when a second real consumer needs the same installer
behavior should a generic component be extracted, parameterized by caller-owned
package name, version source/requirements, health checks, install/activate
actions and localized status copy.

`@monozx/dsh-notices` supplies per-plugin `NoticeCenter` instances, a multi-source
manager for stable ordering across registered centers, dismissal storage and the
generic release/compatibility update-notice policy. Its root entry remains
render-free and has no module-level singleton across bundles. The separate `./ui`
entry provides the reusable React notice host and compatibility/update panel and
injects its own styles when loaded. A plugin or shell owns its manager/center
instances and projects its own sources and localized copy into them.

## Build-time wrapping

`@monozx/dsh-compat` is a plain npm library, not a DSH plugin. The shared build
helper `wrappedEntry()` generates a build-only entry for each plugin half; the
generated entry imports and re-exports the plugin's original module, then wraps
the named `apply(ctx, config)` so the plugin receives a transparent,
DSH-shaped Context wrapper. `inject`, `Config`, other named exports, async apply
and returned disposers stay intact. There is no per-plugin wrapper
configuration: every DSH plugin built by the unified preset is wrapped.

`wrapDshContext` keeps the standard DSH API shape. `ctx.sessionTitle`,
`ctx.slots`, `ctx.locale`, `ctx.shortcuts`, `ctx.sidebarRightTabs` and
`ctx.get()` for associated Remote namespaces still mean what they mean to DSH.
The wrapper accepts both the DSH 0.3.x dot spelling (`remote.session`) and the
DSH 0.4.0 colon spelling (`remote:session`). Before a
`ctx.inject(deps, callback)` callback runs, the wrapper checks the adapted
services' live method shapes and skips only that callback with a log line when a
contract is broken; callback contexts are wrapped too. `ctx.get()` returns
`undefined` for an adapted Remote namespace missing required methods, so
optional features degrade as if it were absent. The checks compare live runtime
objects, never DSH version numbers. It never translates one API shape into
another: an unrecognised shape is incompatible.

Each plugin keeps one hand-written `src/compat.manifest.ts` manifest declaring both
runtime halves (`host`/`client`) with each feature's `policy` and `requires`.
`scripts/generate-compat.mjs` scans exported functions carrying a
`@compat-feature <id>` JSDoc marker and emits target-specific
`src/compat.host.ts` / `src/client/compat.client.ts` files that import only
that half's feature modules and bind each `mount`. Entries import only their
generated half and call `runCompat(ctx, compat)`. The generator rejects missing,
duplicate or mismatched markers and `--check` detects stale outputs; package
tests compare marker ids and generated feature keys.
Only declared `requires` and `capabilities` are checked/managed: undeclared or unknown API usage
passes through with the original DSH behavior (features stay responsible for it)
rather than being fail-closed. Business feature functions remain standard DSH code
and never import the compat layer. The gate mounts each feature in its own
Cordis child Fiber, retains the Fiber for cleanup, preflights the live contract
of `requires`, runs an optional fallback when the primary contract is
unavailable, invokes the per-feature hooks, and disposes that Fiber on failure.
An optional feature that cannot be satisfied is skipped; an unavailable `core`
feature blocks the whole plugin before any business feature mounts.

`requires` is also the Cordis injection list, so it only contains service names.
A feature narrows its contract with `capabilities.required`, a map from a
Context dot path to the methods it calls (for example
`'uiSession.sessionStatus': ['getSnapshot', 'subscribe']`). Missing paths or
methods fail that feature with the exact path in the reason. `capabilities.optional`
records methods the feature can live without: absence is allowed, but a present
non-function is rejected before mount. This keeps service-level checks to shared
baselines instead of making every feature accept a union of methods from past
and future DSH versions. The manifest generator copies these literal contracts
into the generated compat wiring.

API usage is additionally scanned with the TypeScript AST by
`scripts/check-api-usage.mjs` (`pnpm run check:api`), which compares literal
`ctx.get(...)` / `ctx.get.bind(ctx)(...)`, `ctx.inject([...])`, `requires: [...]`
and `ctx.<service>` accesses with the checker table. It reports unknown names so
they can be reviewed or given a checker; the runtime still passes undeclared
names through with original DSH behavior. The scan is advisory about dynamic
or aliased calls that it cannot resolve.

Checks verify the API surface a feature actually uses. Shape-preserving semantic
changes cannot be detected by a probe; the upstream gap ledger remains the
maintenance signal for those, together with tests against real DSH releases.
The [testing strategy](testing.md) maps these boundaries to package-owned
capability suites, shared-library contracts and ledger-linked tests.

## Management UI

`@monozx/dsh-enhancements` registers a `plugins.bundle.settings` list entry and
renders it only when the open Plugins page is its own bundle. For each catalog
entry it shows state from `remote:pluginManager.listBundles({})` and offers
Install, Enable, Disable and (confirmed) Uninstall, calling `installBundle`,
`setBundleEnabled` and `removeBundle` respectively. It refreshes on
`plugin-manager/changed` and shows an unavailable notice if the Remote or a
needed method is absent.

DSH's own `Running` state only means a bundle mounted. A feature can skip itself
after mounting; its skip reason is logged by the owning bundle. Reporting
per-feature capability status into the manager would be a separate increment.

## Workspace

`pnpm-workspace.yaml` includes `packages/*`, `libs/*` and `tools/*`, and holds a
`catalog:` of shared dev-tool versions (TypeScript, tsdown, Vitest and related
 testing/build dependencies). Each plugin package declares the tools it uses with
`catalog:` references; dependencies that follow a plugin's own DSH line stay
local to that plugin.

Each DSH plugin keeps its own `types.config.json` as the per-package type source
and upstream pin. The shared TypeScript CLI `tools/dsh-typegen` (`@monozx/dsh-typegen`)
reads it via `--package <dir>`; the package's `src/` holds TS sources and the
separately built `lib/` holds the executable CLI. Moving the generator does not
merge the pins: different plugins can follow different DSH versions. CI checks
that built `lib` outputs stay current. Every package with generated types also
commits a `types.lock.json`; normal generation installs that complete graph with
`npm ci`, so optional peers and transitive dependencies cannot float with new
upstream prereleases. `--update-lock` is the only path that resolves a fresh graph
and is followed by committing the lockfile together with the explicit pin change.

The upstream ledger is package-owned data: any workspace package may keep
`<package>/upstream-ledger/*.yaml` beside its code. `code` paths are relative to
that package, and `verified` is checked against the same package's pins
(`types.config.json`, or an optional flat `upstream-pins.json` for packages
without generated types). The repository root keeps only the shared template,
documentation and scripts; `scripts/check-upstream-ledger.mjs`,
`upstream-status.mjs` and `upstream-diff.mjs` discover every package-owned
ledger, so status and review still aggregate across the workspace. Internal
feature directories do not get their own ledger roots.
