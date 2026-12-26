/** The closed-sidechat add-menu rows reflect the documented filtering, ordering and status states. */
import { describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestInstance } from 'react-test-renderer'
import { MenuItemButton } from '@deepseek-ai/dsh-client-ui-primitives/client'
import { SideChatAddTabMenu, sideChatIconState, type SideChatAddMenuProps } from '../src/client/sidechat/add-tab-menu.tsx'
import type { ClientContext } from '../src/client/context.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

interface Fixture {
  readonly props: SideChatAddMenuProps
  readonly dismiss: ReturnType<typeof vi.fn>
  readonly openResourceIn: ReturnType<typeof vi.fn>
  readonly contextMenus: {
    readonly resolve: ReturnType<typeof vi.fn>
  }
  readonly selectAction: ReturnType<typeof vi.fn>
  readonly disposeResolution: ReturnType<typeof vi.fn>
  readonly renameRemote: ReturnType<typeof vi.fn>
}

function instanceText(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node
  return node.children.map(child => typeof child === 'string' ? child : instanceText(child)).join('')
}

function fixture(): Fixture {
  const dismiss = vi.fn()
  const openResourceIn = vi.fn()
  const selectAction = vi.fn()
  const disposeResolution = vi.fn()
  const renameRemote = vi.fn(async ({ title }: { sessionId: string; title: string }) => ({
    ok: true, value: { title, seq: 1 },
  }))
  const contextMenus = {
    resolve: vi.fn(() => ({
      ready: Promise.resolve(),
      source: { getSnapshot: () => [
        { id: 'sidechat.rename/rename' },
        { id: 'sidechat.archive/archive' },
      ] },
      select: selectAction,
      dispose: disposeResolution,
    })),
  }
  const sessions = {
    projectionsBySession: { main: { values: { sideConversations: ['a', 'b', 'c', 'd', 'missing'] } } },
    byId: {
      a: { title: 'alpha stored title', displayTitle: 'alpha', updatedAt: 10, running: true },
      b: { title: 'beta stored title', displayTitle: 'beta', updatedAt: 20, running: true },
      c: { title: 'gamma stored title', displayTitle: 'gamma', updatedAt: 30, running: false },
      d: { title: 'delta stored title', displayTitle: 'delta', updatedAt: 40, running: false },
    },
  }
  const openTabs = [
    {
      sessionId: 'main', tabId: 'tab-b', kind: 'sidechat',
      contentId: 'dsh-resource://sidechat/session/b',
    },
    {
      sessionId: 'other', tabId: 'tab-c', kind: 'sidechat',
      contentId: 'dsh-resource://sidechat/session/c',
    },
  ]
  const sidebar = { openTabs: { getSnapshot: () => openTabs, subscribe: () => () => {} }, openResourceIn }
  const ctx = {
    sidebarRight: sidebar, contextMenus, remote: { session: { rename: renameRemote } },
  } as unknown as ClientContext
  const props = {
    ctx, sessionId: 'main', dismiss, t: (key: string) => key,
    useSessions: (select: (value: typeof sessions) => unknown) => select(sessions),
    useWorkspaces: (select: (value: { archivedSessionIds: readonly string[] }) => unknown) =>
      select({ archivedSessionIds: ['d'] }),
    useSessionStatus: (select: (value: Map<string, unknown>) => unknown) =>
      select(new Map<string, unknown>([
        ['a', { pendingInteraction: undefined, running: true }],
        ['c', { pendingInteraction: { kind: 'plan-review' }, running: false }],
      ])),
  } as unknown as SideChatAddMenuProps
  return { props, dismiss, openResourceIn, contextMenus, selectAction, disposeResolution, renameRemote }
}

describe('SideChatAddTabMenu', () => {
  it('lists only closed, unarchived sidechat children of the current main session, newest first', async () => {
    const { props } = fixture()
    let root: ReturnType<typeof create> | undefined
    await act(async () => { root = create(<SideChatAddTabMenu {...props} />) })
    const rows = root!.root.findAllByType(MenuItemButton)
    expect(rows.map(row => instanceText(row))).toEqual(['gamma', 'alpha'])
    await act(async () => { root!.unmount() })
  })

  it('reopens the selected child in the current session and dismisses the menu', async () => {
    const { props, dismiss, openResourceIn } = fixture()
    let root: ReturnType<typeof create> | undefined
    await act(async () => { root = create(<SideChatAddTabMenu {...props} />) })
    const rows = root!.root.findAllByType(MenuItemButton)
    await act(async () => { rows[0]?.props.onSelect() })
    expect(dismiss).toHaveBeenCalledOnce()
    expect(openResourceIn).toHaveBeenCalledWith(
      'main', 'dsh-resource://sidechat/session/c', { kind: 'sidechat' },
    )
    await act(async () => { root!.unmount() })
  })

  it('renders no rows when every child is open, archived, or has no summary', async () => {
    const { props } = fixture()
    const crowded = {
      ...props,
      useSessions: (select: (value: unknown) => unknown) => select({
        projectionsBySession: { main: { values: { sideConversations: ['b', 'd', 'missing'] } } },
        byId: { b: { displayTitle: 'beta', updatedAt: 1, running: false }, d: { displayTitle: 'delta', updatedAt: 2, running: false } },
      }),
    } as unknown as SideChatAddMenuProps
    let root: ReturnType<typeof create> | undefined
    await act(async () => { root = create(<SideChatAddTabMenu {...crowded} />) })
    expect(root!.toJSON()).toBeNull()
    await act(async () => { root!.unmount() })
  })
})

