/** Sidechat-bound view of the shared compat issue projection. */
import {
  collectCompatIssues as collectSharedCompatIssues,
  createCompatStatusStore,
  formatCompatIssues,
  type CompatStatusIssue,
} from '@monozx/dsh-compat';

export { formatCompatIssues };
export type { CompatStatusIssue };

/** The bundle-wide compat status store; a separate artifact gets its own instance. */
export const compatStatus = createCompatStatusStore();

/**
 * Sidechat projects every feature except the notice host itself. The notice
 * host cannot meaningfully render its own unavailable state.
 * @param snapshot - current compat status entries.
 * @returns issues in declaration order.
 */
export function collectCompatIssues(snapshot: Parameters<typeof collectSharedCompatIssues>[0]): readonly CompatStatusIssue[] {
  return collectSharedCompatIssues(snapshot, { excludeFeatures: ['notices'] });
}
