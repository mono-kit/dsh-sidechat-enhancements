/** Render-free compat status for the Side chat bundle. */
import {
  createCompatStatusStore,
  type CompatFeatureStatus,
} from '@monozx/dsh-compat';

/** The bundle-wide compat status store; a separate artifact gets its own instance. */
export const compatStatus = createCompatStatusStore();

/** One feature state that deserves a user-facing notice. */
export interface CompatStatusIssue {
  readonly feature: string
  readonly phase: 'pending' | 'disabled' | 'fallback'
  readonly detail: string
}

/** Locale keys for the user-facing names of the bundle's optional features. */
export const COMPAT_FEATURE_KEYS: Readonly<Record<string, string>> = {
  'auto-title': 'featureAutoTitle',
  'install-guide': 'featureInstallGuide',
  'shortcut': 'featureShortcut',
  'closed-history': 'featureClosedHistory',
  'activity': 'featureActivity',
  'notices': 'featureNotices',
}

/** Locale keys for the phases a feature can be in when it deserves a notice. */
export const COMPAT_PHASE_KEYS: Readonly<Record<CompatStatusIssue['phase'], string>> = {
  pending: 'phasePending',
  disabled: 'phaseDisabled',
  fallback: 'phaseFallback',
}

/**
 * Format compat issues as visible, localized detail lines for the notice body.
 * @param issues - issues collected from the compat status store.
 * @param t - notice translator.
 * @returns one line per affected feature, with its phase and technical reason.
 */
export function formatCompatIssues(
  issues: readonly CompatStatusIssue[],
  t: (key: string) => string,
): string {
  return issues.map(issue => {
    const featureKey = COMPAT_FEATURE_KEYS[issue.feature]
    const feature = featureKey === undefined ? issue.feature : t(featureKey)
    const phase = t(COMPAT_PHASE_KEYS[issue.phase])
    return issue.detail.trim() === ''
      ? `${feature} — ${phase}`
      : `${feature} — ${phase} (${issue.detail})`
  }).join('\n')
}

/**
 * Project statuses into the states a user can act on: a missing required
 * service, an unavailable contract, or a feature that runs through a fallback.
 * The notice renderer itself is not a user-facing issue.
 * @param snapshot - current compat status entries.
 * @returns issues in declaration order.
 */
export function collectCompatIssues(snapshot: readonly CompatFeatureStatus[]): readonly CompatStatusIssue[] {
  const issues: CompatStatusIssue[] = [];
  for (const entry of snapshot) {
    if (entry.feature === 'notices') continue;
    if (entry.phase === 'pending' && entry.missing.length > 0) {
      issues.push({ feature: entry.feature, phase: 'pending', detail: `missing: ${entry.missing.join(', ')}` });
    } else if (entry.phase === 'disabled' || entry.phase === 'fallback') {
      issues.push({ feature: entry.feature, phase: entry.phase, detail: entry.reason ?? entry.phase });
    }
  }
  return issues;
}
