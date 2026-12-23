import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { ExerciseDetail, ExerciseSession } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { DotsAndTrend, dotsAndTrendLegend, type TrendPoint } from '../components/charts/DotsAndTrend'
import { Legend } from '../components/charts/parts'
import { RepBests, repBestsLegend } from '../components/charts/RepBests'
import { RecordBadge, TrendBadge } from '../components/ui/Badges'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Crumbs } from '../components/ui/Crumbs'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { Section } from '../components/ui/Section'
import { Stat, StatRow } from '../components/ui/Stat'
import { type Column, Table } from '../components/ui/Table'
import { EffortSection, ExerciseCalendar, LoadSection, WorkSection } from '../features/ExerciseCharts'
import { ExerciseSettings } from '../features/ExerciseSettings'
import { Improve, liftTip } from '../features/Improve'
import { NextTargetLine } from '../features/NextTargetLine'
import { formatDay, formatShortDay, parseDay, type Range, ranges, withinRange } from '../lib/dates'
import {
  describeRecord,
  formatDecimal,
  formatEstimate,
  formatSets,
  formatVolume,
  formatWeight,
  formatWhole,
  muscleName,
} from '../lib/format'
import { usePerson } from '../lib/person'
import { median } from '../lib/stats'

interface Props {
  id: string
  range: Range
  onRange: (range: Range) => void
}

export function ExercisePage({ id, range, onRange }: Props) {
  const exercise = useQuery(getExerciseOptions({ path: { id }, query: { person: usePerson() } }))
  return <QueryView query={exercise}>{(detail) => <Lift detail={detail} range={range} onRange={onRange} />}</QueryView>
}

const day = (session: ExerciseSession) => session.startedAt.slice(0, 10)

function Lift({ detail, range, onRange }: { detail: ExerciseDetail } & Omit<Props, 'id'>) {
  const person = usePerson()
  const [editing, setEditing] = useState(false)
  const { exercise, status, records } = detail
  const sessions = withinRange(detail.sessions, day, range)
  const muscles = [exercise.primaryMuscle, ...exercise.secondaryMuscles].map(muscleName).join(', ')
  return (
    <>
      <Crumbs>
        <Link to="/exercises">Exercises</Link>
        {exercise.name}
      </Crumbs>
      <PageHeader
        title={exercise.name}
        note={
          <span className="flex flex-wrap items-center gap-x-4">
            {muscles}
            {status && <TrendBadge trend={status.trend} changePercent={status.changePercent} />}
          </span>
        }
        actions={
          !person && (
            <Button onClick={() => setEditing(true)}>
              <SlidersHorizontal aria-hidden className="size-4" />
              Muscles and reps
            </Button>
          )
        }
      />
      {editing && <ExerciseSettings exercise={exercise} onClose={() => setEditing(false)} />}
      <Card>
        <StatRow>
          {status?.currentE1rmKg != null && (
            <Stat
              label="Estimated 1RM"
              value={formatEstimate(status.currentE1rmKg)}
              context="median of the last 3 sessions"
            />
          )}
          {status?.bestE1rmKg != null && status.bestE1rmDate && (
            <Stat
              label="Best estimated 1RM"
              value={formatEstimate(status.bestE1rmKg)}
              context={
                status.sessionsSinceBest === 0
                  ? 'in your last session'
                  : `${formatDay(status.bestE1rmDate)}, ${status.sessionsSinceBest} sessions ago`
              }
            />
          )}
          {exercise.heaviestKg != null && <Stat label="Heaviest set" value={formatWeight(exercise.heaviestKg)} />}
          <Stat
            label="Sessions"
            value={exercise.sessions}
            context={`${formatWhole(exercise.workingSets)} sets, last on ${formatShortDay(exercise.lastTrained)}`}
          />
        </StatRow>
        {status?.nextTarget && <NextTargetLine target={status.nextTarget} />}
      </Card>
      {status?.advice && <Improve tips={liftTip(status)} />}
      <Choice label="Period" options={ranges} value={range} onChange={onRange} />
      {exercise.heaviestKg != null && (
        <>
          <Section title="Strength">
            <Charts detail={detail} sessions={sessions} />
          </Section>
          <LoadSection detail={detail} sessions={sessions} />
        </>
      )}
      <WorkSection detail={detail} sessions={sessions} />
      <EffortSection detail={detail} sessions={sessions} />
      <ExerciseCalendar detail={detail} />
      <Card title="Sessions">
        <Table
          caption="Sessions, newest first"
          rows={sessions.toReversed()}
          rowKey={(session) => session.workoutId}
          columns={sessionColumns(exercise.id)}
          shortened={10}
        />
      </Card>
      {records.length > 0 && (
        <Card title="Personal records">
          <Table
            caption="Personal records, newest first"
            rows={records}
            shortened={10}
            rowKey={(record) => `${record.workoutId} ${record.kind}`}
            columns={[
              { header: 'Date', cell: (record) => <span className="whitespace-nowrap">{formatDay(record.date)}</span> },
              { header: 'Record', cell: (record) => <RecordBadge>{describeRecord(record).title}</RecordBadge> },
              {
                header: 'Set',
                cell: (record) => formatSets([{ type: 'NORMAL', weightKg: record.weightKg, reps: record.reps }]),
              },
              { header: 'Before', numeric: true, cell: (record) => describeRecord(record).detail.replace('was ', '') },
            ]}
          />
        </Card>
      )}
    </>
  )
}

