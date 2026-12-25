/** The bundle-owned notice center and the install-guide feedback adapter. */
import {
  createNoticeCenter,
  type NoticeAction,
  type NoticeTone,
} from '@monozx/dsh-notices';

/** One notice center per plugin bundle; separate artifacts get separate instances. */
export const noticeCenter = createNoticeCenter();

/** Stable id of the install/status feedback toast. */
export const INSTALL_FEEDBACK_ID = 'sidechat.install-feedback';

/** Priority order: immediate feedback, then release and compatibility warnings. */
export const NOTICE_PRIORITY = {
  installFeedback: 100,
  version: 60,
  compat: 50,
} as const;

/**
 * Replace the install/status feedback toast. The center applies the existing
 * action-aware lifetimes (4200 ms normally, 9000 ms with an action).
 * @param message - localized notice text.
 * @param action - optional inline action.
 * @param tone - visual tone.
 */
export function showInstallFeedback(
  message: string,
  action?: NoticeAction,
  tone: NoticeTone = 'neutral',
): void {
  noticeCenter.notify({
    id: INSTALL_FEEDBACK_ID,
    message,
    tone,
    priority: NOTICE_PRIORITY.installFeedback,
    ...(action === undefined ? {} : { action }),
  });
}

/** Dismiss only the install/status feedback toast. */
export function dismissInstallFeedback(): void {
  noticeCenter.dismiss(INSTALL_FEEDBACK_ID);
}
