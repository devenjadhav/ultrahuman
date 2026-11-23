import type { AccountPreferences } from '@ultrahuman/core';

const automaticKey =
  'Automatically add your default reminder to these messages:';
const automaticChoices = {
  AI: 'All messages that need a follow-up',
  EXTERNAL: 'All messages with an external recipient',
  NONE: 'No messages',
} as const;
const leads = {
  60: '1 min before events',
  120: '2 mins before events',
  300: '5 mins before events',
} as const;

/** Keep the settings dialog's text/flag keys and typed picker preferences in sync. */
export function mergePreferences(
  previous: AccountPreferences,
  patch: AccountPreferences,
): AccountPreferences {
  const next = {
    signatures: {},
    removedSplits: [],
    removedSnippets: [],
    splitOrder: [],
    autoLabels: [],
    completed: [],
    ...previous,
    ...patch,
  };
  const flags = { ...previous.flags, ...patch.flags };
  const text = { ...previous.text, ...patch.text };
  const oldReminders = previous.reminders ?? {};
  const priorTime = (patch.text?.time ?? text.time ?? '08:00')
    .split(':')
    .map(Number);
  const days = Number(text.days ?? 2);
  const reminders = {
    hour:
      Number.isInteger(priorTime[0]) &&
      priorTime[0]! >= 0 &&
      priorTime[0]! <= 23
        ? priorTime[0]!
        : 8,
    minute:
      Number.isInteger(priorTime[1]) &&
      priorTime[1]! >= 0 &&
      priorTime[1]! <= 59
        ? priorTime[1]!
        : 0,
    days: Number.isInteger(days) && days >= 1 && days <= 3650 ? days : 2,
    businessDaysOnly: flags.weekdays ?? true,
    triggerCondition:
      text['Reminder condition'] === 'Regardless'
        ? ('REGARDLESS' as const)
        : ('IF_NO_REPLY' as const),
    defaultRemindersTrigger:
      text[automaticKey] === automaticChoices.AI
        ? ('AI' as const)
        : text[automaticKey] === automaticChoices.EXTERNAL
          ? ('EXTERNAL' as const)
          : ('NONE' as const),
  };
  const notifications = {
    email: flags.notifications ?? true,
    sounds: flags.sounds ?? true,
    badge: flags.badge ?? true,
    calendarLeadSeconds:
      text['Notify me:'] === leads[60]
        ? (60 as const)
        : text['Notify me:'] === leads[300]
          ? (300 as const)
          : (120 as const),
  };
  // Older documents can contain a typed value without its corresponding dialog key.
  if (!('time' in text))
    Object.assign(reminders, {
      hour: oldReminders.hour ?? 8,
      minute: oldReminders.minute ?? 0,
    });
  if (!('days' in text)) reminders.days = oldReminders.days ?? 2;
  if (!('weekdays' in flags))
    reminders.businessDaysOnly = oldReminders.businessDaysOnly ?? true;
  if (!('Reminder condition' in text))
    reminders.triggerCondition = oldReminders.triggerCondition ?? 'IF_NO_REPLY';
  if (!(automaticKey in text))
    reminders.defaultRemindersTrigger =
      oldReminders.defaultRemindersTrigger ?? 'NONE';
  if (!('notifications' in flags))
    notifications.email = previous.notifications?.email ?? true;
  if (!('sounds' in flags))
    notifications.sounds = previous.notifications?.sounds ?? true;
  if (!('badge' in flags))
    notifications.badge = previous.notifications?.badge ?? true;
  if (!('Notify me:' in text))
    notifications.calendarLeadSeconds =
      previous.notifications?.calendarLeadSeconds ?? 120;
  Object.assign(reminders, patch.reminders);
  Object.assign(notifications, patch.notifications);
  Object.assign(flags, {
    weekdays: reminders.businessDaysOnly,
    notifications: notifications.email,
    sounds: notifications.sounds,
    badge: notifications.badge,
  });
  Object.assign(text, {
    days: String(reminders.days),
    time: [reminders.hour, reminders.minute]
      .map((v) => String(v).padStart(2, '0'))
      .join(':'),
    'Reminder condition':
      reminders.triggerCondition === 'REGARDLESS'
        ? 'Regardless'
        : 'If no reply',
    [automaticKey]: automaticChoices[reminders.defaultRemindersTrigger],
    'Notify me:': leads[notifications.calendarLeadSeconds],
  });
  for (const key of [
    'recentPicks',
    'experiments',
    'toggles',
    'calendar',
    'signatures',
  ] as const) {
    if (patch[key])
      Object.assign(next, { [key]: { ...previous[key], ...patch[key] } });
  }
  return { ...next, flags, text, notifications, reminders };
}
