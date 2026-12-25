/** The Web module table provides DSH and React only; private helpers must be bundled. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const CLIENT_BUNDLE = readFileSync(new URL('../lib/client.js', import.meta.url), 'utf8')

describe('client bundle externals', () => {
  it('does not leave @monozx workspace libraries as unresolved browser requires', () => {
    const workspaceResources = [...CLIENT_BUNDLE.matchAll(/(?:require\(|from\s*)["'](@monozx\/[^"']+)["']/gu)]
      .map(match => match[1])
    expect(workspaceResources).toEqual([])
  })
})
