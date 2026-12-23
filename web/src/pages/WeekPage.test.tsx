import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { lifts, routines, totals, weekReport } from '../test/fixtures'
import { renderPage } from '../test/render'
import { WeekPage } from './WeekPage'

const server = {
  'GET /progress/week': () => weekReport,
  'GET /progress/weeks?weeks=16': () => [totals],
  'GET /progress/lifts': () => lifts,
  'GET /routines': () => ({ routines: [] }),
  'GET /workouts': () => weekReport.workouts,
}

it('leads with how many lifts beat last time', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, server)
  expect(await screen.findByText('1 of 2')).toBeVisible()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('14–20 Dec 2026')
})

it('puts lifts that are ready for more weight first', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, server)
  const rows = within(await screen.findByRole('table', { name: 'What to aim for next' })).getAllByRole('row')
  expect(rows[1]).toHaveTextContent('Squat (Barbell)102.5 kg × 8, 8100 kg × 12, 12More weight')
  expect(rows[2]).toHaveTextContent('Overhead Press (Barbell)50 kg × 950 kg × 8More reps')
})

it('goes back a week but not past the last one', async () => {
  const onWeek = vi.fn()
  renderPage(<WeekPage onWeek={onWeek} />, server)
  await userEvent.click(await screen.findByRole('button', { name: 'Week before' }))
  expect(onWeek).toHaveBeenCalledWith('2026-12-07')
  expect(screen.getByRole('button', { name: 'Week after' })).toBeDisabled()
})

it('leaves next targets out of older weeks', async () => {
  const older = { ...weekReport, start: '2026-12-07', end: '2026-12-13', totals }
  renderPage(<WeekPage week="2026-12-07" onWeek={() => {}} />, {
    ...server,
    'GET /progress/week?start=2026-12-07': () => older,
    'GET /progress/weeks?weeks=17': () => [totals],
  })
  expect(await screen.findByText('1 of 2')).toBeVisible()
  expect(screen.queryByText('What to aim for next')).not.toBeInTheDocument()
})

it('shows the routine whose turn it is', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, { ...server, 'GET /routines': () => routines })
  expect(await screen.findByRole('link', { name: 'Lower B' })).toBeVisible()
  expect(screen.getByRole('table', { name: 'What to do' })).toHaveTextContent('Squat (Barbell)3102.5 kg × 8, 8more weight')
})

it('leads to each workout of the week and to any other from the calendar', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, server)
  const strip = await screen.findByRole('list', { name: 'Workouts this week' })
  expect(within(strip).getByRole('link')).toHaveTextContent('Legs3 sets1 of 1 up')
  // Its popover is only drawn by a real browser
  const inCalendar = await screen.findByRole('link', { name: '16 Dec 2026, Legs', hidden: true })
  expect(inCalendar).toHaveAttribute('href', `/workouts/${weekReport.workouts[0]!.id}`)
  expect(screen.getByRole('link', { name: 'Week of 7–13 Dec 2026', hidden: true })).toHaveAttribute('href', '/?week=2026-12-07')
})

it('can pick a week from a timeline instead', async () => {
  const onWeek = vi.fn()
  const earlier = { ...totals, start: '2026-12-07', workingSets: 90 }
  renderPage(<WeekPage onWeek={onWeek} />, {
    ...server,
    'GET /progress/weeks?weeks=104': () => [earlier, totals],
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Timeline' }))
  await userEvent.click(await screen.findByRole('button', { name: 'Week of 7 Dec, 90 sets' }))
  expect(onWeek).toHaveBeenCalledWith('2026-12-07')
})

it('tells new people where to start', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, {
    'GET /progress/week': () => ({ ...weekReport, firstWeek: null, lastWeek: null, lifts: [], records: [] }),
  })
  expect(await screen.findByRole('link', { name: 'Upload workouts' })).toBeVisible()
})
