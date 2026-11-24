import { useEffect, useRef } from 'react'
import type { Account, ListId } from '@ultrahuman/core'
import { settings } from '../components/settings/store'
import {
  useRuntime,
  useMailbox,
  useUnreadCounts,
  useLabels,
  useCatalog,
} from '../data/hooks'
import { useCommand } from '../commands/shortcuts'
import { endpoints } from '../data/api/endpoints'
import { listTitle } from '../components/thread-list/model'
import { nativeApi } from './platform'
import type { DeepLink } from '../../../desktop/src/native-api'

export function useNative(
  account: Account,
  multiple: boolean,
  list: ListId,
  page: string,
  link: (event: DeepLink) => void,
  zero: boolean,
  calendarLabel?: string,
) {
  const native = nativeApi(),
    runtime = useRuntime(),
    box = useMailbox()
  const counts = useUnreadCounts()
  const labels = useLabels(account.id),
    { splits } = useCatalog(account.id)
  const count = counts[list] ?? 0
  const label =
    page === 'calendar'
      ? (calendarLabel ?? '📆 Week')
      : page === 'settings'
        ? 'Settings'
        : page === 'compose'
          ? 'Draft'
          : listTitle(list, labels, splits)
  const title =
    label +
    (count && !['calendar', 'compose', 'settings'].includes(page)
      ? ' (' + count + ')'
      : '') +
    ' - ' +
    (multiple || page === 'calendar' ? account.email : 'Ultrahuman')
  const theme = settings.theme(account.id)
  const help = useCommand('SHORTCUTS_HELP')
  const latest = useRef(link)
  latest.current = link
  useEffect(() => {
    document.title = title
    void native?.setTabTitle(title).catch(box.error)
  }, [native, title, box])
  useEffect(() => {
    void native
      ?.setBackdropState({ theme, isImageVisible: zero })
      .catch(box.error)
  }, [native, theme, zero, box])
  useEffect(() => {
    if (!native) return
    const off = [
      native.onDeepLink((event) => latest.current(event)),
      native.onNotificationClick((event) =>
        latest.current({ type: 'thread', ...event }),
      ),
      native.onKeyboardShortcuts(() => help()),
      native.onPowerEvent((event) => {
        if (event === 'resume' || event === 'online') {
          runtime.refresh(box)
          box.backgroundRead(endpoints.sync(box.id), () => box.sync())
          runtime.modifiers.recover()
        }
      }),
    ]
    return () => off.forEach((dispose) => dispose())
  }, [native, runtime, box, help])
}
