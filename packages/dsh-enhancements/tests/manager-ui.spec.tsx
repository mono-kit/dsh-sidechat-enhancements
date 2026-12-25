/** Manager panel behavior through the real React component and a fake plugin-manager Remote. */
import { describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer'
import type { ClientContext } from '../src/client/context.ts'
import { EnhancementManagerPanel, type ManagerPanelProps } from '../src/client/manager/Panel.tsx'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function text(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node
  return node.children.map(child => text(child)).join('')
}

function fixture(remote: Record<string, unknown> | undefined) {
  const ctx = {
    get: (name: string) => name === 'remote:pluginManager' ? remote : name === 'remote' ? { $on: () => () => {} } : undefined,
    logger: { warn: vi.fn() },
  } as unknown as ClientContext
  return ctx
}

function props(ctx: ClientContext): ManagerPanelProps {
  return {
    subject: { kind: 'bundle', pkg: { name: '@monozx/dsh-enhancements' } },
    ctx,
    t: (key: string) => key,
  } as unknown as ManagerPanelProps
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  })
}

async function mount(ctx: ClientContext): Promise<ReactTestRenderer> {
  let root: ReactTestRenderer | undefined
  await act(async () => { root = create(<EnhancementManagerPanel {...props(ctx)} />) })
  await flush()
  return root as ReactTestRenderer
}

describe('EnhancementManagerPanel', () => {
  it('renders nothing on another bundle page', async () => {
    const ctx = fixture(undefined)
    let root: ReactTestRenderer | undefined
    await act(async () => {
      root = create(<EnhancementManagerPanel {...{ ...props(ctx), subject: { kind: 'bundle', pkg: { name: '@acme/other-plugin' } } } as unknown as ManagerPanelProps} />)
    })
    expect((root as ReactTestRenderer).toJSON()).toBeNull()
  })

  it('shows the sidechat bundle as disabled with its version', async () => {
    const listBundles = vi.fn(async () => ({
      ok: true as const,
      value: [{
        name: '@monozx/dsh-sidechat-enhancements', installed: true, enabled: false, version: '0.4.0', rows: [], overrides: [],
      }],
    }))
    const installBundle = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' } }))
    const root = await mount(fixture({ listBundles, installBundle }))
    const rendered = text(root.root)
    expect(rendered).toContain('@monozx/dsh-sidechat-enhancements')
    expect(rendered).toContain('disabled')
    expect(listBundles).toHaveBeenCalledWith({})
    expect(rendered).toContain('0.4.0')
    expect(root.root.findAllByType('button').some(button => text(button) === 'enable')).toBe(true)
  })

  it('offers install for a missing catalog bundle and calls pluginManager.installBundle', async () => {
    const listBundles = vi.fn(async () => ({ ok: true as const, value: [] }))
    const installBundle = vi.fn(async () => ({ ok: true as const, value: { application: 'applied' } }))
    const root = await mount(fixture({ listBundles, installBundle }))
    expect(text(root.root)).toContain('notInstalled')
    const install = root.root.findAllByType('button').find(button => text(button) === 'install')
    expect(install).toBeDefined()
    await act(async () => { (install as ReactTestInstance).props.onClick() })
    await flush()
    expect(installBundle).toHaveBeenCalledWith('@monozx/dsh-sidechat-enhancements')
  })

  it('shows an unavailable notice when pluginManager is absent', async () => {
    const root = await mount(fixture(undefined))
    expect(text(root.root)).toContain('moduleUnavailable')
  })
})
