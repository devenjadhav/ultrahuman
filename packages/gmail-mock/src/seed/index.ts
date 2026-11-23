import { receipt } from './receipt.ts'
import { parseMail, type Box } from '../model.ts'
export interface SeedOptions {
  seed?: number
  threads?: number
  user?: string
  now?: number | Date
}
export const names = [
  'Mira Chen',
  'Jon Bell',
  'Nora Ali',
  'Luca Rossi',
  'Ada Ward',
  'Sam Park',
  'Inez Silva',
]
export const address = (name: string) =>
  name + ' <' + name.toLowerCase().replace(' ', '.') + '@example.org>'
const userLabels = [
  'Work',
  'Work/Clients',
  'Personal',
  'Receipts',
  'Travel',
  'Newsletters',
]
const colors = [
  '#4986e7',
  '#a4c2f4',
  '#b9e4d0',
  '#ffad47',
  '#a479e2',
  '#fb4c2f',
]
const system =
  'INBOX SENT DRAFT SPAM TRASH STARRED IMPORTANT UNREAD CATEGORY_PERSONAL CATEGORY_SOCIAL CATEGORY_PROMOTIONS CATEGORY_UPDATES CATEGORY_FORUMS CHAT'.split(
    ' ',
  )
export function seedMailbox({
  seed = 42,
  threads = 600,
  user = 'you@example.com',
  now = Date.now(),
}: SeedOptions = {}): Box {
  if (
    !Number.isSafeInteger(threads) ||
    threads < 0 ||
    !Number.isFinite(seed) ||
    !Number.isFinite(Number(now))
  )
    throw new RangeError('Invalid mailbox seed options')
  const rand = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32
  const box: Box = {
    user,
    seq: 10000,
    cursor: 1,
    floor: 1,
    history: [],
    messages: {},
    labels: {},
    drafts: {},
    threadHistory: {},
  }
  system.forEach((id) => (box.labels[id] = { id, name: id, type: 'system' }))
  userLabels.forEach((name, i) => {
    const id = 'Label_' + (i + 1)
    box.labels[id] = {
      id,
      name,
      type: 'user',
      color: { backgroundColor: colors[i]!, textColor: '#ffffff' },
      labelListVisibility: 'labelShow',
      messageListVisibility: 'show',
    }
  })
  for (let i = 0; i < threads; i++) {
    const kind = i % 10
    const project = [
      'Navigation refresh',
      'Account switching',
      'Offline search',
      'Keyboard shortcuts',
      'Calendar preview',
      'Message rendering',
    ][Math.floor(i / 10) % 6]!
    const venue = [
      'North Pier',
      'Cedar House',
      'Union Square',
      'East Hall',
      'the studio',
    ][Math.floor(rand() * 5)]
    const topic = [
      'Saturday lunch at ' + venue,
      'Review notes for ' + venue,
      'Field Notes · issue ' + (i + 1),
      'Your receipt for order ' + (80000 + i),
      'Invitation: planning at ' + venue,
      '[orbit/web] ' + project + ' (#' + (120 + i) + ')',
      'Linear · ' + project + ' moved to In Progress',
      'Slack · ' + names[i % names.length] + ' mentioned you in #launch',
      'Train itinerary to ' + venue,
      'Checking in about ' + venue,
    ][kind]
    const subject =
      i === 10
        ? ''
        : i === 11
          ? 'موعد اجتماع الفريق 🌙'
          : i === 12
            ? 'Launch review — ' +
              'accessibility, typography and release readiness '.repeat(5)
            : topic
    const at =
      Number(now) -
      Math.floor(rand() * (90 * 86400000 - 4 * 3600000)) -
      4 * 3600000
    const chain = [0, 1, 9].includes(kind) ? 2 + Math.floor(rand() * 4) : 1
    const participants = Array.from(
      { length: kind === 1 ? 2 + Math.floor(rand() * 6) : 1 },
      (_, k) => address(names[(i + k) % names.length]!),
    )
    const sender = [
      participants[0],
      participants[0],
      'Field Notes <letters@fieldnotes.example>',
      'Billing <receipts@stripe.example>',
      participants[0],
      'GitHub <notifications@github.example>',
      'Linear <updates@linear.example>',
      'Slack <mention@slack.example>',
      'Rail Desk <tickets@rail.example>',
      participants[0],
    ][kind]
    let thread = '',
      parent = '',
      previous = ''
    for (let j = 0; j < chain; j++) {
      const id = (++box.seq).toString(16)
      thread ||= id
      const date = at + j * 3600000
      const sent = j % 2 === 1
      const draft = i % 43 === 9 && j === chain - 1
      const labels = draft
        ? ['DRAFT']
        : [
            sent
              ? 'SENT'
              : i % 37 === 7
                ? 'SPAM'
                : i % 41 === 5
                  ? 'TRASH'
                  : 'INBOX',
            'Label_' + [3, 2, 6, 4, 1, 1, 1, 1, 5, 3][kind],
            [
              'CATEGORY_PERSONAL',
              'CATEGORY_PERSONAL',
              'CATEGORY_PROMOTIONS',
              'CATEGORY_UPDATES',
              'CATEGORY_UPDATES',
              'CATEGORY_FORUMS',
              'CATEGORY_UPDATES',
              'CATEGORY_SOCIAL',
              'CATEGORY_UPDATES',
              'CATEGORY_PERSONAL',
            ][kind]!,
          ]
      if (i % 11 === 6 && labels.includes('INBOX'))
        labels.splice(labels.indexOf('INBOX'), 1)
      if (kind === 1 && !draft) labels.push('Label_1')
      if (!draft && !sent && rand() < 0.44) labels.push('UNREAD')
      if (!draft && rand() < 0.12) labels.push('STARRED')
      if (!draft && rand() < 0.25) labels.push('IMPORTANT')
      const note = j
        ? [
            'Could we move it to Thursday? I can bring the revised drawings.',
            'Thursday works for me. Shall we meet by the entrance?',
            'Perfect, see you then!',
            'I’ve added it to my calendar.',
          ][j - 1]!
        : [
            'Are you free for lunch this weekend? I reserved a table at ' +
              venue +
              '.',
            'The client sent their comments. Could you review the new layout before Thursday?',
            'This week in Field Notes: a walk through ' +
              venue +
              ' and a conversation with the architect.',
            'We received your payment. Thanks for your order.',
            'Please join us for the quarterly planning session.',
            'Mira requested your review on ' +
              project.toLowerCase() +
              '. The preview includes the changes we discussed on Tuesday.',
            'Sam moved ' +
              project +
              ' into review and attached the latest screenshots.',
            'Nora mentioned you: can we share the preview today?',
            'Your ticket is ready. Please keep your booking reference handy.',
            'How did your visit to ' + venue + ' go?',
          ][kind]!
      let html = '<p>' + note + '</p>'
      if (previous)
        html +=
          '<div class="gmail_quote">On ' +
          new Date(date - 3600000).toUTCString() +
          ' wrote:<blockquote>' +
          previous +
          '</blockquote></div>'
      if (kind === 2)
        html =
          '<style>article{max-width:600px}</style><article><h1>Field Notes</h1>' +
          html +
          '<img width="1" height="1" src="https://metrics.example/open/' +
          id +
          '"></article>'
      if (kind === 3)
        html +=
          '<table><tr><td>Design subscription</td><td>$24.00</td></tr></table>'
      if (i === 12 || i === 22)
        html +=
          '<p>A closer look at the materials and construction.</p>'.repeat(2200)
      const extra: string[] = []
      if (i % 50 === 3)
        extra.push(
          'Content-Type: application/pdf\r\nContent-Disposition: attachment; filename="receipt.pdf"\r\nContent-Transfer-Encoding: base64\r\n\r\n' +
            receipt(80000 + i),
        )
      if (kind === 4) {
        const stamp = (ms: number) =>
          new Date(ms)
            .toISOString()
            .replace(/[-:]/g, '')
            .replace(/\.\d+Z/, 'Z')
        extra.push(
          'Content-Type: text/calendar; method=REQUEST\r\nContent-Disposition: attachment; filename="invite.ics"\r\n\r\nBEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Orbit//EN\r\nMETHOD:REQUEST\r\nBEGIN:VEVENT\r\nUID:' +
            id +
            '@mock\r\nDTSTAMP:' +
            stamp(date) +
            '\r\nDTSTART:' +
            stamp(date + 86400000) +
            '\r\nDTEND:' +
            stamp(date + 88200000) +
            '\r\nORGANIZER:mailto:calendar@example.org\r\nATTENDEE:mailto:' +
            user +
            '\r\nSUMMARY:Quarterly planning\r\nEND:VEVENT\r\nEND:VCALENDAR',
        )
      }
      if (i % 50 === 2) {
        html += '<img src="cid:portrait">'
        extra.push(
          'Content-Type: image/png\r\nContent-ID: <portrait>\r\nContent-Disposition: inline; filename="portrait.png"\r\nContent-Transfer-Encoding: base64\r\n\r\niVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAB0ElEQVR4nA3LoRFFAAAA0D+AAQxgAAMYwAAGECQnSE6QnCA5QXLCS06QnCCZ7Xv9/X6FoBAWokJcSAppISvkharQFobCXNgKR+Eu/H6loBSWolJcSkppKSvlparUlobSXNpKR+kuv1ALamEtqsW1pJbWslpeq2ptbajNta121O76C42gETaiRtxIGmkja+SNqtE2hsbc2BpH426+0Ak6YSfqxJ2kk3ayTt6pOm1n6MydrXN07u4LvaAX9qJe3Et6aS/r5b2q1/aG3tzbekfv7r8wCkbhKBrFo2SUjrJRPqpG7WgYzaNtdIzu8QuTYBJOokk8SSbpJJvkk2rSTobJPNkmx+SevrAIFuEiWsSLZJEuskW+qBbtYljMi21xLO7lC6tgFa6iVbxKVukqW+WratWuhtW82lbH6l6/QEBIRExCSkZORcvAzMbB7Qu7YBfuol28S3bpLtvlu2rX7obdvNt2x+7ev3AKTuEpOsWn5JSeslN+qk7taTjNp+10nO7zC5fgEl6iS3xJLuklu+SX6tJehst82S7H5b6+8Age4SN6xI/kkT6yR/6oHu1jeMyP7XE87ucLr+AVvqJX/Epe6St75a/q1b6G1/zaXsfrfv0BUl+LEB9C/cQAAAAASUVORK5CYII=',
        )
      }
      const alt =
        'Content-Type: multipart/alternative; boundary="alt"\r\n\r\n--alt\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n' +
        note +
        '\r\n--alt\r\nContent-Type: text/html; charset=utf-8\r\n\r\n' +
        html +
        '\r\n--alt--'
      const mime = extra.length
        ? 'Content-Type: multipart/mixed; boundary="mixed"\r\n\r\n--mixed\r\n' +
          [alt, ...extra].join('\r\n--mixed\r\n') +
          '\r\n--mixed--'
        : alt
      const raw = [
        'From: ' + (sent || draft ? user : sender),
        'To: ' + (sent || draft ? participants[0] : user),
        ...(participants.length > 1
          ? ['Cc: ' + participants.slice(1).join(', ')]
          : []),
        'Subject: ' + (j ? 'Re: ' : '') + subject,
        'Date: ' + new Date(date).toUTCString(),
        'Message-ID: <' + id + '@mock>',
        ...(parent
          ? [
              'In-Reply-To: <' + parent + '@mock>',
              'References: <' + thread + '@mock>',
            ]
          : []),
        ...(kind === 2
          ? ['List-Unsubscribe: <mailto:leave@fieldnotes.example>']
          : []),
        'MIME-Version: 1.0',
        mime,
      ].join('\r\n')
      box.messages[id] = parseMail(Buffer.from(raw), id, thread, labels, date)
      box.threadHistory[thread] = '1'
      if (draft) box.drafts['r' + id] = id
      parent = id
      previous = note
    }
  }
  return box
}
