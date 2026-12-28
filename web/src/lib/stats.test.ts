import { expect, it } from 'vitest'
import { changePercent, estimateOneRepMax, mean, median } from './stats'

it('takes the middle, or halfway between the two in the middle', () => {
  expect(median([3, 1, 2])).toBe(2)
  expect(median([4, 1, 3, 2])).toBe(2.5)
  expect(median([10, 9])).toBe(9.5)
})

it('has no change from nothing', () => {
  expect(changePercent(120, 100)).toBeCloseTo(20)
  expect(changePercent(120, 0)).toBeNull()
  expect(changePercent(120)).toBeNull()
  expect(mean([])).toBe(0)
})

it('estimates the 1RM like the api does, see LiftTest', () => {
  expect(estimateOneRepMax({ weightKg: 100, reps: 1 })).toBe(100)
  expect(estimateOneRepMax({ weightKg: 90, reps: 10 })).toBeCloseTo(120)
  expect(estimateOneRepMax({ weightKg: 60, reps: 13 })).toBeNull()
  expect(estimateOneRepMax({ weightKg: null, reps: 8 })).toBeNull()
})
