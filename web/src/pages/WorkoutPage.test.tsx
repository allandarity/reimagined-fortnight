import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { ExerciseDetail } from '../api/generated'
import { lifts, press, squat, workout, workoutReview } from '../test/fixtures'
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

it('says which targets were hit', async () => {
  const hit = { ...workoutReview.exercises[1]!, targetResult: { outcome: 'MET', weightKg: 47.5, reps: [8] } as const }
  const lighter = {
    ...workoutReview.exercises[1]!,
    exercise: { ...press, id: '66666666-6666-4666-8666-666666666666', name: 'Bench Press (Barbell)' },
    targetResult: { outcome: 'LIGHTER', weightKg: 52.5, reps: [6] } as const,
  }
  const review = { ...workoutReview, exercises: [workoutReview.exercises[0]!, hit, lighter] }
  renderPage(page(), { ...server, [`GET /workouts/${workout.id}`]: () => review })
  const tile = await screen.findByRole('tab', { name: /^Targets hit/ })
  expect(tile).toHaveTextContent('1 of 3')
  await userEvent.click(tile)
  const rows = within(await screen.findByRole('table', { name: 'Target by target' })).getAllByRole('row')
  expect(rows[1]).toHaveTextContent('100 kg × 12, 13100 kg × 12, 12No')
  expect(rows[2]).toHaveTextContent('47.5 kg × 850 kg × 8Yes')
  expect(rows[3]).toHaveTextContent('52.5 kg × 650 kg at mostNo')
})

it('shows an exercise next to the time before', async () => {
  renderPage(page(squat.id), server)
  expect(await screen.findByRole('heading', { name: 'Set by set' })).toBeVisible()
  expect(screen.getByText('102.5 kg × 11, 11')).toBeVisible()
  expect(screen.getByText(/^Your target was/)).toHaveTextContent('Your target was 100 kg × 12, 13. You did 100 kg × 12, 12.')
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
