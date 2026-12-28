import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatWhole } from '../../lib/format'
import { GoalColumns } from './GoalColumns'

const meta = { component: GoalColumns } satisfies Meta<typeof GoalColumns>
export default meta
type Story = StoryObj<typeof meta>

/** A day that wasn't filled in, and a goal that went up. */
export const Steps: Story = {
  args: {
    valueLabel: 'steps',
    format: formatWhole,
    points: [6200, 7400, null, 9100, 7600, 8800].map((value, index) => {
      const goal = index < 4 ? 7000 : 8000
      return { key: String(index), label: `Day ${index + 1}`, title: `Day ${index + 1}`, value, goal, reached: value != null && value >= goal }
    }),
  },
}
