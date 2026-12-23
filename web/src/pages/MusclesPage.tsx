import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { WeekTotals } from '../api/generated'
import { getMuscleHistoryOptions, listWeeksOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { Legend } from '../components/charts/parts'
import { SetsHeatmap } from '../components/charts/SetsHeatmap'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import type { Column } from '../components/ui/Table'
import { NoTraining } from '../features/NoTraining'
import { formatShortDay } from '../lib/dates'
import { formatDuration, formatVolume, formatWhole } from '../lib/format'
import { usePerson } from '../lib/person'
import { mean } from '../lib/stats'

const weekCounts = [
  { value: '12', label: '12 weeks' },
  { value: '26', label: '26 weeks' },
  { value: '52', label: 'A year' },
] as const
export type WeekCount = (typeof weekCounts)[number]['value']
export const isWeekCount = (value: unknown): value is WeekCount => weekCounts.some((count) => count.value === value)

export function MusclesPage({ weeks, onWeeks }: { weeks: WeekCount; onWeeks: (weeks: WeekCount) => void }) {
  const query = { query: { person: usePerson(), weeks: Number(weeks) } }
  const muscles = useQuery({ ...getMuscleHistoryOptions(query), placeholderData: keepPreviousData })
  const totals = useQuery({ ...listWeeksOptions(query), placeholderData: keepPreviousData })
  return (
    <>
      <PageHeader title="Muscles" note="How much work each muscle gets, week by week." />
      <Choice label="Period" options={weekCounts} value={weeks} onChange={onWeeks} />
      <QueryView query={muscles}>
        {(history) =>
          history.weeks.length === 0 ? (
            <NoTraining />
          ) : (
            <Card
              title="Sets per muscle group"
              note={`${history.setTarget.min}–${history.setTarget.max} sets a week suits most people. Look for rows that keep falling short.`}
            >
              <SetsHeatmap history={history} />
            </Card>
          )
        }
      </QueryView>
      <QueryView query={totals}>{(rows) => rows.length > 0 && <WeeklyCharts weeks={rows} />}</QueryView>
    </>
  )
}

const columns: Column<WeekTotals>[] = [
  {
    header: 'Week of',
    cell: (week) => (
      <Link to="/" search={{ week: week.start }} className="hover:underline">
        {formatShortDay(week.start)}
      </Link>
    ),
  },
  { header: 'Workouts', numeric: true, cell: (week) => week.workouts },
  { header: 'Sets', numeric: true, cell: (week) => week.workingSets },
  { header: 'Volume', numeric: true, cell: (week) => formatVolume(week.volumeKg) },
  { header: 'Time', numeric: true, cell: (week) => formatDuration(week.minutes) },
]

function WeeklyCharts({ weeks }: { weeks: WeekTotals[] }) {
  const chart = (value: (week: WeekTotals) => number) =>
    weeks.map((week) => ({
      key: week.start,
      label: formatShortDay(week.start),
      title: `Week of ${formatShortDay(week.start)}`,
      value: value(week),
      details: [{ label: 'workouts', value: week.workouts }],
    }))
  // The last week may still be going, so it would drag the mean down
  const complete = weeks.length > 1 ? weeks.slice(0, -1) : weeks
  const meanSets = mean(complete.map((week) => week.workingSets))
  const meanVolume = mean(complete.map((week) => week.volumeKg))
  const meanMinutes = mean(complete.map((week) => week.minutes))
  const improved = (week: WeekTotals) => (week.liftsCompared ? (week.liftsImproved / week.liftsCompared) * 100 : 0)
  const percent = (value: number) => `${formatWhole(value)}%`
  const legend = (value: string) => (
    <Legend items={[{ label: `Mean ${value}`, color: 'var(--muted)', mark: 'dashes' }]} />
  )
  const table = { columns, rows: weeks.toReversed(), rowKey: (week: WeekTotals) => week.start }
  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ChartCard title="Working sets per week" legend={legend(formatWhole(meanSets))} {...table}>
        <Columns
          points={chart((week) => week.workingSets)}
          valueLabel="working sets"
          format={formatWhole}
          reference={meanSets}
        />
      </ChartCard>
      <ChartCard title="Kilograms lifted per week" legend={legend(formatVolume(meanVolume))} {...table}>
        <Columns
          points={chart((week) => week.volumeKg)}
          valueLabel="lifted"
          format={formatVolume}
          reference={meanVolume}
        />
      </ChartCard>
      <ChartCard title="Time in the gym per week" legend={legend(formatDuration(Math.round(meanMinutes)))} {...table}>
        <Columns
          points={chart((week) => week.minutes)}
          valueLabel="training"
          format={formatDuration}
          reference={meanMinutes}
        />
      </ChartCard>
      <ChartCard
        title="Lifts that beat last time"
        legend={legend(percent(mean(complete.map(improved))))}
        {...table}
        columns={[...columns.slice(0, 1), { header: 'Beat last time', numeric: true, cell: (week) => percent(improved(week)) }]}
      >
        <Columns
          points={chart(improved)}
          valueLabel="of the lifts"
          format={percent}
          reference={mean(complete.map(improved))}
        />
      </ChartCard>
    </div>
  )
}
