import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { SetBucket, WeekReport, WeekTotals } from '../api/generated'
import { listWeeksOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { Lines, type Series } from '../components/charts/Lines'
import { Legend } from '../components/charts/parts'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { formatShortDay, formatWeekday, formatWeekdayName, parseDay } from '../lib/dates'
import { formatDecimal, formatDuration, formatVolume, formatWhole } from '../lib/format'
import { usePerson } from '../lib/person'

const paceSeries: Series[] = [
  { key: 'usual', label: 'Mean of the four weeks before', color: 'var(--muted)', dashed: true },
  { key: 'now', label: 'This week', color: 'var(--accent)' },
]

/** Whether the week is ahead or behind, before it is over. */
export function WeekPace({ report }: { report: WeekReport }) {
  const lastTrained = report.workouts.at(-1)?.startedAt.slice(0, 10) ?? report.start
  // The line of the last week stops where the training did, a flat line would look like days off
  const until = report.start === report.lastWeek ? lastTrained : report.end
  return (
    <ChartCard
      title="Sets so far"
      legend={
        <Legend
          items={paceSeries.map(({ label, color, dashed }) => ({ label, color, mark: dashed ? 'dashes' : 'line' }))}
        />
      }
      rows={report.days}
      rowKey={(day) => day.date}
      columns={[
        { header: 'Up to', cell: (day) => formatWeekday(day.date) },
        { header: 'This week', numeric: true, cell: (day) => day.setsSoFar },
        { header: 'Usually', numeric: true, cell: (day) => formatDecimal(day.typicalSetsSoFar) },
      ]}
    >
      <Lines
        height={200}
        fromZero
        dots
        series={paceSeries}
        format={formatDecimal}
        points={report.days.map((day) => ({
          x: formatWeekdayName(day.date),
          title: `Up to ${formatWeekday(day.date)}`,
          values: { now: day.date <= until ? day.setsSoFar : null, usual: day.typicalSetsSoFar },
        }))}
      />
    </ChartCard>
  )
}

export function SetsPerDay({ report }: { report: WeekReport }) {
  return (
    <ChartCard
      title="Sets per day"
      rows={report.days}
      rowKey={(day) => day.date}
      columns={[
        { header: 'Day', cell: (day) => formatWeekday(day.date) },
        { header: 'Sets', numeric: true, cell: (day) => day.workingSets },
        { header: 'Volume', numeric: true, cell: (day) => formatVolume(day.volumeKg) },
      ]}
    >
      <Columns
        height={160}
        valueLabel="working sets"
        format={formatWhole}
        points={report.days.map((day) => ({
          key: day.date,
          label: formatWeekdayName(day.date),
          title: formatWeekday(day.date),
          value: day.workingSets,
          details: [{ label: 'volume', value: formatVolume(day.volumeKg) }],
        }))}
      />
    </ChartCard>
  )
}

interface SetBucketsProps {
  title: string
  note: string
  buckets: SetBucket[]
  unit: 'reps' | 'RPE'
}

function bucketName({ min, max }: SetBucket, unit: SetBucketsProps['unit']) {
  const range = max == null ? `${min} or more` : min === max ? `${min}` : min === 1 && unit === 'RPE' ? `Up to ${max}` : `${min}–${max}`
  return unit === 'RPE' ? `RPE ${range.replace('Up', 'up')}` : `${range} reps`
}

export function SetBuckets({ title, note, buckets, unit }: SetBucketsProps) {
  return (
    <Card title={title} note={note}>
      <UsualBars
        rows={buckets.map((bucket) => ({
          key: String(bucket.min),
          label: bucketName(bucket, unit),
          value: bucket.sets,
          usual: bucket.typicalSets,
        }))}
        format={formatDecimal}
        valueLabel="Sets this week"
        usualLabel="Mean of the four weeks before"
      />
    </Card>
  )
}

const MOST_WEEKS = 104

/** The weeks around the one on screen, which can be long ago. */
function useWeeks(report: WeekReport, before: number, after: number) {
  const day = 24 * 60 * 60_000
  const last = report.lastWeek ?? report.start
  const ago = Math.round((parseDay(last).getTime() - parseDay(report.start).getTime()) / (7 * day))
  const query = useQuery({
    ...listWeeksOptions({ query: { person: usePerson(), weeks: Math.min(MOST_WEEKS, ago + before) } }),
    placeholderData: keepPreviousData,
  })
  const all = query.data
  if (!all) return undefined
  const index = all.findIndex((week) => week.start === report.start)
  const end = index < 0 ? all.length : Math.min(all.length, index + 1 + after)
  return all.slice(Math.max(0, end - before), end)
}

const measures = [
  { title: 'Working sets', label: 'sets', of: (week: WeekTotals) => week.workingSets, format: formatWhole },
  { title: 'Volume', label: 'volume', of: (week: WeekTotals) => week.volumeKg, format: formatVolume },
  { title: 'Time in the gym', label: 'training', of: (week: WeekTotals) => week.minutes, format: formatDuration },
  {
    title: 'Lifts that beat last time',
    label: 'of the lifts',
    of: (week: WeekTotals) => (week.liftsCompared ? (week.liftsImproved / week.liftsCompared) * 100 : 0),
    format: (value: number) => `${formatWhole(value)}%`,
  },
]

export function WeekTrends({ report, onWeek }: { report: WeekReport; onWeek: (week: string) => void }) {
  const weeks = useWeeks(report, 16, 4)
  if (!weeks) return <div role="status" aria-label="Loading" className="h-96 animate-pulse rounded-lg bg-well" />
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
      {measures.map(({ title, label, of, format }) => (
        <ChartCard
          key={title}
          title={title}
          rows={weeks.toReversed()}
          rowKey={(week) => week.start}
          columns={[
            {
              header: 'Week of',
              cell: (week) => (
                <Link to="/" search={{ week: week.start }} className="hover:underline">
                  {formatShortDay(week.start)}
                </Link>
              ),
            },
            { header: title, numeric: true, cell: (week) => format(of(week)) },
          ]}
        >
          <Columns
            height={160}
            highlight={report.start}
            valueLabel={label}
            format={format}
            onPick={onWeek}
            points={weeks.map((week) => ({
              key: week.start,
              label: formatShortDay(week.start),
              title: `Week of ${formatShortDay(week.start)}`,
              value: of(week),
            }))}
          />
        </ChartCard>
      ))}
    </div>
  )
}

