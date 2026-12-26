# Testing strategy

## Goals

Tests follow the same ownership as the product code: each package owns the
tests for its own capabilities, and the workspace root only orchestrates and
checks completeness. A capability test is not a mirror of a function; it
exercises the contract a user or another package depends on, including the
paths where the runtime says no.

Every active feature should answer these questions in its package tests:

1. **Primary path** — with a supported runtime shape, the feature mounts and
   produces its observable behavior.
2. **Degraded path** — when one required service is missing or has a changed
   shape, only that feature is skipped/falls back, with the reported reason;
   sibling features and the rest of the plugin keep working.
3. **Failure path** — rejected promises, failing RPCs, thrown fallbacks and
   failed mounts become observable failures and clean up their own Fiber.
4. **Lifecycle** — disposal removes listeners, slots and timers; repeated or
   concurrent actions stay single-flight/idempotent where the feature promises
   that.
5. **User-facing state** — rendered labels, buttons and status transitions
   match the runtime state; locale completeness is checked separately.

Static/generated wiring is guarded by checks instead of duplicated tests:
`check:compat` for generated Host/Client wiring, `check:api` for API names
without a compat checker, and `check:upstream` for the gap ledger.

## Layers

### 1. Shared library contracts

`libs/dsh-compat`, `libs/dsh-release`, `libs/dsh-notices` and
`tools/dsh-typegen` have no
DSH bundle lifecycle. Their tests cover the generic mechanics that every plugin
depends on:

- unknown requirements pass through rather than failing closed;
- a present but malformed service is rejected by `runCompat`, with
  `onDisabled`/fallback and Fiber disposal;
- synchronous and asynchronous mount failures, throwing fallback/hook code,
  core-feature blocking, and disposer cleanup;
- Remote namespace filtering when a method disappears from an adapted service;
- build-entry generation and type-generator CLI/config behavior.
- npm packument and support.json release selection, prerelease range matching,
  metadata-origin fallback, timeouts and cancellation for release checks.

These tests must run without a real DSH process and must not import product
features. They are the first place to add a test when a shared behavior changes.

### Real-DSH compatibility matrix

The unit layers above use declared shapes. A separate real-client layer checks
each enhancement package's current build against the DSH versions its own
`support.json` accepts, using an isolated `DSH_HOME`, the exact versioned CLI,
official companion plugins and headless Chrome. See
[docs/compatibility-testing.md](compatibility-testing.md) for the runner,
scenario contract, support-policy resolution, CI schedule and PR evidence flow.

### 2. Package capability suites

Every workspace package under `packages/`, `libs/` and `tools/` owns a
`scripts.test` and at least one test file under `tests/`. The package's test
script is its complete automated suite, not a subset:

```sh
pnpm --filter @monozx/dsh-sidechat-enhancements test
```

Product packages drive real feature entry points with fake DSH services; for
example the install-guide suite covers state classification, the guide and
panel rendering, Remote calls, version mismatch/update, single-flight and
activation timers. `compat-registration.spec.ts` and `apply.spec.ts` guard
that every feature is declared and can degrade without taking down the bundle.

Current dedicated capability suites:

| Package | Capability / ledger link | Dedicated tests |
| --- | --- | --- |
| `packages/dsh-sidechat-enhancements` | automatic title (`sidechat-auto-title`) | `tests/host.spec.ts`, `tests/title.spec.ts`, `tests/title-refresh.spec.ts` |
| | official Side chat install guide (`official-sidechat-install-guide`) | `tests/install-official.spec.ts`, `tests/install-guide*.spec.*`, `tests/health.spec.ts`, `tests/notices.spec.ts` |
| | macOS Web shortcut migration (`sidechat-shortcut-web-macos`) | `tests/sidechat-shortcut-setting.spec.ts` |
| | right-sidebar tab width (`sidechat-tab-min-width`) | `tests/tab-width.spec.ts` |
| | right-sidebar plus menu for closed sidechats (`sidechat-closed-history-menu`) | `tests/closed-history-menu.spec.tsx`, `tests/add-tab-menu.spec.tsx`, `tests/popup-menu-list.spec.tsx`, `tests/sidechat-menu-actions.spec.ts` |
| `packages/dsh-enhancements` | manager panel: catalog state, install/enable/disable/uninstall calls, unavailable Remote | `tests/manager-logic.spec.ts`, `tests/manager-ui.spec.tsx`, `tests/apply.spec.ts` |
| `libs/dsh-compat` | runtime checks, capability issues, transparent context wrapper, feature gate, build helper | `tests/runtime-checks.spec.ts`, `tests/issues.spec.ts`, `tests/compat.spec.ts`, `tests/define-compat.spec.ts`, `tests/build.spec.ts` |
| `libs/dsh-release` | DSH/npm release lookup, self-update identity and update receipts | `tests/release-check.spec.ts`, `tests/semver.spec.ts`, `tests/dsh-version.spec.ts`, `tests/self-update.spec.ts`, `tests/update-receipt.spec.ts` |
| `libs/dsh-notices` | notice centers/managers, dismissal storage, update-warning policy | `tests/notices.spec.ts`, `tests/manager.spec.ts`, `tests/warning-dismissal.spec.ts` |
| `tools/dsh-typegen` | shared type generator CLI/config/declarations/locked installs | `tests/args.spec.ts`, `tests/config.spec.ts`, `tests/declarations.spec.ts`, `tests/generator.spec.ts` |

