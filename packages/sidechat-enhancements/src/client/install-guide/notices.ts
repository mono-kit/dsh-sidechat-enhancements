/** One shared, dismissible notice rendered through the shell overlay. */

/** Visual tone of one notice. */
export type SideChatNoticeTone = 'neutral' | 'success' | 'error'

/** One optional inline action shown after a notice's text. */
export interface SideChatNoticeAction {
  /** Localized action label. */
  readonly label: string
  /** Invoke the action. */
  readonly onClick: () => void
}

/** One visible notice occurrence. */
export interface SideChatNotice {
  /** Monotonic identity so a repeated message restarts the toast timer. */
  readonly serial: number
  /** Localized message text. */
  readonly text: string
  /** Optional action, for example installing the official plugin. */
  readonly action?: SideChatNoticeAction
  /** Optional visual tone. */
  readonly tone: SideChatNoticeTone
}

/** Tiny observable store for install and official-plugin feedback. */
class SideChatNoticeStore {
  private current: SideChatNotice | null = null
  private serial = 0
  private readonly listeners = new Set<() => void>()

  /** Current notice. */
  readonly getSnapshot = (): SideChatNotice | null => this.current

  /**
   * Subscribe to notice changes.
   * @param listener - change callback.
   * @returns unsubscribe.
   */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /**
   * Show a failure notice.
   * @param text - localized message.
   * @param action - optional inline action.
   * @param tone - optional visual tone.
   * @returns nothing.
   */
  show(text: string, action?: SideChatNoticeAction, tone: SideChatNoticeTone = 'neutral'): void {
    this.current = { serial: ++this.serial, text, ...(action === undefined ? {} : { action }), tone }
    for (const listener of [...this.listeners]) listener()
  }

  /** Dismiss the current notice. */
  dismiss(): void {
    if (this.current === null) return
    this.current = null
    for (const listener of [...this.listeners]) listener()
  }
}

/** Process-wide notice store for this bundle. */
export const sideChatNotices = new SideChatNoticeStore()
