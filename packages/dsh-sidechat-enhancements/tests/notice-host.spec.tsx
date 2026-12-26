/** The single overlay host renders and operates notices from the shared center. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer'
import { noticeCenter } from '../src/client/notices/center.ts'
import {
  isDshWarningDismissed,
  readDshWarningDismissal,
} from '../src/client/notices/dsh-warning-dismissal.ts'
import { NoticeHost } from '../src/client/notices/NoticeHost.tsx'
import { SELF_PACKAGE, SELF_VERSION } from '../src/client/notices/updater.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function memoryStorage(): Storage {
  const values = new Map<string, string>()
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value) },
    removeItem: (key: string) => { values.delete(key) },
    clear: () => { values.clear() },
    key: (index: number) => [...values.keys()][index] ?? null,
    get length() { return values.size },
  }
}

let storage: Storage

function text(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node
  return node.children.map(child => text(child)).join('')
}

async function renderHost(openPlugin?: () => void): Promise<ReactTestRenderer> {
  let root: ReactTestRenderer | undefined
  await act(async () => { root = create(<NoticeHost t={(key: string) => key} openPlugin={openPlugin} />) })
  return root as ReactTestRenderer
}

beforeEach(() => {
  storage = memoryStorage()
  vi.stubGlobal('localStorage', storage)
  noticeCenter.clear()
})
afterEach(() => {
  noticeCenter.clear()
  vi.unstubAllGlobals()
})

describe('NoticeHost', () => {
  it('renders the center order and dismisses only a dismissible notice', async () => {
    noticeCenter.upsert({ id: 'warning', message: 'Warning', tone: 'warning', priority: 50 })
    noticeCenter.notify({ id: 'feedback', message: 'Feedback', tone: 'success', priority: 100, ttlMs: 0 })
    const root = await renderHost()

    const body = text(root.root)
    expect(body.indexOf('Feedback')).toBeLessThan(body.indexOf('Warning'))
    const dismiss = root.root.findAll(node => node.type === 'button').find(button => text(button) === 'dismiss')
    expect(dismiss).toBeDefined()
    await act(async () => { dismiss?.props.onClick() })
    expect(text(root.root)).not.toContain('Warning')
    expect(text(root.root)).toContain('Feedback')
    expect(readDshWarningDismissal(storage)).toBeUndefined()
    await act(async () => { root.unmount() })
  })

  it('persists dismissal of the unsupported-DSH warning for these versions', async () => {
    noticeCenter.upsert({
      id: 'dsh-version:0.4.0-alpha.1',
      message: 'Unsupported DSH',
      tone: 'warning',
      priority: 60,
    })
    const root = await renderHost()

    const dismiss = root.root.findAll(node => node.type === 'button').find(button => text(button) === 'dismiss')
    await act(async () => { dismiss?.props.onClick() })

    expect(text(root.root)).not.toContain('Unsupported DSH')
    expect(readDshWarningDismissal(storage)).toEqual({
      schema: 1,
      dshVersion: '0.4.0-alpha.1',
      pluginVersion: SELF_VERSION,
      dismissedAt: expect.any(Number),
    })
    expect(isDshWarningDismissed({ dshVersion: '0.4.0-alpha.1', pluginVersion: SELF_VERSION }, storage)).toBe(true)
    await act(async () => { root.unmount() })
  })

  it('invokes an inline action without dismissing unrelated notices', async () => {
    const onClick = vi.fn()
    noticeCenter.notify({
      id: 'feedback',
      message: 'Feedback',
      action: { label: 'Open', onClick },
      ttlMs: 0,
    })
    const root = await renderHost()
    const button = root.root.findAll(node => node.type === 'button').find(item => text(item) === 'Open')
    await act(async () => { button?.props.onClick() })
    expect(onClick).toHaveBeenCalledOnce()
    expect(text(root.root)).toContain('Feedback')
    await act(async () => { root.unmount() })
  })

  it('renders notice detail as visible text instead of only a tooltip', async () => {
    noticeCenter.upsert({
      id: 'compat:activity',
      message: 'Some side-chat enhancements are unavailable in this DSH version.',
      title: 'Session activity — Disabled (missing: mark)\nPlugin install guide — Disabled (missing: slots)',
      tone: 'warning',
      priority: 50,
    })
    const root = await renderHost()
    const body = text(root.root)
    expect(body).toContain('Some side-chat enhancements are unavailable in this DSH version.')
    expect(body).toContain('Session activity — Disabled (missing: mark)')
    expect(body).toContain('Plugin install guide — Disabled (missing: slots)')
    expect(body.indexOf(SELF_PACKAGE)).toBeLessThan(body.indexOf('Session activity — Disabled'))
    expect(body.indexOf('Session activity — Disabled')).toBeLessThan(
      body.indexOf('Some side-chat enhancements are unavailable in this DSH version.'),
    )
    const detail = root.root.findAll(node => node.props.className?.includes?.('noticeDetail'))
    expect(detail).toHaveLength(1)
    await act(async () => { root.unmount() })
  })

  it('shows the bundle name as a distinct mention-style badge on its warnings', async () => {
    noticeCenter.upsert({
      id: 'dsh-version:0.4.0-alpha.1',
      message: 'Unsupported DSH',
      tone: 'warning',
      priority: 60,
    })
    noticeCenter.upsert({
      id: 'compat:activity',
      message: 'Unavailable feature',
      tone: 'warning',
      priority: 50,
    })
    noticeCenter.notify({
      id: 'sidechat.install-feedback',
      message: 'Official Side chat plugin missing',
      ttlMs: 0,
    })
    const root = await renderHost()

    const badges = root.root.findAll(node => node.props.className?.includes?.('noticePlugin'))
    expect(badges).toHaveLength(2)
    for (const badge of badges) expect(text(badge)).toBe(SELF_PACKAGE)
    expect(text(root.root)).toContain('Official Side chat plugin missing')
    await act(async () => { root.unmount() })
  })

  it('opens this bundle on the Plugins page when its badge is clicked', async () => {
    const openPlugin = vi.fn()
    noticeCenter.upsert({
      id: 'dsh-version:0.4.0-alpha.1',
      message: 'Unsupported DSH',
      tone: 'warning',
      priority: 60,
    })
    const root = await renderHost(openPlugin)
    const badge = root.root.find(node => node.type === 'button' && text(node) === SELF_PACKAGE)
    await act(async () => { badge.props.onClick() })
    expect(openPlugin).toHaveBeenCalledOnce()
    expect(noticeCenter.getSnapshot()).toEqual([])
    await act(async () => { root.unmount() })
  })
})
