/** Open state for the official-plugin installation guide overlay. */
class OfficialSideChatGuideStore {
  private shown = false
  private readonly listeners = new Set<() => void>()

  /** Whether the guide overlay is open. */
  readonly getSnapshot = (): boolean => this.shown

  /**
   * Subscribe to open/close changes.
   * @param listener - change callback.
   * @returns unsubscribe.
   */
  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  /** Open the guide. */
  open(): void {
    if (this.shown) return
    this.shown = true
    this.notify()
  }

  /** Close the guide. */
  close(): void {
    if (!this.shown) return
    this.shown = false
    this.notify()
  }

  /** Reset for tests. */
  reset(): void {
    this.shown = false
    this.notify()
  }

  private notify(): void {
    for (const listener of [...this.listeners]) listener()
  }
}

/** Process-wide install-guide store for this bundle. */
export const officialSideChatGuide = new OfficialSideChatGuideStore()
