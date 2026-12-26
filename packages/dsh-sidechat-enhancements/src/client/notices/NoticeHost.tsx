/** The single shell overlay that renders every notice in the bundle. */
import { useSyncExternalStore, type ReactElement } from 'react';
import {
  IconCheckCircleOutlineRegular,
  IconWarningOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { NoticeTone } from '@monozx/dsh-notices';
import { noticeCenter } from './center.ts';
import {
  dismissDshWarning,
  dshVersionFromNoticeId,
} from './dsh-warning-dismissal.ts';
import css from './notices.module.css';
import { SELF_VERSION } from './updater.ts';

function ToneIcon({ tone }: { readonly tone: NoticeTone }): ReactElement | null {
  if (tone === 'neutral') return null;
  if (tone === 'success') {
    return (
      <span className={`${css.noticeIcon} ${css.noticeIconSuccess}`} aria-hidden>
        <IconCheckCircleOutlineRegular size={16} />
      </span>
    );
  }
  return (
    <span
      className={`${css.noticeIcon} ${tone === 'warning' ? css.noticeIconWarning : css.noticeIconError}`}
      aria-hidden
    >
      <IconWarningOutlineRegular size={16} />
    </span>
  );
}

interface NoticeHostProps {
  readonly t: (key: string) => string
}

/**
 * Render the current notice stack. The stack is ordered by the center and the
 * same component hosts transient feedback and sticky compatibility warnings.
 */
export function NoticeHost({ t }: NoticeHostProps): ReactElement | null {
  const notices = useSyncExternalStore(noticeCenter.subscribe, noticeCenter.getSnapshot);
  if (notices.length === 0) return null;

  const dismiss = (id: string): void => {
    noticeCenter.dismiss(id);
    const dshVersion = dshVersionFromNoticeId(id);
    if (dshVersion !== undefined) {
      dismissDshWarning({ dshVersion, pluginVersion: SELF_VERSION });
    }
  };

  return (
    <div className={css.noticeStack}>
      {notices.map(notice => (
        <div
          key={notice.id}
          className={`${css.notice} ${
            notice.tone === 'success'
              ? css.noticeSuccess
              : notice.tone === 'warning'
                ? css.noticeWarning
                : notice.tone === 'error'
                  ? css.noticeError
                  : ''
          }`}
          role={notice.tone === 'error' ? 'alert' : 'status'}
          aria-live='polite'
          title={notice.title}
        >
          <ToneIcon tone={notice.tone} />
          <span className={css.noticeBody}>
            <span className={css.noticeText}>{notice.message}</span>
            {notice.title === undefined || notice.title.trim() === ''
              ? null
              : <span className={css.noticeDetail}>{notice.title}</span>}
          </span>
          {notice.action === undefined ? null : (
            <button
              type='button'
              className={css.noticeAction}
              onClick={() => { notice.action?.onClick(); }}
            >
              {notice.action.label}
            </button>
          )}
          {notice.dismissible ? (
            <button
              type='button'
              className={css.noticeAction}
              onClick={() => { dismiss(notice.id); }}
            >
              {t('dismiss')}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
