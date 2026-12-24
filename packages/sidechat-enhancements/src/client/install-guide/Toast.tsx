/** Toast for official-plugin installation and status feedback. */
import { useEffect, useSyncExternalStore, type ReactElement } from 'react';
import { IconCheckCircleOutlineRegular, IconWarningOutlineRegular } from '@deepseek-ai/dsh-client-ui-primitives/client';
import css from './toast.module.css';
import { sideChatNotices } from './notices.ts';

/**
 * Render the latest notice and dismiss it after a short timeout.
 * @returns the toast, or null when there is no notice.
 */
export function SideChatToast(): ReactElement | null {
  const notice = useSyncExternalStore(sideChatNotices.subscribe, sideChatNotices.getSnapshot);
  useEffect(() => {
    if (notice === null) return;
    const timer = window.setTimeout(() => { sideChatNotices.dismiss(); }, notice.action === undefined ? 4200 : 9000);
    return () => { window.clearTimeout(timer); };
  }, [notice]);
  if (notice === null) return null;
  return (
    <div key={notice.serial}
      className={`${css.sideChatToast} ${notice.tone === 'success' ? css.sideChatToastSuccess : notice.tone === 'error' ? css.sideChatToastError : ''}`}
      role={notice.tone === 'error' ? 'alert' : 'status'} aria-live='polite'>
      {notice.tone === 'success' && <span className={`${css.sideChatToastIcon} ${css.sideChatToastIconSuccess}`} aria-hidden><IconCheckCircleOutlineRegular size={16} /></span>}
      {notice.tone === 'error' && <span className={`${css.sideChatToastIcon} ${css.sideChatToastIconError}`} aria-hidden><IconWarningOutlineRegular size={16} /></span>}
      <span className={css.sideChatToastText}>{notice.text}</span>
      {notice.action === undefined ? null : (
        <button type='button' className={css.sideChatToastAction} onClick={() => { notice.action?.onClick(); }}>
          {notice.action.label}
        </button>
      )}
    </div>
  );
}
