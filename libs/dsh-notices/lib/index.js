/**
 * Render-free notice management for DSH plugin UIs.
 *
 * The center owns ordering, deduplication, timers and dismissal state. It has
 * no React, DOM, DSH runtime or locale dependency: plugins pass localized text
 * and render snapshots with their own overlay.
 */
/** Default lifetime of a transient toast without an inline action. */
export const DEFAULT_TOAST_TTL_MS = 4200;
/** Default lifetime of a transient toast with an inline action. */
export const ACTION_TOAST_TTL_MS = 9000;
function sameNotice(left, right) {
    return left !== undefined
        && left.policy === right.policy
        && left.message === right.message
        && left.tone === right.tone
        && left.priority === right.priority
        && left.dismissible === right.dismissible
        && left.title === right.title
        && left.action?.label === right.action?.label
        && left.action?.onClick === right.action?.onClick;
}
function sameSnapshot(left, right) {
    if (left.length !== right.length)
        return false;
    return left.every((notice, index) => notice.id === right[index]?.id && sameNotice(notice, right[index]));
}
function toPublic(stored) {
    return {
        id: stored.id,
        policy: stored.policy,
        message: stored.message,
        tone: stored.tone,
        priority: stored.priority,
        dismissible: stored.dismissible,
        ...(stored.title === undefined ? {} : { title: stored.title }),
        ...(stored.action === undefined ? {} : { action: stored.action }),
    };
}
/**
 * Create one independent notice center.
 * @returns an empty observable notice manager.
 */
export function createNoticeCenter() {
    const notices = new Map();
    const timers = new Map();
    const dismissed = new Set();
    const listeners = new Set();
    let snapshot = [];
    let nextOrder = 0;
    let nextToastId = 0;
    const notifyListeners = () => {
        for (const listener of [...listeners]) {
            try {
                listener();
            }
            catch {
                // A faulty subscriber must not stop the remaining subscribers.
            }
        }
    };
    const refresh = () => {
        const next = [...notices.values()]
            .filter(notice => !dismissed.has(notice.id))
            .sort((left, right) => right.priority - left.priority || left.order - right.order)
            .map(toPublic);
        if (sameSnapshot(snapshot, next))
            return;
        snapshot = next;
        notifyListeners();
    };
    const clearTimer = (id) => {
        const timer = timers.get(id);
        if (timer === undefined)
            return;
        clearTimeout(timer);
        timers.delete(id);
    };
    const notify = (input) => {
        const id = input.id ?? `notice:${++nextToastId}`;
        const previous = notices.get(id);
        clearTimer(id);
        const order = previous?.order ?? nextOrder++;
        const stored = {
            id,
            policy: 'toast',
            order,
            message: input.message,
            tone: input.tone ?? 'neutral',
            priority: input.priority ?? 0,
            dismissible: input.dismissible ?? false,
            ...(input.title === undefined ? {} : { title: input.title }),
            ...(input.action === undefined ? {} : { action: input.action }),
        };
        notices.set(id, stored);
        dismissed.delete(id);
        const ttlMs = input.ttlMs ?? (input.action === undefined ? DEFAULT_TOAST_TTL_MS : ACTION_TOAST_TTL_MS);
        if (ttlMs > 0) {
            const timer = setTimeout(() => {
                timers.delete(id);
                const current = notices.get(id);
                if (current?.policy !== 'toast')
                    return;
                notices.delete(id);
                refresh();
            }, ttlMs);
            timers.set(id, timer);
        }
        refresh();
        return id;
    };
    const upsert = (input) => {
        const previous = notices.get(input.id);
        if (previous?.policy === 'toast')
            clearTimer(input.id);
        const stored = {
            id: input.id,
            policy: 'sticky',
            order: previous?.order ?? nextOrder++,
            message: input.message,
            tone: input.tone ?? 'neutral',
            priority: input.priority ?? 0,
            dismissible: input.dismissible ?? true,
            ...(input.title === undefined ? {} : { title: input.title }),
            ...(input.action === undefined ? {} : { action: input.action }),
        };
        notices.set(input.id, stored);
        refresh();
    };
    const remove = (id) => {
        clearTimer(id);
        const removedNotice = notices.delete(id);
        const removedDismissal = dismissed.delete(id);
        if (removedNotice || removedDismissal)
            refresh();
    };
    const dismiss = (id) => {
        const current = notices.get(id);
        if (current === undefined)
            return;
        clearTimer(id);
        if (current.policy === 'toast') {
            notices.delete(id);
            refresh();
            return;
        }
        if (dismissed.has(id))
            return;
        dismissed.add(id);
        refresh();
    };
    const clear = () => {
        for (const timer of timers.values())
            clearTimeout(timer);
        timers.clear();
        notices.clear();
        dismissed.clear();
        refresh();
    };
    return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        notify,
        upsert,
        remove,
        dismiss,
        clear,
    };
}
export { createNoticeManager, } from './manager.js';
export * from './warning-dismissal.js';
export * from './plugin-update-notices.js';
