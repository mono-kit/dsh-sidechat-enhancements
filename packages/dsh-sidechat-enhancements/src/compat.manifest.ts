/**
 * Single compatibility manifest for the side-chat bundle. The compat generator
 * reads this file; it is never imported by the Host or Client entry at runtime.
 * `mount` is resolved from the `@compat-feature <id>` source markers.
 */
import { defineDshCompatManifest } from '@monozx/dsh-compat'

export default defineDshCompatManifest({
  host: {
    features: {
      'auto-title': {
        policy: 'optional',
        requires: ['sessionTitle'],
      },
    },
  },
  client: {
    features: {
      'install-guide': {
        policy: 'optional',
        requires: ['remote', 'slots', 'locale', 'sidebarRightTabs'],
      },
      shortcut: {
        policy: 'optional',
        requires: ['shortcuts'],
      },
      'closed-history': {
        policy: 'optional',
        requires: ['remote', 'remote.session', 'slots', 'locale', 'sidebarRight', 'sessions', 'workspaces', 'contextMenus'],
      },
      'notices': {
        policy: 'optional',
        requires: ['slots', 'locale'],
      },
    },
  },
})
