import { civil, DAY, type Instant, type DateSettings } from './calendar.js'
function format(
  d: Instant,
  s: DateSettings,
  options: Intl.DateTimeFormatOptions,
) {
  return new Intl.DateTimeFormat(s.locale ?? 'en-US', {
    timeZone: s.timeZone,
    ...options,
  }).format(d)
}
function dayNumber(d: Instant, s: DateSettings) {
  return Math.floor(+civil(d, s.timeZone) / DAY)
}
const shortMonths = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ')
const time = { hour: 'numeric', minute: '2-digit', hour12: true } as const
export function formatListDate(
  date: Instant,
  now: Instant = Date.now(),
  s: DateSettings = {},
) {
  if (+date === 4e12 || +date === 5e12)
    return +date === 4e12 ? 'Someday' : 'Never'
  const wall = civil(date, s.timeZone),
    month = wall.getUTCMonth() + 1,
    day = wall.getUTCDate(),
    year = wall.getUTCFullYear()
  const today = civil(now, s.timeZone)
  if (Math.floor(+wall / DAY) === Math.floor(+today / DAY)) {
    const hours = wall.getUTCHours(),
      minutes = String(wall.getUTCMinutes()).padStart(2, '0')
    return (hours % 12 || 12) + ':' + minutes + (hours < 12 ? ' AM' : ' PM')
  }
  const us = (s.locale ?? 'en-US') === 'en-US'
  if (year === today.getUTCFullYear()) {
    const name = shortMonths[month - 1]!
    return us ? name + ' ' + day : day + ' ' + name
  }
  return [us ? month : day, us ? day : month, year].join('/')
}
export function formatMessageDate(date: Instant, s: DateSettings = {}) {
  return format(date, s, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZoneName: 'short',
    ...time,
  })
}
export function formatSnoozeBadge(
  date: Instant,
  now: Instant = Date.now(),
  s: DateSettings = {},
) {
  if (+date === 4e12 || +date === 5e12)
    return +date === 4e12 ? 'Someday' : 'Never'
  const delta = dayNumber(date, s) - dayNumber(now, s)
  const day =
    delta === 0
      ? 'Today'
      : delta === 1
        ? 'Tomorrow'
        : format(date, s, { month: 'short', day: 'numeric' })
  return day + ', ' + format(date, s, time)
}
export function formatDuration(ms: number) {
  const abs = Math.abs(ms)
  for (const [div, suffix] of [
    [DAY, 'd'],
    [3600000, 'h'],
    [60000, 'm'],
    [1000, 's'],
  ] as const)
    if (abs >= div) return Math.floor(abs / div) + suffix
  return '0s'
}
export function formatRelative(
  date: Instant,
  now: Instant = Date.now(),
  withSuffix = true,
) {
  const elapsed = +now - +date,
    duration = formatDuration(elapsed)
  return !withSuffix
    ? duration
    : elapsed >= 0
      ? duration + ' ago'
      : 'in ' + duration
}
