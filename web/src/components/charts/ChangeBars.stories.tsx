import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatPercent } from '../../lib/format'
import { ChangeBars } from './ChangeBars'

const change = (label: string, percent: number) => ({ key: label, label, percent, value: formatPercent(percent) })

const meta = { component: ChangeBars } satisfies Meta<typeof ChangeBars>
export default meta
type Story = StoryObj<typeof meta>

export const Mixed: Story = {
  args: {
    changes: [
      change('Deadlift (Barbell)', 15.2),
      change('Leg Extension (Machine)', 5.1),
      change('Seated Cable Row - V Grip (Cable)', 0),
      change('Overhead Press (Barbell)', -2.5),
      change('Romanian Deadlift (Barbell)', -18),
    ],
  },
}
export const OneBigJump: Story = {
  args: { changes: [change('Seated Calf Raise', 60), change('Squat (Barbell)', 2.5), change('T Bar Row', -1)] },
}
