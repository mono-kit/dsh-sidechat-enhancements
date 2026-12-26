/** Left-row DOM integration: inline hint injection and in-place replacement of the official dot. */
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { SessionId } from '../types'
import { installSidechatActivity, type ActivityServices } from '../src/client/sidechat/activity.ts'
import type { ActivityStatusLike } from '../src/client/sidechat/activity-model.ts'

const sid = (value: string): SessionId => value as SessionId
const observable = <T,>(value: T) => ({ getSnapshot: () => value, subscribe: () => () => {} })

class FakeElement {
  readonly attributes = new Map<string, string>()
  readonly children: FakeElement[] = []
  parentElement: FakeElement | null = null
  className = ''
  private text = ''

  constructor(public ownerDocument: FakeDocument, public readonly tagName = 'SPAN') {}

  get firstElementChild(): FakeElement | null { return this.children[0] ?? null }
  get nextElementSibling(): FakeElement | null {
    if (this.parentElement === null) return null
    const index = this.parentElement.children.indexOf(this)
    return this.parentElement.children[index + 1] ?? null
  }
  get nextSibling(): FakeElement | null { return this.nextElementSibling }
  get textContent(): string { return this.text }
  set textContent(value: string) { this.text = value }

  setAttribute(name: string, value: string): void { this.attributes.set(name, value) }
  getAttribute(name: string): string | null { return this.attributes.get(name) ?? null }
  hasAttribute(name: string): boolean { return this.attributes.has(name) }
  removeAttribute(name: string): void { this.attributes.delete(name) }

  insertBefore(child: FakeElement, reference: FakeElement | null): void {
    child.remove()
    child.parentElement = this
    if (reference === null) {
      this.children.push(child)
      return
    }
    const index = this.children.indexOf(reference)
    this.children.splice(index < 0 ? this.children.length : index, 0, child)
  }

  remove(): void {
    if (this.parentElement === null) return
    const index = this.parentElement.children.indexOf(this)
    if (index >= 0) this.parentElement.children.splice(index, 1)
    this.parentElement = null
  }

  descendants(): FakeElement[] {
    const result: FakeElement[] = []
    for (const child of this.children) {
      result.push(child)
      result.push(...child.descendants())
    }
    return result
  }
}

class FakeDocument {
  readonly visibilityState = 'visible'
  readonly body = null
  rows: FakeElement[] = []

  constructor(readonly row: FakeElement) {}

  hasFocus(): boolean { return true }
  addEventListener(): void {}
  removeEventListener(): void {}
  createElement(tagName: string): FakeElement { return new FakeElement(this, tagName.toUpperCase()) }

  querySelectorAll(selector: string): FakeElement[] {
    if (selector === '[data-row-key^="session:"]') return this.rows
    if (selector === '[data-dockkit-add-tab]') return []
    if (selector.startsWith('[data-sidebar-right-session="')) return []
    const wanted = selector.startsWith('[') && selector.endsWith(']') ? selector.slice(1, -1) : undefined
    if (wanted !== undefined && this.rows.length > 0) {
      return this.rows.flatMap(row => row.descendants()).filter(element => element.hasAttribute(wanted))
    }
    return []
  }
}

function setup(statuses: Map<SessionId, ActivityStatusLike>, childRunning = false) {
  const row = new FakeElement(null as unknown as FakeDocument)
  const doc = new FakeDocument(row)
  row.ownerDocument = doc
  doc.rows = [row]
  const leading = new FakeElement(doc)
  leading.setAttribute('title', 'original-title')
  leading.setAttribute('aria-label', 'original-label')
  leading.setAttribute('role', 'presentation')
  const officialDot = new FakeElement(doc)
  officialDot.setAttribute('data-state', 'done')
  leading.insertBefore(officialDot, null)
  const title = new FakeElement(doc)
  title.textContent = 'Chat title'
  const resting = new FakeElement(doc)
  resting.textContent = 'now'
  leading.parentElement = row
  title.parentElement = row
  resting.parentElement = row
  row.children.push(leading, title, resting)
  row.setAttribute('data-row-key', 'session:main')

  vi.stubGlobal('document', doc)
  vi.stubGlobal('window', { innerHeight: 900, innerWidth: 1440, addEventListener: () => {}, removeEventListener: () => {} })
  vi.stubGlobal('HTMLElement', FakeElement)

  let current = statuses
  const listeners = new Set<() => void>()
  const statusService = {
    getSnapshot: () => current,
    subscribe: (listener: () => void) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
    mark: vi.fn(async () => {}),
  }
  const services: ActivityServices = {
    sessions: {
      list: observable({
        byId: { main: { running: false }, child: { running: childRunning } },
        projectionsBySession: { main: { values: { sideConversations: [sid('child')] } } },
      }),
    },
    workspaces: { list: observable({ archivedSessionIds: [] }) },
    sidebarRight: { openTabs: observable([]), mounted: observable(sid('main')) },
    uiSession: { sessionStatus: statusService },
  }
  let cleanup: (() => void) | undefined
  const ctx = {
    ...services,
    effect: (callback: () => (() => void)) => { cleanup = callback(); return () => {} },
    logger: { warn: vi.fn() },
  }
  installSidechatActivity(ctx as never, key => key)
  return {
    row, leading, title, resting, doc,
    cleanup: () => cleanup?.(),
    emit(next: Map<SessionId, ActivityStatusLike>) {
      current = next
      for (const listener of [...listeners]) listener()
    },
  }
}

