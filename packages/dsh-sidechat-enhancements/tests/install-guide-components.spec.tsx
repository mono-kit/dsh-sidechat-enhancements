/** Entry points to the same install guide: Start-page callout and Plugins-page panel. */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer'
import { InstallGuideEntry } from '../src/client/install-guide/GuideEntry.tsx'
import { OfficialSideChatPanel } from '../src/client/install-guide/Panel.tsx'
import { officialSideChatGuide } from '../src/client/install-guide/guide-state.ts'
import { officialSideChat, OFFICIAL_PACKAGE, OFFICIAL_VERSION } from '../src/client/install-guide/state.ts'
import type { ClientContext } from '../src/client/context.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function instanceText(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node
  return node.children.map(child => typeof child === 'string' ? child : instanceText(child)).join('')
}

function buttons(root: ReactTestRenderer): ReactTestInstance[] {
  return root.root.findAll(node => node.type === 'button')
}

beforeEach(() => {
  officialSideChatGuide.reset()
  officialSideChat.reset()
})

describe('InstallGuideEntry', () => {
  it('renders the localized callout and opens the shared guide dialog on click', async () => {
    const props = {
      kind: 'monozx.sidechat-install-guide',
      title: 'Side chat setup guide',
      description: 'Fix the official plugin',
      t: (key: string) => key === 'installGuideEntryAction' ? 'Open guide' : key,
    } as unknown as Parameters<typeof InstallGuideEntry>[0]
    let root: ReactTestRenderer | undefined
    await act(async () => { root = create(<InstallGuideEntry {...props} />) })
    expect(instanceText(root!.root)).toContain('Side chat setup guide')
    expect(instanceText(root!.root)).toContain('Fix the official plugin')
    expect(instanceText(root!.root)).toContain('Open guide')
    await act(async () => { buttons(root!)[0]!.props.onClick() })
    expect(officialSideChatGuide.getSnapshot()).toBe(true)
    await act(async () => { root!.unmount() })
  })
})

describe('OfficialSideChatPanel', () => {
  it('shows the running state and version, and opens the shared guide from the Plugins page', async () => {
    const listBundles = vi.fn(async () => ({ ok: true as const, value: [{
      name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: OFFICIAL_VERSION,
      installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
    }] }))
    const ctx = {
      get: (name: string) => name === 'remote.pluginManager'
        ? { listBundles }
        : name === 'remote.sidechat' ? {} : undefined,
      remote: { $on: () => () => {} },
      on: () => () => {},
      logger: { warn: vi.fn() },
    } as unknown as ClientContext
    const props = { view: 'config', ctx, t: (key: string) => key } as unknown as Parameters<typeof OfficialSideChatPanel>[0]
    let root: ReactTestRenderer | undefined
    await act(async () => { root = create(<OfficialSideChatPanel {...props} />) })
    await act(async () => { await Promise.resolve(); await Promise.resolve() })

    const rendered = instanceText(root!.root)
    expect(rendered.indexOf('compatPanelTitle')).toBeLessThan(rendered.indexOf('officialPanelTitle'))
    expect(rendered).toContain('officialStatusRunning')
    expect(instanceText(root!.root)).toContain(OFFICIAL_VERSION)
    const openGuide = buttons(root!).find(button => instanceText(button) === 'installGuideOpen')
    expect(openGuide).toBeDefined()
    await act(async () => { openGuide!.props.onClick() })
    expect(officialSideChatGuide.getSnapshot()).toBe(true)
    await act(async () => { root!.unmount() })
  })
})
