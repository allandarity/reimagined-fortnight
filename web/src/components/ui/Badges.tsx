import { ArrowDown, ArrowDownRight, ArrowRight, ArrowUp, ArrowUpRight, Minus, Sparkles, Trophy } from 'lucide-react'
import type { ReactNode } from 'react'
import type { Comparison, Trend } from '../../api/generated'
import { formatPercent } from '../../lib/format'

/** The icon carries the colour and the words carry the meaning, so neither is needed to read the other. */
function IconLabel({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-sm font-medium whitespace-nowrap">
      {icon}
      {children}
    </span>
  )
}

const trends: Record<Trend, { label: string; icon: ReactNode }> = {
  CLIMBING: { label: 'Climbing', icon: <ArrowUpRight aria-hidden className="size-4 text-accent" /> },
  HOLDING: { label: 'Holding', icon: <ArrowRight aria-hidden className="size-4 text-muted" /> },
  SLIPPING: { label: 'Slipping', icon: <ArrowDownRight aria-hidden className="size-4 text-down" /> },
  NEW: { label: 'Too new to tell', icon: <Sparkles aria-hidden className="size-4 text-muted" /> },
}

export const trendLabel = (trend: Trend) => trends[trend].label

export function TrendBadge({ trend, changePercent }: { trend: Trend; changePercent?: number | null }) {
  return (
    <IconLabel icon={trends[trend].icon}>
      {trends[trend].label}
      {changePercent != null && <span className="font-normal text-muted">{formatPercent(changePercent)}</span>}
    </IconLabel>
  )
}

/** The same in a list, where the arrow and the percentage are enough to see. */
export const TrendMark = ({ trend, changePercent }: { trend: Trend; changePercent?: number | null }) => (
  <span className="inline-flex shrink-0 items-center gap-1 self-center tabular-nums">
    {trends[trend].icon}
    <span className="sr-only">{trends[trend].label}</span>
    {changePercent == null ? <span aria-hidden>new</span> : formatPercent(changePercent)}
  </span>
)

export function VerdictBadge({ comparison }: { comparison: Comparison }) {
  const change = comparison.changePercent
  switch (comparison.verdict) {
    case 'UP':
      return (
        <IconLabel icon={<ArrowUp aria-hidden className="size-4 text-accent" />}>
          {change == null ? 'Up' : `${formatPercent(change)} on last time`}
        </IconLabel>
      )
    case 'DOWN':
      return (
        <IconLabel icon={<ArrowDown aria-hidden className="size-4 text-down" />}>
          {change == null ? 'Down' : `${formatPercent(change)} on last time`}
        </IconLabel>
      )
    case 'SAME':
      return <IconLabel icon={<Minus aria-hidden className="size-4 text-muted" />}>Level with last time</IconLabel>
    case 'FIRST':
      return <IconLabel icon={<Sparkles aria-hidden className="size-4 text-muted" />}>First time</IconLabel>
  }
}

export function RecordBadge({ children }: { children: ReactNode }) {
  return <IconLabel icon={<Trophy aria-hidden className="size-4 text-gold" />}>{children}</IconLabel>
}
