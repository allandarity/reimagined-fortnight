import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it } from 'vitest'
import type { Goal, GoalInput } from '../api/generated'
import { lifts, press, squat } from '../test/fixtures'
import { renderPage } from '../test/render'
import { GoalsPage } from './GoalsPage'

const goal: Goal = {
  id: '55555555-5555-4555-8555-555555555555', exercise: squat, weightKg: 130, reps: 6, months: 6,
  startsOn: '2026-10-01', dueOn: '2099-04-01', targetKg: 156, startKg: 145, currentKg: 150,
}
const answers = {
  'GET /goals': () => [goal],
  'GET /progress/lifts': () => lifts,
  'GET /body-weights': () => ({ entries: [] }),
  [`GET /exercises/${squat.id}`]: () => ({ exercise: { ...squat, secondaryMuscles: [] }, sessions: [], repBests: [], records: [] }),
}

beforeEach(() => localStorage.setItem('version-goals', 'plan'))

it('sets a goal for a period that has none yet', async () => {
  const goals = [goal]
  renderPage(<GoalsPage />, {
    ...answers,
    'GET /goals': () => goals,
    'POST /goals': async (request) => {
      const { weightKg, reps, months, exerciseId } = (await request.json()) as GoalInput
      expect(exerciseId).toBe(squat.id)
      goals.push({ ...goal, id: press.id, weightKg, reps, months })
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Set a goal for Squat (Barbell) in 12 months' }))
  const dialog = within(screen.getByRole('dialog'))
  // Something to start from: about 8% more, for the reps of last time
  expect(dialog.getByLabelText('Weight in kg')).toHaveValue(115)
  expect(dialog.getByLabelText('Reps, up to 12')).toHaveValue(12)
  await userEvent.clear(dialog.getByLabelText('Weight in kg'))
  await userEvent.type(dialog.getByLabelText('Weight in kg'), '140')
  await userEvent.click(dialog.getByRole('button', { name: 'Save goal' }))
  expect(await screen.findByRole('button', { name: /^Squat \(Barbell\) in 12 months: 140.kg.×.12/ })).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('removes a goal', async () => {
  const { requests } = renderPage(<GoalsPage />, { ...answers, [`DELETE /goals/${goal.id}`]: () => undefined })
  await userEvent.click(await screen.findByRole('button', { name: /^Squat \(Barbell\) in 6 months/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
  await waitFor(() => expect(requests).toContain(`DELETE /goals/${goal.id}`))
})

it('has a tile for each goal on the board, with the next target behind it', async () => {
  localStorage.setItem('version-goals', 'board')
  renderPage(<GoalsPage />, { ...answers, 'GET /goals': () => [goal, { ...goal, id: press.id, exercise: press, months: 3 }] })
  expect(await screen.findAllByRole('tab')).toHaveLength(2)
  expect(screen.getByText('102.5 kg × 11, 11')).toBeInTheDocument()
})
