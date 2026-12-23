import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { createMemoryHistory, createRootRoute, createRouter, RouterProvider } from '@tanstack/react-router'
import { render } from '@testing-library/react'
import type { ReactNode } from 'react'
import { vi } from 'vitest'

type Answer = (request: Request) => unknown

/** Renders a page against a fake server, given as "METHOD /path" to answer. Throw a Response to refuse. */
export function renderPage(page: ReactNode, routes: Record<string, Answer> = {}) {
  const requests: string[] = []
  vi.stubGlobal('fetch', async (request: Request) => {
    const { pathname, search } = new URL(request.url)
    const key = `${request.method} ${pathname.replace('/api/v1', '')}${search}`
    requests.push(key)
    const route = routes[key]
    if (!route) throw new Error(`Unexpected request: ${key}`)
    const body = await route(request)
    if (body instanceof Response) return body
    return body === undefined ? new Response(null, { status: 204 }) : Response.json(body)
  })
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  // Links need a router, even if they lead nowhere here
  const router = createRouter({
    routeTree: createRootRoute({ component: () => page }),
    history: createMemoryHistory(),
  })
  render(
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router as never} />
    </QueryClientProvider>,
  )
  return { requests }
}

export function problem(status: number, detail: string) {
  return Response.json({ status, detail }, { status, headers: { 'Content-Type': 'application/problem+json' } })
}
