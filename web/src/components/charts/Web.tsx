import { PolarAngleAxis, PolarGrid, PolarRadiusAxis, Radar, RadarChart, ResponsiveContainer, Tooltip } from 'recharts'
import type { LegendItem } from './parts'
import { TooltipBox } from './parts'

export interface Spoke {
  key: string
  label: string
  now: number
  before?: number | null
}

interface Props {
  spokes: Spoke[]
  format: (value: number) => string
  nowLabel: string
  beforeLabel: string
  target: { min: number; max: number }
  picked?: string
  onPick: (key: string) => void
}

const RING = 5

export const webLegend = (now: string, before: string, target: string): LegendItem[] => [
  { label: now, color: 'var(--accent)', mark: 'line' },
  { label: before, color: 'var(--muted)', mark: 'dashes' },
  { label: target, color: 'color-mix(in srgb, var(--level) 35%, transparent)', mark: 'bar' },
]

/** A spider web: one spoke per thing, further out is more. Dents show at a glance, exact numbers belong beside it. */
export function Web({ spokes, format, nowLabel, beforeLabel, target, picked, onPick }: Props) {
  const most = Math.max(target.max, ...spokes.flatMap((spoke) => [spoke.now, spoke.before ?? 0]))
  const edge = Math.ceil(most / RING) * RING
  const rings = Array.from({ length: edge / RING + 1 }, (_, index) => index * RING)
  const data = spokes.map((spoke) => ({ ...spoke, target: [target.min, target.max] }))
  return (
    <ResponsiveContainer width="100%" aspect={1.2}>
      <RadarChart data={data} outerRadius="78%" margin={{ top: 8, right: 8, bottom: 8, left: 8 }}>
        <Radar dataKey="target" stroke="none" fill="var(--level)" fillOpacity={0.35} isAnimationActive={false} activeDot={false} />
        <PolarGrid stroke="var(--line)" />
        <PolarRadiusAxis
          domain={[0, edge]}
          ticks={rings}
          angle={90 - 180 / spokes.length}
          axisLine={false}
          tick={({ x, y, payload }) => (
            <text x={x} y={y} dy={4} textAnchor="middle" className="fill-muted text-xs">
              {payload.value || ''}
            </text>
          )}
        />
        <PolarAngleAxis
          dataKey="key"
          tick={({ x, y, textAnchor, payload }) => {
            const spoke = spokes.find((each) => each.key === payload.value)
            const current = payload.value === picked
            return (
              <text
                x={x}
                y={y}
                dy={4}
                textAnchor={textAnchor}
                onClick={() => onPick(payload.value)}
                className={`cursor-pointer text-xs ${current ? 'fill-ink font-bold' : 'fill-muted hover:fill-ink'}`}
              >
                {spoke?.label}
              </text>
            )
          }}
        />
        <Radar
          dataKey="before"
          stroke="var(--muted)"
          strokeWidth={1.5}
          strokeDasharray="6 4"
          fill="none"
          isAnimationActive={false}
          activeDot={false}
        />
        <Radar
          dataKey="now"
          stroke="var(--accent)"
          strokeWidth={2}
          fill="var(--accent)"
          fillOpacity={0.18}
          isAnimationActive={false}
          dot={{ r: 4, fill: 'var(--accent)', fillOpacity: 1, stroke: 'var(--card)', strokeWidth: 2 }}
        />
        <Tooltip
          isAnimationActive={false}
          content={({ active, payload }) => {
            const spoke = payload?.[0]?.payload as Spoke | undefined
            if (!active || !spoke) return null
            return (
              <TooltipBox
                title={spoke.label}
                rows={[
                  { label: nowLabel, value: format(spoke.now), color: 'var(--accent)' },
                  ...(spoke.before == null ? [] : [{ label: beforeLabel, value: format(spoke.before), color: 'var(--muted)' }]),
                ]}
              />
            )
          }}
        />
      </RadarChart>
    </ResponsiveContainer>
  )
}
