import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { lifts, muscleHistory, press, routines, stuckPress, weekPlan } from '../test/fixtures'
import { renderPage } from '../test/render'
import { RoutinesPage } from './RoutinesPage'

const lower = routines.routines[0]!
const upper = {
  ...lower,
  id: '66666666-6666-4666-8666-666666666666',
  name: 'Upper A',
  lastDone: '2026-12-08',
  exercises: [{ exercise: press, sets: 2, volume: lifts[0]!.volume, nextTarget: lifts[0]!.nextTarget }],
}
const server = {
  'GET /routines': () => ({
    ...routines,
    routines: [upper, { ...lower, exercises: [...lower.exercises, { ...upper.exercises[0]!, sets: 3 }] }],
  }),
  'GET /routines/next-week': () => weekPlan,
  'GET /progress/lifts': () => [stuckPress, lifts[1]],
  'GET /progress/muscles?weeks=13': () => muscleHistory,
}

it('has every routine in use ready to copy, the next one first', async () => {
  renderPage(<RoutinesPage />, server)
  const [first, second] = within(await screen.findByRole('list', { name: 'Routines in use' })).getAllByRole('heading')
  expect(first).toHaveTextContent('Lower B')
  expect(second).toHaveTextContent('Upper A')
  expect(screen.getAllByText('Next up')).toHaveLength(1)
})

it('works the changes and the volume to beat into each routine', async () => {
  renderPage(<RoutinesPage />, server)
  const cards = await screen.findByRole('list', { name: 'Routines in use' })
  expect(await within(cards).findByText('+1 set')).toBeVisible()
  expect(cards).toHaveTextContent('12,000 kg last time, +2,000 kg (+20%) against the time before. Usually 11,000 kg.')
  expect(cards).toHaveTextContent('3 × Squat (Barbell)more weight102.5 kg × 8, 8')
  expect(cards).toHaveTextContent('4 × Overhead Press (Barbell)+1 set50 kg × 9')
  // Not in next week's plan, so it stays as it is
  expect(cards).toHaveTextContent('2 × Overhead Press (Barbell)50 kg × 9')
  expect(cards).toHaveTextContent('1,250 kg last time +250 kg (+25%)was 50 kg × 8')
  expect(await within(cards).findAllByText(/One more rep on set 1/)).toHaveLength(2)
})

it('lays out next week and says why sets change', async () => {
  renderPage(<RoutinesPage />, server)
  const week = await screen.findByRole('list', { name: 'Next week' })
  expect(week).toHaveTextContent('Tue, 22 Dec 2026Lower B7 sets')
  expect(screen.getByRole('list', { name: 'Why these changes' })).toHaveTextContent(
    'More sets for shouldersYour routines give 3 a week and this plan 4.',
  )
})
