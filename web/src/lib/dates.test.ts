import { expect, it } from 'vitest'
import { withinRange } from './dates'

const itself = (day: string) => day

it('counts back whole months, also to a month that is shorter', () => {
  const days = ['2026-02-27', '2026-02-28', '2026-03-01', '2026-05-31']
  expect(withinRange(days, itself, '3m')).toEqual(['2026-02-28', '2026-03-01', '2026-05-31'])
  expect(withinRange(['2025-12-14', '2025-12-15', '2026-12-15'], itself, '1y')).toEqual(['2025-12-15', '2026-12-15'])
})

it('counts back from the last entry, as an old export has nothing in the last months', () => {
  expect(withinRange(['2024-01-01', '2024-05-01'], itself, '3m')).toEqual(['2024-05-01'])
  expect(withinRange(['2024-01-01', '2024-05-01'], itself, 'all')).toHaveLength(2)
  expect(withinRange([], itself, '3m')).toEqual([])
})
