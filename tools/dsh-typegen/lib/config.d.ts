/** One official package whose declarations are vendored for type generation. */
export interface PackageConfigEntry {
    readonly package: string;
    readonly version: string;
    readonly files: readonly string[];
}
/** The contents of a package's types.config.json. */
export interface TypesConfig {
    readonly packages: readonly PackageConfigEntry[];
}
/**
 * Read and validate a types.config.json file.
 * @param file - absolute path to the config file.
 * @returns the validated config.
 * @throws {Error} when the JSON is malformed or fields are missing/invalid.
 */
export declare function readConfig(file: string): Promise<TypesConfig>;
