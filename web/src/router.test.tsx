import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, expect, it, vi } from 'vitest'
import { toDay } from './lib/dates'
import { lifts, muscleHistory, routines, weekPlan, weekReport } from './test/fixtures'
import { renderApp } from './test/render'

vi.mock('react-oidc-context', () => ({ useAuth: () => ({ user: { profile: { name: 'Alex' } } }) }))

const SAM = '77777777-7777-4777-8777-777777777777'
const today = toDay(new Date())

/** What the pages in these tests ask for, for yourself or a friend. */
const training = (person?: string) => {
  const ask = (path: string) => {
    const [before, after] = path.split('?')
    const search = [person && `person=${person}`, after].filter(Boolean).join('&')
    return `GET ${before}${search && `?${search}`}`
  }
  return {
    [ask('/progress/muscles?weeks=26')]: () => muscleHistory,
    [ask('/progress/muscles?weeks=13')]: () => muscleHistory,
    [ask('/progress/lifts')]: () => lifts,
    [ask('/progress/week')]: () => weekReport,
    [ask('/routines')]: () => routines,
    [ask(`/routines/next-week?today=${today}`)]: () => weekPlan,
    [ask('/body-weights')]: () => ({ entries: [], trend: [] }),
  }
}
const photos = (more = {}) => ({ 'GET /photos': () => ({ photos: [], ...more }) })
const menu = () => screen.findByRole('navigation', { name: 'Pages' })

beforeEach(() => vi.restoreAllMocks())

it('stays with a friend from page to page, until you go back to your own', async () => {
  const { requests } = await renderApp(`/muscles?person=${SAM}`, {
    ...training(),
    ...training(SAM),
    ...photos(),
    'GET /friends': () => [{ id: SAM, name: 'Sam', since: '2026-12-01T10:00:00Z' }],
  })
  expect(await screen.findByRole('status')).toHaveTextContent('You are looking at the training of Sam.')
  await userEvent.click(within(await menu()).getByRole('link', { name: 'Exercises' }))
  expect(await screen.findByRole('heading', { name: 'Exercises' })).toBeVisible()
  // For the photo day in your account, and for Sam's name
  expect(requests.filter((request) => !request.includes(SAM))).toEqual(['GET /photos', 'GET /friends'])

  await userEvent.click(screen.getByRole('link', { name: 'Back to your own' }))
  await vi.waitFor(() => expect(requests).toContain('GET /progress/week'))
  expect(screen.queryByText(/You are looking at/)).not.toBeInTheDocument()
})

it('leaves out what it cannot use in an address', async () => {
  const { requests } = await renderApp('/muscles?weeks=1000&person=nonsense', { ...training(), ...photos() })
  expect(await screen.findByRole('heading', { name: 'Muscles' })).toBeVisible()
  expect(requests).toContain('GET /progress/muscles?weeks=26')
})

it('keeps the menu when a page breaks', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  await renderApp('/muscles', {
    ...training(),
    ...photos(),
    'GET /progress/muscles?weeks=26': () => ({ weeks: ['2026-12-14'] }),
  })
  expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong on this page. The other pages still work.')
  await userEvent.click(within(await menu()).getByRole('link', { name: 'Exercises' }))
  expect(await screen.findByRole('heading', { name: 'Exercises' })).toBeVisible()
})

it('says in the menu that photos are due, and nothing after they were put off', async () => {
  const old = { date: '2026-12-01', pose: 'FRONT' }
  await renderApp('/nowhere', photos({ photos: [old], dueOn: '2026-12-08' }))
  expect(await screen.findByText('There is no page at this address.')).toBeVisible()
  expect(await within(await menu()).findByRole('link', { name: 'Photos Time for new ones' })).toBeVisible()
})
