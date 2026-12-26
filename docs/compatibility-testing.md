# Real-DSH compatibility testing

Unit tests prove the compatibility wrappers and feature logic against declared
shapes. The compatibility matrix adds the missing layer: each package's current
build is loaded into real DSH Web clients across the DSH releases its own
`support.json` accepts.

The matrix is intentionally not a single repository-wide DSH version. A package
owns its support policy and its scenarios; the root owns the shared launch,
browser and reporting machinery.

## Components

| Path | Role |
| --- | --- |
| `packages/<name>/support.json` | The package's DSH support range, validated baseline and required companion plugins. |
| `packages/<name>/tests/dsh/**/*.spec.mjs` | Package-owned scenarios: locators, interactions, assertions and screenshot labels. |
| `tools/dsh-compat-matrix/src/matrix.mjs` | Resolves the support policy to concrete DSH and companion-plugin versions. The public package copies `src/` to `lib/` at build time. |
| `tools/dsh-compat-matrix/src/runner.mjs` | Creates a temporary `DSH_HOME`, installs the exact target CLI/plugins, starts the Web client, runs Chrome scenarios and collects evidence. |
| `tools/dsh-compat-matrix/src/mock-llm.mjs` | Deterministic local OpenAI-compatible provider used only in the temporary test profile. |
| `tools/dsh-compat-matrix/src/report.mjs` | Writes `report.json`, `summary.md`, `report.html` and a PR-ready `summary.png`. |
| `tools/dsh-compat-matrix/src/publish.mjs` | Publishes the summary image to the public `ci-artifacts` branch and creates/updates one PR comment. |

Only packages with a `support.json` enter the matrix. DSH-independent libraries
and tools stay in the normal unit suite. To bring a new enhancement package
into the matrix, add its `support.json` and at least one `tests/dsh/**/*.spec.mjs`
scenario.

## Running locally

```sh
# Unit tests for resolution, reports and publisher helpers
pnpm run test:matrix

# Build current packages and run PR-profile targets (baseline + newest supported)
pnpm run test:dsh-compat -- --package @monozx/dsh-sidechat-enhancements

# Run every published DSH release in supportedRange
pnpm run test:dsh-compat -- --profile full

# Investigate one exact target without resolving a range
pnpm run test:dsh-compat -- --dsh 0.3.0-rc.3 --slow-ms 5000
```

Useful options:

- `--profile pr` keeps the declared baseline and the newest published version in
  `supportedRange`; `--profile full` runs every published version in the range.
- `--dsh <version>` overrides version resolution for a local investigation.
- `--scenario <id>` filters package scenarios.
- `--out <dir>` chooses the evidence directory (default `.cache/dsh-compat/out`).
- `--skip-build` reuses the current `lib/` output; normal runs build selected
  packages first.
- `--keep-temp` keeps temporary DSH homes for debugging.

The runner never uses the `dsh` binary on `PATH` for a target. It invokes
`@deepseek-ai/dsh@<target>` through npm's cache and gives every target its own
`DSH_HOME`, temporary web profile, loopback port and browser context. It never
reads the real `~/.dsh` profile or credentials.

The model is always the local deterministic mock. The DSH Host, Client,
official plugins and the package under test are real.

## Scenario contract

No per-package config file is required. `support.json` owns the DSH version and
companion-plugin policy; the path and file suffix are the convention. Put real
DSH scenarios under the package's normal `tests/` directory:

```text
packages/<name>/
  support.json
  tests/
    *.spec.ts, *.spec.tsx     # existing Vitest unit tests
    dsh/
      *.spec.mjs             # real DSH client scenarios, run by this CLI
```

The existing Vitest configs include only `tests/**/*.spec.ts` and `.spec.tsx`,
so `.spec.mjs` files under `tests/dsh/` stay in the normal test directory
without being executed by unit tests. The CLI recursively discovers
`tests/dsh/**/*.spec.mjs` (and `.spec.js`).

Each scenario default-exports:

