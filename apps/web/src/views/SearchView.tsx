import { SearchResultHeader } from '../components/search'
import { useList, useSyncStatus } from '../data/hooks'
export function SearchView({
  query,
  accountId,
}: {
  query: string
  accountId: string
}) {
  const list = useList(accountId, `search:${query}`)
  const sync = useSyncStatus()
  return (
    <SearchResultHeader
      {...list}
      query={query}
      offline={sync.phase === 'offline'}
    />
  )
}
