import type { ExerciseDetail, ExerciseSession } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { DotsAndTrend, dotsAndTrendLegend, type TrendPoint } from '../components/charts/DotsAndTrend'
import { Legend } from '../components/charts/parts'
import { formatDay, parseDay } from '../lib/dates'
import { formatEstimate, formatSets } from '../lib/format'
import { median } from '../lib/stats'

/** The same median of three sessions that the trend is judged by, so the line and the verdict tell one story. */
function strengthPoints(detail: ExerciseDetail): (TrendPoint & { session: ExerciseSession })[] {
  const recordDays = new Set(
    detail.records.filter((record) => record.kind === 'BEST_E1RM').map((record) => record.workoutId),
  )
  const estimated = detail.sessions.filter((session) => session.e1rmKg != null)
  return estimated.map((session, index) => ({
    session,
    time: parseDay(session.startedAt).getTime(),
    value: session.e1rmKg ?? null,
    trend: index < 2 ? null : median(estimated.slice(index - 2, index + 1).map((each) => each.e1rmKg!)),
    record: recordDays.has(session.workoutId),
  }))
}

export function StrengthChart({ detail, sessions }: { detail: ExerciseDetail; sessions: ExerciseSession[] }) {
  const shown = new Set(sessions.map((session) => session.workoutId))
  const points = strengthPoints(detail).filter((point) => shown.has(point.session.workoutId))
  return (
    <ChartCard
      title="Estimated 1RM"
      help="From the best set of each session with 12 reps or fewer. The line is the median of the last three."
      legend={<Legend items={dotsAndTrendLegend('One session', 'Median of three', true)} />}
      rows={points.toReversed()}
      rowKey={(point) => point.session.workoutId}
      columns={[
        { header: 'Date', cell: (point) => formatDay(point.session.startedAt) },
        { header: 'Session', numeric: true, cell: (point) => formatEstimate(point.value ?? 0) },
        { header: 'Median of three', numeric: true, cell: (point) => point.trend && formatEstimate(point.trend) },
      ]}
    >
      {points.length > 0 ? (
        <DotsAndTrend
          points={points}
          valueLabel="This session"
          trendLabel="Median of three"
          format={formatEstimate}
          details={(point) => {
            const session = points.find((candidate) => candidate.time === point.time)?.session
            return session ? [{ label: 'sets', value: formatSets(session.sets) }] : []
          }}
        />
      ) : (
        <p className="text-sm text-muted">No sets of 12 reps or fewer in this period.</p>
      )}
    </ChartCard>
  )
}
