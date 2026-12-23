import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { lifts, muscleHistory, stuckPress } from '../test/fixtures'
import { renderPage } from '../test/render'
import { ExercisesPage } from './ExercisesPage'

const server = {
  'GET /progress/lifts': () => [stuckPress, lifts[1]],
  'GET /progress/muscles?weeks=13': () => muscleHistory,
}

it('says what to try with the lifts that are stuck, and only those', async () => {
  renderPage(<ExercisesPage view="current" onView={() => {}} />, server)
  const tips = within(await screen.findByRole('list', { name: 'What to improve' })).getAllByRole('listitem')
  expect(tips).toHaveLength(1)
  expect(tips[0]).toHaveTextContent('Do earlier in the workout: Overhead Press (Barbell)')
})

it('can group the lifts by muscle, and remembers that', async () => {
  renderPage(<ExercisesPage view="current" onView={() => {}} />, server)
  await userEvent.click(await screen.findByRole('button', { name: 'By muscle' }))
  const shoulders = await screen.findByRole('table', { name: 'Lifts for shoulders' })
  expect(shoulders).toHaveTextContent('Do it earlier, it usually comes 7th')
  expect(shoulders).toHaveTextContent('88%650 kg × 9')
  expect(screen.getByText(/6 sets a week/)).toHaveTextContent('6 sets a week, below 10. 0 of 1 climbing.')
  expect(localStorage.getItem('version-exercises')).toBe('muscles')
})
