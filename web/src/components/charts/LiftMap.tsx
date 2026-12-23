import {
  CartesianGrid,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from 'recharts'
import { formatPercent, formatWhole } from '../../lib/format'
import { axisStyle, gridStyle, TooltipBox, type TooltipRow } from './parts'

export interface MappedLift {
  key: string
  name: string
  /** Change in strength, in percent. */
  x: number
  y: number
  sessions: number
  color: string
  details: TooltipRow[]
}

/** What goes up the side. */
export interface MapScale {
  low: number
  high: number
  /** Values beyond this stay at the edge. Less than the whole height leaves room for the corners. */
  edge?: number
  ticks: number[]
  format: (value: number) => string
  /** Where nothing changed, for scales that go both ways. */
  middle?: number
}

export interface MapCorners {
  topLeft: string
  topRight: string
  bottomLeft: string
  bottomRight: string
}

interface Props {
  lifts: MappedLift[]
  /** Changes in strength within this many percent are no change. */
  noise: number
  scale: MapScale
  corners: MapCorners
  onPick: (key: string) => void
}

/** Beyond this the dots stay at the edge, or one outlier squeezes the rest together. */
const EDGE = 25
/** With more dots than this their names would cover each other. */
const MOST_NAMES = 12
const LONGEST_NAME = 24
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const shorten = (name: string) => (name.length > LONGEST_NAME ? `${name.slice(0, LONGEST_NAME - 1).trimEnd()}…` : name)
const corner = 'pointer-events-none absolute text-xs font-medium text-muted max-sm:hidden'

export const percentScale = (edge: number): MapScale => ({
  low: -edge * 1.2,
  high: edge * 1.2,
  edge,
  ticks: [-edge, -edge / 2, 0, edge / 2, edge],
  format: formatPercent,
  middle: 0,
})

/** From the lowest ten that is needed up to a hundred. */
export function shareScale(values: number[], lowest = 60): MapScale {
  const low = Math.max(lowest, Math.floor(Math.min(90, ...values) / 10) * 10)
  return {
    low,
    high: 101,
    ticks: Array.from({ length: (100 - low) / 10 + 1 }, (_, index) => low + index * 10),
    format: (value) => `${formatWhole(value)}%`,
  }
}

/** Every lift at once: to the right is getting stronger, and up depends on the scale. */
export function LiftMap({ lifts, noise, scale, corners, onPick }: Props) {
  const data = lifts.map((lift) => ({
    ...lift,
    x: clamp(lift.x, -EDGE, EDGE),
    y: clamp(lift.y, scale.edge == null ? scale.low : -scale.edge, scale.edge ?? scale.high),
  }))
  const named = lifts.length <= MOST_NAMES
  return (
    <div className="relative">
      <span className={`${corner} top-1 left-14`}>{corners.topLeft}</span>
      <span className={`${corner} top-1 right-3`}>{corners.topRight}</span>
      <span className={`${corner} bottom-9 left-14`}>{corners.bottomLeft}</span>
      <span className={`${corner} right-3 bottom-9`}>{corners.bottomRight}</span>
      <ResponsiveContainer width="100%" height={460}>
        <ScatterChart margin={{ top: 28, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid {...gridStyle} />
          <ReferenceArea x1={-noise} x2={noise} fill="var(--well)" fillOpacity={1} />
          <XAxis
            type="number"
            dataKey="x"
            domain={[-EDGE, EDGE]}
            ticks={[-20, -10, 0, 10, 20]}
            tickFormatter={formatPercent}
            tick={axisStyle}
            tickLine={false}
            axisLine={{ stroke: 'var(--line)' }}
          />
          <YAxis
            type="number"
            dataKey="y"
            width={48}
            domain={[scale.low, scale.high]}
            ticks={scale.ticks}
            tickFormatter={scale.format}
            tick={axisStyle}
            tickLine={false}
            axisLine={false}
          />
          <ZAxis type="number" dataKey="sessions" range={[60, 420]} />
          <ReferenceLine x={0} stroke="var(--level)" />
          {scale.middle != null && <ReferenceLine y={scale.middle} stroke="var(--level)" />}
          <Tooltip
            cursor={false}
            isAnimationActive={false}
            content={({ active, payload }) => {
              const lift = payload?.[0]?.payload as MappedLift | undefined
              return active && lift ? <TooltipBox title={lift.name} rows={lift.details} /> : null
            }}
          />
          <Scatter
            data={data}
            isAnimationActive={false}
            className="cursor-pointer"
            onClick={(dot) => onPick((dot as unknown as { payload: MappedLift }).payload.key)}
            shape={(props: unknown) => {
              const { cx, cy, size, payload } = props as { cx: number; cy: number; size: number; payload: MappedLift }
              const radius = Math.sqrt(size / Math.PI)
              const right = payload.x > 0
              return (
                <g>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={radius}
                    fill={payload.color}
                    fillOpacity={0.75}
                    stroke="var(--card)"
                    strokeWidth={2}
                  />
                  {named && (
                    <text
                      x={right ? cx - radius - 4 : cx + radius + 4}
                      y={cy + 4}
                      textAnchor={right ? 'end' : 'start'}
                      fontSize={12}
                      fill="var(--ink)"
                      stroke="var(--card)"
                      strokeWidth={3}
                      paintOrder="stroke"
                    >
                      {shorten(payload.name)}
                    </text>
                  )}
                </g>
              )
            }}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}
