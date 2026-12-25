/** The retired tab-width gap: side-chat tab chips must stay wide enough for a title. */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const css = readFileSync(new URL('../src/client/sidechat/tabs.module.css', import.meta.url), 'utf8')
const clientEntry = readFileSync(new URL('../src/client/index.ts', import.meta.url), 'utf8')

describe('side-chat tab width override', () => {
  it('applies a 136px minimum to both right-sidebar tab anchors', () => {
    const rules = css.replace(/\/\*[\s\S]*?\*\//g, '')
    expect(rules).toContain(':global([data-sidebar-right-session] [data-dockkit-tab])')
    expect(rules).toContain(':global([data-dockkit-strip-tabs] [data-dockkit-tab])')
    expect(rules).toMatch(/min-width:\s*136px;/)
  })

  it('is imported by the client entry so the override is bundled', () => {
    expect(clientEntry).toMatch(/import\s+['"]\.\/sidechat\/tabs\.module\.css['"]/)
  })
})
