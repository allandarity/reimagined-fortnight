import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { addDays, parseDay, toDay, weekdays } from '../lib/dates'
import { lifts, muscleHistory, press, routines, stuckPress, totals, weekPlan, weekReport } from '../test/fixtures'
import { renderPage } from '../test/render'
import { WeekPage } from './WeekPage'

const server = {
  'GET /progress/week': () => weekReport,
  'GET /progress/weeks?weeks=16': () => [totals],
  'GET /progress/lifts': () => lifts,
  'GET /progress/muscles?weeks=13': () => muscleHistory,
  'GET /routines': () => ({ routines: [] }),
  [`GET /routines/next-week?today=${toDay(new Date())}`]: () => weekPlan,
  'GET /workouts': () => weekReport.workouts,
  'GET /photos': () => ({ photos: [], dueOn: null }),
  'GET /body-weights': () => ({ entries: [] }),
  'GET /steps': () => ({ days: [] }),
}

it('leads with how many lifts beat last time', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, server)
  expect(await screen.findByText('1 of 2')).toBeVisible()
  expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('14–20 Dec 2026')
})

it('shows what is behind the number you pick', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, server)
  expect(await screen.findByRole('tab', { name: /^Lifts up/ })).toHaveAttribute('aria-selected', 'true')
  expect(screen.getByRole('heading', { name: 'Lift by lift' })).toBeVisible()
  await userEvent.click(screen.getByRole('tab', { name: /^Volume/ }))
  expect(await screen.findByRole('heading', { name: 'Volume by lift' })).toBeVisible()
  expect(screen.queryByRole('heading', { name: 'Lift by lift' })).not.toBeInTheDocument()
  // One stop for the tab key, the arrows go through the tiles
  await userEvent.keyboard('{ArrowRight}')
  expect(await screen.findByRole('tab', { name: /^Working sets/, selected: true })).toHaveFocus()
})

it('puts lifts that are ready for more weight first', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, server)
  const rows = within(await screen.findByRole('list', { name: 'What to aim for next' })).getAllByRole('listitem')
  expect(rows[0]).toHaveTextContent('Squat (Barbell)more weight1,250 kg last time, +250 kg (+25%)102.5 kg × 11, 11')
  expect(rows[1]).toHaveTextContent('Overhead Press (Barbell)1,250 kg last time, +250 kg (+25%)50 kg × 9')
  // Folded away until you open it
  expect(rows[1]).toHaveTextContent('Last time50 kg × 8')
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
  const [lower] = routines.routines
  const withPress = { ...lower!, exercises: [...lower!.exercises, { exercise: press, sets: 3, nextSets: [] }] }
  renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /routines': () => ({ ...routines, routines: [withPress] }),
  })
  expect(await screen.findByRole('link', { name: 'Lower B' })).toBeVisible()
  const plan = screen.getByRole('list', { name: 'What to do in Lower B' })
  expect(plan).toHaveTextContent('Squat (Barbell), 3 sets')
  expect(plan).toHaveTextContent('102.5 kg×111180 kg×14to failure')
  // The same sets as on the routines page, so what is in Hevy matches both
  expect(plan).toHaveTextContent('Overhead Press (Barbell), 4 sets')
  expect(plan).toHaveTextContent('40 kg×1010extra set')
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

it('reminds of photos once they are due, until that is skipped', async () => {
  const last = addDays(toDay(new Date()), -9)
  renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /photos': () => ({ photos: [{ date: last, pose: 'FRONT' }], dueOn: addDays(last, 7) }),
  })
  expect(await screen.findByText('Time for new photos.')).toBeVisible()
  expect(screen.getByRole('link', { name: 'Add photos' })).toHaveAttribute('href', '/photos?add=true')
  await userEvent.click(screen.getByRole('button', { name: 'Not this week' }))
  expect(screen.queryByText('Time for new photos.')).not.toBeInTheDocument()
})

it('does not remind of photos before they are due', async () => {
  const last = addDays(toDay(new Date()), -6)
  const { requests } = renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /photos': () => ({ photos: [{ date: last, pose: 'FRONT' }], dueOn: addDays(last, 7) }),
  })
  await waitFor(() => expect(requests).toContain('GET /photos'))
  expect(await screen.findByText('1 of 2')).toBeVisible()
  expect(screen.queryByText('Time for new photos.')).not.toBeInTheDocument()
})

