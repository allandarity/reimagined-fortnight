import type { Meta, StoryObj } from '@storybook/react-vite'
import { addDays } from '../../lib/dates'
import { TrainingCalendar } from './TrainingCalendar'

const until = '2026-12-21'
const days = new Map(
  Array.from({ length: 180 }, (_, index) => index)
    .filter((index) => index % 7 !== 3 && index % 3 !== 1)
    .map((index) => [addDays(until, -index), { sets: 8 + ((index * 7) % 28) }]),
)

const meta = { component: TrainingCalendar } satisfies Meta<typeof TrainingCalendar>
export default meta
type Story = StoryObj<typeof meta>

export const HalfAYear: Story = {
  args: { until, weeks: 53, days, link: (day, look) => <a href={`#${day}`} aria-label={day} {...look} /> },
}
