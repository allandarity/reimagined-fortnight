import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import { problem, renderPage } from '../test/render'
import { InvitePage } from './InvitePage'

it('says what is shared before anything is, and shares only when asked to', async () => {
  const onAccepted = vi.fn()
  const { requests } = renderPage(<InvitePage token="abc" onAccepted={onAccepted} />, {
    'GET /friend-invites/abc': () => ({ from: 'Sam', own: false }),
    'POST /friend-invites/abc': () => ({ id: 'sam', name: 'Sam', since: '2026-12-23T10:00:00Z' }),
  })
  expect(await screen.findByText(/with every set and your notes/)).toBeVisible()
  expect(screen.getByText(/Your body weight and photos stay private/)).toBeVisible()
  expect(requests).toEqual(['GET /friend-invites/abc'])
  await userEvent.click(screen.getByRole('button', { name: 'Share with Sam' }))
  await vi.waitFor(() => expect(onAccepted).toHaveBeenCalledWith('sam'))
})

it('does not let you accept your own', async () => {
  renderPage(<InvitePage token="abc" onAccepted={() => {}} />, {
    'GET /friend-invites/abc': () => ({ from: 'Alex', own: true }),
  })
  expect(await screen.findByRole('heading', { name: 'This is your own invite' })).toBeVisible()
  expect(screen.queryByRole('button')).not.toBeInTheDocument()
})

it('explains an invite that no longer works', async () => {
  renderPage(<InvitePage token="abc" onAccepted={() => {}} />, {
    'GET /friend-invites/abc': () => problem(404, "This invite doesn't work any more. Ask for a new one."),
  })
  expect(await screen.findByRole('alert')).toHaveTextContent('Ask for a new one.')
})
