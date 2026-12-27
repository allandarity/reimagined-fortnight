import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { RoutineDetail } from '../api/generated'
import { lifts, routines, squat, stuckPress, workout } from '../test/fixtures'
import { renderPage } from '../test/render'
import { RoutinePage } from './RoutinePage'

const routine = routines.routines[0]!
const detail: RoutineDetail = {
  routine,
  workouts: [workout],
  attendance: [{ exercise: squat, planned: true, sets: [3], volumesKg: [3000] }],
}
const page = (answer: RoutineDetail, onGone = vi.fn(), more = {}) =>
  renderPage(<RoutinePage id={routine.id} onGone={onGone} />, {
    [`GET /routines/${routine.id}`]: () => answer,
    'GET /progress/lifts': () => [...lifts, stuckPress],
    ...more,
  })

it('shows the plan first, and what came of it', async () => {
  page(detail)
  const tiles = await screen.findByRole('tablist', { name: 'About this routine' })
  expect(within(tiles).getByRole('tab', { name: /The plan\s*1 exercise\s*3 sets/ })).toHaveAttribute('aria-selected', 'true')
  const plan = screen.getByRole('list', { name: 'The plan' })
  expect(within(plan).getByRole('link', { name: 'Squat (Barbell)' })).toBeInTheDocument()
})

it('does not call it 0% when there was nothing to compare', async () => {
  page({ ...detail, workouts: [{ ...workout, liftsCompared: 0, liftsImproved: 0 }] })
  expect(await screen.findByRole('tab', { name: /Lifts up on last time\s*–/ })).toBeInTheDocument()
})

it('shows what was done each time, also without weight', async () => {
  const pullUp = { ...squat, id: '55555555-5555-4555-8555-555555555555', name: 'Pull Up' }
  const plank = { ...squat, id: '66666666-6666-4666-8666-666666666666', name: 'Plank' }
  page({
    ...detail,
    workouts: [{ ...workout, id: 'first' }, workout],
    attendance: [
      { exercise: squat, planned: true, sets: [3, 4], volumesKg: [2400, 3000] },
      { exercise: pullUp, planned: true, sets: [0, 3], volumesKg: [0, 0] },
      { exercise: plank, planned: false, sets: [1, 0], volumesKg: [0, 0] },
    ],
  })
  await userEvent.click(await screen.findByRole('tab', { name: /^How often/ }))
  const rows = (name: string) =>
    within(screen.getByRole('table', { name })).getAllByRole('row').slice(1).map((row) => row.textContent)
  expect(rows('Volume per exercise and workout')).toEqual(['Squat (Barbell)2,4003,000', 'Pull Upnone3 sets'])
  expect(screen.getByText('Also, once each: Plank.')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Sets' }))
  expect(rows('Working sets per exercise and workout')).toEqual(['Squat (Barbell)34', 'Pull Upnone3'])
})

it('goes away with a plan that nothing can be learned from', async () => {
  const onGone = vi.fn()
  const { requests } = page({ ...detail, routine: { ...routine, saved: true, learnable: false } }, onGone, {
    [`DELETE /routines/${routine.id}`]: () => undefined,
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Remove' }))
  await vi.waitFor(() => expect(onGone).toHaveBeenCalled())
  expect(requests).toContain(`DELETE /routines/${routine.id}`)
})
