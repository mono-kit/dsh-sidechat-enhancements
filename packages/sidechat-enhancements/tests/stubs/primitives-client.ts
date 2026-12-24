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
