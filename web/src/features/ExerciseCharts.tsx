import { useQuery } from '@tanstack/react-query'
import { Link } from '@tanstack/react-router'
import type { ExerciseDetail, ExerciseSession, LoggedSet } from '../api/generated'
import { getBodyWeightsOptions } from '../api/generated/@tanstack/react-query.gen'
import { ChartCard } from '../components/charts/ChartCard'
import { Columns } from '../components/charts/Columns'
import { Lines } from '../components/charts/Lines'
import { LoadReps, loadRepsLegend } from '../components/charts/LoadReps'
import { Legend, rpeDomain } from '../components/charts/parts'
import { RepBests, repBestsLegend } from '../components/charts/RepBests'
import { TrainingCalendar } from '../components/charts/TrainingCalendar'
import { Card } from '../components/ui/Card'
import { OneOf } from '../components/ui/OneOf'
import { Pair } from '../components/ui/Section'
import { addDays, formatDay, formatShortDay, formatWeekday, parseDay } from '../lib/dates'
import { formatDecimal, formatSet, formatSets, formatWeight, formatWhole } from '../lib/format'
import { usePerson } from '../lib/person'
import { estimateOneRepMax, mean, sum } from '../lib/stats'
import { AllOutCheck } from './AllOutCheck'
import { onTheBar, useGoalsFor } from './goals'
import { useGoalLook } from './GoalVersions'
import { trainedWeeks } from './trainedWeeks'

const day = (session: ExerciseSession) => session.startedAt.slice(0, 10)
const time = (session: ExerciseSession) => parseDay(session.startedAt).getTime()
const working = (session: ExerciseSession) => session.sets.filter((set) => set.type !== 'WARMUP')
const accent = 'var(--accent)'

interface Props {
  detail: ExerciseDetail
  /** The sessions within the chosen period. */
  sessions: ExerciseSession[]
}

/** How heavy, for how many reps, and how that relates to what someone weighs. */
export function LoadSection({ detail, sessions }: Props) {
  const topSets = sessions.filter((session) => session.topSet?.weightKg != null)
  const columns = [
    { header: 'Date', cell: (session: ExerciseSession) => formatDay(session.startedAt) },
    { header: 'Top set', numeric: true, cell: (session: ExerciseSession) => session.topSet && formatSet(session.topSet) },
  ]
  const from90 = addDays(detail.exercise.lastTrained, -90)
  const sets = sessions.flatMap((session) =>
    working(session).flatMap(({ weightKg, reps }) =>
      weightKg && reps ? [{ weightKg, reps, day: day(session), recent: day(session) >= from90 }] : [],
    ),
  )
  const table = { rows: topSets.toReversed(), rowKey: (session: ExerciseSession) => session.workoutId, columns }
  const relative = useRelativeStrength(sessions)
  const goals = onTheBar(useGoalsFor(detail.exercise.id), detail.sessions)
  const look = useGoalLook()
  return (
    <OneOf
      label="Show"
      options={[
        {
          key: 'top',
          label: 'Top set',
          content: (
            <Pair>
              <ChartCard title="Weight of the top set" {...table}>
                <Lines
                  goals={goals}
                  goalLook={look}
                  series={[{ key: 'weight', label: 'top set', color: accent }]}
                  format={formatWeight}
                  points={topSets.map((session) => ({
                    x: time(session),
                    title: `${formatDay(session.startedAt)}, ${formatSet(session.topSet!)}`,
                    values: { weight: session.topSet!.weightKg! },
                  }))}
                />
              </ChartCard>
              <ChartCard title="Reps in the top set" help="Climbs within your rep range, then drops when the weight goes up." {...table}>
                <Lines
                  series={[{ key: 'reps', label: 'reps', color: accent }]}
                  format={formatWhole}
                  points={topSets.map((session) => ({
                    x: time(session),
                    title: `${formatDay(session.startedAt)}, ${formatSet(session.topSet!)}`,
                    values: { reps: session.topSet!.reps ?? null },
                  }))}
                />
              </ChartCard>
            </Pair>
          ),
        },
        {
          key: 'sets',
          label: 'Every set',
          content: (
            <ChartCard
              title="Every set, weight against reps"
              help="Dots on the dashed curve match your best ever. Dots far below it had room left."
              legend={<Legend items={loadRepsLegend} />}
              rows={sets.toReversed()}
              rowKey={(_, index) => String(index)}
              columns={[
                { header: 'Date', cell: (set) => formatDay(set.day) },
                { header: 'Weight', numeric: true, cell: (set) => formatWeight(set.weightKg) },
                { header: 'Reps', numeric: true, cell: (set) => set.reps },
              ]}
            >
              <LoadReps sets={sets} bestE1rmKg={detail.exercise.bestE1rmKg} />
            </ChartCard>
          ),
        },
        {
          key: 'bests',
          label: 'Best per reps',
          content: (
            <ChartCard
              title="Heaviest weight for each number of reps"
              help="Where the lines part, you have lifted more before than you have lately."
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
          ),
        },
        relative.length > 1 && { key: 'relative', label: 'For your weight', content: <RelativeStrength points={relative} /> },
      ]}
    />
  )
}

