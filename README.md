# DSH enhancements

A pnpm workspace of independent [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness)
plugin bundles. Every directory under `packages/` is its own npm package with its own
version, build, DSH bundle patch and Host/Client entries. DSH's Plugins page sees and
manages each plugin directly; the workspace root is private and is not a plugin.

## Packages

- [sidechat-enhancements](packages/sidechat-enhancements/README.md) — automatic side-chat
  titles, the closed-side-chat add menu, official Side chat installation guidance and
  the macOS Web shortcut migration.

## Development

Node.js and pnpm are required. Run these from the repository root:

| Command | What it does |
| --- | --- |
| `pnpm install` | Install the workspace dependencies. |
| `pnpm run typecheck` | Type-check every package. |
| `pnpm test` | Run every package's tests. |
| `pnpm run build` | Build every package. |
| `pnpm run check:upstream` | Validate the [upstream gap ledger](upstream-ledger/README.md). |
| `pnpm upstream:status` | Show verified versions, package pins, and the published `@deepseek-ai/dsh` dist-tags. |
| `pnpm upstream:diff --from <ref> --to <ref> --dsh-repo <path>` | Summarize changed upstream target packages and which ledger entries need review. |

Target one package with pnpm's filter instead of the recursive defaults:

```sh
pnpm --filter @monozx/dsh-sidechat-enhancements run build
```

Installing a plugin means installing its own package, for example:

```sh
dsh plugin --profile web add ./packages/sidechat-enhancements
```

## Upstream gap ledger

[upstream-ledger](upstream-ledger/README.md) records every workaround or feature gap that
exists because the official package currently lacks a capability. Entries are grouped by
the package directory name; the version check reads each package's own `types.config.json`.

## License

MIT © mono-kit contributors. See [LICENSE](LICENSE).
