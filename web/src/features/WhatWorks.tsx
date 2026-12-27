import { Link } from '@tanstack/react-router'
import type { WorkoutSummary } from '../api/generated'
import { Card } from '../components/ui/Card'
import { Table } from '../components/ui/Table'
import { addDays, weekStart } from '../lib/dates'
import { formatDecimal, formatDuration, formatVolume, formatWhole } from '../lib/format'
import { mean, median, sum } from '../lib/stats'
import type { Tip } from './Improve'
import { VolumeAgainst } from './VolumeAgainst'

const RECENT = 10
const CURRENT_DAYS = 42
const HABIT_WEEKS = 8
/** With some eighty lifts on either side, smaller differences are mostly chance. */
const CLEAR_DIFFERENCE = 15

const LATEST = 5
const SETS_TO_TELL = 10
/** A few happen to everyone. */
const OFTEN_SPARE = 25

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

/** Each routine in use with its last ten workouts, best going first. */
export function routinesInUse(all: WorkoutSummary[]) {
  const since = addDays(day(all.at(-1)!), -CURRENT_DAYS)
  return [...Map.groupBy(all.filter((workout) => workout.routine), (workout) => workout.routine!.id).values()]
    .filter((workouts) => day(workouts.at(-1)!) > since)
    .map((workouts) => ({ routine: workouts.at(-1)!.routine!, workouts: workouts.slice(-RECENT) }))
    .map((each) => ({ ...each, beaten: beaten(each.workouts) }))
    .sort((a, b) => (b.beaten ?? 0) - (a.beaten ?? 0))
}
type InUse = ReturnType<typeof routinesInUse>[number]

/** Workouts in each of the full weeks before the last one, which may still be going. */
function perWeek(all: WorkoutSummary[]) {
  const last = weekStart(day(all.at(-1)!))
  const first = weekStart(day(all[0]!))
  return Array.from({ length: HABIT_WEEKS }, (_, index) => addDays(last, -7 * (index + 1)))
    .filter((start) => start >= first)
    .map((start) => all.filter((workout) => weekStart(day(workout)) === start).length)
}

export function workoutTips(all: WorkoutSummary[]): Tip[] {
  const tips: Tip[] = []
  const latest = beaten(all.slice(-LATEST))
  const before = beaten(all.slice(-LATEST - RECENT, -LATEST))
  if (latest != null && before != null && before - latest >= CLEAR_DIFFERENCE) {
    tips.push({
      key: 'dip',
      title: 'Your last workouts went less well',
      why: `${formatWhole(latest)}% of the lifts in the last ${LATEST} beat the time before, against ${formatWhole(before)}% in the ${RECENT} before those. Another gym or a bad night explains one of them. If it goes on, take an easier week.`,
    })
  }
  const recent = all.slice(-RECENT)
  const tested = sum(recent.map((workout) => workout.allOutTested))
  const spare = sum(recent.map((workout) => workout.allOutSpare))
  if (tested >= SETS_TO_TELL && (spare / tested) * 100 >= OFTEN_SPARE) {
    tips.push({
      key: 'effort',
      title: `${spare} of your last ${tested} tens weren't tens`,
      why: `That many sets at RPE 10 were matched by the next set, so they had a rep left. Go for it on the first set. Each workout marks which ones.`,
    })
  }
  const inUse = routinesInUse(all)
  const [best, worst] = [inUse[0], inUse.at(-1)]
  if (best?.beaten != null && worst?.beaten != null && best.beaten - worst.beaten >= CLEAR_DIFFERENCE) {
    tips.push({
      key: 'routine',
      title: (
        <>
          Look at{' '}
          <Link to="/routines/$id" params={{ id: worst.routine.id }} className="underline">
            {worst.routine.name}
          </Link>
        </>
      ),
      why: `${formatWhole(worst.beaten)}% of its lifts beat the time before, against ${formatWhole(best.beaten)}% in ${best.routine.name}. Its page says what to try.`,
    })
  }
  const weeks = perWeek(all)
  const usual = weeks.length > 0 ? median(weeks) : 0
  const under = weeks.filter((count) => count < usual).length
  if (under >= 3) {
    tips.push({
      key: 'often',
      title: `Keep to ${formatDecimal(usual)} workouts a week`,
      why: `You did fewer in ${under} of the last ${weeks.length} weeks. A missed workout means every lift in it waits another week.`,
    })
  }
  return tips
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
