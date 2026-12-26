/**
 * Closed side-conversation rows for the right-sidebar add-tab menu.
 *
 * @upstream-gap sidechat-closed-history-menu — see upstream-ledger/sidechat-closed-history-menu.yaml.
 */
import { useEffect, useSyncExternalStore, type ReactElement } from 'react';
import {
  IconArchiveOutlineRegular, IconEditOutlineRegular, IconQueueOutlineRegular, StateDot,
} from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { PropsRuntime, SessionId, SessionListState } from '../../../types';
import type { ClientContext } from '../context.ts';
import { PopupMenuList, type PopupMenuRow } from '../popup-menu/index.ts';
import { archiveSideChatFromMenu, type SideChatMenuTarget } from './menu-actions.ts';
import { SIDECHAT_WAITING_KINDS } from './activity-model.ts';
import { renameSideChat } from './rename.ts';
import './add-tab-menu.module.css';

/** Address prefix used by the official sidechat resource provider. */
const SIDECHAT_ADDRESS = 'dsh-resource://sidechat/session/';

/** Runtime inputs injected by the shell overlay that hosts the popup. */
export interface SideChatAddMenuInjected {
  readonly ctx: ClientContext;
  readonly t: (key: string) => string;
  /** Source Session whose closed side conversations are listed. */
  readonly sessionId: SessionId;
  /** Close the popup after a row has acted. */
  readonly dismiss: () => void;
}

/** Props of the closed-history rows rendered inside the shell overlay menu. */
export type SideChatAddMenuProps =
  PropsRuntime<'shell.overlay'> & SideChatAddMenuInjected;

/**
 * Canonical resource address for one side-conversation child.
 * @param childId - sidechat Session identity.
 * @returns its `dsh-resource://` address.
 */
export function sideChatAddress(childId: string): string {
  return `${SIDECHAT_ADDRESS}${encodeURIComponent(childId)}`;
}

export interface SidechatSummary {
  readonly id: SessionId;
  readonly title: string;
  readonly persistedTitle: string;
  readonly updatedAt: number;
  readonly running: boolean;
}

type SideChatIconState = 'warning' | 'ongoing' | 'done' | 'error' | 'idle';

const NO_SIDECHATS: readonly SessionId[] = [];

/** Minimal metadata of one open sidebar tab used to hide already-open sidechats. */
export interface OpenSidebarTab {
  readonly sessionId: SessionId;
  readonly kind: string;
  readonly contentId: string;
}

/**
 * Select the closed, unarchived side conversations of one source Session,
 * newest first. Shared by the renderer and by the plus-button trigger so both
 * decide from the same live snapshots.
 * @param sessionId - source Session that owns the side conversations.
 * @param sessions - Session list snapshot with projections and summaries.
 * @param archivedSessionIds - Globally archived Session identities.
 * @param openTabs - Open sidebar tab inventory.
 * @returns rows eligible for the add-tab popup, newest first.
 */
export function closedSideChatSummaries(
  sessionId: SessionId,
  sessions: Pick<SessionListState, 'projectionsBySession' | 'byId'>,
  archivedSessionIds: readonly SessionId[],
  openTabs: readonly OpenSidebarTab[],
): SidechatSummary[] {
  const ids = sessions.projectionsBySession[sessionId]?.values.sideConversations ?? NO_SIDECHATS;
  const openContents = new Set(
    openTabs.filter(tab => tab.sessionId === sessionId && tab.kind === 'sidechat').map(tab => tab.contentId),
  );
  return ids.flatMap((id): SidechatSummary[] => {
    const summary = sessions.byId[id];
    if (summary === undefined) return [];
    return [{
      id,
      title: summary.displayTitle,
      persistedTitle: summary.title ?? '',
      updatedAt: summary.updatedAt,
      running: summary.running,
    }];
  }).filter(entry => !archivedSessionIds.includes(entry.id) && !openContents.has(sideChatAddress(entry.id)))
    .sort((left, right) => right.updatedAt - left.updatedAt);
}

