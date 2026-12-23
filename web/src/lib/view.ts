import { useNavigate, useSearch } from '@tanstack/react-router'
import { useSyncExternalStore } from 'react'

/** What the large panel of a page shows. It is in the address, so the back button, a refresh and a link keep it. */
export function useView() {
  const { view } = useSearch({ strict: false }) as { view?: string }
  const navigate = useNavigate()
  const pick = (key?: string) =>
    navigate({ search: ((before: object) => ({ ...before, view: key })) as never, replace: true, resetScroll: false })
  return [view, pick] as const
}

const wide = () => (typeof matchMedia === 'function' ? matchMedia('(min-width: 64rem)') : null)

/** Whether there is room for a list and what you pick from it next to each other. Tests have no window to measure and get the wide one. */
export const useWide = () =>
  useSyncExternalStore(
    (changed) => {
      const query = wide()
      query?.addEventListener('change', changed)
      return () => query?.removeEventListener('change', changed)
    },
    () => wide()?.matches ?? true,
  )
