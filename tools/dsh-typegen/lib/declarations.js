/** Declaration-copy and TypeScript facade helpers. */
import { existsSync } from 'node:fs';
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { dirname, join, relative, sep } from 'node:path';
/** Recursively copy package.json and declaration files from one directory. */
export async function copyDeclarationClosure(source, destination) {
    await mkdir(destination, { recursive: true });
    for (const entry of await readdir(source, { withFileTypes: true })) {
        if (entry.name === '.bin')
            continue;
        const from = join(source, entry.name);
        const to = join(destination, entry.name);
        if (entry.isDirectory()) {
            await copyDeclarationClosure(from, to);
            continue;
        }
        if (!entry.isFile())
            continue;
        if (entry.name === 'package.json') {
            await cp(from, to);
        }
        else if (entry.name.endsWith('.d.ts') || entry.name.endsWith('.d.mts')) {
            // Official declarations import each other with `.ts`/`.mts` specifiers
            // that only resolve inside the monorepo build; the vendored copy must use
            // extensionless relative imports so TypeScript resolves the .d.ts files.
            const text = await readFile(from, 'utf8');
            const rewritten = text
                .replace(/(\bfrom\s+['"])(\.{1,2}\/[^'"]+)\.(?:ts|mts)(['"])/gu, '$1$2$3')
                .replace(/(\bimport\(\s*['"])(\.{1,2}\/[^'"]+)\.(?:ts|mts)(['"]\s*\))/gu, '$1$2$3');
            await writeFile(to, rewritten);
        }
    }
}
/** Pick the declaration entry from a package.json exports/types value. */
export function declarationEntry(value) {
    if (typeof value === 'string')
        return value;
    if (Array.isArray(value)) {
        for (const item of value) {
            const found = declarationEntry(item);
            if (found !== undefined)
                return found;
        }
        return undefined;
    }
    if (value !== null && typeof value === 'object') {
        for (const key of ['types', 'typings', 'default', 'import', 'require']) {
            if (key in value) {
                const found = declarationEntry(value[key]);
                if (found !== undefined)
                    return found;
            }
        }
    }
    return undefined;
}
/**
 * Convert a declaration file path to a relative extensionless posix specifier.
 * @param fromFile - importer file.
 * @param toFile - imported declaration file.
 * @returns relative module specifier.
 */
export function specifier(fromFile, toFile) {
    const rel = relative(dirname(fromFile), toFile).split(sep).join('/');
    return rel.replace(/\.d\.m?ts$/u, '').replace(/\.d\.ts$/u, '');
}
/** Whether a file exists. */
export function fileExists(path) {
    return existsSync(path);
}
