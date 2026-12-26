# DSH enhancements

A pnpm workspace of independent [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
packages. The root is private and is not a plugin.

## Layout

| Directory | Contents |
| --- | --- |
| `packages/` | DSH plugin bundles. Each one has its own version, build, patch, Host/Client entries and can be installed, enabled, disabled and removed on its own. |
| `libs/` | Publishable generic npm libraries. They are not DSH bundles and do not carry the `enhancement` name. |
| `tools/` | Standalone npm tools/CLIs, independent of the DSH plugin packages. |
| `scripts/`, `upstream-ledger/` | Private maintenance scripts, plus the shared ledger documentation and template. Ledger entries live inside each owning package under `upstream-ledger/`. |

## Packages

### Management

- [dsh-enhancements](packages/dsh-enhancements/README.md) — control panel for the
  repository's DSH plugin bundles. Open its Plugins detail page to see installed state
  and install, enable, disable or remove each bundle through DSH's own Plugin Manager.
  Its catalog lists real DSH plugin bundles, currently
  `@monozx/dsh-sidechat-enhancements`.

### Enhancement plug-ins

- [dsh-sidechat-enhancements](packages/dsh-sidechat-enhancements/README.md) — one DSH
  plugin bundle with several internal features: automatic side-chat titles, official
  Side chat installation guidance and version status, wider right-sidebar tabs, and a
  Web macOS shortcut migration.

The side-chat bundle's 0.3.1 line is built against DSH 0.3.0-rc.2 and declares no
`engines.dsh` or DSH peer dependency range. Inside its one Host/Client entry, each
feature still gets its own Cordis injection scope and capability probe: an incompatible
Session title structure skips only the automatic titles; unavailable slot/remote APIs
skip only the installation guide; a missing shortcut service skips only the shortcut
migration. Users install, enable and remove it once as “Side chat enhancements”.

Do not split internal features into separate DSH packages merely because they can fail
independently. A feature becomes its own bundle only when users need to install or
toggle that product capability independently.

### Libraries

- [@monozx/dsh-compat](libs/dsh-compat/README.md) — DSH-shaped runtime compatibility
  wrappers, capability checks, status store and a zero-config build helper. The unified
  plugin build wraps every named `apply` export so feature source keeps using standard
  DSH APIs; no per-plugin wrapper configuration is needed.
- [@monozx/dsh-release](libs/dsh-release/README.md) — reads the running DSH version,
  resolves the newest npm release whose own `support.json` accepts it, orchestrates
  self-updates through DSH Plugin Manager and carries per-plugin update receipts.
  It reads npm metadata and package files directly, without DSH or its Plugin Manager.
- [@monozx/dsh-notices](libs/dsh-notices/README.md) — notice centers and multi-source
  instance/order management, reusable notice/update-warning policy (dismissal-aware
  background checks and update feedback), and a React UI entry with the generic notice
  host and compatibility/update panel.

### Tools

- [@monozx/dsh-compat-matrix](tools/dsh-compat-matrix/README.md) — real-DSH
  compatibility test runner and PR evidence publisher. It resolves each
  package's `support.json`, boots isolated versioned DSH Web clients, runs
  Playwright scenarios against a deterministic local model, and publishes the
  result summary to pull requests.
- [@monozx/dsh-typegen](tools/dsh-typegen/README.md) — shared developer CLI that reads
  one package's own `types.config.json` and generates its `types/`. It is developed in
  TypeScript under `src/`; its executable entry is the separate built `lib/` output.
  Shared dev-tool versions live in the pnpm `catalog:` at the workspace root, while
  each plugin keeps its own `types.config.json` and committed `types.lock.json`.

## Development

Node.js and pnpm are required. Run these from the repository root:

| Command | What it does |
| --- | --- |
| `pnpm install` | Install the workspace dependencies. |
| `pnpm run typecheck` | Type-check every package. |
| `pnpm test` | Verify every package has a test script and `tests/` suites, then run every package's tests. |
| `pnpm test:affected` | Run tests for changed packages and their transitive dependents (`--base <ref>` for branch comparison, `--list` to preview). |
| `pnpm run test:matrix` | Unit-test the real-DSH compatibility matrix resolver, report renderer and PR evidence helpers. |
| `pnpm run test:dsh-compat` | Run package-owned scenarios against real DSH Web clients (PR profile by default; see [compatibility testing](docs/compatibility-testing.md)). |
| `pnpm run build` | Build the type generator, then every package. |
| `pnpm run check:types` | Install each package's committed `types.lock.json` with `npm ci`, regenerate types, and verify they match `types.config.json`. |
| `pnpm run check:upstream` | Validate the [upstream gap ledger](upstream-ledger/README.md). |
| `pnpm run test:ledger` | Validate the ledger gate itself: UX contracts, keep decisions, and retirement evidence rules against temporary fixtures. |
| `pnpm run test:release` | Test release planning, version resolution, and changelog helpers. |
| `pnpm run check:api` | Scan plugin sources with the TypeScript AST and report DSH API names without a compat checker. |
| `pnpm run gen:compat` | Generate the Host/Client compat wiring from each package's single `src/compat.manifest.ts` manifest and `@compat-feature` markers. |
| `pnpm run check:compat` | Fail when the generated compat wiring is missing or stale. |
| `pnpm upstream:status` | Show verified versions, package pins, and the published `@deepseek-ai/dsh` dist-tags. |
| `pnpm run release:tag:sidechat` | After publishing, add `dsh-<major>.<minor>` npm dist-tags for the side-chat enhancement from its `support.json` baseline (`--dry-run` and `--line` supported). |
| `pnpm release <package> <patch\|minor\|major\|x.y.z>` | Bump one publishable workspace package, regenerate its changelog, run release checks and build, commit, tag `<package>@<version>`, and push (`--dry-run` previews without editing). |
| `pnpm run release:publish <package>@<version>` | Publish the tagged package version if missing from npm, run its tag-release hook, verify registry dist-tags, and check a clean npm install. |
| `pnpm upstream:diff --from <ref> --to <ref> --dsh-repo <path>` | Summarize changed upstream target packages and which ledger entries need review. |

Target one package with pnpm's filter:

```sh
pnpm --filter @monozx/dsh-sidechat-enhancements run build
```

Tests follow the product boundary: each workspace package owns its capability
suite, and `pnpm test` orchestrates all of them. See
[docs/testing.md](docs/testing.md) for the layering, affected-package rules,
shared-library coverage and upstream-ledger retirement workflow.

Install the side-chat enhancement plugin:

```sh
dsh plugin --profile web add ./packages/dsh-sidechat-enhancements
```

Or install the manager bundle and use its Plugins detail page to install the others.
The manager does not embed or depend on any enhancement bundle, so installing or
removing it never changes an enhancement's lifecycle.

## Upstream gap ledger

[upstream-ledger](upstream-ledger/README.md) holds the shared documentation and template.
Each workspace package can own ledger entries beside its code under
`<package>/upstream-ledger/`; a record's `code` paths are relative to that package. The
checker discovers every package-owned ledger and compares each entry's verified versions
with that package's own pins: its `types.config.json`, or an optional
`upstream-pins.json` for packages without generated types.

## License

MIT © mono-kit contributors. See [LICENSE](LICENSE).
