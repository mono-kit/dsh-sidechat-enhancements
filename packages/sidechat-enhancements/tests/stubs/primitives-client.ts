/** Node-test stub for the browser-provided primitives module. */
import { createElement, type ReactElement, type ReactNode } from 'react';

/** Render nothing; unit tests only assert registrations, not switch pixels. */
export function Switch(_props: {
  checked: boolean
  onChange: (next: boolean) => void
  label: string
  disabled?: boolean
  title?: string
  className?: string
  autoFocus?: boolean
  describedBy?: string
}): ReactElement | null {
  return null;
}


/** Minimal menu-row stub that keeps the row content and its action reachable. */
export function MenuItemButton(props: {
  children?: ReactNode
  icon?: ReactNode
  onSelect?: () => void
  disabled?: boolean
}): ReactElement {
  return createElement('button', {
    type: 'button',
    disabled: props.disabled,
    onClick: props.onSelect,
    'data-icon': props.icon === undefined ? undefined : 'present',
  }, props.children);
}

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

/** Conversation glyph stub for the closed-sidechat menu rows. */
export function IconQueueOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}


/** Minimal state-dot stub for status-bearing menu rows. */
export function StateDot(_props: { state: string }): ReactElement | null {
  return null;
}


/** Minimal tooltip stub for menu labels. */
export function Tooltip(props: { children?: unknown; label?: unknown }): ReactElement | null {
  void props;
  return null;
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


/** Archive action icon stub. */
export function IconArchiveOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

/** Rename action icon stub. */
export function IconEditOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}


/** Save-rename icon stub. */
export function IconCheckOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}

/** Cancel-rename icon stub. */
export function IconCloseOutlineRegular(_props: { size?: number }): ReactElement | null {
  return null;
}


/** Automatic focus helper stub. */
export function focusWithoutRing(element: HTMLElement, options?: FocusOptions): void {
  element.focus(options);
}
