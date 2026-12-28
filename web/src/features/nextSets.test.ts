import { expect, it } from 'vitest'
import type { NextSet, NextTarget, PlannedExercise } from '../api/generated'
import { lifts, routines, weekPlan } from '../test/fixtures'
import { groupsOf, planOf, setsOf, stepsOf, volumeOf } from './nextSets'

const target = (weightKg: number, reps: number[], last: [number, number][]): NextTarget => ({
  ...lifts[0]!.nextTarget!,
  weightKg,
  reps,
  lastSets: last.map(([kg, count]) => ({ type: 'NORMAL', weightKg: kg, reps: count })),
})
const set = (kind: NextSet['kind'], weightKg: number, reps: number, type: NextSet['type'] = 'NORMAL'): NextSet => ({
  kind,
  type,
  weightKg,
  reps,
})
const press: PlannedExercise = {
  exercise: lifts[0]!.exercise,
  sets: 4,
  nextTarget: target(60, [12, 10], [[60, 11], [60, 10]]),
  nextSets: [set('TARGET', 60, 12), set('TARGET', 60, 10), set('SAME', 40, 13, 'FAILURE'), set('EXTRA', 40, 10)],
}

it('knows which sets differ from last time', () => {
  expect(stepsOf(press).map(({ isNew }) => isNew)).toEqual([true, false, false, true])
  expect(stepsOf(press)[0]).toMatchObject({ reps: 1, otherWeight: false, before: { reps: 11 } })
})

it('does not call fewer reps at more weight a step back', () => {
  const heavier = { ...press, nextTarget: target(62.5, [9], [[60, 11]]), nextSets: [set('TARGET', 62.5, 9)] }
  expect(stepsOf(heavier)[0]).toMatchObject({ otherWeight: true, reps: 0, isNew: true })
})

it('puts sets at the same weight together, but not a set to failure', () => {
  expect(groupsOf(stepsOf(press)).map((group) => group.length)).toEqual([2, 1, 1])
})

it('knows an extra set that follows one that takes everything', () => {
  expect(stepsOf(press).map(({ fewerThanBefore }) => fewerThanBefore)).toEqual([false, false, false, true])
  const easier = { ...press, nextSets: [set('TARGET', 60, 12), set('EXTRA', 60, 12)] }
  expect(stepsOf(easier)[1]).toMatchObject({ isNew: true, fewerThanBefore: false })
})

it('works next week into a routine', () => {
  const [lower] = routines.routines
  expect(setsOf(planOf(lower!, weekPlan))).toBe(3)
  expect(planOf(lower!)).toBe(lower!.exercises)
  expect(volumeOf([press])).toBeCloseTo(60 * 22 + 40 * 23)
})
