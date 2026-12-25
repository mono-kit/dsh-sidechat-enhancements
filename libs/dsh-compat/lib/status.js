/**
 * Render-free status records for compatible feature mounts.
 *
 * The store is a plain observable data container: it has no React, DOM, locale
 * or DSH runtime dependency. A plugin owns one instance, passes it to
 * {@link runCompat}, and renders the snapshot with its own UI.
 */
function sameStrings(left, right) {
    if (left === right)
        return true;
    if (left === undefined || right === undefined || left.length !== right.length)
        return false;
    for (let index = 0; index < left.length; index += 1) {
        if (left[index] !== right[index])
            return false;
    }
    return true;
}
function sameStatus(left, right) {
    return left !== undefined
        && left.phase === right.phase
        && left.policy === right.policy
        && left.reason === right.reason
        && sameStrings(left.requires, right.requires)
        && sameStrings(left.missing, right.missing);
}
/**
 * Create one plugin-owned compatibility status store.
 *
 * The store is intentionally instance-based. Bundling it into separate plugin
 * artifacts creates separate instances, not a cross-plugin singleton.
 * @returns an empty observable store.
 */
export function createCompatStatusStore() {
    let snapshot = [];
    const listeners = new Set();
    const notify = () => {
        for (const listener of [...listeners]) {
            try {
                listener();
            }
            catch {
                // One faulty UI subscriber must not prevent other subscribers from seeing status.
            }
        }
    };
    return {
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        update(feature, update) {
            const index = snapshot.findIndex(entry => entry.feature === feature);
            const previous = index === -1 ? undefined : snapshot[index];
            const merged = {
                ...(previous ?? {}),
                ...update,
                feature,
                phase: update.phase ?? previous?.phase ?? 'pending',
                policy: update.policy ?? previous?.policy ?? 'optional',
                requires: update.requires ?? previous?.requires ?? [],
                missing: update.missing ?? previous?.missing ?? [],
            };
            const next = {
                feature,
                phase: merged.phase,
                policy: merged.policy,
                requires: [...merged.requires],
                missing: [...merged.missing],
                ...(merged.reason === undefined ? {} : { reason: merged.reason }),
            };
            if (sameStatus(previous, next))
                return;
            snapshot = index === -1
                ? [...snapshot, next]
                : snapshot.map((entry, at) => at === index ? next : entry);
            notify();
        },
        reset() {
            if (snapshot.length === 0)
                return;
            snapshot = [];
            notify();
        },
    };
}
