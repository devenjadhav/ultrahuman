import shortcuts from './shortcut-map.json'
import defaults from './defaults.json'
import type { Thread } from '@ultrahuman/core'
import type { Platform } from '@ultrahuman/core/shortcuts'
import type { CommandArgument } from './intents'
import type { HelpFlags } from '../components/shortcuts-help/groups'

export interface CommandContext extends HelpFlags {
  draftId?: string
  messageId?: string
  accountId?: string
  region: string
  threads: Thread[]
  selectionCount: number
  listId?: string
  theme: string
  perform(id: string, argument?: CommandArgument): void
}
export interface AppCommand {
  id: string
  title: string
  link?: string
  section: string
  groupIncludeAliases?: string[]
  excludeAliasFromTitle?: string[]
  scopes: string[]
  keys: string[]
  aliases?: string[]
  defaultScore?: number
  operativeWord?: string
  scale?: number
  follow?: string[]
  multiple?: boolean
  picker?: string
  when?(context: CommandContext): boolean
  run(context: CommandContext, argument?: CommandArgument): void
}
const shared = new Set(
  'COMPOSE POP_OUT_COMPOSE ASK_AI SHORTCUTS_HELP SEARCH CALENDAR_DAY SEE_YOUR_WEEK INSTANT_EVENT VIEW_RAW_EMAIL_DATA BACK PAGE_UP PAGE_DOWN REPLY_ALL REPLY FORWARD MARK_DONE MARK_NOT_DONE REMOVE_FROM_LABEL REMOVE_LABEL_NEXT REMOVE_LABEL_PREVIOUS REMOVE_ALL_LABELS MARK_SPAM TRASH STAR MARK_UNREAD MUTE TOGGLE_SUMMARY UNSUBSCRIBE SNOOZE LABEL MOVE OPEN COPY_MESSAGE_OR_CONVERSATION INSTANT_INTRO'.split(
    ' ',
  ),
)
const multiple = new Set(
  'MARK_DONE MARK_NOT_DONE REMOVE_FROM_LABEL REMOVE_ALL_LABELS MARK_SPAM TRASH STAR MARK_UNREAD MUTE SNOOZE LABEL MOVE REMOVE_REMINDER DESELECT_ALL'.split(
    ' ',
  ),
)
const needsThread = new Set([
  ...multiple,
  ...'THREAD_OPEN OPEN FORWARD REPLY REPLY_ALL UNSUBSCRIBE SHARE_CONVERSATION TOGGLE_SUMMARY'.split(
    ' ',
  ),
])
needsThread.delete('DESELECT_ALL')
const pickers: Record<string, string> = {
  SNOOZE: 'time',
  REMIND_ME_DRAFT: 'time',
  REMINDER: 'time',
  SEND_LATER: 'time',
  LABEL: 'label',
  MOVE: 'label',
  JUMP_TO_DATE: 'time',
  SWITCH_ACCOUNT_N: 'account',
  MEET_WITH: 'contact',
  ADD_TO_SPLIT_INBOX: 'split',
  USE_SNIPPETS: 'snippet',
  FILTER: 'filter',
  OPEN: 'links',
  UNSUBSCRIBE: 'unsubscribe',
  MARK_SPAM: 'spam',
}
const aliases: Record<string, string[]> = {
  SNOOZE: ['Snooze', 'Boomerang', 'Add Reminder'],
  REMIND_ME_DRAFT: ['Add Reminder', 'Snooze', 'Boomerang'],
  SEND: ['Ship It'],
  SEND_AND_MARK_DONE: ['Send and Mark Done', 'Send + Mark Done'],
  SEND_LATER: ['Schedule', 'Delayed Send', 'Delay Send', 'Smart Send'],
  MARK_DONE: ['Archive'],
  ATTACH: ['Add Attachment'],
  INSERT_IMAGE: ['Attach Image'],
  USE_SNIPPETS: [
    'Insert Snippet',
    'Use Template',
    'Insert Template',
    'Insert Canned Response',
  ],
  WRITE_WITH_AI: ['Superhuman AI'],
  INSTANT_INTRO: ['To BCC', 'Instant Introduction', 'Move sender to BCC'],
  POP_OUT_DRAFT: ['Pop-out', 'Popout', 'Pop In Draft'],
  CHANGE_CC: ['Add CC'],
  CHANGE_BCC: ['Add BCC'],
  CHANGE_FROM: ['Change Aliases'],
  CHANGE_SUBJECT: ['Edit Subject'],
  COMPOSE_COMMENT: ['Team Comment'],
}
const sections: Record<string, string> = {
  list: 'Navigation',
  thread: 'Conversations',
  compose: 'Compose',
  electron: 'Windows',
  global: 'Actions',
}
function applicable(id: string, c: CommandContext) {
  if (
    id === 'MARK_DONE' &&
    (c.listId === 'spam' || c.threads.every((t) => t.meta.isDone))
  )
    return false
  if (
    id === 'MARK_NOT_DONE' &&
    (c.listId === 'spam' || !c.threads.some((t) => t.meta.isDone))
  )
    return false
  if (
    c.selectionCount > 1 &&
    ['REPLY', 'REPLY_ALL', 'FORWARD', 'UNSUBSCRIBE'].includes(id)
  )
    return false
  if (needsThread.has(id) && !c.threads.length) return false
  if (
    ['SNOOZE', 'LABEL', 'MOVE', 'OPEN'].includes(id) &&
    c.threads.length &&
    c.threads.every((t) => t.hasDrafts && t.messageCount === 1)
  )
    return false
  if (id.startsWith('DEVELOPER_') || id.startsWith('DEBUG_'))
    return !!c.developer
  if (id === 'ASK_AI' || id === 'INSTANT_EVENT' || id === 'TOGGLE_SUMMARY')
    return !!c.ai
  if (id === 'DISCARD_DRAFT' && c.region === 'list')
    return c.threads.some((t) => t.hasDrafts)
  if (c.demo && ['SWITCH_ACCOUNT_N', 'ADD_ACCOUNT', 'SIGN_OUT'].includes(id))
    return false
  if (c.microsoft && id === 'BLOCKED_SENDERS') return false
  if (id === 'SHORTCUTS_HELP') return true
  if (id === 'SHARE_CONVERSATION') {
    const thread = c.threads[0]
    return (
      !!c.team &&
      c.selectionCount <= 1 &&
      c.threads.length === 1 &&
      !!thread &&
      !(thread.hasDrafts && thread.messageCount === 1)
    )
  }
  if (
    [
      'COMPOSE_COMMENT',
      'DELETE_COMMENT',
      'ADD_REACTION',
      'TOGGLE_SHARE_DRAFT',
    ].includes(id)
  )
    return !!c.team
  if (id === 'SET_SENSITIVITY_LABEL') return !!c.microsoft
  if (id === 'ACTIVATE_SUPERHUMAN_AI') return !c.ai
  if (id === 'DEACTIVATE_SUPERHUMAN_AI') return !!c.ai
  if (id === 'WRITE_WITH_AI' && !c.ai) return false
  if (id === 'OPEN_OUTLOOK') return !!c.microsoft
  if (
    [
      'FILTER_STARRED',
      'FILTER_IMPORTANT',
      'FILTER_NO_REPLY',
      'GO_TO_STARRED',
    ].includes(id)
  )
    return c.gmail ?? !c.microsoft
  if (c.microsoft && ['MUTE', 'GO_TO_MUTED'].includes(id)) return false
  if (id === 'REMOVE_REMINDER')
    return c.threads.some((t) => t.meta.reminder || t.meta.snoozedUntil)
  if (id === 'SET_THEME_LIGHT') return c.theme !== 'snow'
  if (id === 'SET_THEME_DARK') return c.theme !== 'carbon'
  return true
}
export const commandId = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
function entry(
  id: string,
  title: string,
  scope: string,
  keys: string[],
): AppCommand {
  const scopes =
    shared.has(id) || (id.startsWith('GO_TO_') && id !== 'GO_TO_THREAD_LIST')
      ? ['list', 'thread']
      : [scope]
  if (
    ['SHARE_AVAILABILITY', 'INSTANT_INTRO', 'COMPOSE_COMMENT'].includes(id) ||
    id.startsWith('CHANGE_')
  )
    scopes.push('compose')
  return {
    id,
    title,
    section: sections[scope] ?? scope,
    scopes,
    keys,
    aliases: aliases[id],
    picker: pickers[id],
    multiple: multiple.has(id),
    when: (c) => applicable(id, c),
    run: (c, arg) => c.perform(id, arg),
  }
}
const base = shortcuts.map(({ id, title, scope, keys }) =>
  entry(id, title, scope, keys),
)
function lookup(id: string) {
  return base.find((c) => c.id === id)!
}
for (const [id, title] of Object.entries({
  SNOOZE: 'Remind Me',
  REMIND_ME_DRAFT: 'Remind Me',
  FILTER: 'Filter Conversations',
}))
  lookup(id).title = title
