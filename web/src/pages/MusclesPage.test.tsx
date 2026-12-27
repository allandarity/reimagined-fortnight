import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { toDay } from '../lib/dates'
import { lifts, muscleHistory, weekPlan } from '../test/fixtures'
import { renderPage } from '../test/render'
import { MusclesPage } from './MusclesPage'

const server = {
  'GET /progress/muscles?weeks=26': () => muscleHistory,
  'GET /progress/lifts': () => lifts,
  [`GET /routines/next-week?today=${toDay(new Date())}`]: () => weekPlan,
}

it('starts with the muscle that needs it most and shows what trains the one you pick', async () => {
  renderPage(<MusclesPage weeks="26" onWeeks={() => {}} />, server)
  expect(await screen.findByRole('heading', { name: 'What trains your shoulders' })).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Quads 13.5' }))
  expect(screen.getByRole('table', { name: 'Exercises for quads' })).toHaveTextContent(
    'Squat (Barbell)13.51,200 kg+200 kg (+20%)Climbing+5%',
  )
})

it('says what to do about a muscle that gets too few sets, as in the plan for next week', async () => {
  renderPage(<MusclesPage weeks="26" onWeeks={() => {}} />, server)
  expect(await screen.findByRole('list', { name: 'What to improve' })).toHaveTextContent(
    'Shoulders+1 set a week6 sets a week, and muscles grow better from 10. Do 4 sets of Overhead Press (Barbell) in Lower B instead of 3.',
  )
})

it('gives no advice on small muscles', async () => {
  renderPage(<MusclesPage weeks="26" onWeeks={() => {}} />, server)
  expect(await screen.findByRole('list', { name: 'What to improve' })).not.toHaveTextContent(/forearms/i)
  expect(screen.getByRole('button', { name: 'Forearms 1' })).toBeVisible()
})
