import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

type Answers = Record<string, (request: Request) => unknown>

/** Renders a page against a fake server, given as "METHOD /path" to answer. Throw a Response to refuse. */
export function renderPage(page: ReactNode, answers: Answers = {}) {
  // Links need a router, even if they lead nowhere here
  const router = createRouter({ routeTree: createRootRoute({ component: () => page }), history: createMemoryHistory() })
  return renderRoutes(<RouterProvider router={router as never} />, answers)
}

/** The whole app with its menu, opened at an address. The test has to say who is signed in, see router.test.tsx. */
export async function renderApp(address: string, answers: Answers) {
  // Only here, as it brings along every page
  const { createAppRouter } = await import('../router')
  const router = createAppRouter(createMemoryHistory({ initialEntries: [address] }))
  return renderRoutes(<RouterProvider router={router} />, answers)
}

function renderRoutes(routes: ReactNode, answers: Answers) {
  const requests: string[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname, search } = new URL(request.url)
    const key = `${request.method} ${pathname.replace('/api/v1', '')}${search}`
    requests.push(key)
    const answer = answers[key]
    if (!answer) throw new Error(`Unexpected request: ${key}`)
    const body = await answer(request)
    if (body instanceof Response) return body
    return body === undefined ? new Response(null, { status: 204 }) : Response.json(body)
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={queryClient}>{routes}</QueryClientProvider>)
  return { requests }
}

export function problem(status: number, detail: string) {
  return Response.json({ status, detail }, { status, headers: { 'Content-Type': 'application/problem+json' } })
}
