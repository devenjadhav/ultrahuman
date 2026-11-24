// Spec 09 §4, DateFormat.exactFriendly / exactFriendlyOmitTime (page.js:137706).
export function snoozeNotice(
  at: number | null,
  onlyIfNoReply = true,
  count = 1,
  now = new Date(),
) {
  if (at === null)
    return count === 1 ? 'Reminder removed.' : 'Reminders removed.'
  const date = new Date(at)
  const time = date.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
  })
  let when: string
  if (at === 4e12) when = 'Someday'
  else if (at === 5e12) when = 'Never'
  else if (date.toDateString() === now.toDateString()) when = time
  else {
    const nextWeek = new Date(now)
    nextWeek.setHours(0, 0, 0, 0)
    nextWeek.setDate(nextWeek.getDate() + 7)
    const omitTime = date.getHours() === 8 && date.getMinutes() === 0
    const day = date.getDate()
    const suffix =
      day >= 11 && day <= 13
        ? 'th'
        : (['th', 'st', 'nd', 'rd'][day % 10] ?? 'th')
    when = date.toLocaleString('en-US', { month: 'long' }) + ' ' + day + suffix
    if (date < nextWeek)
      when =
        date.toLocaleString('en-US', { weekday: 'long' }) +
        (omitTime ? ', ' : ' ') +
        when
    else if (date.getFullYear() !== now.getFullYear())
      when += ', ' + date.getFullYear()
    if (!omitTime) when += ', ' + time
  }
  return 'Reminder set: ' + when + (onlyIfNoReply ? ' if no reply.' : '.')
}
