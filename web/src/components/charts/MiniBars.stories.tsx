import type { Meta, StoryObj } from '@storybook/react-vite'
import { MiniBars } from './MiniBars'

const meta = {
  component: MiniBars,
  decorators: [(Story) => <div className="flex w-24">{Story()}</div>],
} satisfies Meta<typeof MiniBars>
export default meta
type Story = StoryObj<typeof meta>

export const Latest: Story = { args: { values: [62, 70, 0, 74, 81, 66, 90, 30] } }

/** An older week, with the weeks after it. */
export const Earlier: Story = { args: { values: [62, 70, 0, 74, 81, 66, 90, 30], current: 4 } }
