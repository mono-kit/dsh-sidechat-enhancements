/**
 * Overlay replacement for the side-chat add-tab actions slot (absent in
 * DSH 0.3.0-rc.2).
 *
 * The 0.3.0-rc2 right sidebar renders the plus control (`data-dockkit-add-tab`)
 * and opens the guide tab directly. This feature intercepts that control in the
 * capture phase and opens an anchored popup with the closed side conversations
 * of the surrounding right-sidebar Session. With no closed side conversations
 * the click is left alone, so the shipped guide still opens normally.
 */
import { useCallback, useRef, useSyncExternalStore, type ReactElement } from 'react';
import { Menu } from '@deepseek-ai/dsh-client-ui-primitives/client';
import type { PropsRuntime, SessionId, SessionListState } from '../../../types';
import type { ClientContext } from '../context.ts';
import {
  closedSideChatSummaries, sideChatAddress, SideChatAddTabMenu,
  type OpenSidebarTab, type SidechatSummary,
} from './add-tab-menu.tsx';
import css from './add-tab-menu.module.css';

/** Locale namespace owned by this feature so its copy registers independently. */
export const CLOSED_HISTORY_NS = 'sideChatClosedHistory';

/** Compass glyph matching the Start-page tab mark. */
function StartGlyph(): ReactElement {
  return (
    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M8 14C11.3137 14 14 11.3137 14 8C14 4.68629 11.3137 2 8 2C4.68629 2 2 4.68629 2 8C2 11.3137 4.68629 14 8 14Z" stroke="currentColor" />
      <path d="M10.6101 5.39014L8.99014 8.99014L5.39014 10.6101L7.01014 7.01014L10.6101 5.39014Z" fill="currentColor" />
    </svg>
  );
}

const INJECTED_ADD_TAB_ATTRIBUTE = 'data-monozx-injected-add-tab';
const STRIP_SELECTOR = '[data-dockkit-strip]';
const SESSION_OWNER_SELECTOR = '[data-sidebar-right-session]';
const ADD_TAB_ATTRIBUTE = 'data-dockkit-add-tab';
const STRIP_FILL_ATTRIBUTE = 'data-dockkit-strip-fill';

/** Right-sidebar services needed by the trigger and the popup rows. */
export interface ClosedHistoryServices {
  readonly sessions?: {
    readonly list: {
      getSnapshot(): Pick<SessionListState, 'projectionsBySession' | 'byId'>;
      subscribe(listener: () => void): () => void;
    };
  };
  readonly workspaces?: {
    readonly list: {
      getSnapshot(): { readonly archivedSessionIds: readonly SessionId[] };
      subscribe(listener: () => void): () => void;
    };
  };
  readonly sidebarRight?: {
    readonly openTabs: {
      getSnapshot(): readonly OpenSidebarTab[];
      subscribe(listener: () => void): () => void;
    };
  };
}

/** Exact anchor and Session of one open popup. */
export interface ClosedHistoryMenuSnapshot {
  readonly serial: number;
  readonly sessionId: SessionId;
  readonly paneId: string;
  readonly anchor: HTMLElement;
  /** False when the pane already holds Start; the footer action would be redundant. */
  readonly showStart: boolean;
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

