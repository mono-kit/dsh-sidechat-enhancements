# Releasing workspace packages

Every public package in `packages/`, `libs/`, and `tools/` is released independently from the repository root.

## Local release command

Start from a clean `main` that is in sync with `origin/main`:

```sh
pnpm release <package> <patch|minor|major|x.y.z>
pnpm release <package> patch --dry-run   # preview only
```

`<package>` accepts the full name, short name, or workspace directory, for example
`dsh-compat`, `@monozx/dsh-compat`, or `libs/dsh-compat`.

Keyword bumps use that package's newest reachable release tag when it is stable. If the manifest has already been prepared to the same target version, it is reused. An exact version is also accepted; a package with no tag yet may first release its current manifest version.

Prerelease versions must be passed explicitly, for example `pnpm release dsh-compat 0.1.1-alpha.0`. They publish to the npm dist-tag named by the first prerelease identifier (`alpha` in that example); the release tooling does not explicitly update `latest` or a sidechat `dsh-*` tag. npm may still set `latest` to the first version of a brand-new package when no stable release exists yet. Keyword bumps require a stable base version; after a prerelease, pass the final stable version explicitly (for example `0.1.1`). A package with no tag may start with a prerelease of its current manifest core version, such as `0.4.0-alpha.0` for manifest `0.4.0`.

The command:

1. Writes the new `version` to the package's `package.json`.
2. Regenerates the package's `CHANGELOG.md` from Conventional Commits that touched that package directory since its previous tag.
3. Runs the release checks and `pnpm run build`.
4. Fails if tracked files outside that package's `package.json`, `CHANGELOG.md`, and `lib/` changed.
5. Commits `chore(release): <short-name> v<version>`.
6. Creates the annotated tag `<short-name>@<version>`.
7. Atomically pushes `main` and the tag.

GitHub Releases for prerelease versions are marked as prereleases.

## Changelog

Each package owns `CHANGELOG.md`. Release notes are grouped as Breaking Changes, Compatibility, Added, Changed, Fixed, Performance, Documentation, Reverts, or Other Changes. Commit links and compare links point at the monorepo repository. `CHANGELOG.md` keeps an empty `Unreleased` heading at the top. Internal-only Conventional Commit types (`chore`, `test`, `build`, `ci`, `style`) are omitted from the changelog.

Use Conventional Commits in `type(scope): description` form. A `!` before the colon or a `BREAKING CHANGE:` body line also records the entry under Breaking Changes.

### Ledger and compatibility policy

The changelog describes behavior visible to package users, not internal maintenance work.

- `ledger` is an internal scope. Any commit with the `ledger` scope (for example `chore(ledger): ...`) is always omitted, regardless of type. Upstream-ledger entries, evidence updates, `verified` refreshes and `retireWhen` adjustments stay in the ledger and pull request.
- Raw compat work (probes, checkers, API-shape adaptation and missing-service fallbacks) is omitted unless it changes something a user can observe.
- User-visible compatibility changes use the `compat` scope, such as `feat(compat): restore the closed-history menu on DSH 0.4` or `fix(compat): support the new sidebar service`. These are grouped under **Compatibility** instead of Added or Fixed, and the redundant `compat:` scope label is not repeated in the bullet.
- A compatibility change that removes support or otherwise requires user action also carries `!` or a `BREAKING CHANGE:` footer, so it appears under both Breaking Changes and Compatibility.
- When one commit both changes behavior and updates the ledger, write the subject from the user-visible outcome and keep the ledger details in the commit body or pull request.

## Tag convention

New tags are `<short-name>@<version>`, for example:

```text
dsh-compat@0.1.1
dsh-sidechat-enhancements@0.3.2
```

The legacy sidechat `v0.3.x` tags stay where they are for existing GitHub Releases. They are not reused for new releases; sidechat's release command uses its newest legacy tag once as a changelog/version baseline until the first package-scoped tag exists.

## npm Trusted Publisher

Configure once per package on npmjs.com: **Package → Settings → Trusted publishing → GitHub Actions**:

- Organization or user: `mono-kit`
- Repository: `dsh-enhancements`
- Workflow filename: `release.yml`
- Allowed actions: **Allow npm publish** and **Allow npm dist-tag**

A package that has never been published cannot have a Trusted Publisher yet. Publish its first version manually (interactive 2FA or staged publishing), then add the trusted publisher before using the automated release.

## What the tag triggers

Pushing `<short-name>@<version>` runs `.github/workflows/release.yml`:

1. Runs the workspace release checks and verifies committed `lib/` artifacts.
2. Publishes that exact tagged package version if it is not already on npm, using OIDC; no `NPM_TOKEN` is needed.
3. Runs the package's `scripts/tag-release.mjs` hook when present (sidechat sets its `dsh-<major>.<minor>` dist-tag from `support.json`).
4. Verifies `latest`, any package DSH tag, and a clean registry install/import.
5. Creates or updates the GitHub Release for the tag, using the changelog section as release notes.

`workflow_dispatch` is intentionally not enabled: publish runs are tied to a package release tag.
