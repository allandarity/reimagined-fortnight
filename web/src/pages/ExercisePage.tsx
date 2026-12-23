import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import { SlidersHorizontal } from 'lucide-react'
import { useState } from 'react'
import type { ExerciseDetail, ExerciseSession, LiftStatus } from '../api/generated'
import { getExerciseOptions } from '../api/generated/@tanstack/react-query.gen'
import { MiniBars } from '../components/charts/MiniBars'
import { Sparkline } from '../components/charts/Sparkline'
import { RecordBadge, TrendBadge } from '../components/ui/Badges'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Cockpit, WithRail } from '../components/ui/Cockpit'
import { Crumbs } from '../components/ui/Crumbs'
import { OneOf } from '../components/ui/OneOf'
import { PageHeader } from '../components/ui/PageHeader'
import { QueryView } from '../components/ui/QueryView'
import { type Column, Table } from '../components/ui/Table'
import { EffortSection, ExerciseCalendar, hasEffort, LoadSection, WorkSection } from '../features/ExerciseCharts'
import { ExerciseSettings } from '../features/ExerciseSettings'
import { Improve, liftTip } from '../features/Improve'
import { NextTargetLine } from '../features/NextTargetLine'
import { StrengthChart } from '../features/StrengthChart'
import { trainedWeeks } from '../features/trainedWeeks'
import { VolumeAgainst, VolumeChange } from '../features/VolumeAgainst'
import { VolumeSection, withBefore } from '../features/VolumeSection'
import { formatDay, formatShortDay, type Range, ranges, withinRange } from '../lib/dates'
import {
  describeRecord,
  formatDecimal,
  formatEstimate,
  formatSet,
  formatSets,
  formatVolume,
  formatWeight,
  formatWhole,
  muscleName,
} from '../lib/format'
import { usePerson } from '../lib/person'
import { mean } from '../lib/stats'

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

function describeBest({ bestE1rmKg, bestE1rmDate, sessionsSinceBest }: LiftStatus) {
  if (bestE1rmKg == null || !bestE1rmDate) return undefined
  if (sessionsSinceBest === 0) return 'your best ever, in your last session'
  return `best ${formatEstimate(bestE1rmKg)} on ${formatShortDay(bestE1rmDate)}, ${sessionsSinceBest} sessions ago`
}

const SHAPE = 16

function Lift({ detail, range, onRange }: { detail: ExerciseDetail } & Omit<Props, 'id'>) {
  const person = usePerson()
  const [editing, setEditing] = useState(false)
  const { exercise, status } = detail
  const sessions = withinRange(detail.sessions, day, range)
  const weighted = exercise.heaviestKg != null
  const muscles = [exercise.primaryMuscle, ...exercise.secondaryMuscles].map(muscleName).join(', ')
  const latest = detail.sessions.slice(-SHAPE)
  const weeks = trainedWeeks(detail.sessions).slice(-SHAPE)
  const rated = latest.flatMap((session) => session.averageRpe ?? [])
  return (
    <>
      <div className="flex flex-col gap-1">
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
            <>
              <Choice label="Period" options={ranges} value={range} onChange={onRange} />
              {!person && (
                <Button onClick={() => setEditing(true)}>
                  <SlidersHorizontal aria-hidden className="size-4" />
                  Muscles and reps
                </Button>
              )}
            </>
          }
        />
      </div>
      {editing && <ExerciseSettings exercise={exercise} onClose={() => setEditing(false)} />}
      <WithRail
        rail={
          <>
            {status?.nextTarget && <NextTargetLine target={status.nextTarget} />}
            {status?.advice && <Improve tips={liftTip(status)} />}
          </>
        }
      >
        <Cockpit
          label="About this exercise"
          tiles={[
            weighted && {
              key: 'strength',
              label: 'Estimated 1RM',
              value: status?.currentE1rmKg == null ? '–' : formatEstimate(status.currentE1rmKg),
              context: status && describeBest(status),
              shape: <Sparkline values={latest.flatMap((session) => session.e1rmKg ?? [])} />,
              content: <StrengthChart detail={detail} sessions={sessions} />,
            },
            weighted && {
              key: 'volume',
              label: 'Volume a week',
              value: status ? formatVolume(status.volume.recentKg) : '–',
              context: status && <VolumeChange now={status.volume.recentKg} before={status.volume.beforeKg} />,
              shape: <MiniBars values={weeks.map((week) => week.volumeKg)} />,
              content: <VolumeSection detail={detail} sessions={sessions} />,
            },
            weighted && {
              key: 'load',
              label: 'Heaviest set',
              value: formatWeight(exercise.heaviestKg!),
              context: latest.at(-1)?.topSet && `last time ${formatSet(latest.at(-1)!.topSet!)}`,
              shape: <Sparkline values={latest.flatMap((session) => session.topSet?.weightKg ?? [])} />,
              content: <LoadSection detail={detail} sessions={sessions} />,
            },
            {
              key: 'work',
              label: status ? 'Sets a week' : 'Sets',
              value: status ? formatDecimal(status.volume.recentSets) : formatWhole(exercise.workingSets),
              context: status && !!status.volume.recentSets && `${formatDecimal(status.volume.recentReps / status.volume.recentSets)} reps per set`,
              shape: <MiniBars values={weeks.map((week) => week.sets)} />,
              content: <WorkSection detail={detail} sessions={sessions} />,
            },
            hasEffort(sessions) && {
              key: 'effort',
              label: 'Average RPE',
              value: rated.length > 0 ? formatDecimal(mean(rated)) : '–',
              context: `over the last ${latest.length} times`,
              content: <EffortSection detail={detail} sessions={sessions} />,
            },
            {
              key: 'history',
              label: 'Sessions',
              value: formatWhole(exercise.sessions),
              context: `last on ${formatShortDay(exercise.lastTrained)}`,
              content: <History detail={detail} sessions={sessions} />,
            },
          ]}
        />
      </WithRail>
    </>
  )
}

function History({ detail, sessions }: { detail: ExerciseDetail; sessions: ExerciseSession[] }) {
  const { exercise, records } = detail
  return (
    <OneOf
      label="Show"
      options={[
        {
          key: 'sessions',
          label: 'Sessions',
          content: (
            <Card title="Sessions">
              <Table
                caption="Sessions, newest first"
                rows={withBefore(detail.sessions, sessions).toReversed()}
                rowKey={({ session }) => session.workoutId}
                columns={sessionColumns(exercise.id)}
                shortened={10}
              />
            </Card>
          ),
        },
        records.length > 0 && {
          key: 'records',
          label: 'Personal records',
          content: (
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
          ),
        },
        { key: 'calendar', label: 'Calendar', content: <ExerciseCalendar detail={detail} /> },
      ]}
    />
  )
}

const sessionColumns = (exercise: string): Column<ReturnType<typeof withBefore>[number]>[] => [
  {
    header: 'Date',
    cell: ({ session }) => (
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
  { header: 'Sets', cell: ({ session }) => formatSets(session.sets) },
  { header: 'RPE', numeric: true, cell: ({ session }) => session.averageRpe != null && formatDecimal(session.averageRpe) },
  { header: 'Est. 1RM', numeric: true, cell: ({ session }) => session.e1rmKg != null && formatEstimate(session.e1rmKg) },
  {
    header: 'Volume',
    numeric: true,
    cell: ({ session, before }) =>
      session.volumeKg > 0 && <VolumeAgainst now={session.volumeKg} before={before?.volumeKg} />,
  },
]
