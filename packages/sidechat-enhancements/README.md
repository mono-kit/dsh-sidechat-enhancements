# Side chat enhancements

**English** · [中文](README.zh.md)

**Automatic titles for DSH side chats, a way back to closed conversations, and a guided setup for the official plugin.**

Side chat enhancements is a companion bundle for the official experimental **Side chat** plugin (`@deepseek-ai/dsh-client-ui-sidechat`).
The official plugin continues to own side chats: the Start-page and text-selection entries, the shortcut and `/side` command, forks, right-sidebar tabs, and the conversation list remain its responsibility.

- **[Automatic title after the first message](#automatic-title-after-the-first-message)** — the registered title provider can name a side chat after its first text message.
- **[Closed side chats in the add menu](#closed-side-chats-in-the-add-menu)** — reopen, rename, or archive closed side chats from the right-sidebar menu.
- **[Official plugin installation and version panel](#official-plugin-installation-and-version-panel)** — a one-time notice, a state-specific guide, and a version panel for the plugin this bundle depends on.
- **[Shortcut and tab-width refinements](#shortcut-and-tab-width-refinements)** — wider tab chips and a macOS Web shortcut not intercepted by Chrome.

This is an enhancement layer, not a fork. The official plugin must be installed and enabled in the same DSH profile.

## Install

Install the bundle into a DSH profile. To install the published package from npm:

```sh
dsh plugin --profile web add @monozx/dsh-sidechat-enhancements
```

From a local checkout, run the following at the repository root:

```sh
dsh plugin --profile web add ./packages/sidechat-enhancements
```

To install directly from GitHub, point the Git spec at this package's directory in the monorepo and pin a commit:

```sh
dsh plugin --profile web add "github:mono-kit/dsh-sidechat-enhancements#<commit>&path:packages/sidechat-enhancements"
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

### Closed side chats in the add menu

Closing a side chat tab does not permanently remove the side chat.
When the current main conversation has closed, unarchived side chats, the right-sidebar add control opens a menu rather than opening the Start page directly.
Entries are ordered by most recent update, five are visible at a time, and the rest are reachable by scrolling.
Each row carries the same conversation icon and running or waiting indicator as its tab.
Selecting a row reopens that side chat in the current pane.

Hovering over or keyboard-focusing a row reveals Rename and Archive actions at the end of the title.
Rename switches the row to an inline editor without changing its height or text origin: Enter or the save icon commits, Escape or the cancel icon reverts, and a modified title is also saved on blur.
If a save fails, the editor reopens with an inline error and the previous label is restored.
The new title is displayed optimistically until the session summary refreshes, so the previous title does not flash back.
Archive uses the official action, including the confirmation for a running side chat and the undo notice, and leaves the menu open for further operations.
Arrow keys move only between side-chat rows; Tab moves through the row actions and other menu controls without opening a row.
Rename is submitted through the same Host `session/rename` Remote as the official rename dialog.

The list reserves a fixed scrollbar gutter and fades an edge only when more rows exist in that direction.
The menu is `236px` wide, and the Start-page action remains pinned at the bottom; that action is omitted when the pane already has a Start tab.
When there is nothing to list, the add control retains its existing behavior and opens the Start page directly; if the pane already has a Start tab, it is hidden.

![The add-tab menu with five closed side chats and the Compost plan row hovered](docs/screenshots/sidechat-add-tab-menu.png)

*Five rows are visible at once; the rest are reachable by scrolling. Hovering over a row reveals Rename and Archive.*

![The Compost plan row in its inline rename editor](docs/screenshots/sidechat-inline-rename.png)

*Inline renaming preserves the row's height and text origin; save and cancel replace the usual row actions.*

### Official plugin installation and version panel

The bundle's page in **Plugins** includes an **Official Side chat plugin** panel.
It displays the DSH-paired version, the minimum supported version, the installed version, and the current status, and presents the applicable action: install the paired version, enable, update, or reactivate.
**Check again** reports success or failure.
The panel reads the official package through `pluginManager.listBundles()`, refreshes on `plugin-manager/changed` and after `connection/reset`, and does not poll.

Statuses include not installed, installed but disabled, version mismatch, enabled and waiting for activation, running, installed version below the minimum, and catalog target below the minimum.
When action is required, a one-time notice appears at the top of the page once per browser session for each kind of issue, with text and an action appropriate to the current state; clicking it opens the installation guide.
The guide can be reopened at any time from the Plugins panel and, while action is required, is also available from the **Side chat setup guide** card on the right-sidebar Start page.
If automatic installation is unavailable, the guide provides a link to the official plugin in **Plugins** and manual steps.
Installation progress and failures are reported through the bundle's overlay toast.

![A one-time notice that the official Side chat plugin is required](docs/screenshots/sidechat-install-prompt.png)

*The one-time notice displayed when the official plugin is not installed.*

![The installation guide showing the current state, DSH-paired version, and install action](docs/screenshots/sidechat-install-guide.png)

*The installation guide opened from **Open installation guide**, showing the current state, DSH-paired version, and applicable action.*

### Shortcut and tab-width refinements

#### macOS Web shortcut

Chrome intercepts the official default `Option+Command+S` before the page receives the key event.
On DSH Web for macOS, the bundle therefore calls DSH's public `shortcuts.edit` API at runtime to change the `sidechat.new` binding to `Command+Shift+;`.
DSH Web does not accept the single-modifier `Command+;`, which is why Shift is included.
The change is written to DSH's shortcut preferences, and the settings page and the **Side conversation** card on the Start page both display the new key combination.
The migration runs only while the command retains its unmodified default binding and the new combination is available; shortcuts chosen or overridden by the user are unaffected.

#### Tab width

The minimum width of a right-sidebar tab is `136px`, which accommodates the side-chat title and a two-digit number alongside the icon and close button.

## Requirements and compatibility

- The official `@deepseek-ai/dsh-client-ui-sidechat` plugin must be installed and enabled in the same profile.
  This bundle does not list it in `dsh.client.inject`; it finds the `remote.sidechat` namespace at runtime and remains loaded, with the setup guide, when the official plugin is absent.
- DSH checks this bundle's `engines.dsh` against its own version before loading.
  The current range is `^0.3.0-rc.2`; update that range when moving to a new DSH release.
- The add-tab menu relies on DSH's `sidebar.right.tab.add.actions` slot and the dock kit's `renderAddTab` hook.
  Archive uses the `contextMenus` service and the official Side chat context-menu contribution; rename uses the `remote.session` namespace.
  Without these extension points the rest of the bundle still loads, but the add-tab menu is unavailable.
- The official Side chat package is not an npm dependency.
  Its installed version is read at runtime from `pluginManager.listBundles()`: `version` is what is installed, `installTarget.version` is what the current DSH build is paired with.
  The bundle's minimum is in [`official-sidechat.version.json`](official-sidechat.version.json); the installer and the status panel enforce it.
- [`types.config.json`](types.config.json) pins the official packages and versions used to generate `types/`.
  This is a build-time type source only; it does not determine which copy of the official plugin the profile loads.

## Development

Node.js and pnpm are required. Run these commands from the repository root; they apply to the workspace packages. To run one for only this package, prefix it with `pnpm --filter @monozx/dsh-sidechat-enhancements`.
The type generator downloads official declaration packages on its first run.
See [the automatic-title architecture note](docs/auto-title-architecture.md) for the sequence, state machine, and DSH constraints behind the Host feature.

| Command | What it does |
| --- | --- |
| `pnpm install` | Install dependencies. |
| `pnpm run build` | Generate types, then build `lib/index.js` and `lib/client.js`. |
| `pnpm run typecheck` | Generate types, write the CSS shim, then type-check Client, tests, and Host. |
| `pnpm test` | Run the vitest suite. |
| `pnpm run watch` | Rebuild `lib/client.js` in watch mode. |
| `pnpm run gen:types` | Regenerate `types/` from `types.config.json`. |
| `pnpm run check:types` | Regenerate into a temporary tree and compare it with `types/`. |
| `pnpm run check:upstream` | Validate the [upstream gap ledger](../../upstream-ledger/README.md); fails when a target version changed since its entry was verified. |

`lib/` is committed so the repository can be installed directly.
After changing `src/`, run `pnpm run build`, then refresh the DSH page or restart the profile as needed.
Only `build` rebuilds the Host half; `watch` covers the Client.

### Project layout

```
src/index.ts              Host entry
src/auto-title/           Host automatic title: default matcher, provider lookup, boundary refresh, retries
src/client/               Client entry and mount, locales, shortcut migration
src/client/sidechat/      Closed-side-chat menu and tab-width styles
src/client/popup-menu/    Five-row popup, inline rename, keyboard loop
src/client/install-guide/ Setup notice, guide, Plugins panel, toast
tests/                    Vitest specs and the browser primitives stub
locale/                   Plugin Manager metadata, one JSON per language
lib/                      Built artifacts, committed
types/                    Generated declarations (gitignored)
scripts/                  Type generation and CSS-module shim
```

The automatic-title feature is self-contained in `src/auto-title/` and is mounted only through `applySideChatAutoTitle(ctx)`; `src/index.ts` only declares its service requirement and mounts it.
The Host configuration row is `@monozx/dsh-sidechat-enhancements`; the Client bundle is served from `./client`.
`lib/client.js` uses DSH's closure-factory format (`window.__ModuleLoader__.load({ id, factory, meta })`): `react`, `react-dom`, and `@deepseek-ai/dsh-client-ui-primitives/client` resolve from the browser module table, while the rest of the Client code, CSS Modules included, is bundled.
The Host half is a plain ESM module.

The installation guide is self-contained in `src/client/install-guide/`, reached through the single entry `startInstallGuideFeature(ctx, t)`.
Its state classification and presentation remain within that directory, so changes to other features cannot affect its mounting or visibility.
The add-tab popup chrome is likewise a separate module: `src/client/popup-menu/` exports `PopupMenuList` with the `PopupMenuRow`, `PopupMenuAction`, and `PopupMenuRename` types, and is responsible for the five-row scroller, edge fades, action overlay, keyboard loop, and inline editor.
`SideChatAddTabMenu` only maps side-chat data and localized callbacks into those rows.

### Build and type generation

- `pnpm run gen:types` reads `types.config.json` (package names, versions, declaration files).
  It installs those packages with npm into a temporary project at `.cache/types-work`, copies the declaration closure to `types/node_modules/`, and writes a facade at `types/index.d.ts` plus the resolution manifest at `types/versions.json`.
  `types/` and `.cache/` are gitignored.
- The generated `types/` also drive TypeScript checking of every official surface the bundle uses.
  `tests/stubs/primitives-client.ts` stands in for the browser-provided Primitives module in Node tests.
  `src/client/locales.ts` and all CSS Modules feed the Client build; the CSS Modules plugin (`tsdown.css-modules.ts`) emits hashed class names and the stylesheet metadata the renderer installs.

### Updating for a new DSH / Side chat release

0. Run `pnpm run check:upstream`. It lists entries whose `verified` version no longer matches the package's `types.config.json`. Review each `probe`: update `verified` if the gap is still present, record a `keep` decision with `keepReason`/`recheckWhen` if the official capability exists but we keep ours, or delete the code and mark the entry `retired`. See the [upstream gap ledger](../../upstream-ledger/README.md).
1. Bump the versions in `types.config.json` to those of the new DSH release (`@deepseek-ai/dsh-*` packages normally share the DSH version; `@deepseek-ai/cordis` follows its own line).
   Update any matching dev dependency in `package.json`, such as `@deepseek-ai/dsh-client-ui-primitives`.
2. Set `minimumVersion` in `official-sidechat.version.json` to the lowest official Side chat version this build supports.
3. Set `engines.dsh` in `package.json` to the DSH range this bundle supports.
4. Run `pnpm run gen:types`, `pnpm run typecheck`, and `pnpm test`; resolve any resulting type or test-mock changes, then run `pnpm run build`.

DSH's compatibility check reads `engines.dsh`, falling back to DSH peer dependency ranges.
`official-sidechat.version.json` is this bundle's own policy gate.
The official Side chat package is detected at runtime rather than declared in `dsh.client.inject`.

### Localization

- `locale/<language>.json` supplies the Plugin Manager title and description.
  The bundle ships `en`, `zh`, `ja`, `es`, `fr`, `de`, `ru`, and `pt`.
- `src/client/locales.ts` holds all Client copy in the `Dictionary` interface and eight dictionaries.
  `dictionaries` registers them with `ctx.locale.register(NS, locale, dictionary)`; every language has its own complete translation, with no English aliases.
- To change copy, update the `Dictionary` interface and every dictionary; when adding a language, add its `locale/<language>.json` metadata too.
  Run `pnpm test` and `pnpm run typecheck`.
  `tests/locales.spec.ts` checks that every locale has the same non-empty key set, is not an alias, and has Plugin Manager metadata.

### Tests

The vitest suite covers the Host title listener, retry behavior, provider-structure guard and fork-boundary filter, Client mount and apply wiring, the notice store, locale dictionaries and Plugin Manager metadata, the add-tab menu slot registration, single-flight official-plugin install and version logic, the shortcut migration, and popup interactions.
Run `pnpm test`.
The browser Primitives module is aliased to a local stub in `vitest.config.ts`, so the suite runs in Node.
`.github/workflows/ci.yml` runs typecheck, tests and the build on pushes and pull requests, and verifies that the committed `lib/` matches the source.

## License

MIT © mono-kit contributors. See [LICENSE](LICENSE).
