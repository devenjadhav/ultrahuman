import { useEffect, useLayoutEffect, useRef, type Ref, type RefObject } from 'react'
import { useThreadRow } from '../data/hooks'
import {
  ThreadPane,
  type ThreadPaneController,
  type ThreadPaneProps,
  type ComposeKind,
} from '../components/thread-pane'
import { ListView, useThreadListController, type ListViewProps } from '../components/thread-list'
import { SearchBar, useSearchController } from '../components/search'
import { SearchView } from './SearchView'

export interface ReplyRequest {
  threadId: string
  kind: ComposeKind
  popped: boolean
}
export function MailView({
  list,
  reader,
  readerRef,
  thread,
  request,
  composeVisible,
}: {
  list: ListViewProps
  reader: RefObject<ThreadPaneController>
  readerRef: Ref<ThreadPaneController>
  thread: ThreadPaneProps | null
  request: ReplyRequest | null
  composeVisible: boolean
}) {
  const search = useSearchController()
  const messages = useThreadRow(thread?.threadId ?? '')?.messages
  const controller = useThreadListController(list.listId)
  const listPane = useRef<HTMLDivElement>(null)
  const readerVisible = !!thread
  const previousReader = useRef(readerVisible)
  useLayoutEffect(() => {
    if (listPane.current) listPane.current.inert = readerVisible || composeVisible
    if (
      previousReader.current &&
      !readerVisible &&
      !composeVisible &&
      !search.active &&
      document.activeElement === document.body
    ) {
      controller?.focus()
      listPane.current
        ?.querySelector<HTMLElement>('[role="grid"]')
        ?.focus({ preventScroll: true })
    }
    previousReader.current = readerVisible
  }, [readerVisible, composeVisible, search.active, controller])
  const applied = useRef<ReplyRequest | null>(null)
  useEffect(() => {
    if (
      request &&
      applied.current !== request &&
      thread?.threadId === request.threadId &&
      messages &&
      reader.current
    ) {
      applied.current = request
      reader.current[request.kind]()
    }
  }, [request, thread?.threadId, messages, reader])
  return (
    <>
      <div
        ref={listPane}
        className="shell-list"
        data-behind-reader={readerVisible && !composeVisible ? '' : undefined}
        hidden={readerVisible || composeVisible}
      >
        {search.active && <SearchBar />}
        {search.active && search.resultQuery && (
          <SearchView query={search.resultQuery} accountId={list.accountId} />
        )}
        {(!search.active || (search.resultQuery && !search.semantic)) && (
          <ListView {...list} />
        )}
      </div>
      {thread && <ThreadPane {...thread} ref={readerRef} />}
    </>
  )
}
