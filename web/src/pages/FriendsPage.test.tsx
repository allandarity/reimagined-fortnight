import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, it, vi } from 'vitest'
import type { Friend, Invite } from '../api/generated'
import { renderPage } from '../test/render'
import { FriendsPage } from './FriendsPage'

const sam: Friend = { id: '77777777-7777-4777-8777-777777777777', name: 'Sam', since: '2026-12-01T10:00:00Z' }
const invite: Invite = { token: 'secret', expiresAt: '2026-12-30T10:00:00Z' }
const link = `${window.location.origin}/invites/secret`

/** A server that remembers what was done. */
function page({ friends = [] as Friend[], invites = [] as Invite[] } = {}) {
  return renderPage(<FriendsPage />, {
    'GET /friends': () => friends,
    'GET /friend-invites': () => invites,
    'POST /friend-invites': () => ((invites = [invite]), invite),
    'DELETE /friend-invites/secret': () => void (invites = []),
    [`DELETE /friends/${sam.id}`]: () => void (friends = []),
  })
}

const withClipboard = (writeText: (text: string) => Promise<void>) =>
  vi.stubGlobal('navigator', Object.create(navigator, { clipboard: { value: { writeText } } }))

it('makes a link to send, and takes it back', async () => {
  const writeText = vi.fn(async () => {})
  withClipboard(writeText)
  page()
  expect(await screen.findByText(/^Nobody yet/)).toBeVisible()
  await userEvent.click(screen.getByRole('button', { name: 'Make a link' }))
  expect(await screen.findByLabelText('Invite link')).toHaveValue(link)
  await userEvent.click(screen.getByRole('button', { name: 'Copy' }))
  expect(await screen.findByRole('button', { name: 'Copied' })).toBeVisible()
  expect(writeText).toHaveBeenCalledWith(link)

  await userEvent.click(screen.getByRole('button', { name: 'Withdraw' }))
  await waitFor(() => expect(screen.queryByLabelText('Invite link')).not.toBeInTheDocument())
})

it('selects the link when the browser does not let it copy', async () => {
  withClipboard(() => Promise.reject(new Error('Not allowed')))
  page({ invites: [invite] })
  await userEvent.click(await screen.findByRole('button', { name: 'Copy' }))
  const field = screen.getByLabelText<HTMLInputElement>('Invite link')
  await waitFor(() => expect(field.value.slice(field.selectionStart!, field.selectionEnd!)).toBe(link))
  expect(screen.getByRole('button', { name: 'Copy' })).toBeVisible()
})

it('asks before it stops sharing', async () => {
  const { requests } = page({ friends: [sam] })
  await userEvent.click(await screen.findByRole('button', { name: 'Stop sharing' }))
  const dialog = screen.getByRole('dialog', { name: 'Stop sharing with Sam?' })
  await userEvent.click(within(dialog).getByRole('button', { name: 'Keep sharing' }))
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  expect(requests).not.toContain(`DELETE /friends/${sam.id}`)

  await userEvent.click(screen.getByRole('button', { name: 'Stop sharing' }))
  await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop sharing' }))
  expect(await screen.findByText(/^Nobody yet/)).toBeVisible()
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
})
