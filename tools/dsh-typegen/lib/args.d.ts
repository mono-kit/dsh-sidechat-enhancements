/** Command-line options for the type generator. */
/** Parsed invocation options. */
export interface CliOptions {
    /** Package directory whose types.config.json and types/ are used. */
    readonly packageDir: string;
    /** Run generation into staging and fail when it differs from types/. */
    readonly check: boolean;
    /** Ignore an already up-to-date manifest and regenerate. */
    readonly force: boolean;
    /** Resolve dependencies afresh, write types.lock.json and regenerate types. */
    readonly updateLock: boolean;
    /** Print usage instead of running. */
    readonly help: boolean;
}
/** Usage text shown by --help. */
export declare const USAGE = "Usage: dsh-typegen --package <dir> [--check] [--force] [--update-lock]\n\nGenerate types/ from <dir>/types.config.json.\n\nOptions:\n  --package <dir>  Package directory to operate on (default: current directory)\n  --check          Generate from types.lock.json into staging and fail if it differs from types/\n  --force          Regenerate even when versions.json says types/ is current\n  --update-lock    Resolve dependencies afresh, write types.lock.json and regenerate types/\n  --help           Show this help\n\nExit codes: 0 success/up to date, 1 --check mismatch, 2 setup or install failure.\n";
/**
 * Parse CLI arguments.
 * @param argv - arguments after the executable and script name.
 * @param cwd - working directory used to resolve relative package paths.
 * @returns parsed options.
 * @throws {Error} for unknown options or a missing --package value.
 */
export declare function parseArgs(argv: readonly string[], cwd?: string): CliOptions;