lookup('UNDO').scopes = ['list', 'thread']
lookup('SHORTCUTS_HELP').follow = ['HELP_CENTER']
lookup('SNOOZE').defaultScore = 10
lookup('REMIND_ME_DRAFT').defaultScore = 98
lookup('SEND_LATER').defaultScore = 99
lookup('SEND').defaultScore = 100
lookup('SEND_AND_MARK_DONE').defaultScore = 92
lookup('DESELECT_ALL').keys = ['mod+alt+a']
lookup('THREAD_JUMP_TOP').keys.push('g g')
lookup('THREAD_JUMP_BOTTOM').keys.push('shift+g')
lookup('SHARE_AVAILABILITY').scopes.push('calendar')
lookup('CALENDAR_PREV_DAY').scopes = ['list', 'thread', 'calendar']
lookup('CALENDAR_NEXT_DAY').scopes = ['list', 'thread', 'calendar']
lookup('GO_MENU').scopes = ['list', 'thread']
for (const row of defaults) {
  if (row.title === 'Set Theme: Match …') continue
  let c = base.find((c) => c.title.toLowerCase() === row.title.toLowerCase())
  if (!c) {
    c = entry(commandId(row.title), row.title, 'global', [])
    base.push(c)
  }
  Object.assign(c, {
    aliases: [...new Set([...(c.aliases ?? []), ...row.aliases])],
    defaultScore: row.defaultScore,
    scale: row.scale,
    operativeWord: row.operativeWord,
  })
}
function extra(scope: string, rows: Record<string, string[]>) {
  for (const [title, keys] of Object.entries(rows))
    base.push(entry(commandId(title), title, scope, keys))
}
extra('thread', {
  'Next Conversation': ['j'],
  'Previous Conversation': ['k'],
  'Focus Left': ['left'],
  'Focus Right': ['right'],
})
extra('compose', {
  'Include Original Attachments': [],
  'Give Feedback on Auto Draft': [],
  'Set Sensitivity Label': [],
  'Remove External Recipients': [],
  'Remove Internal Recipients': [],
})
extra('search', {
  'Accept Search Suggestion': ['tab', 'right'],
  'Submit Search': ['enter'],
  'Semantic Search': ['shift+enter'],
  'Previous Search Suggestion': ['up'],
  'Next Search Suggestion': ['down'],
  'Close Search': ['esc'],
})
extra('global', {
  'Remind Without Archiving': [],
  'Remove Reminder': [],
  'Add to Split Inbox': [],
  'Split Inbox Settings': [],
  'New Split Inbox': [],
  'Go to Scheduled': [],
  'New Split: Google Docs': [],
  'VIP Split Senders': [],
  'News Split Senders': [],
  'Open Gmail': [],
  'Open Google Docs': [],
  'Open Google Drive': [],
  'Open Google Sheets': [],
  'Open Google Calendar': [],
  'Open Google Contacts': [],
  'Open Google Slides': [],
  'Open Google Meet': [],
  'Toggle Theme': [],
  'Telemetry Location': ['mod+l'],
})
lookup('REMIND_WITHOUT_ARCHIVING').picker = 'time'
lookup('REMOVE_REMINDER').defaultScore = 6.5
lookup('ADD_TO_SPLIT_INBOX').picker = 'split'
for (const title of [
  'Copy Recipients',
  'Copy Attachments',
  'Copy Subject',
  'Copy Message to new Draft',
  'Report Phishing',
  'Show Images',
  'Move to Important',
  'Move to Other',
  'Save as PDF',
  'RSVP: Yes',
  'RSVP: Maybe',
  'RSVP: No',
]) {
  if (!base.some((c) => c.title === title)) extra('thread', { [title]: [] })
}

