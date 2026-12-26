/**
 * User-facing notice feature: one overlay host plus adapters that project the
 * compat status store and the DSH release check into the shared notice center.
 */
import type { ClientContext } from '../context.ts';
import { collectCompatIssues, compatStatus, formatCompatIssues } from '../compat-status.ts';
import {
  DSH_BASELINE,
  SUPPORTED_DSH_RANGE,
  isDshVersionSupported,
  readDshVersion,
} from '../dsh-version.ts';
import { noticeDictionaries } from '../locales.ts';
import { NOTICE_PRIORITY, noticeCenter } from './center.ts';
import { installSidechatDevTools } from './dev-tools.ts';
import {
  clearDshWarningDismissal,
  dshVersionNoticeId,
  isDshWarningDismissed,
} from './dsh-warning-dismissal.ts';
import { NoticeHost } from './NoticeHost.tsx';
import {
  clearUpdateReceipt,
  consumeUpdateReceipt,
  writeUpdateReceipt,
} from './update-receipt.ts';
import {
  SELF_PACKAGE,
  SELF_VERSION,
  checkSelfUpdate,
  installSelfUpdate,
  type SelfUpdateCandidate,
} from './updater.ts';

/** Locale namespace owned by the bundle notices. */
export const NOTICES_NS = 'sideChatNotices';

/** Copy for every bundle notice. */
export const NOTICE_COPY = noticeDictionaries;

/** Wait for boot-time service registration before showing durable warnings. */
const SETTLE_DELAY_MS = 1500;

/**
 * Keep the notice center in sync with compat state and the DSH release check.
 * Sticky ids include the issue signature or release version, so a dismissed
 * warning remains hidden until the condition meaningfully changes or clears.
 * @param ctx - Client context carrying the modules service.
 * @param t - notice translator.
 * @returns disposer for subscriptions, timers and emitted notices.
 */
