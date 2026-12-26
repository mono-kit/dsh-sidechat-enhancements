/** Plugins-page section for DSH compatibility and compatible-release updates. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestRenderer } from 'react-test-renderer'
import type { ClientContext } from '../src/client/context.ts'
import { CompatibilityUpdatePanel } from '../src/client/install-guide/CompatibilityUpdatePanel.tsx'
import { compatStatus } from '../src/client/compat-status.ts'
import { clearUpdateReceipt } from '../src/client/notices/update-receipt.ts'
import { SELF_PACKAGE, SELF_VERSION } from '../src/client/notices/updater.ts'

const { checkSelfUpdateMock, installSelfUpdateMock } = vi.hoisted(() => ({
  checkSelfUpdateMock: vi.fn(),
  installSelfUpdateMock: vi.fn(),
}))
vi.mock('@monozx/dsh-release', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@monozx/dsh-release')>()
  return {
    ...actual,
    checkSelfUpdate: checkSelfUpdateMock,
    installSelfUpdate: installSelfUpdateMock,
  }
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const CANDIDATE = { version: '0.4.1', registry: 'https://registry.npmjs.org/' }
const TEMPLATES: Record<string, string> = {
  compatBaseline: 'Baseline: {baseline}',
  compatUpdateAvailable: 'Latest compatible release: {version}',
  compatUpdateInstall: 'Update to {version}',
  compatUpdateInstalling: 'Updating to {version}…',
  compatUpdateInstalled: 'Updated to {version}',
  compatUpdateRestart: 'Updated to {version}; restart DSH',
}
function t(key: string): string { return TEMPLATES[key] ?? key }
function text(node: { children?: readonly unknown[] } | string): string {
  if (typeof node === 'string') return node
  return (node.children ?? []).map(child => typeof child === 'string' ? child : text(child as { children?: readonly unknown[] })).join('')
}

function contextWithDshVersion(version: string | undefined = '0.4.0-alpha.1'): ClientContext {
  return {
    get: (name: string) => name === 'modules' && version !== undefined
      ? { manifest: { release: { version } } }
      : undefined,
  } as unknown as ClientContext
}

async function renderPanel(ctx = contextWithDshVersion()): Promise<ReactTestRenderer> {
  let root: ReactTestRenderer | undefined
  await act(async () => { root = create(<CompatibilityUpdatePanel ctx={ctx} t={t} />) })
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
  return root as ReactTestRenderer
}

beforeEach(() => {
  compatStatus.reset()
  checkSelfUpdateMock.mockReset()
  installSelfUpdateMock.mockReset()
  clearUpdateReceipt()
})
afterEach(() => { clearUpdateReceipt() })

describe('CompatibilityUpdatePanel', () => {
  it('shows DSH compatibility and offers the newest compatible release for update', async () => {
    checkSelfUpdateMock.mockResolvedValue({ status: 'available', installed: SELF_VERSION, candidate: CANDIDATE })
    installSelfUpdateMock.mockResolvedValue({ ok: true, restartRequired: false })
    const ctx = contextWithDshVersion()
    const root = await renderPanel(ctx)
    let body = text(root.root)
    expect(body).toContain('compatPanelTitle')
    expect(body).toContain('0.4.0-alpha.1')
    expect(body).toContain('^0.3.0-rc.2')
    expect(body).toContain('Baseline: 0.3.0-rc.2')
    expect(body).toContain('compatUnsupportedNoIssues')
    expect(body).toContain('Latest compatible release: 0.4.1')
    expect(checkSelfUpdateMock).toHaveBeenCalledExactlyOnceWith(
      ctx,
      '0.4.0-alpha.1',
      { packageName: SELF_PACKAGE, installedVersion: SELF_VERSION },
    )

    const update = root.root.findAll(node => node.type === 'button')
      .find(button => text(button) === 'Update to 0.4.1')
    expect(update).toBeDefined()
    await act(async () => { await update?.props.onClick() })
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    expect(installSelfUpdateMock).toHaveBeenCalledExactlyOnceWith(
      ctx,
      { packageName: SELF_PACKAGE, installedVersion: SELF_VERSION },
      CANDIDATE,
    )
    body = text(root.root)
    expect(body).toContain('Updated to 0.4.1')
    await act(async () => { root.unmount() })
  })

  it('lists unavailable features and reports when no newer compatible release exists', async () => {
    compatStatus.update('activity', { phase: 'disabled', requires: [], missing: [], reason: 'mark missing' })
    checkSelfUpdateMock.mockResolvedValue({ status: 'none' })
    const root = await renderPanel()
    const body = text(root.root)
    expect(body).toContain('compatUnsupportedWithIssues')
    expect(body).toContain('featureActivity — phaseDisabled (mark missing)')
    expect(body).toContain('compatUpdateNone')
    await act(async () => { root.unmount() })
  })

  it('shows an update error and keeps a retry action for the candidate', async () => {
    checkSelfUpdateMock.mockResolvedValue({ status: 'available', installed: SELF_VERSION, candidate: CANDIDATE })
    installSelfUpdateMock.mockResolvedValue({ ok: false, restartRequired: false, error: 'registry rejected' })
    const root = await renderPanel()
    const update = root.root.findAll(node => node.type === 'button')
      .find(button => text(button) === 'Update to 0.4.1')
    await act(async () => { await update?.props.onClick() })
    await act(async () => { await Promise.resolve(); await Promise.resolve() })
    const body = text(root.root)
    expect(body).toContain('compatUpdateFailed')
    expect(body).toContain('registry rejected')
    const retry = root.root.findAll(node => node.type === 'button')
      .find(button => text(button) === 'Update to 0.4.1')
    expect(retry).toBeDefined()
    await act(async () => { root.unmount() })
  })
})
