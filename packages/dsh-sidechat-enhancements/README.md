# Side chat enhancements

**English** · [中文](README.zh.md)

**Automatic titles for DSH side chats, a guided setup for the official plugin, and a few sidebar refinements.**

Side chat enhancements is a companion bundle for the official experimental **Side chat** plugin (`@deepseek-ai/dsh-client-ui-sidechat`).
The official plugin continues to own side chats: the Start-page and text-selection entries, the shortcut and `/side` command, forks, right-sidebar tabs, and the conversation list remain its responsibility.

- **[Automatic title after the first message](#automatic-title-after-the-first-message)** — the registered title provider can name a side chat after its first text message.
- **[Official plugin installation and version panel](#official-plugin-installation-and-version-panel)** — a one-time notice, a state-specific guide, and a version panel for the plugin this bundle depends on.
- **[Closed side-chat menu on the add-tab button](#closed-side-chat-menu-on-the-add-tab-button)** — the right-sidebar plus opens closed, unarchived side conversations in place with reopen, inline rename and archive.
- **[Session activity: running, unread and waiting](#session-activity-running-unread-and-waiting)** — side-chat activity rolls up onto the main Session row, side-chat tabs and the right-sidebar add control.
- **[Shortcut and tab-width refinements](#shortcut-and-tab-width-refinements)** — wider tab chips and a macOS Web shortcut not intercepted by Chrome.

This is an enhancement layer, not a fork. The official plugin must be installed and enabled in the same DSH profile.

This bundle's 0.3.1 line is built against DSH 0.3.0-rc.2 and declares no `engines.dsh` or DSH peer dependency range. At startup its Host and Client entries probe the APIs each internal feature needs. The automatic-title feature, official Side chat installation guide, closed-history plus menu, session activity indicators and Web-macOS shortcut migration each run in their own Cordis injection scope and skip only themselves when a service, method or private structure is unavailable. Missing right-sidebar tab anchors simply make the width stylesheet inert.

## Install

Install the bundle into a DSH profile. To install the published package from npm:

```sh
dsh plugin --profile web add @monozx/dsh-sidechat-enhancements
```

From a local checkout, run the following at the repository root:

```sh
dsh plugin --profile web add ./packages/dsh-sidechat-enhancements
```

To install directly from GitHub, point the Git spec at this package's directory in the monorepo and pin a commit:

```sh
dsh plugin --profile web add "github:mono-kit/dsh-enhancements#<commit>&path:packages/dsh-sidechat-enhancements"
```

The same options are available in the Web app under **Plugins → Add plugin**, which accepts a package name, a local path, or a public Git address.
Here `web` is the Web profile name; replace it when using another profile.
A local path must refer to the package root, the directory containing `package.json`.
The repository includes the built `lib/` directory, so a Git installation requires no separate build step.

Installing this bundle does not install the official **Side chat** plugin.
After a reload, the bundle checks for the plugin and displays a state-specific installation guide when it is missing, disabled, or out of date.
The official plugin can also be installed or enabled directly from **Plugins**.
Confirm that both **Side chat enhancements** and **Side chat** are enabled.

## Features

The screenshots below use a fresh DSH profile, the English interface, and sample data.

DSH 0.3.0-rc.2's official Side chat lists unarchived used side conversations in the source conversation's Session panel. The bundle keeps a faster in-place path: clicking the right-sidebar **+** opens the same closed, unarchived side conversations in an anchored popup and supports reopen, inline rename and archive without leaving the current sidebar context.

### Automatic title after the first message

Side chats begin with a localized default title such as `Side conversation (1)`.
That title has a user source, so it is pinned and the standard title provider cannot rename it.
After the first user message containing text, the Host waits for that turn's `request/header` to be logged, then requests `sessionTitle` to refresh once; the title call therefore uses the side chat's own current model route rather than the route inherited from earlier history.
It stops observing that session after success.
If the provider call fails, the `request/header` for the next textual user message triggers another attempt, for at most three attempts in total (the initial attempt plus two retries).

A side chat forked from a main conversation inherits the main conversation's messages in its seed log.
During the refresh, the bundle reads only messages from `session.inheritedEventCount` onward, so the title is based on the side chat's own first message and not on the inherited history.
With an all-prompts provider, the generated title is pinned after it succeeds, so later messages cannot reintroduce that history.
This filtered refresh only runs when the bundle can confirm that a provider is registered in `SessionTitleService`.
If the provider registration structure this bundle relies on is missing or unrecognized, it logs a warning and skips automatic title generation instead of falling back to an unfiltered provider refresh.
When it confirms there is no registered provider, it does not call the public `sessionTitle.refresh()` fallback path: that fallback derives its title from the first user message in the whole log, which for a seeded side chat comes from the inherited main conversation.
The bundle instead keeps the official default title and checks again after a later textual user message and its `request/header`.
`dsh-base` includes a first-prompt title provider by default, so a composition without any provider is uncommon.

The matcher recognizes the official plugin's default labels in every language, their numbered forms, and the legacy `Side chat` / `Side chat N` labels.
Titles written by a provider or fallback, and titles the user edited to other text, are left unchanged.
The title snapshot has no separate "official default" marker, though, so a title the user manually edits to wording exactly matching an official default is still treated as a default title.

![DSH window with the Watering plan side-chat tab selected after its first message](docs/screenshots/sidechat-auto-title.png)

*After the first message, the selected side-chat tab is titled `Watering plan`. The inherited history above it is never visible to the title provider.*

### Official plugin installation and version panel

The bundle's page in **Plugins** includes an **Official Side chat plugin** panel.
It displays the catalog target version, the minimum supported version, the installed version, and the current status, and presents the applicable action: install the catalog target, enable, update a version below the minimum, or reactivate.
**Check again** reports success or failure.
The panel reads the official package through `pluginManager.listBundles()`, refreshes on `plugin-manager/changed` and after `connection/reset`, and does not poll.

The same page includes a **DSH compatibility and updates** section for this bundle. It shows the running DSH version, the declared support range and validated baseline, the startup compatibility result with any unavailable features, and the newest npm release whose `support.json` accepts the running DSH version. **Check for compatible update** runs the same release lookup as the notice, and a matching release offers an inline update action through the Plugin Manager with progress, restart-required and failure feedback.

Statuses include not installed, installed version below the minimum, installed but disabled, enabled and waiting for activation, running, and catalog target below the minimum.
An installed version at or above the minimum is supported even when it differs from the catalog target; a newer version is never downgraded to match the catalog.
When action is required, a one-time notice appears at the top of the page once per browser session for each kind of issue, with text and an action appropriate to the current state; clicking it opens the installation guide.
The guide can be reopened at any time from the Plugins panel and, while action is required, is also available from the **Side chat setup guide** card on the right-sidebar Start page.
If automatic installation is unavailable, the guide provides a link to the official plugin in **Plugins** and manual steps.
Installation progress and failures are reported through the bundle's unified notice overlay.

![A one-time notice that the official Side chat plugin is required](docs/screenshots/sidechat-install-prompt.png)

*The one-time notice displayed when the official plugin is not installed.*

![The installation guide showing the current state and install action](docs/screenshots/sidechat-install-guide.png)

*The installation guide opened from **Open installation guide**, showing the current state and applicable action.*

### Shortcut and tab-width refinements

#### macOS Web shortcut

Chrome intercepts the official default `Option+Command+S` before the page receives the key event.
On DSH Web for macOS, the bundle therefore calls DSH's public `shortcuts.edit` API at runtime to change the `sidechat.new` binding to `Command+Shift+;`.
DSH Web does not accept the single-modifier `Command+;`, which is why Shift is included.
The change is written to DSH's shortcut preferences, and the settings page and the **Side conversation** card on the Start page both display the new key combination.
The migration runs only while the command retains its unmodified default binding and the new combination is available; shortcuts chosen or overridden by the user are unaffected.

#### Tab width

The minimum width of a right-sidebar tab is `136px`, which accommodates the side-chat title and a two-digit number alongside the icon and close button.

### Closed side-chat menu on the add-tab button

DSH 0.3.0-rc.2 has no `sidebar.right.tab.add.actions` slot or `renderAddTab` hook, and its right-sidebar **+** opens the Start guide directly. This enhancement keeps the add-button quick switcher: when the current source conversation has closed, unarchived side conversations, it opens an anchored menu of those conversations instead of the guide. Each row reopens the side conversation in the current Session; the row actions rename inline or archive through the official Side chat action. Already-open, archived or missing children are omitted, and rows are ordered newest first with the same warning/ongoing/idle status glyphs as the session rows. A localized **Start** action stays pinned at the bottom of the menu and opens the shipped Start guide in the captured pane; it is omitted when that pane already has a Start tab, while the add control itself remains visible whenever there are closed sidechats to list. When that pane already has Start and exactly one closed sidechat remains, a plain click on the add control reopens that sidechat immediately instead of showing a one-row menu; Shift+click or right-click still opens the management menu for rename and archive.

When there are no closed side conversations the click is not consumed and the shipped Start guide still opens normally. The menu is rendered through `shell.overlay` and uses the public `sessions`, `workspaces`, `sidebarRight` and `remote.session` service shapes; it does not rely on an add-tab slot.

### Session activity: running, unread and waiting

The indicators read the official Session status service (`uiSession.sessionStatus` in DSH 0.3, `uiSession:sessionStatus` in 0.4); the activity entry waits for either spelling and starts one shared scope. There is no separate unread database:

- **Left Session sidebar** — each row paints one leading dot for the combined activity of the Session and its unarchived side chats. Loading is the highest priority and replaces either unread dot; below it, a failed unread reply is red and an unread reply is green. A row never shows a loading indicator and an unread dot at the same time. A pending interaction (from the Session itself or a side chat) is not a yellow dot on the left: the row shows a compact Codex-style hint immediately to the right of its title (`Awaiting approval`, `Plan review`, or `Waiting for answer`) instead. A session waiting on the user does not contribute a loading dot, even when DSH 0.3 keeps its `running` flag true. When the official row paints its own primary dot and that dot differs from the combined state, the bundle replaces it in place in the leading seat; there is no second trailing dot. Archived side chats are excluded.
- **Side-chat tab** — this bundle shadows the official keyed `sidebar.right.pane.tab.title` entry at a lower priority for both the package-id key (`@deepseek-ai/dsh-client-ui-sidechat`, used by 0.3.0-rc.3 and newer) and the older `sidechat` key. It keeps the official warning and running marks and adds a green dot for an unread successful reply and a red dot for an unread failure.
- **Right-sidebar add control** — each source Session's add button aggregates its closed, unarchived side chats: waiting is amber, running is a spinner, unread success is green, and unread failure is red. The state is written to `data-sidechat-activity` and to the button's `aria-description`. Because 0.3.0-rc.2 has no public badge slot for this control, this is the one surface that targets the rc.2 `[data-dockkit-add-tab]` element.
- **What counts as read** — a side chat is acknowledged only when its tab belongs to the Session on screen, is selected in a visible right-sidebar pane, and the page is visible and focused. The bundle then calls rc.2's `uiSession.sessionStatus.mark(sessionId, false)`; a failed acknowledgement is retried with backoff while the tab stays visible. A tab being viewed never flashes green; a completion that arrives while the user is elsewhere keeps the official `completionUnread` record, so tabs, the sidebar roll-up and the add control all share one Host-confirmed reading state.
- **Legacy reminders** — official DSH never acknowledges a side-chat completion for reading a right-sidebar tab. When this bundle starts, it therefore treats existing side-chat `completionUnread` records as already-seen legacy reminders and suppresses them until they clear or that side chat starts a new turn. The baseline waits until both the reading baseline and the Session list are ready, and identifies side chats from their `origin: 'side'` metadata as well as closed-history projections so an async projection load cannot make an old reminder reappear. Completions observed after that baseline, and any completion after a new turn, show normally. This prevents previously closed, already-read side chats from suddenly raising green dots.

The right-sidebar side-chat tabs and add control keep the official warning color and use amber only there; the left sidebar replaces its yellow pending dot with the title hint described above.

## Requirements and compatibility

- The official `@deepseek-ai/dsh-client-ui-sidechat` plugin must be installed and enabled in the same profile.
  This bundle does not list it in `dsh.client.inject`; it finds the `remote.sidechat` namespace at runtime and remains loaded, with the setup guide, when the official plugin is absent.
- This bundle declares no `engines.dsh` or DSH peer dependency range. Its Host and Client entries mount each internal feature in its own injection scope and probe that feature's API surface at startup.
- When a feature is waiting for a missing service, has an unsupported contract or runs through a fallback, the bundle shows a dismissible notice once startup has settled. Status records come from the shared `@monozx/dsh-compat` store; all bundle notices (install feedback, compat, and the DSH release check) are managed by the shared `@monozx/dsh-notices` center and rendered in one overlay stack, with copy owned by this package.
- The bundle also reads the running DSH release from the Client modules manifest. When the Host does not advertise a release, no version warning is shown. When the release falls outside `dsh.supportedRange` in [`support.json`](support.json), a dismissible warning appears after startup settles. This is advisory: it never blocks a feature mount, and the compat probes never compare DSH version numbers.
  The warning detects available releases through `@monozx/dsh-release`, independently of DSH's Plugin Manager. That library reads the npm packument and each candidate release's own `support.json`, and returns the newest non-deprecated bundle whose `dsh.supportedRange` accepts the running DSH version; prereleases are included when their range matches. DSH's Plugin Manager is asked only whether this installation is updatable from the registry, and then performs the chosen update when it is. Progress, restart-required and failure states stay in the same notice. Because DSH's HMR remover unmounts the old bundle before the replacement loads, clicking update writes a short-lived, one-time receipt to `sessionStorage` with a `globalThis` fallback; the new version consumes it to confirm success, and a rolled-back old version reports the failure while the warning offers retry again. npm `dist-tags` remain release metadata but are not the compatibility decision. Local `file:`, `link:` and Git installs are not auto-updatable through this path and keep the warning without an install action.
  Clicking **Dismiss** stores the acknowledgement in this browser's `localStorage` under `sidechat-enhancements:dsh-warning-dismissal`, scoped to the warned DSH release and this package's version. It stays hidden across page refreshes while both versions match, and reappears when either version changes or when a live enable, disable, uninstall or update tears down the Client bundle. Even while dismissed, startup still checks in the background for a newer release compatible with the running DSH; when one exists, the warning reappears on that refresh with the update action. When the running plugin already supports the DSH version (for example after updating to the compatible release), no update lookup is started. The dismissal is browser-origin local; other browsers and hosts do not share it.
- In DSH 0.3.0-rc.2 the official Side chat lists unarchived used side conversations in the source conversation's Session panel. The bundle keeps its own right-sidebar plus menu as an in-place UX enhancement; it does not rely on an add-tab slot and instead attaches to the add control through an overlay menu. See the [upstream gap ledger](upstream-ledger/sidechat-closed-history-menu.yaml).
- The official Side chat package is not an npm dependency.
  Its installed version is read at runtime from `pluginManager.listBundles()`: `version` is what is installed, and `installTarget.version` is the catalog target used only when an install or update is required.
  The bundle's minimum is `requiredPlugins["@deepseek-ai/dsh-client-ui-sidechat"].minimumVersion` in [`support.json`](support.json); the installer and the status panel enforce it as a lower bound, not as an exact match.
- [`types.config.json`](types.config.json) pins the official packages and versions used to generate this package's `types/`.
  Each plugin package owns its own config so future packages can follow different DSH version lines. The shared generator lives in [`tools/dsh-typegen`](../../tools/dsh-typegen/README.md). This is a build-time type source only; it does not determine which copy of the official plugin the profile loads.

## Development

Node.js and pnpm are required. Run these commands from the repository root; they apply to the workspace packages. To run one for only this package, prefix it with `pnpm --filter @monozx/dsh-sidechat-enhancements`.
The type generator installs the pinned official declaration graph from `types.lock.json` on its first run.
See [the automatic-title architecture note](docs/auto-title-architecture.md) for the sequence, state machine, and DSH constraints behind the Host feature.

| Command | What it does |
| --- | --- |
| `pnpm install` | Install dependencies. |
| `pnpm run build` | Generate types, then build `lib/index.js` and `lib/client.js`. |
| `pnpm run typecheck` | Generate types, write the CSS shim, then type-check Client, tests, and Host. |
| `pnpm test` | Run this package's complete capability suite (vitest; no empty-suite pass). |
| `pnpm run watch` | Rebuild `lib/client.js` in watch mode. |
| `pnpm run gen:types` | Regenerate `types/` from `types.config.json` using the committed `types.lock.json` through `npm ci`. |
| `pnpm run gen:types:lock` | Resolve fresh upstream versions from the registry, update `types.lock.json`, then regenerate `types/`. |
| `pnpm run check:types` | Install the lockfile into a temporary tree, regenerate types, and compare with `types/`. |
| `pnpm run check:upstream` | Validate the [upstream gap ledger](../../upstream-ledger/README.md); fails when a target version changed since its entry was verified. |

`lib/` is committed so the repository can be installed directly.
After changing `src/`, run `pnpm run build`, then refresh the DSH page or restart the profile as needed.
Only `build` rebuilds the Host half; `watch` covers the Client.

### Manually testing the DSH warning dismissal

`pnpm run watch` builds the Client with the development-only console helper `globalThis.__dshSidechatDev`. A one-off development build can use `DSH_SIDECHAT_DEV=1 pnpm --filter @monozx/dsh-sidechat-enhancements run build`; `pnpm run build` without that variable is a production build and exposes no helper.

```js
__dshSidechatDev.getWarningDismissal() // the persisted record, including both versions
__dshSidechatDev.clearWarningDismissal() // remove it, then reload the page
location.reload()
```

Without the helper, remove the same `sidechat-enhancements:dsh-warning-dismissal` key from `localStorage` in the browser's storage inspector and reload. Dismiss the warning, reload once to confirm it stays hidden, then edit the record's `dshVersion` (or `pluginVersion`) and reload to confirm it returns. Disabling and re-enabling the bundle in Plugins should also clear the record through bundle teardown.

### Releasing the package

Releases use the monorepo-level command from the repository root; see [the workspace release guide](../../docs/releasing.md) for the changelog, tag, and Trusted Publisher details. Run from a clean `main` that is in sync with `origin/main`:

```sh
pnpm release dsh-sidechat-enhancements patch   # or minor / major / exact x.y.z; add --dry-run to preview
```

The command updates `package.json` and `CHANGELOG.md`, runs release checks and build, commits the package changes, creates the package-scoped tag `dsh-sidechat-enhancements@<version>`, and pushes `main` plus the tag atomically. Its first run uses the legacy `v0.3.x` sidechat tag only as the migration baseline; all new releases use the package-scoped tag format.

The pushed tag runs [`.github/workflows/release.yml`](../../.github/workflows/release.yml), which publishes that package version, sets the DSH line dist-tag, verifies a clean registry install, and creates or updates the GitHub Release from the generated changelog section.

### Project layout

```
src/index.ts              Host entry
src/auto-title/           Host automatic title: default matcher, provider lookup, boundary refresh, retries
src/client/               Client entry, locales, shortcut migration
src/client/sidechat/      Closed-history plus menu, popup adapter and tab-width styles
src/client/popup-menu/    Shared inline-editable popup row list
src/client/install-guide/ Setup guide, Plugins panel and guide-entry card
src/client/notices/      Sidechat notice-center binding and shared-policy/UI adapters
tests/                    Vitest specs and the browser primitives stub
locale/                   Plugin Manager metadata, UI messages and notices, one JSON per language
lib/                      Built artifacts, committed
types/                    Generated declarations (gitignored)
scripts/                  CSS-module shim
../../libs/dsh-notices/    shared notice manager, warning/update policy and UI components
../../libs/dsh-release/    shared DSH/npm release lookup, self-update and update receipts
../../libs/dsh-compat/     shared runtime compatibility checks and generated wrapper build helper
../../tools/dsh-typegen/    shared TypeScript type generator (built output in lib/)
```

The automatic-title feature is self-contained in `src/auto-title/` and is mounted only through `applySideChatAutoTitle(ctx)`; `src/index.ts` mounts it inside its own `ctx.inject(['sessionTitle'], ...)` scope after probing the service shape; the installation guide and shortcut migration likewise have independent Client injection scopes.
The Host configuration row is `@monozx/dsh-sidechat-enhancements`; the Client bundle is served from `./client`.
`lib/client.js` uses DSH's closure-factory format (`window.__ModuleLoader__.load({ id, factory, meta })`): `react`, `react-dom`, and `@deepseek-ai/dsh-client-ui-primitives/client` resolve from the browser module table, while the rest of the Client code, CSS Modules included, is bundled.
The Host half is a plain ESM module.

The installation guide is self-contained in `src/client/install-guide/`, reached through the single entry `startInstallGuideFeature(ctx, t)`.
Its state classification and presentation remain within that directory, so changes to other features cannot affect its mounting or visibility.
### Build and type generation

- `pnpm run gen:types` runs `dsh-typegen --package .` from the shared [`@monozx/dsh-typegen`](../../tools/dsh-typegen/README.md) tool.
  The tool is developed in TypeScript under `src/` and its `bin` runs the built `lib/` artifact. It reads this package's `types.config.json` and committed `types.lock.json`, installs the lockfile with `npm ci` into a temporary project at `.cache/types-work`, copies the declaration closure to `types/node_modules/`, and writes a facade at `types/index.d.ts` plus the resolution manifest at `types/versions.json`.
  `types/` and `.cache/` are gitignored; another package can keep its own config, pins and lockfile. A missing or stale lockfile fails normal generation instead of silently resolving new transitive versions. Use `pnpm run gen:types:lock` only after intentionally changing `types.config.json`; review and commit the updated `types.lock.json` with the pin change.
- The generated `types/` also drive TypeScript checking of every official surface the bundle uses.
  `tests/stubs/primitives-client.ts` stands in for the browser-provided Primitives module in Node tests.
  `src/client/locales.ts` and all CSS Modules feed the Client build; the CSS Modules plugin (`tsdown.css-modules.ts`) emits hashed class names and the stylesheet metadata the renderer installs.

### Updating for a new DSH / Side chat release

0. Run `pnpm run check:upstream`. It lists entries whose `verified` version no longer matches the package's `types.config.json`. Review each `probe`: update `verified` if the gap is still present; if the official capability exists but does not meet `ux.retireBar`, keep the entry and record `officialCoverage`, `ux.officialShortfall`, `keepReason` and `recheckWhen` rather than retiring on feature parity alone; retire only after deleting the code and dedicated tests listed under `tests`, setting `tests: []`, and recording `retiredIn` plus `retirement` (with `parityEvidence` for `upstream-experience-parity`). See the [upstream gap ledger](../../upstream-ledger/README.md) and the [testing strategy](../../docs/testing.md).
1. Update `dsh.baseline` and `dsh.supportedRange` in [`support.json`](support.json) for the new DSH release line, and bump the versions in `types.config.json` to the same release (`@deepseek-ai/dsh-*` packages normally share the DSH version; `@deepseek-ai/cordis` follows its own line).
   Update any matching dev dependency in `package.json`, such as `@deepseek-ai/dsh-client-ui-primitives`.
2. Set `requiredPlugins["@deepseek-ai/dsh-client-ui-sidechat"].minimumVersion` in [`support.json`](support.json) to the lowest official Side chat version this build supports.
3. Run `pnpm run gen:types:lock` after changing the pins so the coordinated upstream graph and `types.lock.json` refresh together. Then run `pnpm run typecheck` and `pnpm test`; resolve any resulting type or test-mock changes, then run `pnpm run build`.
4. After publishing the release, run `pnpm run release:tag:sidechat` from the repository root. It reads the package version and `support.json`'s `dsh.baseline`, then runs `npm dist-tag add @monozx/dsh-sidechat-enhancements@<version> dsh-<major>.<minor>` for that DSH line. Use `-- --dry-run` to preview the npm commands. If the same release is later validated on another DSH major/minor line accepted by `dsh.supportedRange`, add it with `pnpm run release:tag:sidechat -- --line <major.minor>`; repeat `--line` to tag several lines. The package-local `pnpm run release:tag` runs the same script. The unsupported-DSH warning checks each release's `support.json` directly rather than consulting these tags; keep the tags as release metadata for tooling and consumers that select a DSH line.

Do not add `engines.dsh` or DSH peer dependency ranges in the 0.3.1 line: compatibility is decided by each feature's runtime probe. [`support.json`](support.json) holds this bundle's runtime policy: `requiredPlugins["@deepseek-ai/dsh-client-ui-sidechat"].minimumVersion` is the policy gate for the official Side chat package, detected at runtime rather than declared in `dsh.client.inject`; `dsh.baseline` records the release the build was validated against, and `dsh.supportedRange` controls both the advisory version warning and the DSH lines for which release tags are appropriate.

### Localization

- `locale/<language>.json` is the single home for every language's copy: `meta.title` and `meta.description` supply Plugin Manager metadata, `messages` holds the main Client UI copy, and `notices` holds bundle notices and self-update feedback.
  The bundle ships `en`, `zh`, `ja`, `es`, `fr`, `de`, `ru`, and `pt`.
- `src/client/locales.ts` defines the `Dictionary` interface and maps the imported locale JSON to the `dictionaries` and `noticeDictionaries` exports; it contains no translation text.
  `dictionaries` registers `messages` with `ctx.locale.register(NS, locale, dictionary)`; every language has its own complete translation, with no English aliases.
- To change copy, edit every locale JSON; when adding a language, add one `locale/<language>.json` with `meta`, `messages`, and `notices`.
  Run `pnpm test` and `pnpm run typecheck`.
  `tests/locales.spec.ts` checks that every locale has the same non-empty key set, is not an alias, and that its JSON supplies Plugin Manager metadata plus both Client dictionaries.

### Tests

The vitest suite covers the Host title listener, retry behavior, provider-structure guard and fork-boundary filter, Client apply wiring, the notice center and notice sources, locale dictionaries and Plugin Manager metadata, single-flight official-plugin install/version/update logic (including failed update steps), the closed-history plus trigger/popup rows/rename/archive behavior, the shortcut migration, and the tab-width override. Each active upstream ledger entry lists its dedicated tests under `tests`.
Run `pnpm test`.
The browser Primitives module is aliased to a local stub in `vitest.config.ts`, so the suite runs in Node.
`.github/workflows/ci.yml` runs typecheck, tests and the build on pushes and pull requests, and verifies that the committed `lib/` matches the source.

## License

MIT © mono-kit contributors. See [LICENSE](LICENSE).
