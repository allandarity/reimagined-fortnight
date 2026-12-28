import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import type { PhotoDiary } from '../api/generated'
import { setsBetween } from '../features/PhotoFacts'
import { addDays, toDay } from '../lib/dates'
import { muscleHistory, totals } from '../test/fixtures'
import { renderPage } from '../test/render'
import { type PhotoFilters, PhotosPage } from './PhotosPage'

// jsdom can't draw, and has no addresses for images
vi.mock('../lib/photos', () => ({ preparePhoto: async () => ({ full: new Blob(['full']), small: new Blob(['small']) }) }))
beforeEach(() => {
  URL.createObjectURL = () => 'blob:photo'
})

const diary: PhotoDiary = {
  photos: [
    { date: '2026-12-02', pose: 'FRONT', weightKg: 83.5, weekWeightKg: 83.2 },
    { date: '2026-12-09', pose: 'FRONT', weightKg: null, weekWeightKg: 82.8 },
    { date: '2026-12-09', pose: 'BACK' },
    { date: '2026-12-16', pose: 'FRONT', weightKg: 82.1, weekWeightKg: 82.4 },
  ],
  dueOn: '2026-12-23',
}
const image = () => new Response(new Blob(['image']), { headers: { 'Content-Type': 'image/jpeg' } })
const server = {
  'GET /photos': () => diary,
  ...Object.fromEntries(
    diary.photos.flatMap(({ date, pose }) => ['FULL', 'SMALL'].map((size) => [`GET /photos/${date}/${pose}?size=${size}`, image])),
  ),
  'GET /progress/weeks?weeks=260': () => [totals],
  'GET /progress/muscles?weeks=260': () => muscleHistory,
  'GET /body-weights': () => ({ entries: [] }),
}

/** The address, which the router keeps in the app. */
function Page({ start = {} }: { start?: PhotoFilters }) {
  const [filters, setFilters] = useState(start)
  return <PhotosPage filters={filters} onFilters={setFilters} />
}

const left = () => screen.findByRole('figure', { name: 'Photo on the left' })
const right = () => screen.findByRole('figure', { name: 'Photo on the right' })

it('puts the first and the last photo next to each other with the weight of that day', async () => {
  renderPage(<Page />, server)
  expect(await within(await left()).findByRole('img', { name: 'Front, 2 Dec 2026' })).toBeVisible()
  expect(await within(await right()).findByRole('img', { name: 'Front, 16 Dec 2026' })).toBeVisible()
  expect(await left()).toHaveTextContent('83.5 kg that day')
  const facts = screen.getByRole('table', { name: 'What you weighed and did' })
  expect(within(facts).getByRole('row', { name: /Weight that day/ })).toHaveTextContent('83.5 kg82.1 kg-1.4 kg')
  await waitFor(() => expect(within(facts).getByRole('row', { name: /^Sets/ })).toHaveTextContent('–72'))
})

it('goes through the photos one by one, from the arrows and from the row', async () => {
  renderPage(<Page start={{ view: 'one' }} />, server)
  const photo = await screen.findByRole('figure', { name: 'Photo' })
  expect(within(photo).getByRole('button', { name: 'Photo after' })).toBeDisabled()
  await userEvent.click(within(photo).getByRole('button', { name: 'Photo before' }))
  expect(await within(photo).findByRole('img', { name: 'Front, 9 Dec 2026' })).toBeVisible()
  expect(photo).toHaveTextContent('82.8 kg on average in the week of 9 Dec')
  const row = screen.getByRole('list', { name: 'All photos of this pose' })
  await userEvent.click(within(row).getAllByRole('button')[0]!)
  expect(await within(photo).findByRole('img', { name: 'Front, 2 Dec 2026' })).toBeVisible()
})

it('plays from the first photo to the last', async () => {
  renderPage(<Page start={{ view: 'one', to: '2026-12-02' }} />, server)
  const photo = await screen.findByRole('figure', { name: 'Photo' })
  await userEvent.click(screen.getByRole('button', { name: 'Play week by week' }))
  expect(await within(photo).findByRole('img', { name: 'Front, 16 Dec 2026' }, { timeout: 3000 })).toBeVisible()
  expect(await screen.findByRole('button', { name: 'Play week by week' }, { timeout: 2000 })).toBeVisible()
})

it('keeps to the muscles that a pose shows', async () => {
  renderPage(<Page />, server)
  expect(await screen.findByText('Sets a week in between')).toBeVisible()
  expect(screen.getByText('Shoulders')).toBeVisible()
  expect(screen.queryByText('Forearms')).not.toBeInTheDocument()
  await userEvent.click(screen.getByRole('button', { name: 'Back' }))
  expect(await screen.findByRole('img', { name: 'Back, 9 Dec 2026' })).toBeVisible()
  expect(screen.queryByText('Sets a week in between')).not.toBeInTheDocument()
})

it('counts the sets between two photos in whole weeks', () => {
  expect(setsBetween(muscleHistory, '2026-12-09', '2026-12-16')?.map(({ sets }) => sets)).toEqual([6, 12, 1])
  expect(setsBetween(muscleHistory, '2026-12-09', '2026-12-21')?.map(({ sets }) => sets)).toEqual([6, 13.5, 1])
  expect(setsBetween(muscleHistory, '2026-12-09', '2026-12-11')).toBeUndefined()
})

it('saves photos together with the weight of that day', async () => {
  const today = toDay(new Date())
  const photos: PhotoDiary['photos'] = []
  const { requests } = renderPage(<Page />, {
    ...server,
    'GET /photos': () => ({ photos, dueOn: photos.length ? addDays(today, 7) : null }),
    [`PUT /body-weights/${today}`]: () => undefined,
    [`PUT /photos/${today}/SIDE`]: () => void photos.push({ date: today, pose: 'SIDE', weightKg: 81, weekWeightKg: 81 }),
    [`GET /photos/${today}/SIDE?size=FULL`]: image,
    [`GET /photos/${today}/SIDE?size=SMALL`]: image,
  })
  expect(await screen.findByText("See what the numbers can't show")).toBeVisible()
  await userEvent.click(screen.getAllByRole('button', { name: 'Add photos' })[0]!)
  const dialog = await screen.findByRole('dialog')
  const day = within(dialog).getByLabelText('Day')
  await userEvent.clear(day)
  await userEvent.type(day, '0026-12-28')
  expect(day).toBeInvalid()
  await userEvent.clear(day)
  await userEvent.type(day, today)
  await userEvent.type(within(dialog).getByLabelText('Weight in kg'), '81')
  expect(within(dialog).getByRole('button', { name: 'Save photos' })).toBeDisabled()
  await userEvent.upload(within(dialog).getByLabelText('Side'), new File(['x'], 'side.jpg', { type: 'image/jpeg' }))
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save photos' }))
  expect(await screen.findByRole('figure', { name: 'Photo' })).toHaveTextContent('81 kg that day')
  expect(requests).toEqual(expect.arrayContaining([`PUT /body-weights/${today}`, `PUT /photos/${today}/SIDE`]))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})

it('compares from the older photo to the newer one, whichever side they are on', async () => {
  renderPage(<Page start={{ from: '2026-12-16', to: '2026-12-02' }} />, server)
  expect(await screen.findByRole('heading', { name: '2 weeks apart' })).toBeInTheDocument()
  const facts = screen.getByRole('table', { name: 'What you weighed and did' })
  expect(within(facts).getByRole('row', { name: /Weight that day/ })).toHaveTextContent('82.1 kg83.5 kg-1.4 kg')
})