const idle: ActivityStatusLike = { running: false, completionUnread: false, completionFailed: false, pendingInteraction: undefined }
const wait = (ms = 20) => new Promise(resolve => setTimeout(resolve, ms))

afterEach(() => { vi.unstubAllGlobals() })

describe('left row DOM indicators', () => {
  it('replaces the official unread dot with the loading state when a sidechat is running', () => {
    const harness = setup(new Map<SessionId, ActivityStatusLike>([
      [sid('main'), { ...idle, completionUnread: true }],
      [sid('child'), { ...idle, running: true }],
    ]))
    expect(harness.leading.getAttribute('data-sidechat-row-override')).toBe('ongoing')
    expect(harness.leading.getAttribute('role')).toBe('img')
    expect(harness.leading.getAttribute('aria-label')).toBe('activityRunning')
    expect(harness.leading.getAttribute('title')).toBe('activityRunning')
    expect(harness.row.children.some(child => child.hasAttribute('data-sidechat-row-hint'))).toBe(false)
    harness.cleanup()
    expect(harness.leading.hasAttribute('data-sidechat-row-override')).toBe(false)
  })

  it('replaces an official yellow dot with the inline approval hint and restores the leading cell on cleanup', async () => {
    const harness = setup(new Map<SessionId, ActivityStatusLike>([
      [sid('main'), { ...idle, pendingInteraction: { kind: 'approval' } }],
      [sid('child'), idle],
    ]))
    expect(harness.leading.getAttribute('data-sidechat-row-override')).toBe('idle')
    expect(harness.leading.hasAttribute('role')).toBe(false)
    expect(harness.leading.hasAttribute('aria-label')).toBe(false)
    expect(harness.leading.hasAttribute('title')).toBe(false)
    const hint = harness.row.children.find(child => child.hasAttribute('data-sidechat-row-hint'))
    expect(hint).toBeDefined()
    expect(hint!.textContent).toBe('activityApproval')
    expect(hint!.getAttribute('data-sidechat-waiting')).toBe('approval')
    expect(hint!.getAttribute('title')).toBe('activityApproval')
    expect(hint!.className).toContain('rowHint')
    // The hint sits immediately after the title, not beside the timestamp.
    expect(harness.row.children.indexOf(hint!)).toBe(harness.row.children.indexOf(harness.title) + 1)
    expect(harness.row.children.indexOf(harness.resting)).toBe(harness.row.children.indexOf(hint!) + 1)

    harness.emit(new Map<SessionId, ActivityStatusLike>([
      [sid('main'), { ...idle, pendingInteraction: { kind: 'question' } }],
      [sid('child'), idle],
    ]))
    await wait()
    expect(hint!.textContent).toBe('activityAnswer')
    expect(hint!.getAttribute('data-sidechat-waiting')).toBe('question')

    harness.cleanup()
    expect(harness.row.children.some(child => child.hasAttribute('data-sidechat-row-hint'))).toBe(false)
    expect(harness.leading.hasAttribute('data-sidechat-row-override')).toBe(false)
    expect(harness.leading.getAttribute('title')).toBe('original-title')
    expect(harness.leading.getAttribute('aria-label')).toBe('original-label')
    expect(harness.leading.getAttribute('role')).toBe('presentation')
  })
})
