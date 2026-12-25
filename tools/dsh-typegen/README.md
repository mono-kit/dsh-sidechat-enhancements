# @monozx/dsh-typegen

Generate one package's vendored DSH declaration tree from that package's own
`types.config.json`.

The tool is a development CLI, not a DSH plugin. It keeps each package's
official-package pins independent: `--package .` reads `<package>/types.config.json`
and writes `<package>/types/`.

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
`--force`, `--help`.

- Exit 0: generated or up to date.
- Exit 1: `--check` found a difference from `types/`.
- Exit 2: config, install, or other setup failure.

`types/` and `.cache/` stay package-local and git-ignored. The generator
version and config hash are recorded in `types/versions.json`; a matching
manifest makes `--package .` a no-op unless `--force` is passed.
