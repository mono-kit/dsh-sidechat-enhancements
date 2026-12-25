/**
 * Recognition of the default titles the official plugin assigns to side
 * conversations. These are the labels for the plugin's supported UI locales
 * plus the legacy English label used before 0.3.
 *
 * Title snapshots do not distinguish an official default title from a user
 * rename with the same text; both have a user source. Keep this matcher in
 * step with the official plugin's localized `title` copy.
 */
export const SIDE_CHAT_TITLE_PREFIXES = [
  'Side conversation',
  'Side chat',
  '侧边对话',
  'サイド会話',
  'Conversación lateral',
  'Conversation latérale',
  'Seitengespräch',
  'Боковой разговор',
  'Боковой диалог',
  'Conversa lateral',
] as const

const SIDE_CHAT_TITLE_PREFIXES_PATTERN = SIDE_CHAT_TITLE_PREFIXES
  .filter(prefix => prefix !== 'Side chat')
  .map(prefix => prefix.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'))
  .join('|')

/**
 * Match an official localized default initial title: the bare label for the
 * first local side conversation or ` (n)` for the following ones. The legacy
 * English label also has its old unparenthesized `Side chat N` form.
 */
export const SIDE_CHAT_TITLE_PATTERN = new RegExp(
  `^(?:(?:${SIDE_CHAT_TITLE_PREFIXES_PATTERN})(?: \\(\\d+\\))?|Side chat(?: \\(\\d+\\)| \\d+)?)$`,
  'u',
)
