import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { toDay } from '../lib/dates'
import { lifts, muscleHistory, squat, stuckPress, weekPlan } from '../test/fixtures'
import { problem, renderPage } from '../test/render'
import { ExercisesPage, type LiftFilters } from './ExercisesPage'

const server = {
  'GET /progress/lifts': () => [stuckPress, lifts[1]],
  'GET /progress/muscles?weeks=13': () => muscleHistory,
  [`GET /routines/next-week?today=${toDay(new Date())}`]: () => weekPlan,
}
const withSquat = {
  ...server,
  [`GET /exercises/${squat.id}`]: () => ({
    exercise: { ...squat, secondaryMuscles: [], customMuscles: false, sessions: 1, workingSets: 1, lastTrained: '2026-12-15', heaviestKg: 100 },
    status: lifts[1],
    sessions: [
      {
        workoutId: '77777777-7777-4777-8777-777777777777',
        startedAt: '2026-12-15T10:00:00',
        volumeKg: 1000,
        workingSets: 1,
        reps: 10,
        e1rmKg: 133,
        sets: [{ type: 'NORMAL', weightKg: 100, reps: 10 }],
      },
    ],
    records: [],
    repBests: [],
  }),
}
const page = (filters: LiftFilters = {}, onFilters = vi.fn()) => <ExercisesPage filters={filters} onFilters={onFilters} />

it('says what to do with each lift that needs it, the ones that slip first', async () => {
  renderPage(page(), server)
  const tips = within(await screen.findByRole('list', { name: 'What to improve' })).getAllByRole('listitem')
  expect(tips[0]).toHaveTextContent('Overhead Press (Barbell)52.5 kg × 7Your best set at 50 kg went 8, 8, 7, 8 reps.')
  expect(tips[1]).toHaveTextContent('Squat (Barbell)102.5 kg × 11, 11You got 12 reps at 100 kg')
})

it('starts with the sets when you pick a muscle that gets too few', async () => {
  renderPage(page({ muscle: 'SHOULDERS' }), server)
  const tips = within(await screen.findByRole('list', { name: 'What to improve for shoulders' })).getAllByRole('listitem')
  expect(tips).toHaveLength(2)
  expect(tips[0]).toHaveTextContent('Shoulders+1 set a week')
  expect(tips[1]).toHaveTextContent('Overhead Press (Barbell)52.5 kg × 7')
})

it('shows strength next to volume, per muscle', async () => {
  renderPage(page({ muscle: 'SHOULDERS' }), server)
  const shoulders = await screen.findByRole('table', { name: 'Lifts for shoulders' })
  expect(shoulders).toHaveTextContent('Slipping-3.1%72 kg')
  expect(shoulders).toHaveTextContent('52.5 kg × 7more weight')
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

it('leaves a lift when you pick a muscle', async () => {
  const onFilters = vi.fn()
  renderPage(page({ lift: squat.id }, onFilters), withSquat)
  const muscles = await screen.findByRole('navigation', { name: 'Muscles' })
  await userEvent.click(within(muscles).getByRole('button', { name: /^Shoulders/ }))
  expect(onFilters).toHaveBeenCalledWith({ muscle: 'SHOULDERS', lift: undefined })
})

it('has everything about the lift you pick beside the list', async () => {
  const onFilters = vi.fn()
  renderPage(page({ lift: squat.id }, onFilters), withSquat)
  const list = await screen.findByRole('list', { name: 'Lifts for quads' })
  await userEvent.click(within(list).getByRole('button', { name: /^Squat/ }))
  expect(onFilters).toHaveBeenCalledWith({ lift: squat.id })
  expect(screen.getByRole('heading', { name: 'Squat (Barbell)' })).toBeVisible()
  expect(screen.getByText('102.5 kg × 11, 11')).toBeVisible()
  expect(await screen.findByRole('tab', { name: /^Volume a week/ })).toBeVisible()
  await userEvent.click(screen.getByRole('tab', { name: /^Sessions/ }))
  expect(await screen.findByRole('table', { name: 'Sessions, newest first' })).toHaveTextContent('100 kg × 10')
  // The list stays as it was
  expect(screen.getByRole('list', { name: 'Lifts for shoulders' })).toBeVisible()
})

it('can hold the same lifts against each other on a map', async () => {
  renderPage(page({ as: 'map' }), server)
  await userEvent.click(await screen.findByRole('button', { name: 'Table' }))
  expect(screen.getByRole('table', { name: 'Every lift at once' })).toHaveTextContent(
    'Overhead Press (Barbell)-3.1%+20%1,200 kg',
  )
})

it('says so when something could not be loaded, instead of staying empty', async () => {
  renderPage(page(), { ...server, 'GET /progress/muscles?weeks=13': () => problem(503, 'Try again in a minute.') })
  expect(await screen.findByText('Try again in a minute.')).toBeInTheDocument()
})