function sideChatMenuTarget(entry: SidechatSummary): SideChatMenuTarget {
  return {
    kind: 'sidechat',
    value: { sessionId: entry.id, title: entry.persistedTitle, displayTitle: entry.title },
  };
}

/**
 * Resolve the leading icon state used by a sidechat tab title, for a menu row.
 * @param status - the Session's live status, when loaded.
 * @param running - the Session list's running flag, as a fallback.
 * @returns warning for a pending interaction, ongoing while running, done/error
 * for an unread completion, else idle.
 */
export function sideChatIconState(status: {
  readonly pendingInteraction?: { readonly kind: string }
  readonly running?: boolean
  readonly completionUnread?: boolean
  readonly completionFailed?: boolean
} | undefined, running: boolean): SideChatIconState {
  if (status?.pendingInteraction !== undefined && SIDECHAT_WAITING_KINDS.has(status.pendingInteraction.kind)) return 'warning';
  if (status?.running ?? running) return 'ongoing';
  if (status?.completionUnread === true) return status.completionFailed === true ? 'error' : 'done';
  return 'idle';
}

function SideChatGlyph({ state }: { readonly state: SideChatIconState }): ReactElement {
  return state === 'idle' ? <IconQueueOutlineRegular size={14} /> : <StateDot state={state} />;
}

/**
 * List closed, unarchived side conversations of the current main conversation
 * as editable popup-menu rows. The popup chrome and inline editing live in the
 * reusable popup-menu module; this adapter supplies sidechat data and actions.
 * @param props - session identity, owner callbacks and the root context.
 * @returns menu rows, or nothing when every side conversation is open or archived.
 */
export function SideChatAddTabMenu({
  ctx, sessionId, dismiss, useSessions, useWorkspaces, useSessionStatus, t,
}: SideChatAddMenuProps): ReactElement | null {
  const sessions = useSessions(list => list);
  const archivedSessionIds = useWorkspaces(state => state.archivedSessionIds);
  const statuses = useSessionStatus(snapshot => snapshot);
  const sidebar = ctx.sidebarRight;
  const openTabs = useSyncExternalStore(sidebar.openTabs.subscribe, sidebar.openTabs.getSnapshot);
  const closed = closedSideChatSummaries(sessionId, sessions, archivedSessionIds, openTabs);
  useEffect(() => {
    if (closed.length === 0) dismiss();
  }, [closed.length, dismiss]);

  if (closed.length === 0) return null;

  const rows: PopupMenuRow[] = closed.map((entry) => {
    const target = sideChatMenuTarget(entry);
    const iconState = sideChatIconState(statuses.get(entry.id), entry.running);
    return {
      id: entry.id,
      label: entry.title,
      icon: <SideChatGlyph state={iconState} />,
      onSelect: () => {
        dismiss();
        ctx.sidebarRight.openResourceIn(sessionId, sideChatAddress(entry.id), { kind: 'sidechat' });
      },
      actions: [{
        id: 'archive',
        label: `${t('archiveSideChat')}: ${entry.title}`,
        tooltip: t('archiveSideChat'),
        icon: <IconArchiveOutlineRegular size={14} aria-hidden="true" />,
        onSelect: () => {
          void archiveSideChatFromMenu(ctx, target).then((selected) => {
            if (!selected) ctx.logger?.warn('sidechat-enhancements: sidechat Archive action unavailable');
          }, (error: unknown) => {
            ctx.logger?.warn(`sidechat-enhancements: sidechat Archive action failed (${String(error)})`);
          });
        },
      }],
      rename: {
        icon: <IconEditOutlineRegular size={14} aria-hidden="true" />,
        label: `${t('renameSideChat')}: ${entry.title}`,
        tooltip: t('renameSideChat'),
        fieldLabel: t('renameSideChatField'),
        saveLabel: t('saveSideChatRename'),
        cancelLabel: t('cancelSideChatRename'),
        failureMessage: t('renameSideChatFailed'),
        initialValue: entry.title,
        onSave: title => renameSideChat(ctx, entry.id, title),
      },
    };
  });

  return <PopupMenuList rows={rows} />;
}
