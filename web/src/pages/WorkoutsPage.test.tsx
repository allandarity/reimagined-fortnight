import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { routines, stuckPress, totals, workout } from '../test/fixtures'
import { renderPage } from '../test/render'
import { WorkoutsPage } from './WorkoutsPage'

const LOWER = '44444444-4444-4444-8444-444444444444'
const lower = { ...workout, id: '55555555-5555-4555-8555-555555555555', title: 'Lower B', routine: { id: LOWER, name: 'Lower B' } }
const page = (workouts: unknown[], routine?: string, onRoutine = vi.fn()) =>
  renderPage(<WorkoutsPage routine={routine} onRoutine={onRoutine} />, {
    'GET /workouts': () => workouts,
    'GET /progress/weeks?weeks=26': () => [totals],
    'GET /progress/lifts': () => [stuckPress],
    'GET /routines': () => ({ routines: [{ ...routines.routines[0], exercises: [{ ...stuckPress, sets: 3 }] }] }),
  })

it('shows one routine when it is picked', async () => {
  const onRoutine = vi.fn()
  page([lower, workout], undefined, onRoutine)
  await userEvent.selectOptions(await screen.findByRole('combobox', { name: 'Routine' }), 'Lower B')
  expect(onRoutine).toHaveBeenCalledWith(LOWER)
})

it('shows everything when the address has a routine that is gone', async () => {
  page([lower, workout], '99999999-9999-4999-8999-999999999999')
  const tiles = await screen.findByRole('tablist', { name: 'Your workouts in numbers' })
  expect(within(tiles).getByRole('tab', { name: /^Workouts\s*2/ })).toBeInTheDocument()
  expect(screen.getByRole('combobox', { name: 'Routine' })).toHaveValue('')
})

it('says which lifts hold a routine back', async () => {
  page([lower, workout])
  expect(await screen.findByRole('list', { name: 'What to improve' })).toHaveTextContent(
    'Lower B1 lift needs workOverhead Press (Barbell) is down 3.1%. Go for 52.5 kg × 7.',
  )
})

it('does not call it 0% when there was nothing to compare', async () => {
  page([{ ...workout, liftsCompared: 0, liftsImproved: 0 }])
  expect(await screen.findByRole('tab', { name: /Lifts up on last time\s*–/ })).toBeInTheDocument()
})
