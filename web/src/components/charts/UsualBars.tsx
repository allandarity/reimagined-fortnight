import type { ReactNode } from 'react'
import { Key } from './parts'

export interface UsualRow {
  key: string
  label: ReactNode
  value: number
  /** Gets a tick to hold the bar against. */
  usual?: number
}

interface Props {
  rows: UsualRow[]
  format: (value: number) => string
  valueLabel: string
  usualLabel?: string
  /** The range to aim for, as a band behind the bars. */
  target?: { min: number; max: number; label: string }
}

/** Bars from one side with their number at the end, so there is nothing to hover for. */
export function UsualBars({ rows, format, valueLabel, usualLabel, target }: Props) {
  const scale = Math.max((target?.max ?? 0) * 1.25, 1, ...rows.map((row) => Math.max(row.value, row.usual ?? 0)))
  const position = (value: number) => `${(value / scale) * 100}%`
  return (
    <div className="flex flex-col gap-3">
      <ul className="flex flex-col">
        {rows.map((row) => (
          <li
            key={row.key}
            className="grid grid-cols-[minmax(0,7rem)_minmax(0,1fr)_auto] items-center gap-3 rounded text-sm hover:bg-well sm:grid-cols-[minmax(0,11rem)_minmax(0,1fr)_auto]"
          >
            <span className="truncate">{row.label}</span>
            <span aria-hidden className="relative h-8">
              {target && (
                <span
                  className="absolute inset-y-0 bg-accent/12"
                  style={{ left: position(target.min), width: position(target.max - target.min) }}
                />
              )}
              <span
                className="absolute inset-y-2.5 left-0 rounded-r-sm bg-accent"
                style={{ width: position(row.value) }}
              />
              {row.usual != null && (
                <span
                  className="absolute inset-y-1.5 w-0.5 rounded-full bg-ink outline-2 outline-card"
                  style={{ left: position(row.usual) }}
                />
              )}
            </span>
            <span className="min-w-10 text-right font-medium tabular-nums">{format(row.value)}</span>
            {row.usual != null && <span className="sr-only">usually {format(row.usual)}</span>}
          </li>
        ))}
      </ul>
      {(usualLabel || target) && (
        <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          <li className="inline-flex items-center gap-2">
            <Key color="var(--accent)" mark="bar" /> {valueLabel}
          </li>
          {usualLabel && (
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="inline-block h-3 w-0.5 rounded-full bg-ink" /> {usualLabel}
            </li>
          )}
          {target && (
            <li className="inline-flex items-center gap-2">
              <span aria-hidden className="inline-block size-3 bg-accent/12" /> {target.label}
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
