import { ErrorResponse, UserManager, type User } from 'oidc-client-ts'

const keycloak = import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8180'
const authority = `${keycloak}/realms/gym`

export const accountUrl = `${authority}/account`

/** Keycloak handles passwords and accounts. This app only ever sees tokens, kept for as long as the tab is open. */
export const userManager = new UserManager({
  authority,
  client_id: 'gym-web',
  redirect_uri: `${window.location.origin}/`,
  post_logout_redirect_uri: `${window.location.origin}/`,
  scope: 'openid profile email',
})

/** Where to go on after signing in. */
interface SignInState {
  returnTo: string
}

export function returnAddress(user: User | undefined) {
  return (user?.state as SignInState | undefined)?.returnTo ?? '/'
}

const currentAddress = (): SignInState => ({ returnTo: window.location.pathname + window.location.search })

export const signIn = () => userManager.signinRedirect({ state: currentAddress() })
export const createAccount = () => userManager.signinRedirect({ state: currentAddress(), prompt: 'create' })
export const signOut = () => userManager.signoutRedirect()

let renewal: Promise<User | null> | undefined

/** Tokens are renewed in the background, but not while a laptop is asleep. */
export async function accessToken() {
  let user = await userManager.getUser()
  if (user?.expired) {
    renewal ??= userManager.signinSilent().finally(() => {
      renewal = undefined
    })
    try {
      user = await renewal
    } catch (error) {
      // Only a refusal ends the session. When Keycloak can't be reached, the request fails and can be tried again.
      if (!(error instanceof ErrorResponse)) throw error
      await userManager.removeUser()
      return undefined
    }
  }
  return user?.access_token
}
