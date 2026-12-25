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
import { NoticeHost } from './NoticeHost.tsx';

/** Locale namespace owned by the bundle notices. */
export const NOTICES_NS = 'sideChatNotices';

/** Copy for every bundle notice. */
const NOTICE_COPY: Record<string, Record<string, string>> = {
  zh: {
    unavailable: '当前 DSH 版本不支持部分侧聊增强功能，已跳过不兼容的功能。',
    dshVersionUnsupported: '当前 DSH 版本不在本侧聊增强的支持范围内，部分功能可能无法正常工作。',
    dismiss: '关闭',
  },
  en: {
    unavailable: 'Some side-chat enhancements are unavailable in this DSH version.',
    dshVersionUnsupported: 'This DSH version is outside the support range of this side-chat enhancement build; some features may not work correctly.',
    dismiss: 'Dismiss',
  },
  ja: {
    unavailable: 'この DSH バージョンでは一部のサイド会話拡張機能を利用できません。',
    dshVersionUnsupported: 'この DSH バージョンはこのサイド会話拡張のサポート範囲外です。一部の機能が正しく動作しない可能性があります。',
    dismiss: '閉じる',
  },
  es: {
    unavailable: 'Algunas mejoras de las conversaciones laterales no están disponibles en esta versión de DSH.',
    dshVersionUnsupported: 'Esta versión de DSH está fuera del rango de soporte de esta mejora de conversaciones laterales; algunas funciones podrían no funcionar correctamente.',
    dismiss: 'Cerrar',
  },
  fr: {
    unavailable: 'Certaines améliorations des conversations latérales ne sont pas disponibles dans cette version de DSH.',
    dshVersionUnsupported: 'Cette version de DSH est hors de la plage prise en charge par cette amélioration des conversations latérales ; certaines fonctionnalités peuvent ne pas fonctionner correctement.',
    dismiss: 'Fermer',
  },
  de: {
    unavailable: 'Einige Seitenchat-Erweiterungen sind in dieser DSH-Version nicht verfügbar.',
    dshVersionUnsupported: 'Diese DSH-Version liegt außerhalb des Unterstützungsbereichs dieser Seitenchat-Erweiterung; einige Funktionen funktionieren möglicherweise nicht richtig.',
    dismiss: 'Schließen',
  },
  ru: {
    unavailable: 'Некоторые улучшения боковых разговоров недоступны в этой версии DSH.',
    dshVersionUnsupported: 'Эта версия DSH выходит за пределы поддерживаемого диапазона этого расширения боковых разговоров; некоторые функции могут работать неправильно.',
    dismiss: 'Закрыть',
  },
  pt: {
    unavailable: 'Algumas melhorias das conversas laterais não estão disponíveis nesta versão do DSH.',
    dshVersionUnsupported: 'Esta versão do DSH está fora do intervalo de suporte desta melhoria de conversas laterais; algumas funções podem não funcionar corretamente.',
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

  const currentVersion = readDshVersion(ctx);
  if (currentVersion !== undefined && !isDshVersionSupported(currentVersion)) {
    const id = `dsh-version:${currentVersion}`;
    versionTimer = setTimeout(() => {
      versionTimer = undefined;
      if (disposed) return;
      noticeCenter.upsert({
        id,
        message: t('dshVersionUnsupported'),
        tone: 'warning',
        priority: NOTICE_PRIORITY.version,
        title: `DSH ${currentVersion}; supported ${SUPPORTED_DSH_RANGE}; baseline ${DSH_BASELINE}`,
      });
      versionId = id;
    }, SETTLE_DELAY_MS);
  }

  return () => {
    disposed = true;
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
  ctx.effect(() => startNoticeSources(ctx, t), 'dsh-sidechat-enhancements: notice sources');
  ctx.effect(() => () => { noticeCenter.clear() }, 'dsh-sidechat-enhancements: notice center cleanup');
}
