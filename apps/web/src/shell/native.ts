import { useEffect, useRef } from 'react'
import type { Account, ListId } from '@ultrahuman/core'
import { useTheme } from '@ultrahuman/ui/theme'
import {
  useRuntime,
  useMailbox,
  useUnreadCounts,
  useLabels,
  useCatalog,
} from '../data/hooks'
import { useCommand } from '../commands/shortcuts'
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
) {
  const native = nativeApi(),
    runtime = useRuntime(),
    box = useMailbox()
  const counts = useUnreadCounts(),
    inbox = counts.inbox ?? counts.INBOX ?? 0
  const labels = useLabels(account.id),
    { splits } = useCatalog(account.id)
  const count = counts[list] ?? 0
  const label =
    page === 'calendar'
      ? '📆 Week'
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
  const { theme } = useTheme(),
    help = useCommand('SHORTCUTS_HELP')
  const latest = useRef(link)
  latest.current = link
  useEffect(() => {
    void native
      ?.setAccount({ id: account.id, email: account.email })
      .catch(box.error)
  }, [account.id, account.email, native, box])
  useEffect(() => {
    document.title = title
    void native?.setTabTitle(title).catch(box.error)
  }, [native, title, box])
  useEffect(() => {
    void native?.setBadge(inbox ? String(inbox) : '').catch(box.error)
  }, [native, inbox, box])
  useEffect(() => {
    void native?.setTheme(theme).catch(box.error)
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
          void box.sync().catch(box.error)
          runtime.modifiers.recover()
        }
      }),
    ]
    return () => off.forEach((dispose) => dispose())
  }, [native, runtime, box, help])
}
