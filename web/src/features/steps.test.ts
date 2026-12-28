import { expect, it } from 'vitest'
import type { StepDay } from '../api/generated'
import { addDays } from '../lib/dates'
import { byWeek, countReached, lowestWeekday, stepTips, streakOf } from './steps'

/** A Monday. */
const TODAY = '2026-12-28'
const GOAL = 8000

/** The days up to and with yesterday, unless it ends today. Null is a day that wasn't filled in. */
function walked(steps: (number | null)[], { goal = GOAL, until = addDays(TODAY, -1) } = {}): StepDay[] {
  return steps.flatMap((count, index) =>
    count == null ? [] : [{ date: addDays(until, index - steps.length + 1), steps: count, goal, reached: count >= goal }],
  )
}
const tips = (days: StepDay[], goal = GOAL) => stepTips({ days, goal }, TODAY).map(({ title, todo }) => [title, todo])

it('does not count today as missed before it is over', () => {
  const now = new Date()
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  expect(countReached(walked([9000, 5000, 3000], { until: today }))).toEqual({ reached: 1, of: 2 })
  expect(countReached(walked([9000, 5000, 8000], { until: today }))).toEqual({ reached: 2, of: 3 })
})

it('counts days in a row until one was missed or not filled in', () => {
  expect(streakOf(walked([9000, 5000, 9000, 9000]), TODAY)).toBe(2)
  expect(streakOf(walked([9000, null, 9000]), TODAY)).toBe(1)
  expect(streakOf(walked([9000, 9000, 2000], { until: TODAY }), TODAY)).toBe(2)
  // Yesterday can still be filled in, but a miss is a miss
  expect(streakOf(walked([9000, 9000, null]), TODAY)).toBe(2)
  expect(streakOf(walked([9000, 9000, 100]), TODAY)).toBe(0)
})

it('keeps a week without any days', () => {
  const days = [...walked([9000], { until: '2026-12-07' }), ...walked([9000], { until: '2026-12-21' })]
  expect(byWeek(days, 26).map((week) => [week.start, week.days.length])).toEqual([
    ['2026-12-07', 1],
    ['2026-12-14', 0],
    ['2026-12-21', 1],
  ])
})

it('says how far it still is today', () => {
  expect(tips(walked([5500], { until: TODAY }))[0]).toEqual(['Today', '2,500 to go'])
})

it('points at the weekday that falls short, once there are three of it', () => {
  // Four weeks that end on a Sunday
  const week = [9000, 9000, 9000, 9000, 9000, 9000, 5000]
  expect(tips(walked([...week, ...week]))).toEqual([['Keep this up', undefined]])
  const days = walked([...week, ...week, ...week])
  expect(lowestWeekday(days, TODAY)).toMatchObject({ label: 'Sunday', average: 5000 })
  expect(tips(days)).toEqual([['Sundays', '+3,000 steps']])
})

it('fits the goal to what someone walks', () => {
  const steps = [4000, 4500, 5000, 5200, 5400, 5600, 5800, 6000, 6200, 6400, 6600, 9000]
  expect(tips(walked(steps))).toEqual([['Lower your goal for now', '6,000 a day']])
  expect(tips(walked(steps, { goal: 4000 }), 4000)).toEqual([['Raise your goal', '6,000 a day']])
  // Around 7,000 is enough, so nobody is sent on from there
  expect(tips(walked(steps.map((count) => count + 5000)))).toEqual([['Keep this up', undefined]])
})
