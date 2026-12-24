/**
 * Closed side-conversation rows for the right-sidebar add-tab menu.
 *
 * @upstream-gap sidechat-closed-history-menu — see upstream-ledger/sidechat-enhancements/sidechat-closed-history-menu.yaml.
 */
import { useSyncExternalStore, type ReactElement } from 'react';
import {
  IconArchiveOutlineRegular, IconEditOutlineRegular, IconQueueOutlineRegular, StateDot,
} from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { PropsRuntime, SessionId } from '../../../types';
import type { ClientContext } from '../context.ts';
import { PopupMenuList, type PopupMenuRow } from '../popup-menu/index.ts';
import { archiveSideChatFromMenu, type SideChatMenuTarget } from './menu-actions.ts';
import { renameSideChat } from './rename.ts';
import './add-tab-menu.module.css';

/** Address prefix used by the official sidechat resource provider. */
const SIDECHAT_ADDRESS = 'dsh-resource://sidechat/session/';

/** Interactions the sidebar rows and tab titles surface as a warning dot. */
const WAITING_KINDS: ReadonlySet<string> = new Set(['approval', 'plan-review', 'question']);

/** Root context exposed to this slot entry for opening a retained sidechat tab. */
export interface SideChatAddMenuInjected {
  readonly ctx: ClientContext;
  readonly t: (key: string) => string;
}

/** Props of the add-tab menu rows rendered for one docked pane. */
export type SideChatAddMenuProps =
  PropsRuntime<'sidebar.right.tab.add.actions'> & SideChatAddMenuInjected;

/**
 * Canonical resource address for one side-conversation child.
 * @param childId - sidechat Session identity.
 * @returns its `dsh-resource://` address.
 */
function sideChatAddress(childId: string): string {
  return `${SIDECHAT_ADDRESS}${encodeURIComponent(childId)}`;
}

interface SidechatSummary {
  readonly id: SessionId;
  readonly title: string;
  readonly persistedTitle: string;
  readonly updatedAt: number;
  readonly running: boolean;
}

type SideChatIconState = 'warning' | 'ongoing' | 'idle';

const NO_SIDECHATS: readonly SessionId[] = [];
const NO_ICON_STATES: readonly SideChatIconState[] = [];

function sameSidechatSummaries(left: readonly SidechatSummary[], right: readonly SidechatSummary[]): boolean {
  if (left === right) return true;
  if (left.length !== right.length) return false;
  return left.every((entry, index) => {
    const other = right[index];
    return other !== undefined
      && entry.id === other.id
      && entry.title === other.title
      && entry.persistedTitle === other.persistedTitle
      && entry.updatedAt === other.updatedAt
      && entry.running === other.running;
  });
}

function sameIconStates(left: readonly SideChatIconState[], right: readonly SideChatIconState[]): boolean {
  return left === right || (left.length === right.length && left.every((state, index) => state === right[index]));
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
 * @returns warning for a pending interaction, ongoing while running, else idle.
 */
export function sideChatIconState(status: { readonly pendingInteraction?: { readonly kind: string }; readonly running?: boolean } | undefined, running: boolean): SideChatIconState {
  if (status?.pendingInteraction !== undefined && WAITING_KINDS.has(status.pendingInteraction.kind)) return 'warning';
  return (status?.running ?? running) ? 'ongoing' : 'idle';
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
  const ids = useSessions(list => list.projectionsBySession[sessionId]?.values.sideConversations ?? NO_SIDECHATS);
  const summaries = useSessions(list => ids.flatMap((id): SidechatSummary[] => {
    const summary = list.byId[id];
    if (summary === undefined) return [];
    return [{
      id,
      title: summary.displayTitle,
      persistedTitle: summary.title ?? '',
      updatedAt: summary.updatedAt,
      running: summary.running,
    }];
  }), sameSidechatSummaries);
  const archivedSessionIds = useWorkspaces(state => state.archivedSessionIds);
  const sidebar = ctx.sidebarRight;
  const openTabs = useSyncExternalStore(sidebar.openTabs.subscribe, sidebar.openTabs.getSnapshot);
  const openContents = new Set(
    openTabs.filter(tab => tab.sessionId === sessionId && tab.kind === 'sidechat').map(tab => tab.contentId),
  );
  const closed = summaries
    .filter(entry => !archivedSessionIds.includes(entry.id) && !openContents.has(sideChatAddress(entry.id)))
    .sort((left, right) => right.updatedAt - left.updatedAt);
  const iconStates = useSessionStatus(snapshot => closed.length === 0
    ? NO_ICON_STATES
    : closed.map(entry => sideChatIconState(snapshot.get(entry.id), entry.running)), sameIconStates);

  if (closed.length === 0) return null;

  const rows: PopupMenuRow[] = closed.map((entry, index) => {
    const target = sideChatMenuTarget(entry);
    return {
      id: entry.id,
      label: entry.title,
      icon: <SideChatGlyph state={iconStates[index] ?? 'idle'} />,
      onSelect: () => {
        dismiss();
        ctx.sidebarRight.openResourceIn(sessionId, sideChatAddress(entry.id), { kind: 'sidechat' });
      },
      actions: [{
        id: 'archive',
        label: `${t('archiveSideChat')}: ${entry.title}`,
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
