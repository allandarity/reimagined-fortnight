import { expect, it } from 'vitest'
import type { ExerciseSession } from '../api/generated'
import { trainedWeeks } from './trainedWeeks'

const session = (day: string, volumeKg: number) => ({ startedAt: `${day}T10:00:00`, volumeKg, workingSets: 2 }) as ExerciseSession

// The 1st of December is a Tuesday
const all = [session('2026-11-24', 100), session('2026-12-01', 200), session('2026-12-04', 300), session('2026-12-21', 400)]

it('counts weeks without the exercise too', () => {
  expect(trainedWeeks(all).map(({ start, sets }) => [start, sets])).toEqual([
    ['2026-11-23', 2],
    ['2026-11-30', 4],
    ['2026-12-07', 0],
    ['2026-12-14', 0],
    ['2026-12-21', 2],
  ])
})

it('starts a period with a whole week, next to the one before', () => {
  const weeks = trainedWeeks(all, all.slice(2))
  expect(weeks[0]).toEqual({ start: '2026-11-30', sets: 4, volumeKg: 500, beforeKg: 100 })
  expect(weeks.map(({ beforeKg }) => beforeKg)).toEqual([100, 500, 0, 0])
})

it('has nothing before the first week ever', () => {
  expect(trainedWeeks(all)[0]!.beforeKg).toBeUndefined()
  expect(trainedWeeks([])).toEqual([])
  expect(trainedWeeks(all, [])).toEqual([])
})
