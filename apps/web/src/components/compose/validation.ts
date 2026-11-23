import type { Account, Draft } from '@ultrahuman/core'
import { splitQuote, validAddress } from './model'
export type AlertInfo = { title: string; text: string; bypass?: string }
export function validate(
  draft: Draft,
  account: Account,
  reminder: number | null,
  skip: string[],
): AlertInfo | null {
  const all = [...draft.to, ...draft.cc, ...draft.bcc]
  const almost = (text: string, bypass?: string) => ({
    title: 'Almost there…',
    text,
    bypass,
  })
  if (!draft.subject.trim() && !skip.includes('subject'))
    return almost("Your message doesn't have a subject.", 'subject')
  if (
    draft.attachments.reduce((sum, a) => sum + a.size, 0) >
    (account.provider === 'outlook' ? 33 : 25) * 1024 * 1024 - 262144
  )
    return almost(
      'This message is too large for ' +
        (account.provider === 'outlook' ? 'Outlook' : 'Gmail') +
        '. Shorten the message or remove attachments.',
    )
  if (!all.length) return almost('Please add at least one recipient.')
  if (all.some((a) => !validAddress(a)))
    return almost('Please double-check the email addresses you entered.')
  if (account.provider === 'outlook' && all.some((a) => a.email.length > 325))
    return almost(
      'The email address "' +
        all.find((a) => a.email.length > 325)!.email.slice(0, 20) +
        '…" is too long.',
    )
  const max = account.provider === 'outlook' ? 500 : 100
  if (all.length > max)
    return almost(
      (max === 500 ? 'Microsoft' : 'Gmail') +
        ' can only send to ' +
        max +
        ' recipients at once.\nPlease remove at least ' +
        (all.length - max) +
        ' recipient' +
        (all.length - max === 1 ? '' : 's') +
        '.',
    )
  if (reminder && reminder < (draft.scheduledSendAt ?? Date.now()))
    return {
      title: 'Temporal anomaly…',
      text: draft.scheduledSendAt
        ? "We can't set a reminder before the send time.\nPlease update either setting and try again."
        : "We can't yet set reminders in the past.\nPlease update the reminder and try again.",
    }
  if (
    ![account.email, ...account.aliases.map((a) => a.email)].some(
      (s) => s.toLowerCase() === draft.from.email.toLowerCase(),
    )
  )
    return {
      title: '',
      text: "Sorry, you can't send from this address.\n\nPlease change the from address and try again.",
    }
  const t = document.createElement('template')
  t.innerHTML = splitQuote(draft.bodyHtml).body
  t.content.querySelector('.sh-signature')?.remove()
  const body = t.content.textContent ?? ''
  const phrase =
    /\b(?:see attached|(?:is|are) attached|attached to this email|I['’](?:m attaching|ve attached)|I attached|the attached|find (?:\w+ ){0,3}attached)\b|\(attached\)/i.exec(
      body,
    )
  if (!skip.includes('attachments') && !draft.attachments.length && phrase)
    return almost(
      'You wrote "' + phrase[0] + '", and there are no attachments.',
      'attachments',
    )
  const placeholder = t.content.querySelector('.sh-placeholder')?.textContent
  if (!skip.includes('placeholder') && placeholder)
    return {
      title: 'One last thing…',
      text:
        'This message includes a placeholder that hasn\'t been filled in: "' +
        placeholder +
        '"',
      bypass: 'placeholder',
    }
  const variable = /\{[\w ]+\}/.exec(body + ' ' + draft.subject)
  if (!skip.includes('variable') && variable)
    return {
      title: 'One last thing…',
      text: 'You wrote "' + variable[0] + '", and it hasn\'t been replaced.',
      bypass: 'variable',
    }
  return null
}