  open(sessionId: SessionId, paneId: string, anchor: HTMLElement, showStart = true): void {
    this.serial += 1;
    this.snapshot = { serial: this.serial, sessionId, paneId, anchor, showStart };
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

interface ClosedHistoryAddTarget {
  readonly add: HTMLElement;
  readonly sessionId: SessionId;
  readonly paneId: string;
  readonly showStart: boolean;
  readonly closed: readonly SidechatSummary[];
}

function closedHistoryAddTarget(ctx: ClientContext, add: HTMLElement): ClosedHistoryAddTarget | undefined {
  const owner = add.closest(SESSION_OWNER_SELECTOR);
  const sessionId = owner?.getAttribute('data-sidebar-right-session') as SessionId | null;
  if (sessionId === null || sessionId === undefined || sessionId === '') return undefined;
  const services = ctx as unknown as ClosedHistoryServices;
  const sessions = services.sessions;
  const workspaces = services.workspaces;
  const sidebar = services.sidebarRight;
  if (sessions === undefined || workspaces === undefined || sidebar === undefined) return undefined;
  const closed = closedSideChatSummaries(
    sessionId,
    sessions.list.getSnapshot(),
    workspaces.list.getSnapshot().archivedSessionIds,
    sidebar.openTabs.getSnapshot(),
  );
  if (closed.length === 0) return undefined;
  return {
    add,
    sessionId,
    paneId: add.getAttribute(ADD_TAB_ATTRIBUTE) ?? '',
    showStart: !add.hasAttribute(INJECTED_ADD_TAB_ATTRIBUTE),
    closed,
  };
}

function consumeEvent(event: MouseEvent): void {
  event.preventDefault();
  event.stopPropagation();
  event.stopImmediatePropagation?.();
}

/**
 * Decide whether an event targets a right-sidebar add control with closed
 * sidechats. When it does, prevent the shipped guide open and open our popup
 * instead. With exactly one closed sidechat and no Start footer to offer, a
 * plain click reopens that sidechat directly; Shift+click still opens the
 * management menu. Exported separately so it is testable without a browser.
 * @param ctx - feature context carrying the sidebar/session services.
 * @param event - click event captured on the document.
 * @returns true when the event was consumed by the closed-history menu.
 */
export function interceptClosedHistoryAddClick(ctx: ClientContext, event: MouseEvent): boolean {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey) {
    return false;
  }
  const target = event.target;
  if (target === null || typeof target !== 'object' || typeof (target as { closest?: unknown }).closest !== 'function') {
    return false;
  }
  const add = (target as AddTabLike).closest('[data-dockkit-add-tab]') as HTMLElement | null;
  if (add === null) return false;

  const current = closedHistoryMenu.getSnapshot();
  if (current?.anchor === add) {
    consumeEvent(event);
    closedHistoryMenu.close();
    return true;
  }

  const targetInfo = closedHistoryAddTarget(ctx, add);
  if (targetInfo === undefined) return false;
  consumeEvent(event);
  if (!event.shiftKey && !targetInfo.showStart && targetInfo.closed.length === 1) {
    ctx.sidebarRight.openResourceIn(targetInfo.sessionId, sideChatAddress(targetInfo.closed[0]!.id), { kind: 'sidechat' });
    return true;
  }
  closedHistoryMenu.open(targetInfo.sessionId, targetInfo.paneId, add, targetInfo.showStart);
  return true;
}

/**
 * Right-click on an add control opens the management menu even when a plain
 * click would directly reopen the single closed sidechat.
 * @param ctx - feature context carrying the sidebar/session services.
 * @param event - contextmenu event captured on the document.
 * @returns true when the event opened our management menu.
 */
export function interceptClosedHistoryAddContextMenu(ctx: ClientContext, event: MouseEvent): boolean {
  if (event.defaultPrevented) return false;
  const target = event.target;
  if (target === null || typeof target !== 'object' || typeof (target as { closest?: unknown }).closest !== 'function') {
    return false;
  }
  const add = (target as AddTabLike).closest('[data-dockkit-add-tab]') as HTMLElement | null;
  if (add === null) return false;
  const targetInfo = closedHistoryAddTarget(ctx, add);
  if (targetInfo === undefined) return false;
  consumeEvent(event);
  closedHistoryMenu.open(targetInfo.sessionId, targetInfo.paneId, add, targetInfo.showStart);
  return true;
}

/**
 * Ensure every pane with closed, unarchived sidechats has an add control.
 * DSH hides its own control when the pane already holds the Start guide; in
 * that case insert our matching plus button just before the strip filler.
 * When the host control is present (pane without Start) ours is removed, and
 * when no closed sidechat remains every injected control is removed.
 */
function syncInjectedAddButtons(ctx: ClientContext, t: (key: string) => string): void {
  if (typeof document === 'undefined') return;
  const services = ctx as unknown as ClosedHistoryServices;
  const sessions = services.sessions;
  const workspaces = services.workspaces;
  const sidebar = services.sidebarRight;
  const strips = [...document.querySelectorAll<HTMLElement>(STRIP_SELECTOR)];
  if (sessions === undefined || workspaces === undefined || sidebar === undefined) {
    for (const strip of strips) strip.querySelector(`:scope > [${INJECTED_ADD_TAB_ATTRIBUTE}]`)?.remove();
    return;
  }
  const sessionSnapshot = sessions.list.getSnapshot();
  const archived = workspaces.list.getSnapshot().archivedSessionIds;
  const openTabs = sidebar.openTabs.getSnapshot();
  const closedCache = new Map<string, readonly SidechatSummary[]>();

  for (const strip of strips) {
    const owner = strip.closest(SESSION_OWNER_SELECTOR);
    const sessionId = owner?.getAttribute('data-sidebar-right-session') as SessionId | null;
    const children = [...strip.children];
    const hostAdd = children.find(child =>
      child.hasAttribute(ADD_TAB_ATTRIBUTE) && !child.hasAttribute(INJECTED_ADD_TAB_ATTRIBUTE));
    const injected = children.find(child => child.hasAttribute(INJECTED_ADD_TAB_ATTRIBUTE));
    let closed: readonly SidechatSummary[] = [];
    if (sessionId !== null && sessionId !== undefined && sessionId !== '' && hostAdd === undefined) {
      let cached = closedCache.get(sessionId);
      if (cached === undefined) {
        cached = closedSideChatSummaries(sessionId, sessionSnapshot, archived, openTabs);
        closedCache.set(sessionId, cached);
      }
      closed = cached;
    }
    if (hostAdd !== undefined || closed.length === 0) {
      injected?.remove();
      continue;
    }
    const label = closed.length === 1
      ? `${t('openSideChatAction')}: ${closed[0]!.title}`
      : t('newTabAction');
    if (injected !== undefined) {
      if (injected.getAttribute('aria-label') !== label) {
        injected.setAttribute('aria-label', label);
        injected.setAttribute('title', label);
      }
      continue;
    }
    const fill = children.find(child => child.hasAttribute(STRIP_FILL_ATTRIBUTE));
    if (fill === undefined) continue;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = css.injectedAddTab;
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute(INJECTED_ADD_TAB_ATTRIBUTE, '');
    button.setAttribute(ADD_TAB_ATTRIBUTE, strip.getAttribute('data-dockkit-strip') ?? '');
    button.innerHTML = '<svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 3.25V12.75M3.25 8H12.75" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/></svg>';
    fill.parentNode?.insertBefore(button, fill);
  }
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
  const openStart = (): void => {
    close();
    props.ctx.sidebarRight.openTabIn(open.sessionId, 'guide', {
      paneId: open.paneId as never,
      revealIfOpened: false,
    });
  };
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
      footer={open.showStart ? [{ id: 'start', label: props.t('startPageAction'), icon: <StartGlyph /> }] : undefined}
      onSelect={(id) => { if (id === 'start') openStart(); }}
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
    let active = true;
    let scheduled = false;
    const scheduleSync = (): void => {
      if (scheduled || !active) return;
      scheduled = true;
      queueMicrotask(() => {
        scheduled = false;
        if (!active) return;
        try {
          syncInjectedAddButtons(ctx, t);
        } catch (error) {
          ctx.logger?.warn(`sidechat-enhancements: closed-history add control failed (${String(error)})`);
        }
      });
    };
    const onClick = (event: MouseEvent): void => {
      try {
        interceptClosedHistoryAddClick(ctx, event);
      } catch (error) {
        ctx.logger?.warn(`sidechat-enhancements: closed-history menu trigger failed (${String(error)})`);
      }
    };
    const onContextMenu = (event: MouseEvent): void => {
      try {
        interceptClosedHistoryAddContextMenu(ctx, event);
      } catch (error) {
        ctx.logger?.warn(`sidechat-enhancements: closed-history context menu failed (${String(error)})`);
      }
    };
    document.addEventListener('click', onClick, true);
    document.addEventListener('contextmenu', onContextMenu, true);
    const services = ctx as unknown as ClosedHistoryServices;
    const unsubscribes = [
      services.sessions?.list.subscribe(scheduleSync),
      services.workspaces?.list.subscribe(scheduleSync),
      services.sidebarRight?.openTabs.subscribe(scheduleSync),
    ].filter((dispose): dispose is () => void => dispose !== undefined);
    const observer = typeof MutationObserver === 'undefined' || document.body === null
      ? undefined
      : new MutationObserver(scheduleSync);
    observer?.observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [ADD_TAB_ATTRIBUTE, 'data-dockkit-strip', 'data-sidebar-right-session'],
    });
    syncInjectedAddButtons(ctx, t);
    return () => {
      active = false;
      document.removeEventListener('click', onClick, true);
      document.removeEventListener('contextmenu', onContextMenu, true);
      observer?.disconnect();
      for (const unsubscribe of unsubscribes) unsubscribe();
      for (const button of document.querySelectorAll(`[${INJECTED_ADD_TAB_ATTRIBUTE}]`)) button.remove();
      closedHistoryMenu.close();
    };
  }, 'side-chat: closed sidechat plus menu trigger');

  ctx.effect(() => ctx.slots.inject('shell.overlay', () => ctx.slots.register({
    name: 'shell.overlay',
    id: 'monozx-sidechat-enhancements.closed-history-menu',
    inject: () => ({ ctx, t }),
  }, ClosedHistoryMenuOverlay)), 'side-chat: closed sidechat plus menu overlay');
}
