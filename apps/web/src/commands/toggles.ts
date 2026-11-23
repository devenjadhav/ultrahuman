import { commandPreferences, savePreferences } from './preferences'

interface Toggle {
  on: string
  off: string
  initial: boolean
}
const pairs: Toggle[] = [
  {
    on: 'INBOX_ZERO_ENABLE_ANIMATED_IMAGES',
    off: 'INBOX_ZERO_DISABLE_ANIMATED_IMAGES',
    initial: true,
  },
  ...[
    'EMAIL_NOTIFICATIONS',
    'SEND_MARK_DONE',
    'RSVP_MARK_DONE',
    'CONVERT_HYPHEN_TO_BULLETED_LIST',
    'TEAM_READ_STATUSES',
    'RECENT_OPENS',
    'TEAM_REPLY_INDICATORS',
    'QUICK_TIPS',
    'AUTOCORRECT',
    'AUTOCOMPLETE',
  ].map((name) => ({
    on: 'ENABLE_' + name,
    off: 'DISABLE_' + name,
    initial: !['SEND_MARK_DONE', 'RSVP_MARK_DONE'].includes(name),
  })),
  { on: 'SHOW_COMMENT_BAR', off: 'HIDE_COMMENT_BAR', initial: true },
  {
    on: 'SHOW_SENDER_FULL_NAMES',
    off: 'HIDE_SENDER_FULL_NAMES',
    initial: false,
  },
  {
    on: 'INCREASE_UNREAD_CONTRAST',
    off: 'DECREASE_UNREAD_CONTRAST',
    initial: false,
  },
  { on: 'SHOW_WEEKENDS', off: 'HIDE_WEEKENDS', initial: true },
  { on: 'SHOW_DECLINED_EVENTS', off: 'HIDE_DECLINED_EVENTS', initial: false },
]
const byId = new Map(
  pairs.flatMap((pair) => [pair.on, pair.off].map((id) => [id, pair] as const)),
)
export function toggleAvailable(
  account: string,
  id: string,
  override?: boolean,
) {
  const pair = byId.get(id)
  if (!pair) return true
  const enabled =
    override ??
    commandPreferences().toggles[account + '/' + pair.on] ??
    pair.initial
  return id === (enabled ? pair.off : pair.on)
}
export function writeToggle(account: string, id: string) {
  const pair = byId.get(id)
  if (!pair) return false
  savePreferences({
    toggles: {
      ...commandPreferences().toggles,
      [account + '/' + pair.on]: id === pair.on,
    },
  })
  return true
}