const searchFilters = ['FILTER_UNREAD', 'FILTER_STARRED', 'FILTER_IMPORTANT']
const scopeAdditions: Record<string, string[]> = {
  'list-header': [
    ...searchFilters,
    'COMPOSE',
    'POP_OUT_COMPOSE',
    'ASK_AI',
    'SHORTCUTS_HELP',
    'SEARCH',
    'NEXT_SPLIT',
    'PREVIOUS_SPLIT',
    'CALENDAR_DAY',
    'SEE_YOUR_WEEK',
    'INSTANT_EVENT',
  ],
  'ai-home': [
    ...searchFilters,
    'COMPOSE',
    'POP_OUT_COMPOSE',
    'ASK_AI',
    'SEARCH',
    'NEXT_SPLIT',
    'PREVIOUS_SPLIT',
    'CALENDAR_DAY',
    'SEE_YOUR_WEEK',
    'INSTANT_EVENT',
    'OPEN_LABEL_MENU',
    'JUMP_TOP',
    'JUMP_BOTTOM',
    'BACK',
  ],
  'label-switcher': ['COMPOSE', 'POP_OUT_COMPOSE', 'SEARCH', ...searchFilters],
  thread: [...searchFilters, 'ELECTRON_PRINT'],
  'read-only-snippet': [
    ...searchFilters,
    'GO_TO_INBOX',
    'GO_TO_STARRED',
    'GO_TO_THREAD_LIST',
    'CHANGE_SUBJECT',
  ],
  'recipient-list': [
    'INSTANT_INTRO',
    'ATTACH',
    'CHANGE_SUBJECT',
    'TOGGLE_SHARE_DRAFT',
  ],
  'action-pane': [
    ...searchFilters,
    'BACK',
    'GO_TO_INBOX',
    'GO_TO_STARRED',
    'GO_TO_THREAD_LIST',
    'INSTANT_INTRO',
    'TOGGLE_SUMMARY',
    'UNSUBSCRIBE',
    'SNOOZE',
    'LABEL',
    'MOVE',
    'STAR',
    'TRASH',
    'MARK_DONE',
    'MARK_UNREAD',
    'OPEN',
  ],
  compose: ['ASK_AI', 'INSTANT_EVENT'],
  search: ['ASK_AI'],
  calendar: ['ASK_AI', 'SEARCH'],
}
for (const [scope, ids] of Object.entries(scopeAdditions))
  for (const id of ids) lookup(id).scopes.push(scope)