/** Every week as a bar to pick from, so quiet and heavy spells are the landmarks. */
export function WeekTimeline({ report, onWeek }: { report: WeekReport; onWeek: (week: string) => void }) {
  const weeks = useWeeks(report, MOST_WEEKS, MOST_WEEKS)
  if (!weeks) return <div role="status" aria-label="Loading" className="h-24 animate-pulse rounded-lg bg-well" />
  const most = Math.max(1, ...weeks.map((week) => week.workingSets))
  return (
    <nav aria-label="Weeks" className="relative overflow-x-auto rounded-lg border border-line bg-card px-3 pt-3 pb-1">
      <ol className="flex w-max gap-1">
        {weeks.map((week, index) => {
          const newMonth = week.start.slice(0, 7) !== weeks[index - 1]?.start.slice(0, 7)
          const current = week.start === report.start
          return (
            <li key={week.start} className="flex w-6 flex-col">
              <button
                type="button"
                aria-label={`Week of ${formatShortDay(week.start)}, ${week.workingSets} sets`}
                aria-current={current ? 'date' : undefined}
                title={`${formatShortDay(week.start)}: ${week.workouts} workouts, ${week.workingSets} sets`}
                ref={current ? scrollIntoRow : undefined}
                onClick={() => onWeek(week.start)}
                className="group flex h-14 items-end rounded-sm hover:bg-well aria-[current=date]:bg-well"
              >
                <span
                  className={`w-full rounded-t-sm ${current ? 'bg-accent' : 'bg-level group-hover:bg-accent/60'}`}
                  style={{ height: `${Math.max(4, (week.workingSets / most) * 100)}%` }}
                />
              </button>
              <span className="h-5 text-xs whitespace-nowrap text-muted">
                {newMonth && formatShortDay(week.start).split(' ')[1]}
              </span>
            </li>
          )
        })}
      </ol>
    </nav>
  )
}

function scrollIntoRow(button: HTMLElement | null) {
  const row = button?.closest('nav')
  if (button && row) row.scrollLeft = button.offsetLeft - row.clientWidth / 2
}
