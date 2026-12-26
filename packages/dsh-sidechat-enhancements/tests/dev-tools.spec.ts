/** Development-only console helpers for the unsupported-DSH warning. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  SIDECHAT_DEV_TOOLS_GLOBAL,
  installSidechatDevTools,
  isSidechatDevToolsEnabled,
  type SidechatDevTools,
} from '../src/client/notices/dev-tools.ts'
import {
  dismissDshWarning,
  isDshWarningDismissed,
  readDshWarningDismissal,
} from '../src/client/notices/dsh-warning-dismissal.ts'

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

type Carrier = Record<string, SidechatDevTools | undefined>

afterEach(() => {
  delete (globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe('sidechat development tools', () => {
  it('exposes and cleans up the warning dismissal helpers', () => {
    const storage = memoryStorage()
    vi.stubGlobal('localStorage', storage)
    const identity = { dshVersion: '0.4.0-alpha.1', pluginVersion: '0.3.1' }
    dismissDshWarning(identity, 1234)

    const dispose = installSidechatDevTools()
    const tools = (globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]
    expect(isSidechatDevToolsEnabled()).toBe(true)
    expect(tools?.getWarningDismissal()).toEqual({ schema: 1, ...identity, dismissedAt: 1234 })

    tools?.clearWarningDismissal()
    expect(readDshWarningDismissal()).toBeUndefined()
    expect(isDshWarningDismissed(identity)).toBe(false)

    dispose()
    expect((globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]).toBeUndefined()
  })

  it('restores an earlier helper owner when a newer mount is disposed first', () => {
    const firstDispose = installSidechatDevTools()
    const first = (globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]
    const secondDispose = installSidechatDevTools()
    const second = (globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]
    expect(second).not.toBe(first)

    secondDispose()
    expect((globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]).toBe(first)
    firstDispose()
    expect((globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]).toBeUndefined()
  })

  it('is disabled in production builds', () => {
    vi.stubEnv('NODE_ENV', 'production')

    const dispose = installSidechatDevTools()

    expect(isSidechatDevToolsEnabled()).toBe(false)
    expect((globalThis as unknown as Carrier)[SIDECHAT_DEV_TOOLS_GLOBAL]).toBeUndefined()
    expect(() => { dispose() }).not.toThrow()
  })
})
