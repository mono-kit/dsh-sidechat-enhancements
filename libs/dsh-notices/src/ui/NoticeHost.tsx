/** Generic React overlay host for one notice center. */
import { useSyncExternalStore, type ReactElement } from 'react'
import {
  IconCheckCircleOutlineRegular,
  IconWarningOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives/client'
import type { Notice, NoticeCenter, NoticeTone } from '../index.js'
import css from './notices.module.css'

function ToneIcon({ tone }: { readonly tone: NoticeTone }): ReactElement | null {
  if (tone === 'neutral') return null
  if (tone === 'success') {
    return (
      <span className={`${css.noticeIcon} ${css.noticeIconSuccess}`} aria-hidden>
        <IconCheckCircleOutlineRegular size={16} />
      </span>
    )
  }
  return (
    <span
      className={`${css.noticeIcon} ${tone === 'warning' ? css.noticeIconWarning : css.noticeIconError}`}
      aria-hidden
    >
      <IconWarningOutlineRegular size={16} />
    </span>
  )
}

/** Props for a centered stack rendered from one notice center. */
export interface NoticeHostProps {
  readonly center: NoticeCenter
  readonly t: (key: string) => string
  /** Package badge for notices that belong to a plugin bundle. */
  readonly pluginOf?: (notice: Notice) => string | undefined
  /** Navigation callback invoked before the clicked notice is dismissed. */
  readonly onPluginClick?: (notice: Notice, plugin: string) => void
  /** Side effect after a notice is dismissed or its badge navigates away. */
  readonly onDismiss?: (notice: Notice) => void
}

/**
 * Render the current notice stack ordered by the center.
 * @param props - notice center, translator and optional plugin badge hooks.
 * @returns the visible notice stack, or null while empty.
 */
export function NoticeHost({
  center, t, pluginOf, onPluginClick, onDismiss,
}: NoticeHostProps): ReactElement | null {
  const notices = useSyncExternalStore(center.subscribe, center.getSnapshot)
  if (notices.length === 0) return null

  const dismiss = (notice: Notice): void => {
    center.dismiss(notice.id)
    onDismiss?.(notice)
  }

  return (
    <div className={css.noticeStack}>
      {notices.map(notice => {
        const plugin = pluginOf?.(notice)
        return (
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
              {plugin === undefined
                ? null
                : onPluginClick === undefined
                  ? <span className={css.noticePlugin}>{plugin}</span>
                  : (
                      <button
                        type='button'
                        className={css.noticePlugin}
                        onClick={() => {
                          onPluginClick(notice, plugin)
                          dismiss(notice)
                        }}
                      >
                        {plugin}
                      </button>
                    )}
              {notice.title === undefined || notice.title.trim() === ''
                ? null
                : <span className={css.noticeDetail}>{notice.title}</span>}
              <span className={css.noticeText}>{notice.message}</span>
            </span>
            {notice.action === undefined ? null : (
              <button
                type='button'
                className={css.noticeAction}
                onClick={() => { notice.action?.onClick() }}
              >
                {notice.action.label}
              </button>
            )}
            {notice.dismissible ? (
              <button
                type='button'
                className={css.noticeAction}
                onClick={() => { dismiss(notice) }}
              >
                {t('dismiss')}
              </button>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
