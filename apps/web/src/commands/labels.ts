import { labelDisplayName, type ListId } from '@ultrahuman/core'

export function moveLabels(list: ListId | undefined, dest: string) {
  const source = list?.startsWith('label:') ? list.slice(6) : undefined
  let add = [dest],
    remove = ['INBOX', 'SPAM', 'TRASH']
  switch (dest) {
    case 'INBOX':
    case '__important':
      add = [
        'INBOX',
        'CATEGORY_PERSONAL',
        ...(dest === '__important' ? ['IMPORTANT'] : []),
      ]
      remove = [
        'SPAM',
        'TRASH',
        'CATEGORY_FORUMS',
        'CATEGORY_PROMOTIONS',
        'CATEGORY_SOCIAL',
        'CATEGORY_UPDATES',
      ]
      break
    case '__other':
      add = ['INBOX', 'CATEGORY_SOCIAL']
      remove = ['SPAM', 'TRASH', 'IMPORTANT', 'CATEGORY_PERSONAL']
      break
    case '__done':
      add = []
      break
  }
  if (source) remove.push(source)
  return {
    add,
    remove: [...new Set(remove.filter((id) => !add.includes(id)))],
    ...(list === 'snoozed' ? { cancelReminder: true } : {}),
  }
}

// ReportSpamAction, page.js 344324.
export function spamNotice(wasSpam: boolean, outlook: boolean) {
  const folder = outlook ? 'Junk' : 'Spam'
  return wasSpam ? `Marked as Not ${folder}.` : `Marked as ${folder}.`
}

// MoveAction notification branches, page.js 278593 and 278647–278653.
export function moveNotice(
  source: ListId | undefined,
  dest: string,
  name: string,
  outlook: boolean,
) {
  if (dest === 'SPAM') return spamNotice(false, outlook)
  const inboxSource =
    source === 'inbox' ||
    source === 'important' ||
    source === 'other' ||
    source?.startsWith('split:')
  const inboxTarget = ['INBOX', '__important', '__other'].includes(dest)
  if (source && (inboxSource || dest === '__done') && !inboxTarget && source !== 'done')
    return outlook ? 'Moved.' : 'Moved and Marked Done.'
  const displayName = dest === '__done' ? 'Done' : labelDisplayName({ id: dest, name })
  if (source === 'snoozed') return `Reminder removed and moved to ${displayName}.`
  return `Moved to ${displayName}.`
}
