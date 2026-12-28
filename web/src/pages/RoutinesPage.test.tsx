import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { toDay } from '../lib/dates'
import { lifts, press, routines, weekPlan } from '../test/fixtures'
import { renderPage } from '../test/render'
import { RoutinesPage } from './RoutinesPage'

const heavy = { kind: 'TARGET', type: 'NORMAL', weightKg: 50, reps: 9 } as const
const lower = routines.routines[0]!
const upper = {
  ...lower,
  id: '66666666-6666-4666-8666-666666666666',
  name: 'Upper A',
  lastDone: '2026-12-08',
  exercises: [{ exercise: press, sets: 2, volume: lifts[0]!.volume, nextTarget: lifts[0]!.nextTarget, nextSets: [heavy] }],
}
const server = {
  'GET /routines': () => ({
    ...routines,
    routines: [upper, { ...lower, exercises: [...lower.exercises, { ...upper.exercises[0]!, sets: 3 }] }],
  }),
  [`GET /routines/next-week?today=${toDay(new Date())}`]: () => weekPlan,
}

it('has every routine to pick, the next one first and open', async () => {
  renderPage(<RoutinesPage />, server)
  const list = await screen.findByRole('navigation', { name: 'Routines' })
  const [first, second] = within(list).getAllByRole('button')
  expect(first).toHaveTextContent('Lower BNext up')
  expect(first).toHaveAttribute('aria-pressed', 'true')
  expect(second).toHaveTextContent('Upper ALast done 8 Dec')
  expect(screen.getByRole('list', { name: 'What to do in Lower B' })).toBeVisible()
})

it('shows every set, with what it was last time and what the plan adds', async () => {
  renderPage(<RoutinesPage />, server)
  const plan = await screen.findByRole('list', { name: 'What to do in Lower B' })
  const [first, second] = within(plan).getAllByRole('listitem')
  expect(first).toHaveTextContent('Squat (Barbell)3 sets, 1,250 kg last time')
  expect(first).toHaveTextContent('102.5 kg × 11was 100 kg × 12102.5 kg × 11was 100 kg × 1280 kg × 14to failure')
  expect(second).toHaveTextContent('4 sets, 1,250 kg last time')
  expect(second).toHaveTextContent('50 kg × 9was 840 kg × 10the same40 kg × 10extra set25 kg × 8drop set')
  expect(second).not.toHaveTextContent('expect fewer reps')
  // The bars have their numbers and say what they are
  expect(screen.getByRole('list', { name: 'Volume in kg, the last times and with this plan' })).toHaveTextContent(
    '10k2 ago12klast time4.8kthis plan',
  )
  await userEvent.click(screen.getByRole('button', { name: /^Upper A/ }))
  // Not in next week's plan, so it stays as it is
  expect(await screen.findByRole('list', { name: 'What to do in Upper A' })).toHaveTextContent('50 kg × 9was 8')
})

it('lays out next week and says why sets change', async () => {
  renderPage(<RoutinesPage />, server)
  await userEvent.click(await screen.findByRole('button', { name: /^Next week/ }))
  expect(await screen.findByRole('list', { name: 'Next week' })).toHaveTextContent('Tue, 22 Dec 2026Lower B7 sets')
  expect(screen.getByRole('list', { name: 'Why these changes' })).toHaveTextContent(
    'Shoulders+1 set a weekYour routines have 3 a week, and muscles grow better from 10. Do 4 sets of Overhead Press (Barbell) in Lower B instead of 3. A set or two at a time is easier to recover from.',
  )
})
