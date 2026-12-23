import type { ReactNode } from 'react'
import { useAuth } from 'react-oidc-context'
import { createAccount, signIn } from '../auth'
import { Button } from '../components/ui/Button'
import { ErrorNotice } from '../components/ui/Notice'
import { Logo } from './Logo'

export function SignInGate({ children }: { children: ReactNode }) {
  const auth = useAuth()
  if (auth.isAuthenticated || (auth.user && !auth.error)) return children
  if (auth.isLoading || auth.activeNavigator) return null
  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col justify-center gap-6 px-6 py-12">
      <Logo className="size-14 text-side [--ring:var(--side-ink)]" />
      <h1 className="text-4xl font-bold sm:text-5xl">See if last week beat the week before.</h1>
      <p className="text-lg text-muted">
        Upload your Hevy export and get, for every lift, whether it is moving, what to aim for next time, and which
        muscles are getting too few sets.
      </p>
      {auth.error && <ErrorNotice>Signing in didn't work. Try again.</ErrorNotice>}
      <div className="flex flex-wrap gap-3">
        <Button look="primary" onClick={signIn}>
          Sign in
        </Button>
        <Button onClick={createAccount}>Create an account</Button>
      </div>
    </main>
  )
}
