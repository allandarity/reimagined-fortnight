import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatMonthTick, monthTicks } from '../../lib/dates'
import { formatCompact, formatDecimal } from '../../lib/format'
import { type ChartGoal, endWithGoals, goalAt, type GoalLook, GoalMarks } from './goalMarks'
import { axisStyle, crosshair, gridStyle, TooltipBox } from './parts'

export interface Series {
  key: string
  label: string
  color: string
  dashed?: boolean
}

export interface LinePoint {
  /** A time in milliseconds, or a word for under the axis. */
  x: number | string
  title: string
  values: Record<string, number | null>
}

interface Props {
  series: Series[]
  points: LinePoint[]
  format: (value: number) => string
  height?: number
  fromZero?: boolean
  /** For scales with fixed ends, where a small dip would otherwise fill the chart. */
  domain?: [number, number]
  dots?: boolean
  /** Only over time. */
  goals?: ChartGoal[]
  goalLook?: GoalLook
}

/** One or more measurements over the same days. Put a legend beside it as soon as there are two. */
export function Lines({
  series,
  points,
  format,
  height = 240,
  fromZero = false,
  domain,
  dots = false,
  goals = [],
  goalLook = 'path',
}: Props) {
  const first = points[0]?.x
  const last = points.at(-1)?.x
  const time = typeof first === 'number' && typeof last === 'number' ? { first, last: endWithGoals(goals, goalLook, first, last) } : null
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={points} margin={{ top: goals.length > 0 ? 24 : 8, right: 8, bottom: 0, left: 0 }}>
        <CartesianGrid {...gridStyle} />
        <XAxis
          dataKey="x"
          tick={axisStyle}
          tickLine={false}
          axisLine={{ stroke: 'var(--line)' }}
          padding={{ left: 8, right: 8 }}
          minTickGap={16}
          {...(time && {
            type: 'number' as const,
            scale: 'time' as const,
            domain: [time.first, time.last],
            ticks: monthTicks(time.first, time.last),
            tickFormatter: formatMonthTick,
          })}
        />
        <YAxis
          width={44}
          domain={domain ?? (fromZero ? [0, 'auto'] : ['auto', 'auto'])}
          allowDecimals={!domain}
          tick={axisStyle}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value: number) => (value >= 10_000 ? formatCompact(value) : formatDecimal(value))}
        />
        <Tooltip
          cursor={crosshair}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as LinePoint | undefined
            if (!active || !point) return null
            const goal = typeof point.x === 'number' ? goalAt(goals, goalLook, point.x) : null
            return (
              <TooltipBox
                title={point.title}
                rows={[
                  ...series.flatMap(({ key, label, color }) => {
                    const value = point.values[key]
                    return value == null ? [] : [{ label, value: format(value), color }]
                  }),
                  ...(goal == null ? [] : [{ label: 'goal', value: format(goal), color: 'var(--goal)' }]),
                ]}
              />
            )
          }}
        />
        {time && <GoalMarks goals={goals} look={goalLook} first={time.first} end={time.last} />}
        {series.map(({ key, color, dashed }) => (
          <Line
            key={key}
            dataKey={(point: LinePoint) => point.values[key]}
            stroke={color}
            strokeWidth={2}
            strokeDasharray={dashed ? '6 4' : undefined}
            strokeLinecap="round"
            strokeLinejoin="round"
            connectNulls
            isAnimationActive={false}
            dot={dots ? { r: 4, fill: color, stroke: 'var(--card)', strokeWidth: 2, strokeDasharray: '0' } : false}
            activeDot={{ r: 5, fill: color, stroke: 'var(--card)', strokeWidth: 2 }}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  )
}