/** Only for people who also log what they weigh. */
function useRelativeStrength(sessions: ExerciseSession[]) {
  const weights = useQuery(getBodyWeightsOptions({ query: { person: usePerson() } })).data?.entries ?? []
  const first = weights[0]?.date
  return sessions
    .filter((session) => session.e1rmKg != null && first != null && day(session) >= first)
    .map((session) => {
      const weight = weights.findLast((entry) => entry.date <= day(session))!.trendKg
      return { session, weight, ratio: session.e1rmKg! / weight }
    })
}

function RelativeStrength({ points }: { points: ReturnType<typeof useRelativeStrength> }) {
  const format = (ratio: number) => `${ratio.toFixed(2)} ×`
  return (
    <ChartCard
      title="Strength for your body weight"
      help="Estimated 1RM divided by what you weighed at the time."
      rows={points.toReversed()}
      rowKey={({ session }) => session.workoutId}
      columns={[
        { header: 'Date', cell: ({ session }) => formatDay(session.startedAt) },
        { header: 'Body weight', numeric: true, cell: ({ weight }) => formatWeight(weight) },
        { header: 'Ratio', numeric: true, cell: ({ ratio }) => format(ratio) },
      ]}
    >
      <Lines
        height={280}
        series={[{ key: 'ratio', label: 'body weight', color: accent }]}
        format={format}
        points={points.map(({ session, ratio }) => ({
          x: time(session),
          title: formatDay(session.startedAt),
          values: { ratio },
        }))}
      />
    </ChartCard>
  )
}

/** Counts how often each value comes back. */
function count<T>(values: T[]) {
  const counts = new Map<T, number>()
  values.forEach((value) => counts.set(value, (counts.get(value) ?? 0) + 1))
  return counts
}

const MOST_SETS = 8

/** How much of the best set of the day is left by the first set, the second and so on. */
function strengthKept(sessions: ExerciseSession[]) {
  const estimates = sessions.map((session) => working(session).map((set: LoggedSet) => estimateOneRepMax(set)))
  return Array.from({ length: MOST_SETS }, (_, index) => {
    const shares = estimates.flatMap((sets) => {
      const best = Math.max(...sets.map((estimate) => estimate ?? 0))
      const estimate = sets[index]
      return sets.length > 1 && estimate ? [(estimate / best) * 100] : []
    })
    return { set: index + 1, percent: mean(shares), sessions: shares.length }
  }).filter((row) => row.sessions >= 3)
}

/** What went in: how many sets, of how many reps. */
export function WorkSection({ detail, sessions }: Props) {
  const weeks = trainedWeeks(detail.sessions, sessions)
  const reps = count(sessions.flatMap(working).flatMap((set) => (set.reps ? [set.reps] : [])))
  const mostReps = Math.max(0, ...reps.keys())
  const repRows = Array.from({ length: mostReps }, (_, index) => ({ reps: index + 1, sets: reps.get(index + 1) ?? 0 }))
  const perWeek = mean(weeks.map((week) => week.sets))
  return (
    <OneOf
      label="Show"
      options={[
        {
          key: 'weeks',
          label: 'Per week',
          content: (
            <ChartCard
              title="Sets per week"
              legend={<Legend items={[{ label: `Mean ${formatDecimal(perWeek)}`, color: 'var(--muted)', mark: 'dashes' }]} />}
              rows={weeks.toReversed()}
              rowKey={(week) => week.start}
              columns={[
                {
                  header: 'Week of',
                  cell: (week) => (
                    <Link to="/" search={{ week: week.start }} className="hover:underline">
                      {formatDay(week.start)}
                    </Link>
                  ),
                },
                { header: 'Sets', numeric: true, cell: (week) => week.sets },
              ]}
            >
              <Columns
                reference={perWeek}
                valueLabel="working sets"
                format={formatWhole}
                points={weeks.map((week) => ({
                  key: week.start,
                  label: formatShortDay(week.start),
                  title: `Week of ${formatShortDay(week.start)}`,
                  value: week.sets,
                }))}
              />
            </ChartCard>
          ),
        },
        {
          key: 'reps',
          label: 'Reps',
          content: (
            <ChartCard
              title="Reps you train in"
              help="How many sets you did of each number of reps."
              rows={repRows}
              rowKey={(row) => String(row.reps)}
              columns={[
                { header: 'Reps', cell: (row) => row.reps },
                { header: 'Sets', numeric: true, cell: (row) => row.sets },
              ]}
            >
              <Columns
                valueLabel="sets"
                format={formatWhole}
                points={repRows.map((row) => ({
                  key: String(row.reps),
                  label: String(row.reps),
                  title: `${row.reps} reps`,
                  value: row.sets,
                }))}
              />
            </ChartCard>
          ),
        },
      ]}
    />
  )
}

