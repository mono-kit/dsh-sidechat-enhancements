/**
 * User-facing notice feature: one overlay host plus adapters that project the
 * compat status store and the DSH release check into the shared notice center.
 */
import type { ClientContext } from '../context.ts';
import { collectCompatIssues, compatStatus } from '../compat-status.ts';
import {
  DSH_BASELINE,
  SUPPORTED_DSH_RANGE,
  isDshVersionSupported,
  readDshVersion,
} from '../dsh-version.ts';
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
export const NOTICE_COPY: Record<string, Record<string, string>> = {
  zh: {
    unavailable: '当前 DSH 版本不支持部分侧聊增强功能，已跳过不兼容的功能。',
    dshVersionUnsupported: '当前 DSH 版本不在本侧聊增强的支持范围内，部分功能可能无法正常工作。',
    dshUpdateAction: '更新到 {version}',
    dshUpdateBusy: '正在将侧聊增强更新到 {version}…',
    dshUpdateComplete: '已更新到 {version}。如未自动生效，请重启 DSH。',
    dshUpdateFailed: '无法将侧聊增强更新到 {version}。可重试，或到 Plugins 手动更新。',
    dismiss: '关闭',
  },
  en: {
    unavailable: 'Some side-chat enhancements are unavailable in this DSH version.',
    dshVersionUnsupported: 'This DSH version is outside the support range of this side-chat enhancement build; some features may not work correctly.',
    dshUpdateAction: 'Update to {version}',
    dshUpdateBusy: 'Updating Side chat enhancements to {version}…',
    dshUpdateComplete: 'Updated to {version}. Restart DSH if it does not reload.',
    dshUpdateFailed: 'Could not update Side chat enhancements to {version}. Retry, or update from Plugins.',
    dismiss: 'Dismiss',
  },
  ja: {
    unavailable: 'この DSH バージョンでは一部のサイド会話拡張機能を利用できません。',
    dshVersionUnsupported: 'この DSH バージョンはこのサイド会話拡張のサポート範囲外です。一部の機能が正しく動作しない可能性があります。',
    dshUpdateAction: 'バージョン {version} に更新',
    dshUpdateBusy: 'サイド会話拡張を {version} に更新しています…',
    dshUpdateComplete: '{version} に更新しました。自動で反映されない場合は DSH を再起動してください。',
    dshUpdateFailed: 'サイド会話拡張を {version} に更新できませんでした。再試行するか、Plugins から更新してください。',
    dismiss: '閉じる',
  },
  es: {
    unavailable: 'Algunas mejoras de las conversaciones laterales no están disponibles en esta versión de DSH.',
    dshVersionUnsupported: 'Esta versión de DSH está fuera del rango de soporte de esta mejora de conversaciones laterales; algunas funciones podrían no funcionar correctamente.',
    dshUpdateAction: 'Actualizar a {version}',
    dshUpdateBusy: 'Actualizando las mejoras de conversaciones laterales a {version}…',
    dshUpdateComplete: 'Actualizado a {version}. Reinicia DSH si no se recarga.',
    dshUpdateFailed: 'No se pudieron actualizar las mejoras de conversaciones laterales a {version}. Reintenta o actualiza desde Plugins.',
    dismiss: 'Cerrar',
  },
  fr: {
    unavailable: 'Certaines améliorations des conversations latérales ne sont pas disponibles dans cette version de DSH.',
    dshVersionUnsupported: 'Cette version de DSH est hors de la plage prise en charge par cette amélioration des conversations latérales ; certaines fonctionnalités peuvent ne pas fonctionner correctement.',
    dshUpdateAction: 'Mettre à jour vers {version}',
    dshUpdateBusy: 'Mise à jour des améliorations des conversations latérales vers {version}…',
    dshUpdateComplete: 'Mis à jour vers {version}. Redémarrez DSH si le rechargement ne se fait pas.',
    dshUpdateFailed: 'Impossible de mettre à jour les améliorations des conversations latérales vers {version}. Réessayez ou mettez-les à jour depuis Plugins.',
    dismiss: 'Fermer',
  },
  de: {
    unavailable: 'Einige Seitenchat-Erweiterungen sind in dieser DSH-Version nicht verfügbar.',
    dshVersionUnsupported: 'Diese DSH-Version liegt außerhalb des Unterstützungsbereichs dieser Seitenchat-Erweiterung; einige Funktionen funktionieren möglicherweise nicht richtig.',
    dshUpdateAction: 'Auf {version} aktualisieren',
    dshUpdateBusy: 'Seitenchat-Erweiterungen werden auf {version} aktualisiert…',
    dshUpdateComplete: 'Auf {version} aktualisiert. Starte DSH neu, falls es nicht automatisch neu lädt.',
    dshUpdateFailed: 'Die Seitenchat-Erweiterungen konnten nicht auf {version} aktualisiert werden. Versuche es erneut oder aktualisiere über Plugins.',
    dismiss: 'Schließen',
  },
  ru: {
    unavailable: 'Некоторые улучшения боковых разговоров недоступны в этой версии DSH.',
    dshVersionUnsupported: 'Эта версия DSH выходит за пределы поддерживаемого диапазона этого расширения боковых разговоров; некоторые функции могут работать неправильно.',
    dshUpdateAction: 'Обновить до версии {version}',
    dshUpdateBusy: 'Обновление улучшений боковых разговоров до версии {version}…',
    dshUpdateComplete: 'Обновлено до версии {version}. Перезапустите DSH, если обновление не применилось автоматически.',
    dshUpdateFailed: 'Не удалось обновить улучшения боковых разговоров до версии {version}. Повторите попытку или обновитесь через Plugins.',
    dismiss: 'Закрыть',
  },
  pt: {
    unavailable: 'Algumas melhorias das conversas laterais não estão disponíveis nesta versão do DSH.',
    dshVersionUnsupported: 'Esta versão do DSH está fora do intervalo de suporte desta melhoria de conversas laterais; algumas funções podem não funcionar corretamente.',
    dshUpdateAction: 'Atualizar para {version}',
    dshUpdateBusy: 'Atualizando as melhorias de conversas laterais para {version}…',
    dshUpdateComplete: 'Atualizado para {version}. Reinicie o DSH se não recarregar.',
    dshUpdateFailed: 'Não foi possível atualizar as melhorias de conversas laterais para {version}. Tente novamente ou atualize em Plugins.',
    dismiss: 'Fechar',
  },
};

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
  let versionTimer: ReturnType<typeof setTimeout> | undefined;
  let versionId: string | undefined;
  let updating = false;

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
  };

  const syncCompat = (): void => {
    if (disposed) return;
    const issues = collectCompatIssues(compatStatus.getSnapshot());
    const signature = issues.map(issue => `${issue.feature}:${issue.phase}:${issue.detail}`).join('|');
    if (signature === '') {
      clearCompat();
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
    const detail = issues.map(issue => `${issue.feature} (${issue.phase}): ${issue.detail}`).join('\n');
    compatTimer = setTimeout(() => {
      compatTimer = undefined;
      if (disposed || compatSignature !== signature) return;
      noticeCenter.upsert({
        id: `compat:${signature}`,
        message: t('unavailable'),
        tone: 'warning',
        priority: NOTICE_PRIORITY.compat,
        title: detail,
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

  const withVersion = (key: string, version: string): string => t(key).replaceAll('{version}', version);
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

  const currentVersion = readDshVersion(ctx);
  const versionDismissed = currentVersion !== undefined && isDshWarningDismissed({
    dshVersion: currentVersion,
    pluginVersion: SELF_VERSION,
  });
  if (currentVersion !== undefined && !versionDismissed && !isDshVersionSupported(currentVersion)) {
    const id = dshVersionNoticeId(currentVersion);
    versionTimer = setTimeout(() => {
      versionTimer = undefined;
      if (disposed) return;
      const base = {
        id,
        tone: 'warning' as const,
        priority: NOTICE_PRIORITY.version,
        title: `DSH ${currentVersion}; supported ${SUPPORTED_DSH_RANGE}; baseline ${DSH_BASELINE}`,
      };
      noticeCenter.upsert({
        ...base,
        message: t('dshVersionUnsupported'),
      });
      versionId = id;
      void checkSelfUpdate(ctx, currentVersion).then((check) => {
        if (disposed || versionId !== id || updating || check.status !== 'available') return;
        noticeCenter.upsert({
          ...base,
          message: t('dshVersionUnsupported'),
          title: `${base.title}; update ${check.candidate.version}`,
          action: {
            label: withVersion('dshUpdateAction', check.candidate.version),
            onClick: () => { void runSelfUpdate(id, check.candidate); },
          },
        });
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