describe('row actions', () => {
  async function render(props: SideChatAddMenuProps) {
    let root: ReturnType<typeof create> | undefined
    await act(async () => { root = create(<SideChatAddTabMenu {...props} />) })
    return root!
  }

  function actionButton(root: ReturnType<typeof create>, label: string): ReactTestInstance {
    const button = root.root.findAll(node => node.type === 'button' && node.props['aria-label'] === label)[0]
    if (button === undefined) throw new Error(`missing button ${label}`)
    return button
  }

  it('archives through the official action and keeps the menu open', async () => {
    const h = fixture()
    const root = await render(h.props)
    const stopPropagation = vi.fn()
    expect(actionButton(root, 'archiveSideChat: gamma').props.title).toBe('archiveSideChat')
    expect(actionButton(root, 'renameSideChat: gamma').props.title).toBe('renameSideChat')
    await act(async () => {
      actionButton(root, 'archiveSideChat: gamma').props.onClick({ stopPropagation })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(stopPropagation).toHaveBeenCalledOnce()
    expect(h.dismiss).not.toHaveBeenCalled()
    expect(h.contextMenus.resolve).toHaveBeenCalledWith({
      kind: 'sidechat',
      value: { sessionId: 'c', title: 'gamma stored title', displayTitle: 'gamma' },
    })
    expect(h.selectAction).toHaveBeenCalledExactlyOnceWith('sidechat.archive/archive')
    expect(h.renameRemote).not.toHaveBeenCalled()
    expect(h.openResourceIn).not.toHaveBeenCalled()
    await act(async () => { root.unmount() })
  })

  it('opens an inline editor and saves the trimmed title through the official rename Remote', async () => {
    const h = fixture()
    const root = await render(h.props)
    await act(async () => {
      actionButton(root, 'renameSideChat: gamma').props.onClick({ stopPropagation: vi.fn() })
    })
    expect(h.dismiss).not.toHaveBeenCalled()
    expect(h.renameRemote).not.toHaveBeenCalled()
    expect(h.contextMenus.resolve).not.toHaveBeenCalled()

    const input = root.root.findByType('input')
    expect(input.props.value).toBe('gamma')
    expect(input.props['aria-label']).toBe('renameSideChatField')
    await act(async () => {
      input.props.onChange({ currentTarget: { value: '  newer name  ' } })
    })
    const save = actionButton(root, 'saveSideChatRename')
    expect(save.props.disabled).toBe(false)
    await act(async () => {
      save.props.onClick({ stopPropagation: vi.fn() })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(h.renameRemote).toHaveBeenCalledExactlyOnceWith({ sessionId: 'c', title: 'newer name' })
    expect(root.root.findAllByType('input')).toHaveLength(0)
    expect(h.dismiss).not.toHaveBeenCalled()
    await act(async () => { root.unmount() })
  })

  it('disables saving a blank inline title and cancels without a Remote call', async () => {
    const h = fixture()
    const root = await render(h.props)
    await act(async () => {
      actionButton(root, 'renameSideChat: gamma').props.onClick({ stopPropagation: vi.fn() })
    })
    await act(async () => {
      root.root.findByType('input').props.onChange({ currentTarget: { value: '   ' } })
    })
    expect(actionButton(root, 'saveSideChatRename').props.disabled).toBe(true)
    await act(async () => {
      actionButton(root, 'cancelSideChatRename').props.onClick({ stopPropagation: vi.fn() })
    })
    expect(h.renameRemote).not.toHaveBeenCalled()
    expect(root.root.findAllByType('input')).toHaveLength(0)
    expect(h.dismiss).not.toHaveBeenCalled()
    await act(async () => { root.unmount() })
  })

  it('keeps the inline editor open and shows the error when rename fails', async () => {
    const h = fixture()
    h.renameRemote.mockResolvedValueOnce({ ok: false, error: new Error('Title is invalid') })
    const root = await render(h.props)
    await act(async () => {
      actionButton(root, 'renameSideChat: gamma').props.onClick({ stopPropagation: vi.fn() })
    })
    await act(async () => {
      root.root.findByType('input').props.onChange({ currentTarget: { value: 'new title' } })
      actionButton(root, 'saveSideChatRename').props.onClick({ stopPropagation: vi.fn() })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(root.root.findAllByType('input')).toHaveLength(1)
    expect(instanceText(root.root.findByProps({ role: 'alert' }))).toBe('Title is invalid')
    expect(h.dismiss).not.toHaveBeenCalled()
    await act(async () => { root.unmount() })
  })
})

describe('sideChatIconState', () => {
  it('maps pending, running, unread completion, and idle states for rows', () => {
    for (const kind of ['approval', 'plan-review', 'question']) {
      expect(sideChatIconState({ pendingInteraction: { kind } }, false)).toBe('warning')
    }
    expect(sideChatIconState({ running: true }, false)).toBe('ongoing')
    expect(sideChatIconState(undefined, true)).toBe('ongoing')
    expect(sideChatIconState({ completionUnread: true }, false)).toBe('done')
    expect(sideChatIconState({ completionUnread: true, completionFailed: true }, false)).toBe('error')
    expect(sideChatIconState({ completionUnread: true, completionFailed: true, running: true }, false)).toBe('ongoing')
    expect(sideChatIconState({ completionUnread: false }, false)).toBe('idle')
    expect(sideChatIconState(undefined, false)).toBe('idle')
  })
})
