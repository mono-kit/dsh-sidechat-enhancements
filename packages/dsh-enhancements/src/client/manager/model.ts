/** Pure state helpers for the enhancement manager UI. */
import type { BundleInfo } from '../../../types'

/** Background/installed state of one catalog bundle as DSH reports it. */
export type BundleState = 'missing' | 'disabled' | 'enabled' | 'error'

/**
 * Derive the visible state of a catalog bundle from DSH's bundle inventory.
 * @param bundle - the inventory entry, or undefined when DSH did not list the package.
 * @returns the state shown in the manager row.
 */
export function bundleState(bundle: BundleInfo | undefined): BundleState {
  if (bundle === undefined) return 'missing'
  if (bundle.error !== undefined) return 'error'
  if (!bundle.installed) return 'missing'
  return bundle.enabled ? 'enabled' : 'disabled'
}

/**
 * Read a useful message from a DSH remote failure or management error.
 * @param error - error value returned by the plugin manager.
 * @param fallback - message used when the value carries no readable detail.
 * @returns the most specific message available.
 */
export function failureText(error: unknown, fallback: string): string {
  if (error === null || typeof error !== 'object') return fallback
  const value = error as { readonly diagnostic?: unknown; readonly message?: unknown; readonly code?: unknown }
  for (const candidate of [value.diagnostic, value.message, value.code]) {
    if (typeof candidate === 'string' && candidate.trim().length > 0) return candidate.trim()
  }
  return fallback
}

/**
 * Substitute the single `{name}` or `{reason}` placeholder used by the copy.
 * @param template - localized copy containing at most one placeholder.
 * @param value - replacement text.
 * @returns the filled copy.
 */
export function fill(template: string, value: string): string {
  return template.replace('{name}', value).replace('{reason}', value)
}
