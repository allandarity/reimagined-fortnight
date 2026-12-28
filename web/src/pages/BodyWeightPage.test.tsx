import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import { addDays, toDay, weekStart } from '../lib/dates'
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
  const day = screen.getByLabelText('Day')
  await userEvent.clear(day)
  await userEvent.type(day, '0026-12-28')
  expect(day).toBeInvalid()
  await userEvent.clear(day)
  await userEvent.type(day, today)
  await userEvent.type(screen.getByLabelText('Weight in kg'), '81.4')
  await userEvent.click(screen.getByRole('button', { name: 'Save weight' }))
  await waitFor(() => expect(screen.getAllByText('81.4 kg').length).toBeGreaterThan(0))
  expect(requests).toContain(`PUT /body-weights/${today}`)
  expect(screen.getByLabelText('Weight in kg')).toHaveValue(null)
})

it('gives the average of the week next to the week before', async () => {
  const monday = weekStart(toDay(new Date()))
  const weights = { [addDays(monday, -14)]: 90, [addDays(monday, -7)]: 83, [addDays(monday, -1)]: 82, [monday]: 82.1 }
  renderPage(<BodyWeightPage range="3m" onRange={() => {}} />, {
    'GET /body-weights': () => ({ entries: Object.entries(weights).map(([date, weightKg]) => ({ date, weightKg, trendKg: weightKg })) }),
    'GET /progress/lifts': () => [],
  })
  const average = (await screen.findByText('Weekly average')).parentElement!
  expect(average).toHaveTextContent('Weekly average82.1 kg-0.4 kg on last week')
})
