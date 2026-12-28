import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompact, formatDecimal } from '../../lib/format'
import { axisStyle, gridStyle, type LegendItem, referenceStyle, TooltipBox } from './parts'

export interface GoalPoint {
  key: string
  /** Under the axis. */
  label: string
  /** Above the numbers in the tooltip. */
  title: string
  /** Null when nobody knows, which is not the same as nothing. */
  value: number | null
  /** What it had to be, which can change along the way. */
  goal: number | null
  reached: boolean
  /** Said in the tooltip, as a colour alone doesn't say it. */
  verdict?: string
}

export const goalColumnsLegend: LegendItem[] = [
  { label: 'Reached', color: 'var(--accent)', mark: 'bar' },
  { label: 'Not reached', color: 'var(--level)', mark: 'bar' },
  { label: 'Goal', color: 'var(--muted)', mark: 'dashes' },
]

interface Props {
  points: GoalPoint[]
  valueLabel: string
  format: (value: number) => string
  height?: number
}

/** A column for each day, held against the goal of that day. */
export function GoalColumns({ points, valueLabel, format, height = 240 }: Props) {
  const data = points.map((point) => ({ ...point, fill: point.reached ? 'var(--accent)' : 'var(--level)' }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...gridStyle} />
        <XAxis
          dataKey="key"
          tickFormatter={(key: string) => points.find((point) => point.key === key)?.label ?? ''}
          tick={axisStyle}
          tickLine={false}
          axisLine={{ stroke: 'var(--line)' }}
          minTickGap={24}
        />
        <YAxis
          width={44}
          domain={[0, 'auto']}
          tick={axisStyle}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value: number) => (value >= 10_000 ? formatCompact(value) : formatDecimal(value))}
        />
        <Tooltip
          cursor={{ fill: 'var(--well)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as GoalPoint | undefined
            if (!active || !point) return null
            return (
              <TooltipBox
                title={point.title}
                rows={[
                  { label: valueLabel, value: point.value == null ? 'Not filled in' : format(point.value) },
                  ...(point.goal == null
                    ? []
                    : [{ label: point.verdict ? `goal, ${point.verdict.toLowerCase()}` : 'goal', value: format(point.goal) }]),
                ]}
              />
            )
          }}
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        <Line dataKey="goal" type="step" {...referenceStyle} dot={false} activeDot={false} connectNulls isAnimationActive={false} />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
