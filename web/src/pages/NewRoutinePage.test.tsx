import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { press, squat, workout, workoutReview } from '../test/fixtures'
import { problem, renderPage } from '../test/render'
import { NewRoutinePage } from './NewRoutinePage'

const curl = { id: '66666666-6666-4666-8666-666666666666', name: 'Leg Curl', primaryMuscle: 'HAMSTRINGS' }
const server = {
  [`GET /workouts/${workout.id}`]: () => workoutReview,
  'GET /exercises': () => [squat, press, curl].map((exercise) => ({ ...exercise, lastTrained: '2026-12-16' })),
}

it('makes a routine out of a workout', async () => {
  const onDone = vi.fn()
  let sent: unknown
  renderPage(<NewRoutinePage from={workout.id} onDone={onDone} />, {
    ...server,
    'POST /routines': async (request) => {
      sent = await request.json()
      return Response.json({ id: 'new', name: 'Leg day' }, { status: 201 })
    },
  })
  await userEvent.type(await screen.findByLabelText(/^Name/), 'Leg day')
  // The warm-up doesn't count
  expect(screen.getByLabelText('Sets of Squat (Barbell)')).toHaveValue(2)
  await userEvent.click(screen.getByRole('button', { name: 'Move Overhead Press (Barbell) up' }))
  await userEvent.selectOptions(await screen.findByLabelText('Add an exercise'), 'Leg Curl')
  await userEvent.click(screen.getByRole('button', { name: 'Take out Squat (Barbell)' }))
  expect(within(screen.getByRole('list', { name: 'Exercises' })).getAllByRole('listitem')).toHaveLength(2)
  await userEvent.click(screen.getByRole('button', { name: 'Save routine' }))
  await vi.waitFor(() => expect(onDone).toHaveBeenCalledWith('new'))
  expect(sent).toEqual({
    name: 'Leg day',
    exercises: [
      { exerciseId: press.id, sets: 1 },
      { exerciseId: curl.id, sets: 3 },
    ],
  })
})

it('says so when the name is taken', async () => {
  renderPage(<NewRoutinePage from={workout.id} onDone={() => {}} />, {
    ...server,
    'POST /routines': () => problem(400, 'You already have a routine called Legs.'),
  })
  await userEvent.type(await screen.findByLabelText(/^Name/), 'Legs')
  await userEvent.click(screen.getByRole('button', { name: 'Save routine' }))
  expect(await screen.findByRole('alert')).toHaveTextContent('You already have a routine called Legs.')
})
