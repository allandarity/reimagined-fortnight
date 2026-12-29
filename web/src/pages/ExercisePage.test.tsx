import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import type { ExerciseDetail, ExerciseSession, LiftVolume, LoggedSet } from '../api/generated'
import { explainVolume } from '../features/VolumeSection'
import { lifts, squat } from '../test/fixtures'
import { renderPage } from '../test/render'
import { ExercisePage } from './ExercisePage'

const all: LoggedSet = { type: 'NORMAL', weightKg: 100, reps: 10, rpe: 10 }
const session = (day: string, volumeKg: number, sets: LoggedSet[]): ExerciseSession => ({
  workoutId: `77777777-7777-4777-8777-7777777777${day}`,
  startedAt: `2026-12-${day}T10:00:00`,
  volumeKg,
  workingSets: sets.length,
  reps: 20,
  e1rmKg: 133,
  averageRpe: 10,
  sets,
})
const detail: ExerciseDetail = {
  exercise: { ...squat, secondaryMuscles: [], customMuscles: false, sessions: 3, workingSets: 6, lastTrained: '2026-12-15', heaviestKg: 100 },
  status: lifts[1],
  sessions: [
    session('01', 1000, [all]),
    session('08', 1800, [{ ...all, spareReps: 0 }, { ...all, reps: 8 }]),
    session('15', 2000, [{ ...all, spareReps: 1 }, all]),
  ],
  repBests: [],
  records: [],
}
const page = <ExercisePage id={squat.id} range="6m" onRange={() => {}} />
const server = { [`GET /exercises/${squat.id}`]: () => detail }

it('works out another target when someone picks strength', async () => {
  const muscles = { primaryMuscle: 'QUADS', secondaryMuscles: ['GLUTES'] } as const
  let target = { ...lifts[1]!.nextTarget!, repRange: { min: 8, max: 12 }, customRange: false }
  const saved: unknown[] = []
  renderPage(page, {
    [`GET /exercises/${squat.id}`]: () => ({
      ...detail,
      exercise: { ...detail.exercise, ...muscles },
      status: { ...lifts[1]!, nextTarget: target },
    }),
    [`PUT /exercises/${squat.id}`]: async (request) => {
      saved.push(await request.json())
      target = { ...target, weightKg: 107.5, reps: [8, 7], repRange: { min: 5, max: 8 }, customRange: true }
    },
  })
  const size = await screen.findByRole('button', { name: 'Size, 8–12 reps' })
  expect(size).toHaveAttribute('aria-pressed', 'true')
  expect(screen.getByText(/This follows your recent sets/)).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Strength, 5–8 reps' }))
  expect(await screen.findByText('107.5 kg × 8, 7')).toBeVisible()
  expect(saved).toEqual([{ ...muscles, repRange: { min: 5, max: 8 } }])
  expect(size).toHaveAttribute('aria-pressed', 'false')
  expect(screen.queryByText(/This follows your recent sets/)).not.toBeInTheDocument()
})

it('says how long ago the best was, with the year', async () => {
  const status = { ...lifts[1]!, bestE1rmKg: 140, bestE1rmDate: '2025-11-03', sessionsSinceBest: 23 }
  renderPage(page, { [`GET /exercises/${squat.id}`]: () => ({ ...detail, status }) })
  expect(await screen.findByRole('tab', { name: /^Estimated 1RM/ })).toHaveTextContent('best 140 kg on 3 Nov 2025, 23 sessions ago')
})

it('compares the volume of each session with the one before', async () => {
  renderPage(page, server)
  await userEvent.click(await screen.findByRole('tab', { name: /^Volume a week/ }))
  expect(await screen.findByRole('heading', { name: 'Volume per session' })).toBeVisible()
  await userEvent.click(within(screen.getByRole('heading', { name: 'Volume per session' }).closest('section')!).getByRole('button', { name: 'Table' }))
  const rows = within(screen.getByRole('table', { name: 'Volume per session' })).getAllByRole('row')
  expect(rows[1]).toHaveTextContent('15 Dec 2026100 kg × 10, 102,000 kg+200 kg (+11%)')
  expect(rows[3]).toHaveTextContent('1 Dec 2026100 kg × 101,000 kg')
})

it('adds sessions up per week', async () => {
  renderPage(page, server)
  await userEvent.click(await screen.findByRole('tab', { name: /^Volume a week/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Per week' }))
  expect(screen.getByRole('heading', { name: 'Volume per week' })).toBeVisible()
  expect(screen.getByText('Mean 1,600 kg')).toBeVisible()
})

it('shows both times on a day it was done twice', async () => {
  const twice = [session('15', 1000, [all]), { ...session('15', 800, [{ ...all, reps: 8 }]), workoutId: 'evening' }]
  renderPage(page, { [`GET /exercises/${squat.id}`]: () => ({ ...detail, sessions: twice }) })
  await userEvent.click(await screen.findByRole('tab', { name: /^Sessions/ }))
  await userEvent.click(await screen.findByRole('button', { name: 'Calendar' }))
  const day = screen.getByRole('link', { name: /^Tue, 15 Dec 2026: 100\skg\s×\s10 and 100\skg\s×\s8$/ })
  expect(day).toHaveAttribute('href', `/workouts/${twice[0]!.workoutId}?exercise=${squat.id}`)
})

it('says which sets at RPE 10 had more in them', async () => {
  renderPage(page, server)
  await userEvent.click(await screen.findByRole('tab', { name: /^Average RPE/ }))
  const card = (await screen.findByRole('heading', { name: 'Were your tens really tens?' })).closest('section')!
  expect(card).toHaveTextContent("1 had a rep left1 real tens3 can't tell")
  const doubted = within(card).getAllByRole('list').at(-1)!
  expect(within(doubted).getAllByRole('listitem')).toHaveLength(1)
  expect(doubted).toHaveTextContent('15 Dec 2026100 kg × 10more like 9')
})

it('names what changed the volume most', () => {
  const volume: LiftVolume = lifts[0]!.volume
  expect(explainVolume(volume)).toBe('Volume went up, mostly by doing more sets.')
  expect(explainVolume({ ...volume, recentKg: 700, recentSets: 2.5, recentReps: 14, changePercent: -30 })).toBe(
    'Volume went down, mostly by fewer reps per set.',
  )
  // More reps with less on the bar
  expect(explainVolume({ ...volume, recentKg: 1200, recentSets: 2.5, recentReps: 30 })).toBe(
    'Volume went up, mostly by more reps per set, despite lighter weights.',
  )
  expect(explainVolume({ ...volume, changePercent: 2 })).toBe('About the same as in the four weeks before.')
  expect(explainVolume({ ...volume, changePercent: null })).toMatch(/^Nothing to compare/)
})
