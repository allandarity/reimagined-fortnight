import { Link, useNavigate } from '@tanstack/react-router'
import { useState } from 'react'
import type { ExerciseDetail, ExerciseSession, LiftVolume } from '../api/generated'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { Legend } from '../components/charts/parts'
import { UsualBars } from '../components/charts/UsualBars'
import { Card } from '../components/ui/Card'
import { Choice } from '../components/ui/Choice'
import { Pair, Section } from '../components/ui/Section'
import { Table } from '../components/ui/Table'
import { formatDay, formatShortDay } from '../lib/dates'
import { formatDecimal, formatEstimate, formatPercent, formatSets, formatVolume } from '../lib/format'
import { changePercent, mean } from '../lib/stats'
import { trainedWeeks } from './trainedWeeks'
import { VolumeAgainst, VolumeChange } from './VolumeAgainst'

const steps = [
  { value: 'session', label: 'Per session' },
  { value: 'week', label: 'Per week' },
] as const
type Step = (typeof steps)[number]['value']

const COMPARED = 6

/** Each session with the one before it, also when that falls outside the period. */
export function withBefore(all: ExerciseSession[], shown: ExerciseSession[]) {
  const offset = all.length - shown.length
  return shown.map((session, index) => ({ session, before: all[offset + index - 1] }))
}

/** @param sessions the ones within the chosen period */
export function VolumeSection({ detail, sessions }: { detail: ExerciseDetail; sessions: ExerciseSession[] }) {
  const latest = withBefore(detail.sessions, sessions).slice(-COMPARED).toReversed()
  if (sessions.every((session) => session.volumeKg === 0)) return null
  return (
    <Section title="Volume" note="Weight times reps, added up over all working sets.">
      <VolumeChart detail={detail} sessions={sessions} />
      <Pair>
        {detail.status && <MadeOf volume={detail.status.volume} />}
        <Card title="The last times" note="The line is the time before.">
          <UsualBars
            rows={latest.map(({ session, before }) => ({
              key: session.workoutId,
              label: (
                <Link
                  to="/workouts/$id"
                  params={{ id: session.workoutId }}
                  search={{ exercise: detail.exercise.id }}
                  className="hover:underline"
                >
                  {formatDay(session.startedAt)}
                </Link>
              ),
              value: session.volumeKg,
              usual: before?.volumeKg,
              note: <VolumeChange now={session.volumeKg} before={before?.volumeKg} />,
            }))}
            format={formatVolume}
            valueLabel="Volume"
            usualLabel="Time before"
          />
        </Card>
      </Pair>
    </Section>
  )
}

function VolumeChart({ detail, sessions }: { detail: ExerciseDetail; sessions: ExerciseSession[] }) {
  const navigate = useNavigate()
  const [step, setStep] = useState<Step>('session')
  const exercise = detail.exercise.id
  const rows =
    step === 'session'
      ? withBefore(detail.sessions, sessions).map(({ session, before }) => ({
          key: session.workoutId,
          day: session.startedAt,
          title: formatDay(session.startedAt),
          volume: session.volumeKg,
          before: before?.volumeKg,
          sets: formatSets(session.sets.filter((set) => set.type !== 'WARMUP')),
        }))
      : trainedWeeks(sessions).map((week, index, weeks) => ({
          key: week.start,
          day: week.start,
          title: `Week of ${formatShortDay(week.start)}`,
          volume: week.volumeKg,
          before: weeks[index - 1]?.volumeKg,
          sets: String(week.sets),
        }))
  const average = mean(rows.map((row) => row.volume))
  const open = (key: string) =>
    step === 'session'
      ? navigate({ to: '/workouts/$id', params: { id: key }, search: { exercise } })
      : navigate({ to: '/', search: { week: key } })
  return (
    <div className="flex min-w-0 flex-col gap-3">
      <Choice label="A column for every" options={steps} value={step} onChange={setStep} />
      <ChartCard
        title={step === 'session' ? 'Volume per session' : 'Volume per week'}
        note={`Pick a column to open that ${step === 'session' ? 'workout' : 'week'}.`}
        legend={<Legend items={[{ label: `Mean ${formatVolume(average)}`, color: 'var(--muted)', mark: 'dashes' }]} />}
        rows={rows.toReversed()}
        rowKey={(row) => row.key}
        columns={[
          {
            header: step === 'session' ? 'Date' : 'Week of',
            cell: (row) =>
              step === 'session' ? (
                <Link to="/workouts/$id" params={{ id: row.key }} search={{ exercise }} className="hover:underline">
                  {formatDay(row.day)}
                </Link>
              ) : (
                <Link to="/" search={{ week: row.key }} className="hover:underline">
                  {formatDay(row.day)}
                </Link>
              ),
          },
          { header: 'Sets', cell: (row) => row.sets },
          { header: 'Volume', numeric: true, cell: (row) => <VolumeAgainst now={row.volume} before={row.before} /> },
        ]}
      >
        <Columns
          reference={average}
          valueLabel="volume"
          format={formatVolume}
          onPick={open}
          points={rows.map((row) => ({
            key: row.key,
            label: formatShortDay(row.day),
            title: row.title,
            value: row.volume,
            details: [
              ...(row.before ? [{ label: 'on the one before', value: <VolumeChange now={row.volume} before={row.before} /> }] : []),
              { label: 'sets', value: row.sets },
            ],
          }))}
        />
      </ChartCard>
    </div>
  )
}

