/** Direct contract of the reusable popup-menu row list, without sidechat data. */
import { describe, expect, it, vi } from 'vitest'
import { act, create } from 'react-test-renderer'
import { PopupMenuList, type PopupMenuRow } from '../src/client/popup-menu/index.ts'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function button(root: ReturnType<typeof create>, label: string) {
  const result = root.root.findAll(node => node.type === 'button' && node.props['aria-label'] === label)[0]
  if (result === undefined) throw new Error(`missing button ${label}`)
  return result
}

async function render(rows: readonly PopupMenuRow[]) {
  let root: ReturnType<typeof create> | undefined
  await act(async () => { root = create(<PopupMenuList rows={rows} />) })
  return root!
}

async function demoRows() {
  const calls: string[] = []
  const save = vi.fn(async (value: string): Promise<string | void> => { calls.push(`save:${value}`) })
  const rows: PopupMenuRow[] = [{
    id: 'a', label: 'Alpha', icon: null,
    onSelect: () => { calls.push('open:a') },
    actions: [{
      id: 'archive', label: 'Archive: Alpha', tooltip: 'Archive', icon: null,
      onSelect: () => { calls.push('archive:a') },
    }],
    rename: {
      icon: null, label: 'Rename: Alpha', tooltip: 'Rename', fieldLabel: 'Row name', saveLabel: 'Save name',
      cancelLabel: 'Cancel rename', failureMessage: 'Rename failed', initialValue: 'Alpha',
      onSave: save,
    },
  }, {
    id: 'b', label: 'Beta', icon: null, onSelect: () => { calls.push('open:b') }, actions: [],
  }]
  return { rows, calls, save }
}

