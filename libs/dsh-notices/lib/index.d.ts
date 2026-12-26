/**
 * Render-free notice management for DSH plugin UIs.
 *
 * The center owns ordering, deduplication, timers and dismissal state. It has
 * no React, DOM, DSH runtime or locale dependency: plugins pass localized text
 * and render snapshots with their own overlay.
 */
/** Visual tone of one notice. */
export type NoticeTone = 'neutral' | 'success' | 'warning' | 'error';
/** Whether a notice expires automatically or represents a durable condition. */
export type NoticePolicy = 'toast' | 'sticky';
/** One optional inline action shown with a notice. */
export interface NoticeAction {
    readonly label: string;
    readonly onClick: () => void;
}
/** One visible notice in the center's immutable snapshot. */
export interface Notice {
    readonly id: string;
    readonly policy: NoticePolicy;
    readonly message: string;
    readonly tone: NoticeTone;
    readonly priority: number;
    readonly dismissible: boolean;
    readonly title?: string;
    readonly action?: NoticeAction;
}
/** Input for a transient toast; an identical id replaces the earlier toast. */
export interface ToastNoticeInput {
    readonly id?: string;
    readonly message: string;
    readonly tone?: NoticeTone;
    readonly priority?: number;
    readonly title?: string;
    readonly action?: NoticeAction;
    readonly dismissible?: boolean;
    /** Omit for the default action-aware lifetime; 0 or less disables expiry. */
    readonly ttlMs?: number;
}
/** Input for a sticky notice; updates with the same id are deduplicated. */
export interface StickyNoticeInput {
    readonly id: string;
    readonly message: string;
    readonly tone?: NoticeTone;
    readonly priority?: number;
    readonly title?: string;
    readonly action?: NoticeAction;
    readonly dismissible?: boolean;
}
/** Observable notice manager. */
export interface NoticeCenter {
    /** Current snapshot, sorted by priority (high first) and insertion order. */
    getSnapshot(): readonly Notice[];
    /** Subscribe to changes; returns an unsubscribe function. */
    subscribe(listener: () => void): () => void;
    /** Show or replace a transient toast and return its id. */
    notify(input: ToastNoticeInput): string;
    /** Create or update a sticky notice; dismissed ids stay hidden. */
    upsert(input: StickyNoticeInput): void;
    /** Remove a notice and any remembered dismissal so its id may show again. */
    remove(id: string): void;
    /** Dismiss one dismissible notice; sticky ids stay dismissed until removed. */
    dismiss(id: string): void;
    /** Remove every notice, timer and dismissal. */
    clear(): void;
}
/** Default lifetime of a transient toast without an inline action. */
export declare const DEFAULT_TOAST_TTL_MS = 4200;
/** Default lifetime of a transient toast with an inline action. */
export declare const ACTION_TOAST_TTL_MS = 9000;
/**
 * Create one independent notice center.
 * @returns an empty observable notice manager.
 */
export declare function createNoticeCenter(): NoticeCenter;
export { createNoticeManager, type ManagedNotice, type NoticeManager, type NoticeSource, } from './manager.js';
export * from './warning-dismissal.js';
export * from './plugin-update-notices.js';
