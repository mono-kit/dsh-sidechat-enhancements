/** DSH compatibility and compatible-release update section for a plugin page. */
import { type ReactElement } from 'react';
import { type CompatStatusStore } from '@monozx/dsh-compat';
import { type UpdateReceiptStore } from '@monozx/dsh-release';
import type { DshContextLike } from '@monozx/dsh-release';
/** Inputs for the Plugins-page compatibility/update section. */
export interface CompatibilityUpdatePanelProps {
    readonly ctx: Pick<DshContextLike, 'get'>;
    readonly t: (key: string) => string;
    readonly packageName: string;
    readonly installedVersion: string;
    readonly support: {
        readonly supportedRange: string;
        readonly baseline: string;
    };
    readonly compatStatus: CompatStatusStore;
    readonly receipts: UpdateReceiptStore;
    readonly compatExcludeFeatures?: readonly string[];
}
/**
 * Show the running DSH compatibility state, unavailable features, and the
 * newest npm release whose support.json accepts this DSH version.
 * @param props - plugin identity, support policy, compat store and translator.
 * @returns the compatibility/update section.
 */
export declare function CompatibilityUpdatePanel({ ctx, t, packageName, installedVersion, support, compatStatus, receipts, compatExcludeFeatures, }: CompatibilityUpdatePanelProps): ReactElement;
