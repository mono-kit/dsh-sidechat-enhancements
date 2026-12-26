# @monozx/dsh-typegen

Generate one package's vendored DSH declaration tree from that package's own
`types.config.json`.

The tool is a development CLI, not a DSH plugin. It keeps each package's
official-package pins independent: `--package .` reads `<package>/types.config.json`
and writes `<package>/types/`. Each package also commits
`<package>/types.lock.json`, which pins the complete npm dependency graph
(including transitive and optional peer packages) used to build those types.

## Development and build outputs

- `src/` contains the TypeScript source (`cli.ts`, `arguments`, config,
  declaration helpers and the generator).
- `lib/` contains the compiled JavaScript and declarations emitted by
  `tsc -p tsconfig.build.json`. The package `bin` and public `exports` point at
  `lib/`, never at `src/`.
- Tests run the TypeScript source through Vitest.

```sh
pnpm --filter @monozx/dsh-typegen run typecheck
pnpm --filter @monozx/dsh-typegen run test
pnpm --filter @monozx/dsh-typegen run build
```

## Usage from a workspace package

```json
{
  "scripts": {
    "gen:types": "dsh-typegen --package .",
    "check:types": "dsh-typegen --package . --check"
  },
  "devDependencies": {
    "@monozx/dsh-typegen": "workspace:^"
  }
}
```

CLI flags: `--package <dir>` (default: current directory), `--check`,
`--force`, `--update-lock`, `--help`.

- Exit 0: generated or up to date.
- Exit 1: `--check` found a difference from `types/`.
- Exit 2: config, install, or other setup failure.

`types/` and `.cache/` stay package-local and git-ignored. The generator
version, config hash and lock hash are recorded in `types/versions.json`; a
matching manifest makes `--package .` a no-op unless `--force` is passed.

## Reproducible installs and lock refreshes

Normal generation and `--check` copy the committed `types.lock.json` into the
throwaway work directory and install it with `npm ci --ignore-scripts --no-audit
--no-fund`. They do not resolve fresh package versions. A missing lockfile,
changed lockfile hash, stale config or incompatible lock fails instead of
silently picking a different dependency graph.

Updating pins is an explicit action:

```sh
dsh-typegen --package . --update-lock
```

That command removes the throwaway lock/node_modules, runs npm once without a
lockfile to resolve from the configured registry, writes
`<package>/types.lock.json`, regenerates `types/` and records the new lock
hash in `types/versions.json`. Workspace packages expose this as
`pnpm run gen:types:lock`. Review and commit `types.lock.json` together with
the pin change; never pass `--check` with `--update-lock`.
