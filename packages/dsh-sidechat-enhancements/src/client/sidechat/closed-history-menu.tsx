/**
 * DSH 0.4 replacement for the retired add-tab-actions slot.
 *
 * The 0.4 right sidebar keeps the same plus control (`data-dockkit-add-tab`)
 * but always opens the guide tab. This feature intercepts that control in the
 * capture phase and opens an anchored popup with the closed side conversations
 * of the surrounding right-sidebar Session. With no closed side conversations
 * the click is left alone, so the shipped guide still opens normally.
 */
import { useCallback, useRef, useSyncExternalStore, type ReactElement } from 'react';
import { Menu } from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { PropsRuntime, SessionId, SessionListState } from '../../../types';
import type { ClientContext } from '../context.ts';
import {
  closedSideChatSummaries, SideChatAddTabMenu, type OpenSidebarTab,
} from './add-tab-menu.tsx';
import css from './add-tab-menu.module.css';

/** Locale namespace owned by this feature so its copy registers independently. */
export const CLOSED_HISTORY_NS = 'sideChatClosedHistory';

/** Right-sidebar services needed by the trigger and the popup rows. */
export interface ClosedHistoryServices {
  readonly sessions?: { readonly list: { getSnapshot(): Pick<SessionListState, 'projectionsBySession' | 'byId'> } };
  readonly workspaces?: { readonly list: { getSnapshot(): { readonly archivedSessionIds: readonly SessionId[] } } };
  readonly sidebarRight?: { readonly openTabs: { getSnapshot(): readonly OpenSidebarTab[] } };
}

/** Exact anchor and Session of one open popup. */
export interface ClosedHistoryMenuSnapshot {
  readonly serial: number;
  readonly sessionId: SessionId;
  readonly paneId: string;
  readonly anchor: HTMLElement;
}

/** Tiny observable store shared by the click capture and the overlay entry. */
class ClosedHistoryMenuStore {
  private snapshot: ClosedHistoryMenuSnapshot | undefined;
  private serial = 0;
  private readonly listeners = new Set<() => void>();

  readonly getSnapshot = (): ClosedHistoryMenuSnapshot | undefined => this.snapshot;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  };

  open(sessionId: SessionId, paneId: string, anchor: HTMLElement): void {
    this.serial += 1;
    this.snapshot = { serial: this.serial, sessionId, paneId, anchor };
    this.emit();
  }

  close(): void {
    if (this.snapshot === undefined) return;
    this.snapshot = undefined;
    this.emit();
  }

  private emit(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

/** Process-wide popup state; one sidebar can show one menu at a time. */
export const closedHistoryMenu = new ClosedHistoryMenuStore();

interface AddTabLike extends Element {
  closest(selector: string): Element | null;
}

/**
 * Decide whether an event targets a right-sidebar add control with closed
 * sidechats. When it does, prevent the shipped guide open and open our popup
 * instead. Exported separately so it is testable without a browser document.
 * @param ctx - feature context carrying the sidebar/session services.
 * @param event - click event captured on the document.
 * @returns true when the event was consumed by the closed-history menu.
 */
export function interceptClosedHistoryAddClick(ctx: ClientContext, event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
    return false;
  }
  const target = event.target;
  if (target === null || typeof target !== 'object' || typeof (target as { closest?: unknown }).closest !== 'function') {
    return false;
  }
  const add = (target as AddTabLike).closest('[data-dockkit-add-tab]') as HTMLElement | null;
  if (add === null) return false;
  const owner = add.closest('[data-sidebar-right-session]');
  const sessionId = owner?.getAttribute('data-sidebar-right-session') as SessionId | null;
  if (sessionId === null || sessionId === undefined || sessionId === '') return false;
  const paneId = add.getAttribute('data-dockkit-add-tab') ?? '';

  const current = closedHistoryMenu.getSnapshot();
  if (current?.anchor === add) {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation?.();
    closedHistoryMenu.close();
    return true;
  }

  const services = ctx as unknown as ClosedHistoryServices;
  const sessions = services.sessions;
  const workspaces = services.workspaces;
  const sidebar = services.sidebarRight;
  if (sessions === undefined || workspaces === undefined || sidebar === undefined) return false;
  const closed = closedSideChatSummaries(
    sessionId,
    sessions.list.getSnapshot(),
    workspaces.list.getSnapshot().archivedSessionIds,
    sidebar.openTabs.getSnapshot(),
  );
  if (closed.length === 0) return false;

  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
  closedHistoryMenu.open(sessionId, paneId, add);
  return true;
}

/** Props available to the shell overlay entry. */
export type ClosedHistoryMenuOverlayProps = PropsRuntime<'shell.overlay'> & {
  readonly ctx: ClientContext;
  readonly t: (key: string) => string;
};

/**
 * Render the anchored closed-history popup when the plus trigger opened it.
 * `Menu` owns outside-click/Escape dismissal, focus restoration and portal
 * positioning; the actual row list is the shared inline-editable component.
 * @param props - overlay runtime hooks and the injected feature context.
 * @returns the menu while open, otherwise null.
 */
export function ClosedHistoryMenuOverlay(props: ClosedHistoryMenuOverlayProps): ReactElement | null {
  const open = useSyncExternalStore(closedHistoryMenu.subscribe, closedHistoryMenu.getSnapshot);
  const anchorRef = useRef<HTMLElement | null>(null);
  anchorRef.current = open?.anchor ?? null;
  const close = useCallback((): void => { closedHistoryMenu.close(); }, []);

  if (open === undefined) return null;
  return (
    <Menu
      key={open.serial}
      open
      anchor={<span aria-hidden="true" />}
      anchorRef={anchorRef}
      portal
      align="end"
      side="bottom"
      autoFocus
      listClassName={css.menuList}
      onClose={close}
    >
      <SideChatAddTabMenu
        {...props}
        ctx={props.ctx}
        t={props.t}
        sessionId={open.sessionId}
        dismiss={close}
      />
    </Menu>
  );
}

/**
 * Register the overlay component and the capture-phase plus-button trigger.
 * @param ctx - client root with sidebarRight, sessions, workspaces and slots.
 * @param t - closed-history translator.
 */
export function installClosedHistoryMenu(ctx: ClientContext, t: (key: string) => string): void {
  ctx.effect(() => {
    if (typeof document === 'undefined') return () => {};
    const onClick = (event: MouseEvent): void => {
      try {
        interceptClosedHistoryAddClick(ctx, event);
      } catch (error) {
        ctx.logger?.warn(`sidechat-enhancements: closed-history menu trigger failed (${String(error)})`);
      }
    };
    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      closedHistoryMenu.close();
    };
  }, 'side-chat: closed sidechat plus menu trigger');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'monozx-sidechat-enhancements.closed-history-menu',
    inject: () => ({ ctx, t }),
  }, ClosedHistoryMenuOverlay)), 'side-chat: closed sidechat plus menu overlay');
}
