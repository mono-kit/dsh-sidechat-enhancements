/** Generic inline-editable rows for a popup menu. */
import {
  useCallback, useEffect, useRef, useState,
  type FocusEvent as ReactFocusEvent, type ReactElement, type ReactNode,
} from 'react';
import {
  focusWithoutRing, IconCheckOutlineRegular, IconCloseOutlineRegular, MenuItemButton, Tooltip,
} from '@deepseek-ai/dsh-client-ui-primitives/client';
import css from './popup-menu-list.module.css';

/** One trailing action shown while a popup-menu row is hovered or focused. */
export interface PopupMenuAction {
  readonly id: string;
  /** Accessible name and tooltip, normally including the row's own label. */
  readonly label: string;
  readonly icon: ReactNode;
  readonly onSelect: () => void;
}

/** Optional inline rename capability for one popup-menu row. */
export interface PopupMenuRename {
  readonly icon: ReactNode;
  /** Accessible name and tooltip of the action that starts editing. */
  readonly label: string;
  readonly fieldLabel: string;
  readonly saveLabel: string;
  readonly cancelLabel: string;
  readonly failureMessage: string;
  readonly initialValue: string;
  /**
   * Persists the trimmed non-empty value. Resolves to the accepted title when
   * the Host normalized it; rejection remains in the inline editor.
   */
  readonly onSave: (value: string) => Promise<string | void>;
}

/** One row in the popup-menu list. */
export interface PopupMenuRow {
  readonly id: string;
  readonly label: string;
  readonly icon: ReactNode;
  /** Activates the row itself (not its trailing actions). */
  readonly onSelect: () => void;
  readonly actions: readonly PopupMenuAction[];
  readonly rename?: PopupMenuRename;
}

export interface PopupMenuListProps {
  readonly rows: readonly PopupMenuRow[];
}

const ARROW_KEYS: ReadonlySet<string> = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End']);

interface RenameEditor {
  readonly rowId: string;
  readonly rename: PopupMenuRename;
  readonly initial: string;
  readonly draft: string;
  readonly sourceLabel: string;
  readonly error: string | null;
}

interface OptimisticTitle {
  readonly rowId: string;
  readonly title: string;
  readonly previousLabel: string;
}

function primaryMenuButtons(root: HTMLElement): HTMLButtonElement[] {
  return Array.from(root.querySelectorAll<HTMLButtonElement>(
    'button[role="menuitem"]:not([data-popup-menu-action]):not(:disabled)',
  ));
}

function focusableMenuItems(menu: HTMLElement): HTMLElement[] {
  return Array.from(menu.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)'))
    .filter(item => item.getAttribute('aria-disabled') !== 'true');
}

function moveMenuFocus(menu: HTMLElement, offset: -1 | 1): void {
  const items = focusableMenuItems(menu);
  if (items.length === 0) return;
  const active = document.activeElement;
  const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
  const next = index < 0
    ? items[offset > 0 ? 0 : items.length - 1]
    : items[(index + offset + items.length) % items.length];
  next?.focus();
}

function RowIcon({ children }: { readonly children: ReactNode }): ReactElement {
  return <span className={css.rowIcon} aria-hidden="true">{children}</span>;
}

/**
 * Render an independently controlled list of menu rows. The host menu owns
 * opening/closing; this module supplies its scrolling window, edge fades,
 * hover/focus actions, inline editing and keyboard model.
 * @param props.rows - rows and row actions to render.
 * @returns popup-menu content, or nothing while there are no rows.
 */