for (const command of base.filter(
  (c) => c.id.startsWith('GO_TO_') && c.id !== 'GO_TO_THREAD_LIST',
))
  command.scopes.push('list-header', 'calendar', 'label-switcher', 'ai-home')
lookup('CALENDAR_CREATE_SAVE').scopes = ['calendar-create']
lookup('CALENDAR_CREATE_CANCEL').scopes = ['calendar-create']
lookup('SEARCH').scopes.push('action-pane', 'read-only-snippet')
lookup('CALENDAR_MEET_WITH').picker = 'contact'
lookup('CALENDAR_MEET_WITH').scopes.push('global')
lookup('MOVE_TO_IMPORTANT').scopes = ['list', 'thread']
lookup('MOVE_TO_OTHER').scopes = ['list', 'thread']
lookup('UNDO').multiple = true
lookup('USE_EMOJI').title = 'Use Emoji'
lookup('USE_EMOJI').aliases = ['Insert Emoji']
lookup('DISCARD_DRAFT').scopes.push('list')
lookup('DISCARD_DRAFT').multiple = true
lookup('LABEL_SWITCHER_EDGES').keys.push('tab', 'shift+tab')
lookup('COLOR_PICKER').scopes = ['color-picker']
lookup('BACKTICK_AS_ESCAPE').keys = ['alt+shift+`']
lookup('SET_THEME_MATCH_OPERATING_SYSTEM').aliases = [
  'Set Theme: Match Device',
  'Set Theme: Match OS',
]
lookup('SET_THEME_MATCH_MACOS').aliases = lookup(
  'SET_THEME_MATCH_OPERATING_SYSTEM',
).aliases
lookup('SET_THEME_MATCH_WINDOWS').aliases = lookup(
  'SET_THEME_MATCH_OPERATING_SYSTEM',
).aliases
const metadata: Record<string, Partial<AppCommand>> = {
  MARK_SPAM: { title: 'Mark Spam', defaultScore: 5, aliases: ['Mark Junk'] },
  MARK_DONE: { title: 'Mark Done', defaultScore: 11 },
  MARK_NOT_DONE: { defaultScore: 11, aliases: ['Unarchive', 'Move to Inbox'] },
  STAR: { defaultScore: 9 },
  MOVE: { defaultScore: 8, aliases: ['Folder', 'File'], operativeWord: 'move' },
  LABEL: {
    title: 'Label',
    defaultScore: 7,
    aliases: [
      'Add Label',
      'Remove Label',
      'Create Label',
      'New Label',
      'Tag',
      'Create Tag',
      'Remove Tag',
    ],
  },
  REMOVE_ALL_LABELS: {
    aliases: [
      'Remove all Labels and Mark Done',
      'Remove all Labels and Archive',
    ],
    defaultScore: 6.9,
  },
  REMOVE_FROM_LABEL: { aliases: ['Remove from List'], defaultScore: 7 },
  REPLY_ALL: { defaultScore: 3 },
  REPLY: { defaultScore: 2 },
  FORWARD: { defaultScore: 1.9 },
  TRASH: { defaultScore: 6 },
  MUTE: { defaultScore: 4 },
  OPEN: {
    defaultScore: 4.4,
    aliases: ['Open Attachment', 'Open Link', 'Open File'],
  },
  MARK_UNREAD: {
    defaultScore: 4.5,
    aliases: ['Mark as Read', 'Mark as Unread', 'Toggle Read'],
  },
  ELECTRON_PRINT: { defaultScore: 1.45 },
  MOVE_TO_IMPORTANT: { picker: 'importance', aliases: ['Mark as Important'] },
  MOVE_TO_OTHER: { picker: 'importance', aliases: ['Mark as not Important'] },
  NEW_SPLIT_INBOX: { picker: 'new-split' },
  GENERATE_MCP_TOKEN: { picker: 'token' },
  CONTACT_US: { picker: 'support' },
  CREATE_SNIPPET: { picker: 'new-snippet' },
  ACTIVATE_SUPERHUMAN_AI: { aliases: ['Enable AI'] },
  ACCOUNT_SETTINGS: {
    aliases: [
      'Accounts Settings',
      'Settings',
      'Account Colors',
      'Account Colours',
      'Account Shortcuts',
      'Account Order',
      'Reorder Accounts',
      'Manage Accounts',
      'Sign Out',
    ],
  },
  CREATE_SNIPPET_FROM_MESSAGE: { aliases: ['Create Template from Message'] },
}
for (const [id, data] of Object.entries(metadata))
  Object.assign(lookup(id), data)
