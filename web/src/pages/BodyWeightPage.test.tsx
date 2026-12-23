import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { toDay } from '../lib/dates'
import { renderPage } from '../test/render'
import { BodyWeightPage } from './BodyWeightPage'

it('saves a weigh-in for today and shows it', async () => {
  const today = toDay(new Date())
  const entries: { date: string; weightKg: number; trendKg: number }[] = []
  const { requests } = renderPage(<BodyWeightPage range="3m" onRange={() => {}} />, {
    'GET /body-weights': () => ({ entries, weeklyChangeKg: null }),
    [`PUT /body-weights/${today}`]: async (request) => {
      const { weightKg } = (await request.json()) as { weightKg: number }
      entries.push({ date: today, weightKg, trendKg: weightKg })
    },
  })
  expect(await screen.findByText('Your first weigh-in starts the chart.')).toBeVisible()
  await userEvent.type(screen.getByLabelText('Weight in kg'), '81.4')
  await userEvent.click(screen.getByRole('button', { name: 'Save weight' }))
  await waitFor(() => expect(screen.getAllByText('81.4 kg').length).toBeGreaterThan(0))
  expect(requests).toContain(`PUT /body-weights/${today}`)
  expect(screen.getByLabelText('Weight in kg')).toHaveValue(null)
})