export function PopupMenuList({ rows }: PopupMenuListProps): ReactElement | null {
  const [renaming, setRenaming] = useState<RenameEditor | null>(null);
  const [optimisticTitle, setOptimisticTitle] = useState<OptimisticTitle | null>(null);
  const [scrollEdges, setScrollEdges] = useState({ top: false, bottom: false });
  const [focusRowId, setFocusRowId] = useState<string | null>(null);
  const [hoverSuppressedRowId, setHoverSuppressedRowId] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const renamingRef = useRef<RenameEditor | null>(null);
  const savingRef = useRef(false);

  const syncScrollEdges = useCallback((): void => {
    const list = listRef.current;
    if (list === null) return;
    const top = list.scrollTop > 1;
    const bottom = list.scrollTop + list.clientHeight < list.scrollHeight - 1;
    setScrollEdges(previous => previous.top === top && previous.bottom === bottom
      ? previous
      : { top, bottom });
  }, []);

  // Layout can change after archiving, starting an inline edit or a scroll.
  useEffect(() => {
    syncScrollEdges();
  }, [renaming, rows, syncScrollEdges]);

  const renamingRowId = renaming?.rowId;
  useEffect(() => {
    if (renamingRowId === undefined) return;
    const input = inputRef.current;
    if (input === null) return;
    input.focus({ preventScroll: true });
    input.select();
  }, [renamingRowId]);

  const returnFocusToRow = useCallback((id: string): void => { setFocusRowId(id); }, []);

  useEffect(() => {
    if (focusRowId === null) return;
    const root = contentRef.current;
    if (root !== null) {
      const row = Array.from(root.querySelectorAll<HTMLElement>('[data-popup-menu-row]'))
        .find(candidate => candidate.dataset.popupMenuRow === focusRowId);
      const primary = row?.querySelector<HTMLButtonElement>(
        'button[role="menuitem"]:not([data-popup-menu-action])',
      );
      if (primary !== null && primary !== undefined) focusWithoutRing(primary, { preventScroll: true });
    }
    setFocusRowId(null);
  }, [focusRowId]);

  // A row can disappear while its editor is open (for example after an
  // external archive). Do not keep the keyboard in a stale editing state.
  useEffect(() => {
    const current = renamingRef.current;
    if (current !== null && !rows.some(row => row.id === current.rowId)) {
      renamingRef.current = null;
      setRenaming(null);
    }
  }, [rows]);

  // Hold the accepted title over the row until the parent's summary catches up,
  // then let the real row label (possibly Host-normalized) take over.
  useEffect(() => {
    if (optimisticTitle === null) return;
    const row = rows.find(candidate => candidate.id === optimisticTitle.rowId);
    if (row === undefined || row.label !== optimisticTitle.previousLabel) setOptimisticTitle(null);
  }, [optimisticTitle, rows]);

  const cancelRenaming = useCallback((restoreFocus: boolean): void => {
    const current = renamingRef.current;
    if (current === null) return;
    renamingRef.current = null;
    setRenaming(null);
    if (restoreFocus) returnFocusToRow(current.rowId);
  }, [returnFocusToRow]);

  const commitRenaming = useCallback((restoreFocus: boolean): void => {
    const current = renamingRef.current;
    if (current === null || savingRef.current) return;
    const title = current.draft.trim();
    if (title === '') {
      inputRef.current?.focus();
      return;
    }
    if (title === current.initial) {
      cancelRenaming(restoreFocus);
      return;
    }
    // Confirm via Enter leaves the pointer stationary over the row. Hide its
    // hover presentation until the pointer next moves, so the row looks reset.
    // Applying it unconditionally is fine: a row without hover has no visual
    // change, and pointer entry/movement releases it.
    setHoverSuppressedRowId(current.rowId);

    // Leave edit mode in the same click and show the new name optimistically.
    // The save continues in the background; only a rejected save reopens the
    // editor with its error and restores the previous label.
    renamingRef.current = null;
    setRenaming(null);
    setOptimisticTitle({ rowId: current.rowId, title, previousLabel: current.sourceLabel });
    if (restoreFocus) returnFocusToRow(current.rowId);
    savingRef.current = true;
    void current.rename.onSave(title).then((accepted) => {
      savingRef.current = false;
      if (typeof accepted !== 'string' || accepted.length === 0) return;
      // Show the Host-accepted spelling (for example after normalization)
      // immediately, without waiting for the session summary to catch up.
      setOptimisticTitle(previous => previous !== null && previous.rowId === current.rowId
        && previous.title === title ? { ...previous, title: accepted } : previous);
    }, (reason: unknown) => {
      savingRef.current = false;
      setOptimisticTitle(previous => previous !== null && previous.rowId === current.rowId
        && previous.title === title ? null : previous);
      if (renamingRef.current !== null) return;
      const message = reason instanceof Error && reason.message !== ''
        ? reason.message
        : current.rename.failureMessage;
      const failed: RenameEditor = { ...current, draft: title, error: message };
      renamingRef.current = failed;
      setRenaming(failed);
    });
  }, [cancelRenaming, returnFocusToRow]);

  const beginRenaming = (row: PopupMenuRow): void => {
    if (row.rename === undefined || savingRef.current) return;
    setHoverSuppressedRowId(current => current === row.id ? null : current);
    const displayed = optimisticTitle?.rowId === row.id ? optimisticTitle.title : row.rename.initialValue;
    const next: RenameEditor = {
      rowId: row.id,
      rename: row.rename,
      initial: displayed,
      draft: displayed,
      sourceLabel: row.label,
      error: null,
    };
    renamingRef.current = next;
    setRenaming(next);
  };

  // Menu's document-level keyboard contract activates a Tab-focused menuitem.
  // This list owns its key loop so arrows stay on rows while Tab reaches the
  // inline actions and ordinary controls without activation.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.altKey || event.metaKey) return;
      const root = contentRef.current;
      if (root === null || !root.isConnected) return;
      const menu = root.closest<HTMLElement>('[role="menu"]');
      if (menu === null || !(event.target instanceof Node) || !menu.contains(event.target)) return;
      const editing = renamingRef.current !== null;
      if (editing) {
        if (event.key === 'Escape') {
          event.preventDefault();
          event.stopImmediatePropagation();
          cancelRenaming(true);
          return;
        }
        if (event.key === 'Enter' && event.target === inputRef.current) {
          event.preventDefault();
          event.stopImmediatePropagation();
          commitRenaming(true);
          return;
        }
        if (event.key === 'Tab') {
          event.preventDefault();
          event.stopImmediatePropagation();
          moveMenuFocus(menu, event.shiftKey ? -1 : 1);
          return;
        }
        if (ARROW_KEYS.has(event.key)) {
          event.stopImmediatePropagation();
          if (event.target !== inputRef.current) event.preventDefault();
          return;
        }
        return;
      }
      if (event.key === 'Tab') {
        event.preventDefault();
        event.stopImmediatePropagation();
        moveMenuFocus(menu, event.shiftKey ? -1 : 1);
        return;
      }
      if (!ARROW_KEYS.has(event.key)) return;
      const primary = primaryMenuButtons(root);
      if (primary.length === 0) return;
      const targetElement = event.target instanceof Element ? event.target : null;
      let index = -1;
      if (targetElement !== null) {
        index = primary.indexOf(targetElement as HTMLButtonElement);
        if (index < 0) {
          const row = targetElement.closest<HTMLElement>('[data-popup-menu-row]');
          if (row !== null) {
            const primaryInRow = row.querySelector<HTMLButtonElement>(
              'button[role="menuitem"]:not([data-popup-menu-action])',
            );
            index = primaryInRow === null ? -1 : primary.indexOf(primaryInRow);
          } else if (!root.contains(targetElement) && menu.contains(targetElement)) {
            index = primary.length;
          }
        }
      }
      let next: HTMLButtonElement | undefined;
      if (event.key === 'Home') next = primary[0];
      else if (event.key === 'End') next = primary[primary.length - 1];
      else {
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const from = index < 0
          ? (step > 0 ? -1 : primary.length)
          : index;
        next = primary[(from + step + primary.length) % primary.length];
      }
      if (next === undefined) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      next.focus();
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [cancelRenaming, commitRenaming]);

  if (rows.length === 0) return null;
  const editor = renaming !== null && rows.some(row => row.id === renaming.rowId) ? renaming : null;

  const releaseHoverSuppression = (rowId: string): void => {
    setHoverSuppressedRowId(current => current === rowId ? null : current);
  };

  const onEditorBlur = (event: ReactFocusEvent<HTMLInputElement>, rowId: string): void => {
    const current = renamingRef.current;
    if (current === null || current.rowId !== rowId) return;
    const next = event.relatedTarget;
    const row = event.currentTarget.closest<HTMLElement>('[data-popup-menu-row]');
    if (next !== null && row !== null && next instanceof Node && row.contains(next)) return;
    if (current.draft.trim() === '' || current.draft.trim() === current.initial) {
      cancelRenaming(false);
      return;
    }
    commitRenaming(false);
  };

  return (
    <div ref={contentRef} className={css.menuContent} data-popup-menu-content>
      <div
        ref={listRef}
        className={css.listViewport}
        data-fade-top={scrollEdges.top ? '' : undefined}
        data-fade-bottom={scrollEdges.bottom ? '' : undefined}
        onScroll={syncScrollEdges}
      >
        {rows.map((row) => {
          if (editor !== null && editor.rowId === row.id) {
            return (
              <div
                key={row.id} className={`${css.row} ${css.editRow}`} data-popup-menu-row={row.id}
                data-hover-suppressed={hoverSuppressedRowId === row.id ? '' : undefined}
                onPointerEnter={() => { releaseHoverSuppression(row.id); }}
                onPointerMove={() => { releaseHoverSuppression(row.id); }}
                onPointerLeave={() => { releaseHoverSuppression(row.id); }}
              >
                <div className={css.editLine}>
                  <RowIcon>{row.icon}</RowIcon>
                  <span className={css.renameField} data-invalid={editor.error !== null || undefined}>
                    <input
                      ref={inputRef}
                      className={css.renameInput}
                      value={editor.draft}
                      aria-label={editor.rename.fieldLabel}
                      aria-invalid={editor.error !== null || undefined}
                      onChange={(event) => {
                        const draft = event.currentTarget.value;
                        const next: RenameEditor = { ...editor, draft, error: null };
                        renamingRef.current = next;
                        setRenaming(next);
                      }}
                      onBlur={(event) => { onEditorBlur(event, row.id); }}
                    />
                  </span>
                  <span className={css.editActions}>
                    <Tooltip label={editor.rename.saveLabel} side="top" delayMs={500} portal>
                      <button
                        type="button" role="menuitem" className={css.rowAction}
                        aria-label={editor.rename.saveLabel}
                        disabled={editor.draft.trim() === ''}
                        onClick={(event) => { event.stopPropagation(); commitRenaming(true); }}
                      >
                        <IconCheckOutlineRegular size={14} aria-hidden="true" />
                      </button>
                    </Tooltip>
                    <Tooltip label={editor.rename.cancelLabel} side="top" delayMs={500} portal>
                      <button
                        type="button" role="menuitem" className={css.rowAction}
                        aria-label={editor.rename.cancelLabel}
                        onClick={(event) => { event.stopPropagation(); cancelRenaming(true); }}
                      >
                        <IconCloseOutlineRegular size={14} aria-hidden="true" />
                      </button>
                    </Tooltip>
                  </span>
                </div>
                {editor.error !== null && (
                  <div className={css.renameError} role="alert">{editor.error}</div>
                )}
              </div>
            );
          }
          const displayedLabel = optimisticTitle?.rowId === row.id ? optimisticTitle.title : row.label;
          return (
            <div
              key={row.id} className={css.row} data-popup-menu-row={row.id}
              data-hover-suppressed={hoverSuppressedRowId === row.id ? '' : undefined}
              onPointerEnter={() => { releaseHoverSuppression(row.id); }}
              onPointerMove={() => { releaseHoverSuppression(row.id); }}
              onPointerLeave={() => { releaseHoverSuppression(row.id); }}
            >
              <MenuItemButton
                icon={<RowIcon>{row.icon}</RowIcon>}
                onSelect={row.onSelect}
              >
                <Tooltip
                  label={displayedLabel}
                  side="top"
                  delayMs={500}
                  maxWidth={300}
                  portal
                  onlyWhenClipped
                >
                  <span className={css.label} data-popup-menu-label={displayedLabel}>{displayedLabel}</span>
                </Tooltip>
              </MenuItemButton>
              <span className={css.rowActions}>
                {row.rename !== undefined && (
                  <Tooltip label={row.rename.label} side="top" delayMs={500} maxWidth={300} portal>
                    <button
                      type="button" role="menuitem" className={css.rowAction}
                      data-popup-menu-action="rename"
                      aria-label={row.rename.label}
                      onClick={(event) => { event.stopPropagation(); beginRenaming(row); }}
                    >
                      {row.rename.icon}
                    </button>
                  </Tooltip>
                )}
                {row.actions.map(action => (
                  <Tooltip key={action.id} label={action.label} side="top" delayMs={500} maxWidth={300} portal>
                    <button
                      type="button" role="menuitem" className={css.rowAction}
                      data-popup-menu-action={action.id}
                      aria-label={action.label}
                      onClick={(event) => { event.stopPropagation(); action.onSelect(); }}
                    >
                      {action.icon}
                    </button>
                  </Tooltip>
                ))}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
