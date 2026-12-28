import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { lifts, muscleHistory, squat, stuckPress, totals } from '../test/fixtures'
import { problem, renderPage } from '../test/render'
import { ComparePage } from './ComparePage'

const SAM = '77777777-7777-4777-8777-777777777777'
const nobody = { ...muscleHistory, weeks: [], rows: [] }
const page = (more: Record<string, () => unknown> = {}) =>
  renderPage(<ComparePage id={SAM} weeks="26" onWeeks={vi.fn()} />, {
    'GET /friends': () => [{ id: SAM, name: 'Sam', since: '2026-12-01T10:00:00Z' }],
    ...Object.fromEntries(
      ['', `person=${SAM}&`].flatMap((person) => [
        [`GET /progress/weeks?${person}weeks=26`, () => [totals]],
        [`GET /progress/muscles?${person}weeks=26`, () => muscleHistory],
        [`GET /progress/muscles?${person}weeks=13`, () => muscleHistory],
        [`GET /progress/lifts${person && `?person=${SAM}`}`, () => lifts],
        [`GET /body-weights${person && `?person=${SAM}`}`, () => ({ entries: [] })],
      ]),
    ),
    ...more,
  })

it('puts the two of you side by side', async () => {
  page({
    [`GET /progress/weeks?person=${SAM}&weeks=26`]: () => [{ ...totals, workouts: 2 }],
    'GET /progress/lifts': () => [stuckPress],
  })
  expect(await screen.findByRole('tab', { name: /Workouts a week\s*4\s*Sam 2/ })).toBeInTheDocument()
})

it('says what to learn from a friend who does more or gets further', async () => {
  const [shoulders, ...others] = muscleHistory.rows
  page({
    [`GET /progress/muscles?person=${SAM}&weeks=13`]: () => ({
      ...muscleHistory,
      rows: [{ ...shoulders!, recentSets: 11.5 }, ...others],
    }),
    'GET /progress/lifts': () => [stuckPress, { ...lifts[1]!, trend: 'HOLDING', changePercent: 2.1 }],
    [`GET /progress/lifts?person=${SAM}`]: () => [
      { ...lifts[0]!, trend: 'CLIMBING', changePercent: 6.4, volume: { ...lifts[0]!.volume, recentSets: 5.5 } },
      // Hardly better than your 2.1%
      { ...lifts[1]!, trend: 'CLIMBING', changePercent: 2.6 },
    ],
  })
  const tips = await screen.findByRole('list', { name: 'What to learn from Sam' })
  expect(within(tips).getAllByRole('listitem').map((tip) => tip.textContent)).toEqual([
    'More sets for shouldersSam does 11.5 a week and you 6.',
    'Ask about Overhead Press (Barbell)It is climbing for Sam (+6.4%) with 5.5 sets a week, and slipping for you (-3.1%) with 3.',
  ])
})

it('starts with the lift you both do most, and compares it over time', async () => {
  const id = (side: number) => `${side}0000000-0000-4000-8000-000000000000`
  const session = (day: number, e1rmKg: number) => ({
    workoutId: `${day}-${e1rmKg}`,
    startedAt: `2026-12-${String(day).padStart(2, '0')}T18:00:00`,
    sets: [],
    workingSets: 3,
    volumeKg: 1000,
    e1rmKg,
  })
  const detail = (sessions: unknown[]) => ({ exercise: squat, sessions, repBests: [], records: [] })
  const [pressed, squatted] = lifts
  page({
    'GET /progress/lifts': () => [pressed, { ...squatted!, exercise: { ...squat, id: id(1) } }],
    [`GET /progress/lifts?person=${SAM}`]: () => [
      { ...pressed!, sessions: 3 },
      { ...squatted!, exercise: { ...squat, id: id(2) }, sessions: 40 },
      { ...squatted!, exercise: { ...squat, name: 'Only Sam does this' } },
    ],
    [`GET /exercises/${id(1)}`]: () => detail([session(1, 100), session(3, 100), session(5, 100), session(8, 110)]),
    [`GET /exercises/${id(2)}?person=${SAM}`]: () => detail([session(2, 200), session(9, 190)]),
  })
  await userEvent.click(await screen.findByRole('tab', { name: /Lifts in common\s*2/ }))
  const lift = screen.getByRole('combobox', { name: 'Lift' })
  expect(within(lift).getAllByRole('option').map((option) => option.textContent)).toEqual([
    'Squat (Barbell)',
    'Overhead Press (Barbell)',
  ])
  const progress = screen.getByRole('heading', { name: 'Squat (Barbell): progress' }).closest('section')!
  await userEvent.click(within(progress).getByRole('button', { name: 'Table' }))
  // Against the first three sessions of each, so that it doesn't matter who is stronger
  await waitFor(() =>
    expect(within(progress).getAllByRole('row').slice(1).map((row) => row.textContent)).toEqual([
      '9 Dec 2026Sam-2.6%',
      '8 Dec 2026You+10%',
      '5 Dec 2026You0%',
      '3 Dec 2026You0%',
      '2 Dec 2026Sam+2.6%',
      '1 Dec 2026You0%',
    ]),
  )
})

it('says so when nobody has trained yet', async () => {
  page({
    'GET /progress/weeks?weeks=26': () => [],
    [`GET /progress/weeks?person=${SAM}&weeks=26`]: () => [],
    'GET /progress/muscles?weeks=26': () => nobody,
    [`GET /progress/muscles?person=${SAM}&weeks=26`]: () => nobody,
  })
  expect(await screen.findByText('Neither of you has any workouts yet.')).toBeInTheDocument()
})

it('does not take a failed request for someone without workouts', async () => {
  page({ [`GET /progress/weeks?person=${SAM}&weeks=26`]: () => problem(503, 'Try again in a minute.') })
  expect(await screen.findByText('Try again in a minute.')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: 'Try again' })).toBeInTheDocument()
  expect(screen.queryByText('Neither of you has any workouts yet.')).not.toBeInTheDocument()
})
