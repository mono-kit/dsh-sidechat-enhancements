/**
 * Generic release/version notice policy for a DSH plugin bundle: compatibility
 * details, unsupported-DSH warnings, dismissal-aware background update checks,
 * update progress/failure feedback and startup receipt confirmation.
 */
import { type CompatStatusStore } from '@monozx/dsh-compat';
import { type UpdateReceiptStore } from '@monozx/dsh-release';
import type { NoticeCenter } from './index.js';
import { type WarningDismissalStore } from './warning-dismissal.js';
/** Default wait for boot-time service registration before durable warnings. */
export declare const DEFAULT_NOTICE_SETTLE_DELAY_MS = 1500;
/** Plugin metadata and storage bindings required by the update notice policy. */
export interface PluginUpdateNoticeOptions {
    /** DSH-shaped Context carrying modules and remote.pluginManager. */
    readonly ctx: {
        get(name: string): unknown;
    };
    /** Per-plugin notice center that owns ordering inside this plugin instance. */
    readonly center: NoticeCenter;
    /** Translator for the standard update/compat notice keys. */
    readonly t: (key: string) => string;
    /** npm package name of this plugin bundle. */
    readonly packageName: string;
    /** Installed version of this plugin bundle. */
    readonly installedVersion: string;
    /** Support policy from this plugin's support.json. */
    readonly support: {
        readonly supportedRange: string;
        readonly baseline: string;
    };
    /** Per-plugin compatibility status store. */
    readonly compatStatus: CompatStatusStore;
    /** Per-plugin persisted dismissal store. */
    readonly dismissal: WarningDismissalStore;
    /** Per-plugin HMR update receipt store. */
    readonly receipts: UpdateReceiptStore;
    /** Priority of the version/update warning; defaults to 60. */
    readonly versionPriority?: number;
    /** Priority of the separate compat warning; defaults to 50. */
    readonly compatPriority?: number;
    /** Compat feature ids excluded from the notice projection. */
    readonly compatExcludeFeatures?: readonly string[];
    /** Startup settle delay; defaults to 1500 ms. */
    readonly settleDelayMs?: number;
}
/**
 * Keep one plugin's notice center in sync with its compat status and DSH
 * release check. Returns a disposer that removes timers, listeners and notices.
 * @param options - plugin identity, support policy and storage bindings.
 * @returns disposer for subscriptions, timers and emitted notices.
 */
export declare function startPluginUpdateNotices(options: PluginUpdateNoticeOptions): () => void;
