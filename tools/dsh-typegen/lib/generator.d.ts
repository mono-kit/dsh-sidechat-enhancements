import type { CliOptions } from './args.js';
import { type TypesConfig } from './config.js';
/** Layout of the package being generated. */
export interface GeneratorLayout {
    readonly packageRoot: string;
    readonly configFile: string;
    readonly typesDir: string;
    readonly cacheDir: string;
    readonly workDir: string;
    readonly npmCache: string;
    readonly stagingDir: string;
    readonly manifestFile: string;
    readonly lockFile: string;
}
/**
 * Derive all output/cache paths from a package directory.
 * @param packageDir - package directory, relative to cwd or absolute.
 * @param cwd - base for relative packageDir.
 * @returns absolute layout paths.
 */
export declare function layoutFor(packageDir: string, cwd?: string): GeneratorLayout;
/**
 * Compare two generated trees by relative path and content hash.
 * @param left - first directory.
 * @param right - second directory.
 * @returns paths whose presence or content differs.
 */
export declare function treeDiff(left: string, right: string): Promise<string[]>;
/**
 * Run the generator for one package.
 * @param options - parsed CLI options; `packageDir` is resolved against cwd.
 * @param config - already-read config (tests may pass one). When absent the file is read by the caller? No: see index.ts.
 * @returns process exit code: 0 success, 1 check mismatch.
 * @throws {Error} for setup/install errors (the CLI maps these to exit code 2).
 */
export declare function runGenerator(options: CliOptions, config?: TypesConfig): Promise<number>;
