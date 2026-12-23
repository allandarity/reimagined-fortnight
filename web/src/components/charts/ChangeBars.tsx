import type { ReactNode } from 'react'

export interface Change {
  key: string
  label: ReactNode
  percent: number
  /** Read next to the bar. */
  value: string
}

/** Bars to either side of "same as last time". Every bar has its number beside it, so there is nothing to hover for. */
export function ChangeBars({ changes }: { changes: Change[] }) {
  // One lift that jumped by half would flatten all others, so the scale stops at 20%
  const scale = Math.min(20, Math.max(5, ...changes.map((change) => Math.abs(change.percent))))
  return (
    <ul className="flex flex-col">
      {changes.map((change) => {
        const length = (Math.min(Math.abs(change.percent), scale) / scale) * 50
        const up = change.percent >= 0
        return (
          <li
            key={change.key}
            className="grid grid-cols-[minmax(0,1fr)_4.5rem_5rem] items-center gap-3 rounded py-1 text-sm hover:bg-well sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)_5rem]"
          >
            <span className="truncate">{change.label}</span>
            <span aria-hidden className="relative h-3.5">
              <span className="absolute inset-y-[-0.25rem] left-1/2 w-px bg-level" />
              {length > 0 && (
                <span
                  className={`absolute inset-y-0 ${up ? 'left-1/2 rounded-r-sm bg-accent' : 'right-1/2 rounded-l-sm bg-down'}`}
                  style={{ width: `${length}%` }}
                />
              )}
            </span>
            <span className="text-right tabular-nums">{change.value}</span>
          </li>
        )
      })}
    </ul>
  )
}
