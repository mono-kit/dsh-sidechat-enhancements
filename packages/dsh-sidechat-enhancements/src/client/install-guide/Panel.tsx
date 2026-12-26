/** Plugins-page installation/version panel for the official side-chat plugin. */
import type { ReactElement } from 'react';
import {
  Button, IconCheckCircleOutlineRegular, IconWarningOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { PropsRuntime } from '../../../types';
import type { ClientContext } from '../context.ts';
import { showInstallFeedback } from '../notices/center.ts';
import css from './panel.module.css';
import { officialSideChatGuide } from './guide-state.ts';
import { OFFICIAL_MIN_VERSION, OFFICIAL_PACKAGE } from './state.ts';
import { officialStatusText } from './status-copy.ts';
import { useOfficialSideChatStatus } from './use-official-side-chat-status.ts';
import { CompatibilityUpdatePanel } from './CompatibilityUpdatePanel.tsx';

export { officialActionText, officialStatusText } from './status-copy.ts';

/** Injected root context and bundle translator. */
export interface OfficialSideChatPanelInjected {
  /** Root Client context used for Remote/service reads. */
  readonly ctx: ClientContext;
  /** Bundle translator. */
  readonly t: (key: string) => string;
}

/** Runtime bundle-page props plus the injected panel face. */
export type OfficialSideChatPanelProps =
  PropsRuntime<'plugins.bundle.config'> & OfficialSideChatPanelInjected;

/**
 * Render the official plugin's version/install state on the bundle page.
 * @param props - requested view, root context and translator.
 * @returns the panel, or null for the unused summary view.
 */
export function OfficialSideChatPanel({ view, ctx, t }: OfficialSideChatPanelProps): ReactElement | null {
  const {
    status, error, checking, checkResult, unavailable, settled,
    actionLabel, canAct, runCheck, runAction,
  } = useOfficialSideChatStatus(ctx, t);

  if (view === 'summary') return null;

  const checkStatus = async (): Promise<void> => {
    const result = await runCheck();
    if (result.ok && result.status !== undefined) {
      showInstallFeedback(
        `${t('officialCheckedSuccess')}: ${officialStatusText(result.status, t)}`,
        undefined,
        'success',
      );
    } else {
      showInstallFeedback(
        `${t('officialCheckedFailed')}: ${result.error ?? t('officialCheckedUnknownError')}`,
        undefined,
        'error',
      );
    }
  };

  return (
    <div className={css.configPage}>
      <CompatibilityUpdatePanel ctx={ctx} t={t} />
      <section className={css.officialPanel} aria-label={t('officialPanelTitle')}>
        <div className={css.officialHeader}>
          <div className={css.officialTitleGroup}>
            <h3>{t('officialPanelTitle')}</h3>
            <code className={css.officialPackage}>{OFFICIAL_PACKAGE}</code>
            <p>{t('officialPanelHint')}</p>
          </div>
          <div className={css.officialCheckArea}>
            <Button size='sm' variant='outline' onClick={() => { officialSideChatGuide.open(); }}>
              {t('installGuideOpen')}
            </Button>
            <Button size='sm' variant='outline' disabled={checking} onClick={() => { void checkStatus(); }}>
              {checking ? t('officialChecking') : t('officialActionRefresh')}
            </Button>
            {checkResult === null ? null : (
              <span className={checkResult === 'success' ? css.officialCheckSuccess : css.officialCheckError}
                role='status' aria-live='polite'>
                {checkResult === 'success'
                  ? <IconCheckCircleOutlineRegular size={13} aria-hidden />
                  : <IconWarningOutlineRegular size={13} aria-hidden />}
                {checkResult === 'success' ? t('officialCheckedSuccess') : t('officialCheckedFailed')}
              </span>
            )}
          </div>
        </div>
        <div className={css.officialCard}>
          <div className={css.officialRow}>
            <div className={css.officialRowMain}>
              <strong className={css.officialLabel}>{t('officialExpectedVersion')}</strong>
            </div>
            <code className={css.officialValue}>{status?.expected ?? '…'}</code>
          </div>
          <div className={css.officialRow}>
            <div className={css.officialRowMain}>
              <strong className={css.officialLabel}>{t('officialMinimumVersion')}</strong>
            </div>
            <code className={css.officialValue}>{OFFICIAL_MIN_VERSION}</code>
          </div>
          <div className={css.officialRow}>
            <div className={css.officialRowMain}>
              <strong className={css.officialLabel}>{t('officialInstalledVersion')}</strong>
            </div>
            <code className={css.officialValue}>
              {status?.version ?? (status?.installed === false ? t('officialStatusNotInstalled') : '…')}
            </code>
          </div>
          <div className={css.officialRow}>
            <div className={css.officialRowMain}>
              <strong className={css.officialLabel}>{t('officialStatus')}</strong>
              <span className={settled ? css.officialStateOn : css.officialState}>
                {status === null ? t('officialChecking') : officialStatusText(status, t)}
              </span>
            </div>
            <Button size='sm' variant={settled || unavailable ? 'outline' : 'primary'} disabled={!canAct}
              onClick={() => { void runAction(); }}>
              {actionLabel}
            </Button>
          </div>
          {error === null ? null : <p className={css.officialError} role='alert'>{error}</p>}
          {status?.error === undefined ? null : <p className={css.officialError} role='alert'>{status.error}</p>}
        </div>
      </section>
    </div>
  );
}
