import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { lifts, muscleHistory, squat, stuckPress } from '../test/fixtures'
import { renderPage } from '../test/render'
import { ExercisesPage, type LiftFilters } from './ExercisesPage'

const server = {
  'GET /progress/lifts': () => [stuckPress, lifts[1]],
  'GET /progress/muscles?weeks=13': () => muscleHistory,
}
const page = (filters: LiftFilters = {}, onFilters = vi.fn()) => <ExercisesPage filters={filters} onFilters={onFilters} />

it('says what to try with the lifts that are stuck, each with its own numbers', async () => {
  renderPage(page(), server)
  const tips = await screen.findByRole('list', { name: 'What to improve' })
  expect(tips).toHaveTextContent("These 10s weren't 10s")
  expect(within(tips).getAllByRole('link')).toHaveLength(1)
  expect(tips).toHaveTextContent('Overhead Press (Barbell)3 of 5 sets')
})

it('shows strength next to volume, per muscle', async () => {
  renderPage(page({ muscle: 'SHOULDERS' }), server)
  const shoulders = await screen.findByRole('table', { name: 'Lifts for shoulders' })
  expect(shoulders).toHaveTextContent('One more rep on set 1: 3 of 5 sets at RPE 10 had one left')
  expect(shoulders).toHaveTextContent('1,200 kg+200 kg (+20%)')
  expect(shoulders.closest('section')).toHaveTextContent(
    '6 sets a week, below 10. 0 of 1 climbing. 1,200 kg a week, +200 kg (+20%) against the four weeks before.',
  )
  expect(screen.queryByRole('table', { name: 'Lifts for quads' })).not.toBeInTheDocument()
})

it('goes from all muscles to one, and keeps the other filters', async () => {
  const onFilters = vi.fn()
  renderPage(page({ show: 'climbing' }, onFilters), server)
  const muscles = await screen.findByRole('navigation', { name: 'Muscles' })
  await userEvent.click(within(muscles).getByRole('button', { name: /^Quads/ }))
  expect(onFilters).toHaveBeenCalledWith({ show: 'climbing', muscle: 'QUADS' })
  expect(within(muscles).getByRole('button', { name: 'All muscles' })).toBeVisible()
})

it('shows the lift you pick beside the list', async () => {
  renderPage(page(), {
    ...server,
    [`GET /exercises/${squat.id}`]: () => ({ exercise: { ...squat, secondaryMuscles: [] }, sessions: [], records: [], repBests: [] }),
  })
  const list = await screen.findByRole('list', { name: 'Lifts for quads' })
  expect(list).toHaveTextContent('Squat (Barbell)')
  await userEvent.click(within(list).getByRole('button', { name: /^Squat/ }))
  expect(await screen.findByRole('link', { name: 'Everything about it' })).toHaveAttribute('href', `/exercises/${squat.id}`)
  expect(screen.getByText('102.5 kg × 8, 8')).toBeVisible()
  // The list stays as it was
  expect(screen.getByRole('list', { name: 'Lifts for shoulders' })).toBeVisible()
})

it('can hold the same lifts against each other on a map', async () => {
  renderPage(page({ as: 'map' }), server)
  await userEvent.click(await screen.findByRole('button', { name: 'Table' }))
  expect(screen.getByRole('table', { name: 'Every lift at once' })).toHaveTextContent(
    'Overhead Press (Barbell)+2.1%+20%1,200 kg',
  )
})
