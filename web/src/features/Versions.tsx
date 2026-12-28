import { type ReactNode, useSyncExternalStore } from 'react'
import { Choice } from '../components/ui/Choice'

function onChoice(changed: () => void) {
  window.addEventListener('storage', changed)
  return () => window.removeEventListener('storage', changed)
}

/**
 * Different layouts of the same page to try out. The choice is remembered, so one can be used for a while before deciding.
 * After that, delete the other versions and this call. It can be called in several places for the same thing.
 */
export function useVersion<T extends string>(
  page: string,
  versions: readonly [{ value: T; label: string }, ...{ value: T; label: string }[]],
): [T, ReactNode] {
  const key = `version-${page}`
  const stored = useSyncExternalStore(onChoice, () => localStorage.getItem(key))
  const chosen = versions.find((version) => version.value === stored)?.value ?? versions[0].value
  const choose = (value: T) => {
    localStorage.setItem(key, value)
    // Browsers only tell the other tabs
    window.dispatchEvent(new StorageEvent('storage', { key }))
  }
  return [
    chosen,
    <div key="versions" className="-mb-2 flex flex-wrap items-center justify-end gap-x-3 gap-y-1 text-sm">
      <span className="text-muted">Versions to try</span>
      <Choice label="Version of this page" options={versions} value={chosen} onChange={choose} />
    </div>,
  ]
}
