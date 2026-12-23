import type { ReactNode } from 'react'

export const axisStyle = { fontSize: 12, fill: 'var(--muted)' }
export const gridStyle = { stroke: 'var(--line)', vertical: false }
export const crosshair = { stroke: 'var(--muted)', strokeWidth: 1 }
export const referenceStyle = { stroke: 'var(--muted)', strokeWidth: 1.5, strokeDasharray: '6 4' }

/** RPE as people use it: hardly anyone logs a set below 6, but it has to fit when they do. */
export const rpeDomain = (values: number[]): [number, number] => [Math.floor(Math.min(6, ...values)), 10]

export type Mark = 'line' | 'dashes' | 'dot' | 'bar'

const marks: Record<Mark, string> = {
  line: 'h-0.5 w-4 rounded-full',
  dashes: 'h-0.5 w-4 mask-[linear-gradient(90deg,#000_40%,#0000_40%_60%,#000_60%)]',
  dot: 'size-2 rounded-full',
  bar: 'size-2.5 rounded-xs',
}

export function Key({ color, mark }: { color: string; mark: Mark }) {
  return <span aria-hidden className={`inline-block shrink-0 ${marks[mark]}`} style={{ background: color }} />
}

export interface LegendItem {
  label: string
  color: string
  mark: Mark
}

export function Legend({ items }: { items: LegendItem[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
      {items.map((item) => (
        <li key={item.label} className="inline-flex items-center gap-2">
          <Key color={item.color} mark={item.mark} />
          {item.label}
        </li>
      ))}
    </ul>
  )
}

export interface TooltipRow {
  label: string
  value: ReactNode
  color?: string
}

export function TooltipBox({ title, rows }: { title: ReactNode; rows: TooltipRow[] }) {
  return (
    <div className="rounded-md border border-line bg-card px-3 py-2 text-sm shadow-lg">
      <p className="mb-1 text-muted">{title}</p>
      {rows.map((row) => (
        <p key={row.label} className="flex items-center gap-2">
          {row.color && <Key color={row.color} mark="line" />}
          <strong className="font-semibold">{row.value}</strong>
          <span className="text-muted">{row.label}</span>
        </p>
      ))}
    </div>
  )
}
