/**
 * Single compatibility manifest for the manager bundle. The compat generator
 * reads this file; it is never imported by the Client entry at runtime.
 */
import { defineDshCompatManifest } from '@monozx/dsh-compat'

export default defineDshCompatManifest({
  client: {
    features: {
      'manager-panel': {
        policy: 'optional',
        requires: ['slots', 'locale'],
      },
    },
  },
})
