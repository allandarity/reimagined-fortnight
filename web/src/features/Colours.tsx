import { useState } from 'react'
import { Choice } from '../components/ui/Choice'

/** What they look like is in colours.css. The first is for people who never chose. */
const schemes = [
  { value: 'volt', label: 'Volt' },
  { value: 'plates', label: 'Plates' },
] as const
type Scheme = (typeof schemes)[number]['value']

const key = 'colours'
const chosen = (): Scheme => schemes.find(({ value }) => value === localStorage.getItem(key))?.value ?? schemes[0].value

/** On the root, as menus and dialogs are drawn outside of the app. */
export function applyColours() {
  document.documentElement.dataset.colours = chosen()
}

/** Remembered in this browser, so a phone and a laptop can differ. */
export function ColourChoice() {
  const [scheme, setScheme] = useState(chosen)
  const choose = (value: Scheme) => {
    localStorage.setItem(key, value)
    setScheme(value)
    applyColours()
  }
  return (
    <div className="flex items-center justify-between gap-4 px-3 py-2">
      <span aria-hidden>Colours</span>
      <Choice label="Colours" options={schemes} value={scheme} onChange={choose} />
    </div>
  )
}
