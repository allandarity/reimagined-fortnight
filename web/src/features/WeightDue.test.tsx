import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { getBodyWeightsQueryKey } from '../api/generated/@tanstack/react-query.gen'
import { usePerson } from '../lib/person'
import { useOwnWeights } from './WeightDue'

vi.mock('../lib/person', () => ({ usePerson: vi.fn() }))

it("does not take your weight for a friend's, also when it was loaded before", () => {
  const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } })
  const own = { entries: [{ date: '2026-12-20', weightKg: 82, trendKg: 82 }] }
  queryClient.setQueryData(getBodyWeightsQueryKey(), own)
  const { result, rerender } = renderHook(useOwnWeights, {
    wrapper: ({ children }) => <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>,
  })
  expect(result.current.data).toEqual(own)
  vi.mocked(usePerson).mockReturnValue('77777777-7777-4777-8777-777777777777')
  rerender()
  expect(result.current.data).toBeUndefined()
})
