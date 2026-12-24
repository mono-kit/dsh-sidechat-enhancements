/** Recognition of only the official default sidechat titles, not user text that resembles them. */
import { describe, expect, it } from 'vitest'
import { SIDE_CHAT_TITLE_PATTERN } from '../src/auto-title/default-title.ts'

const LOCALIZED_LABELS = [
  'Side conversation', '侧边对话', 'サイド会話', 'Conversación lateral',
  'Conversation latérale', 'Seitengespräch', 'Боковой разговор', 'Боковой диалог', 'Conversa lateral',
] as const

describe('official default sidechat titles', () => {
  it('accepts every localized label and its official parenthesized suffix', () => {
    for (const label of LOCALIZED_LABELS) {
      expect(SIDE_CHAT_TITLE_PATTERN.test(label), label).toBe(true)
      expect(SIDE_CHAT_TITLE_PATTERN.test(`${label} (1)`), label).toBe(true)
      expect(SIDE_CHAT_TITLE_PATTERN.test(`${label} (12)`), label).toBe(true)
    }
  })

  it('accepts both legacy English forms', () => {
    for (const title of ['Side chat', 'Side chat 2', 'Side chat 12', 'Side chat (2)']) {
      expect(SIDE_CHAT_TITLE_PATTERN.test(title), title).toBe(true)
    }
  })

  it('does not treat a localized label with the legacy unparenthesized number as default', () => {
    // Only the old English label used "Side chat N". A user-written
    // "Side conversation 1" is not one of the official generated titles.
    for (const title of ['Side conversation 1', '侧边对话 2', 'Conversación lateral 3']) {
      expect(SIDE_CHAT_TITLE_PATTERN.test(title), title).toBe(false)
    }
  })

  it('rejects edited, generated and lookalike titles', () => {
    for (const title of [
      'My side conversation', 'Side conversation but longer', 'Side conversation (x)',
      'Side conversation (1) extra', 'Root (1)', 'Side chat 0 items', '',
      ' Side conversation', 'Side conversation ',
    ]) {
      expect(SIDE_CHAT_TITLE_PATTERN.test(title), title).toBe(false)
    }
  })
})