const sessionColumns = (exercise: string): Column<ExerciseSession>[] => [
  {
    header: 'Date',
    cell: (session) => (
      <Link
        to="/workouts/$id"
        params={{ id: session.workoutId }}
        search={{ exercise }}
        className="whitespace-nowrap hover:underline"
      >
        {formatDay(session.startedAt)}
      </Link>
    ),
  },
  { header: 'Sets', cell: (session) => formatSets(session.sets) },
  { header: 'RPE', numeric: true, cell: (session) => session.averageRpe != null && formatDecimal(session.averageRpe) },
  { header: 'Est. 1RM', numeric: true, cell: (session) => session.e1rmKg != null && formatEstimate(session.e1rmKg) },
  { header: 'Volume', numeric: true, cell: (session) => session.volumeKg > 0 && formatVolume(session.volumeKg) },
]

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

function Charts({ detail, sessions }: { detail: ExerciseDetail; sessions: ExerciseSession[] }) {
  const shown = new Set(sessions.map((session) => session.workoutId))
  const points = strengthPoints(detail).filter((point) => shown.has(point.session.workoutId))
  const weighted = sessions.filter((session) => session.volumeKg > 0)
  return (
    <>
      <ChartCard
        title="Estimated 1RM"
        note="From the best set of each session with 12 reps or fewer. The line is the median of the last three."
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
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ChartCard
          title="Heaviest weight for each number of reps"
          note="Where the lines part, you have lifted more before than you have lately."
          legend={<Legend items={repBestsLegend} />}
          rows={detail.repBests}
          rowKey={(best) => String(best.reps)}
          columns={[
            { header: 'Reps', cell: (best) => best.reps },
            {
              header: 'Last 90 days',
              numeric: true,
              cell: (best) => (best.recentWeightKg == null ? '–' : formatWeight(best.recentWeightKg)),
            },
            { header: 'All time', numeric: true, cell: (best) => formatWeight(best.weightKg) },
            { header: 'On', numeric: true, cell: (best) => formatDay(best.date) },
          ]}
        >
          <RepBests bests={detail.repBests} />
        </ChartCard>
        <ChartCard
          title="Volume per session"
          note="Weight times reps over all working sets."
          rows={weighted.toReversed()}
          rowKey={(session) => session.workoutId}
          columns={[
            { header: 'Date', cell: (session) => formatDay(session.startedAt) },
            { header: 'Sets', numeric: true, cell: (session) => session.workingSets },
            { header: 'Volume', numeric: true, cell: (session) => formatVolume(session.volumeKg) },
          ]}
        >
          <Columns
            valueLabel="volume"
            format={formatVolume}
            points={weighted.map((session) => ({
              key: session.workoutId,
              label: formatShortDay(session.startedAt),
              title: formatDay(session.startedAt),
              value: session.volumeKg,
              details: [{ label: 'working sets', value: session.workingSets }],
            }))}
          />
        </ChartCard>
      </div>
    </>
  )
}
