import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatDecimal } from '../../lib/format'
import { UsualBars } from './UsualBars'

const meta = { component: UsualBars } satisfies Meta<typeof UsualBars>
export default meta
type Story = StoryObj<typeof meta>

export const AgainstUsual: Story = {
  args: {
    format: formatDecimal,
    valueLabel: 'Sets this week',
    usualLabel: 'Mean of the four weeks before',
    rows: [
      { key: '1', label: '1–5 reps', value: 2, usual: 10 },
      { key: '6', label: '6–8 reps', value: 27, usual: 32 },
      { key: '9', label: '9–12 reps', value: 36, usual: 55.5 },
    ],
  },
}
