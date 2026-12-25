/**
 * Wrap a DSH Context without changing its API shape.
 *
 * The wrapper intercepts only the pieces needed for compatibility:
 * - `ctx.inject(deps, callback)` validates adapted services before invoking the
 *   callback, so a feature does not mount when its required shape changed. The
 *   callback receives a wrapped Context, including contexts created below it.
 * - `ctx.get(name)` returns `undefined` for an adapted Remote namespace that is
 *   missing required methods, letting optional features degrade as if absent.
 * - Every other property/method is delegated to the original Context, with
 *   functions bound to the original so Cordis internals keep working.
 *
 * @param ctx - original DSH Context (or a test stand-in with the same shape).
 * @returns a wrapped Context with the same type.
 */
export declare function wrapDshContext<C extends object>(ctx: C): C;
