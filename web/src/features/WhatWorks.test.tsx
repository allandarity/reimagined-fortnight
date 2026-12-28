import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import type { LiftStatus, PlannedExercise, Routine, WorkoutSummary } from '../api/generated'
import { addDays } from '../lib/dates'
import { lifts, routines, stuckPress, workout } from '../test/fixtures'
import { renderPage } from '../test/render'
import { Improve } from './Improve'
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

const [lower] = routines.routines as [Routine]
const upper: Routine = {
  ...lower,
  id: 'upper',
  name: 'Upper A',
  exercises: [stuckPress, lifts[1]!].map((lift) => ({ ...lift, sets: 2, nextSets: [] })),
}
const lift = (name: string, allOutSpare: number, allOutTested: number): LiftStatus => ({
  ...lifts[0]!,
  exercise: { ...lifts[0]!.exercise, id: name, name },
  allOutSpare,
  allOutTested,
})

async function show(...given: Parameters<typeof workoutTips>) {
  renderPage(<Improve tips={workoutTips(...given)} />)
  return within(await screen.findByRole('list', { name: 'What to improve' })).getAllByRole('listitem')
}

it('says which lifts hold a routine back, for the ones in use', async () => {
  const tips = await show(run(steady), [], { routines: [lower, upper, { ...upper, id: 'old', current: false }] })
  expect(tips).toHaveLength(1)
  expect(tips[0]).toHaveTextContent('Upper A1 lift needs workOverhead Press (Barbell) is down 3.1%. Go for 52.5 kg × 7.')
})

it('names a lift once, in the routine that comes first', async () => {
  const stuck: PlannedExercise = { ...upper.exercises[1]!, trend: 'HOLDING', nextTarget: { ...stuckPress.nextTarget!, weightKg: 105 } }
  const later = { ...upper, id: 'later', name: 'Upper B', lastDone: '2026-12-15', exercises: [upper.exercises[0]!, stuck] }
  const tips = await show(run(steady), [], { nextId: 'upper', routines: [later, upper] })
  expect(tips).toHaveLength(2)
  expect(tips[0]).toHaveTextContent('Upper A1 lift needs workOverhead Press (Barbell) is down')
  expect(tips[1]).toHaveTextContent('Upper B1 lift needs workSquat (Barbell) is stuck. Go for 105 kg × 7.')
  expect(tips[1]).not.toHaveTextContent('Overhead Press')
})

it('names the lifts whose tens had a rep left, the clearest first', async () => {
  const tips = await show(run(steady), [lift('Row', 1, 6), lift('Curl', 3, 6), lift('Press', 5, 6), lift('Once', 1, 1)])
  expect(tips).toHaveLength(1)
  expect(tips[0]).toHaveTextContent(
    'One rep more on the first setThe next set got as many reps, so these tens had one left: Press (5 of 6) and Curl (3 of 6).',
  )
})

it('shows how many workouts there were in the weeks it is about', async () => {
  // Four a week, and one in every other week
  const days = [0, 1, 7, 8, 9, 10, 14, 21, 22, 23, 24, 28, 35, 36, 37, 38, 42, 49, 50, 51, 52, 56]
  const [often] = await show(days.map((day) => ({ ...workout, id: String(day), startedAt: `${addDays('2026-11-02', day)}T10:00:00` })))
  expect(often).toHaveTextContent('Keep to 3 workouts a weekThe last full weeks had 2, 4, 1, 4, 1, 4, 1 and 4.')
})

it('leaves a steady four or five a week alone', () => {
  const days = Array.from({ length: 8 }, (_, week) => [0, 1, 2, 3, ...(week % 2 ? [4] : [])].map((day) => week * 7 + day)).flat()
  expect(keys([...days, 56].map((day) => ({ ...workout, startedAt: `${addDays('2026-11-02', day)}T10:00:00` })))).toEqual([])
})

it('ranks the routines in use, with those that can not be compared last', () => {
  const names = ['Upper', 'Lower', 'New']
  const workouts = run(
    Array.from({ length: 21 }, (_, index) => [7, 4, 0][index % 3]!),
    (index) => ({
      routine: { id: String(index % 3), name: names[index % 3]! },
      ...(index % 3 === 2 && { liftsCompared: 0 }),
    }),
  )
  expect(routinesInUse(workouts).map((each) => [each.routine.name, each.beaten])).toEqual([
    ['Upper', 70],
    ['Lower', 40],
    ['New', null],
  ])
  expect(routinesInUse([])).toEqual([])
  expect(workoutTips([])).toEqual([])
})
