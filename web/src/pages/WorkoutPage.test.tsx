import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { ExerciseDetail } from '../api/generated'
import { lifts, muscleHistory, press, squat, workout, workoutReview } from '../test/fixtures'
import { renderPage } from '../test/render'
import { WorkoutPage } from './WorkoutPage'

const before = { ...workout, id: '55555555-5555-4555-8555-555555555555', startedAt: '2026-12-09T10:00:00' }
const session = {
  workoutId: before.id,
  startedAt: before.startedAt,
  volumeKg: 1100,
  workingSets: 1,
  reps: 11,
  e1rmKg: 136,
  sets: [{ type: 'NORMAL', weightKg: 100, reps: 11 } as const],
}
const squats: ExerciseDetail = {
  exercise: {
    ...squat,
    secondaryMuscles: [],
    customMuscles: false,
    sessions: 2,
    workingSets: 3,
    lastTrained: '2026-12-16',
  },
  status: lifts[1],
  sessions: [session, { ...session, workoutId: workout.id, startedAt: workout.startedAt, e1rmKg: 140 }],
  repBests: [],
  records: [],
}
const server = {
  [`GET /workouts/${workout.id}`]: () => workoutReview,
  'GET /workouts': () => [before, workout],
  'GET /progress/lifts': () => lifts,
  'GET /progress/muscles?weeks=13': () => muscleHistory,
  [`GET /exercises/${squat.id}`]: () => squats,
}
const page = (exercise?: string, onExercise = vi.fn()) => (
  <WorkoutPage id={workout.id} exercise={exercise} onExercise={onExercise} onRemoved={() => {}} />
)

it('leads back to the week and on to the workout before', async () => {
  renderPage(page(), server)
  const crumbs = await screen.findByRole('navigation', { name: 'Breadcrumb' })
  expect(within(crumbs).getByRole('link', { name: 'Week 14–20 Dec 2026' })).toHaveAttribute('href', '/?week=2026-12-14')
  expect(await screen.findByRole('link', { name: 'Workout before' })).toHaveAttribute('href', `/workouts/${before.id}`)
  expect(screen.getByRole('button', { name: 'Workout after' })).toBeDisabled()
})

it('starts with the whole workout and goes on to one exercise', async () => {
  const onExercise = vi.fn()
  renderPage(page(undefined, onExercise), server)
  await userEvent.click(await screen.findByRole('tab', { name: /^Volume/ }))
  expect(await screen.findByRole('heading', { name: 'Volume per exercise' })).toBeVisible()
  const nav = screen.getByRole('navigation', { name: 'Exercises in this workout' })
  await userEvent.click(within(nav).getByRole('button', { name: /Overhead Press/ }))
  expect(onExercise).toHaveBeenCalledWith(press.id)
})

it('shows an exercise next to the time before', async () => {
  renderPage(page(squat.id), server)
  expect(await screen.findByRole('heading', { name: 'Set by set' })).toBeVisible()
  expect(screen.getByText('102.5 kg × 8, 8')).toBeVisible()
  await userEvent.click(screen.getAllByRole('button', { name: 'Table' })[0]!)
  // The warm-up is not a set to compare
  expect(screen.getByRole('table', { name: 'Set by set' })).toHaveTextContent('1100 kg × 11100 kg × 12')
  expect(screen.getByRole('button', { name: 'Next: Overhead Press (Barbell)' })).toBeVisible()
})

it('has nowhere to go from a workout that is not in the list', async () => {
  const sameWeek = { ...before, title: 'Upper A', routine: undefined, startedAt: '2026-12-15T10:00:00' }
  renderPage(page(), { ...server, 'GET /workouts': () => [sameWeek] })
  expect(await screen.findByRole('link', { name: /Upper A/ })).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Workout after' })).toBeDisabled()
  expect(screen.getByRole('button', { name: 'Workout before' })).toBeDisabled()
})
