/**
 * The official Side chat installation guide feature.
 *
 * Everything the guide needs lives in this folder: plugin health detection,
 * the missing/disabled/outdated prompt, the guide dialog, the Start-page
 * callout and the Plugins-page status panel. Other plugin features only call
 * `startInstallGuideFeature` from the Client entry point, so changing the
 * automatic-title or right-sidebar behavior does not reach into the guide.
 *
 * @upstream-gap official-sidechat-install-guide — see upstream-ledger/sidechat-enhancements/official-sidechat-install-guide.yaml.
 */
import type { ClientContext, Disposer } from '../context.ts';
import { PLUGIN_ID } from '../../types.ts';
import { OfficialSideChatPanel } from './Panel.tsx';
import { OfficialSideChatGuide } from './Guide.tsx';
import { InstallGuideEntry } from './GuideEntry.tsx';
import { SideChatToast } from './Toast.tsx';
import { sideChatNotices } from './notices.ts';
import { officialSideChat } from './state.ts';
import { cancelOfficialSideChatActivationWatch, inspectOfficialSideChat } from './install.ts';
import {
  officialSideChatHealth, officialSideChatIssue, officialSideChatIssueMessageKey, type OfficialSideChatIssue,
} from './health.ts';
import { officialSideChatGuide } from './guide-state.ts';

/** Stable overlay id for the install and official-plugin feedback toast. */
const TOAST_ID = 'monozx-sidechat-enhancements.toast';

/** Stable overlay id for the guided official-plugin installer. */
const GUIDE_ID = 'monozx-sidechat-enhancements.install-guide';

/** Start-page guide-card provider identity and its tab kind. */
const GUIDE_TYPE_ID = `${PLUGIN_ID}/install-guide`;
const GUIDE_KIND = 'monozx.sidechat-install-guide';

/** Per-issue session marker so the proactive prompt shows at most once per browser session. */
const INSTALL_PROMPT_KEY = 'sidechat-enhancements:official-install-prompt:';

/**
 * Show a one-time top banner with the install-guide action for a detected
 * official-plugin problem. The Plugins-page status panel remains the persistent
 * entry, so an issue dismissed in this browser session stays reachable there.
 * @param t - bundle translator.
 * @param issue - detected official-plugin problem.
 * @returns nothing.
 */
function showInstallPrompt(t: (key: string) => string, issue: OfficialSideChatIssue): void {
  const key = `${INSTALL_PROMPT_KEY}${issue}`;
  try {
    if (typeof sessionStorage !== 'undefined' && sessionStorage.getItem(key) === '1') return;
    sessionStorage?.setItem(key, '1');
  } catch {
    // Storage can be unavailable in a locked-down webview; show the banner anyway.
  }
  sideChatNotices.show(t(officialSideChatIssueMessageKey(issue)), {
    label: t('installAction'),
    onClick: () => {
      sideChatNotices.dismiss();
      officialSideChatGuide.open();
    },
  });
}

/**
 * Mount the complete official-plugin installation guide feature and start
 * watching the official plugin's health. This owns every registration and
 * timer used by the guide; callers only supply the root context and translator.
 * @param ctx - Client root.
 * @param t - bundle translator.
 * @returns the disposer for the feature's timers and listeners.
 */
export function startInstallGuideFeature(ctx: ClientContext, t: (key: string) => string): Disposer {
  officialSideChatHealth.reset();
  let disposed = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const schedule = (delay: number, run: () => void): void => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      if (!disposed) run();
    }, delay);
    timers.add(timer);
  };

  ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
    name: 'plugins.bundle.config',
    key: PLUGIN_ID,
    inject: () => ({ ctx, t }),
  }, OfficialSideChatPanel)), 'side-chat: official plugin status panel');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: TOAST_ID,
  }, SideChatToast)), 'side-chat: feedback toast');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: GUIDE_ID,
    inject: () => ({ ctx, t }),
  }, OfficialSideChatGuide)), 'side-chat: install guide');

  // The guide card is only useful while the official plugin needs attention.
  // Registering/unregistering its tab type adds/removes the Start-page entry
  // reactively without leaving an empty card cell behind.
  ctx.effect(() => {
    let disposeType: (() => void) | undefined;
    const syncGuideEntry = (): void => {
      const issue = officialSideChatHealth.getSnapshot();
      if (issue === null || issue === undefined) {
        disposeType?.();
        disposeType = undefined;
        return;
      }
      if (disposeType === undefined) {
        disposeType = ctx.sidebarRightTabs.register({
          id: GUIDE_TYPE_ID,
          kind: GUIDE_KIND,
          title: () => t('installGuideOpen'),
          guide: [{
            id: 'open',
            order: 45,
            title: () => t('installGuideEntryTitle'),
            description: () => t('installGuideEntryDescription'),
          }],
        });
      }
    };
    const off = officialSideChatHealth.subscribe(syncGuideEntry);
    syncGuideEntry();
    return () => {
      off();
      disposeType?.();
      disposeType = undefined;
    };
  }, 'side-chat: install guide Start-page entry');

  ctx.effect(() => ctx.slots.inject('sidebar.right.tab.guide.entry', () => ctx.slots.register({
    name: 'sidebar.right.tab.guide.entry',
    key: GUIDE_TYPE_ID,
    inject: () => ({ t }),
  }, InstallGuideEntry)), 'side-chat: install guide Start-page card');

  const read = ctx.get.bind(ctx) as (name: string) => unknown;
  const syncAvailability = (): void => {
    if (disposed) return;
    if (read('remote.sidechat') !== undefined) {
      if (officialSideChat.getSnapshot().status !== 'available') officialSideChat.markAvailable();
      return;
    }
    if (officialSideChat.getSnapshot().status === 'available') officialSideChat.markMissing();
  };
  let detection = 0;
  const detectOfficialIssue = async (): Promise<void> => {
    const ticket = ++detection;
    try {
      const status = await inspectOfficialSideChat(ctx, t);
      if (disposed || ticket !== detection) return;
      const issue = officialSideChatIssue(status);
      officialSideChatHealth.set(issue);
      if (issue !== null) showInstallPrompt(t, issue);
    } catch (error) {
      ctx.logger?.warn(`side-chat: official plugin health check failed (${String(error)})`);
    }
  };
  const syncAvailabilitySoon = (): void => {
    syncAvailability();
    void detectOfficialIssue();
    // A bundle change can precede the new namespace's activation by a beat.
    schedule(250, () => { syncAvailability(); void detectOfficialIssue(); });
    schedule(1500, () => { syncAvailability(); void detectOfficialIssue(); });
  };
  syncAvailability();
  // The same forwarded Host event the official plugin manager refreshes from,
  // plus a reconnect refresh for changes missed while disconnected.
  ctx.effect(() => {
    const offChanged = ctx.remote.$on('plugin-manager/changed', syncAvailabilitySoon);
    const offReset = ctx.on('connection/reset', syncAvailabilitySoon);
    return () => { offChanged(); offReset(); };
  }, 'side-chat: plugin manager availability events');
  schedule(1500, () => {
    syncAvailability();
    if (read('remote.sidechat') === undefined) officialSideChat.markMissing();
    void detectOfficialIssue();
  });
  return () => {
    disposed = true;
    detection += 1;
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    cancelOfficialSideChatActivationWatch();
  };
}
