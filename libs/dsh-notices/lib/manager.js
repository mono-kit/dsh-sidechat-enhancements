function sameManaged(left, right) {
    if (left.length !== right.length)
        return false;
    return left.every((notice, index) => {
        const other = right[index];
        return other !== undefined
            && notice.id === other.id
            && notice.sourceId === other.sourceId
            && notice.policy === other.policy
            && notice.message === other.message
            && notice.title === other.title
            && notice.tone === other.tone
            && notice.priority === other.priority
            && notice.dismissible === other.dismissible
            && notice.action?.label === other.action?.label
            && notice.action?.onClick === other.action?.onClick;
    });
}
/**
 * Create a manager for multiple notice centers. Ordering is notice priority
 * descending, then source priority descending, then source registration order,
 * then the source's own notice order. The manager is an instance, not a module
 * singleton, so one page/shell can own it and dispose it with the shell.
 * @returns an initially empty notice manager.
 */
export function createNoticeManager() {
    const sources = [];
    const listeners = new Set();
    let snapshot = [];
    let nextOrder = 0;
    const refresh = () => {
        const flattened = sources.flatMap(entry => entry.source.center.getSnapshot().map((notice, index) => ({
            notice: { ...notice, sourceId: entry.source.id },
            priority: entry.source.priority ?? 0,
            sourceOrder: entry.order,
            noticeOrder: index,
        })));
        const next = flattened
            .sort((left, right) => (right.notice.priority - left.notice.priority
            || right.priority - left.priority
            || left.sourceOrder - right.sourceOrder
            || left.noticeOrder - right.noticeOrder))
            .map(entry => entry.notice);
        if (sameManaged(snapshot, next))
            return;
        snapshot = next;
        for (const listener of [...listeners]) {
            try {
                listener();
            }
            catch {
                // A faulty subscriber must not stop other notice hosts.
            }
        }
    };
    const register = (source) => {
        if (sources.some(entry => entry.source.id === source.id)) {
            throw new Error(`dsh-notices: source "${source.id}" is already registered`);
        }
        const entry = {
            source,
            order: nextOrder++,
            unsubscribe: source.center.subscribe(refresh),
        };
        sources.push(entry);
        refresh();
        return () => {
            const index = sources.indexOf(entry);
            if (index < 0)
                return;
            sources.splice(index, 1);
            entry.unsubscribe();
            refresh();
        };
    };
    return {
        register,
        getSnapshot: () => snapshot,
        subscribe(listener) {
            listeners.add(listener);
            return () => { listeners.delete(listener); };
        },
        dismiss(id) {
            for (const entry of [...sources])
                entry.source.center.dismiss(id);
        },
        remove(id) {
            for (const entry of [...sources])
                entry.source.center.remove(id);
        },
        clear() {
            for (const entry of [...sources])
                entry.source.center.clear();
        },
    };
}
