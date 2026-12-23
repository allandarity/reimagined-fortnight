import { screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { lifts, muscleHistory, routines, stuckPress, weekPlan } from '../test/fixtures'
import { renderPage } from '../test/render'
import { RoutinesPage } from './RoutinesPage'

it('suggests next week with the sets that change and why', async () => {
  renderPage(<RoutinesPage />, {
    'GET /routines': () => routines,
    'GET /routines/next-week': () => weekPlan,
    'GET /progress/lifts': () => [stuckPress, lifts[1]],
    'GET /progress/muscles?weeks=13': () => muscleHistory,
  })
  const week = await screen.findByRole('list', { name: 'Next week' })
  expect(within(week).getByText('Tue, 22 Dec 2026')).toBeVisible()
  expect(week).toHaveTextContent('4 × Overhead Press (Barbell)+1 set50 kg × 9')
  expect(await within(week).findByText('Do it earlier, it usually comes 7th')).toBeVisible()
  expect(screen.getByRole('list', { name: 'Why these changes' })).toHaveTextContent(
    'More sets for shouldersYour routines give 3 a week and this plan 4.',
  )
})