/** Whether there is anything to say about effort. */
export const hasEffort = (sessions: ExerciseSession[]) => sessions.filter((session) => session.averageRpe != null).length > 1

/** How hard it was. */
export function EffortSection({ detail, sessions }: Props) {
  const rated = sessions.filter((session) => session.averageRpe != null)
  const kept = strengthKept(sessions)
  return (
    <OneOf
      label="Show"
      options={[
        sessions.some((session) => session.sets.some((set) => set.type !== 'WARMUP' && set.rpe === 10)) && {
          key: 'tens',
          label: 'Real tens',
          content: <AllOutCheck sessions={sessions} exercise={detail.exercise.id} />,
        },
        kept.length > 1 && {
          key: 'kept',
          label: 'Set after set',
          content: (
            <ChartCard
              title="How your strength holds up"
              help="Each set's estimated 1RM as a share of your best set that day. A steep drop means short rests or a hard first set."
              rows={kept}
              rowKey={(row) => String(row.set)}
              columns={[
                { header: 'Set', cell: (row) => row.set },
                { header: 'Share of the best', numeric: true, cell: (row) => `${formatWhole(row.percent)}%` },
                { header: 'Sessions', numeric: true, cell: (row) => row.sessions },
              ]}
            >
              <Columns
                valueLabel="of the best set"
                format={(value) => `${formatWhole(value)}%`}
                points={kept.map((row) => ({
                  key: String(row.set),
                  label: `Set ${row.set}`,
                  title: `Set ${row.set}`,
                  value: row.percent,
                  details: [{ label: 'sessions', value: row.sessions }],
                }))}
              />
            </ChartCard>
          ),
        },
        rated.length > 1 && {
          key: 'rpe',
          label: 'Average RPE',
          content: (
            <ChartCard
              title="Average RPE"
              help="The same weight at a lower RPE is progress too."
              rows={rated.toReversed()}
              rowKey={(session) => session.workoutId}
              columns={[
                { header: 'Date', cell: (session) => formatDay(session.startedAt) },
                { header: 'Sets', cell: (session) => formatSets(session.sets) },
                { header: 'RPE', numeric: true, cell: (session) => formatDecimal(session.averageRpe!) },
              ]}
            >
              <Lines
                dots={rated.length < 40}
                domain={rpeDomain(rated.map((session) => session.averageRpe!))}
                series={[{ key: 'rpe', label: 'average', color: accent }]}
                format={(value) => `RPE ${formatDecimal(value)}`}
                points={rated.map((session) => ({
                  x: time(session),
                  title: `${formatDay(session.startedAt)}, ${formatSets(session.sets)}`,
                  values: { rpe: session.averageRpe! },
                }))}
              />
            </ChartCard>
          ),
        },
      ]}
    />
  )
}

export function ExerciseCalendar({ detail }: { detail: ExerciseDetail }) {
  const byDay = Map.groupBy(detail.sessions, day)
  return (
    <Card title="When you did it" help="The last year. Pick a day to open that workout.">
      <TrainingCalendar
        until={detail.exercise.lastTrained}
        weeks={53}
        steps={[6, 4, 2]}
        days={new Map([...byDay].map(([date, times]) => [date, { sets: sum(times.map((each) => each.workingSets)) }]))}
        link={(date, look) => {
          const times = byDay.get(date)!
          const label = `${formatWeekday(date)}: ${times.map((session) => formatSets(session.sets)).join(' and ')}`
          return (
            <Link
              to="/workouts/$id"
              params={{ id: times[0]!.workoutId }}
              search={{ exercise: detail.exercise.id }}
              aria-label={label}
              title={label}
              {...look}
            />
          )
        }}
      />
    </Card>
  )
}
