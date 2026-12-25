/** Recursively copy package.json and declaration files from one directory. */
export declare function copyDeclarationClosure(source: string, destination: string): Promise<void>;
/** Pick the declaration entry from a package.json exports/types value. */
export declare function declarationEntry(value: unknown): string | undefined;
/**
 * Convert a declaration file path to a relative extensionless posix specifier.
 * @param fromFile - importer file.
 * @param toFile - imported declaration file.
 * @returns relative module specifier.
 */
export declare function specifier(fromFile: string, toFile: string): string;
/** Whether a file exists. */
export declare function fileExists(path: string): boolean;
