import type { Meta, StoryObj } from '@storybook/react-vite'
import { LoadReps } from './LoadReps'

const sets = Array.from({ length: 60 }, (_, index) => {
  const reps = 5 + (index % 8)
  return { reps, weightKg: 84 / (1 + reps / 30) - (index % 5) * 2.5, day: '2026-12-01', recent: index % 3 > 0 }
})

const meta = { component: LoadReps } satisfies Meta<typeof LoadReps>
export default meta
type Story = StoryObj<typeof meta>

export const Typical: Story = { args: { sets, bestE1rmKg: 84 } }
