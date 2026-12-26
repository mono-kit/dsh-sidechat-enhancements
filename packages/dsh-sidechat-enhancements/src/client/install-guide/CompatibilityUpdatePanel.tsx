/** Sidechat-bound adapter for the shared compatibility/update panel. */
import type { ReactElement } from 'react';
import { CompatibilityUpdatePanel as SharedCompatibilityUpdatePanel } from '@monozx/dsh-notices/ui';
import type { ClientContext } from '../context.ts';
import { compatStatus } from '../compat-status.ts';
import { DSH_BASELINE, SUPPORTED_DSH_RANGE } from '../dsh-version.ts';
import { updateReceiptStore } from '../notices/update-receipt.ts';
import { SELF_PACKAGE, SELF_VERSION } from '../notices/updater.ts';

export interface CompatibilityUpdatePanelProps {
  readonly ctx: ClientContext;
  readonly t: (key: string) => string;
}

/**
 * Bind sidechat's package identity, support policy, compat store and receipt
 * store to the shared Plugins-page compatibility/update component.
 * @param props - root context and bundle translator.
 * @returns the compatibility/update section.
 */
export function CompatibilityUpdatePanel({ ctx, t }: CompatibilityUpdatePanelProps): ReactElement {
  return (
    <SharedCompatibilityUpdatePanel
      ctx={ctx}
      t={t}
      packageName={SELF_PACKAGE}
      installedVersion={SELF_VERSION}
      support={{ supportedRange: SUPPORTED_DSH_RANGE, baseline: DSH_BASELINE }}
      compatStatus={compatStatus}
      receipts={updateReceiptStore}
      compatExcludeFeatures={['notices']}
    />
  );
}
