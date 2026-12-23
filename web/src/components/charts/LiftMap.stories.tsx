import type { Meta, StoryObj } from '@storybook/react-vite'
import { LiftMap } from './LiftMap'

const meta = { component: LiftMap } satisfies Meta<typeof LiftMap>
export default meta
type Story = StoryObj<typeof meta>

export const Typical: Story = {
  args: {
    noise: 2.5,
    onPick: () => {},
    lifts: [
      ['Squat', 6, 98, 40, 'var(--accent)'],
      ['Bench', 1, 91, 80, 'var(--level)'],
      ['Deadlift', -12, 78, 25, 'var(--down)'],
      ['Calf raise', 46, 100, 12, 'var(--accent)'],
    ].map(([name, change, ofBest, sessions, color]) => ({
      key: String(name),
      name: String(name),
      change: Number(change),
      ofBest: Number(ofBest),
      sessions: Number(sessions),
      color: String(color),
      details: [{ label: 'of your best', value: `${ofBest}%` }],
    })),
  },
}
