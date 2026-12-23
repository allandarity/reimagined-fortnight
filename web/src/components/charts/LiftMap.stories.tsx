import type { Meta, StoryObj } from '@storybook/react-vite'
import { LiftMap, percentScale } from './LiftMap'

const lift = (name: string, x: number, y: number, sessions: number, color: string) => ({
  key: name,
  name,
  x,
  y,
  sessions,
  color,
  details: [{ label: 'volume', value: `${y}%` }],
})
const few = [
  lift('Squat', 6, 20, 40, 'var(--accent)'),
  lift('Bench', 1, -5, 80, 'var(--level)'),
  lift('Deadlift', -12, -40, 25, 'var(--down)'),
  lift('Calf raise', 46, 95, 12, 'var(--accent)'),
]

const meta = {
  component: LiftMap,
  args: {
    noise: 2.5,
    onPick: () => {},
    scale: percentScale(60),
    corners: {
      topLeft: 'More volume, weaker',
      topRight: 'More volume, stronger',
      bottomLeft: 'Less volume, weaker',
      bottomRight: 'Less volume, stronger',
    },
    lifts: few,
  },
} satisfies Meta<typeof LiftMap>
export default meta
type Story = StoryObj<typeof meta>

export const WithNames: Story = {}
export const TooManyForNames: Story = {
  args: {
    lifts: Array.from({ length: 30 }, (_, index) =>
      lift(`Lift ${index}`, ((index * 7) % 40) - 18, ((index * 23) % 110) - 50, 10 + index, 'var(--accent)'),
    ),
  },
}
