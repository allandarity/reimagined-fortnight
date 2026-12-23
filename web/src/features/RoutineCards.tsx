import { Link } from '@tanstack/react-router'
import type { PlannedExercise, Routine, WeekPlan } from '../api/generated'
import { Card } from '../components/ui/Card'
import { formatShortDay, formatWeekday } from '../lib/dates'
import { addsWeight, formatSetChange, formatSets, formatTarget, formatVolume } from '../lib/format'
import { mean } from '../lib/stats'
import { shortAdvice, useImprovements } from './Improve'
import { LiftLink } from './LiftLink'
import { VolumeChange } from './VolumeAgainst'

/** The one whose turn it is first, then the one done longest ago. */
export const inTurn = (routines: Routine[], nextId?: string | null) =>
  routines.toSorted(
    (a, b) => Number(b.id === nextId) - Number(a.id === nextId) || (a.lastDone ?? '').localeCompare(b.lastDone ?? ''),
  )

/** What next week's plan changes about a routine, by exercise. */
export const setChanges = (plan: WeekPlan | undefined, routine: string) =>
  new Map(
    plan?.workouts
      .find((workout) => workout.routine.id === routine)
      ?.exercises.map((each) => [each.exercise.id, each.sets - each.usualSets]),
  )

/**
 * Every routine in use with its improvements worked in, to copy into Hevy in one go. Targets build on the last session of
 * an exercise in any routine, so they don't change until you train it.
 */
export function RoutineCards({ routines, nextId, plan }: { routines: Routine[]; nextId?: string | null; plan?: WeekPlan }) {
  const { lifts = [] } = useImprovements()
  const advice = new Map(lifts.map((lift) => [lift.exercise.id, shortAdvice(lift)]))
  return (
    <ul aria-label="Routines in use" className="-mb-4 gap-4 lg:columns-2">
      {inTurn(routines, nextId).map((routine) => {
        const turns = plan?.workouts.filter((workout) => workout.routine.id === routine.id) ?? []
        const changes = setChanges(plan, routine.id)
        return (
          <li key={routine.id} className="break-inside-avoid pb-4">
            <Card
              title={
                <Link to="/routines/$id" params={{ id: routine.id }} className="hover:underline">
                  {routine.name}
                </Link>
              }
              note={[
                routine.lastDone ? `Last done ${formatShortDay(routine.lastDone)}` : 'Not done yet',
                turns.length > 0 && `next week on ${turns.map(({ date }) => formatWeekday(date).split(',')[0]).join(' and ')}`,
              ]
                .filter(Boolean)
                .join(', ')}
              actions={
                routine.id === nextId && (
                  <strong className="rounded bg-accent/15 px-2 py-0.5 text-sm font-semibold">Next up</strong>
                )
              }
            >
              <VolumeLine volumes={routine.volumesKg} />
              <ol className="flex flex-col text-sm">
                {routine.exercises.map((planned) => (
                  <Line
                    key={planned.exercise.id}
                    planned={planned}
                    change={changes.get(planned.exercise.id)}
                    advice={advice.get(planned.exercise.id)}
                  />
                ))}
              </ol>
            </Card>
          </li>
        )
      })}
    </ul>
  )
}

function VolumeLine({ volumes }: { volumes: number[] }) {
  const last = volumes.at(-1)
  if (!last) return null
  return (
    <p className="text-sm">
      <strong className="font-semibold tabular-nums">{formatVolume(last)}</strong>{' '}
      <span className="text-muted">
        last time
        {volumes.length > 1 && (
          <>
            , <VolumeChange now={last} before={volumes.at(-2)} /> against the time before. Usually {formatVolume(mean(volumes))}.
          </>
        )}
      </span>
    </p>
  )
}

interface LineProps {
  planned: PlannedExercise
  /** Sets to add or take away. */
  change?: number
  advice?: string
}

function Line({ planned: { exercise, sets, nextTarget, volume }, change = 0, advice }: LineProps) {
  return (
    <li className="flex flex-col border-t border-line py-2">
      <span className="flex justify-between gap-3">
        <span className="min-w-0 font-medium">
          <span className="font-normal text-muted tabular-nums">{sets + change} ×</span> <LiftLink exercise={exercise} />
          {change !== 0 && <Badge>{`${formatSetChange(change)} set`}</Badge>}
          {nextTarget && addsWeight(nextTarget.reason) && <Badge>more weight</Badge>}
        </span>
        {nextTarget && (
          <strong className="shrink-0 text-right font-semibold tabular-nums">{formatTarget(nextTarget)}</strong>
        )}
      </span>
      {nextTarget && volume && (
        <span className="flex justify-between gap-3 text-muted tabular-nums">
          <span>
            {formatVolume(volume.lastSessionKg)} last time <VolumeChange now={volume.lastSessionKg} before={volume.sessionBeforeKg} />
          </span>
          <span className="shrink-0 text-right">
            {nextTarget.skippedLightDay ? `${formatShortDay(nextTarget.basedOn)}:` : 'was'} {formatSets(nextTarget.lastSets)}
          </span>
        </span>
      )}
      {advice && <span>{advice}</span>}
    </li>
  )
}

const Badge = ({ children }: { children: string }) => (
  <strong className="ml-2 rounded bg-accent/15 px-1.5 py-0.5 text-xs font-semibold whitespace-nowrap">{children}</strong>
)
