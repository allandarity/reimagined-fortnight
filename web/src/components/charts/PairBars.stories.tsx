import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatEstimate } from '../../lib/format'
import { PairBars } from './PairBars'

const meta = { component: PairBars } satisfies Meta<typeof PairBars>
export default meta
type Story = StoryObj<typeof meta>

export const Lifts: Story = {
  args: {
    names: ['You', 'Sam'],
    format: formatEstimate,
    shortened: 2,
    rows: [
      { key: 'squat', label: 'Squat (Barbell)', values: [150, 168] },
      { key: 'press', label: 'Overhead Press (Barbell)', values: [72, 56.5] },
      { key: 'deadlift', label: 'Deadlift (Barbell)', values: [157, null] },
    ],
  },
}
