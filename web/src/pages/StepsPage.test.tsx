import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import type { StepDiary } from '../api/generated'
import { addDays, toDay } from '../lib/dates'
import { renderPage } from '../test/render'
import { StepsPage } from './StepsPage'

const today = toDay(new Date())

it('sets a goal, and says whether a day got there', async () => {
  const diary: StepDiary = { days: [] }
  const { requests } = renderPage(<StepsPage />, {
    'GET /steps': () => diary,
    'PUT /steps/goal': async (request) => {
      const { steps, startsOn } = (await request.json()) as { steps: number; startsOn: string }
      expect(startsOn).toBe(today)
      diary.goal = steps
    },
    [`PUT /steps/${today}`]: async (request) => {
      const { steps } = (await request.json()) as { steps: number }
      diary.days = [{ date: today, steps, goal: diary.goal, reached: steps >= diary.goal! }]
    },
  })
  await userEvent.click(await screen.findByRole('button', { name: 'Set a daily goal' }))
  await userEvent.clear(screen.getByLabelText('Steps a day'))
  await userEvent.type(screen.getByLabelText('Steps a day'), '8000')
  await userEvent.click(screen.getByRole('button', { name: 'Save goal' }))
  expect(await screen.findByText('Your goal is 8,000 a day.')).toBeVisible()

  const day = screen.getByLabelText('Day')
  await userEvent.clear(day)
  await userEvent.type(day, '0026-12-28')
  expect(day).toBeInvalid()
  await userEvent.clear(day)
  await userEvent.type(day, today)
  const save = async (steps: string) => {
    await userEvent.type(screen.getByLabelText('Steps'), steps)
    await userEvent.click(screen.getByRole('button', { name: 'Save steps' }))
  }
  const row = () => within(screen.getByRole('table', { name: 'All days, newest first' })).getAllByRole('row')[1]
  await save('6500')
  await waitFor(() => expect(row()).toHaveTextContent('6,5008,000Not yet'))
  expect(screen.getByRole('list', { name: 'What to improve' })).toHaveTextContent('1,500 to go')
  await save('8100')
  await waitFor(() => expect(row()).toHaveTextContent('8,1008,000Reached'))
  expect(screen.getByRole('tab', { name: /^Days at the goal/ })).toHaveTextContent('1 of 1')
  expect(requests).toContain(`PUT /steps/${today}`)
})

it('removes a day', async () => {
  const diary: StepDiary = { goal: 8000, days: [{ date: addDays(today, -1), steps: 5000, goal: 8000, reached: false }] }
  renderPage(<StepsPage />, {
    'GET /steps': () => diary,
    [`DELETE /steps/${addDays(today, -1)}`]: () => void (diary.days = []),
  })
  expect(await screen.findByText('Missed')).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: /^Remove/ }))
  expect(await screen.findByText('The first day you fill in starts the chart.')).toBeVisible()
})
