import { Link } from '@tanstack/react-router'
import type { ExerciseDetail, ExerciseSession, LiftStatus } from '../api/generated'
import { MiniBars } from '../components/charts/MiniBars'
import { Sparkline } from '../components/charts/Sparkline'
import { RecordBadge } from '../components/ui/Badges'
import { Card } from '../components/ui/Card'
import { Cockpit } from '../components/ui/Cockpit'
import { OneOf } from '../components/ui/OneOf'
import { type Column, Table } from '../components/ui/Table'
import { formatDay, type Range, withinRange } from '../lib/dates'
import {
  describeRecord,
  formatDecimal,
  formatEstimate,
  formatSet,
  formatSets,
  formatVolume,
  formatWeight,
  formatWhole,
  plural,
} from '../lib/format'
import { mean } from '../lib/stats'
import { EffortSection, ExerciseCalendar, hasEffort, LoadSection, WorkSection } from './ExerciseCharts'
import { GoalButton } from './GoalDialog'
import { StrengthChart } from './StrengthChart'
import { trainedWeeks } from './trainedWeeks'
import { VolumeAgainst, VolumeChange } from './VolumeAgainst'
import { VolumeSection, withBefore } from './VolumeSection'

function describeBest({ bestE1rmKg, bestE1rmDate, sessionsSinceBest }: LiftStatus) {
  if (bestE1rmKg == null || !bestE1rmDate) return undefined
  if (sessionsSinceBest === 0) return 'your best ever, in your last session'
  return `best ${formatEstimate(bestE1rmKg)} on ${formatDay(bestE1rmDate)}, ${plural(sessionsSinceBest, 'session')} ago`
}

const SHAPE = 16

/** Everything there is to know about a lift, on its own page as well as beside the list it was picked from. */
export function LiftNumbers({ detail, range }: { detail: ExerciseDetail; range: Range }) {
  const { exercise, status } = detail
  const sessions = withinRange(detail.sessions, (session) => session.startedAt.slice(0, 10), range)
  const weighted = exercise.heaviestKg != null
  const latest = detail.sessions.slice(-SHAPE)
  const weeks = trainedWeeks(detail.sessions).slice(-SHAPE)
  const rated = latest.flatMap((session) => session.averageRpe ?? [])
  return (
    <Cockpit
      label="About this exercise"
      tiles={[
        weighted && {
          key: 'strength',
          label: 'Estimated 1RM',
          value: status?.currentE1rmKg == null ? '–' : formatEstimate(status.currentE1rmKg),
          context: status && describeBest(status),
          shape: <Sparkline values={latest.flatMap((session) => session.e1rmKg ?? [])} />,
          content: (
            <StrengthChart detail={detail} sessions={sessions} actions={<GoalButton subject={exercise.id} />} />
          ),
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
          context: `last on ${formatDay(exercise.lastTrained)}`,
          content: <History detail={detail} sessions={sessions} />,
        },
      ]}
    />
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
