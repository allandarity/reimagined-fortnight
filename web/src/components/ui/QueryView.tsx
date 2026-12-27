import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { errorText } from '../../api/errors'
import { Button } from './Button'
import { ErrorNotice } from './Notice'

interface Props<T> {
  query: UseQueryResult<T, unknown>
  /** What else belongs on the page from the start. Coming in later, it would push down what someone is reading. */
  waitFor?: UseQueryResult<unknown, unknown>[]
  children: (data: T) => ReactNode
}

/** Waiting, failing and showing, the same way everywhere. New filters fade the old answer instead of blanking the page. */
export function QueryView<T>({ query, waitFor = [], children }: Props<T>) {
  // Only for the first answer, also when that is an error. The page can do without while it is tried again
  const waiting = waitFor.some(({ isFetching, isFetched, failureCount }) => isFetching && !isFetched && failureCount === 0)
  if (query.data !== undefined && !waiting) {
    return (
      <div
        aria-busy={query.isPlaceholderData}
        className={`flex min-w-0 flex-col gap-4 transition-opacity ${query.isPlaceholderData ? 'opacity-60' : ''}`}
      >
        {children(query.data)}
      </div>
    )
  }
  if (query.data === undefined && query.isError) {
    return (
      <ErrorNotice action={<Button onClick={() => query.refetch()}>Try again</Button>}>
        {errorText(query.error)}
      </ErrorNotice>
    )
  }
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">Loading</span>
      <div className="h-24 animate-pulse rounded-xl bg-card" />
      <div className="h-80 animate-pulse rounded-xl bg-card" />
    </div>
  )
}
