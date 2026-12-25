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
