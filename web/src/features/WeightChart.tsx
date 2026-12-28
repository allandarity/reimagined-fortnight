import type { ReactNode } from 'react'
import type { BodyWeightEntry } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { DotsAndTrend, dotsAndTrendLegend } from '../components/charts/DotsAndTrend'
import { goalLegend } from '../components/charts/goalMarks'
import { Legend } from '../components/charts/parts'
import { formatDay, parseDay } from '../lib/dates'
import { formatEstimate, formatWeight } from '../lib/format'
import { BODY_WEIGHT, onTrend, useGoalsFor } from './goals'
import { useGoalLook } from './GoalVersions'

/** @param entries the ones within the chosen period */
export function WeightChart({ entries, actions }: { entries: BodyWeightEntry[]; actions?: ReactNode }) {
  const goals = onTrend(useGoalsFor(BODY_WEIGHT))
  const look = useGoalLook()
  return (
    <ChartCard
      title="Body weight"
      note="Dots are weigh-ins, which swing with food and water. The line shows where you are heading."
      actions={actions}
      legend={<Legend items={[...dotsAndTrendLegend('Weigh-in', 'Trend'), ...(goals.length > 0 ? [goalLegend(look)] : [])]} />}
      rows={entries.toReversed()}
      rowKey={(entry) => entry.date}
      columns={[
        { header: 'Day', cell: (entry) => formatDay(entry.date) },
        { header: 'Weigh-in', numeric: true, cell: (entry) => formatWeight(entry.weightKg) },
        { header: 'Trend', numeric: true, cell: (entry) => formatEstimate(entry.trendKg) },
      ]}
    >
      <DotsAndTrend
        points={entries.map((entry) => ({ time: parseDay(entry.date).getTime(), value: entry.weightKg, trend: entry.trendKg }))}
        valueLabel="Weigh-in"
        trendLabel="Trend"
        format={formatWeight}
        goals={goals}
        goalLook={look}
      />
    </ChartCard>
  )
}
