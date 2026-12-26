/** Sidechat-bound adapter for the shared generic notice overlay host. */
import type { ReactElement } from 'react';
import { NoticeHost as SharedNoticeHost } from '@monozx/dsh-notices/ui';
import type { Notice } from '@monozx/dsh-notices';
import { noticeCenter } from './center.ts';
import {
  dismissDshWarning,
  dshVersionFromNoticeId,
} from './dsh-warning-dismissal.ts';
import { SELF_PACKAGE, SELF_VERSION } from './updater.ts';

/** Package badge for notices that describe this bundle or its updates. */
function noticePlugin(notice: Notice): string | undefined {
  return notice.id.startsWith('dsh-version:')
    || notice.id.startsWith('compat:')
    || notice.id.startsWith('self-update:')
    || notice.id.startsWith('self-update-failed:')
    ? SELF_PACKAGE
    : undefined;
}

interface NoticeHostProps {
  readonly t: (key: string) => string
  /** Open this bundle's row on the Plugins page when the badge is activated. */
  readonly openPlugin?: () => void
}

/**
 * Render sidechat's notice stack through the shared generic host.
 * @param props - translator and Plugins-page navigation callback.
 * @returns the notice overlay while notices are present.
 */
export function NoticeHost({ t, openPlugin }: NoticeHostProps): ReactElement | null {
  return (
    <SharedNoticeHost
      center={noticeCenter}
      t={t}
      pluginOf={noticePlugin}
      onPluginClick={openPlugin === undefined ? undefined : () => { openPlugin(); }}
      onDismiss={(notice) => {
        const dshVersion = dshVersionFromNoticeId(notice.id);
        if (dshVersion !== undefined) {
          dismissDshWarning({ dshVersion, pluginVersion: SELF_VERSION });
        }
      }}
    />
  );
}
