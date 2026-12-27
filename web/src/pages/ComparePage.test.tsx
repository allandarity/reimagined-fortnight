import { screen, within } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { lifts, muscleHistory, stuckPress, totals } from '../test/fixtures'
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
    'GET /progress/lifts': () => [stuckPress],
    [`GET /progress/lifts?person=${SAM}`]: () => [{ ...lifts[0]!, trend: 'CLIMBING', changePercent: 6.4 }],
  })
  const tips = await screen.findByRole('list', { name: 'What to learn from Sam' })
  expect(within(tips).getAllByRole('listitem').map((tip) => tip.textContent)).toEqual([
    'More sets for shouldersSam does 11.5 a week and you 6.',
    'Ask about Overhead Press (Barbell)It is climbing for Sam (+6.4%) and slipping for you (-3.1%).',
  ])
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
