import { expect, it } from 'vitest'
import type { WorkoutSummary } from '../api/generated'
import { addDays } from '../lib/dates'
import { workout } from '../test/fixtures'
import { routinesInUse, workoutTips } from './WhatWorks'

/** One workout a day, with this many of ten lifts better than the time before. */
const run = (improved: number[], other: (index: number) => Partial<WorkoutSummary> = () => ({})) =>
  improved.map((liftsImproved, index) => ({
    ...workout,
    id: String(index),
    startedAt: `${addDays('2026-11-02', index)}T10:00:00`,
    liftsCompared: 10,
    liftsImproved,
    averageRpe: 8,
    ...other(index),
  }))
const keys = (workouts: WorkoutSummary[]) => workoutTips(workouts).map((tip) => tip.key)
const steady = Array.from({ length: 15 }, () => 6)

it('has nothing to say when all is well', () => {
  expect(keys(run(steady))).toEqual([])
})

it('notices a dip over several workouts, not one bad day', () => {
  expect(keys(run([...steady.slice(5), 6, 6, 6, 6, 1]))).toEqual([])
  expect(keys(run([...steady.slice(5), 4, 3, 4, 4, 3]))).toEqual(['dip'])
})

it('notices tens that had a rep left, once that happens often', () => {
  expect(keys(run(steady, () => ({ allOutTested: 4, allOutSpare: 0 })))).toEqual([])
  expect(keys(run(steady, () => ({ allOutTested: 4, allOutSpare: 1 })))).toEqual(['effort'])
})

it('points at the routine that goes clearly worse than the best', () => {
  const routine = (index: number) => ({ routine: { id: String(index % 2), name: index % 2 ? 'Upper' : 'Lower' } })
  const workouts = run(Array.from({ length: 20 }, (_, index) => (index % 2 ? 7 : 4)), routine)
  expect(routinesInUse(workouts).map((each) => [each.routine.name, each.beaten])).toEqual([
    ['Upper', 70],
    ['Lower', 40],
  ])
  expect(keys(workouts)).toEqual(['routine'])
})