/** Volume is sets times reps times weight, so one of those three is what changed. */
export function madeOf(volume: LiftVolume) {
  const { recentKg, recentSets, recentReps, beforeKg, beforeSets, beforeReps } = volume
  return [
    { key: 'sets', label: 'Sets a week', now: recentSets, before: beforeSets, format: formatDecimal },
    {
      key: 'reps',
      label: 'Reps per set',
      now: recentSets ? recentReps / recentSets : 0,
      before: beforeSets && beforeReps ? beforeReps / beforeSets : null,
      format: formatDecimal,
    },
    {
      key: 'weight',
      label: 'Average weight',
      now: recentReps ? recentKg / recentReps : 0,
      before: beforeReps && beforeKg ? beforeKg / beforeReps : null,
      format: formatEstimate,
    },
  ].map((part) => ({ ...part, change: changePercent(part.now, part.before) }))
}

const causes: Record<string, [more: string, less: string]> = {
  sets: ['doing more sets', 'doing fewer sets'],
  reps: ['more reps per set', 'fewer reps per set'],
  weight: ['heavier weights', 'lighter weights'],
}
/** Below this it is about the same. */
const NOTICEABLE_PERCENT = 5
/** One part going this much the other way is worth knowing too. */
const OPPOSITE_PERCENT = 10

export function explainVolume(volume: LiftVolume) {
  const change = volume.changePercent
  if (change == null) return 'Nothing to compare with in the four weeks before.'
  if (volume.recentKg === 0) return 'Not done in the last four weeks.'
  if (Math.abs(change) < NOTICEABLE_PERCENT) return 'About the same as in the four weeks before.'
  // What pushed hardest in the direction the volume went
  const parts = madeOf(volume).sort((a, b) => ((b.change ?? 0) - (a.change ?? 0)) * Math.sign(change))
  const name = (part = parts[0]!) => causes[part.key]![(part.change ?? change) > 0 ? 0 : 1]
  const against = parts.at(-1)!
  const pulledBack = (against.change ?? 0) * Math.sign(change) <= -OPPOSITE_PERCENT
  return `Volume went ${change > 0 ? 'up' : 'down'}, mostly by ${name()}${pulledBack ? `, despite ${name(against)}` : ''}.`
}

function MadeOf({ volume }: { volume: LiftVolume }) {
  const rows = [
    {
      key: 'volume',
      label: 'Volume a week',
      now: volume.recentKg,
      before: volume.beforeKg,
      change: volume.changePercent ?? null,
      format: formatVolume,
    },
    ...madeOf(volume),
  ]
  return (
    <Card title="What makes the difference" note={explainVolume(volume)}>
      <Table
        caption="Volume now and before"
        rows={rows}
        rowKey={(row) => row.key}
        columns={[
          { header: '', cell: (row) => <span className={row.key === 'volume' ? 'font-medium' : ''}>{row.label}</span> },
          {
            header: 'Four weeks before',
            numeric: true,
            cell: (row) => <span className="text-muted">{row.before == null ? '–' : row.format(row.before)}</span>,
          },
          { header: 'Last four', numeric: true, cell: (row) => <strong className="font-semibold">{row.format(row.now)}</strong> },
          { header: 'Change', numeric: true, cell: (row) => (row.change == null ? '–' : formatPercent(row.change)) },
        ]}
      />
    </Card>
  )
}
