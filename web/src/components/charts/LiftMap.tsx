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
  /** Change lately, in percent. */
  change: number
  /** Where it is now, as a percentage of the best ever. */
  ofBest: number
  sessions: number
  color: string
  details: TooltipRow[]
}

interface Props {
  lifts: MappedLift[]
  /** Changes within this many percent are no change. */
  noise: number
  onPick: (key: string) => void
}

/** Beyond this the dots stay at the edge, or one outlier squeezes the rest together. */
const EDGE = 25
const LOWEST = 60
const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const corner = 'pointer-events-none absolute text-xs font-medium text-muted max-sm:hidden'

/** Every lift at once: to the right is climbing, up is close to its best. */
export function LiftMap({ lifts, noise, onPick }: Props) {
  const lowest = Math.max(LOWEST, Math.floor(Math.min(90, ...lifts.map((lift) => lift.ofBest)) / 10) * 10)
  const data = lifts.map((lift) => ({
    ...lift,
    x: clamp(lift.change, -EDGE, EDGE),
    y: clamp(lift.ofBest, lowest, 100),
  }))
  return (
    <div className="relative">
      <span className={`${corner} top-3 left-14`}>Near your best, slipping</span>
      <span className={`${corner} top-3 right-3`}>Near your best, climbing</span>
      <span className={`${corner} bottom-9 left-14`}>Lost ground, still slipping</span>
      <span className={`${corner} right-3 bottom-9`}>Coming back</span>
      <ResponsiveContainer width="100%" height={440}>
        <ScatterChart margin={{ top: 28, right: 12, bottom: 0, left: 0 }}>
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
            domain={[lowest, 101]}
            ticks={Array.from({ length: (100 - lowest) / 10 + 1 }, (_, index) => lowest + index * 10)}
            tickFormatter={(value: number) => `${formatWhole(value)}%`}
            tick={axisStyle}
            tickLine={false}
            axisLine={false}
          />
          <ZAxis type="number" dataKey="sessions" range={[60, 420]} />
          <ReferenceLine x={0} stroke="var(--level)" />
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
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={Math.sqrt(size / Math.PI)}
                  fill={payload.color}
                  fillOpacity={0.75}
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              )
            }}
          />
        </ScatterChart>
      </ResponsiveContainer>
    </div>
  )
}