extra('global', {
  Help: [],
  Invite: [],
  'Recover Draft': [],
  'Exclude from Auto Bcc…': [],
  'Open Google Hangouts': [],
  'Filter Settings (Gmail)': [],
  'Alias Settings (Gmail)': [],
  'Label Settings (Gmail)': [],
})
for (const [id, kind] of Object.entries({
  HELP: 'help',
  INVITE: 'invite',
  RECOVER_DRAFT: 'recover',
  EXCLUDE_FROM_AUTO_BCC: 'exclude',
  SET_SENSITIVITY_LABEL: 'sensitivity',
}))
  lookup(id).picker = kind
extra('calendar', { 'Close Week': ['esc'] })
extra('list', { 'Show Calendar Today': ['t'] })
extra('thread', {
  'Send Feedback & Attach Email Data': [],
  'Block Sender: {email}': [],
  'Block Domain: {domain}': [],
})
extra('global', {
  'Always Auto Archive Domain: {domain}': [],
  'Never Auto Archive Domain: {domain}': [],
})
// The same compose-safe date bindings also work outside the compose form.
extra('global', {
  'Increase Font Size': [],
  'Decrease Font Size': [],
  'Reset Font Size': [],
})
extra('global', {
  'Remove from Always Auto Archive Sender list: {email}': [],
  'Remove from Never Auto Archive Sender list: {email}': [],
  'Remove from Always Auto Archive Domain list: {domain}': [],
  'Remove from Never Auto Archive Domain list: {domain}': [],
})
lookup('ACTIVATE_SUPERHUMAN_AI').keys = ['mod+j']
extra('global', {
  'Shift Calendar Date': ['mod+shift+-', 'mod+shift+=', 'alt+-', 'alt+='],
})

