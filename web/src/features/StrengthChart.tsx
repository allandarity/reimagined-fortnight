import type { ReactNode } from 'react'
import type { ExerciseDetail, ExerciseSession } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { DotsAndTrend, dotsAndTrendLegend, type TrendPoint } from '../components/charts/DotsAndTrend'
import { goalLegend } from '../components/charts/goalMarks'
import { Legend } from '../components/charts/parts'
import { formatDay, parseDay } from '../lib/dates'
import { formatEstimate, formatSets } from '../lib/format'
import { onTrend, useGoalsFor } from './goals'
import { useGoalLook } from './GoalVersions'

function strengthPoints(detail: ExerciseDetail): (TrendPoint & { session: ExerciseSession })[] {
  const recordDays = new Set(
    detail.records.filter((record) => record.kind === 'BEST_E1RM').map((record) => record.workoutId),
  )
  return detail.sessions
    .filter((session) => session.e1rmKg != null)
    .map((session) => ({
      session,
      time: parseDay(session.startedAt).getTime(),
      value: session.e1rmKg ?? null,
      // What the trend is judged by, so the line and the verdict tell one story
      trend: session.currentE1rmKg ?? null,
      record: recordDays.has(session.workoutId),
    }))
}

interface Props {
  detail: ExerciseDetail
  sessions: ExerciseSession[]
  actions?: ReactNode
}

export function StrengthChart({ detail, sessions, actions }: Props) {
  const shown = new Set(sessions.map((session) => session.workoutId))
  const points = strengthPoints(detail).filter((point) => shown.has(point.session.workoutId))
  const goals = onTrend(useGoalsFor(detail.exercise.id))
  const look = useGoalLook()
  return (
    <ChartCard
      title="Estimated 1RM"
      help="From the best set of each session with 12 reps or fewer. The line is the best of the last four, and starts anew after a break of six weeks."
      actions={actions}
      legend={
        <Legend
          items={[...dotsAndTrendLegend('One session', 'Best of the last four', true), ...(goals.length > 0 ? [goalLegend(look)] : [])]}
        />
      }
      rows={points.toReversed()}
      rowKey={(point) => point.session.workoutId}
      columns={[
        { header: 'Date', cell: (point) => formatDay(point.session.startedAt) },
        { header: 'Session', numeric: true, cell: (point) => formatEstimate(point.value ?? 0) },
        { header: 'Best of the last four', numeric: true, cell: (point) => point.trend && formatEstimate(point.trend) },
      ]}
    >
      {points.length > 0 ? (
        <DotsAndTrend
          points={points}
          valueLabel="This session"
          trendLabel="Best of the last four"
          format={formatEstimate}
          goals={goals}
          goalLook={look}
          details={({ session }) => [{ label: 'sets', value: formatSets(session.sets) }]}
        />
      ) : (
        <p className="text-sm text-muted">No sets of 12 reps or fewer in this period.</p>
      )}
    </ChartCard>
  )
}