it('leaves photos until the next photo day when they are skipped', async () => {
  const today = toDay(new Date())
  const { value: photoDay } = weekdays[(parseDay(today).getDay() + 2) % 7]!
  renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /photos': () => ({ photos: [{ date: addDays(today, -9), pose: 'FRONT' }], dueOn: addDays(today, -4), photoDay }),
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Not this week' }))
  expect(localStorage.getItem('photos-skipped-until')).toBe(addDays(today, 3))
})

it('asks for the weight of today until it is in', async () => {
  const today = toDay(new Date())
  const entries = [{ date: addDays(today, -1), weightKg: 82, trendKg: 82 }]
  const { requests } = renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /body-weights': () => ({ entries }),
    [`PUT /body-weights/${today}`]: async (request) => {
      const { weightKg } = (await request.json()) as { weightKg: number }
      entries.push({ date: today, weightKg, trendKg: weightKg })
    },
  })
  expect(await screen.findByText('No weight yet today.')).toBeVisible()
  await userEvent.type(screen.getByLabelText('Weight in kg'), '81.6')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByText('No weight yet today.')).not.toBeInTheDocument())
  expect(requests).toContain(`PUT /body-weights/${today}`)
})

it('asks again tomorrow when you leave your weight for today', async () => {
  const today = toDay(new Date())
  renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /body-weights': () => ({ entries: [{ date: addDays(today, -3), weightKg: 82, trendKg: 82 }] }),
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Not today' }))
  expect(screen.queryByText('No weight yet today.')).not.toBeInTheDocument()
  expect(localStorage.getItem('weight-skipped-until')).toBe(addDays(today, 1))
})

it('asks for the steps of yesterday until they are in', async () => {
  const yesterday = addDays(toDay(new Date()), -1)
  const days = [{ date: addDays(yesterday, -1), steps: 9000, goal: 8000, reached: true }]
  renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /steps': () => ({ days, goal: 8000 }),
    [`PUT /steps/${yesterday}`]: async (request) => {
      const { steps } = (await request.json()) as { steps: number }
      days.push({ date: yesterday, steps, goal: 8000, reached: false })
    },
  })
  await userEvent.type(await screen.findByLabelText('Steps yesterday'), '7200')
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
  await waitFor(() => expect(screen.queryByText('How many steps yesterday?')).not.toBeInTheDocument())
  expect(days).toHaveLength(2)
})

it('shows the steps of the week with whether each day got to its goal', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, {
    ...server,
    'GET /steps': () => ({
      goal: 9000,
      days: [
        { date: '2026-12-15', steps: 8200, goal: 8000, reached: true },
        { date: '2026-12-16', steps: 8200, goal: 9000, reached: false },
      ],
    }),
  })
  const strip = within(await screen.findByRole('list', { name: 'Steps this week' }))
  expect(strip.getByRole('link', { name: 'Tue, 15 Dec 2026: 8,200 steps, goal 8,000: reached' })).toBeVisible()
  expect(strip.getByRole('link', { name: 'Wed, 16 Dec 2026: 8,200 steps, goal 9,000: missed' })).toBeVisible()
  expect(strip.getAllByText(/no steps filled in/)).toHaveLength(5)
})

it('says what to improve, muscles first and with the exercise to do it with', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, { ...server, 'GET /progress/lifts': () => [stuckPress, lifts[1]] })
  const tips = within(await screen.findByRole('list', { name: 'What to improve' })).getAllByRole('listitem')
  expect(tips[0]).toHaveTextContent('Shoulders+1 set a week')
  expect(tips[0]).toHaveTextContent('Do 4 sets of Overhead Press (Barbell) in Lower B instead of 3.')
  expect(tips[1]).toHaveTextContent('Overhead Press (Barbell)52.5 kg × 7')
})

it('tells new people where to start', async () => {
  renderPage(<WeekPage onWeek={() => {}} />, {
    'GET /progress/week': () => ({ ...weekReport, firstWeek: null, lastWeek: null, lifts: [], records: [] }),
  })
  expect(await screen.findByRole('link', { name: 'Upload workouts' })).toBeVisible()
})

it('still shows the weeks before when the address is long past the last workout', async () => {
  const { requests } = renderPage(<WeekPage week="2027-06-07" onWeek={vi.fn()} />, {
    ...server,
    'GET /progress/week?start=2027-06-07': () => ({ ...weekReport, start: '2027-06-07', end: '2027-06-13', workouts: [] }),
  })
  expect(await screen.findByRole('tablist')).toBeInTheDocument()
  expect(requests).toContain('GET /progress/weeks?weeks=16')
})
