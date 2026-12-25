/** Runtime migration of the official sidechat shortcut from its broken Web default. */
import { describe, expect, it, vi } from 'vitest'
import { installSidechatShortcutSetting } from '../src/client/sidechat-shortcut-setting.ts'
import type { ClientContext } from '../src/client/context.ts'

interface Binding { code: string; modifiers: string[] }
interface Row { id: string; binding: Binding | null; modified: boolean; issue: string | null; conflicts: string[] }

const DEFAULT_ROW: Row = {
  id: 'sidechat.new',
  binding: { code: 'KeyS', modifiers: ['alt', 'meta'] },
  modified: false,
  issue: null,
  conflicts: [],
}

function harness(row: Row = { ...DEFAULT_ROW }, platform: 'macos' | 'windows' = 'macos', status = 'ready') {
  let catalog = [row]
  let config = { status, revision: 'rev-1' }
  const catalogListeners = new Set<() => void>()
  const configListeners = new Set<() => void>()
  const cleanups: (() => void)[] = []
  const emitCatalog = (): void => { for (const listener of catalogListeners) listener() }
  const emitConfig = (): void => { for (const listener of configListeners) listener() }

  const edit = vi.fn(async (request: { type: string; id: string; binding: Binding }, revision: string) => {
    catalog = [{
      ...row,
      binding: { code: request.binding.code, modifiers: ['shift', 'meta'] },
      modified: true,
    }]
    config = { status: 'ready', revision: `${revision}-next` }
    emitCatalog()
    emitConfig()
    return { status: 'saved', snapshot: config }
  })
  const describeBinding = vi.fn((binding: Binding) => ({
    binding: { code: binding.code, modifiers: ['shift', 'meta'] },
    keys: ['⇧', '⌘', ';'],
    issue: null,
    conflicts: [] as string[],
  }))

  const ctx = {
    shortcuts: {
      runtime: 'web',
      platform,
      catalog: {
        getSnapshot: () => catalog,
        subscribe: (listener: () => void) => { catalogListeners.add(listener); return () => { catalogListeners.delete(listener) } },
      },
      config: {
        getSnapshot: () => config,
        subscribe: (listener: () => void) => { configListeners.add(listener); return () => { configListeners.delete(listener) } },
      },
      describeBinding,
      edit,
    },
    logger: { warn: vi.fn() },
    effect: (callback: () => (() => void) | void) => {
      const cleanup = callback()
      if (typeof cleanup === 'function') cleanups.push(cleanup)
    },
  } as unknown as ClientContext

  return {
    ctx,
    edit,
    describeBinding,
    cleanup: () => { for (const dispose of cleanups.splice(0)) dispose() },
    setCatalog: (next: Row[]) => { catalog = next; emitCatalog() },
    setConfig: (next: typeof config) => { config = next; emitConfig() },
    emitCatalog,
    emitConfig,
  }
}

describe('official sidechat shortcut migration', () => {
  it('sets the unmodified broken default to Command+Shift+; exactly once', async () => {
    const h = harness()
    installSidechatShortcutSetting(h.ctx)
    await vi.waitFor(() => { expect(h.edit).toHaveBeenCalledOnce() })
    expect(h.edit).toHaveBeenCalledWith({
      type: 'set',
      id: 'sidechat.new',
      binding: { code: 'Semicolon', modifiers: ['primary', 'shift'] },
    }, 'rev-1')
  })

  it('waits for the shortcut configuration to become ready', async () => {
    const h = harness(DEFAULT_ROW, 'macos', 'loading')
    installSidechatShortcutSetting(h.ctx)
    expect(h.edit).not.toHaveBeenCalled()
    h.setConfig({ status: 'ready', revision: 'rev-1' })
    await vi.waitFor(() => { expect(h.edit).toHaveBeenCalledOnce() })
  })

  it('does not overwrite a user-selected sidechat binding', () => {
    const h = harness({ ...DEFAULT_ROW, binding: { code: 'KeyK', modifiers: ['meta'] }, modified: true })
    installSidechatShortcutSetting(h.ctx)
    expect(h.edit).not.toHaveBeenCalled()
  })

  it('does nothing when the sidechat binding is already Command+Shift+;', () => {
    const h = harness({ ...DEFAULT_ROW, binding: { code: 'Semicolon', modifiers: ['shift', 'meta'] } })
    installSidechatShortcutSetting(h.ctx)
    expect(h.edit).not.toHaveBeenCalled()
  })

  it('does not edit when the replacement would conflict with another command', () => {
    const h = harness()
    h.describeBinding.mockReturnValueOnce({
      binding: { code: 'Semicolon', modifiers: ['shift', 'meta'] },
      keys: ['⇧', '⌘', ';'], issue: null, conflicts: ['other.command'],
    })
    installSidechatShortcutSetting(h.ctx)
    expect(h.edit).not.toHaveBeenCalled()
  })

  it('is scoped to Web macOS', () => {
    const h = harness(DEFAULT_ROW, 'windows')
    installSidechatShortcutSetting(h.ctx)
    expect(h.edit).not.toHaveBeenCalled()
  })

  it('retries once with the newer revision after a stale save result', async () => {
    const h = harness()
    h.edit.mockImplementationOnce(async () => {
      h.setConfig({ status: 'ready', revision: 'rev-2' })
      return { status: 'stale', snapshot: { status: 'ready', revision: 'rev-2' } }
    })
    installSidechatShortcutSetting(h.ctx)
    await vi.waitFor(() => { expect(h.edit).toHaveBeenCalledTimes(2) })
    expect(h.edit.mock.calls[0]?.[1]).toBe('rev-1')
    expect(h.edit.mock.calls[1]?.[1]).toBe('rev-2')
  })

  it('reapplies after the user resets the override to the broken default', async () => {
    const h = harness({ ...DEFAULT_ROW, binding: { code: 'KeyK', modifiers: ['meta'] }, modified: true })
    installSidechatShortcutSetting(h.ctx)
    expect(h.edit).not.toHaveBeenCalled()
    h.setCatalog([{ ...DEFAULT_ROW }])
    await vi.waitFor(() => { expect(h.edit).toHaveBeenCalledOnce() })
  })

  it('stops reacting after its effect is disposed', () => {
    const h = harness(DEFAULT_ROW, 'macos', 'loading')
    installSidechatShortcutSetting(h.ctx)
    h.cleanup()
    h.setConfig({ status: 'ready', revision: 'rev-1' })
    expect(h.edit).not.toHaveBeenCalled()
  })
})
