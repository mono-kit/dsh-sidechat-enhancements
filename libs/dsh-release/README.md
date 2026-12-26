# @monozx/dsh-release

DSH plugin release utilities:

- semantic version helpers and `isDshVersionSupported`
- `readDshVersion(ctx)` for the running DSH release
- `findCompatibleRelease(...)` against npm metadata and each release's `support.json`
- `checkSelfUpdate` / `installSelfUpdate` with explicit package identity
- per-plugin `createUpdateReceiptStore(...)` for HMR-safe update handoff

The package has no React or DSH runtime dependency. Callers pass the plugin
package name, installed version and support range explicitly. It replaces the
former `@monozx/dsh-release-check` package.
