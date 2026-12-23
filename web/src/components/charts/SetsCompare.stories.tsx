import type { Meta, StoryObj } from '@storybook/react-vite'
import { SetsCompare } from './SetsCompare'

const set = (weightKg: number, reps: number) => ({ type: 'NORMAL', weightKg, reps }) as const

const meta = { component: SetsCompare } satisfies Meta<typeof SetsCompare>
export default meta
type Story = StoryObj<typeof meta>

export const OneSetMore: Story = {
  args: { now: [set(91.5, 10), set(91.5, 6), set(68, 9)], before: [set(89, 10), set(89, 7)] },
}
