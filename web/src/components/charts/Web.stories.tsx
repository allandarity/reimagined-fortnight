import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatDecimal } from '../../lib/format'
import { Web } from './Web'

const meta = { component: Web } satisfies Meta<typeof Web>
export default meta
type Story = StoryObj<typeof meta>

export const Muscles: Story = {
  args: {
    format: formatDecimal,
    nowLabel: 'Last four weeks',
    beforeLabel: 'Before',
    target: { min: 10, max: 20 },
    picked: 'Calves',
    onPick: () => {},
    spokes: [
      ['Chest', 17, 12],
      ['Shoulders', 16, 12],
      ['Triceps', 16, 11],
      ['Lats', 12, 9],
      ['Biceps', 15, 11],
      ['Abs', 0, 0],
      ['Quads', 12.5, 10],
      ['Calves', 4.5, 4],
    ].map(([label, now, before]) => ({ key: String(label), label: String(label), now: Number(now), before: Number(before) })),
  },
}
