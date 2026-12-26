import { describe, expect, it } from 'vitest'
import { parseArgs } from '../src/index.js'

describe('parseArgs', () => {
  it('defaults to the current directory and generation mode', () => {
    expect(parseArgs([], '/repo/pkg')).toEqual({
      packageDir: '/repo/pkg', check: false, force: false, updateLock: false, help: false,
    })
  })

  it('parses package, check, force and help flags in either package form', () => {
    expect(parseArgs(['--package', 'packages/a', '--check'], '/repo')).toEqual({
      packageDir: 'packages/a', check: true, force: false, updateLock: false, help: false,
    })
    expect(parseArgs(['--package=packages/a', '--force', '--help'], '/repo')).toEqual({
      packageDir: 'packages/a', check: false, force: true, updateLock: false, help: true,
    })
    expect(parseArgs(['--update-lock'], '/repo')).toMatchObject({ updateLock: true, check: false })
  })

  it('rejects unknown flags and missing package values', () => {
    expect(() => parseArgs(['--wat'], '/repo')).toThrow('unknown argument: --wat')
    expect(() => parseArgs(['--package'], '/repo')).toThrow('--package needs a directory')
    expect(() => parseArgs(['--package', '--check'], '/repo')).toThrow('--package needs a directory')
    expect(() => parseArgs(['--package='], '/repo')).toThrow('--package needs a directory')
    expect(() => parseArgs(['--check', '--update-lock'], '/repo')).toThrow('--check cannot be combined with --update-lock')
  })
})
