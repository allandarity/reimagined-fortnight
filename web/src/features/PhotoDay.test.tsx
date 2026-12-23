import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it } from 'vitest'
import type { PhotoDiary, Weekday } from '../api/generated'
import { addDays, nextWeekday, toDay } from '../lib/dates'
import { renderPage } from '../test/render'
import { PhotoDay } from './PhotoDay'

it('keeps the day for photos with the account, and drops what was put off until the old one', async () => {
  const today = toDay(new Date())
  localStorage.setItem('photos-skipped-until', addDays(today, 5))
  const diary: PhotoDiary = { photos: [{ date: today, pose: 'FRONT' }], dueOn: addDays(today, 7) }
  renderPage(<PhotoDay />, {
    'GET /photos': () => diary,
    'PUT /photos/day': async (request) => {
      diary.photoDay = ((await request.json()) as { day?: Weekday }).day
    },
  })
  const day = await screen.findByRole('combobox', { name: 'Photo day' })
  expect(day).toHaveDisplayValue('Any day')
  await userEvent.selectOptions(day, 'Sunday')
  await waitFor(() => expect(diary.photoDay).toBe('SUNDAY'))
  await waitFor(() => expect(day).toHaveDisplayValue('Sunday'))
  expect(localStorage.getItem('photos-skipped-until')).toBeNull()
  await userEvent.selectOptions(day, 'Any day')
  await waitFor(() => expect(diary.photoDay).toBeUndefined())
})

it('finds the next weekday, a week later when it is that day already', () => {
  expect(nextWeekday('2026-12-23', 'THURSDAY')).toBe('2026-12-24')
  expect(nextWeekday('2026-12-23', 'WEDNESDAY')).toBe('2026-12-30')
  expect(nextWeekday('2026-12-23', 'MONDAY')).toBe('2026-12-28')
})
