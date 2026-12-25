/** Node-test stub for the browser-provided primitives module. */
import { createElement, type ReactElement, type ReactNode } from 'react';

/** Minimal button stub that keeps label, disabled state and click action reachable. */
export function Button(props: {
  children?: ReactNode
  onClick?: () => void
  disabled?: boolean
  variant?: string
  size?: string
}): ReactElement {
  return createElement('button', {
    type: 'button',
    onClick: props.onClick,
    disabled: props.disabled,
    'data-variant': props.variant,
  }, props.children);
}

/** Minimal modal stub exposing title, description and body. */
export function Modal(props: {
  children?: ReactNode
  open?: boolean
  title?: ReactNode
  description?: ReactNode
  closeLabel?: string
  onClose?: () => void
}): ReactElement | null {
  if (props.open === false) return null;
  return createElement('div', {
    role: 'dialog',
    'aria-label': typeof props.title === 'string' ? props.title : undefined,
    'data-description': typeof props.description === 'string' ? props.description : undefined,
  },
  createElement('h1', {}, props.title), props.description, props.children,
  createElement('button', { type: 'button', 'aria-label': props.closeLabel, onClick: props.onClose }, props.closeLabel));
}

/** Guide help glyph stub. */
export function IconQuestionOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

/** Guide open affordance chevron stub. */
export function IconChevronRightOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

/** Success/check icon stub. */
export function IconCheckCircleOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

/** Warning icon stub. */
export function IconWarningOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

/** Closed-history row glyphs. */
export function IconArchiveOutlineRegular(_props: { size?: number; 'aria-hidden'?: boolean }): ReactElement | null {
  return null;
}

export function IconEditOutlineRegular(_props: { size?: number; 'aria-hidden'?: boolean }): ReactElement | null {
  return null;
}

export function IconQueueOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

export function IconCheckOutlineRegular(_props: { size?: number; 'aria-hidden'?: boolean }): ReactElement | null {
  return null;
}

export function IconCloseOutlineRegular(_props: { size?: number; 'aria-hidden'?: boolean }): ReactElement | null {
  return null;
}

/** Minimal status dot for closed-history menu rows. */
export function StateDot(props: { state: string }): ReactElement {
  return createElement('span', { 'data-state-dot': props.state });
}

/** Minimal menu item surface; keeps onSelect and row content reachable. */
export function MenuItemButton(props: {
  children?: ReactNode
  icon?: ReactNode
  onSelect?: () => void
}): ReactElement {
  return createElement('button', { type: 'button', role: 'menuitem', onClick: props.onSelect }, props.children);
}

/** Minimal anchored menu surface for component tests; the real primitive is used in the browser. */
export function Menu(props: {
  open?: boolean
  anchor?: ReactNode
  children?: ReactNode
  footer?: readonly { id: string; label?: ReactNode; icon?: ReactNode }[]
  onSelect?: (id: string) => void
}): ReactElement | null {
  if (props.open === false) return null;
  return createElement(
    'div',
    { role: 'menu' },
    props.anchor,
    props.children,
    ...(props.footer ?? []).map(item => createElement(
      'button', { key: item.id, type: 'button', role: 'menuitem', onClick: () => props.onSelect?.(item.id) }, item.label,
    )),
  );
}

/** Focus helper without a ring in the browser; tests have no DOM focus implementation. */
export function focusWithoutRing(_element: unknown, _options?: unknown): void {}

/** Tooltip contributes no DOM wrapper; browser styling is outside the Node suite. */
export function Tooltip(props: { children?: ReactNode }): ReactNode {
  return props.children ?? null;
}
