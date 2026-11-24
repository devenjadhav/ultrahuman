import { useEffect, useState } from 'react'
import { useStore } from 'zustand'
import type { Contact } from '@ultrahuman/core'
import { useList, useMailbox, useSearch } from '../../data/hooks'
import { endpoints } from '../../data/api/endpoints'

export function recentThreadsQuery(email: string) {
  const address = email.trim().toLowerCase()
  const value = /[\s(),;{}"\\]/.test(address)
    ? JSON.stringify(address)
    : address
  return `from:${value} OR to:${value}`
}
type Entry = { contact?: Contact; time: number }
const profiles = new WeakMap<
  ReturnType<typeof useMailbox>,
  Map<string, Entry>
>()
export function useContactProfile(email: string, accountId?: string) {
  const box = useMailbox(accountId)
  const query = recentThreadsQuery(email)
  const list = useList(box.id, `search:${query}`)
  return useProfileDetails(email, box, query, list)
}

// The pane keys its subtree by contact, so useSearch starts with the requested
// query even while its normal input debounce is active.
export function usePaneProfile(email: string) {
  const box = useMailbox()
  const query = recentThreadsQuery(email)
  const list = useSearch(query)
  return useProfileDetails(email, box, query, list)
}
export function useAddressContact(email: string, box: ReturnType<typeof useMailbox>) {
  const address = email.trim().toLowerCase()
  const cache = profiles.get(box) ?? new Map<string, Entry>()
  profiles.set(box, cache)
  const [result, setResult] = useState<{
    box: typeof box
    address: string
    error?: string
  }>()
  useEffect(() => {
    const cached = cache.get(address)
    if (cached && Date.now() - cached.time < 60000) return
    const controller = new AbortController()
    box.api
      .get<Contact[]>(endpoints.contacts(box.id, address), controller.signal)
      .then((items) => {
        if (controller.signal.aborted) return
        cache.set(address, {
          contact: items.find((item) => item.email.toLowerCase() === address),
          time: Date.now(),
        })
        setResult({ box, address })
      })
      .catch((e) => {
        if (!controller.signal.aborted)
          setResult({ box, address, error: String(e) })
      })
    return () => controller.abort()
  }, [address, box, cache])
  const contact = cache.get(address)?.contact
  const error = result?.box === box && result.address === address ? result.error : undefined
  return { contact, error, loading: !cache.has(address) && !error }
}
function useProfileDetails(
  email: string,
  box: ReturnType<typeof useMailbox>,
  query: string,
  list: ReturnType<typeof useList>,
) {
  const { contact, loading, error } = useAddressContact(email, box)
  const threads = useStore(box.store, (s) => s.threads)
  const recentThreads = list.ids
    .slice(0, 5)
    .flatMap((id) => (threads[id] ? [threads[id]!] : []))
  return {
    contact,
    recentThreads,
    threadCount: list.total,
    lastInteractionAt:
      contact?.lastInteractionAt ?? recentThreads[0]?.lastMessageAt,
    loading: loading && !list.error,
    mailLoading: !list.loaded && !list.error,
    error: error || list.error,
    query,
  }
}
