/**
 * User-facing notice feature: register localized copy and the overlay host,
 * and bind the shared release/compat notice policy to this bundle's metadata.
 */
import type { ClientContext } from '../context.ts';
import { compatStatus } from '../compat-status.ts';
import {
  DSH_BASELINE,
  SUPPORTED_DSH_RANGE,
} from '../dsh-version.ts';
import { noticeDictionaries } from '../locales.ts';
import { startPluginUpdateNotices } from '@monozx/dsh-notices';
import { NOTICE_PRIORITY, noticeCenter } from './center.ts';
import { installSidechatDevTools } from './dev-tools.ts';
import { dshWarningDismissalStore } from './dsh-warning-dismissal.ts';
import { NoticeHost } from './NoticeHost.tsx';
import { updateReceiptStore } from './update-receipt.ts';
import { SELF_PACKAGE, SELF_VERSION } from './updater.ts';

/** Locale namespace owned by the bundle notices. */
export const NOTICES_NS = 'sideChatNotices';

/** Copy for every bundle notice. */
export const NOTICE_COPY = noticeDictionaries;

/**
 * Bind the shared update/compat notice policy to sidechat's package identity,
 * support policy, compat store and storage keys.
 * @param ctx - Client context carrying the modules service.
 * @param t - notice translator.
 * @returns disposer for subscriptions, timers and emitted notices.
 */
export function startNoticeSources(
  ctx: ClientContext,
  t: (key: string) => string,
): () => void {
  return startPluginUpdateNotices({
    ctx,
    center: noticeCenter,
    t,
    packageName: SELF_PACKAGE,
    installedVersion: SELF_VERSION,
    support: {
      supportedRange: SUPPORTED_DSH_RANGE,
      baseline: DSH_BASELINE,
    },
    compatStatus,
    dismissal: dshWarningDismissalStore,
    receipts: updateReceiptStore,
    versionPriority: NOTICE_PRIORITY.version,
    compatPriority: NOTICE_PRIORITY.compat,
    compatExcludeFeatures: ['notices'],
  });
}

/**
 * Register the localized copy, the single notice overlay host and the notice
 * sources for the bundle.
 * @compat-feature notices
 */
export function mountNotices(ctx: ClientContext): void {
  for (const [locale, dictionary] of Object.entries(NOTICE_COPY)) {
    ctx.effect(
      () => ctx.locale.register(NOTICES_NS, locale, dictionary),
      `dsh-sidechat-enhancements: notice copy ${locale}`,
    );
  }
  const t = ctx.locale.bind(NOTICES_NS) as (key: string) => string;
  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'monozx-sidechat-enhancements.notices',
    inject: () => ({
      t,
      openPlugin: () => {
        const navigation = ctx.get('pluginNavigation') as {
          readonly openBundle?: (packageName: string) => void
        } | undefined;
        navigation?.openBundle?.(SELF_PACKAGE);
      },
    }),
  }, NoticeHost)), 'dsh-sidechat-enhancements: notice host');
  ctx.effect(() => installSidechatDevTools(), 'dsh-sidechat-enhancements: development tools');
  ctx.effect(() => startNoticeSources(ctx, t), 'dsh-sidechat-enhancements: notice sources');
  ctx.effect(() => () => { noticeCenter.clear() }, 'dsh-sidechat-enhancements: notice center cleanup');
}
