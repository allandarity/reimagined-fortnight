import type { Meta, StoryObj } from '@storybook/react-vite'
import { RecordBadge, TrendBadge, VerdictBadge } from './Badges'

const meta = { component: TrendBadge } satisfies Meta<typeof TrendBadge>
export default meta
type Story = StoryObj<typeof meta>

export const Climbing: Story = { args: { trend: 'CLIMBING', changePercent: 4.7 } }
export const Holding: Story = { args: { trend: 'HOLDING', changePercent: -0.7 } }
export const Slipping: Story = { args: { trend: 'SLIPPING', changePercent: -10.2 } }
export const New: Story = { args: { trend: 'NEW' } }
export const Verdicts: Story = {
  args: { trend: 'NEW' },
  render: () => (
    <div className="flex flex-col gap-2">
      <VerdictBadge comparison={{ verdict: 'UP', changePercent: 2.6, volumeKg: 1200 }} />
      <VerdictBadge comparison={{ verdict: 'SAME', changePercent: 0, volumeKg: 1200 }} />
      <VerdictBadge comparison={{ verdict: 'DOWN', changePercent: -3.3, volumeKg: 1200 }} />
      <VerdictBadge comparison={{ verdict: 'FIRST', volumeKg: 1200 }} />
      <RecordBadge>Heaviest weight</RecordBadge>
    </div>
  ),
}
