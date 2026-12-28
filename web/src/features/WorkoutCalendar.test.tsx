import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { workout } from '../test/fixtures'
import { renderPage } from '../test/render'
import { WorkoutCalendar } from './WorkoutCalendar'

const at = (id: string, title: string, startedAt: string) => ({ ...workout, id, title, startedAt, routine: undefined, routineMatched: false })
const workouts = [
  at('morning', 'Swim', '2026-11-30T08:00:00'),
  at('run', 'Run', '2026-12-21T07:00:00'),
  at('gym', 'Upper A', '2026-12-21T18:00:00'),
]

it('names every workout of a day and starts with the first', async () => {
  renderPage(<WorkoutCalendar workouts={workouts} day="2026-12-21" onPick={() => {}} />)
  const day = await screen.findByRole('link', { name: '21 Dec 2026, Run and Upper A' })
  expect(day).toHaveAttribute('href', '/workouts/run')
})

it('goes back to the first month with a workout and no further', async () => {
  renderPage(<WorkoutCalendar workouts={workouts} day="2026-12-21" onPick={() => {}} />)
  expect(await screen.findByRole('button', { name: 'Month after' })).toBeDisabled()
  await userEvent.click(screen.getByRole('button', { name: 'Month before' }))
  expect(screen.getByText('November 2026')).toBeVisible()
  expect(screen.getByRole('link', { name: '30 Nov 2026, Swim' })).toHaveAttribute('href', '/workouts/morning')
  expect(screen.getByRole('button', { name: 'Month before' })).toBeDisabled()
})
