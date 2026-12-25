/** Loading and validation of one package's types.config.json. */
import { readFile } from 'node:fs/promises';
/**
 * Read and validate a types.config.json file.
 * @param file - absolute path to the config file.
 * @returns the validated config.
 * @throws {Error} when the JSON is malformed or fields are missing/invalid.
 */
export async function readConfig(file) {
    let parsed;
    try {
        parsed = JSON.parse(await readFile(file, 'utf8'));
    }
    catch (error) {
        throw new Error(`${file}: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('types.config.json: expected an object');
    }
    const config = parsed;
    if (!Array.isArray(config.packages) || config.packages.length === 0) {
        throw new Error('types.config.json: packages[] must be a non-empty array');
    }
    const entries = [];
    for (const raw of config.packages) {
        if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
            throw new Error('types.config.json: each packages[] entry must be an object');
        }
        const entry = raw;
        if (typeof entry.package !== 'string' || entry.package === '') {
            throw new Error('types.config.json: package must be a non-empty string');
        }
        if (typeof entry.version !== 'string' || entry.version === '') {
            throw new Error(`types.config.json: ${entry.package}: version is required; latest resolution is not supported`);
        }
        if (!Array.isArray(entry.files) || entry.files.length === 0) {
            throw new Error(`types.config.json: ${entry.package}: files[] must be a non-empty array`);
        }
        const files = [];
        for (const file of entry.files) {
            if (typeof file !== 'string' || file === '' || file.startsWith('/') || file.includes('..')) {
                throw new Error(`types.config.json: ${entry.package}: invalid file ${JSON.stringify(file)}`);
            }
            files.push(file);
        }
        entries.push({ package: entry.package, version: entry.version, files });
    }
    return { packages: entries };
}
