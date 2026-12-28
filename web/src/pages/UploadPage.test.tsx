import { fireEvent, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { squat, workoutReview } from '../test/fixtures'
import { problem, renderPage } from '../test/render'
import { UploadPage } from './UploadPage'

const file = new File(['title,start_time'], 'workouts.csv', { type: 'text/csv' })
const summary = {
  id: '44444444-4444-4444-8444-444444444444',
  fileName: 'workouts.csv',
  importedAt: '2026-12-23T12:00:00Z',
  rowsRead: 100,
  workoutsAdded: 3,
  workoutsUpdated: 1,
  workoutsUnchanged: 20,
  rowsRejected: 1,
}

it('shows what was added, what was skipped and feedback on the last workout', async () => {
  renderPage(<UploadPage />, {
    'GET /imports': () => [],
    'POST /imports': () => ({
      summary,
      rejectedRows: [{ line: 7, reason: 'weight_kg is not a number: heavy' }],
      newExercises: [squat],
      latestWorkoutId: workoutReview.summary.id,
    }),
    [`GET /workouts/${workoutReview.summary.id}`]: () => workoutReview,
  })
  await userEvent.upload(await screen.findByLabelText(/Drop workouts.csv here/), file)
  expect(await screen.findByText('3 workouts added, 1 updated')).toBeVisible()
  expect(screen.getByText('Line 7: weight_kg is not a number: heavy')).toBeVisible()
  expect(await screen.findByText('Your last workout, Wed, 16 Dec 2026')).toBeVisible()
  expect(screen.getByText('+2.5% on last time')).toBeVisible()
  expect(screen.getByText('102.5 kg × 11, 11')).toBeVisible()
})

it('takes a file that is dropped on it, and lists earlier ones', async () => {
  const { requests } = renderPage(<UploadPage />, {
    'GET /imports': () => [summary],
    'POST /imports': () => ({ summary: { ...summary, workoutsAdded: 0, workoutsUpdated: 0 }, rejectedRows: [], newExercises: [] }),
  })
  expect(await screen.findByRole('table', { name: 'Earlier uploads, newest first' })).toHaveTextContent('workouts.csv311')
  const zone = screen.getByText('Drop workouts.csv here, or choose a file').closest('label')!
  fireEvent.dragOver(zone)
  fireEvent.drop(zone, { dataTransfer: { files: [] } })
  expect(requests).not.toContain('POST /imports')
  fireEvent.drop(zone, { dataTransfer: { files: [file] } })
  expect(await screen.findByText('Nothing new in this file')).toBeVisible()
})

it('repeats what the server says is wrong with a file', async () => {
  renderPage(<UploadPage />, {
    'GET /imports': () => [],
    'POST /imports': () => problem(400, "This doesn't look like a Hevy workout export."),
  })
  await userEvent.upload(await screen.findByLabelText(/Drop workouts.csv here/), file)
  expect(await screen.findByRole('alert')).toHaveTextContent("This doesn't look like a Hevy workout export.")
})
