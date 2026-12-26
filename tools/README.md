# Tools

Standalone npm tools and CLIs live here. They are deliberately separate from
`packages/` (DSH plugin bundles) and `libs/` (shared libraries):

- a tool package is an ordinary npm package with its own `bin`/exports, build,
  tests and version;
- it must not depend on any `packages/` DSH bundle, and it declares no
  `dsh.bundle`, `dsh.client` or `engines.dsh`;
- its name describes its capability rather than this repository's product
  (no `enhancement` prefix).

## Packages

- [`dsh-typegen`](dsh-typegen/README.md) — generate a package's `types/` from
  that package's own `types.config.json`. TypeScript source lives in `src/`;
  the CLI `bin` points at the separately built `lib/` output. Per-package
  `types.lock.json` files pin the complete dependency graph for `npm ci`;
  `--update-lock` is the explicit refresh path.

## Dev dependency versions

Shared build/test tool versions (TypeScript, tsdown, Vitest, React test tools,
etc.) live in the `catalog:` section of the root `pnpm-workspace.yaml`.
Packages reference them with `"catalog:"`. Dependency versions that follow a
plugin's own DSH line, such as `@deepseek-ai/dsh-client-ui-primitives`, stay
declared in that plugin's `package.json`.
