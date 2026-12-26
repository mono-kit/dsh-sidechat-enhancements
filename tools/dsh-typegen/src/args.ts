/** Command-line options for the type generator. */

/** Parsed invocation options. */
export interface CliOptions {
  /** Package directory whose types.config.json and types/ are used. */
  readonly packageDir: string
  /** Run generation into staging and fail when it differs from types/. */
  readonly check: boolean
  /** Ignore an already up-to-date manifest and regenerate. */
  readonly force: boolean
  /** Resolve dependencies afresh, write types.lock.json and regenerate types. */
  readonly updateLock: boolean
  /** Print usage instead of running. */
  readonly help: boolean
}

/** Usage text shown by --help. */
export const USAGE = `Usage: dsh-typegen --package <dir> [--check] [--force] [--update-lock]

Generate types/ from <dir>/types.config.json.

Options:
  --package <dir>  Package directory to operate on (default: current directory)
  --check          Generate from types.lock.json into staging and fail if it differs from types/
  --force          Regenerate even when versions.json says types/ is current
  --update-lock    Resolve dependencies afresh, write types.lock.json and regenerate types/
  --help           Show this help

Exit codes: 0 success/up to date, 1 --check mismatch, 2 setup or install failure.
`

/**
 * Parse CLI arguments.
 * @param argv - arguments after the executable and script name.
 * @param cwd - working directory used to resolve relative package paths.
 * @returns parsed options.
 * @throws {Error} for unknown options or a missing --package value.
 */
export function parseArgs(argv: readonly string[], cwd = process.cwd()): CliOptions {
  let packageDir = cwd
  let check = false
  let force = false
  let updateLock = false
  let help = false
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] as string
    if (arg === '--check') check = true
    else if (arg === '--force') force = true
    else if (arg === '--update-lock') updateLock = true
    else if (arg === '--help' || arg === '-h') help = true
    else if (arg === '--package') {
      const value = argv[index + 1]
      if (value === undefined || value.startsWith('-')) throw new Error('--package needs a directory')
      packageDir = value
      index += 1
    } else if (arg.startsWith('--package=')) {
      const value = arg.slice('--package='.length)
      if (value.length === 0) throw new Error('--package needs a directory')
      packageDir = value
    } else {
      throw new Error(`unknown argument: ${arg}`)
    }
  }
  if (check && updateLock) throw new Error('--check cannot be combined with --update-lock')
  return { packageDir, check, force, updateLock, help }
}
