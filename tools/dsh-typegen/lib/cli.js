#!/usr/bin/env node
/** Executable entry point. The package bin always points at this built lib/cli.js, never at src/. */
import { parseArgs, USAGE } from './args.js';
import { runGenerator } from './generator.js';
try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) {
        process.stdout.write(USAGE);
    }
    else {
        process.exitCode = await runGenerator(options);
    }
}
catch (error) {
    console.error(`gen-types: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 2;
}
