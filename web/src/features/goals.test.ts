import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Goal } from '../api/generated'
import { goalRows } from '../components/charts/goalMarks'
import { squat } from '../test/fixtures'
import { describeGoal, describePace, doneShare, formatAt, isBehind, isReady } from './goals'

beforeEach(() => vi.useFakeTimers({ now: new Date(2026, 11, 30), toFake: ['Date'] }))
afterEach(() => vi.useRealTimers())

/** 100 kg for 6 is an estimated 1RM of 120, and half of the time has passed. */
const goal: Goal = {
  id: 'a', exercise: squat, weightKg: 100, reps: 6, months: 6, startsOn: '2026-09-30', dueOn: '2027-04-01',
  targetKg: 120, startKg: 108, currentKg: 111,
}

it('says how far it is in the kilos of the goal, not of the estimated 1RM', () => {
  expect(formatAt(goal, goal.currentKg)).toBe('92.5 kg × 6')
  expect(describeGoal(goal)).toEqual({ left: '7.5 kg to go, 3 months left', pace: '2.5 kg behind pace' })
  expect(doneShare(goal)).toBe(0.25)
})

it('does not count an estimate as reached', () => {
  const ready = { ...goal, currentKg: 121 }
  expect([isReady(ready), isBehind(ready)]).toEqual([true, false])
  expect(describeGoal({ ...ready, reachedOn: '2026-12-20' }).left).toBe('Reached on 20 Dec 2026')
})

it('has nothing done yet for a lift that was past the goal before and slipped', () => {
  expect(doneShare({ ...goal, startKg: 130, currentKg: 110 })).toBe(0)
  expect(isBehind({ ...goal, startKg: 130, currentKg: 110 })).toBe(true)
})

it('goes down for losing weight', () => {
  const lose: Goal = { ...goal, exercise: undefined, reps: undefined, weightKg: 76, targetKg: 76, startKg: 80, currentKg: 76.5 }
  expect(doneShare(lose)).toBe(0.875)
  expect(describeGoal(lose).pace).toBe('1.5 kg ahead of pace')
})

it('says what the pace is based on, but not on the first day', () => {
  expect(describePace(goal)).toBe('Now 92.5 kg × 6. An even pace would be 95 kg × 6 today, so you are 2.5 kg behind pace.')
  expect(describePace({ ...goal, startsOn: '2026-12-30', dueOn: '2027-06-30', startKg: 111 })).toBe(
    'Starts today, so there is no pace to go by yet.',
  )
})

it('counts as on pace within a kilo, or within a quarter of a small goal', () => {
  const close = { ...goal, currentKg: 113.04 }
  expect(describePace(close)).toBe('Now 94.2 kg × 6. An even pace would be 95 kg × 6 today, so you are on pace, give or take 1 kg.')
  expect(isBehind(close)).toBe(false)
  // From 98 kg, so 99 kg is even and half a kilo is the margin
  expect(isBehind({ ...goal, startKg: 117.6, currentKg: 118.2 })).toBe(false)
  expect(isBehind({ ...goal, startKg: 117.6, currentKg: 117.96 })).toBe(true)
})

it('asks for nothing on a chart before the first day, and for the next goal once one is due', () => {
  const marks = [
    { from: 10, due: 20, target: 110, label: 'first', start: 100 },
    { from: 10, due: 30, target: 130, label: 'later' },
  ]
  expect([5, 15, 25, 35].map((x) => goalRows(marks, x, String).map(({ value }) => value))).toEqual([[], ['110', '105'], ['130'], []])
  // One that is still to start leaves the chart to the one before it
  const future = Date.now() + 1000
  expect(goalRows([{ ...marks[0]!, due: future }, { ...marks[1]!, due: 2 * future }], 1.5 * future, String)).toEqual([])
})
