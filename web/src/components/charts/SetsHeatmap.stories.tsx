import type { Meta, StoryObj } from '@storybook/react-vite'
import { addDays } from '../../lib/dates'
import { SetsHeatmap } from './SetsHeatmap'

const weeks = (count: number) => Array.from({ length: count }, (_, index) => addDays('2026-06-29', index * 7))

const history = (count: number) => ({
  weeks: weeks(count),
  setTarget: { min: 10, max: 20 },
  rows: [
    { muscle: 'CHEST' as const, sets: weeks(count).map((_, index) => 8 + ((index * 5) % 16)) },
    { muscle: 'QUADS' as const, sets: weeks(count).map((_, index) => (index * 3) % 14) },
    { muscle: 'FOREARMS' as const, sets: weeks(count).map((_, index) => index % 2) },
  ],
})

const meta = { component: SetsHeatmap } satisfies Meta<typeof SetsHeatmap>
export default meta

export const Quarter: StoryObj<typeof meta> = { args: { history: history(12) } }
/** Too narrow for numbers, so only colour and a tooltip. */
export const HalfYear: StoryObj<typeof meta> = { args: { history: history(26) } }
