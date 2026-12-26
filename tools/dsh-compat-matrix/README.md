# @monozx/dsh-compat-matrix

Real-DSH compatibility testing for the workspace's DSH enhancement packages.
The package is published publicly on npm as `@monozx/dsh-compat-matrix`; its
`dsh-compat-matrix` and `dsh-compat-publish` binaries are built from `src/`
into the published `lib/` directory.

The package owns:

- resolving each package's `support.json` into concrete DSH and companion-plugin
  versions;
- packing the current package and booting exact versioned DSH Web clients in
  isolated temporary `DSH_HOME` directories;
- a deterministic local OpenAI-compatible mock model for package scenarios;
- Playwright-driven scenario execution, screenshots and reports;
- publishing the summary image to the public `ci-artifacts` branch and updating
  one PR comment.

```sh
# From the repository root, run the PR-profile targets for one package
pnpm run test:dsh-compat -- --package @monozx/dsh-sidechat-enhancements

# Runner unit tests
pnpm --filter @monozx/dsh-compat-matrix test
```

Package scenarios live under each enhancement package's `tests/dsh/` directory
as `*.spec.mjs` files. No per-package config file is needed: `support.json` is
the version policy, and the directory/suffix convention is the test discovery
rule. See [docs/compatibility-testing.md](../../docs/compatibility-testing.md)
for the scenario contract, support-policy resolution, CI schedule and safe PR
evidence publishing flow.
