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

const goal = { from: Date.UTC(2026, 9, 1), start: 84, target: 80, due: Date.UTC(2027, 0, 1), label: '80 kg' }
const later = { ...goal, target: 78, due: Date.UTC(2027, 3, 1), label: '78 kg' }
export const WayToAGoal: StoryObj<typeof meta> = { args: { goals: [goal, later], goalLook: 'path' } }
export const GoalAsALevel: StoryObj<typeof meta> = { args: { goals: [goal], goalLook: 'level' } }
export const GoalsInSteps: StoryObj<typeof meta> = { args: { goals: [goal, later], goalLook: 'steps' } }
