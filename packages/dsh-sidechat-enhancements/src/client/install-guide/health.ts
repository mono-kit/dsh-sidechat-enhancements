/** Turn an inspected official-plugin status into the issue the guide should raise. */
import type { OfficialSideChatStatus } from './install.ts';
import { officialVersionAtLeast } from './state.ts';

/** A usable-but-broken official plugin state worth prompting the reader to fix. */
export type OfficialSideChatIssue = 'missing' | 'outdated' | 'disabled' | 'pending' | 'manager-unavailable';

/**
 * Classify an inspected official-plugin status.
 * @param status - result of inspecting the plugin-manager bundle and official Remote.
 * @returns the issue to prompt for, or null when no prompt is actionable.
 */
export function officialSideChatIssue(status: OfficialSideChatStatus): OfficialSideChatIssue | null {
  if (!status.manager) return status.active ? null : 'manager-unavailable';
  // A list failure leaves the state unknown; do not misreport it as not installed.
  if (status.error !== undefined) return null;
  if (!status.installed) return 'missing';
  if ((status.version !== undefined && !officialVersionAtLeast(status.version)) || !status.inSync) return 'outdated';
  if (!status.enabled) return 'disabled';
  if (!status.active) return 'pending';
  return null;
}

/**
 * Localized message key for prompt raised for one issue.
 * @param issue - classified official-plugin issue.
 * @returns dictionary key.
 */
export function officialSideChatIssueMessageKey(issue: OfficialSideChatIssue): string {
  switch (issue) {
    case 'missing': return 'installHint';
    case 'outdated': return 'installPromptOutdated';
    case 'disabled': return 'installPromptDisabled';
    case 'pending': return 'installPromptPending';
    case 'manager-unavailable': return 'installUnavailable';
  }
}


/** Observable classification of the latest official-plugin health check (undefined before one). */
class OfficialSideChatHealthStore {
  private snapshot: OfficialSideChatIssue | null | undefined = undefined
  private readonly listeners = new Set<() => void>()

  /** Latest issue, null when the inspected state is usable, undefined before a result. */
  readonly getSnapshot = (): OfficialSideChatIssue | null | undefined => this.snapshot

  /**
   * Subscribe to health changes.
   * @param listener - change callback.
   * @returns unsubscribe.
   */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /**
   * Publish the latest classification.
   * @param issue - classified issue, null when usable, undefined before a result.
   */
  set(issue: OfficialSideChatIssue | null | undefined): void {
    if (this.snapshot === issue) return
    this.snapshot = issue
    for (const listener of [...this.listeners]) listener()
  }

  /** Reset for a fresh Client apply and for tests. */
  reset(): void { this.set(undefined) }
}

/** Process-wide health snapshot used by the Start-page guide-entry visibility. */
export const officialSideChatHealth = new OfficialSideChatHealthStore()