export function startNoticeSources(
  ctx: ClientContext,
  t: (key: string) => string,
): () => void {
  let disposed = false;
  let compatTimer: ReturnType<typeof setTimeout> | undefined;
  let compatId: string | undefined;
  let compatSignature = '';
  let compatDetail = '';
  let versionTimer: ReturnType<typeof setTimeout> | undefined;
  let versionId: string | undefined;
  let updating = false;
  let updatePhase: 'idle' | 'busy' | 'done' = 'idle';
  let availableUpdate: SelfUpdateCandidate | undefined;
  let versionEmitted = false;

  const currentVersion = readDshVersion(ctx);
  const versionDismissed = currentVersion !== undefined && isDshWarningDismissed({
    dshVersion: currentVersion,
    pluginVersion: SELF_VERSION,
  });
  const versionOutOfRange = currentVersion !== undefined && !isDshVersionSupported(currentVersion);
  const versionShouldWarn = versionOutOfRange && !versionDismissed;
  const withVersion = (key: string, version: string): string => t(key).replaceAll('{version}', version);
  const versionDetail = currentVersion === undefined
    ? ''
    : t('dshVersionDetail')
      .replaceAll('{current}', currentVersion)
      .replaceAll('{supported}', SUPPORTED_DSH_RANGE)
      .replaceAll('{baseline}', DSH_BASELINE);

  function publishVersionWarning(): void {
    if (disposed || currentVersion === undefined || !versionShouldWarn || updatePhase !== 'idle') return;
    const id = dshVersionNoticeId(currentVersion);
    const title = [
      versionDetail,
      compatDetail,
      availableUpdate === undefined ? '' : withVersion('dshUpdateAvailable', availableUpdate.version),
    ].filter(line => line !== '').join('\n');
    noticeCenter.upsert({
      id,
      message: t('dshVersionUnsupported'),
      tone: 'warning',
      priority: NOTICE_PRIORITY.version,
      title,
      ...(availableUpdate === undefined ? {} : {
        action: {
          label: withVersion('dshUpdateAction', availableUpdate.version),
          onClick: () => { void runSelfUpdate(id, availableUpdate!); },
        },
      }),
    });
    versionId = id;
  }

  const clearCompat = (): void => {
    if (compatTimer !== undefined) {
      clearTimeout(compatTimer);
      compatTimer = undefined;
    }
    if (compatId !== undefined) {
      noticeCenter.remove(compatId);
      compatId = undefined;
    }
    compatSignature = '';
    compatDetail = '';
  };

  const syncCompat = (): void => {
    if (disposed) return;
    const issues = collectCompatIssues(compatStatus.getSnapshot());
    const signature = issues.map(issue => `${issue.feature}:${issue.phase}:${issue.detail}`).join('|');
    if (signature === '') {
      const hadDetail = compatDetail !== '';
      clearCompat();
      if (hadDetail && versionEmitted && updatePhase === 'idle') publishVersionWarning();
      return;
    }
    if (signature === compatSignature) return;
    if (compatTimer !== undefined) {
      clearTimeout(compatTimer);
      compatTimer = undefined;
    }
    if (compatId !== undefined) {
      noticeCenter.remove(compatId);
      compatId = undefined;
    }
    compatSignature = signature;
    compatDetail = formatCompatIssues(issues, t);
    // An unsupported DSH already has one warning; fold the feature detail into
    // that notice instead of stacking a second nearly identical banner.
    if (versionOutOfRange) {
      if (versionEmitted && updatePhase === 'idle') publishVersionWarning();
      return;
    }
    compatTimer = setTimeout(() => {
      compatTimer = undefined;
      if (disposed || compatSignature !== signature) return;
      noticeCenter.upsert({
        id: `compat:${signature}`,
        message: t('unavailable'),
        tone: 'warning',
        priority: NOTICE_PRIORITY.compat,
        title: compatDetail,
      });
      compatId = `compat:${signature}`;
    }, SETTLE_DELAY_MS);
  };

  const unsubscribe = compatStatus.subscribe(syncCompat);
  syncCompat();

  // A page unload fires pagehide before the browser tears the page down. Treat
  // that as a refresh (keep the dismissal), not as a plugin lifecycle teardown.
  let pageUnloading = false;
  const onPageHide = (): void => { pageUnloading = true; };
  const onPageShow = (): void => { pageUnloading = false; };
  if (typeof window !== 'undefined') {
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('pageshow', onPageShow);
  }

  const receipt = consumeUpdateReceipt();
  if (receipt !== undefined) {
    if (SELF_VERSION === receipt.to) {
      noticeCenter.upsert({
        id: `self-update:${receipt.to}`,
        message: withVersion('dshUpdateComplete', receipt.to),
        tone: 'success',
        priority: NOTICE_PRIORITY.version,
        title: `Updated ${SELF_PACKAGE} from ${receipt.from} to ${receipt.to}`,
      });
    } else {
      noticeCenter.upsert({
        id: `self-update-failed:${receipt.to}`,
        message: withVersion('dshUpdateFailed', receipt.to),
        tone: 'error',
        priority: NOTICE_PRIORITY.version,
        title: `Update to ${SELF_PACKAGE}@${receipt.to} did not complete; running ${SELF_VERSION}`,
      });
    }
  }

  async function runSelfUpdate(id: string, candidate: SelfUpdateCandidate): Promise<void> {
    if (disposed || updating) return;
    updating = true;
    updatePhase = 'busy';
    writeUpdateReceipt(SELF_VERSION, candidate.version);
    noticeCenter.upsert({
      id,
      message: withVersion('dshUpdateBusy', candidate.version),
      tone: 'warning',
      priority: NOTICE_PRIORITY.version,
      title: `Installing ${SELF_PACKAGE}@${candidate.version}`,
      dismissible: false,
    });
    const outcome = await installSelfUpdate(ctx, candidate);
    updating = false;
    if (disposed) return;
    if (outcome.ok) {
      updatePhase = 'done';
      noticeCenter.upsert({
        id,
        message: withVersion('dshUpdateComplete', candidate.version),
        tone: 'success',
        priority: NOTICE_PRIORITY.version,
        title: `Updated ${SELF_PACKAGE} to ${candidate.version}`
          + (outcome.restartRequired ? '; restart DSH to load it' : '; reloading'),
      });
      return;
    }
    updatePhase = 'done';
    clearUpdateReceipt();
    noticeCenter.upsert({
      id,
      message: withVersion('dshUpdateFailed', candidate.version),
      tone: 'error',
      priority: NOTICE_PRIORITY.version,
      title: outcome.error ?? 'update failed',
      action: {
        label: withVersion('dshUpdateAction', candidate.version),
        onClick: () => { void runSelfUpdate(id, candidate); },
      },
    });
  }

  if (currentVersion !== undefined && versionShouldWarn) {
    const id = dshVersionNoticeId(currentVersion);
    versionTimer = setTimeout(() => {
      versionTimer = undefined;
      if (disposed) return;
      versionEmitted = true;
      publishVersionWarning();
      void checkSelfUpdate(ctx, currentVersion).then((check) => {
        if (disposed || versionId !== id || updating || updatePhase !== 'idle' || check.status !== 'available') return;
        availableUpdate = check.candidate;
        publishVersionWarning();
      }).catch(() => {
        // A failed advisory lookup leaves the dismissible warning without an update action.
      });
    }, SETTLE_DELAY_MS);
  }

  return () => {
    disposed = true;
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('pageshow', onPageShow);
    }
    if (!pageUnloading) clearDshWarningDismissal();
    if (compatTimer !== undefined) clearTimeout(compatTimer);
    if (versionTimer !== undefined) clearTimeout(versionTimer);
    if (compatId !== undefined) noticeCenter.remove(compatId);
    if (versionId !== undefined) noticeCenter.remove(versionId);
    unsubscribe();
  };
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
    inject: () => ({ t }),
  }, NoticeHost)), 'dsh-sidechat-enhancements: notice host');
  ctx.effect(() => installSidechatDevTools(), 'dsh-sidechat-enhancements: development tools');
  ctx.effect(() => startNoticeSources(ctx, t), 'dsh-sidechat-enhancements: notice sources');
  ctx.effect(() => () => { noticeCenter.clear() }, 'dsh-sidechat-enhancements: notice center cleanup');
}
