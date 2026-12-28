import { ErrorResponse, type User } from 'oidc-client-ts'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { accessToken, returnAddress, userManager } from './auth'

const user = (token: string, expired = false) => ({ access_token: token, expired }) as User
const signedInAs = (current: User | null) => vi.spyOn(userManager, 'getUser').mockResolvedValue(current)
const forget = () => vi.spyOn(userManager, 'removeUser').mockResolvedValue()

beforeEach(() => {
  vi.spyOn(userManager, 'signinSilent')
})
afterEach(() => vi.restoreAllMocks())

it('uses the token as long as it is valid', async () => {
  signedInAs(user('valid'))
  expect(await accessToken()).toBe('valid')
  signedInAs(null)
  expect(await accessToken()).toBeUndefined()
  expect(userManager.signinSilent).not.toHaveBeenCalled()
})

it('renews an old token once, however many requests are waiting for it', async () => {
  signedInAs(user('old', true))
  vi.mocked(userManager.signinSilent).mockResolvedValue(user('new'))
  expect(await Promise.all([accessToken(), accessToken(), accessToken()])).toEqual(['new', 'new', 'new'])
  expect(userManager.signinSilent).toHaveBeenCalledTimes(1)
  await accessToken()
  expect(userManager.signinSilent).toHaveBeenCalledTimes(2)
})

it('ends the session when Keycloak refuses, not when it cannot be reached', async () => {
  signedInAs(user('old', true))
  const removed = forget()
  vi.mocked(userManager.signinSilent).mockRejectedValue(new TypeError('Failed to fetch'))
  await expect(accessToken()).rejects.toThrow('Failed to fetch')
  expect(removed).not.toHaveBeenCalled()

  vi.mocked(userManager.signinSilent).mockRejectedValue(new ErrorResponse({ error: 'invalid_grant' }))
  expect(await accessToken()).toBeUndefined()
  expect(removed).toHaveBeenCalled()
})

it('goes on where someone was before signing in', () => {
  expect(returnAddress({ state: { returnTo: '/invites/secret' } } as User)).toBe('/invites/secret')
  expect(returnAddress(undefined)).toBe('/')
})
