import type { Meta, StoryObj } from '@storybook/react-vite'
import { DotsAndTrend } from './DotsAndTrend'

const DAY = 86_400_000

const meta = {
  component: DotsAndTrend,
  args: {
    valueLabel: 'Weigh-in',
    trendLabel: 'Trend',
    format: (value) => `${value.toFixed(1)} kg`,
    points: Array.from({ length: 60 }, (_, index) => ({
      time: Date.UTC(2026, 9, 1) + index * DAY,
      value: 84 - index * 0.03 + Math.sin(index * 1.7) * 0.7,
      trend: 84 - index * 0.03,
    })),
  },
} satisfies Meta<typeof DotsAndTrend>
export default meta

export const BodyWeight: StoryObj<typeof meta> = {}
export const WithRecords: StoryObj<typeof meta> = {
  args: { points: meta.args.points.map((point, index) => ({ ...point, record: index % 20 === 5 })) },
}
export const OnePoint: StoryObj<typeof meta> = { args: { points: meta.args.points.slice(0, 1) } }

const goal = { from: Date.UTC(2026, 9, 5), due: Date.UTC(2026, 10, 10), target: 83, label: 'Reached', below: true, reached: true }
export const WithGoals: StoryObj<typeof meta> = {
  args: { goals: [goal, { ...goal, reached: false, due: Date.UTC(2026, 11, 20), start: 83.8, target: 81, label: '81 kg by 20 Dec 2026' }] },
}
export const WithAGoalFarAhead: StoryObj<typeof meta> = {
  args: { goals: [{ ...goal, reached: false, due: Date.UTC(2027, 10, 1), start: 83.8, target: 88, label: '88 kg by 1 Nov 2027', below: false }] },
}
