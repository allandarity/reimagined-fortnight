import { type ReactNode, useState } from 'react'
import { Button } from '../ui/Button'
import { Legend } from './parts'

export const pairColors = ['var(--accent)', 'var(--other)'] as const

export interface PairRow {
  key: string
  label: ReactNode
  /** Null when there is nothing to show for that side. */
  values: [number | null, number | null]
}

interface Props {
  names: [string, string]
  rows: PairRow[]
  format: (value: number) => string
  /** Starts with this many rows and a button for the rest. */
  shortened?: number
}

/** Two people side by side, on one scale for all rows. */
export function PairBars({ names, rows, format, shortened = Infinity }: Props) {
  const [all, setAll] = useState(false)
  const shown = all ? rows : rows.slice(0, shortened)
  const most = Math.max(1, ...shown.flatMap((row) => row.values.map((value) => value ?? 0)))
  return (
    <div className="flex flex-col gap-3">
      <Legend items={names.map((label, side) => ({ label, color: pairColors[side]!, mark: 'bar' }))} />
      <ul className="flex flex-col gap-2.5">
        {shown.map((row) => (
          <li key={row.key} className="grid grid-cols-1 gap-x-4 text-sm sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] sm:items-center">
            <span className="truncate">{row.label}</span>
            <span className="flex flex-col gap-0.5">
              {row.values.map((value, side) => (
                <span key={names[side]} className="flex items-center gap-2">
                  <span className="sr-only">{names[side]}</span>
                  <span aria-hidden className="h-2.5 flex-1">
                    <span
                      className="block h-full rounded-r-sm"
                      style={{ width: `${((value ?? 0) / most) * 100}%`, background: pairColors[side] }}
                    />
                  </span>
                  <span className="w-20 shrink-0 text-right leading-4 tabular-nums">{value == null ? '–' : format(value)}</span>
                </span>
              ))}
            </span>
          </li>
        ))}
      </ul>
      {shown.length < rows.length && (
        <Button className="self-start" onClick={() => setAll(true)}>
          Show all {rows.length}
        </Button>
      )}
    </div>
  )
}