```js
export default {
  id: 'activity',
  feature: 'activity',
  timeoutMs: 150000,
  async run({ page, screenshot, note, slowMs }) {
    // Use accessible locators and actual user interactions.
    await screenshot('01-pending', 'Pending question: inline hint only')
    note('What this step proved')
  },
}
```

The context also carries `target`, `packageInfo`, `mock`, `outDir` and
`screenshotsDir`. `screenshot(id, label)` saves a full-viewport PNG under the
run's target directory and returns its report-relative path.

Guidelines:

- Assert user-observable behavior and feature activation; not just that a page
  loads. A built-in component can look correct while this package's feature was
  skipped by compat probing.
- Prefer accessible roles/labels and public DOM hooks owned by the feature.
  Do not make pixel/golden diffs the primary pass criterion; CSS and layout may
  change for legitimate reasons. Screenshots are primarily evidence and
  diagnosis.
- Wait for semantic states or locators with bounded timeouts; avoid fixed sleeps
  except small settle windows after selecting a tab or reloading.
- The runner fails a scenario on any uncaught page error or console error.
- Use the mock markers (`[MOCK:QUESTION]`, `[MOCK:SLOW]`, `[MOCK:UNREAD]`,
  `[MOCK:APPROVAL]`) only through real model/turn flows. Do not inject private
  client state to fake a feature result.

## Support policy resolution

`support.json` remains the single policy source used by release selection and
the matrix:

```json
{
  "dsh": { "baseline": "0.3.0-rc.2", "supportedRange": "^0.3.0-rc.2" },
  "requiredPlugins": {
    "@deepseek-ai/dsh-client-ui-sidechat": { "minimumVersion": "0.3.0-rc.2" }
  }
}
```

The resolver lists published `@deepseek-ai/dsh` versions, keeps those accepted
by `supportedRange`, and sorts them semantically. A companion plugin version is
chosen no newer than its DSH target and no older than the declared minimum,
preferring an exact same-version release. This avoids an accidental 0.4 plugin
on a 0.3 host and avoids a full cross product of plugin versions.

## CI and PR evidence

`.github/workflows/ci.yml` has a separate `dsh-compat` job:

- pull requests and pushes run the `pr` profile: declared baseline + newest
  supported release;
- the daily scheduled run (and manual dispatch) runs the `full` profile: every
  published release in `supportedRange`;
- the job builds current packages, runs the scenarios, uploads
  `dsh-compat-evidence` (`report.json`, `summary.md`, `report.html`,
  `summary.png`, screenshots) for 14 days, and exits non-zero on any failed
  result.

The test job has read-only repository permissions. A separate
`.github/workflows/dsh-compat-pr-comment.yml` runs after the `CI` workflow from
the trusted default branch via `workflow_run`, with `contents: write`,
`pull-requests: write` and `actions: read`. It downloads the artifact, copies
`summary.png` / `report.json` / `summary.md` to the `ci-artifacts` branch under
`pr-<number>/<run-id>/`, and upserts one bot-managed PR comment containing the
inline image and detailed results. The `ci-artifacts` branch is created on the
first publish if it does not exist.

Because `mono-kit/dsh-enhancements` is public, the comment can embed a public
`raw.githubusercontent.com/.../ci-artifacts/.../summary.png` URL. For a private
repository, raw URLs are not publicly renderable in PR comments and this step
would need an authenticated image host or a rendered artifact link instead.

The publisher never checks out or executes PR code with write permissions. If
the artifact is missing (for example, the matrix job failed before uploading),
it still updates the PR comment with a failure notice.

## Current coverage

`@monozx/dsh-sidechat-enhancements` owns the `activity` scenario at
`tests/dsh/activity.spec.mjs`. It verifies on each target that:

1. a pending question shows the inline hint and no left leading/yellow dot;
2. a running sidechat shows loading instead of an unread dot;
3. completion in an inactive sidechat shows the unread green dot and matching
   right-tab state;
4. reloading suppresses the legacy unread reminder (no old green dot returns);
5. the feature is really active and the page produces no console/page errors.

Add more scenarios per feature as compatibility seams are discovered. A new
DSH release inside a package's range automatically appears in the scheduled
full matrix.
