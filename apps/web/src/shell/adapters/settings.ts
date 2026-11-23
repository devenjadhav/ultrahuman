import type { Account } from '@ultrahuman/core'
import { preferences } from '../../data/preferences'
import {
  openSettings,
  settingsIntents,
} from '../../components/settings/controller'
import { settings } from '../../components/settings/store'
import { choices, matrix, type Theme } from '../../components/settings/theme'

const sections: Record<string, string> = {
  SETTINGS: '',
  SIGN_OUT: 'sign-out',
  ADD_ACCOUNT: 'add-account',
  ACCOUNT_SETTINGS: 'accounts',
  ALIAS_SETTINGS_GMAIL: 'aliases',
  SIGNATURE_S: 'signatures',
  GO_TO_SNIPPETS: 'snippets',
  EDIT_PROFILE: 'edit-profile',
  START_TUTORIAL: 'tutorial',
  VERSION_INFO: 'about',
  AUTO_DRAFT_SETTINGS: 'auto-drafts',
  BLOCKED_SENDERS: 'blocked-senders',
  PERSONALIZATION: 'personalization',
  NOTIFICATION_SETTINGS: 'notifications',
  CALENDAR_SETTINGS: 'calendar-accounts',
  IMAGE_SETTINGS: 'images',
  REMINDER_SETTINGS: 'reminders',
  DOWNLOAD_SETTINGS: 'downloads',
  AUTO_LABEL_SETTINGS: 'auto-labels',
  SPLIT_INBOX_SETTINGS: 'split-inbox',
}
export function isSettingsCommand(id: string) {
  return (
    id in sections ||
    id.endsWith('_SETTINGS') ||
    id.startsWith('SET_THEME_') ||
    id === 'TOGGLE_THEME' ||
    id === 'SWITCH_ACCOUNT_N'
  )
}
export function routeSettings(id: string, accountId: string) {
  if (id in sections || id.endsWith('_SETTINGS')) {
    openSettings(
      sections[id] ?? id.slice(0, -9).toLowerCase().replaceAll('_', '-'),
    )
    return true
  }
  if (id === 'TOGGLE_THEME') {
    settingsIntents.dispatch({ type: 'toggleTheme' })
    return true
  }
  if (!id.startsWith('SET_THEME_')) return false
  const [style, mode] = choices(settings.theme(accountId))
  const values: Record<string, Theme> = {
    SET_THEME_STYLE_CLASSIC: matrix.classic[mode],
    SET_THEME_STYLE_SUPERHUMAN: matrix.superhuman[mode],
    SET_THEME_LIGHT: 'light',
    SET_THEME_DARK: 'dark',
    SET_THEME_SNOW: 'snow',
    SET_THEME_CARBON: 'carbon',
  }
  const theme = id.startsWith('SET_THEME_MATCH_')
    ? matrix[style].auto
    : values[id]
  if (!theme) return false
  settings.update(accountId, { theme })
  return true
}

export function migrateAppearance(accounts: Account[]) {
  const { appearance, accountThemesMigrated } = preferences.getState() as
    ReturnType<typeof preferences.getState> & {
      appearance?: Theme
      accountThemesMigrated?: boolean
    }
  if (accountThemesMigrated || !accounts.length) return
  if (
    appearance &&
    Object.values(matrix).some((modes) =>
      Object.values<Theme>(modes).includes(appearance),
    )
  ) {
    for (const account of accounts) {
      if (settings.account(account.id).theme === undefined)
        settings.update(account.id, { theme: appearance })
    }
  }
  // Settings dialogs still read the active account's six-value appearance.
  preferences.setState((state) => ({ ...state, accountThemesMigrated: true }))
}
