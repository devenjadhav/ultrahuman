import type { AppCommand, CommandContext } from './catalog'
import type { Platform } from '@ultrahuman/core/shortcuts'
import { toggleAvailable } from './toggles'
import { commandPreferences } from './preferences'
/** Resolve state-dependent titles before scoring so aliases and highlight ranges agree. */
export function present(
  c: AppCommand,
  ctx: CommandContext,
  platform: Platform,
  q: string,
): AppCommand | null {
  const { id } = c,
    ts = ctx.threads,
    contact = ts[0]?.participants[0]?.email
  if (
    !toggleAvailable(
      ctx.accountId ?? '',
      id,
      id.endsWith('SEND_MARK_DONE') ? ctx.sendAndDone : undefined,
    )
  )
    return null
  if (c.scopes.includes('electron') && id !== 'ELECTRON_PRINT') return null
  if (c.scopes.includes('global') && ctx.region === 'calendar-create')
    return null
  if (
    [
      'TELEMETRY_LOCATION',
      'COMMAND_PALETTE',
      'GO_MENU',
      'SHIFT_CALENDAR_DATE',
      'DOMAIN_DOMAIN',
    ].includes(id)
  )
    return null
  if (
    ctx.microsoft &&
    ((id === 'LABEL' && !ctx.ai) || id === 'REMOVE_ALL_LABELS')
  )
    return null
  if (c.title.includes('{email}') || c.title.includes('{domain}'))
    return contact
      ? {
          ...c,
          title: c.title
            .replace('{email}', contact)
            .replace('{domain}', contact.split('@')[1] ?? contact),
        }
      : null
  if (
    id.startsWith('SET_THEME_MATCH_') &&
    !id.endsWith(
      platform === 'mac'
        ? 'MACOS'
        : platform === 'windows'
          ? 'WINDOWS'
          : 'OPERATING_SYSTEM',
    )
  )
    return null
  if (['SET_THEME_SNOW', 'SET_THEME_CARBON'].includes(id)) return null
  if (
    id.startsWith('DOWNLOAD_SUPERHUMAN_MAIL_FOR_') &&
    !id.endsWith(platform === 'mac' ? 'MACOS' : 'WINDOWS')
  )
    return null
  if (
    id.endsWith('_BACKTICK_AS_ESCAPE') &&
    id.startsWith(commandPreferences().backtick ? 'ENABLE' : 'DISABLE')
  )
    return null
  if (
    (id.startsWith('label:') || id.startsWith('GO_TO_')) &&
    ctx.selectionCount > 0 &&
    !q.trim()
  )
    return null
  const every = (label: string) =>
    ts.length > 0 && ts.every((t) => t.labelIds.includes(label))
  switch (id) {
    case 'SIGNATURE_S':
      return { ...c, title: ctx.microsoft ? 'Signature' : 'Signatures' }
    case 'OPEN_GMAIL':
      return {
        ...c,
        title: ctx.region === 'thread' ? 'open in Gmail' : 'open Gmail',
      }
    case 'ENABLE_TEAM_READ_STATUSES':
    case 'DISABLE_TEAM_READ_STATUSES':
      return {
        ...c,
        title: c.title.replace('(Team) ', ctx.team ? 'Team ' : ''),
      }
    case 'STAR':
      return {
        ...c,
        title: ctx.microsoft
          ? every('STARRED')
            ? 'Unflag'
            : 'Flag'
          : every('STARRED')
            ? 'Unstar'
            : 'Star',
      }
    case 'MARK_UNREAD':
      return {
        ...c,
        title: ts.some((t) => t.unreadCount) ? 'Mark Read' : 'Mark Unread',
      }
    case 'MUTE':
      return { ...c, title: every('MUTED') ? 'Unmute' : 'Mute' }
    case 'TRASH':
      return {
        ...c,
        title: every('TRASH')
          ? 'Remove from Trash'
          : ctx.microsoft
            ? 'Delete'
            : 'Trash',
      }
    case 'MARK_SPAM':
      return {
        ...c,
        title: every('SPAM')
          ? 'Mark not Spam'
          : ctx.microsoft
            ? 'Mark Junk'
            : 'Mark Spam',
      }
    case 'REMOVE_REMINDER':
      return {
        ...c,
        title: ts.length > 1 ? 'Remove Reminders' : 'Remove Reminder',
      }
    case 'SEND':
      return ctx.sendAndDone ? null : c
    case 'SEND_AND_MARK_DONE':
      return ctx.sendAndDone
        ? { ...c, keys: ['mod+enter', 'mod+shift+enter'], defaultScore: 101 }
        : c
    default:
      return c
  }
}