for (const id of [
  'COPY_TEAM_JOIN_LINK',
  'ADD_TO_TEAM',
  'COPY_REFERRAL_LINK',
  'REFER_TO_SUPERHUMAN_MAIL',
])
  lookup(id).groupIncludeAliases = [
    'Create Team',
    'Add to Team',
    'Team',
    'Team Invitations',
    'Invite to Team',
    'Invite to Superhuman',
    'Refer to Superhuman',
  ]
for (const c of base) {
  if (
    c.id.startsWith('GO_TO_') &&
    !['GO_TO_LABEL', 'GO_TO_THREAD_LIST'].includes(c.id)
  ) {
    c.defaultScore = 1
    c.scale = 0.6
    c.operativeWord = c.title.replace(/^go to /i, '')
    c.multiple = true
  }
  if (c.id.startsWith('OPEN_GOOGLE_') || c.id === 'OPEN_GMAIL') {
    c.scale = 0.5
    c.operativeWord = 'gmail'
  }
}
lookup('GO_TO_SENT').operativeWord = 'sent'
lookup('GO_TO_TRASH').follow = ['TRASH']
lookup('GO_TO_SPAM').follow = ['MARK_SPAM']
lookup('GO_TO_DONE').follow = ['MARK_DONE']
lookup('SHORTCUTS_HELP').scopes.push('global')
lookup('CLOSE_CALENDAR').keys = ['1']
lookup('CLOSE_CALENDAR').scopes = ['list', 'thread', 'calendar']
lookup('SAVE_AS_PDF').defaultScore = 1.45
lookup('INCLUDE_ORIGINAL_ATTACHMENTS').aliases = [
  'Keep Attachments',
  'Include Original Attachment',
  'Keep Attachment',
]
lookup('TELEMETRY_LOCATION').title = 'Log location shortcut'
lookup('REMIND_WITHOUT_ARCHIVING').scopes = ['list', 'thread']
lookup('REMIND_WITHOUT_ARCHIVING').when = (c) => !!c.threads.length
lookup('REMIND_WITHOUT_ARCHIVING').multiple = true
extra('dialog', { 'Close Dialog': ['esc'], 'Confirm Dialog': ['mod+enter'] })
extra('alert', {
  'Dismiss Alert': ['esc'],
  'Activate Alert Action': ['enter', 'mod+enter', 'space'],
  'Previous Alert Action': ['right', 'shift+tab'],
  'Next Alert Action': ['left', 'tab'],
  'Copy Alert': ['mod+c'],
})
lookup('UNDO').scopes.push(
  'alert',
  'list-header',
  'action-pane',
  'ai-home',
  'read-only-snippet',
)
extra('list', { 'Instant Send Notification': ['mod+shift+z'] })
lookup('INSTANT_SEND_NOTIFICATION').scopes.push(
  'thread',
  'list-header',
  'action-pane',
)
for (const c of base) {
  if (c.id.startsWith('FORMAT_')) c.section = 'Format'
  else if (c.id.startsWith('GO_TO_')) c.section = 'Folders'
  else if (c.id.startsWith('FILTER')) c.section = 'Filters'
  else if (c.id.includes('CALENDAR') || c.id === 'SEE_YOUR_WEEK')
    c.section = 'Calendar'
  else if (c.id.includes('POP_OUT')) c.section = 'Pop Out Compose'
  else if (
    [
      'COMPOSE',
      'REPLY',
      'REPLY_ALL',
      'FORWARD',
      'OPEN',
      'EXPAND_COLLAPSE_CURRENT',
      'EXPAND_COLLAPSE_ALL',
      'SHOW_NEW_MESSAGES',
    ].includes(c.id)
  )
    c.section = 'Messages'
  else if (
    [
      'LABEL',
      'MOVE',
      'REMOVE_FROM_LABEL',
      'REMOVE_ALL_LABELS',
      'REMOVE_LABEL_NEXT',
      'REMOVE_LABEL_PREVIOUS',
    ].includes(c.id)
  )
    c.section = 'Labels'
  else if (c.id.endsWith('_SETTINGS')) c.section = 'Settings'
}
export const catalog: readonly AppCommand[] = base

