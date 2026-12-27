import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { RouterProvider } from '@tanstack/react-router'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { AuthProvider } from 'react-oidc-context'
import { isProblem } from './api/errors'
import { client } from './api/generated/client.gen'
import { accessToken, returnAddress, userManager } from './auth'
import { applyColours } from './features/Colours'
import { SignInGate } from './features/SignInGate'
import { createAppRouter } from './router'
import './styles.css'

client.setConfig({ auth: accessToken })
applyColours()

const router = createAppRouter()

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Training data only changes through this app, which refreshes everything when it does
      staleTime: 5 * 60_000,
      // Asking again will not fix a refusal, only an outage
      retry: (failures, error) => failures < 2 && !(isProblem(error) && error.status < 500),
    },
  },
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider
      userManager={userManager}
      onSigninCallback={(user) => router.history.replace(returnAddress(user))}
      onRemoveUser={() => queryClient.clear()}
    >
      <QueryClientProvider client={queryClient}>
        <SignInGate>
          <RouterProvider router={router} />
        </SignInGate>
      </QueryClientProvider>
    </AuthProvider>
  </StrictMode>,
)
