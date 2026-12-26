/**
 * Generic runtime capability checks and guarded calls.
 *
 * Nothing here knows about a concrete feature, framework or release: a caller
 * describes the API surface it needs as named checks, and decides what to do
 * with the report. Unsupported surfaces become skipped features, not version
 * comparisons.
 */
/** The default reason used when a check returns false without details. */
export const CAPABILITY_UNSUPPORTED = 'required API is unavailable';
/**
 * Convert an unknown thrown value to a concise message.
 * @param error - the thrown value.
 * @returns its message, or a stringified fallback.
 */
export function errorMessage(error) {
    if (error instanceof Error)
        return error.message || error.name;
    const text = String(error);
    return text.length > 0 ? text : 'unknown error';
}
/**
 * Run named capability checks without letting a throwing probe escape.
 * @param checks - capability name → check function; true/undefined means supported.
 * @returns a report listing every failed capability in declaration order.
 */
export function evaluateCapabilities(checks) {
    const failures = [];
    for (const [capability, check] of Object.entries(checks)) {
        try {
            const outcome = check();
            if (outcome === true || outcome === undefined)
                continue;
            failures.push({ capability, reason: typeof outcome === 'string' && outcome.length > 0 ? outcome : CAPABILITY_UNSUPPORTED });
        }
        catch (error) {
            failures.push({ capability, reason: errorMessage(error) });
        }
    }
    return failures.length === 0
        ? { supported: true, failures: [] }
        : { supported: false, failures };
}
/**
 * Return the method names missing from an API object.
 * @param target - value expected to carry functions.
 * @param methods - required method names.
 * @returns the names that are absent or are not functions.
 */
export function missingMethods(target, methods) {
    if (target === null || (typeof target !== 'object' && typeof target !== 'function'))
        return [...methods];
    return methods.filter((name) => typeof target[name] !== 'function');
}
/**
 * Build a check that verifies a set of required methods on one object.
 * @param label - object name used in the failure reason.
 * @param target - value expected to carry the methods.
 * @param methods - required method names.
 * @returns a check returning true or a reason naming the missing methods.
 */
export function methodsCheck(label, target, methods) {
    return () => {
        const missing = missingMethods(target, methods);
        return missing.length === 0 ? true : `${label} is missing methods: ${missing.join(', ')}`;
    };
}
/**
 * Format capability failures into one log/status line.
 * @param report - an unsupported capability report.
 * @param subject - optional plugin or feature name.
 * @returns a readable summary.
 */
export function formatCapabilityFailures(report, subject) {
    if (report.supported)
        return '';
    const prefix = subject === undefined ? '' : `${subject}: `;
    return `${prefix}${report.failures.map(failure => `${failure.capability} (${failure.reason})`).join('; ')}`;
}
/**
 * Run a synchronous action and turn any throw into a reportable failure.
 * @param action - code to run.
 * @returns the value or the error message.
 */
export function guardSync(action) {
    try {
        return { ok: true, value: action() };
    }
    catch (error) {
        return { ok: false, error: errorMessage(error) };
    }
}
/**
 * Run an asynchronous action and turn any rejection into a reportable failure.
 * @param action - code to run.
 * @returns the value or the error message.
 */
export async function guardAsync(action) {
    try {
        return { ok: true, value: await action() };
    }
    catch (error) {
        return { ok: false, error: errorMessage(error) };
    }
}
