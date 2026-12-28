import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonthTick, formatTime, monthTicks } from '../../lib/dates'
import { type ChartGoal, endWithGoals, goalAt, type GoalLook, GoalMarks } from './goalMarks'
import { axisStyle, crosshair, gridStyle, type LegendItem, TooltipBox, type TooltipRow } from './parts'

export interface TrendPoint {
  time: number
  value: number | null
  trend: number | null
  /** Marks a personal record. */
  record?: boolean
}

interface Props<P> {
  points: P[]
  valueLabel: string
  trendLabel: string
  format: (value: number) => string
  /** What else to say about a point. */
  details?: (point: P) => TooltipRow[]
  goals?: ChartGoal[]
  goalLook?: GoalLook
}

const dotColor = 'var(--level)'
const lineColor = 'var(--accent)'
const recordColor = 'var(--gold)'

export function dotsAndTrendLegend(valueLabel: string, trendLabel: string, records = false): LegendItem[] {
  return [
    { label: trendLabel, color: lineColor, mark: 'line' },
    { label: valueLabel, color: dotColor, mark: 'dot' },
    ...(records ? [{ label: 'Personal record', color: recordColor, mark: 'dot' as const }] : []),
  ]
}

/** Single measurements as quiet dots behind the line that matters. One day is noise, the line is the answer. */
export function DotsAndTrend<P extends TrendPoint>({ points, valueLabel, trendLabel, format, details, goals = [], goalLook = 'path' }: Props<P>) {
  const first = points[0]
  const last = points.at(-1)
  if (!first || !last) return null
  const end = endWithGoals(goals, goalLook, first.time, last.time)
  return (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={points} margin={{ top: goals.length > 0 ? 24 : 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...gridStyle} />
        <XAxis
          dataKey="time"
          type="number"
          scale="time"
          domain={[first.time, end]}
          padding={{ left: 8, right: 8 }}
          ticks={monthTicks(first.time, end)}
          tickFormatter={formatMonthTick}
          tick={axisStyle}
          tickLine={false}
          axisLine={{ stroke: 'var(--line)' }}
        />
        <YAxis domain={['auto', 'auto']} padding={{ bottom: 8 }} width={44} tick={axisStyle} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={crosshair}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as P | undefined
            if (!active || !point) return null
            const goal = goalAt(goals, goalLook, point.time)
            return (
              <TooltipBox
                title={formatTime(point.time)}
                rows={[
                  ...(point.value == null
                    ? []
                    : [
                        {
                          label: point.record ? `${valueLabel}, personal record` : valueLabel,
                          value: format(point.value),
                          color: point.record ? recordColor : dotColor,
                        },
                      ]),
                  ...(point.trend == null
                    ? []
                    : [{ label: trendLabel, value: format(point.trend), color: lineColor }]),
                  ...(goal == null ? [] : [{ label: 'goal', value: format(goal), color: 'var(--goal)' }]),
                  ...(details?.(point) ?? []),
                ]}
              />
            )
          }}
        />
        <GoalMarks goals={goals} look={goalLook} first={first.time} end={end} />
        <Line
          dataKey="value"
          stroke="none"
          isAnimationActive={false}
          activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2, fill: dotColor }}
          dot={({ key, cx, cy, payload }) =>
            cy == null || payload.value == null ? (
              <g key={key} />
            ) : (
              <circle
                key={key}
                cx={cx}
                cy={cy}
                r={payload.record ? 5 : 4}
                fill={payload.record ? recordColor : dotColor}
                stroke="var(--card)"
                strokeWidth={2}
              />
            )
          }
        />
        <Line
          dataKey="trend"
          stroke={lineColor}
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          dot={false}
          connectNulls
          isAnimationActive={false}
          activeDot={{ r: 5, stroke: 'var(--card)', strokeWidth: 2, fill: lineColor }}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}
