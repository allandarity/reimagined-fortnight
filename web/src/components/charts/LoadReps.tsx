import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from 'recharts'
import { formatDay } from '../../lib/dates'
import { formatWeight } from '../../lib/format'
import { axisStyle, gridStyle, type LegendItem, TooltipBox } from './parts'

export interface LoadPoint {
  reps: number
  weightKg: number
  day: string
  recent: boolean
}

const recentColor = 'var(--accent)'
const earlierColor = 'var(--level)'

export const loadRepsLegend: LegendItem[] = [
  { label: 'Last 90 days', color: recentColor, mark: 'dot' },
  { label: 'Earlier', color: earlierColor, mark: 'dot' },
  { label: 'What your best estimated 1RM predicts', color: 'var(--muted)', mark: 'dashes' },
]

/** Every working set. The curve is the edge of what someone can do, so a dot on or above it was an all-out best. */
export function LoadReps({ sets, bestE1rmKg }: { sets: LoadPoint[]; bestE1rmKg?: number | null }) {
  const most = Math.max(12, ...sets.map((set) => set.reps))
  const step = Math.ceil(most / 12)
  const curve = bestE1rmKg
    ? Array.from({ length: 12 }, (_, index) => ({
        reps: index + 1,
        curve: index === 0 ? bestE1rmKg : bestE1rmKg / (1 + (index + 1) / 30),
      }))
    : []
  return (
    <ResponsiveContainer width="100%" height={280}>
      <ComposedChart margin={{ top: 8, right: 8, bottom: 16, left: 0 }}>
        <CartesianGrid {...gridStyle} />
        <XAxis
          dataKey="reps"
          type="number"
          domain={[1, most]}
          ticks={Array.from({ length: Math.ceil(most / step) }, (_, index) => 1 + index * step)}
          padding={{ left: 12, right: 12 }}
          tick={axisStyle}
          tickLine={false}
          axisLine={{ stroke: 'var(--line)' }}
          label={{ value: 'Reps', position: 'insideBottom', offset: -8, ...axisStyle }}
        />
        <YAxis dataKey="weightKg" type="number" domain={['auto', 'auto']} width={44} tick={axisStyle} tickLine={false} axisLine={false} />
        <Tooltip
          isAnimationActive={false}
          cursor={false}
          content={({ active, payload }) => {
            const set = payload?.find((entry) => (entry.payload as LoadPoint).day)?.payload as LoadPoint | undefined
            if (!active || !set) return null
            return (
              <TooltipBox
                title={formatDay(set.day)}
                rows={[{ label: `for ${set.reps} reps`, value: formatWeight(set.weightKg) }]}
              />
            )
          }}
        />
        {[false, true].map((recent) => (
          <Scatter
            key={String(recent)}
            data={sets.filter((set) => set.recent === recent)}
            fill={recent ? recentColor : earlierColor}
            stroke="var(--card)"
            strokeWidth={1.5}
            isAnimationActive={false}
          />
        ))}
        <Line
          data={curve}
          dataKey="curve"
          type="monotone"
          stroke="var(--muted)"
          strokeWidth={1.5}
          strokeDasharray="6 4"
          dot={false}
          activeDot={false}
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  )
}
