import type { ListId } from '@ultrahuman/core'

export function moveLabels(list: ListId, dest: string) {
  const source = list.startsWith('label:') ? list.slice(6) : undefined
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
  return { add, remove: [...new Set(remove.filter((id) => !add.includes(id)))] }
}
