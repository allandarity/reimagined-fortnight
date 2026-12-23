import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatWhole } from '../../lib/format'
import { Columns } from './Columns'

const points = [72, 64, 81, 0, 90, 76, 58].map((value, index) => ({
  key: String(index),
  label: `Week ${index + 1}`,
  title: `Week ${index + 1}`,
  value,
}))

const meta = { component: Columns } satisfies Meta<typeof Columns>
export default meta
type Story = StoryObj<typeof meta>

export const WithMean: Story = { args: { points, valueLabel: 'sets', format: formatWhole, reference: 63 } }
export const OneOfThem: Story = {
  args: { points, valueLabel: 'sets', format: formatWhole, highlight: '4', height: 160, onPick: () => {} },
}
