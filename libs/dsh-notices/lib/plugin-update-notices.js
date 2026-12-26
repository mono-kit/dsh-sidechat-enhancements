/**
 * Generic release/version notice policy for a DSH plugin bundle: compatibility
 * details, unsupported-DSH warnings, dismissal-aware background update checks,
 * update progress/failure feedback and startup receipt confirmation.
 */
import { collectCompatIssues, formatCompatIssues, } from '@monozx/dsh-compat';
import { checkSelfUpdate, installSelfUpdate, isDshVersionSupported, readDshVersion, } from '@monozx/dsh-release';
import { dshVersionNoticeId, } from './warning-dismissal.js';
/** Default wait for boot-time service registration before durable warnings. */
export const DEFAULT_NOTICE_SETTLE_DELAY_MS = 1500;
/**
 * Keep one plugin's notice center in sync with its compat status and DSH
 * release check. Returns a disposer that removes timers, listeners and notices.
 * @param options - plugin identity, support policy and storage bindings.
 * @returns disposer for subscriptions, timers and emitted notices.
 */
export function startPluginUpdateNotices(options) {
    const { ctx, center, t, packageName, installedVersion, support, compatStatus, dismissal, receipts, } = options;
    const versionPriority = options.versionPriority ?? 60;
    const compatPriority = options.compatPriority ?? 50;
    const settleDelayMs = options.settleDelayMs ?? DEFAULT_NOTICE_SETTLE_DELAY_MS;
    let disposed = false;
    let compatTimer;
    let compatId;
    let compatSignature = '';
    let compatDetail = '';
    let versionTimer;
    let versionId;
    let updating = false;
    let updatePhase = 'idle';
    let availableUpdate;
    let versionEmitted = false;
    const currentVersion = readDshVersion(ctx);
    const versionDismissed = currentVersion !== undefined && dismissal.isDismissed({
        dshVersion: currentVersion,
        pluginVersion: installedVersion,
    });
    const versionOutOfRange = currentVersion !== undefined && !isDshVersionSupported(currentVersion, support.supportedRange);
    const withVersion = (key, version) => t(key).replaceAll('{version}', version);
    const versionDetail = currentVersion === undefined
        ? ''
        : t('dshVersionDetail')
            .replaceAll('{current}', currentVersion)
            .replaceAll('{supported}', support.supportedRange)
            .replaceAll('{baseline}', support.baseline);
    function publishVersionWarning() {
        if (disposed || currentVersion === undefined || !versionOutOfRange || updatePhase !== 'idle')
            return;
        if (versionDismissed && availableUpdate === undefined)
            return;
        const id = dshVersionNoticeId(currentVersion);
        const title = [
            versionDetail,
            compatDetail,
            availableUpdate === undefined ? '' : withVersion('dshUpdateAvailable', availableUpdate.version),
        ].filter(line => line !== '').join('\n');
        center.upsert({
            id,
            message: t(compatDetail === ''
                ? 'dshVersionUnsupported'
                : 'dshVersionUnsupportedIncompatible'),
            tone: 'warning',
            priority: versionPriority,
            title,
            ...(availableUpdate === undefined ? {} : {
                action: {
                    label: withVersion('dshUpdateAction', availableUpdate.version),
                    onClick: () => { void runSelfUpdate(id, availableUpdate); },
                },
            }),
        });
        versionId = id;
    }
    function checkForCompatibleUpdate() {
        if (disposed || currentVersion === undefined || !versionOutOfRange || updatePhase !== 'idle')
            return;
        void checkSelfUpdate(ctx, currentVersion, { packageName, installedVersion }).then((check) => {
            if (disposed || updating || updatePhase !== 'idle' || check.status !== 'available')
                return;
            const firstCandidate = availableUpdate === undefined;
            availableUpdate = check.candidate;
            versionEmitted = true;
            if (firstCandidate) {
                // A dismissed static warning must not suppress an actionable update.
                // Clear only the in-memory dismissal; the persisted one continues to
                // suppress the warning on a future check that finds no new release.
                center.remove(dshVersionNoticeId(currentVersion));
            }
            publishVersionWarning();
        }).catch(() => {
            // A failed advisory lookup leaves only the optional non-update warning.
        });
    }
    const clearCompat = () => {
        if (compatTimer !== undefined) {
            clearTimeout(compatTimer);
            compatTimer = undefined;
        }
        if (compatId !== undefined) {
            center.remove(compatId);
            compatId = undefined;
        }
        compatSignature = '';
        compatDetail = '';
    };
    const syncCompat = () => {
        if (disposed)
            return;
        const issues = collectCompatIssues(compatStatus.getSnapshot(), {
            excludeFeatures: options.compatExcludeFeatures ?? [],
        });
        const signature = issues.map(issue => `${issue.feature}:${issue.phase}:${issue.detail}`).join('|');
        if (signature === '') {
            const hadDetail = compatDetail !== '';
            clearCompat();
            if (hadDetail && versionEmitted && updatePhase === 'idle')
                publishVersionWarning();
            return;
        }
        if (signature === compatSignature)
            return;
        if (compatTimer !== undefined) {
            clearTimeout(compatTimer);
            compatTimer = undefined;
        }
        if (compatId !== undefined) {
            center.remove(compatId);
            compatId = undefined;
        }
        compatSignature = signature;
        compatDetail = formatCompatIssues(issues, t);
        // An unsupported DSH already has one warning; fold the feature detail into
        // that notice instead of stacking a second nearly identical banner.
        if (versionOutOfRange) {
            if (versionEmitted && updatePhase === 'idle')
                publishVersionWarning();
            return;
        }
        compatTimer = setTimeout(() => {
            compatTimer = undefined;
            if (disposed || compatSignature !== signature)
                return;
            center.upsert({
                id: `compat:${signature}`,
                message: t('unavailable'),
                tone: 'warning',
                priority: compatPriority,
                title: compatDetail,
            });
            compatId = `compat:${signature}`;
        }, settleDelayMs);
    };
    const unsubscribe = compatStatus.subscribe(syncCompat);
    syncCompat();
    // A page unload fires pagehide before the browser tears the page down. Treat
    // that as a refresh (keep the dismissal), not as a plugin lifecycle teardown.
    let pageUnloading = false;
    const onPageHide = () => { pageUnloading = true; };
    const onPageShow = () => { pageUnloading = false; };
    if (typeof window !== 'undefined') {
        window.addEventListener('pagehide', onPageHide);
        window.addEventListener('pageshow', onPageShow);
    }
    const receipt = receipts.consume();
    if (receipt !== undefined) {
        if (installedVersion === receipt.to) {
            center.upsert({
                id: `self-update:${receipt.to}`,
                message: withVersion('dshUpdateComplete', receipt.to),
                tone: 'success',
                priority: versionPriority,
                title: `Updated ${packageName} from ${receipt.from} to ${receipt.to}`,
            });
        }
        else {
            center.upsert({
                id: `self-update-failed:${receipt.to}`,
                message: withVersion('dshUpdateFailed', receipt.to),
                tone: 'error',
                priority: versionPriority,
                title: `Update to ${packageName}@${receipt.to} did not complete; running ${installedVersion}`,
            });
        }
    }
    async function runSelfUpdate(id, candidate) {
        if (disposed || updating)
            return;
        updating = true;
        updatePhase = 'busy';
        receipts.write(installedVersion, candidate.version);
        center.upsert({
            id,
            message: withVersion('dshUpdateBusy', candidate.version),
            tone: 'warning',
            priority: versionPriority,
            title: `Installing ${packageName}@${candidate.version}`,
            dismissible: false,
        });
        const outcome = await installSelfUpdate(ctx, { packageName, installedVersion }, candidate);
        updating = false;
        if (disposed)
            return;
        if (outcome.ok) {
            updatePhase = 'done';
            center.upsert({
                id,
                message: withVersion('dshUpdateComplete', candidate.version),
                tone: 'success',
                priority: versionPriority,
                title: `Updated ${packageName} to ${candidate.version}`
                    + (outcome.restartRequired ? '; restart DSH to load it' : '; reloading'),
            });
            return;
        }
        updatePhase = 'done';
        receipts.clear();
        center.upsert({
            id,
            message: withVersion('dshUpdateFailed', candidate.version),
            tone: 'error',
            priority: versionPriority,
            title: outcome.error ?? 'update failed',
            action: {
                label: withVersion('dshUpdateAction', candidate.version),
                onClick: () => { void runSelfUpdate(id, candidate); },
            },
        });
    }
    if (currentVersion !== undefined && versionOutOfRange) {
        versionTimer = setTimeout(() => {
            versionTimer = undefined;
            if (disposed)
                return;
            if (!versionDismissed) {
                versionEmitted = true;
                publishVersionWarning();
            }
            checkForCompatibleUpdate();
        }, settleDelayMs);
    }
    return () => {
        disposed = true;
        if (typeof window !== 'undefined') {
            window.removeEventListener('pagehide', onPageHide);
            window.removeEventListener('pageshow', onPageShow);
        }
        if (!pageUnloading)
            dismissal.clear();
        if (compatTimer !== undefined)
            clearTimeout(compatTimer);
        if (versionTimer !== undefined)
            clearTimeout(versionTimer);
        if (compatId !== undefined)
            center.remove(compatId);
        if (versionId !== undefined)
            center.remove(versionId);
        unsubscribe();
    };
}
