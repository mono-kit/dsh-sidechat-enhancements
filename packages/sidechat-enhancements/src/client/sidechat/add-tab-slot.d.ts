/** Local declaration of the DSH sidebar add-tab menu slot until the baseline includes it. */
/// <reference path="../../../types/node_modules/@deepseek-ai/dsh-client-ui-slots/lib/types/client/index.d.ts" />

export {};

declare module '../../../types/node_modules/@deepseek-ai/dsh-client-ui-slots/lib/types/client/index' {
  interface SlotMap {
    'sidebar.right.tab.add.actions': {
      kind: 'list'
      scope: 'session'
      owner: {
        /** The docked pane whose add control opened the menu. */
        readonly paneId: string
        /** Close the menu after an entry has acted. */
        readonly dismiss: () => void
      }
    }
  }
}