export function keysFor(
  c: AppCommand,
  platform: Platform,
  region: string,
  ai = false,
  backtick = false,
): string[] {
  const mac = platform === 'mac'
  let keys = c.keys
  if (
    (c.id === 'SHORTCUTS_HELP' &&
      (ai || !['list', 'thread', 'list-header', 'help'].includes(region))) ||
    c.id === 'GO_MENU' ||
    c.id === 'ADD_REACTION'
  )
    return []
  if (c.id === 'ASK_AI' && ['compose', 'search'].includes(region))
    keys = ['mod+shift+/']
  if (c.id === 'CALENDAR_MEET_WITH' && region !== 'calendar') return []
  if (c.id === 'REPLY_ALL' && region === 'list') keys = ['a']
  if (c.id === 'INSTANT_EVENT' && region === 'compose') keys = []
  if (c.id === 'COMPOSE_COMMENT' && region === 'compose')
    keys = keys.filter((k) => k !== 'm')
  if (c.id === 'SHORTCUTS_HELP' && region === 'help') return ['?']
  if (
    c.id === 'ADD_ACCOUNT' ||
    c.id === 'COPY_PRIVATE_CURRENT_LOCATION_LINK' ||
    c.id === 'CYCLE_RIGHT_PANE_GLOBAL'
  )
    keys = [keys[mac ? 0 : 1]!]
  if (
    [
      'CALENDAR_PREV_DAY',
      'CALENDAR_NEXT_DAY',
      'COMPOSE_SHIFT_DATE',
      'SHIFT_CALENDAR_DATE',
    ].includes(c.id)
  )
    keys = keys.filter((k) =>
      mac ? !k.startsWith('alt+') : !k.startsWith('mod+'),
    )
  if (c.id === 'BACKTICK_AS_ESCAPE' && !backtick)
    keys = keys.filter((k) => k !== '`')
  if (c.id === 'CALENDAR_TODAY' && region === 'calendar') keys = ['mod+shift+0']
  if (keys.some((k) => k === 'escape' || k === 'esc'))
    keys = [...keys, ...(mac ? ['ctrl+['] : []), ...(backtick ? ['`'] : [])]
  return [
    ...new Set(
      keys.map((k) =>
        k
          .replace(
            'ctralt',
            mac ||
              (c.id === 'SWITCH_ACCOUNT_N' && /CrOS/.test(navigator.userAgent))
              ? 'ctrl'
              : 'alt',
          )
          .replace('plus', '+'),
      ),
    ),
  ]
}
