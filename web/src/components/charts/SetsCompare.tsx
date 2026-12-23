import { Bar, BarChart, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { LoggedSet } from '../../api/generated'
import { formatDecimal, formatSet } from '../../lib/format'
import { axisStyle, gridStyle, type LegendItem, TooltipBox } from './parts'

const nowColor = 'var(--accent)'
const beforeColor = 'var(--level)'

export const setsCompareLegend: LegendItem[] = [
  { label: 'This time', color: nowColor, mark: 'bar' },
  { label: 'Time before', color: beforeColor, mark: 'bar' },
]

interface Point {
  name: string
  now?: LoggedSet
  before?: LoggedSet
}

/** Set by set against the time before: height is weight, the number on top is reps. */
export function SetsCompare({ now, before }: { now: LoggedSet[]; before: LoggedSet[] }) {
  const points: Point[] = Array.from({ length: Math.max(now.length, before.length) }, (_, index) => ({
    name: `Set ${index + 1}`,
    now: now[index],
    before: before[index],
  }))
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={points} margin={{ top: 24, right: 8, bottom: 0, left: 0 }} barGap={2}>
        <CartesianGrid {...gridStyle} />
        <XAxis dataKey="name" tick={axisStyle} tickLine={false} axisLine={{ stroke: 'var(--line)' }} />
        <YAxis width={44} tick={axisStyle} tickLine={false} axisLine={false} tickFormatter={formatDecimal} />
        <Tooltip
          cursor={{ fill: 'var(--well)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as Point | undefined
            if (!active || !point) return null
            return (
              <TooltipBox
                title={point.name}
                rows={[
                  ...(point.before ? [{ label: 'time before', value: formatSet(point.before), color: beforeColor }] : []),
                  ...(point.now ? [{ label: 'this time', value: formatSet(point.now), color: nowColor }] : []),
                ]}
              />
            )
          }}
        />
        {(['before', 'now'] as const).map((side) => (
          <Bar
            key={side}
            dataKey={(point: Point) => point[side]?.weightKg ?? 0}
            fill={side === 'now' ? nowColor : beforeColor}
            radius={[4, 4, 0, 0]}
            maxBarSize={28}
            isAnimationActive={false}
          >
            <LabelList
              dataKey={(entry: object) => {
                const reps = (entry as Point)[side]?.reps
                return reps == null ? '' : `×${reps}`
              }}
              position="top"
              {...axisStyle}
            />
          </Bar>
        ))}
      </BarChart>
    </ResponsiveContainer>
  )
}
