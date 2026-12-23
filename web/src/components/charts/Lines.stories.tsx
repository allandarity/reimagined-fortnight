import type { Meta, StoryObj } from '@storybook/react-vite'
import { formatDecimal } from '../../lib/format'
import { pairColors } from './PairBars'
import { rpeDomain } from './parts'
import { Lines } from './Lines'

const day = 24 * 60 * 60_000
const start = new Date(2026, 8, 1).getTime()
const points = Array.from({ length: 16 }, (_, index) => ({
  x: start + index * 7 * day,
  title: `Week ${index + 1}`,
  values: { a: 60 + index + Math.sin(index) * 6, b: index % 5 === 0 ? null : 70 + Math.cos(index) * 8 },
}))

const meta = { component: Lines } satisfies Meta<typeof Lines>
export default meta
type Story = StoryObj<typeof meta>

export const TwoPeople: Story = {
  args: {
    points,
    format: formatDecimal,
    series: [
      { key: 'a', label: 'You', color: pairColors[0] },
      { key: 'b', label: 'Sam', color: pairColors[1] },
    ],
  },
}
export const Effort: Story = {
  args: {
    dots: true,
    format: formatDecimal,
    domain: rpeDomain([8, 9, 10]),
    series: [{ key: 'rpe', label: 'RPE', color: 'var(--accent)' }],
    points: [8, 9, 9.5, 10, 9].map((rpe, index) => ({ x: String(index + 1), title: `Set ${index + 1}`, values: { rpe } })),
  },
}