describe('PopupMenuList', () => {
  it('activates a row and its custom actions with caller-owned labels', async () => {
    const { rows, calls } = await demoRows()
    const root = await render(rows)
    expect(root.root.findAllByProps({ 'data-popup-menu-label': 'Alpha' })[0]?.props.title).toBe('Alpha')
    expect(button(root, 'Archive: Alpha').props.title).toBe('Archive')
    expect(button(root, 'Rename: Alpha').props.title).toBe('Rename')
    await act(async () => { root.root.findAllByProps({ 'aria-label': 'Archive: Alpha' })[0].props.onClick({ stopPropagation: vi.fn() }) })
    expect(calls).toEqual(['archive:a'])
    await act(async () => { root.root.findAll(node => node.props.onSelect !== undefined)[0].props.onSelect() })
    expect(calls).toEqual(['archive:a', 'open:a'])
    await act(async () => { root.unmount() })
  })

  it('turns a row into an inline editor, uses caller labels, and saves the trimmed value', async () => {
    const { rows, calls, save } = await demoRows()
    const root = await render(rows)
    await act(async () => { button(root, 'Rename: Alpha').props.onClick({ stopPropagation: vi.fn() }) })
    const input = root.root.findByType('input')
    expect(input.props.value).toBe('Alpha')
    expect(input.props['aria-label']).toBe('Row name')
    expect(button(root, 'Save name').props.title).toBe('Save name')
    expect(button(root, 'Cancel rename').props.title).toBe('Cancel rename')
    await act(async () => { input.props.onChange({ currentTarget: { value: '  New name  ' } }) })
    await act(async () => {
      button(root, 'Save name').props.onClick({ stopPropagation: vi.fn() })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(save).toHaveBeenCalledExactlyOnceWith('New name')
    expect(calls).toEqual(['save:New name'])
    expect(root.root.findAllByType('input')).toHaveLength(0)
    // The caller has not refreshed its rows yet; the submitted title is shown
    // optimistically instead of flashing the old label.
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'New name')).not.toHaveLength(0)
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'New name')[0]?.props.title).toBe('New name')
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Alpha')).toHaveLength(0)
    await act(async () => { root.unmount() })
  })

  it('closes the editor immediately on confirm, before the save promise settles', async () => {
    const { rows, calls, save } = await demoRows()
    let settle: (() => void) | undefined
    save.mockImplementationOnce(() => new Promise<void>((resolve) => { settle = resolve }))
    const root = await render(rows)
    await act(async () => { button(root, 'Rename: Alpha').props.onClick({ stopPropagation: vi.fn() }) })
    await act(async () => { root.root.findByType('input').props.onChange({ currentTarget: { value: 'Pending name' } }) })
    await act(async () => { button(root, 'Save name').props.onClick({ stopPropagation: vi.fn() }) })
    expect(save).toHaveBeenCalledExactlyOnceWith('Pending name')
    expect(root.root.findAllByType('input')).toHaveLength(0)
    expect(calls).toEqual([])
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Pending name')).not.toHaveLength(0)
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Alpha')).toHaveLength(0)
    const committedRow = () => root.root.findAll(node => node.props['data-popup-menu-row'] === 'a')[0]
    expect(committedRow().props['data-hover-suppressed']).toBe('')
    await act(async () => { committedRow().props.onPointerMove() })
    expect(committedRow().props['data-hover-suppressed']).toBeUndefined()
    await act(async () => { settle?.(); await Promise.resolve() })
    expect(calls).toEqual([])
    expect(root.root.findAllByType('input')).toHaveLength(0)
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Pending name')).not.toHaveLength(0)

    // Once the caller catches up, its real row label takes over.
    const renamed = rows.map(row => row.id === 'a' ? { ...row, label: 'Pending name' } : row)
    await act(async () => { root.update(<PopupMenuList rows={renamed} />) })
    const externallyUpdated = renamed.map(row => row.id === 'a' ? { ...row, label: 'Server normalized' } : row)
    await act(async () => { root.update(<PopupMenuList rows={externallyUpdated} />) })
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Server normalized')).not.toHaveLength(0)
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Pending name')).toHaveLength(0)
    await act(async () => { root.unmount() })
  })

  it('shows the Host-accepted title returned by onSave while the row summary catches up', async () => {
    const { rows, save } = await demoRows()
    save.mockResolvedValueOnce('Normalized name')
    const root = await render(rows)
    await act(async () => { button(root, 'Rename: Alpha').props.onClick({ stopPropagation: vi.fn() }) })
    await act(async () => { root.root.findByType('input').props.onChange({ currentTarget: { value: '  New name  ' } }) })
    await act(async () => {
      button(root, 'Save name').props.onClick({ stopPropagation: vi.fn() })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(save).toHaveBeenCalledExactlyOnceWith('New name')
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Normalized name')).not.toHaveLength(0)
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'New name')).toHaveLength(0)
    await act(async () => { root.unmount() })
  })

  it('restores the previous label and reopens the editor with the error when save rejects', async () => {
    const { rows, save } = await demoRows()
    save.mockRejectedValueOnce(new Error('Row name invalid'))
    const root = await render(rows)
    await act(async () => { button(root, 'Rename: Alpha').props.onClick({ stopPropagation: vi.fn() }) })
    await act(async () => { root.root.findByType('input').props.onChange({ currentTarget: { value: 'Rejected name' } }) })
    await act(async () => {
      button(root, 'Save name').props.onClick({ stopPropagation: vi.fn() })
      await Promise.resolve()
      await Promise.resolve()
    })
    expect(root.root.findByType('input').props.value).toBe('Rejected name')
    expect(root.root.findAll(node => node.props.role === 'alert')[0]?.props.children).toBe('Row name invalid')
    await act(async () => { button(root, 'Cancel rename').props.onClick({ stopPropagation: vi.fn() }) })
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Rejected name')).toHaveLength(0)
    expect(root.root.findAll(node => node.props['data-popup-menu-label'] === 'Alpha')).not.toHaveLength(0)
    await act(async () => { root.unmount() })
  })

  it('renders nothing for an empty row list', async () => {
    const root = await render([])
    expect(root.toJSON()).toBeNull()
    await act(async () => { root.unmount() })
  })
})
