import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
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

it('sets a goal', async () => {
  const goals: Goal[] = []
  renderPage(<GoalsPage />, {
    ...answers,
    'GET /goals': () => goals,
    'POST /goals': async (request) => {
      const { weightKg, reps, months, exerciseId } = (await request.json()) as GoalInput
      expect([exerciseId, months]).toEqual([squat.id, 12])
      goals.push({ ...goal, weightKg, reps, months })
    },
  })
  await userEvent.click((await screen.findAllByRole('button', { name: 'Set a goal' }))[0]!)
  const dialog = within(screen.getByRole('dialog'))
  await userEvent.selectOptions(dialog.getByLabelText('For'), 'Squat (Barbell)')
  // Something to start from: about 8% more, for the reps of last time
  expect(dialog.getByLabelText('Weight in kg')).toHaveValue(115)
  expect(dialog.getByLabelText('Reps, up to 12')).toHaveValue(12)
  await userEvent.clear(dialog.getByLabelText('Weight in kg'))
  await userEvent.type(dialog.getByLabelText('Weight in kg'), '140')
  await userEvent.click(dialog.getByRole('button', { name: '12 months' }))
  await userEvent.click(dialog.getByRole('button', { name: 'Save goal' }))
  expect(await screen.findByRole('tab', { name: /^Squat \(Barbell\) ?140.kg.×.12/ })).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('removes a goal', async () => {
  const { requests } = renderPage(<GoalsPage />, { ...answers, [`DELETE /goals/${goal.id}`]: () => undefined })
  await userEvent.click(await screen.findByRole('button', { name: /^Change/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Remove' }))
  await waitFor(() => expect(requests).toContain(`DELETE /goals/${goal.id}`))
})

it('has one tile for the goals of a lift, with all of them and the next target behind it', async () => {
  const later = { ...goal, id: 'later', weightKg: 140, months: 12, dueOn: '2099-10-01' }
  renderPage(<GoalsPage />, { ...answers, 'GET /goals': () => [later, { ...goal, id: press.id, exercise: press, dueOn: '2099-12-01' }, goal] })
  const [first, ...others] = await screen.findAllByRole('tab')
  expect(others).toHaveLength(1)
  expect(first).toHaveTextContent(/^Squat \(Barbell\)130.kg.×.6.*then 140.kg.×.6 by 1 Oct$/)
  expect(screen.getAllByRole('button', { name: /^Change 1[34]0.kg/ })).toHaveLength(2)
  expect(screen.getByText('102.5 kg × 11, 11')).toBeInTheDocument()
})
