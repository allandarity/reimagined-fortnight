import { Bar, BarChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { formatCompact, formatDecimal } from '../../lib/format'
import { axisStyle, gridStyle, referenceStyle, TooltipBox, type TooltipRow } from './parts'

export interface ColumnPoint {
  key: string
  /** Under the axis. */
  label: string
  /** Above the numbers in the tooltip. */
  title: string
  value: number
  details?: TooltipRow[]
}

interface Props {
  points: ColumnPoint[]
  valueLabel: string
  format: (value: number) => string
  /** A dashed line to hold the columns against. Name it in the legend, on the chart it would cover columns. */
  reference?: number
  /** The column this is about. The others turn grey. */
  highlight?: string
  height?: number
  /** Go to what a column stands for. The table behind the chart needs to have the same links, for keyboards. */
  onPick?: (key: string) => void
}

export function Columns({ points, valueLabel, format, reference, highlight, height = 240, onPick }: Props) {
  const data = points.map((point) => ({
    ...point,
    fill: highlight == null || point.key === highlight ? 'var(--accent)' : 'var(--level)',
  }))
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart
        data={data}
        margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
        onClick={(state) => {
          // Nothing is active for a click next to the columns
          const point = state?.activeTooltipIndex == null ? undefined : points[Number(state.activeTooltipIndex)]
          if (point) onPick?.(point.key)
        }}
        className={onPick ? '[&_svg]:cursor-pointer' : ''}
      >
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
          tick={axisStyle}
          tickLine={false}
          axisLine={false}
          tickCount={height < 200 ? 3 : 5}
          tickFormatter={(value: number) => (value >= 10_000 ? formatCompact(value) : formatDecimal(value))}
        />
        <Tooltip
          cursor={{ fill: 'var(--well)' }}
          isAnimationActive={false}
          content={({ active, payload }) => {
            const point = payload?.[0]?.payload as ColumnPoint | undefined
            if (!active || !point) return null
            return (
              <TooltipBox
                title={point.title}
                rows={[{ label: valueLabel, value: format(point.value) }, ...(point.details ?? [])]}
              />
            )
          }}
        />
        <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false} />
        {reference != null && <ReferenceLine y={reference} ifOverflow="extendDomain" {...referenceStyle} />}
      </BarChart>
    </ResponsiveContainer>
  )
}
