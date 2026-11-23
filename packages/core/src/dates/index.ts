import {
  civil,
  DAY,
  resolveWall,
  type DateSettings,
  type Instant,
} from './calendar.js'
export type { DateSettings, Instant } from './calendar.js'
export interface NaturalDate {
  date: Date
  kind: 'absolute' | 'relative' | 'preset'
  matchedText: string
  confidence: number
}
const days = 'sunday monday tuesday wednesday thursday friday saturday'.split(
  ' ',
)
const months =
  'january february march april may june july august september october november december'.split(
    ' ',
  )
const clockPattern =
  /(?:^|\s+(?:at\s+)?)(noon|midnight|\d{1,2}(?::\d{2})?\s*[ap]m|\d{1,2}:\d{2})$/
function clock(s: string): [number, number] | null {
  if (s === 'noon' || s === 'midnight') return [s === 'noon' ? 12 : 0, 0]
  const m = /^(\d{1,2})(?::(\d{2}))?\s*([ap]m)?$/.exec(s)
  if (!m) return null
  const hour = Number(m[1]),
    minute = Number(m[2] ?? 0)
  if (minute > 59 || hour > (m[3] ? 12 : 23) || (m[3] && !hour)) return null
  return [m[3] ? (hour % 12) + (m[3] === 'pm' ? 12 : 0) : hour, minute]
}
function similar(a: string, b: string): boolean {
  if (a.length < 4 || Math.abs(a.length - b.length) > 1) return false
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const drop = (s: string) => s.slice(0, i) + s.slice(i + 1)
    if (
      drop(a) === b ||
      drop(b) === a ||
      drop(a) === drop(b) ||
      a.slice(0, i) + a.charAt(i + 1) + a.charAt(i) + a.slice(i + 2) === b
    )
      return true
  }
  return false
}
export function parseNaturalDate(
  input: string,
  settings: DateSettings & { now?: Instant } = {},
): NaturalDate | null {
  const now = new Date(settings.now ?? Date.now()),
    zone = settings.timeZone
  if (!Number.isFinite(+now)) return null
  const today = civil(now, zone),
    wall = new Date(today)
  let s = input.trim().toLowerCase().replace(/\s+/g, ' ')
  const namedHours: Record<string, string> = {
    dawn: '6am',
    breakfast: '8am',
    midday: 'noon',
    lunch: 'noon',
    teatime: '3pm',
    dinner: '7pm',
    dusk: '9pm',
  }
  s = s.replace(
    /\b(dawn|breakfast|midday|lunch|teatime|dinner|dusk)$/,
    (name) => namedHours[name]!,
  )
  const d = settings.defaults ?? {},
    morning = d.morningHour ?? 8
  let confidence = 1
  const result = (date: Date, kind: NaturalDate['kind']): NaturalDate | null =>
    Number.isFinite(+date) && +date > +now
      ? { date, kind, matchedText: input.trim(), confidence }
      : null
  const at = (delta: number, h = morning, m = d.morningMinute ?? 0) => {
    wall.setTime(+today + delta * DAY)
    wall.setUTCHours(h, m, 0, 0)
    return resolveWall(wall, zone, +now)
  }
  if (/^\d{4}-\d\d-\d\d(?:t|$)/.test(s)) {
    const m =
      /^(\d{4})-(\d\d)-(\d\d)(?:t(\d\d):(\d\d)(?::(\d\d)(?:\.(\d{1,3}))?)?(z|[+-]\d\d:\d\d)?)?$/.exec(
        s,
      )
    if (!m) return null
    wall.setUTCFullYear(+m[1]!, +m[2]! - 1, +m[3]!)
    wall.setUTCHours(
      Number(m[4] ?? morning),
      Number(m[5] ?? 0),
      Number(m[6] ?? 0),
      Number((m[7] ?? '').padEnd(3, '0')),
    )
    if (
      wall.getUTCMonth() !== +m[2]! - 1 ||
      wall.getUTCDate() !== +m[3]! ||
      Number(m[5]) > 59 ||
      Number(m[6]) > 59 ||
      Number(m[4]) > 23
    )
      return null
    return result(
      m[8] ? new Date(input.trim()) : resolveWall(wall, zone, +now),
      'absolute',
    )
  }
  const rel =
    /^(?:in )?(\d+|a|an)\s*(m|min(?:ute)?s?|h|hours?|d|days?|w|weeks?)$/.exec(s)
  if (rel) {
    const n = Number(rel[1]) || (rel[1]?.startsWith('a') ? 1 : 0),
      unit = rel[2]![0]
    if (!Number.isSafeInteger(n) || n > 1e7) return null
    if (unit === 'm' || unit === 'h')
      return result(
        new Date(+now + n * (unit === 'm' ? 60000 : 3600000)),
        'relative',
      )
    wall.setUTCDate(wall.getUTCDate() + n * (unit === 'w' ? 7 : 1))
    return Number.isFinite(+wall)
      ? result(resolveWall(wall, zone), 'relative')
      : null
  }
  if (['forever', 'someday', 'never', 'whenever', 'meh', 'shrug'].includes(s))
    return result(new Date(s === 'never' ? 5e12 : 4e12), 'preset')
  if (s === 'later' || s === 'a few hours') {
    const wall = civil(+now + 4 * 3600000, zone)
    wall.setUTCMinutes(0, 0, 0)
    return result(resolveWall(wall, zone, +now), 'preset')
  }
  const namedTime = /^(this|tomorrow|monday) (morning|afternoon)$/.exec(s)
  if (namedTime) {
    const delta =
      namedTime[1] === 'this'
        ? 0
        : namedTime[1] === 'tomorrow'
          ? 1
          : (8 - today.getUTCDay()) % 7 || 7
    const hour = namedTime[2] === 'morning' ? morning : 13
    const minute = namedTime[2] === 'morning' ? (d.morningMinute ?? 0) : 0
    const date = at(delta, hour, minute)
    return result(+date > +now ? date : at(delta + 1, hour, minute), 'preset')
  }
  const suffix = clockPattern.exec(s)
  const time = suffix ? clock(suffix[1]!) : [morning, d.morningMinute ?? 0]
  if (!time) return null
  if (suffix) s = s.slice(0, suffix.index)
  const occurrence = (delta: number, period: number) => {
    const first = at(delta, time[0], time[1])
    return +first > +now ? first : at(delta + period, time[0], time[1])
  }
  if (!s) return suffix ? result(occurrence(0, 1), 'absolute') : null
  const dow = today.getUTCDay(),
    until = (weekday: number) => (weekday - dow + 7) % 7 || 7
  if (s === 'later today') {
    const later = civil(+now + 3 * 3600000, zone)
    later.setTime(Math.ceil(+later / 1800000) * 1800000)
    return result(
      later.getUTCDate() !== today.getUTCDate() ||
        later.getUTCHours() >= (d.cutoffHour ?? 21)
        ? at(1)
        : resolveWall(later, zone, +now),
      'preset',
    )
  }
  if (['eod', 'tonight', 'end of day', 'eow'].includes(s)) {
    const delta = s === 'eow' ? (5 - dow + 7) % 7 : 0,
      h = d.eveningHour ?? 18
    const first = at(delta, h, 0)
    return result(
      +first > +now ? first : at(delta + (s === 'eow' ? 7 : 1), h, 0),
      'preset',
    )
  }
  const presets: Record<string, number> = {
    tomorrow: 1,
    tmrw: 1,
    'this weekend': until(6),
    'next weekend': until(6),
    'next week': until(settings.weekStartsOn ?? 1),
  }
  if (Object.hasOwn(presets, s))
    return result(at(presets[s]!, time[0], time[1]), 'preset')
  if (s === 'next month' || s === 'next quarter') {
    wall.setUTCMonth(
      s === 'next month'
        ? wall.getUTCMonth() + 1
        : 3 * (1 + Math.floor(wall.getUTCMonth() / 3)),
      1,
    )
    wall.setUTCHours(time[0]!, time[1]!, 0, 0)
    return result(resolveWall(wall, zone), 'preset')
  }
  const name = s.replace(/^next /, '')
  let weekday = days.findIndex(
    (day) => name === day || name === day.slice(0, 3),
  )
  if (weekday < 0) {
    weekday = days.findIndex((day) => similar(name, day))
    confidence = 0.8
  }
  if (weekday >= 0)
    return result(at(until(weekday), time[0], time[1]), 'absolute')
  confidence = 1
  const md =
    /^([a-z]+) (\d{1,2})(?:,? (\d{4}))?$/.exec(s) ??
    /^(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?$/.exec(s)
  if (!md) return null
  let month = /^\d/.test(md[1]!)
    ? Number(md[1]) - 1
    : months.findIndex((m) => m === md[1] || m.slice(0, 3) === md[1])
  let day = Number(md[2])
  if (
    settings.locale &&
    s.includes('/') &&
    new Intl.DateTimeFormat(settings.locale, {
      month: 'numeric',
      day: 'numeric',
    }).formatToParts(today)[0]?.type === 'day'
  )
    [month, day] = [day - 1, month + 1]
  if (month < 0 || month > 11 || day < 1 || day > 31) return null
  const year = md[3] ? Number(md[3]) : today.getUTCFullYear()
  for (let y = year; y <= year + (md[3] ? 0 : 8); y++) {
    wall.setUTCFullYear(y, month, day)
    wall.setUTCHours(time[0]!, time[1]!, 0, 0)
    if (wall.getUTCMonth() !== month) continue
    const found = result(resolveWall(wall, zone, +now), 'absolute')
    if (found) return found
  }
  return null
}
// Picker aliases have different rounding from the original free-text API.
export function parsePickerDate(
  input: string,
  settings: DateSettings & { now?: Instant; businessDaysOnly?: boolean } = {},
): NaturalDate | null {
  const now = new Date(settings.now ?? Date.now())
  if (!Number.isFinite(+now)) return null
  const wall = civil(now, settings.timeZone)
  const matchedText = input.trim()
  const morning = settings.defaults?.morningHour ?? 8,
    minute = settings.defaults?.morningMinute ?? 0
  let phrase = matchedText
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/^on /, '')
    .replace(/(\d)(st|nd|rd|th)\b/g, '$1')
  const result = (kind: NaturalDate['kind']) => {
    const date = resolveWall(wall, settings.timeZone, +now)
    return +date > +now ? { date, kind, matchedText, confidence: 1 } : null
  }
  if (phrase === 'next year') {
    wall.setUTCFullYear(wall.getUTCFullYear() + 1, 0, 1)
    wall.setUTCHours(morning, minute, 0, 0)
    return result('preset')
  }
  const relative =
    /^(?:in )?(\d+|a|an)\s*(weekdays?|days?|d|weeks?|w|fortnights?|months?|years?)$/.exec(
      phrase,
    )
  if (relative) {
    const count =
      relative[1] === 'a' || relative[1] === 'an' ? 1 : Number(relative[1])
    if (!count || count > 3650) return null
    const unit = relative[2]!
    if (unit.startsWith('month') || unit.startsWith('year')) {
      const date = wall.getUTCDate()
      wall.setUTCMonth(
        wall.getUTCMonth() + count * (unit.startsWith('year') ? 12 : 1),
        1,
      )
      const last = new Date(
        Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth() + 1, 0),
      ).getUTCDate()
      wall.setUTCDate(Math.min(date, last))
    } else if (
      unit.startsWith('weekday') ||
      (settings.businessDaysOnly && unit.startsWith('d'))
    ) {
      for (let left = count; left;) {
        wall.setUTCDate(wall.getUTCDate() + 1)
        if (wall.getUTCDay() % 6) left--
      }
    } else {
      wall.setUTCDate(
        wall.getUTCDate() +
          count *
            (unit.startsWith('w') ? 7 : unit.startsWith('fortnight') ? 14 : 1),
      )
    }
    wall.setUTCHours(morning, minute, 0, 0)
    return result('relative')
  }
  if (phrase === 'later today') phrase = 'a few hours'
  phrase = phrase
    .replace(
      /^(\d{1,2}) (?:of )?([a-z]+)\b/,
      (original, day: string, month: string) =>
        months.some((m) => m === month || m.slice(0, 3) === month)
          ? month + ' ' + day
          : original,
    )
    .replace(/^at (?=\d)/, '')
    .replace(/^(\d{1,2})(\d{2})$/, '$1:$2')
    .replace(/^(\d{1,2})$/, '$1:00')
  const daylight =
    /^(?:(today|tomorrow|(?:next )?[a-z]+) )?(morning|afternoon|evening|night)$/.exec(
      phrase,
    )
  if (daylight) {
    const h =
      daylight[2] === 'morning'
        ? morning
        : daylight[2] === 'afternoon'
          ? 13
          : (settings.defaults?.eveningHour ?? 18)
    phrase =
      (daylight[1] ?? 'today') +
      ' ' +
      h +
      ':' +
      String(daylight[2] === 'morning' ? minute : 0).padStart(2, '0')
  }
  if (/^today(?: |$)/.test(phrase)) {
    const when =
      phrase === 'today'
        ? [morning, minute]
        : clock(phrase.slice(6).replace(/^at /, ''))
    if (!when) return null
    wall.setUTCHours(when[0]!, when[1]!, 0, 0)
    return result('absolute')
  }
  const parsed = parseNaturalDate(phrase, settings)
  return parsed && { ...parsed, matchedText }
}
export interface Preset {
  id: string
  label: string
  date: Date
  keyHint: string
}
function preset(label: string, date: Date): Preset {
  return {
    id: label.toLowerCase().replaceAll(' ', '-'),
    label,
    date,
    keyHint: 'Enter',
  }
}
export interface PresetSettings extends DateSettings {
  mode?: 'snooze' | 'remind'
  reminderDays?: number
  businessDaysOnly?: boolean
  lastUsed?: { label: string; date: Instant }
  scheduledFor?: Instant
}
function includePrevious(
  rows: Preset[],
  now: Instant,
  s: PresetSettings,
  send = false,
) {
  const previous = s.lastUsed
  if (
    !previous ||
    +previous.date <= +now ||
    (send &&
      (rows.some((p) => p.label === previous.label) ||
        +previous.date === Number(s.scheduledFor)))
  )
    return rows
  return [preset('last used', new Date(previous.date)), ...rows]
}
export function getSnoozePresets(now: Instant, settings: PresetSettings = {}) {
  const weekend =
    civil(now, settings.timeZone).getUTCDay() % 6 === 0
      ? 'next weekend'
      : 'this weekend'
  if (settings.mode === 'remind') {
    const n = settings.reminderDays ?? 2
    if (!Number.isInteger(n) || n < 1 || n > 3650)
      throw new RangeError('Invalid reminder days')
    const wall = civil(now, settings.timeZone)
    for (let left = n; left > 0;) {
      wall.setUTCDate(wall.getUTCDate() + 1)
      if (!settings.businessDaysOnly || wall.getUTCDay() % 6 !== 0) left--
    }
    wall.setUTCHours(
      settings.defaults?.morningHour ?? 8,
      settings.defaults?.morningMinute ?? 0,
      0,
      0,
    )
    const label =
      'in ' +
      n +
      ' ' +
      (settings.businessDaysOnly ? 'weekday' : 'day') +
      (n === 1 ? '' : 's')
    return includePrevious(
      [
        preset(label, resolveWall(wall, settings.timeZone)),
        ...['tomorrow', 'on Monday', weekend].map((l) =>
          preset(
            l,
            parseNaturalDate(l === 'on Monday' ? 'monday' : l, {
              ...settings,
              now,
            })!.date,
          ),
        ),
      ],
      now,
      settings,
    )
  }
  return includePrevious(
    ['tomorrow', 'next week', weekend, 'someday', 'never'].map((label) =>
      preset(
        label,
        label === 'someday'
          ? new Date(4e12)
          : label === 'never'
            ? new Date(5e12)
            : parseNaturalDate(label, { ...settings, now })!.date,
      ),
    ),
    now,
    settings,
  )
}
export function getSendLaterPresets(
  now: Instant,
  settings: PresetSettings = {},
) {
  const local = civil(now, settings.timeZone),
    today = local.getUTCHours() < 4
  const labels = [
    today ? 'this morning' : 'tomorrow morning',
    today ? 'this afternoon' : 'tomorrow afternoon',
  ]
  if (local.getUTCDay() !== 0) labels.push('Monday morning')
  return includePrevious(
    labels.map((label, i) => {
      const wall = new Date(local)
      const delta = i === 2 ? (8 - local.getUTCDay()) % 7 || 7 : Number(!today)
      wall.setUTCDate(wall.getUTCDate() + delta)
      wall.setUTCHours(
        i === 1 ? 13 : (settings.defaults?.morningHour ?? 8),
        i === 1 ? 0 : (settings.defaults?.morningMinute ?? 0),
        0,
        0,
      )
      return preset(label, resolveWall(wall, settings.timeZone))
    }),
    now,
    settings,
    true,
  )
}
export * from './format.js'
