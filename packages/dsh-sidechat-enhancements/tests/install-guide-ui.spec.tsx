/** User-visible guide behavior, exercised through the actual React components. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer'
import { OfficialSideChatGuide } from '../src/client/install-guide/Guide.tsx'
import { officialSideChatGuide } from '../src/client/install-guide/guide-state.ts'
import { officialSideChat, OFFICIAL_PACKAGE, OFFICIAL_VERSION } from '../src/client/install-guide/state.ts'
import { noticeCenter } from '../src/client/notices/center.ts'
import type { ClientContext } from '../src/client/context.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface Bundle { name: string; installed: boolean; enabled: boolean; version?: string; installTarget?: { spec: string; version: string } }

const RUNNING: Bundle = {
  name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: OFFICIAL_VERSION,
  installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
}

function guideFixture(bundle: Bundle, active = bundle.enabled) {
  const listBundles = vi.fn(async () => ({ ok: true as const, value: [bundle] }))
  const navigation = { openBundle: vi.fn() }
  const ctx = {
    get: (name: string) => name === 'remote.pluginManager'
      ? { listBundles }
      : name === 'remote.sidechat'
        ? (active ? {} : undefined)
        : name === 'pluginNavigation'
          ? navigation
          : undefined,
    remote: { $on: () => () => {} },
    on: () => () => {},
    logger: { warn: vi.fn() },
  } as unknown as ClientContext
  return { ctx, listBundles }
}

function text(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node
  return node.children.map(child => text(child)).join('')
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  })
}

async function renderGuide(ctx: ClientContext): Promise<ReactTestRenderer> {
  let root: ReactTestRenderer | undefined
  await act(async () => { root = create(<OfficialSideChatGuide ctx={ctx} t={(key: string) => key} />) })
  await flush()
  return root as ReactTestRenderer
}

function buttons(root: ReactTestRenderer): ReactTestInstance[] {
  return root.root.findAll(node => node.type === 'button')
}

beforeEach(() => {
  officialSideChatGuide.reset()
  officialSideChatGuide.open()
  officialSideChat.reset()
  noticeCenter.clear()
})

afterEach(async () => {
  officialSideChatGuide.reset()
  officialSideChat.reset()
  noticeCenter.clear()
})

describe('OfficialSideChatGuide', () => {
  it('shows only Done when the official plugin is running and meets the minimum', async () => {
    const { ctx } = guideFixture(RUNNING)
    const root = await renderGuide(ctx)
    const body = text(root.root)
    expect(body).toContain('installGuideReadyTitle')
    expect(body).toContain('installGuideDone')
    expect(buttons(root).map(button => text(button))).not.toContain('officialActionRefresh')
    await act(async () => { root.unmount() })
  })

  it('treats a newer installed plugin as ready even when the catalog target is older', async () => {
    const newer: Bundle = {
      name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.4.0-alpha.1',
      installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
    }
    const { ctx } = guideFixture(newer)
    const root = await renderGuide(ctx)
    const body = text(root.root)
    expect(body).toContain('installGuideReadyTitle')
    expect(body).toContain('officialMinimumVersion')
    expect(body).not.toContain('installGuideUpdateTitle')
    expect(body).not.toContain('officialActionUpdate')
    const labels = buttons(root).map(button => text(button))
    expect(labels).toContain('installGuideDone')
    expect(labels).not.toContain('officialActionUpdate')
    expect(labels).not.toContain('officialActionRefresh')
    await act(async () => { root.unmount() })
  })

  it('offers enable instead of update for a newer disabled plugin when the target is below the minimum', async () => {
    const newerDisabled: Bundle = {
      name: OFFICIAL_PACKAGE, installed: true, enabled: false, version: '0.4.0-alpha.1',
      installTarget: { spec: OFFICIAL_PACKAGE, version: '0.2.3-alpha.4' },
    }
    const { ctx } = guideFixture(newerDisabled, false)
    const root = await renderGuide(ctx)
    const body = text(root.root)
    expect(body).toContain('installGuideEnableTitle')
    expect(body).not.toContain('officialStatusTargetBelowMinimum')
    const enable = buttons(root).find(button => text(button) === 'officialActionEnable')
    expect(enable?.props.disabled).toBe(false)
    expect(root.root.findByType('details').props.open).toBe(false)
    await act(async () => { root.unmount() })
  })

  it('allows Check again while activation is pending and reports that the check ran', async () => {
    const fixture = guideFixture(RUNNING, false)
    const root = await renderGuide(fixture.ctx)
    const check = buttons(root).find(button => text(button) === 'officialActionRefresh')
    expect(check?.props.disabled).toBe(false)
    expect(text(root.root)).toContain('installGuideActivateTitle')

    await act(async () => { check?.props.onClick() })
    await flush()

    expect(fixture.listBundles).toHaveBeenCalledTimes(2)
    expect(text(root.root)).toContain('officialCheckedSuccess')
    await act(async () => { root.unmount() })
  })

  it('does not report Ready when the catalog target is below the supported minimum', async () => {
    const unsupported = {
      name: OFFICIAL_PACKAGE, installed: true, enabled: true, version: '0.2.3-alpha.4',
      installTarget: { spec: OFFICIAL_PACKAGE, version: '0.2.3-alpha.4' },
    }
    const { ctx } = guideFixture(unsupported)
    const root = await renderGuide(ctx)
    const body = text(root.root)
    expect(body).not.toContain('installGuideReadyTitle')
    expect(body).toContain('installGuideUpdateTitle')
    expect(body).toContain('officialStatusTargetBelowMinimum')
    expect(root.root.findByType('details').props.open).toBe(true)
    await act(async () => { root.unmount() })
  })

  it('disables the install action for an unsupported target and exposes manual fallback details', async () => {
    const unsupported = {
      name: OFFICIAL_PACKAGE, installed: false, enabled: false,
      installTarget: { spec: OFFICIAL_PACKAGE, version: '0.2.3-alpha.4' },
    }
    const { ctx } = guideFixture(unsupported, false)
    const root = await renderGuide(ctx)
    const action = buttons(root).find(button => text(button) === 'officialStatusTargetBelowMinimum')
    expect(action?.props.disabled).toBe(true)
    expect(root.root.findByType('details').props.open).toBe(true)
    await act(async () => { root.unmount() })
  })

  it('shows a plugin-manager list error once and disables the guide action', async () => {
    const listBundles = vi.fn(async () => ({
      ok: false as const,
      error: { code: 'list-failed', message: 'catalog unavailable' },
    }))
    const ctx = {
      get: (name: string) => name === 'remote.pluginManager'
        ? { listBundles }
        : name === 'remote.sidechat' ? {} : undefined,
      remote: { $on: () => () => {} },
      on: () => () => {},
      logger: { warn: vi.fn() },
    } as unknown as ClientContext
    const root = await renderGuide(ctx)
    const alerts = root.root.findAll(node => node.props.role === 'alert')
    expect(alerts).toHaveLength(1)
    expect(text(alerts[0]!)).toContain('catalog unavailable')
    const action = buttons(root).find(button => text(button) === 'officialManagerUnavailable')
    expect(action?.props.disabled).toBe(true)
    await act(async () => { root.unmount() })
  })

  it('keeps manual details closed while a normal installation is supported', async () => {
    const missing = {
      name: OFFICIAL_PACKAGE, installed: false, enabled: false,
      installTarget: { spec: OFFICIAL_PACKAGE, version: OFFICIAL_VERSION },
    }
    const { ctx } = guideFixture(missing, false)
    const root = await renderGuide(ctx)
    expect(root.root.findByType('details').props.open).toBe(false)
    const check = buttons(root).find(button => text(button) === 'officialActionRefresh')
    expect(check?.props.disabled).toBe(true)
    await act(async () => { root.unmount() })
  })
})
