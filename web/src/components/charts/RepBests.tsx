import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { RepBest } from '../../api/generated'
import { formatDay } from '../../lib/dates'
import { formatWeight } from '../../lib/format'
import { axisStyle, crosshair, gridStyle, type LegendItem, TooltipBox } from './parts'

const everColor = 'var(--level)'
const recentColor = 'var(--accent)'

export const repBestsLegend: LegendItem[] = [
  { label: 'Last 90 days', color: recentColor, mark: 'line' },
  { label: 'All time', color: everColor, mark: 'line' },
]

/** Where the lines part, there is a record within reach: that weight has been lifted before, only not lately. */
export function RepBests({ bests }: { bests: RepBest[] }) {
  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart data={bests} margin={{ top: 8, right: 8, bottom: 16, left: 0 }}>
        <CartesianGrid {...gridStyle} />
        <XAxis
          dataKey="reps"
          tick={axisStyle}
          tickLine={false}
          axisLine={{ stroke: 'var(--line)' }}
          padding={{ left: 8, right: 8 }}
          label={{ value: 'Reps', position: 'insideBottom', offset: -8, ...axisStyle }}
        />
        <YAxis domain={['auto', 'auto']} width={44} tick={axisStyle} tickLine={false} axisLine={false} />
        <Tooltip
          cursor={crosshair}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const best = payload?.[0]?.payload as RepBest | undefined
            if (!active || !best) return null
            return (
              <TooltipBox
                title={best.reps === 1 ? 'For 1 rep' : `For ${best.reps} reps`}
                rows={[
                  ...(best.recentWeightKg == null
                    ? []
                    : [{ label: 'last 90 days', value: formatWeight(best.recentWeightKg), color: recentColor }]),
                  { label: `all time, ${formatDay(best.date)}`, value: formatWeight(best.weightKg), color: everColor },
                ]}
              />
            )
          }}
        />
        <Line dataKey="weightKg" stroke={everColor} {...lineStyle(everColor)} />
        <Line dataKey="recentWeightKg" stroke={recentColor} {...lineStyle(recentColor)} />
      </LineChart>
    </ResponsiveContainer>
  )
}

const lineStyle = (color: string) => ({
  strokeWidth: 2,
  isAnimationActive: false,
  dot: { r: 4, fill: color, stroke: 'var(--card)', strokeWidth: 2 },
  activeDot: { r: 5, fill: color, stroke: 'var(--card)', strokeWidth: 2 },
})
