/** Programmatic API for @monozx/dsh-typegen. */
export { parseArgs, USAGE, type CliOptions } from './args.js'
export { readConfig, type PackageConfigEntry, type TypesConfig } from './config.js'
export {
  copyDeclarationClosure,
  declarationEntry,
  fileExists,
  specifier,
} from './declarations.js'
export { layoutFor, runGenerator, treeDiff, type GeneratorLayout } from './generator.js'
