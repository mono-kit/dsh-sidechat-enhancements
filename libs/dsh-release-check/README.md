# @monozx/dsh-release-check

Find the newest published npm release of a DSH plugin whose own `support.json`
accepts the running DSH version. The check talks only to npm metadata and
package files; it does not require DSH or DSH's Plugin Manager. It performs no
installation.

## Usage

```ts
import { findCompatibleRelease } from '@monozx/dsh-release-check'

const result = await findCompatibleRelease({
  packageName: '@monozx/dsh-sidechat-enhancements',
  dshVersion: '0.4.0-alpha.1',
  installedVersion: '0.3.1', // omit to find the newest compatible release
})

if (result.status === 'found') {
  console.log(result.release.version, result.release.support.supportedRange)
}
```

The result is one of:

- `found` — the newest release whose `support.json` supports `dshVersion`
  (and is newer than `installedVersion` when supplied). `release` contains the
  package name, version, normalized registry and parsed support policy.
- `none` — no candidate supports the running DSH version. `latestVersion` is
  the npm `latest` dist-tag observed during the lookup, when present.
- `error` — invalid input, unavailable metadata, an invalid support document
  or a transport failure. Callers should treat this as advisory and show no
  install action.

## How compatibility is decided

1. Fetch the package packument from the npm registry and keep valid,
   non-deprecated versions that declare `dsh.bundle`.
2. Sort the candidates newer than the installed version by semantic-version
   precedence, newest first. Prereleases are not excluded: the release's own
   range decides whether they support the running DSH prerelease.
3. Read each candidate's own `support.json` from its pinned npm version, trying
   jsDelivr and then unpkg. A candidate is returned only when
   `dsh.supportedRange` accepts the running DSH version. npm `dist-tags` are
   never used as the compatibility decision.

`dsh.supportedRange` supports an exact version or a caret range such as
`^0.3.0-rc.2`; 0.x caret rules stop before the next minor release. The returned
`support` also exposes optional `baseline` and `requiredPlugins` metadata for
callers that need to enforce further conditions.

## Options and transport

| Option | Default | Purpose |
| --- | --- | --- |
| `packageName` | required | npm package name to inspect. |
| `dshVersion` | required | Running DSH version to match. |
| `installedVersion` | none | Only consider releases newer than this version. |
| `registry` | `https://registry.npmjs.org/` | Registry serving the packument. |
| `supportFile` | `support.json` | Package-relative policy file. |
| `supportBaseUrls` | jsDelivr, then unpkg | Origins tried for each candidate's policy file. |
| `fetch` | `globalThis.fetch` | Injectable fetch-compatible transport. |
| `signal` | none | Cancels the whole lookup. |
| `timeoutMs` | `10000` | Overall time budget. |

Failures never throw for transport or metadata problems; they return
`{ status: 'error', reason }`. A candidate whose policy file returns 404 is
skipped so an older compatible release can still be found.
