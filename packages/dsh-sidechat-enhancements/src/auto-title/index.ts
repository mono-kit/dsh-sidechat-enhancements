/**
 * Host-side automatic titles for side conversations.
 *
 * The official plugin gives each new sidechat a numbered local default title;
 * that default is a pinned user title, so the standard title provider never
 * runs. This feature waits for the sidechat's first textual user message, then
 * for the request header of that turn so the title call uses the sidechat's
 * own route, refreshes its title once, and retries on later textual user
 * messages (up to three total attempts) when a provider call fails. Once a
 * title is accepted, the session is left alone.
 *
 * @upstream-gap sidechat-auto-title — see upstream-ledger/sidechat-auto-title.yaml.
 */
import type { Context } from '../../types'
import { SIDE_CHAT_TITLE_PATTERN } from './default-title.ts'
import { createSideChatTitleRefresher } from './refresh.ts'
import { lookupSessionTitleProvider, SessionTitleProviderStructureError } from './provider.ts'

/** Total refresh attempts (the initial attempt plus retries) for one sidechat. */
export const SIDE_CHAT_TITLE_MAX_ATTEMPTS = 3

interface TitleAttemptState {
  attempts: number
  /** An eligible own message arrived; the next request header starts the refresh. */
  armed: boolean
  inFlight: boolean
  done: boolean
}

/** Whether the Session still carries the official default, pinned as a user title. */
function hasOfficialDefaultTitle(ctx: Context, session: Parameters<Context['sessionTitle']['get']>[0]): boolean {
  const title = ctx.sessionTitle.get(session)
  return title !== undefined && title.source.kind === 'user' && SIDE_CHAT_TITLE_PATTERN.test(title.title)
}

/**
 * Register the Host's sidechat auto-title feature.
 * @compat-feature auto-title
 * @param ctx - Host context carrying the Session title service and event bus.
 */
export function applySideChatAutoTitle(ctx: Context): void {
  const titleRefresher = createSideChatTitleRefresher(ctx)
  const states = new WeakMap<object, TitleAttemptState>()
  let disposed = false

  ctx.effect(() => () => {
    disposed = true
    titleRefresher.dispose()
  }, 'dsh-sidechat-enhancements: restore title providers')

  ctx.effect(() => ctx.on('session/event', (session, event) => {
    if (disposed) return
    if (session.header.origin !== 'side') return

    if (event.type === 'user/message') {
      if (event.data.source.kind !== 'user') return
      // The title service ignores user messages without title-eligible text. Do
      // not arm an attempt before that first textual message arrives.
      if (!event.data.content.some(block => block.type === 'text' && block.text.trim().length > 0)) return
      if (!hasOfficialDefaultTitle(ctx, session)) return

      let state = states.get(session)
      if (state === undefined) {
        state = { attempts: 0, armed: false, inFlight: false, done: false }
        states.set(session, state)
      }
      if (state.done || state.inFlight || state.attempts >= SIDE_CHAT_TITLE_MAX_ATTEMPTS) return
      state.armed = true
      return
    }

    // Refresh only after the turn's own request header exists. At that point
    // `SessionTitleService.refresh()` reads this sidechat's route rather than
    // whatever request header happens to sit at the end of the inherited seed.
    if (event.type !== 'request/header') return
    const state = states.get(session)
    if (state === undefined || !state.armed || state.done || state.inFlight) return
    if (!hasOfficialDefaultTitle(ctx, session)) {
      state.armed = false
      return
    }

    const lookup = lookupSessionTitleProvider(ctx.sessionTitle)
    if (lookup.kind === 'none') {
      // The public refresh fallback derives its title from `titleInput.first`,
      // which folds the whole log including the inherited main-conversation
      // prefix. Never use it for a sidechat. Keep the default title; the armed
      // state lets a later request header try again once a provider appears.
      return
    }
    state.armed = false
    if (lookup.kind === 'unrecognized') {
      // A changed private structure is not transient and must never fall
      // through to an unfiltered provider refresh. Warn, then leave the
      // official default title in place.
      state.done = true
      ctx.logger.warn(`dsh-sidechat-enhancements: automatic title refresh skipped: ${new SessionTitleProviderStructureError(lookup.reason).message}`)
      return
    }
    if (state.attempts >= SIDE_CHAT_TITLE_MAX_ATTEMPTS) return

    state.attempts += 1
    state.inFlight = true
    const attempt = state.attempts
    void titleRefresher.refresh(session).then((result) => {
      state.inFlight = false
      // A resolved refresh that left the official default in place (for
      // example because no text input was derivable) is not a success; leave
      // the next textual message free to try again.
      state.done = result !== undefined
        && (result.source.kind !== 'user' || !SIDE_CHAT_TITLE_PATTERN.test(result.title))
    }, (error: unknown) => {
      state.inFlight = false
      if (disposed) return
      if (error instanceof SessionTitleProviderStructureError) {
        state.done = true
        ctx.logger.warn(`dsh-sidechat-enhancements: automatic title refresh skipped: ${error.message}`)
        return
      }
      const retry = attempt < SIDE_CHAT_TITLE_MAX_ATTEMPTS
        ? '; retrying on the next text message'
        : '; giving up'
      ctx.logger.warn(`dsh-sidechat-enhancements: automatic title refresh failed (attempt ${attempt}/${SIDE_CHAT_TITLE_MAX_ATTEMPTS}${retry}): ${String(error)}`)
    })
  }), 'dsh-sidechat-enhancements: side chat auto title')
}
