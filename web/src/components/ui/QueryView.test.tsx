import { useQuery } from '@tanstack/react-query'
import { screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { renderPage } from '../../test/render'
import { QueryView } from './QueryView'

type Answer = () => Promise<string>

function Page({ main, side, enabled }: { main: Answer; side: Answer; enabled?: boolean }) {
  const page = useQuery({ queryKey: ['main'], queryFn: main })
  const tips = useQuery({ queryKey: ['side'], queryFn: side, enabled, retry: 1, retryDelay: 60_000 })
  return (
    <QueryView query={page} waitFor={[tips]}>
      {(text) => (
        <p>
          {tips.data ?? 'no tips'}, {text}
        </p>
      )}
    </QueryView>
  )
}

it('shows everything at once, so that nothing moves', async () => {
  const side = Promise.withResolvers<string>()
  let answered = false
  renderPage(<Page main={async () => ((answered = true), 'numbers')} side={() => side.promise} />)
  await waitFor(() => expect(answered).toBe(true))
  expect(await screen.findByRole('status')).toHaveTextContent('Loading')
  expect(screen.queryByText(/numbers/)).not.toBeInTheDocument()
  side.resolve('tips')
  expect(await screen.findByText('tips, numbers')).toBeVisible()
})

it('does not wait for what fails or is not asked for', async () => {
  // It would be tried again in a minute
  renderPage(<Page main={async () => 'numbers'} side={() => Promise.reject(new Error('Out of order'))} />)
  expect(await screen.findByText('no tips, numbers')).toBeVisible()
  renderPage(<Page main={async () => 'numbers too'} side={() => Promise.reject(new Error('Never asked'))} enabled={false} />)
  expect(await screen.findByText('no tips, numbers too')).toBeVisible()
})

it('stays when something on it asks again for what failed', async () => {
  const Tips = () => <p>{useQuery({ queryKey: ['side'], queryFn: refuse }).data ?? 'no tips'}</p>
  const refuse = vi.fn(async (): Promise<string> => {
    throw new Error('Refused')
  })
  const Outer = () => {
    const page = useQuery({ queryKey: ['main'], queryFn: async () => 'numbers' })
    const tips = useQuery({ queryKey: ['side'], queryFn: refuse })
    return (
      <QueryView query={page} waitFor={[tips]}>
        {() => <Tips />}
      </QueryView>
    )
  }
  renderPage(<Outer />)
  await screen.findByText('no tips')
  await new Promise((done) => setTimeout(done, 100))
  expect(screen.getByText('no tips')).toBeVisible()
  // Once for the page, and once more for the tips on it
  expect(refuse.mock.calls.length).toBeLessThanOrEqual(2)
})

it('shows the error of what the page is about, and tries again when asked', async () => {
  let failing = true
  const main = async () => {
    if (failing) throw new Error('Out of order')
    return 'numbers'
  }
  renderPage(<Page main={main} side={() => new Promise(() => {})} enabled={false} />)
  const again = await screen.findByRole('button', { name: 'Try again' })
  failing = false
  again.click()
  expect(await screen.findByText('no tips, numbers')).toBeVisible()
})
