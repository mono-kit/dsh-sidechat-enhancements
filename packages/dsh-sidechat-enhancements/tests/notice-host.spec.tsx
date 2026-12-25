/** The single overlay host renders and operates notices from the shared center. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, create, type ReactTestInstance, type ReactTestRenderer } from 'react-test-renderer'
import { noticeCenter } from '../src/client/notices/center.ts'
import { NoticeHost } from '../src/client/notices/NoticeHost.tsx'

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function text(node: ReactTestInstance | string): string {
  if (typeof node === 'string') return node
  return node.children.map(child => text(child)).join('')
}

async function renderHost(): Promise<ReactTestRenderer> {
  let root: ReactTestRenderer | undefined
  await act(async () => { root = create(<NoticeHost t={(key: string) => key} />) })
  return root as ReactTestRenderer
}

beforeEach(() => { noticeCenter.clear() })
afterEach(() => { noticeCenter.clear() })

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
})
