import { Link } from '@tanstack/react-router'
import type { LiftStatus, RoutineOverview, WorkoutSummary } from '../api/generated'
import { Card } from '../components/ui/Card'
import { Listed } from '../components/ui/Listed'
import { Table } from '../components/ui/Table'
import { addDays, weekStart } from '../lib/dates'
import { formatDecimal, formatDuration, formatTarget, formatVolume, formatWhole, plural } from '../lib/format'
import { mean, median, sum } from '../lib/stats'
import type { Tip } from './Improve'
import { LiftLink } from './LiftLink'
import { inTurn } from './Routines'
import { VolumeAgainst } from './VolumeAgainst'

const RECENT = 10
const CURRENT_DAYS = 42
const HABIT_WEEKS = 8
/** Weeks with fewer workouts than usual, before it is worth saying something about. */
const OFTEN_FEWER = 3

/** One or two sets say little about a lift. */
const TENS_TO_TELL = 4
/** A few happen with every lift. */
const OFTEN_SPARE = 0.5
const LIFTS_NAMED = 4

const day = (workout: WorkoutSummary) => workout.startedAt.slice(0, 10)

/** How often lifts beat the time before, over all of these workouts. */
export function beaten(workouts: WorkoutSummary[]) {
  const compared = sum(workouts.map((workout) => workout.liftsCompared))
  return compared === 0 ? null : (sum(workouts.map((workout) => workout.liftsImproved)) / compared) * 100
}

export function formatBeaten(workouts: WorkoutSummary[]) {
  const share = beaten(workouts)
  return share == null ? '–' : `${formatWhole(share)}%`
}

/** Each routine in use with its last ten workouts, best going first and those without anything to compare last. */
export function routinesInUse(all: WorkoutSummary[]) {
  const last = all.at(-1)
  if (!last) return []
  const since = addDays(day(last), -CURRENT_DAYS)
  return [...Map.groupBy(all.filter((workout) => workout.routine), (workout) => workout.routine!.id).values()]
    .filter((workouts) => day(workouts.at(-1)!) > since)
    .map((workouts) => ({ routine: workouts.at(-1)!.routine!, workouts: workouts.slice(-RECENT) }))
    .map((each) => ({ ...each, beaten: beaten(each.workouts) }))
    .sort((a, b) => (b.beaten ?? -1) - (a.beaten ?? -1))
}
type InUse = ReturnType<typeof routinesInUse>[number]

/** Workouts in each of the full weeks before the last one, which may still be going. Oldest first. */
function perWeek(all: WorkoutSummary[]) {
  const [first, last] = [all[0], all.at(-1)]
  if (!first || !last) return []
  return Array.from({ length: HABIT_WEEKS }, (_, index) => addDays(weekStart(day(last)), -7 * (HABIT_WEEKS - index)))
    .filter((start) => start >= weekStart(day(first)))
    .map((start) => all.filter((workout) => weekStart(day(workout)) === start).length)
}

export const workoutTips = (
  all: WorkoutSummary[],
  lifts: LiftStatus[] = [],
  routines: RoutineOverview = { routines: [] },
): Tip[] => [...routineTips(routines), ...effortTips(lifts), ...habitTips(all)]

/** What holds each routine back. A lift that is in two of them is named in the one that comes first. */
function routineTips({ routines, nextId }: RoutineOverview): Tip[] {
  const named = new Set<string>()
  return inTurn(routines.filter((routine) => routine.current), nextId).flatMap((routine) => {
    const weak = routine.exercises.filter(
      ({ exercise, trend, nextTarget }) =>
        !named.has(exercise.id) && (trend === 'SLIPPING' || nextTarget?.reason === 'STUCK'),
    )
    weak.forEach(({ exercise }) => named.add(exercise.id))
    if (weak.length === 0) return []
    return {
      key: routine.id,
      title: (
        <Link to="/routines/$id" params={{ id: routine.id }} className="hover:underline">
          {routine.name}
        </Link>
      ),
      todo: `${plural(weak.length, 'lift')} ${weak.length === 1 ? 'needs' : 'need'} work`,
      why: weak.map(({ exercise, trend, changePercent, nextTarget }) => (
        <span key={exercise.id} className="block">
          <LiftLink exercise={exercise} className="underline" /> is{' '}
          {trend === 'SLIPPING' ? `down ${formatDecimal(-(changePercent ?? 0))}%` : 'stuck'}.
          {nextTarget && ` Go for ${formatTarget(nextTarget)}.`}
        </span>
      )),
    }
  })
}

