import type { Meta, StoryObj } from '@storybook/react-vite'
import { MuscleBars } from './MuscleBars'

const meta = { component: MuscleBars, args: { target: { min: 10, max: 20 } } } satisfies Meta<typeof MuscleBars>
export default meta
type Story = StoryObj<typeof meta>

export const Week: Story = {
  args: {
    rows: [
      { muscle: 'CHEST', sets: 13, previousSets: 25, typicalSets: 16.3 },
      { muscle: 'BICEPS', sets: 5.5, previousSets: 20.5, typicalSets: 18.3 },
      { muscle: 'QUADS', sets: 24, previousSets: 16, typicalSets: 11.3 },
      { muscle: 'ABDUCTORS', sets: 0, previousSets: 3, typicalSets: 2.3 },
    ],
  },
}
