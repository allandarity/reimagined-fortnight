import type { GoalLook } from '../components/charts/goalMarks'
import { useVersion } from './Versions'

const versions = [
  { value: 'charts', label: 'On the charts' },
  { value: 'board', label: 'Board' },
  { value: 'plan', label: 'Year plan' },
] as const

/**
 * Three ways to do goals, to pick one from. On the charts: no page of their own, only where the lift is. Board: a page with a tile per
 * goal. Year plan: a page with a lift per row and 3, 6 and 12 months next to each other.
 */
export const useGoalVersion = () => useVersion('goals', versions)

const looks: Record<(typeof versions)[number]['value'], GoalLook> = { charts: 'path', board: 'level', plan: 'steps' }
export const useGoalLook = () => looks[useGoalVersion()[0]]
