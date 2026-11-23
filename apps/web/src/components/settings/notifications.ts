import type { ServerEvent } from '@ultrahuman/core'
import { notify } from '../../data/runtime'
import { settings } from './store'
import { native } from './theme'
/** Pass as Runtime's notifier at boot, including before any settings dialog mounts. */
export function notifyWithSettings(
  event: Extract<ServerEvent, { type: 'notification' }>,
) {
  const prefs = settings.notificationPreferences(event.accountId)
  if (!prefs.email) return
  if (
    !native() &&
    typeof Notification !== 'undefined' &&
    Notification.permission === 'granted'
  ) {
    new Notification(event.title, { body: event.body, silent: !prefs.sounds })
    return
  }
  notify(event)
}