Tests that cover several features (manifest completeness, locale dictionaries,
apply wiring) stay in package-level shared files; a feature's dedicated
ledger tests list only files that can be deleted with that feature.

### 3. Root orchestration and affected tests

The root package exposes:

| Command | Purpose |
| --- | --- |
| `pnpm test` | Check every workspace package has a `test` script and at least one test file, then run every package's `test`. |
| `pnpm test:affected` | Run tests for packages touched by staged, unstaged or untracked changes against `HEAD`. |
| `pnpm test:affected --base <git-ref>` | Same, comparing against `merge-base(<git-ref>, HEAD)` to include committed branch changes. |
| `pnpm test:affected --list` | Print the selected packages without running tests. |

`test:affected` builds the workspace dependency graph from package.json
(`dependencies`, `devDependencies`, `optionalDependencies`, `peerDependencies`)
and selects the owning package plus all transitive reverse dependents. For
example a change in `libs/dsh-release` selects `libs/dsh-notices` and the
sidechat package, and is the reason common-library changes cannot silently skip
downstream tests. Root files that configure the
whole workspace (`package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml`,
`scripts/`, root Vitest/TypeScript config) select every package.

`test:affected` is a local feedback tool; CI deliberately runs the complete
`pnpm test` suite first, so an incomplete path map cannot hide a failure from
CI. Package scripts use `vitest run` without `--passWithNoTests`, so removing
all tests from a package fails both its own script and the root check.

### 4. Real DSH acceptance

High-risk integration changes (compat gate shape changes, plugin manager
Remote changes, version/update flows, upgrade pins) still deserve a run against
a real DSH client in an isolated temporary `DSH_HOME` and custom profile. Keep
the production profile and port 3080 untouched. For fault injection, prefer a
temporary package copy whose entry wrapper only supplies malformed services or
an isolated child context; never edit the product artifact for an acceptance
run. Capture screenshots or logs as evidence, then stop the server and remove
temporary profiles/harnesses.

These browser runs are acceptance evidence, not a replacement for package
capability tests: they are slower, depend on a built DSH checkout, and need
manual fault setup. Promote a scenario into CI only after it has a stable,
self-contained harness.

## Upstream gap ledger and tests

Every active ledger entry declares the dedicated tests that protect its gap:

```yaml
tests:
  - "tests/host.spec.ts"
  - "tests/title.spec.ts"
```

`tests` paths are relative to the owning package and live under `tests/`.
`pnpm run check:upstream` fails when an active entry has no `tests`, when a
listed path does not exist, or when it contains no test files. It also fails
when a retired entry still has test paths: when the official capability makes
the workaround unnecessary, delete the implementation and those dedicated tests
in the same change, set `tests: []`, mark `status: retired` and record
`retiredIn`. `pnpm upstream:diff` prints the tests attached to entries that
need review, so a retire review includes the test cleanup.

Ledger entries additionally carry a `ux` contract: `ux.value` names the
user-visible experience to protect, and `ux.retireBar` names the observable
bar official behavior must meet before retirement. Functional coverage alone
is not a retirement reason. When `officialCoverage` is `partial` or
`equivalent`, the entry must also record `ux.officialShortfall` (where the
official flow is farther, slower, or loses management affordances),
`keepReason`, and `recheckWhen`. Retired entries must record `retirement`
with a `reason` and `summary`; claiming `upstream-experience-parity` also
requires `parityEvidence` from an actual client comparison. `pnpm run
check:upstream` enforces these fields, and `pnpm run test:ledger` verifies the
gate itself against temporary ledger fixtures.

## CI order

CI runs the complete workspace, not affected selection:

1. `pnpm run check:compat`
2. `pnpm run typecheck`
3. `pnpm run check:upstream`
4. `pnpm run test:ledger` (ledger gate regression tests)
5. `pnpm test` (layout check + all package capability suites)
6. `pnpm run build`
7. `pnpm run check:api`
8. committed `lib/` outputs must match a fresh build

Keep the ledger check before tests so a missing or stale ledger test link fails
before test execution; keep the build diff check last so generated artifacts
are compared with the source that produced them.

## Future ideas

- Add a real-DSH smoke job (isolated profile, pinned DSH checkout) for release
  tags, separate from the fast Node test job.
- Record a capability matrix in PR descriptions for high-risk feature changes:
  primary / degraded / failure / lifecycle / UI, with the test file or manual
  evidence for each.
- When a feature is retired, use `upstream:diff` as the checklist for code,
  tests, locales and docs, and treat the removed test files as part of the
  retirement diff rather than later cleanup.
- If more packages gain ledgers, consider a shared root fixture for temporary
  DSH profiles, but keep feature-specific fixtures inside the owning package.