function effortTips(lifts: LiftStatus[]): Tip[] {
  const share = ({ allOutSpare, allOutTested }: LiftStatus) => allOutSpare / allOutTested
  const often = lifts
    .filter((lift) => lift.allOutTested >= TENS_TO_TELL && share(lift) >= OFTEN_SPARE)
    .sort((a, b) => share(b) - share(a))
    .slice(0, LIFTS_NAMED)
  if (often.length === 0) return []
  return [
    {
      key: 'effort',
      title: 'One rep more on the first set',
      why: (
        <>
          The next set got as many reps, so these tens had one left:{' '}
          <Listed
            items={often.map(({ exercise, allOutSpare, allOutTested }) => (
              <>
                <LiftLink exercise={exercise} className="underline" />{' '}
                <span className="whitespace-nowrap">
                  ({allOutSpare} of {allOutTested})
                </span>
              </>
            ))}
          />
          .
        </>
      ),
    },
  ]
}

function habitTips(all: WorkoutSummary[]): Tip[] {
  const weeks = perWeek(all)
  if (weeks.length === 0) return []
  // Four one week and five the next is steady too
  const usual = Math.floor(median(weeks))
  if (weeks.filter((count) => count < usual).length < OFTEN_FEWER) return []
  return [
    {
      key: 'often',
      title: `Keep to ${plural(usual, 'workout')} a week`,
      why: (
        <>
          The last full weeks had <Listed items={weeks} />. A missed workout means every lift in it waits another week.
        </>
      ),
    },
  ]
}

export function RoutineResults({ inUse }: { inUse: InUse[] }) {
  return (
    <Card title="Which workouts go well" help={`Averages over the last ${RECENT} times of each routine in use, and the last time against that.`}>
      <Table
        caption="Routines by result"
        rows={inUse}
        rowKey={({ routine }) => routine.id}
        columns={[
          {
            header: 'Routine',
            cell: ({ routine }) => (
              <Link to="/routines/$id" params={{ id: routine.id }} className="font-medium whitespace-nowrap hover:underline">
                {routine.name}
              </Link>
            ),
          },
          {
            header: 'Lifts that beat last time',
            cell: (each) =>
              each.beaten != null && (
                <span className="flex min-w-36 items-center gap-2">
                  <span aria-hidden className="h-2.5 flex-1 rounded-r-sm bg-well">
                    <span className="block h-full rounded-r-sm bg-accent" style={{ width: `${each.beaten}%` }} />
                  </span>
                  <span className="w-10 text-right tabular-nums">{formatWhole(each.beaten)}%</span>
                </span>
              ),
          },
          {
            header: 'Volume',
            numeric: true,
            cell: ({ workouts }) => formatVolume(mean(workouts.map((each) => each.volumeKg))),
          },
          {
            header: 'Volume last time',
            numeric: true,
            cell: ({ workouts }) => (
              <VolumeAgainst now={workouts.at(-1)!.volumeKg} before={mean(workouts.map((each) => each.volumeKg))} />
            ),
          },
          { header: 'Sets', numeric: true, cell: ({ workouts }) => formatWhole(mean(workouts.map((each) => each.workingSets))) },
          {
            header: 'Duration',
            numeric: true,
            cell: ({ workouts }) => formatDuration(Math.round(mean(workouts.map((each) => each.minutes)))),
          },
          {
            header: 'RPE',
            numeric: true,
            cell: ({ workouts }) => {
              const rated = workouts.flatMap((each) => each.averageRpe ?? [])
              return rated.length > 0 && formatDecimal(mean(rated))
            },
          },
        ]}
      />
    </Card>
  )
}
