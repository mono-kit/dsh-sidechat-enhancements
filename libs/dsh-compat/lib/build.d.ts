/** Options for {@link wrappedEntry}. */
export interface WrappedEntryOptions {
    /** Which half of the plugin is being built. */
    readonly target?: 'host' | 'client';
    /** Package root used for resolving paths and the generated cache location. */
    readonly root?: string;
}
/**
 * Generate a build-only entry that wraps the original plugin's named `apply`
 * with `wrapDshContext`. The generated file is placed under `.cache/`, imports
 * the original entry and re-exports all of its named exports; `inject`, `Config`
 * and similar metadata therefore stay exactly as authored.
 *
 * @param entry - plugin entry source, relative to `options.root` unless absolute.
 * @param options - target half and package root.
 * @returns absolute path to the generated entry, ready to pass to tsdown's `entry`.
 */
export declare function wrappedEntry(entry: string, options?: WrappedEntryOptions): string;
