/**
 * Official Client root type. Service shapes come from the generated official
 * declarations; this file only re-exports the Context used by the bundle.
 */

import type { Context } from '../../types'

/** The Client root Context this bundle receives. */
export type ClientContext = Context

/** Disposer returned by an effect registration. */
export type Disposer = () => void
