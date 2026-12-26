/** Multi-source notice manager with stable cross-instance ordering. */
import type { Notice, NoticeCenter } from './index.js';
/** One registered notice source (normally one plugin bundle instance). */
export interface NoticeSource {
    readonly id: string;
    readonly center: NoticeCenter;
    /** Higher values sort first when notice priorities tie. Defaults to 0. */
    readonly priority?: number;
}
/** One notice together with the source instance that owns it. */
export interface ManagedNotice extends Notice {
    readonly sourceId: string;
}
/** Observable manager for multiple independently owned notice centers. */
export interface NoticeManager {
    register(source: NoticeSource): () => void;
    getSnapshot(): readonly ManagedNotice[];
    subscribe(listener: () => void): () => void;
    /** Dismiss one notice id in every registered source that owns it. */
    dismiss(id: string): void;
    /** Remove one notice and its remembered dismissal from owning sources. */
    remove(id: string): void;
    /** Clear every registered source. */
    clear(): void;
}
/**
 * Create a manager for multiple notice centers. Ordering is notice priority
 * descending, then source priority descending, then source registration order,
 * then the source's own notice order. The manager is an instance, not a module
 * singleton, so one page/shell can own it and dispose it with the shell.
 * @returns an initially empty notice manager.
 */
export declare function createNoticeManager(): NoticeManager;
