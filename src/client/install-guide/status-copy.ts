/** Human-readable status and action labels for the official-plugin status views. */
import type { OfficialSideChatStatus } from './install.ts'
import { officialVersionAtLeast } from './state.ts'

/**
 * Status text for one official-plugin state.
 * @param status - inspected official-plugin state.
 * @param t - bundle translator.
 * @returns localized status copy.
 */
export function officialStatusText(status: OfficialSideChatStatus, t: (key: string) => string): string {
  if (!status.installed) return t('officialStatusNotInstalled')
  if (status.version !== undefined && !officialVersionAtLeast(status.version)) return t('officialStatusBelowMinimum')
  if (!status.inSync) return t('officialStatusMismatch')
  if (!status.enabled) return t('officialStatusDisabled')
  if (!status.active) return t('officialStatusPending')
  return t('officialStatusRunning')
}

/**
 * Action label for the one stateful change the panel can perform.
 * @param status - inspected official-plugin state.
 * @param t - bundle translator.
 * @returns localized action copy.
 */
export function officialActionText(status: OfficialSideChatStatus, t: (key: string) => string): string {
  if (!status.installed) return t('officialActionInstall')
  if (!status.inSync) return t('officialActionUpdate')
  if (!status.enabled) return t('officialActionEnable')
  if (!status.active) return t('officialActionActivate')
  return t('officialStatusRunning')
}
